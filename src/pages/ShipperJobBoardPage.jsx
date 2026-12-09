import React, { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Truck,
  Utensils,
  Car,
  Package,
  AlertTriangle,
  CheckCircle2,
  MapPin,
  Layers,
  History,
  Star,
  RefreshCw,
  ShieldAlert,
  XCircle,
  Camera,
  Loader2,
  Clock,
} from "lucide-react";
import { compressImageToBlob, uploadToR2 } from "../utils/uploadToR2";
import TopNavbar from "../components/TopNavbar";
import BottomNavbar from "../components/BottomNavbar";

const API_BASE = import.meta.env.VITE_API_URL || "https://api.banrao.life";

const CATEGORIES = [
  { id: "FOOD_DELIVERY", label: "ส่งอาหาร / สินค้า", icon: Utensils },
  { id: "PASSENGER", label: "รถโดยสาร", icon: Car },
  { id: "FREIGHT_MOVING", label: "ย้ายของ / ขนส่ง", icon: Package },
];

export default function ShipperJobBoardPage() {
  const navigate = useNavigate();
  const userData = JSON.parse(localStorage.getItem("userData") || "{}");
  const accountId = userData.account_id || userData.id || "";

  const [tab, setTab] = useState("BOARD");
  const [category, setCategory] = useState("FOOD_DELIVERY");
  const [mapType, setMapType] = useState("m");
  const [loading, setLoading] = useState(true);

  const [shipper, setShipper] = useState(null);
  const [compliance, setCompliance] = useState({ can_accept_jobs: false, blockers: [], warnings: [] });
  const [activeJobs, setActiveJobs] = useState([]);
  const [openJobs, setOpenJobs] = useState([]);
  const [history, setHistory] = useState([]);
  const [busyJobId, setBusyJobId] = useState("");
  const [uploadingKey, setUploadingKey] = useState("");

  const loadBoard = useCallback(async () => {
    if (!accountId) return;
    setLoading(true);
    try {
      const res = await fetch(
        `${API_BASE}/api/shipper/jobs/board?account_id=${encodeURIComponent(accountId)}&category=${category}`
      );
      const d = await res.json();
      if (d.success) {
        setShipper(d.shipper);
        setCompliance(d.compliance || { can_accept_jobs: false, blockers: [], warnings: [] });
        setActiveJobs(d.active_jobs || []);
        setOpenJobs(d.open_jobs || []);
      }
    } finally {
      setLoading(false);
    }
  }, [accountId, category]);

  const loadHistory = useCallback(async () => {
    if (!accountId) return;
    const res = await fetch(`${API_BASE}/api/shipper/jobs/history?account_id=${encodeURIComponent(accountId)}`);
    const d = await res.json();
    if (d.success) setHistory(d.history || []);
  }, [accountId]);

  useEffect(() => {
    loadBoard();
  }, [loadBoard]);

  useEffect(() => {
    if (tab === "HISTORY") loadHistory();
  }, [tab, loadHistory]);

  // ส่งพิกัด GPS เรียลไทม์ทุก 15 วินาที เมื่อมีงานกำลังจัดส่ง
  useEffect(() => {
    if (!activeJobs.length || !navigator.geolocation) return;
    const pushGPS = () => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          activeJobs.forEach((job) => {
            fetch(`${API_BASE}/api/shipper/jobs/${job.job_id}/live-location`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                role: "SHIPPER",
                lat: pos.coords.latitude,
                lng: pos.coords.longitude,
              }),
            }).catch(() => {});
          });
        },
        () => {}
      );
    };
    pushGPS();
    const timer = setInterval(pushGPS, 15000);
    return () => clearInterval(timer);
  }, [activeJobs]);

  const handleAcceptJob = async (job) => {
    if (!compliance.can_accept_jobs) {
      return alert(compliance.blockers?.[0] || "ไม่สามารถรับงานได้ในขณะนี้");
    }
    const col = Number(job.item_collateral_amount || 0);
    if (!window.confirm(`ยืนยันรับงาน #${job.job_no}?\nระบบจะกันวงเงินประกันสินค้า ฿${col.toLocaleString()} จากกระเป๋า`)) {
      return;
    }
    setBusyJobId(job.job_id);
    try {
      const res = await fetch(`${API_BASE}/api/shipper/jobs/${job.job_id}/accept`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account_id: accountId }),
      });
      const d = await res.json();
      alert(d.message || "ดำเนินการสำเร็จ");
      loadBoard();
    } finally {
      setBusyJobId("");
    }
  };

  // คนขับถ่ายรูปรับสินค้าที่ร้าน
  const handleShipperPickupPhoto = async (job, file) => {
    if (!file) return;
    setUploadingKey(`pickup-${job.job_id}`);
    try {
      const blob = await compressImageToBlob(file, { maxSide: 900, quality: 0.78 });
      const url = await uploadToR2(blob, "shipper/pickup", `pickup-${job.job_no}`);
      const res = await fetch(`${API_BASE}/api/shipper/jobs/${job.job_id}/shipper-pickup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account_id: accountId, shipper_pickup_photo_url: url }),
      });
      const d = await res.json();
      alert(d.message || "บันทึกภาพรับสินค้าแล้ว");
      loadBoard();
    } catch (err) {
      alert("อัปโหลดไม่สำเร็จ: " + (err.message || ""));
    } finally {
      setUploadingKey("");
    }
  };

  // คนขับวางสินค้า + ถ่ายรูปป้องกันตัว -> เริ่มนับถอยหลังให้ลูกค้ากดรับอัตโนมัติ
  const handleDropOffPhoto = async (job, file) => {
    if (!file) return;
    const note = window.prompt("ระบุจุดที่วางสินค้า (เช่น แขวนไว้หน้าประตูรั้ว):", "วางสินค้าไว้ตามจุดที่ลูกค้าแจ้ง");
    if (note === null) return;
    setUploadingKey(`dropoff-${job.job_id}`);
    try {
      const blob = await compressImageToBlob(file, { maxSide: 900, quality: 0.78 });
      const url = await uploadToR2(blob, "shipper/dropoff", `dropoff-${job.job_no}`);
      const res = await fetch(`${API_BASE}/api/shipper/jobs/${job.job_id}/drop-off`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account_id: accountId, dropoff_photo_url: url, dropoff_note: note }),
      });
      const d = await res.json();
      alert(d.message || "ส่งภาพวางสินค้าแล้ว");
      loadBoard();
    } catch (err) {
      alert("อัปโหลดไม่สำเร็จ: " + (err.message || ""));
    } finally {
      setUploadingKey("");
    }
  };

  const handleCompleteJob = async (job) => {
    if (!window.confirm(`ยืนยันส่งมอบสินค้างาน #${job.job_no} ถึงมือลูกค้าเรียบร้อยแล้ว?`)) return;
    setBusyJobId(job.job_id);
    try {
      const res = await fetch(`${API_BASE}/api/shipper/jobs/${job.job_id}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account_id: accountId }),
      });
      const d = await res.json();
      alert(d.message || "ดำเนินการสำเร็จ");
      loadBoard();
    } finally {
      setBusyJobId("");
    }
  };

  const handleCancelJob = async (job) => {
    const reason = window.prompt("ระบุเหตุผลยกเลิกงาน (ยกเลิกครบ 3 ครั้ง/เดือน ถูกระงับสิทธิ์ 1 เดือน):");
    if (!reason) return;
    setBusyJobId(job.job_id);
    try {
      const res = await fetch(`${API_BASE}/api/shipper/jobs/${job.job_id}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account_id: accountId, reason }),
      });
      const d = await res.json();
      alert(d.message || "ยกเลิกงานแล้ว");
      loadBoard();
    } finally {
      setBusyJobId("");
    }
  };

  return (
    <div className="max-w-3xl mx-auto p-4 pb-24 space-y-4">

      <TopNavbar />
      <div className="bg-slate-900 text-white rounded-2xl p-4 flex items-center justify-between gap-2">
        <div>
          <h1 className="text-base font-black flex items-center gap-2">
            <Truck className="text-emerald-400" size={20} /> กระดานรับงาน บ้านเรา Shipper
          </h1>
          {shipper ? (
            <div className="text-[11px] text-slate-300 mt-0.5 flex items-center gap-2">
              <span>{shipper.shipper_code}</span>
              <span>•</span>
              <span className="text-amber-400 flex items-center gap-0.5">
                <Star size={11} fill="currentColor" /> {shipper.rating_avg}
              </span>
              <span>• ร้องเรียน {shipper.complaint_count}/3</span>
              <span>• ยกเลิกเดือนนี้ {shipper.monthly_cancel_count}/3</span>
            </div>
          ) : (
            <div className="text-[11px] text-amber-300 mt-0.5">ยังไม่ได้ลงทะเบียน Shipper</div>
          )}
        </div>
        <button type="button" onClick={loadBoard} className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white">
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
        </button>
      </div>

      {compliance.blockers?.length > 0 && (
        <div className="bg-rose-50 border border-rose-300 rounded-2xl p-4 space-y-2">
          <div className="text-xs font-black text-rose-700 flex items-center gap-1.5">
            <ShieldAlert size={16} /> ไม่สามารถกดรับงานได้ในขณะนี้:
          </div>
          {compliance.blockers.map((b, i) => (
            <div key={i} className="text-xs text-rose-800">• {b}</div>
          ))}
          <button
            type="button"
            onClick={() => navigate("/shipper-register")}
            className="mt-1 px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-extrabold"
          >
            ไปหน้าลงทะเบียน / ชำระค่าสมัคร / อัปเดตเอกสาร
          </button>
        </div>
      )}

      {compliance.warnings?.length > 0 && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-3 text-xs text-amber-900 space-y-1">
          <div className="font-black flex items-center gap-1.5">
            <AlertTriangle size={15} className="text-amber-600" /> แจ้งเตือนเอกสารใกล้หมดอายุ:
          </div>
          {compliance.warnings.map((w, i) => <div key={i}>• {w}</div>)}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setTab("BOARD")}
          className={`py-2.5 rounded-xl text-xs font-extrabold ${tab === "BOARD" ? "bg-emerald-600 text-white" : "bg-white border text-slate-600"}`}
        >
          กระดานรับงาน
        </button>
        <button
          type="button"
          onClick={() => setTab("HISTORY")}
          className={`py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 ${tab === "HISTORY" ? "bg-emerald-600 text-white" : "bg-white border text-slate-600"}`}
        >
          <History size={14} /> ประวัติรับงาน & คะแนน
        </button>
      </div>

      {tab === "BOARD" ? (
        <>
          <div className="grid grid-cols-3 gap-2">
            {CATEGORIES.map((c) => {
              const Icon = c.icon;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategory(c.id)}
                  className={`p-2.5 rounded-xl border text-[11px] font-extrabold flex flex-col items-center gap-1 ${
                    category === c.id ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-600 border-slate-200"
                  }`}
                >
                  <Icon size={16} />
                  {c.label}
                </button>
              );
            })}
          </div>

          {/* งานที่กำลังดำเนินการอยู่ */}
          {activeJobs.map((job) => (
            <div key={job.job_id} className="bg-emerald-50 border-2 border-emerald-500 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs font-black text-emerald-900">
                  งาน #{job.job_no} ({job.status})
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-slate-900 text-amber-300 text-xs font-black tracking-widest">
                  รหัสรับงาน: {job.pickup_verify_code}
                </span>
              </div>

              <div className="text-xs space-y-1 text-slate-800">
                <div><strong>จุดรับ:</strong> {job.pickup_name} ({job.pickup_address})</div>
                <div><strong>จุดส่ง:</strong> {job.dropoff_name} ({job.dropoff_address})</div>
                <div className="text-emerald-800 font-bold">
                  ระยะทาง: {Number(job.distance_meters || 0).toLocaleString()} เมตร • ค่าส่งสุทธิ: ฿{Number(job.shipper_net_earning || 0).toLocaleString()}
                </div>
              </div>

              {/* แผนที่สลับ ถนน / ดาวเทียม */}
              {job.dropoff_lat && job.dropoff_lng && (
                <div className="space-y-1.5">
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setMapType((m) => (m === "m" ? "k" : "m"))}
                      className="px-2.5 py-1 rounded-lg bg-white border text-[11px] font-bold flex items-center gap-1"
                    >
                      <Layers size={12} /> {mapType === "m" ? "สลับเป็นดาวเทียม" : "สลับเป็นแผนที่ถนน"}
                    </button>
                  </div>
                  <iframe
                    title={`map-${job.job_id}`}
                    className="w-full h-44 rounded-xl border"
                    src={`https://maps.google.com/maps?q=${job.dropoff_lat},${job.dropoff_lng}&t=${mapType}&z=15&output=embed`}
                  />
                </div>
              )}

              {/* ปุ่มการทำงานตามสถานะ */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {!job.shipper_pickup_photo_url ? (
                  <label className="cursor-pointer py-2.5 px-3 rounded-xl bg-sky-600 text-white font-extrabold text-xs flex items-center justify-center gap-1.5">
                    {uploadingKey === `pickup-${job.job_id}` ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} />}
                    ถ่ายรูปรับสินค้าจากร้าน
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="hidden"
                      onChange={(e) => handleShipperPickupPhoto(job, e.target.files?.[0])}
                    />
                  </label>
                ) : (
                  <label className="cursor-pointer py-2.5 px-3 rounded-xl bg-amber-600 text-white font-extrabold text-xs flex items-center justify-center gap-1.5">
                    {uploadingKey === `dropoff-${job.job_id}` ? <Loader2 size={14} className="animate-spin" /> : <Clock size={14} />}
                    วางสินค้า + ถ่ายรูป (นับถอยหลังรับอัตโนมัติ)
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="hidden"
                      onChange={(e) => handleDropOffPhoto(job, e.target.files?.[0])}
                    />
                  </label>
                )}

                <button
                  type="button"
                  disabled={busyJobId === job.job_id}
                  onClick={() => handleCompleteJob(job)}
                  className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs flex items-center justify-center gap-1"
                >
                  <CheckCircle2 size={14} /> ส่งมอบถึงมือสำเร็จ
                </button>
              </div>

              {job.status === "ACCEPTED" && (
                <button
                  type="button"
                  disabled={busyJobId === job.job_id}
                  onClick={() => handleCancelJob(job)}
                  className="w-full py-2 rounded-xl bg-rose-100 text-rose-700 font-bold text-xs flex items-center justify-center gap-1"
                >
                  <XCircle size={13} /> ยกเลิกงาน (มีผลต่อโควต้ายกเลิกรายเดือน)
                </button>
              )}
            </div>
          ))}

          {/* รายการงานว่างบนกระดาน */}
          <div className="space-y-2.5">
            {openJobs.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-400">
                ยังไม่มีงานใหม่ในหมวดหมู่นี้
              </div>
            ) : (
              openJobs.map((job) => (
                <div key={job.job_id} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-slate-900">
                      #{job.job_no} {job.preferred_shipper_id ? "⭐ งานเรียกตรง" : ""}
                    </span>
                    <span className="text-sm font-black text-emerald-700">
                      ค่าส่ง ฿{Number(job.shipper_net_earning || 0).toLocaleString()}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 space-y-1">
                    <div className="flex items-start gap-1.5">
                      <MapPin size={13} className="text-emerald-600 shrink-0 mt-0.5" />
                      <span><strong>รับ:</strong> {job.pickup_name} • {job.pickup_address}</span>
                    </div>
                    <div className="flex items-start gap-1.5">
                      <MapPin size={13} className="text-rose-600 shrink-0 mt-0.5" />
                      <span><strong>ส่ง:</strong> {job.dropoff_name} • {job.dropoff_address} ({Number(job.distance_meters || 0).toLocaleString()} ม.)</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <span className="text-[11px] font-bold text-amber-700">
                      กันเงินประกันสินค้า: ฿{Number(job.item_collateral_amount || 0).toLocaleString()}
                    </span>
                    <button
                      type="button"
                      disabled={!compliance.can_accept_jobs || busyJobId === job.job_id}
                      onClick={() => handleAcceptJob(job)}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-xs font-extrabold"
                    >
                      {busyJobId === job.job_id ? "กำลังรับงาน..." : "กดรับงาน"}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      ) : (
        <div className="space-y-2.5">
          {history.length === 0 ? (
            <div className="bg-white border rounded-2xl p-8 text-center text-xs text-slate-400">ยังไม่มีประวัติการรับงาน</div>
          ) : (
            history.map((h) => (
              <div key={h.job_id} className="bg-white border border-slate-200 rounded-2xl p-3.5 text-xs space-y-1">
                <div className="flex justify-between font-black text-slate-900">
                  <span>#{h.job_no} ({h.status})</span>
                  <span className="text-emerald-700">+฿{Number(h.shipper_net_earning || 0).toLocaleString()}</span>
                </div>
                <div className="text-slate-600">{h.pickup_name} → {h.dropoff_name}</div>
                {h.rating && (
                  <div className="text-amber-600 font-bold">
                    คะแนนจากลูกค้า: {"⭐".repeat(h.rating)} {h.review_comment ? `• "${h.review_comment}"` : ""}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      <BottomNavbar />
    </div>
  );
}