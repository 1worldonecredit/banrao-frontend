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
  Crosshair,
  ShieldCheck,
  KeyRound,
} from "lucide-react";
import CompactNumPad from "./CompactNumPad";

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
  const [accountPin, setAccountPin] = useState("");
  const [showPinPad, setShowPinPad] = useState(false);
  const [preRating, setPreRating] = useState(5);
  const [preReviewNote, setPreReviewNote] = useState("");

  const [rating, setRating] = useState(5);
  const [reviewNote, setReviewNote] = useState("");
  const [confirmCountdownSec, setConfirmCountdownSec] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [isMapExpanded, setIsMapExpanded] = useState(false);
  const [mapLayerType, setMapLayerType] = useState("m");

  const mapBoxRef = useRef(null);
  const mapRef = useRef(null);
  const tileLayerRef = useRef(null);
  const markersLayerRef = useRef(null);
  const pointsRef = useRef([]);
  const hasFittedInitialRef = useRef(false);
  const hasEditedPreferenceRef = useRef(false);

  const fetchTracking = async () => {
    if (!orderId) return;
    try {
      const res = await fetch(`${API_BASE}/delivery/track/${orderId}`);
      const data = await res.json();
      if (data.success) {
        setTrackData(data);
        if (!hasEditedPreferenceRef.current) {
          if (data.job?.buyer_delivery_mode) {
            setDeliveryMode(data.job.buyer_delivery_mode);
          }
          if (data.job?.buyer_drop_note !== undefined && data.job?.buyer_drop_note !== null) {
            setDropNote(data.job.buyer_drop_note);
          }
        }
      }
    } catch {
      // ignore polling error
    }
  };

  useEffect(() => {
    hasEditedPreferenceRef.current = false;
    hasFittedInitialRef.current = false;
    fetchTracking();
    const iv = setInterval(fetchTracking, 5000);
    return () => clearInterval(iv);
  }, [orderId]);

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

  const recenterAndRedrawMap = () => {
    const map = mapRef.current;
    if (!map) return;
    map.invalidateSize({ animate: false, pan: false });
    tileLayerRef.current?.redraw();
    const pts = pointsRef.current;
    if (pts.length > 1) {
      map.fitBounds(pts, { padding: [26, 26], maxZoom: 16, animate: false });
    } else if (pts.length === 1) {
      map.setView(pts[0], 15, { animate: false });
    }
  };

  useEffect(() => {
    const el = mapBoxRef.current;
    if (!el) return;

    const observer = new ResizeObserver(() => {
      recenterAndRedrawMap();
    });
    observer.observe(el);

    const raf = requestAnimationFrame(() => recenterAndRedrawMap());
    const t1 = setTimeout(recenterAndRedrawMap, 80);
    const t2 = setTimeout(recenterAndRedrawMap, 300);

    return () => {
      observer.disconnect();
      cancelAnimationFrame(raf);
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [isMapExpanded, Boolean(trackData?.job)]);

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
    setTimeout(() => {
      mapRef.current?.invalidateSize({ animate: false });
      layer.redraw();
    }, 60);
  }, [mapLayerType, Boolean(trackData?.job)]);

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

    if (!hasFittedInitialRef.current && pts.length > 0) {
      hasFittedInitialRef.current = true;
      mapRef.current.invalidateSize({ animate: false });
      if (pts.length > 1) {
        mapRef.current.fitBounds(pts, { padding: [24, 24], maxZoom: 16 });
      } else {
        mapRef.current.setView(pts[0], 15);
      }
    }
  }, [trackData]);

  const job = trackData?.job;
  const order = trackData?.order;
  if (!job) return null;

  // ดึงรหัสรับสินค้า 6 หลักของออเดอร์เพื่อฝังลงในโน้ตให้ไรเดอร์อัตโนมัติ
  const orderDeliveryPin = String(
    job.dropoff_verify_code || job.pickup_verify_code || order?.verify_code || ""
  ).trim();

  const handleSavePreference = async () => {
    if (deliveryMode === "LEAVE_AT_DROP") {
      if (!dropNote.trim()) {
        return alert("กรุณาระบุจุดวางสินค้า เช่น โต๊ะหน้าบ้าน / ป้อม รปภ.");
      }
      if (accountPin.length !== 6) {
        setShowPinPad(true);
        return alert("กรุณากดรหัส PIN บัญชีของคุณ 6 หลัก เพื่อยืนยันตัวตนและยอมรับการฝากวาง");
      }
    }

    // ฝังรหัสรับสินค้า 6 หลักลงในโน้ตอัตโนมัติ (ป้องกันกรณีโทรหาลูกค้าไม่รับสาย)
    const cleanBaseNote = dropNote.replace(/\[รหัสรับสินค้า:\s*\d{6}\]\s*/g, "").trim();
    const embeddedDropNote =
      deliveryMode === "LEAVE_AT_DROP"
        ? orderDeliveryPin
          ? `[รหัสรับสินค้า: ${orderDeliveryPin}] ${cleanBaseNote}`
          : cleanBaseNote
        : cleanBaseNote;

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
          drop_note: embeddedDropNote,
          account_pin: deliveryMode === "LEAVE_AT_DROP" ? accountPin : null,
          pre_rating: deliveryMode === "LEAVE_AT_DROP" ? preRating : null,
          pre_review_note: deliveryMode === "LEAVE_AT_DROP" ? preReviewNote : null,
          auto_accept_on_photo: deliveryMode === "LEAVE_AT_DROP",
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      hasEditedPreferenceRef.current = false;
      setDropNote(embeddedDropNote);
      setShowPinPad(false);
      alert(
        data.message ||
          "ยืนยันตัวตนด้วย PIN และฝังรหัสรับสินค้าลงในโน้ตให้ไรเดอร์เรียบร้อยแล้ว!"
      );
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
          {isMapExpanded && (
            <button
              type="button"
              onClick={recenterAndRedrawMap}
              title="จัดกึ่งกลางหมุดทั้งหมด"
              className="px-1.5 py-0.5 rounded bg-white border border-slate-300 text-[10px] font-bold text-emerald-700 flex items-center gap-0.5"
            >
              <Crosshair size={10} />
            </button>
          )}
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

      {/* แผนที่เรียลไทม์ */}
      <div
        ref={mapBoxRef}
        style={{
          height: isMapExpanded ? "260px" : "116px",
          minHeight: isMapExpanded ? "260px" : "116px",
          width: "100%",
        }}
        className="rounded-lg overflow-hidden border border-slate-300 bg-slate-200 z-0"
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

      {/* ตัวเลือกวิธีรับสินค้า (รับเอง / ฝากวางยืนยัน PIN บัญชี + ประเมินดาวล่วงหน้า + ฝังรหัสในโน้ต) */}
      {["ACCEPTED", "MERCHANT_HANDED_OVER", "PICKED_UP"].includes(job.status) && (
        <div className="p-2.5 rounded-lg bg-white border border-slate-200 space-y-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                hasEditedPreferenceRef.current = true;
                setDeliveryMode("HAND_TO_ME");
                setShowPinPad(false);
              }}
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
              onClick={() => {
                hasEditedPreferenceRef.current = true;
                setDeliveryMode("LEAVE_AT_DROP");
                setShowPinPad(true);
              }}
              className={`flex-1 py-1.5 px-2 rounded-lg border text-[11px] font-black flex items-center justify-center gap-1 ${
                deliveryMode === "LEAVE_AT_DROP"
                  ? "bg-amber-500 text-slate-950 border-amber-500"
                  : "bg-slate-50 text-slate-700 border-slate-200"
              }`}
            >
              <Home size={12} /> ฝากวาง (ยืนยัน PIN)
            </button>
            {deliveryMode === "HAND_TO_ME" && (
              <button
                type="button"
                disabled={submitting}
                onClick={handleSavePreference}
                className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-[11px] font-black flex items-center gap-1 shrink-0"
              >
                <Send size={11} /> แจ้ง
              </button>
            )}
          </div>

          {deliveryMode === "LEAVE_AT_DROP" && (
            <div className="p-2.5 rounded-xl bg-amber-50/90 border border-amber-300 space-y-2">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-black text-amber-950 flex items-center gap-1">
                  <ShieldCheck size={13} className="text-amber-700" />
                  ยืนยันฝากวาง & ยอมรับออเดอร์ล่วงหน้า
                </span>
                {orderDeliveryPin && (
                  <span className="px-1.5 py-0.5 rounded bg-slate-900 text-amber-300 font-mono text-[10px] font-black">
                    รหัสฝังโน้ต: {orderDeliveryPin}
                  </span>
                )}
              </div>

              <input
                type="text"
                value={dropNote}
                onChange={(e) => {
                  hasEditedPreferenceRef.current = true;
                  setDropNote(e.target.value);
                }}
                placeholder="ระบุจุดวาง เช่น โต๊ะหน้าบ้าน / ป้อม รปภ..."
                className="w-full px-2.5 py-1.5 rounded-lg border border-amber-400 bg-white text-[11px] font-bold focus:outline-none focus:ring-2 focus:ring-amber-400"
              />

              {/* ประเมินดาวล่วงหน้า (ปิดงานสมบูรณ์ทันทีที่ไรเดอร์ถ่ายรูปวางของ) */}
              <div className="flex items-center justify-between bg-white px-2.5 py-1.5 rounded-lg border border-amber-200">
                <span className="text-[10px] font-black text-slate-700">
                  ประเมินดาวล่วงหน้า:
                </span>
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((starVal) => (
                    <button
                      key={starVal}
                      type="button"
                      onClick={() => setPreRating(starVal)}
                      className="p-0.5"
                    >
                      <Star
                        size={15}
                        className={
                          starVal <= preRating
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
                value={preReviewNote}
                onChange={(e) => setPreReviewNote(e.target.value)}
                placeholder="ข้อความรีวิวถึงไรเดอร์/ร้านค้า (ไม่บังคับ)..."
                className="w-full px-2.5 py-1.5 rounded-lg border border-amber-200 bg-white text-[11px]"
              />

              {/* ช่องป้อน PIN บัญชี 6 หลักของลูกค้า (ป้องกันข้ออ้างไม่ได้กด/ไม่รู้เรื่อง) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black text-slate-800 flex items-center gap-1">
                    <KeyRound size={11} className="text-rose-600" />
                    ป้อนรหัส PIN บัญชีของคุณ (6 หลัก) *
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowPinPad((v) => !v)}
                    className="text-[10px] font-bold text-amber-800 underline"
                  >
                    {showPinPad ? "ซ่อนแป้นกด" : "กดแป้นตัวเลข"}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setShowPinPad((v) => !v)}
                  className="w-full py-1.5 px-2.5 rounded-lg bg-white border border-slate-300 flex items-center justify-between text-xs font-mono font-black"
                >
                  <span className="tracking-[0.35em] text-slate-900">
                    {accountPin ? "•".repeat(accountPin.length) : "แตะเพื่อกด PIN 6 หลัก"}
                  </span>
                  <span className="text-[10px] font-sans text-slate-400">
                    {accountPin.length}/6
                  </span>
                </button>

                {showPinPad && (
                  <div className="max-w-[235px] mx-auto pt-1">
                    <CompactNumPad
                      value={accountPin}
                      onChange={(val) => {
                        setAccountPin(val);
                        if (val.length === 6) setShowPinPad(false);
                      }}
                      maxLength={6}
                      mask={true}
                      disabled={submitting}
                    />
                  </div>
                )}
              </div>

              <div className="text-[10px] text-slate-600 leading-snug bg-white/80 p-2 rounded-lg border border-amber-200">
                * การยืนยันด้วย PIN บัญชี ถือว่าท่านยอมรับการรับสินค้า ณ จุดที่ระบุทันทีที่ไรเดอร์ถ่ายรูปหลักฐานวางสินค้าครบถ้วน
              </div>

              <button
                type="button"
                disabled={submitting || accountPin.length !== 6}
                onClick={handleSavePreference}
                className="w-full py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-45 text-white text-[11px] font-black flex items-center justify-center gap-1.5 shadow-xs"
              >
                <CheckCircle2 size={13} className="text-emerald-400" />
                {submitting
                  ? "กำลังยืนยันตัวตน..."
                  : "ยืนยัน PIN & ส่งรหัสฝังโน้ตให้ไรเดอร์"}
              </button>
            </div>
          )}

          {!hasEditedPreferenceRef.current && job.buyer_delivery_mode === "LEAVE_AT_DROP" && (
            <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-300 text-[10px] font-bold text-emerald-900 space-y-0.5">
              <div>✅ ยืนยันตัวตนด้วย PIN บัญชี & แจ้งฝากวางเรียบร้อยแล้ว</div>
              <div className="text-emerald-700">โน้ตที่ส่งให้ไรเดอร์: {job.buyer_drop_note}</div>
            </div>
          )}
        </div>
      )}

      {/* เมื่อไรเดอร์ส่งถึงที่หมายแล้ว (กรณีรับเอง หรือยังไม่ปิดอัตโนมัติ) */}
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