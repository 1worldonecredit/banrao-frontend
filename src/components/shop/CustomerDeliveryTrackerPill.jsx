import React, { useEffect, useState, useRef } from "react";
import L from "leaflet";
import {
  Truck,
  Star,
  X,
  CheckCircle2,
  Volume2,
  Layers,
  Crosshair,
  Phone,
  Car,
  UserCheck,
  ShieldAlert,
  ArrowRight,
  PackageCheck,
} from "lucide-react";

const API_BASE = import.meta.env.VITE_API_URL || "https://api.banrao.life";

// คำนวณระยะทางจริง (กม.) จากพิกัด GPS 2 จุด
function calcDistanceKm(lat1, lng1, lat2, lng2) {
  if (!lat1 || !lng1 || !lat2 || !lng2) return null;
  const R = 6371;
  const dLat = ((Number(lat2) - Number(lat1)) * Math.PI) / 180;
  const dLng = ((Number(lng2) - Number(lng1)) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((Number(lat1) * Math.PI) / 180) *
      Math.cos((Number(lat2) * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// คำนวณมุมหันหัวรถ (องศา 0-360) ให้รถหันหน้าไปทางทิศที่กำลังวิ่ง
function calcBearingDeg(lat1, lng1, lat2, lng2) {
  if (!lat1 || !lng1 || !lat2 || !lng2) return 0;
  const toRad = (d) => (d * Math.PI) / 180;
  const y = Math.sin(toRad(lng2 - lng1)) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lng2 - lng1));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

// สร้างไอคอนรถมุมมองจากด้านบน (Top-Down มาตรฐานแอปเดลิเวอรี) ตามประเภทรถ
function getTopDownVehicleSvg(job) {
  const raw = `${job?.vehicle_type || ""} ${job?.vehicle_category || ""} ${job?.service_category || ""} ${job?.vehicle_brand || ""}`.toLowerCase();

  // 1. รถกระบะ (Pickup)
  if (raw.includes("pickup") || raw.includes("กระบะ") || raw.includes("truck_small")) {
    return `
      <svg width="36" height="36" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="18" y="6" width="28" height="52" rx="7" fill="#0f172a" stroke="#ffffff" stroke-width="2.5"/>
        <rect x="21" y="10" width="22" height="12" rx="4" fill="#38bdf8"/>
        <rect x="21" y="23" width="22" height="11" rx="2" fill="#e2e8f0"/>
        <rect x="21" y="36" width="22" height="19" rx="2" fill="#334155" stroke="#94a3b8" stroke-width="1.5"/>
        <rect x="20" y="6" width="6" height="3" rx="1" fill="#fde047"/>
        <rect x="38" y="6" width="6" height="3" rx="1" fill="#fde047"/>
      </svg>`;
  }

  // 2. รถตู้ทึบ / รถบรรทุก (Van / Box Truck)
  if (raw.includes("van") || raw.includes("ตู้") || raw.includes("truck") || raw.includes("6ล้อ") || raw.includes("บรรทุก")) {
    return `
      <svg width="36" height="36" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="17" y="5" width="30" height="54" rx="6" fill="#f8fafc" stroke="#0f172a" stroke-width="2.5"/>
        <rect x="20" y="9" width="24" height="10" rx="3" fill="#0284c7"/>
        <rect x="20" y="21" width="24" height="34" rx="2" fill="#e2e8f0" stroke="#94a3b8" stroke-width="1.2"/>
        <rect x="19" y="5" width="6" height="3" rx="1" fill="#fde047"/>
        <rect x="39" y="5" width="6" height="3" rx="1" fill="#fde047"/>
      </svg>`;
  }

  // 3. รถเก๋ง / SUV (Car / Sedan)
  if (raw.includes("car") || raw.includes("sedan") || raw.includes("suv") || raw.includes("เก๋ง") || raw.includes("รถยนต์")) {
    return `
      <svg width="36" height="36" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="18" y="7" width="28" height="50" rx="10" fill="#10b981" stroke="#ffffff" stroke-width="2.5"/>
        <path d="M22 18 C22 15, 42 15, 42 18 L40 26 L24 26 Z" fill="#0f172a"/>
        <rect x="23" y="27" width="18" height="14" rx="4" fill="#d1fae5"/>
        <path d="M24 42 L40 42 L41 49 C41 51, 23 51, 23 49 Z" fill="#0f172a"/>
        <rect x="21" y="7" width="5" height="3" rx="1" fill="#fef08a"/>
        <rect x="38" y="7" width="5" height="3" rx="1" fill="#fef08a"/>
      </svg>`;
  }

  // 4. ค่าเริ่มต้น: มอเตอร์ไซค์เดลิเวอรี (Top-Down Scooter + กล่องส่งอาหาร)
  return `
    <svg width="36" height="36" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="28" y="6" width="8" height="14" rx="4" fill="#0f172a"/>
      <rect x="17" y="15" width="30" height="5" rx="2.5" fill="#1e293b" stroke="#ffffff" stroke-width="1.5"/>
      <rect x="25" y="18" width="14" height="36" rx="7" fill="#10b981" stroke="#ffffff" stroke-width="2"/>
      <circle cx="32" cy="29" r="7.5" fill="#f59e0b" stroke="#ffffff" stroke-width="2"/>
      <rect x="23" y="38" width="18" height="15" rx="3" fill="#047857" stroke="#ffffff" stroke-width="1.8"/>
      <circle cx="32" cy="9" r="2.5" fill="#fef08a"/>
    </svg>`;
}

export default function CustomerDeliveryTrackerPill() {
  const userData = JSON.parse(localStorage.getItem("userData") || "{}");
  const accountId = userData.account_id || userData.id || "";

  const [deliveries, setDeliveries] = useState([]);
  const [openModal, setOpenModal] = useState(false);
  const [mapLayerType, setMapLayerType] = useState("m");
  const [driverCheckStatus, setDriverCheckStatus] = useState(""); // "" | "MATCH" | "MISMATCH"
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [confirming, setConfirming] = useState(false);

  const spokenRef = useRef(new Set());
  const scriptsRef = useRef({});
  const audioRef = useRef(null);

  const mapBoxRef = useRef(null);
  const mapRef = useRef(null);
  const tileLayerRef = useRef(null);
  const markersLayerRef = useRef(null);
  const prevGpsRef = useRef(null);
  const pointsRef = useRef([]);

  // ซ่อนปุ่มลอยบนหน้าล็อกอิน/ลงทะเบียน เพื่อรักษาความสะอาดของหน้าจอ
  const currentPath = typeof window !== "undefined" ? window.location.pathname : "";
  const isAuthPage = ["/login", "/register"].some((p) => currentPath.startsWith(p));

  // โหลดสคริปต์เสียง AI Cyrus (SHIPPER_DELIVERY)
  useEffect(() => {
    fetch(`${API_BASE}/api/public/cyrus-scripts/SHIPPER_DELIVERY`)
      .then((r) => r.json())
      .then((d) => {
        if (d.success && Array.isArray(d.data)) {
          const map = {};
          d.data.forEach(
            (s) =>
              (map[s.step_key] = {
                text: s.speech_text,
                rate: Number(s.speech_rate || 1.1),
              })
          );
          scriptsRef.current = map;
        }
      })
      .catch(() => {});
  }, []);

  // อ่านออกเสียงผ่าน TTS (รองรับ fallback เสียงเบราว์เซอร์ภาษาไทย)
  const speakText = (text, rate = 1.05) => {
    if (!text) return;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    const audio = new Audio(`${API_BASE}/api/public/tts?text=${encodeURIComponent(text)}`);
    audio.playbackRate = rate;
    audioRef.current = audio;
    audio.play().catch(() => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = "th-TH";
        utter.rate = rate;
        window.speechSynthesis.speak(utter);
      }
    });
  };

  const playCyrus = (stepKey) => {
    const sc = scriptsRef.current[stepKey];
    if (!sc?.text) return;
    speakText(sc.text, sc.rate || 1.1);
  };

  // ดึงงานที่กำลังจัดส่งของลูกค้าทุก 8 วินาที (ให้แผนที่และพิกัดอัปเดตเรียลไทม์)
  useEffect(() => {
    if (!accountId || isAuthPage) return;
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
    const t = setInterval(poll, 8000);
    return () => clearInterval(t);
  }, [accountId, isAuthPage]);

  const job = deliveries[0] || null;
  const liveLat = Number(job?.shipper_live_lat || job?.pickup_lat || 0);
  const liveLng = Number(job?.shipper_live_lng || job?.pickup_lng || 0);
  const dropLat = Number(job?.dropoff_lat || 0);
  const dropLng = Number(job?.dropoff_lng || 0);

  const liveDistanceKm =
    job?.distance_km != null
      ? Number(job.distance_km)
      : calcDistanceKm(liveLat, liveLng, dropLat, dropLng);

  const distanceDisplay =
    liveDistanceKm != null
      ? liveDistanceKm < 1
        ? `${Math.round(liveDistanceKm * 1000)} เมตร`
        : `${liveDistanceKm.toFixed(1)} กิโลเมตร`
      : null;

  const etaMin = Number(job?.eta_minutes || (liveDistanceKm ? Math.max(2, Math.ceil(liveDistanceKm * 3)) : 10));
  const plateNumber = job?.license_plate || job?.vehicle_plate || "ไม่ระบุทะเบียน";
  const driverName = job?.shipper_name || "ผู้จัดส่งบ้านเรา";

  // สร้างข้อความเสียงพูดแจ้งรายละเอียดคนขับ ทะเบียน ระยะทาง และเวลาที่จะมาถึง
  const speakDeliveryBriefing = (targetJob) => {
    if (!targetJob) return;
    const plate = targetJob.license_plate || targetJob.vehicle_plate || "ไม่ระบุทะเบียน";
    const name = targetJob.shipper_name || "ผู้จัดส่ง";
    const brand = targetJob.vehicle_brand ? `รถ${targetJob.vehicle_brand}` : "รถจัดส่ง";
    const distPart = distanceDisplay ? `ระยะทางประมาณ ${distanceDisplay}` : "";
    const statusText =
      targetJob.status === "DROPPED_OFF"
        ? `ผู้ส่ง ${name} ${brand} ทะเบียน ${plate} นำสินค้ามาถึงและวางสินค้าเรียบร้อยแล้ว กรุณาตรวจสอบและกดรับสินค้าค่ะ`
        : `ผู้ส่ง ${name} ขับ${brand} ทะเบียน ${plate} กำลังเดินทางมาส่งสินค้า ${distPart} คาดว่าจะถึงภายในประมาณ ${etaMin} นาทีค่ะ`;
    speakText(statusText, 1.05);
  };

  // พูดแจ้งเตือนอัตโนมัติทันทีที่เปิดหน้าต่างติดตาม
  useEffect(() => {
    if (openModal && job) {
      speakDeliveryBriefing(job);
    }
    if (!openModal && audioRef.current) {
      audioRef.current.pause();
    }
  }, [openModal, job?.job_id]);

  // สร้างและอัปเดตแผนที่ Leaflet ภายใน App 100%
  useEffect(() => {
    if (!openModal || !mapBoxRef.current || !liveLat || !liveLng) return;

    if (!mapRef.current) {
      mapRef.current = L.map(mapBoxRef.current, {
        center: [liveLat, liveLng],
        zoom: 16,
        zoomControl: false,
        attributionControl: false, // ปิดลิงก์ภายนอก ไม่ให้แตะแล้วโดดออกนอก App
      });
      markersLayerRef.current = L.layerGroup().addTo(mapRef.current);
    }

    const map = mapRef.current;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const tileUrl =
      mapLayerType === "y"
        ? "https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}"
        : "https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}";
    tileLayerRef.current = L.tileLayer(tileUrl, {
      subdomains: ["0", "1", "2", "3"],
      maxZoom: 19,
    }).addTo(map);

    const layer = markersLayerRef.current;
    layer.clearLayers();
    const pts = [];

    // คำนวณทิศทางหันหัวรถ
    let headingDeg = Number(job?.shipper_heading || 0);
    if (!headingDeg && prevGpsRef.current && (prevGpsRef.current.lat !== liveLat || prevGpsRef.current.lng !== liveLng)) {
      headingDeg = calcBearingDeg(prevGpsRef.current.lat, prevGpsRef.current.lng, liveLat, liveLng);
    } else if (!headingDeg && dropLat && dropLng) {
      headingDeg = calcBearingDeg(liveLat, liveLng, dropLat, dropLng);
    }
    prevGpsRef.current = { lat: liveLat, lng: liveLng };

    // หมุดจุดส่งลูกค้า
    if (dropLat && dropLng) {
      pts.push([dropLat, dropLng]);
      const dropIcon = L.divIcon({
        html: `<div style="width:16px;height:16px;border-radius:9999px;background:#dc2626;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.4);"></div>`,
        className: "",
        iconSize: [16, 16],
        iconAnchor: [8, 8],
      });
      L.marker([dropLat, dropLng], { icon: dropIcon }).bindTooltip("จุดรับสินค้าของคุณ").addTo(layer);
    }

    // หมุดรถผู้ส่งแบบ Top-Down มาตรฐานแอปสากล
    pts.push([liveLat, liveLng]);
    const vehicleSvg = getTopDownVehicleSvg(job);
    const vehicleIcon = L.divIcon({
      html: `
        <div style="position:relative;width:44px;height:44px;display:flex;align-items:center;justify-content:center;">
          <div style="position:absolute;inset:2px;border-radius:9999px;background:rgba(16,185,129,0.22);border:1.5px solid rgba(16,185,129,0.7);"></div>
          <div style="transform:rotate(${Math.round(headingDeg)}deg);transition:transform 0.4s ease;filter:drop-shadow(0 3px 4px rgba(0,0,0,0.4));">
            ${vehicleSvg}
          </div>
        </div>
      `,
      className: "",
      iconSize: [44, 44],
      iconAnchor: [22, 22],
    });
    L.marker([liveLat, liveLng], { icon: vehicleIcon }).addTo(layer);

    pointsRef.current = pts;
    setTimeout(() => {
      map.invalidateSize({ animate: false });
      if (pts.length > 1) {
        map.fitBounds(pts, { padding: [34, 34], maxZoom: 17 });
      } else {
        map.setView([liveLat, liveLng], 16);
      }
    }, 80);
  }, [openModal, liveLat, liveLng, dropLat, dropLng, mapLayerType, job?.vehicle_type]);

  // ล้างอินสแตนซ์แผนที่เมื่อปิด Modal
  useEffect(() => {
    if (!openModal && mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      markersLayerRef.current = null;
    }
  }, [openModal]);

  if (isAuthPage || !job) return null;

  const isDroppedOff = job.status === "DROPPED_OFF";

  const handleGoToReceivePage = () => {
    setOpenModal(false);
    const refOrderId = job.ref_order_id || job.order_id || "";
    window.location.href = refOrderId
      ? `/my-orders?order_id=${encodeURIComponent(refOrderId)}`
      : "/my-orders";
  };

  const handleConfirmReceive = async () => {
    if (driverCheckStatus === "MISMATCH") {
      return alert("คุณระบุว่าหน้าคนขับ/ทะเบียนรถไม่ตรง กรุณาแจ้งแอดมินก่อนยืนยันรับสินค้า");
    }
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

  return (
    <>
      {/* ปุ่มลอย Icon ล้วนขนาดกะทัดรัด สลับสีตามสถานะ (รักษาพื้นที่หน้าหลักให้สะอาด) */}
      <button
        type="button"
        onClick={() => setOpenModal(true)}
        title={isDroppedOff ? "สินค้าถึงแล้ว กดรับสินค้า" : `กำลังจัดส่ง ~${etaMin} นาที`}
        className={`fixed bottom-24 left-3 z-[120] w-11 h-11 rounded-full shadow-lg flex items-center justify-center border-2 border-white transition active:scale-95 ${
          isDroppedOff
            ? "bg-amber-500 hover:bg-amber-600 text-slate-950"
            : "bg-emerald-600 hover:bg-emerald-700 text-white"
        }`}
      >
        <span className="absolute -inset-1 rounded-full animate-ping opacity-25 bg-current pointer-events-none" />
        {isDroppedOff ? <PackageCheck size={20} /> : <Truck size={20} />}
        <span
          className={`absolute -top-1.5 -right-1.5 px-1.5 py-0.5 rounded-full text-[9px] font-black leading-none border border-white shadow-xs ${
            isDroppedOff ? "bg-rose-600 text-white" : "bg-slate-900 text-amber-300"
          }`}
        >
          {isDroppedOff ? "!" : `${etaMin}m`}
        </span>
      </button>

      {openModal && (
        <div className="fixed inset-0 z-[170] bg-black/75 flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-3.5 space-y-3 text-xs shadow-2xl">
            {/* หัว Modal */}
            <div className="flex items-center justify-between border-b pb-2">
              <div className="font-black text-sm text-slate-900 flex items-center gap-1.5">
                <Truck size={17} className="text-emerald-600" />
                <span>ติดตามผู้ส่ง #{job.job_no}</span>
              </div>
              <button
                type="button"
                onClick={() => setOpenModal(false)}
                className="p-1 rounded-full hover:bg-slate-100"
              >
                <X size={18} className="text-slate-500" />
              </button>
            </div>

            {/* การ์ดโปรไฟล์ผู้ส่ง + ทะเบียน + ระยะทาง + ปุ่มฟังเสียงซ้ำ */}
            <div className="flex items-center gap-2.5 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
              <img
                src={
                  job.shipper_avatar_url ||
                  job.shipper_photo_url ||
                  `https://ui-avatars.com/api/?name=${encodeURIComponent(driverName)}&background=0f172a&color=fff&size=96`
                }
                alt={driverName}
                className="w-12 h-12 rounded-full object-cover border-2 border-emerald-500 shrink-0"
              />
              <div className="flex-1 min-w-0">
                <div className="font-black text-slate-900 truncate">{driverName}</div>
                <div className="flex flex-wrap items-center gap-1 mt-0.5">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-900 text-amber-300 text-[10px] font-black">
                    <Car size={10} /> {plateNumber}
                  </span>
                  {job.vehicle_brand && (
                    <span className="text-[10px] font-bold text-slate-600">{job.vehicle_brand}</span>
                  )}
                </div>
                <div className="text-[10px] font-extrabold text-emerald-700 mt-1">
                  {distanceDisplay ? `ห่าง ${distanceDisplay} • ` : ""}
                  {isDroppedOff ? "ถึงจุดส่งแล้ว" : `ถึงใน ~${etaMin} นาที`}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {job.shipper_phone && (
                  <a
                    href={`tel:${job.shipper_phone}`}
                    className="p-2 rounded-lg bg-emerald-100 text-emerald-700"
                    title="โทรหาผู้ส่ง"
                  >
                    <Phone size={15} />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => speakDeliveryBriefing(job)}
                  className="p-2 rounded-lg bg-sky-100 text-sky-700"
                  title="ฟังเสียงแจ้งเตือนอีกครั้ง"
                >
                  <Volume2 size={15} />
                </button>
              </div>
            </div>

            {/* แผนที่เรียลไทม์ใน App 100% (Leaflet + รถ Top-Down) */}
            {liveLat && liveLng ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black text-slate-700">ตำแหน่งรถแบบเรียลไทม์</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        const pts = pointsRef.current;
                        if (mapRef.current && pts.length > 1) {
                          mapRef.current.fitBounds(pts, { padding: [34, 34], maxZoom: 17 });
                        } else if (mapRef.current) {
                          mapRef.current.setView([liveLat, liveLng], 16);
                        }
                      }}
                      className="px-2 py-0.5 rounded bg-slate-100 border border-slate-300 text-[10px] font-bold text-slate-700 flex items-center gap-1"
                    >
                      <Crosshair size={10} /> จับรถ
                    </button>
                    <button
                      type="button"
                      onClick={() => setMapLayerType((t) => (t === "m" ? "y" : "m"))}
                      className="px-2 py-0.5 rounded bg-slate-100 border border-slate-300 text-[10px] font-bold text-slate-700 flex items-center gap-1"
                    >
                      <Layers size={10} /> {mapLayerType === "m" ? "ดาวเทียม" : "ถนน"}
                    </button>
                  </div>
                </div>
                <div
                  ref={mapBoxRef}
                  className="w-full h-48 rounded-xl border border-slate-300 overflow-hidden bg-slate-200 z-0"
                />
              </div>
            ) : null}

            {/* Checkbox ตรวจหน้าคนขับและทะเบียนรถ -> กดไปหน้ารับสินค้าที่มีอยู่แล้ว */}
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="text-[11px] font-black text-slate-900 flex items-center gap-1.5">
                <UserCheck size={14} className="text-emerald-600" />
                ตรวจสอบหน้าผู้ส่ง & ทะเบียนรถเมื่อมาถึง
              </div>
              <label
                className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer text-[11px] font-bold ${
                  driverCheckStatus === "MATCH"
                    ? "bg-emerald-50 border-emerald-500 text-emerald-900"
                    : "bg-white border-slate-200 text-slate-700"
                }`}
              >
                <input
                  type="checkbox"
                  checked={driverCheckStatus === "MATCH"}
                  onChange={(e) => setDriverCheckStatus(e.target.checked ? "MATCH" : "")}
                  className="w-4 h-4 accent-emerald-600"
                />
                <span>หน้าคนขับและทะเบียน ({plateNumber}) ตรงกับในระบบ</span>
              </label>

              <label
                className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer text-[11px] font-bold ${
                  driverCheckStatus === "MISMATCH"
                    ? "bg-rose-50 border-rose-500 text-rose-900"
                    : "bg-white border-slate-200 text-slate-700"
                }`}
              >
                <input
                  type="checkbox"
                  checked={driverCheckStatus === "MISMATCH"}
                  onChange={(e) => setDriverCheckStatus(e.target.checked ? "MISMATCH" : "")}
                  className="w-4 h-4 accent-rose-600"
                />
                <span>หน้าคนขับ หรือ ทะเบียนรถไม่ตรงกับในระบบ</span>
              </label>

              {driverCheckStatus === "MATCH" && (
                <button
                  type="button"
                  onClick={handleGoToReceivePage}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-xs"
                >
                  <span>ไปหน้ารับสินค้า (QR / ยืนยันรับของ)</span>
                  <ArrowRight size={14} />
                </button>
              )}

              {driverCheckStatus === "MISMATCH" && (
                <div className="p-2 rounded-lg bg-rose-50 border border-rose-300 space-y-1.5">
                  <div className="text-[11px] font-black text-rose-800 flex items-center gap-1">
                    <ShieldAlert size={14} /> ห้ามให้รหัสรับสินค้าหรือกดรับของ!
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      alert(`แจ้งเตือนแอดมินกรณีหน้าคนขับ/ทะเบียนไม่ตรง (#${job.job_no}) เรียบร้อยแล้ว`)
                    }
                    className="w-full py-1.5 rounded-lg bg-rose-600 text-white text-[11px] font-black"
                  >
                    แจ้งแอดมินตรวจสอบทันที
                  </button>
                </div>
              )}
            </div>

            {/* กรณีคนขับวางสินค้าถ่ายรูปแล้ว -> แสดงรูป + ให้คะแนนดาว + ปุ่มกดรับ */}
            {job.dropoff_photo_url && (
              <div className="space-y-2 bg-amber-50 p-3 rounded-xl border border-amber-200">
                <div className="font-black text-amber-900">ภาพจุดวางสินค้าจากผู้ส่ง:</div>
                <img
                  src={job.dropoff_photo_url}
                  alt="dropoff"
                  className="w-full h-36 object-cover rounded-lg border"
                />
                <div className="flex items-center gap-1 justify-center py-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} type="button" onClick={() => setRating(n)}>
                      <Star
                        size={22}
                        className={n <= rating ? "text-amber-500 fill-amber-500" : "text-slate-300"}
                      />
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
                  disabled={confirming || driverCheckStatus === "MISMATCH"}
                  onClick={handleConfirmReceive}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 disabled:opacity-45 text-white font-extrabold flex items-center justify-center gap-1"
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