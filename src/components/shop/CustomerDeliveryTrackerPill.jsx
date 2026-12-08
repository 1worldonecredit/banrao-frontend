import React, { useEffect, useState, useRef } from "react";
import { Truck, MapPin, Star, X, CheckCircle2, Volume2 } from "lucide-react";

const API_BASE = import.meta.env.VITE_API_URL || "https://api.banrao.life";

export default function CustomerDeliveryTrackerPill() {
  const userData = JSON.parse(localStorage.getItem("userData") || "{}");
  const accountId = userData.account_id || userData.id || "";

  const [deliveries, setDeliveries] = useState([]);
  const [openModal, setOpenModal] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [confirming, setConfirming] = useState(false);

  const spokenRef = useRef(new Set());
  const scriptsRef = useRef({});
  const audioRef = useRef(null);

  // โหลดสคริปต์เสียง AI Cyrus (SHIPPER_DELIVERY)
  useEffect(() => {
    fetch(`${API_BASE}/api/public/cyrus-scripts/SHIPPER_DELIVERY`)
      .then((r) => r.json())
      .then((d) => {
        if (d.success && Array.isArray(d.data)) {
          const map = {};
          d.data.forEach((s) => (map[s.step_key] = { text: s.speech_text, rate: Number(s.speech_rate || 1.1) }));
          scriptsRef.current = map;
        }
      })
      .catch(() => {});
  }, []);

  const playCyrus = (stepKey) => {
    const sc = scriptsRef.current[stepKey];
    if (!sc?.text) return;
    if (audioRef.current) audioRef.current.pause();
    const audio = new Audio(`${API_BASE}/api/public/tts?text=${encodeURIComponent(sc.text)}`);
    audio.playbackRate = sc.rate || 1.1;
    audioRef.current = audio;
    audio.play().catch(() => {});
  };

  // ดึงงานที่กำลังจัดส่งของลูกค้าทุก 15 วินาที
  useEffect(() => {
    if (!accountId) return;
    const poll = async () => {
      try {
        const res = await fetch(
          `${API_BASE}/api/shipper/customer/active-deliveries?account_id=${encodeURIComponent(accountId)}`
        );
        const d = await res.json();
        if (d.success) {
          const list = d.deliveries || [];
          setDeliveries(list);
          list.forEach((job) => {
            const key = `${job.job_id}:${job.status}`;
            if (!spokenRef.current.has(key)) {
              if (job.status === "PICKED_UP" || job.status === "DELIVERING") {
                spokenRef.current.add(key);
                playCyrus("ON_PICKED_UP");
              } else if (job.status === "DROPPED_OFF") {
                spokenRef.current.add(key);
                playCyrus("ON_DROPPED_OFF");
              }
            }
          });
        }
      } catch {}
    };
    poll();
    const t = setInterval(poll, 15000);
    return () => clearInterval(t);
  }, [accountId]);

  if (!deliveries.length) return null;
  const job = deliveries[0];

  const handleConfirmReceive = async () => {
    setConfirming(true);
    try {
      const res = await fetch(`${API_BASE}/api/shipper/jobs/${job.job_id}/customer-confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, comment }),
      });
      const d = await res.json();
      if (d.success) {
        alert(d.message || "รับสินค้าเรียบร้อยแล้ว!");
        setOpenModal(false);
        setDeliveries((prev) => prev.filter((x) => x.job_id !== job.job_id));
      }
    } finally {
      setConfirming(false);
    }
  };

  const liveLat = job.shipper_live_lat || job.pickup_lat;
  const liveLng = job.shipper_live_lng || job.pickup_lng;

  return (
    <>
      {/* ปุ่มลอยติดตามพัสดุ */}
      <button
        type="button"
        onClick={() => setOpenModal(true)}
        className="fixed bottom-20 left-4 z-[120] bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-full shadow-xl flex items-center gap-2 text-xs font-extrabold animate-bounce"
      >
        <Truck size={16} />
        {job.status === "DROPPED_OFF"
          ? "วางสินค้าแล้ว • กดรับสินค้า"
          : `กำลังจัดส่ง • ETA ~${job.eta_minutes || 15} นาที`}
      </button>

      {openModal && (
        <div className="fixed inset-0 z-[170] bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-4 space-y-3 text-xs shadow-2xl">
            <div className="flex items-center justify-between border-b pb-2">
              <div className="font-black text-sm text-slate-900 flex items-center gap-1.5">
                <Truck size={17} className="text-emerald-600" /> ติดตามผู้ส่ง #{job.job_no}
              </div>
              <button type="button" onClick={() => setOpenModal(false)}>
                <X size={18} className="text-slate-400" />
              </button>
            </div>

            {/* ข้อมูลคนขับ + รูปหน้า */}
            {job.shipper_name && (
              <div className="flex items-center gap-3 bg-slate-50 p-2.5 rounded-xl border">
                <img
                  src={job.shipper_avatar_url || "/profile-img.jpg"}
                  alt={job.shipper_name}
                  className="w-12 h-12 rounded-full object-cover border-2 border-emerald-500"
                />
                <div className="flex-1">
                  <div className="font-black text-slate-900">{job.shipper_name}</div>
                  <div className="text-[11px] text-slate-600">
                    {job.vehicle_brand} • ทะเบียน {job.license_plate}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => playCyrus(job.status === "DROPPED_OFF" ? "ON_DROPPED_OFF" : "ON_PICKED_UP")}
                  className="p-2 rounded-lg bg-sky-100 text-sky-700"
                >
                  <Volume2 size={15} />
                </button>
              </div>
            )}

            {/* แผนที่เรียลไทม์ */}
            {liveLat && liveLng && (
              <iframe
                title="live-shipper-map"
                className="w-full h-44 rounded-xl border"
                src={`https://maps.google.com/maps?q=${liveLat},${liveLng}&t=m&z=16&output=embed`}
              />
            )}

            {/* กรณีคนขับวางสินค้าถ่ายรูปแล้ว -> แสดงรูป + ให้คะแนนดาว + ปุ่มกดรับ */}
            {job.dropoff_photo_url && (
              <div className="space-y-2 bg-amber-50 p-3 rounded-xl border border-amber-200">
                <div className="font-black text-amber-900">ภาพจุดวางสินค้าจากผู้ส่ง:</div>
                <img src={job.dropoff_photo_url} alt="dropoff" className="w-full h-36 object-cover rounded-lg border" />
                <div className="flex items-center gap-1 justify-center py-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} type="button" onClick={() => setRating(n)}>
                      <Star size={22} className={n <= rating ? "text-amber-500 fill-amber-500" : "text-slate-300"} />
                    </button>
                  ))}
                </div>
                <input
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="คำชมหรือข้อเสนอแนะถึงผู้ส่ง (ไม่บังคับ)..."
                  className="w-full rounded-lg border px-2.5 py-1.5 bg-white"
                />
                <button
                  type="button"
                  disabled={confirming}
                  onClick={handleConfirmReceive}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 text-white font-extrabold flex items-center justify-center gap-1"
                >
                  <CheckCircle2 size={15} /> {confirming ? "กำลังบันทึก..." : "ยืนยันได้รับสินค้าและให้คะแนน"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}