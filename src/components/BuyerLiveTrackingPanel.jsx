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
  Maximize2,
  Minimize2,
  Layers,
} from "lucide-react";

const API_BASE = `${import.meta.env.VITE_API_URL || "https://api.banrao.life"}/api`;

function parseBangkokTimestamp(ts) {
  if (!ts) return NaN;
  const s = String(ts).trim();
  if (/[zZ]|[+-]\d{2}:?\d{2}$/.test(s)) {
    return new Date(s).getTime();
  }
  return new Date(`${s.replace(" ", "T")}+07:00`).getTime();
}

export default function BuyerLiveTrackingPanel({ orderId, buyerAccountId, onOrderCompleted }) {
  const [trackData, setTrackData] = useState(null);
  const [deliveryMode, setDeliveryMode] = useState("HAND_TO_ME");
  const [dropNote, setDropNote] = useState("");
  const [rating, setRating] = useState(5);
  const [reviewNote, setReviewNote] = useState("");
  const [confirmCountdownSec, setConfirmCountdownSec] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [isMapExpanded, setIsMapExpanded] = useState(false);
  const [mapLayerType, setMapLayerType] = useState("m"); // "m" = ถนน, "y" = ดาวเทียม

  const mapBoxRef = useRef(null);
  const mapRef = useRef(null);
  const tileLayerRef = useRef(null);
  const markersLayerRef = useRef(null);
  const pointsRef = useRef([]);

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

  // ล้าง instance แผนที่เมื่อปิดหรือเปลี่ยนออเดอร์
  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        tileLayerRef.current = null;
        markersLayerRef.current = null;
      }
    };
  }, [orderId]);

  // ตรวจจับการเปลี่ยนขนาดกล่องแผนที่จริง (ทั้งตอนเปิดครั้งแรกและตอนกดย่อ/ขยาย)
  useEffect(() => {
    const el = mapBoxRef.current;
    if (!el) return;

    const refreshMapSize = () => {
      const map = mapRef.current;
      if (!map) return;
      map.invalidateSize({ animate: false });
      const pts = pointsRef.current;
      if (pts.length > 1) {
        map.fitBounds(pts, { padding: [24, 24], maxZoom: 16, animate: false });
      } else if (pts.length === 1) {
        map.setView(pts[0], 15, { animate: false });
      }
    };

    const observer = new ResizeObserver(() => {
      refreshMapSize();
    });
    observer.observe(el);

    const t1 = setTimeout(refreshMapSize, 50);
    const t2 = setTimeout(refreshMapSize, 250);

    return () => {
      observer.disconnect();
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [isMapExpanded, Boolean(trackData?.job)]);

  // สลับชั้นภาพแผนที่ (ถนน / ดาวเทียม) พร้อมระบบสำรองอัตโนมัติหากภาพโหลดไม่ขึ้น
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }

    let switchedToFallback = false;
    const primaryUrl =
      mapLayerType === "y"
        ? "https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}"
        : "https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}";

    const layer = L.tileLayer(primaryUrl, {
      subdomains: ["0", "1", "2", "3"],
      maxZoom: 19,
    });

    layer.on("tileerror", () => {
      if (switchedToFallback || !mapRef.current) return;
      switchedToFallback = true;
      mapRef.current.removeLayer(layer);

      const fallbackUrl =
        mapLayerType === "y"
          ? "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
          : "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";

      const fallbackLayer = L.tileLayer(fallbackUrl, {
        maxZoom: 19,
      }).addTo(mapRef.current);
      tileLayerRef.current = fallbackLayer;
    });

    layer.addTo(map);
    tileLayerRef.current = layer;
  }, [mapLayerType, Boolean(trackData?.job)]);

  // นับถอยหลัง 5 นาทีให้ลูกค้ากดรับสินค้า (เวลาไทย Asia/Bangkok)
  useEffect(() => {
    const deadline = trackData?.job?.buyer_confirm_deadline_at;
    if (!deadline || trackData?.job?.status !== "DELIVERED_PENDING_CONFIRM") {
      setConfirmCountdownSec(null);
      return;
    }
    const deadlineMs = parseBangkokTimestamp(deadline);
    const tick = () => {
      const left = Math.max(0, Math.floor((deadlineMs - Date.now()) / 1000));
      setConfirmCountdownSec(left);
    };
    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, [trackData?.job?.buyer_confirm_deadline_at, trackData?.job?.status]);

  // แผนที่ติดตามพิกัดรถไรเดอร์แบบเรียลไทม์ฝั่งลูกค้า
  useEffect(() => {
    const order = trackData?.order;
    const gps = trackData?.latest_gps;
    if (!mapBoxRef.current || !order) return;

    const riderLat = Number(gps?.lat || order.shop_lat || 16.4189);
    const riderLng = Number(gps?.lng || order.shop_lng || 101.1588);

    if (!mapRef.current) {
      mapRef.current = L.map(mapBoxRef.current, {
        center: [riderLat, riderLng],
        zoom: 15,
        zoomControl: false,
      });

      let switchedToFallback = false;
      const initialLayer = L.tileLayer(
        "https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}",
        {
          subdomains: ["0", "1", "2", "3"],
          maxZoom: 19,
        }
      );
      initialLayer.on("tileerror", () => {
        if (switchedToFallback || !mapRef.current) return;
        switchedToFallback = true;
        mapRef.current.removeLayer(initialLayer);
        const osm = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
        }).addTo(mapRef.current);
        tileLayerRef.current = osm;
      });
      initialLayer.addTo(mapRef.current);
      tileLayerRef.current = initialLayer;

      markersLayerRef.current = L.layerGroup().addTo(mapRef.current);
    }

    const layer = markersLayerRef.current;
    layer.clearLayers();
    const pts = [];

    if (order.shop_lat && order.shop_lng) {
      const p = [Number(order.shop_lat), Number(order.shop_lng)];
      pts.push(p);
      L.circleMarker(p, { radius: 6, color: "#16a34a", fillOpacity: 1 })
        .bindTooltip("ร้านค้า")
        .addTo(layer);
    }
    if (order.delivery_lat && order.delivery_lng) {
      const p = [Number(order.delivery_lat), Number(order.delivery_lng)];
      pts.push(p);
      L.circleMarker(p, { radius: 6, color: "#dc2626", fillOpacity: 1 })
        .bindTooltip("จุดส่งของคุณ")
        .addTo(layer);
    }
    if (gps?.lat && gps?.lng) {
      const p = [Number(gps.lat), Number(gps.lng)];
      pts.push(p);
      const riderIcon = L.divIcon({
        html: `<div style="background:#0f172a;color:#fff;padding:2px 6px;border-radius:999px;font-size:10px;font-weight:800;border:1.5px solid #10b981;white-space:nowrap;">🛵 ไรเดอร์</div>`,
        className: "",
      });
      L.marker(p, { icon: riderIcon }).addTo(layer);
    }

    pointsRef.current = pts;
    mapRef.current.invalidateSize({ animate: false });

    if (pts.length > 1) {
      mapRef.current.fitBounds(pts, { padding: [24, 24], maxZoom: 16 });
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
    <div className="mt-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-left">
      <div className="flex items-center justify-between gap-1">
        <span className="text-[11px] font-black text-slate-900 flex items-center gap-1 truncate">
          <MapPin size={13} className="text-emerald-600 shrink-0" />
          <span className="truncate">{job.shipper_name || "ไรเดอร์บ้านเรา"} ({job.vehicle_plate || "-"})</span>
        </span>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setMapLayerType((t) => (t === "m" ? "y" : "m"))}
            className="px-2 py-0.5 rounded bg-white border border-slate-300 text-[10px] font-bold text-slate-700 flex items-center gap-1"
          >
            <Layers size={10} />
            {mapLayerType === "m" ? "ดาวเทียม" : "ถนน"}
          </button>
          <button
            type="button"
            onClick={() => setIsMapExpanded((v) => !v)}
            className="px-2 py-0.5 rounded bg-white border border-slate-300 text-[10px] font-bold text-slate-700 flex items-center gap-1"
          >
            {isMapExpanded ? <Minimize2 size={10} /> : <Maximize2 size={10} />}
            {isMapExpanded ? "ย่อแผนที่" : "ขยาย"}
          </button>
        </div>
      </div>

      {/* แผนที่เรียลไทม์ขนาดกะทัดรัด */}
      <div
        ref={mapBoxRef}
        className={`w-full rounded-lg overflow-hidden border border-slate-300 bg-slate-200 z-0 ${
          isMapExpanded ? "h-56" : "h-28"
        }`}
      />

      {/* รูปเซลฟี่ผู้ส่งคู่กับสินค้า */}
      {job.shipper_pickup_selfie && (
        <div className="p-2 rounded-lg bg-white border border-slate-200 flex items-center gap-2.5">
          <img
            src={job.shipper_pickup_selfie}
            alt="Shipper Selfie"
            className="w-11 h-11 rounded-lg object-cover border border-emerald-400 shrink-0"
          />
          <div className="min-w-0">
            <div className="text-[11px] font-black text-slate-900 truncate">
              ผู้ส่งรับสินค้าออกจากร้านแล้ว
            </div>
            <div className="text-[10px] text-slate-500 font-bold leading-tight">
              ถ่ายภาพยืนยันคู่กับสินค้าเรียบร้อย กำลังเดินทาง
            </div>
          </div>
        </div>
      )}

      {/* ตัวเลือกวิธีรับสินค้าแบบกะทัดรัด */}
      {["ACCEPTED", "MERCHANT_HANDED_OVER", "PICKED_UP"].includes(job.status) && (
        <div className="p-2 rounded-lg bg-white border border-slate-200 space-y-1.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDeliveryMode("HAND_TO_ME")}
              className={`flex-1 py-1.5 px-2 rounded-lg border text-[11px] font-black flex items-center justify-center gap-1 ${
                deliveryMode === "HAND_TO_ME"
                  ? "bg-emerald-600 text-white border-emerald-600"
                  : "bg-slate-50 text-slate-700 border-slate-200"
              }`}
            >
              <Hand size={12} /> รับเอง
            </button>
            <button
              type="button"
              onClick={() => setDeliveryMode("LEAVE_AT_DROP")}
              className={`flex-1 py-1.5 px-2 rounded-lg border text-[11px] font-black flex items-center justify-center gap-1 ${
                deliveryMode === "LEAVE_AT_DROP"
                  ? "bg-amber-500 text-slate-950 border-amber-500"
                  : "bg-slate-50 text-slate-700 border-slate-200"
              }`}
            >
              <Home size={12} /> ฝากวาง
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleSavePreference}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-black flex items-center gap-1 shrink-0"
            >
              <Send size={11} /> แจ้ง
            </button>
          </div>

          {deliveryMode === "LEAVE_AT_DROP" && (
            <input
              type="text"
              value={dropNote}
              onChange={(e) => setDropNote(e.target.value)}
              placeholder="ระบุจุดวาง เช่น โต๊ะหน้าบ้าน / ป้อมยาม..."
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-[11px] font-bold"
            />
          )}
        </div>
      )}

      {/* เมื่อไรเดอร์ส่งถึงที่หมายแล้ว */}
      {job.status === "DELIVERED_PENDING_CONFIRM" && (
        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-500 space-y-2">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-black text-emerald-950 flex items-center gap-1">
              <PackageCheck size={14} className="text-emerald-600" /> สินค้าถึงที่หมายแล้ว!
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                diffMin >= 0 ? "bg-emerald-600 text-white" : "bg-rose-600 text-white"
              }`}
            >
              {diffMin >= 0
                ? `ก่อนกำหนด ${diffMin} น.`
                : `เกินเวลา ${Math.abs(diffMin)} น.`}
            </span>
          </div>

          {job.shipper_dropoff_photo && (
            <img
              src={job.shipper_dropoff_photo}
              alt="Dropoff Proof"
              className="w-full h-28 object-cover rounded-lg border border-emerald-300"
            />
          )}

          {confirmCountdownSec !== null && (
            <div className="text-[10px] font-bold text-amber-900 bg-amber-100 px-2 py-1 rounded-md flex items-center gap-1">
              <Clock size={12} className="shrink-0" />
              <span>
                กดรับภายใน {Math.floor(confirmCountdownSec / 60)}:
                {String(confirmCountdownSec % 60).padStart(2, "0")} น. (เกินเวลาถือว่ารับอัตโนมัติ)
              </span>
            </div>
          )}

          {/* รีวิวดาวขนาดกะทัดรัด */}
          <div className="flex items-center justify-between bg-white px-2.5 py-1.5 rounded-lg border border-slate-200">
            <span className="text-[11px] font-black text-slate-700">ให้คะแนน:</span>
            <div className="flex items-center gap-0.5">
              {[1, 2, 3, 4, 5].map((starVal) => (
                <button
                  key={starVal}
                  type="button"
                  onClick={() => setRating(starVal)}
                  className="p-0.5"
                >
                  <Star
                    size={16}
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
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px]"
          />

          <button
            type="button"
            disabled={submitting}
            onClick={handleConfirmReceive}
            className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-xs"
          >
            <CheckCircle2 size={14} /> ยืนยันรับสินค้า & จบออเดอร์
          </button>

          {canRejectLate && (
            <button
              type="button"
              disabled={submitting}
              onClick={handleRejectLate}
              className="w-full py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-black text-[11px] flex items-center justify-center gap-1"
            >
              <AlertOctagon size={13} /> ปฏิเสธรับสินค้า (ส่งช้าเกิน 5 นาที)
            </button>
          )}
        </div>
      )}
    </div>
  );
}