import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import {
  MapPin,
  PackageCheck,
  Hand,
  Home,
  Star,
  Clock,
  AlertOctagon,
  CheckCircle2,
  Send,
} from "lucide-react";

const API_BASE = `${import.meta.env.VITE_API_URL || "https://api.banrao.life"}/api`;

export default function BuyerLiveTrackingPanel({ orderId, buyerAccountId, onOrderCompleted }) {
  const [trackData, setTrackData] = useState(null);
  const [deliveryMode, setDeliveryMode] = useState("HAND_TO_ME");
  const [dropNote, setDropNote] = useState("");
  const [rating, setRating] = useState(5);
  const [reviewNote, setReviewNote] = useState("");
  const [confirmCountdownSec, setConfirmCountdownSec] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const mapBoxRef = useRef(null);
  const mapRef = useRef(null);
  const markersLayerRef = useRef(null);

  const fetchTracking = async () => {
    if (!orderId) return;
    try {
      const res = await fetch(`${API_BASE}/delivery/track/${orderId}`);
      const data = await res.json();
      if (data.success) {
        setTrackData(data);
        if (data.job?.buyer_delivery_mode) {
          setDeliveryMode(data.job.buyer_delivery_mode);
        }
        if (data.job?.buyer_drop_note && !dropNote) {
          setDropNote(data.job.buyer_drop_note);
        }
      }
    } catch {
      // ignore polling error
    }
  };

  useEffect(() => {
    fetchTracking();
    const iv = setInterval(fetchTracking, 5000);
    return () => clearInterval(iv);
  }, [orderId]);

  // นับถอยหลัง 5 นาทีให้ลูกค้ากดรับสินค้า (ถ้าไม่กดใน 5 นาที ถือว่ายอมรับอัตโนมัติ)
  useEffect(() => {
    const deadline = trackData?.job?.buyer_confirm_deadline_at;
    if (!deadline || trackData?.job?.status !== "DELIVERED_PENDING_CONFIRM") {
      setConfirmCountdownSec(null);
      return;
    }
    const tick = () => {
      const left = Math.max(0, Math.floor((new Date(deadline).getTime() - Date.now()) / 1000));
      setConfirmCountdownSec(left);
    };
    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, [trackData?.job?.buyer_confirm_deadline_at, trackData?.job?.status]);

  // แผนที่ติดตามพิกัดรถไรเดอร์แบบเรียลไทม์ฝั่งลูกค้า
  useEffect(() => {
    const job = trackData?.job;
    const order = trackData?.order;
    const gps = trackData?.latest_gps;
    if (!mapBoxRef.current || !order) return;

    const riderLat = Number(gps?.lat || order.shop_lat || 13.7563);
    const riderLng = Number(gps?.lng || order.shop_lng || 100.5018);

    if (!mapRef.current) {
      mapRef.current = L.map(mapBoxRef.current, {
        center: [riderLat, riderLng],
        zoom: 15,
        zoomControl: false,
      });
      L.tileLayer("https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}", {
        subdomains: ["0", "1", "2", "3"],
        maxZoom: 19,
      }).addTo(mapRef.current);
      markersLayerRef.current = L.layerGroup().addTo(mapRef.current);
    }

    const layer = markersLayerRef.current;
    layer.clearLayers();
    const pts = [];

    if (order.shop_lat && order.shop_lng) {
      const p = [Number(order.shop_lat), Number(order.shop_lng)];
      pts.push(p);
      L.circleMarker(p, { radius: 7, color: "#16a34a", fillOpacity: 1 })
        .bindTooltip("ร้านค้า")
        .addTo(layer);
    }
    if (order.delivery_lat && order.delivery_lng) {
      const p = [Number(order.delivery_lat), Number(order.delivery_lng)];
      pts.push(p);
      L.circleMarker(p, { radius: 7, color: "#dc2626", fillOpacity: 1 })
        .bindTooltip("จุดส่งของคุณ")
        .addTo(layer);
    }
    if (gps?.lat && gps?.lng) {
      const p = [Number(gps.lat), Number(gps.lng)];
      pts.push(p);
      const riderIcon = L.divIcon({
        html: `<div style="background:#0f172a;color:#fff;padding:4px 8px;border-radius:999px;font-size:11px;font-weight:800;border:2px solid #10b981;white-space:nowrap;">🛵 ไรเดอร์</div>`,
        className: "",
      });
      L.marker(p, { icon: riderIcon }).addTo(layer);
    }

    if (pts.length > 1) {
      mapRef.current.fitBounds(pts, { padding: [28, 28], maxZoom: 16 });
    } else if (pts.length === 1) {
      mapRef.current.setView(pts[0], 15);
    }
  }, [trackData]);

  const job = trackData?.job;
  if (!job) return null;

  const handleSavePreference = async () => {
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/delivery/buyer/preference`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          job_id: job.job_id,
          order_id: orderId,
          buyer_account_id: buyerAccountId,
          delivery_mode: deliveryMode,
          drop_note: dropNote,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      alert(data.message);
      fetchTracking();
    } catch (err) {
      alert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmReceive = async () => {
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/delivery/buyer/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          job_id: job.job_id,
          order_id: orderId,
          rating,
          review_note: reviewNote,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      alert(data.message);
      fetchTracking();
      onOrderCompleted?.();
    } catch (err) {
      alert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRejectLate = async () => {
    if (!window.confirm("ยืนยันปฏิเสธรับสินค้าเนื่องจากส่งช้าเกิน 5 นาที? ระบบจะตรวจสอบพิกัด GPS ของผู้ส่ง")) {
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/delivery/buyer/reject-late`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          job_id: job.job_id,
          order_id: orderId,
          reason: "ส่งสินค้าช้าเกินกำหนดมากกว่า 5 นาที",
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      alert(data.message);
      fetchTracking();
      onOrderCompleted?.();
    } catch (err) {
      alert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const diffMin = Number(job.delivery_time_diff_minutes || 0);
  const canRejectLate = job.status === "DELIVERED_PENDING_CONFIRM" && diffMin < -5;

  return (
    <div className="mt-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3 text-left">
      <div className="flex items-center justify-between">
        <span className="text-xs font-black text-slate-900 flex items-center gap-1.5">
          <MapPin size={15} className="text-emerald-600" /> ติดตามคนส่งสินค้าเรียลไทม์
        </span>
        <span className="text-[11px] font-extrabold text-emerald-700">
          {job.shipper_name || "ไรเดอร์บ้านเรา"} ({job.vehicle_plate || "-"})
        </span>
      </div>

      {/* แผนที่เรียลไทม์ฝั่งลูกค้า */}
      <div ref={mapBoxRef} className="w-full h-44 rounded-xl overflow-hidden border border-slate-300 z-0" />

      {/* รูปเซลฟี่ผู้ส่งคู่กับสินค้า */}
      {job.shipper_pickup_selfie && (
        <div className="p-2.5 rounded-xl bg-white border border-slate-200 flex items-center gap-3">
          <img
            src={job.shipper_pickup_selfie}
            alt="Shipper Selfie"
            className="w-16 h-16 rounded-xl object-cover border border-emerald-400 shrink-0"
          />
          <div className="text-xs">
            <div className="font-black text-slate-900">ผู้ส่งรับสินค้าออกจากร้านแล้ว</div>
            <div className="text-[11px] text-slate-500 font-bold">
              ถ่ายภาพยืนยันคู่กับสินค้าเรียบร้อย กำลังเดินทางไปหาคุณ
            </div>
          </div>
        </div>
      )}

      {/* ตัวเลือกวิธีรับสินค้า: รับด้วยตนเอง หรือ ฝากวางไว้ที่... */}
      {["ACCEPTED", "MERCHANT_HANDED_OVER", "PICKED_UP"].includes(job.status) && (
        <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2">
          <div className="text-xs font-black text-slate-800">เลือกวิธีรับสินค้า (แจ้งคนขับทันที):</div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setDeliveryMode("HAND_TO_ME")}
              className={`py-2 px-2.5 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 ${
                deliveryMode === "HAND_TO_ME"
                  ? "bg-emerald-600 text-white border-emerald-600"
                  : "bg-slate-50 text-slate-700 border-slate-200"
              }`}
            >
              <Hand size={14} /> รับด้วยตนเอง
            </button>
            <button
              type="button"
              onClick={() => setDeliveryMode("LEAVE_AT_DROP")}
              className={`py-2 px-2.5 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 ${
                deliveryMode === "LEAVE_AT_DROP"
                  ? "bg-amber-500 text-slate-950 border-amber-500"
                  : "bg-slate-50 text-slate-700 border-slate-200"
              }`}
            >
              <Home size={14} /> ฝากวางไว้ที่...
            </button>
          </div>

          {deliveryMode === "LEAVE_AT_DROP" && (
            <input
              type="text"
              value={dropNote}
              onChange={(e) => setDropNote(e.target.value)}
              placeholder="ระบุจุดวาง เช่น โต๊ะหน้าบ้าน / ฝากไว้ป้อมยาม..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
            />
          )}

          <button
            type="button"
            disabled={submitting}
            onClick={handleSavePreference}
            className="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black flex items-center justify-center gap-1.5"
          >
            <Send size={13} /> กดแจ้งคนขับ
          </button>
        </div>
      )}

      {/* เมื่อไรเดอร์ส่งถึงที่หมายแล้ว: แสดงรูปจุดส่ง + เวลาส่งก่อน/เกิน + นับถอยหลัง 5 นาที + รีวิวดาว */}
      {job.status === "DELIVERED_PENDING_CONFIRM" && (
        <div className="p-3 rounded-2xl bg-emerald-50 border-2 border-emerald-500 space-y-2.5">
          <div className="flex items-center justify-between flex-wrap gap-1">
            <span className="text-xs font-black text-emerald-950 flex items-center gap-1">
              <PackageCheck size={16} className="text-emerald-600" /> สินค้าถึงที่หมายแล้ว!
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-black ${
                diffMin >= 0 ? "bg-emerald-600 text-white" : "bg-rose-600 text-white"
              }`}
            >
              {diffMin >= 0
                ? `ส่งก่อนกำหนด ${diffMin} นาที`
                : `ส่งเกินเวลา ${Math.abs(diffMin)} นาที`}
            </span>
          </div>

          {job.shipper_dropoff_photo && (
            <img
              src={job.shipper_dropoff_photo}
              alt="Dropoff Proof"
              className="w-full h-40 object-cover rounded-xl border border-emerald-300"
            />
          )}

          {confirmCountdownSec !== null && (
            <div className="text-[11px] font-extrabold text-amber-800 bg-amber-100 px-2.5 py-1.5 rounded-lg flex items-center gap-1.5">
              <Clock size={14} />
              <span>
                กรุณากดรับสินค้าภายใน{" "}
                {Math.floor(confirmCountdownSec / 60)}:{String(confirmCountdownSec % 60).padStart(2, "0")}{" "}
                นาที (หากไม่กดระบบจะถือว่ายอมรับอัตโนมัติ)
              </span>
            </div>
          )}

          {/* รีวิวดาว */}
          <div className="flex items-center justify-between bg-white px-3 py-2 rounded-xl border border-slate-200">
            <span className="text-xs font-black text-slate-700">ให้คะแนนคนส่ง:</span>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((starVal) => (
                <button
                  key={starVal}
                  type="button"
                  onClick={() => setRating(starVal)}
                  className="p-0.5"
                >
                  <Star
                    size={20}
                    className={
                      starVal <= rating
                        ? "fill-amber-400 text-amber-400"
                        : "text-slate-300"
                    }
                  />
                </button>
              ))}
            </div>
          </div>

          <input
            type="text"
            value={reviewNote}
            onChange={(e) => setReviewNote(e.target.value)}
            placeholder="เขียนรีวิวเพิ่มเติม (ไม่บังคับ)..."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
          />

          <button
            type="button"
            disabled={submitting}
            onClick={handleConfirmReceive}
            className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow"
          >
            <CheckCircle2 size={16} /> ยืนยันรับสินค้า & จบออเดอร์
          </button>

          {canRejectLate && (
            <button
              type="button"
              disabled={submitting}
              onClick={handleRejectLate}
              className="w-full py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs flex items-center justify-center gap-1.5"
            >
              <AlertOctagon size={15} /> ปฏิเสธรับสินค้า (ส่งช้าเกิน 5 นาที)
            </button>
          )}
        </div>
      )}
    </div>
  );
}