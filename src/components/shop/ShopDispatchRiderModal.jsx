import React, { useEffect, useState } from "react";
import {
  Truck,
  Heart,
  Radio,
  MapPin,
  Star,
  Clock,
  CheckCircle2,
  X,
  RefreshCw,
  User,
  Send,
  AlertCircle,
} from "lucide-react";

const API_BASE = `${import.meta.env.VITE_API_URL || "https://api.banrao.life"}/api`;

export default function ShopDispatchRiderModal({
  isOpen,
  onClose,
  shopId,
  order,
  packedPhotoUrl = null,
  onDispatched,
}) {
  const [riders, setRiders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submittingId, setSubmittingId] = useState("");
  const [filterMode, setFilterMode] = useState("PREFERRED"); // 'PREFERRED' | 'ALL'

  const fetchRiders = async () => {
    if (!shopId) return;
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/merchant/riders-availability/${shopId}`);
      const data = await res.json();
      if (data.success) {
        setRiders(Array.isArray(data.riders) ? data.riders : []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen || !shopId) return;
    fetchRiders();
    const iv = setInterval(fetchRiders, 5000); // รีเฟรชสถานะรถและระยะห่างทุก 5 วิ
    return () => clearInterval(iv);
  }, [isOpen, shopId]);

  if (!isOpen || !order) return null;

  const preferredRiders = riders.filter((r) => r.relation_type === "PREFERRED");
  const displayedRiders =
    filterMode === "PREFERRED" && preferredRiders.length > 0 ? preferredRiders : riders;
const handleDispatch = async (mode, targetAccountId = null) => {
    setSubmittingId(mode === "BOARD" ? "BOARD" : String(targetAccountId));
    try {
      if (mode === "BOARD") {
        // 1. เรียกเส้นเดิมของระบบเพื่อคำนวณระยะทางเป็นเมตร + ดึงข้อมูลร้านค้าครบถ้วนขึ้นกระดานกลาง
        const boardRes = await fetch(`${API_BASE}/shipper/jobs/dispatch-from-order`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ order_id: order.order_id }),
        });
        const boardData = await boardRes.json();
        if (!boardData.success) {
          throw new Error(boardData.message || "ส่งงานขึ้นกระดานรับงานไม่สำเร็จ");
        }

        // 2. อัปเดตสถานะโหมดกระดานทั่วไปและรูปหลังแพ็คให้ตรงกัน
        const syncRes = await fetch(`${API_BASE}/merchant/orders/${order.order_id}/dispatch`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            shop_id: shopId,
            dispatch_mode: "BOARD",
            target_shipper_account_id: null,
            packed_photo_url: packedPhotoUrl,
          }),
        });
        const syncData = await syncRes.json();

        alert(syncData.message || boardData.message || "ส่งงานขึ้นกระดานรับงานเรียบร้อยแล้ว!");
        onDispatched?.(syncData.job || boardData.job);
        onClose?.();
        return;
      }

      // กรณีเรียกตรงรถที่พึงพอใจ (PREFERRED_RIDER): ตรวจสถานะว่าง/ออนไลน์และล็อกสิทธิ์ 2 นาทีก่อนเสมอ
      const res = await fetch(`${API_BASE}/merchant/orders/${order.order_id}/dispatch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shop_id: shopId,
          dispatch_mode: "PREFERRED_RIDER",
          target_shipper_account_id: targetAccountId,
          packed_photo_url: packedPhotoUrl,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);

      alert(data.message);
      onDispatched?.(data.job);
      onClose?.();
    } catch (err) {
      alert(err.message);
      fetchRiders();
    } finally {
      setSubmittingId("");
    }
  };


  const renderStatusBadge = (r) => {
    const hasGps = r.distance_km != null;

    switch (r.availability_status) {
      case "AVAILABLE":
        if (hasGps) {
          return (
            <span className="px-2.5 py-1 rounded-full bg-emerald-500 text-white shadow-sm text-[10px] font-black flex items-center gap-1.5">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-90" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-lime-300" />
              </span>
              พร้อมรับงานจริง
            </span>
          );
        }
        return (
          <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-400 text-[10px] font-black flex items-center gap-1.5">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-500 opacity-85" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-500" />
            </span>
            ว่าง • รอพิกัด GPS
          </span>
        );
      case "BUSY":
        return (
          <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-300 text-[10px] font-black">
            ติดงานส่งของอยู่
          </span>
        );
      case "OFFLINE":
        return (
          <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold">
            ไม่ออนไลน์
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold">
            ปิดการรับงาน
          </span>
        );
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 overflow-y-auto">
      <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="p-3.5 bg-slate-900 text-white flex items-center justify-between gap-2">
          <div>
            <div className="text-sm font-black flex items-center gap-1.5">
              <Truck size={17} className="text-emerald-400" />
              แพ็คสำเร็จ • เลือกวิธีเรียกรถจัดส่ง
            </div>
            <div className="text-[11px] text-slate-300 mt-0.5">
              ออเดอร์ #{order.order_no || String(order.order_id).slice(0, 8)} • ค่าส่ง ฿
              {Number(order.delivery_fee || 0).toLocaleString()}
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={fetchRiders}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
              title="รีเฟรชสถานะรถ"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        <div className="p-3.5 space-y-3 max-h-[78vh] overflow-y-auto">
          {/* ทางเลือกที่ 1: โพสต์ขึ้นกระดานรับงานทั่วไป */}
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-400 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-black text-emerald-950 flex items-center gap-1">
                <Radio size={14} className="text-emerald-600" />
                โพสต์ขึ้นกระดานรับงานทั่วไป (Board)
              </div>
              <div className="text-[10px] text-emerald-800 mt-0.5">
                กระจายงานให้ไรเดอร์ทุกคนในรัศมีร้านเห็นและกดรับทันที
              </div>
            </div>
            <button
              type="button"
              disabled={Boolean(submittingId)}
              onClick={() => handleDispatch("BOARD")}
              className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-black flex items-center gap-1 shrink-0 shadow-xs"
            >
              <Send size={13} />
              {submittingId === "BOARD" ? "กำลังโพสต์..." : "โพสต์ Board"}
            </button>
          </div>

          {/* ทางเลือกที่ 2: เรียกใช้รถที่พึงพอใจ / เคยส่งให้ร้าน */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-slate-900 flex items-center gap-1">
                <Heart size={14} className="text-rose-500 fill-rose-500" />
                เรียกใช้รถที่พึงพอใจ / เคยส่งให้ร้าน
              </span>

              {preferredRiders.length > 0 && (
                <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg text-[10px] font-bold">
                  <button
                    type="button"
                    onClick={() => setFilterMode("PREFERRED")}
                    className={`px-2 py-0.5 rounded-md ${
                      filterMode === "PREFERRED" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600"
                    }`}
                  >
                    พึงพอใจ ({preferredRiders.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterMode("ALL")}
                    className={`px-2 py-0.5 rounded-md ${
                      filterMode === "ALL" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600"
                    }`}
                  >
                    ทั้งหมด ({riders.length})
                  </button>
                </div>
              )}
            </div>

            {displayedRiders.length === 0 ? (
              <div className="p-5 rounded-xl border border-dashed border-slate-300 text-center text-xs text-slate-500 space-y-1">
                <AlertCircle size={18} className="mx-auto text-slate-400" />
                <div>ยังไม่มีรายชื่อรถที่พึงพอใจในร้านนี้</div>
                <div className="text-[10px]">
                  กด <strong>"โพสต์ Board"</strong> ด้านบนได้เลย เมื่อไรเดอร์ส่งสำเร็จร้านสามารถกดปุ่ม ❤️ ตั้งเป็นรถที่พึงพอใจได้ทันที
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                {displayedRiders.map((r) => {
                  const isBusyCalling = submittingId === String(r.account_id);
                  return (
                    <div
                      key={r.account_id}
                      className={`p-2.5 rounded-xl border transition ${
                        r.can_call_direct
                          ? "bg-white border-slate-200 hover:border-amber-400"
                          : "bg-slate-50 border-slate-200 opacity-80"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {r.shipper_avatar ? (
                            <img
                              src={r.shipper_avatar}
                              alt={r.shipper_name}
                              className="w-11 h-11 rounded-full object-cover border border-slate-300 shrink-0"
                            />
                          ) : (
                            <div className="w-11 h-11 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center shrink-0">
                              <User size={18} />
                            </div>
                          )}

                          <div className="min-w-0">
                            <div className="flex items-center gap-1 flex-wrap">
                              <span className="text-xs font-black text-slate-900 truncate">
                                {r.shipper_name}
                              </span>
                              {r.relation_type === "PREFERRED" && (
                                <span className="px-1.5 py-0.2 rounded bg-rose-100 text-rose-700 text-[9px] font-black">
                                  ❤️ พึงพอใจ
                                </span>
                              )}
                            </div>

                            <div className="text-[11px] font-bold text-slate-700 mt-0.5">
                              ทะเบียน: <span className="text-slate-950">{r.license_plate}</span> •{" "}
                              <span className="text-emerald-700 font-extrabold inline-flex items-center gap-0.5">
                                <MapPin size={10} />
                                {r.distance_km != null ? `ห่างร้าน ${r.distance_km} กม.` : "ไม่พบพิกัดล่าสุด"}
                              </span>
                            </div>

                            <div className="flex items-center gap-2 text-[10px] text-slate-500 mt-1 flex-wrap">
                              <span className="flex items-center gap-0.5 text-amber-600 font-bold">
                                <Star size={10} className="fill-amber-400 text-amber-400" />
                                ลูกค้า {r.customer_avg_rating || "5.0"}
                              </span>
                              <span>•</span>
                              <span className="flex items-center gap-0.5 text-emerald-700 font-bold">
                                <Clock size={10} /> ตรงเวลา {r.on_time_percent}%
                              </span>
                              <span>• ส่งร้านนี้ {r.shop_completed_count} ครั้ง</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1.5 shrink-0">
                          {renderStatusBadge(r)}
                          <button
                            type="button"
                            disabled={!r.can_call_direct || Boolean(submittingId)}
                            onClick={() => handleDispatch("PREFERRED_RIDER", r.account_id)}
                            className={`px-3 py-1.5 rounded-lg text-[11px] font-black flex items-center gap-1 ${
                              r.can_call_direct
                                ? "bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-2xs"
                                : "bg-slate-200 text-slate-400 cursor-not-allowed"
                            }`}
                          >
                            <CheckCircle2 size={12} />
                            {isBusyCalling ? "กำลังเรียก..." : "เรียกคันนี้"}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}