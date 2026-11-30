import React, { useEffect, useRef, useState, useCallback } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  X,
  Volume2,
  VolumeX,
  Navigation,
  Crosshair,
  Clock,
  Route,
  CheckCircle2,
} from "lucide-react";

// คำนวณระยะทางระหว่าง 2 พิกัด (เมตร)
function calcDistanceMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// คำนวณมุมหันหน้ารถ (องศา)
function calcBearing(lat1, lng1, lat2, lng2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const toDeg = (r) => (r * 180) / Math.PI;
  const dLng = toRad(lng2 - lng1);
  const y = Math.sin(dLng) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

// แปลงคำสั่งเลี้ยวจาก OSRM เป็นภาษาไทย
function translateStepToThai(step) {
  const type = step?.maneuver?.type || "";
  const mod = step?.maneuver?.modifier || "";
  const road = step?.name ? ` เข้าสู่ ${step.name}` : "";

  if (type === "arrive") return "ถึงจุดหมายปลายทางแล้ว";
  if (type === "depart") return `ออกเดินทาง${road}`;
  if (type === "roundabout") return `เข้าวงเวียน${road}`;
  if (mod.includes("uturn")) return `กลับรถ${road}`;
  if (mod.includes("slight left")) return `เบี่ยงซ้าย${road}`;
  if (mod.includes("slight right")) return `เบี่ยงขวา${road}`;
  if (mod.includes("left")) return `เลี้ยวซ้าย${road}`;
  if (mod.includes("right")) return `เลี้ยวขวา${road}`;
  return `ตรงไปตามเส้นทาง${road}`;
}

// ฟอร์แมตระยะทาง
function formatDistance(meters) {
  if (!Number.isFinite(meters)) return "-";
  if (meters < 1000) return `${Math.round(meters)} ม.`;
  return `${(meters / 1000).toFixed(2)} กม.`;
}

// ฟอร์แมตเวลาเดินทาง
function formatDuration(seconds) {
  if (!Number.isFinite(seconds)) return "-";
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins < 60) return `${mins} นาที`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h} ชม. ${m} นาที`;
}

// สร้างไอคอนรูปรถ (หมุนตามทิศทางได้)
function createCarIcon(heading = 0) {
  return L.divIcon({
    className: "custom-car-marker",
    iconSize: [44, 44],
    iconAnchor: [22, 22],
    html: `
      <div style="
        width:44px;height:44px;display:flex;align-items:center;justify-content:center;
        transform:rotate(${heading}deg);transition:transform 0.35s ease;
        filter:drop-shadow(0 3px 6px rgba(0,0,0,0.45));
      ">
        <svg viewBox="0 0 64 64" width="38" height="38" xmlns="http://www.w3.org/2000/svg">
          <rect x="16" y="6" width="32" height="52" rx="12" fill="#10b981" stroke="#ffffff" stroke-width="3"/>
          <rect x="20" y="15" width="24" height="12" rx="4" fill="#ecfdf5"/>
          <rect x="21" y="38" width="22" height="9" rx="3" fill="#065f46"/>
          <circle cx="22" cy="10" r="2.5" fill="#fef08a"/>
          <circle cx="42" cy="10" r="2.5" fill="#fef08a"/>
        </svg>
      </div>
    `,
  });
}

// สร้างป้ายร้านค้าบนแผนที่ (รูปร้าน + ชื่อร้าน + ประเภทร้าน)
function createShopPinIcon(shop) {
  const img = shop.cover_image_url || "https://placehold.co/120x80?text=Shop";
  const name = (shop.shop_name || "ร้านค้า").replace(/</g, "&lt;");
  const type = (shop.shop_type_name || "ร้านค้าชุมชน").replace(/</g, "&lt;");

  return L.divIcon({
    className: "custom-shop-pin",
    iconSize: [180, 68],
    iconAnchor: [90, 68],
    html: `
      <div style="display:flex;flex-direction:column;align-items:center;pointer-events:auto;">
        <div style="
          display:flex;align-items:center;gap:6px;background:#ffffff;
          border:2px solid #10b981;border-radius:12px;padding:4px 8px 4px 4px;
          box-shadow:0 6px 16px rgba(0,0,0,0.35);max-width:190px;
        ">
          <img src="${img}" style="width:40px;height:40px;border-radius:8px;object-fit:cover;flex-shrink:0;" />
          <div style="min-width:0;line-height:1.2;">
            <div style="font-size:9px;font-weight:800;color:#059669;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
              ${type}
            </div>
            <div style="font-size:11px;font-weight:900;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:120px;">
              ${name}
            </div>
          </div>
        </div>
        <div style="
          width:0;height:0;border-left:8px solid transparent;
          border-right:8px solid transparent;border-top:10px solid #10b981;
          margin-top:-1px;
        "></div>
      </div>
    `,
  });
}

export default function InAppNavigationMap({ shop, userCoords, onClose }) {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const carMarkerRef = useRef(null);
  const routeLineRef = useRef(null);
  const prevPosRef = useRef(null);
  const stepsRef = useRef([]);
  const lastSpokenStepRef = useRef(-1);
  const arrivedRef = useRef(false);

  const [voiceOn, setVoiceOn] = useState(true);
  const [followCar, setFollowCar] = useState(true);
  const [remainingMeters, setRemainingMeters] = useState(
    Number(shop?.distance_km || 0) * 1000
  );
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [instruction, setInstruction] = useState("กำลังคำนวณเส้นทาง...");
  const [arrived, setArrived] = useState(false);

  // ฟังก์ชันพูดเสียงบอกทางภาษาไทย
  const speakThai = useCallback(
    (text) => {
      if (!voiceOn || typeof window === "undefined" || !window.speechSynthesis)
        return;
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = "th-TH";
        utter.rate = 1.02;
        window.speechSynthesis.speak(utter);
      } catch {}
    },
    [voiceOn]
  );

  // ดึงเส้นทางถนนจริงจาก OSRM
  const fetchRoute = useCallback(
    async (fromLat, fromLng, announceStart = false) => {
      try {
        const url = `https://router.project-osrm.org/route/v1/driving/${fromLng},${fromLat};${shop.lng},${shop.lat}?overview=full&geometries=geojson&steps=true`;
        const res = await fetch(url);
        const data = await res.json();
        const route = data?.routes?.[0];
        if (!route || !mapRef.current) return;

        // วาดเส้นทางบนแผนที่
        const coords = route.geometry.coordinates.map(([lng, lat]) => [
          lat,
          lng,
        ]);
        if (routeLineRef.current) {
          routeLineRef.current.setLatLngs(coords);
        } else {
          routeLineRef.current = L.polyline(coords, {
            color: "#38bdf8",
            weight: 6,
            opacity: 0.92,
          }).addTo(mapRef.current);
        }

        const dist = route.distance; // เมตร
        const dur = route.duration; // วินาที
        setRemainingMeters(dist);
        setRemainingSeconds(dur);

        const steps = route.legs?.[0]?.steps || [];
        stepsRef.current = steps;
        const firstText =
          steps.length > 0
            ? translateStepToThai(steps[0])
            : `มุ่งหน้าไปยัง ${shop.shop_name}`;
        setInstruction(firstText);

        if (announceStart) {
          speakThai(
            `เริ่มนำทางไปยัง ${shop.shop_name} ระยะทาง ${formatDistance(
              dist
            )} ใช้เวลาประมาณ ${formatDuration(dur)} ${firstText}`
          );
        }
      } catch {
        setInstruction(`มุ่งหน้าไปยัง ${shop.shop_name}`);
      }
    },
    [shop.lat, shop.lng, shop.shop_name, speakThai]
  );

  // เริ่มต้นสร้างแผนที่ + ติดตามพิกัด GPS เรียลไทม์
  useEffect(() => {
    if (!mapContainerRef.current) return;

    const startLat = userCoords?.lat || shop.lat;
    const startLng = userCoords?.lng || shop.lng;

    const map = L.map(mapContainerRef.current, {
      center: [startLat, startLng],
      zoom: 17,
      zoomControl: false,
    });
    mapRef.current = map;

    // ภาพดาวเทียม Google Hybrid (เห็นหลังคาบ้าน + ชื่อถนน)
    L.tileLayer("https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}", {
      maxZoom: 20,
      attribution: "Google Satellite",
    }).addTo(map);

    // ปักหมุดร้านปลายทาง (แสดงรูปร้าน + ชื่อร้าน + ประเภทร้าน)
    L.marker([shop.lat, shop.lng], {
      icon: createShopPinIcon(shop),
    }).addTo(map);

    // ปักหมุดรูปรถ ณ ตำแหน่งเริ่มต้น
    carMarkerRef.current = L.marker([startLat, startLng], {
      icon: createCarIcon(0),
      zIndexOffset: 1000,
    }).addTo(map);

    // ถ้าผู้ใช้ลากแผนที่เอง ให้หยุดล็อกตามรถชั่วคราว
    map.on("dragstart", () => setFollowCar(false));

    // คำนวณเส้นทางครั้งแรกและประกาศเสียงเริ่มเดินทาง
    if (userCoords?.lat && userCoords?.lng) {
      fetchRoute(userCoords.lat, userCoords.lng, true);
    }

    // ติดตามการเคลื่อนที่ของรถแบบเรียลไทม์ (watchPosition)
    let watchId = null;
    if (navigator.geolocation) {
      watchId = navigator.geolocation.watchPosition(
        (pos) => {
          const curLat = pos.coords.latitude;
          const curLng = pos.coords.longitude;

          // คำนวณมุมหมุนหน้ารถ
          let heading = pos.coords.heading;
          if (
            (!Number.isFinite(heading) || heading === null) &&
            prevPosRef.current
          ) {
            const moved = calcDistanceMeters(
              prevPosRef.current.lat,
              prevPosRef.current.lng,
              curLat,
              curLng
            );
            if (moved > 2) {
              heading = calcBearing(
                prevPosRef.current.lat,
                prevPosRef.current.lng,
                curLat,
                curLng
              );
            }
          }
          prevPosRef.current = { lat: curLat, lng: curLng };

          // ขยับรูปรถและหมุนตามทิศทาง
          if (carMarkerRef.current) {
            carMarkerRef.current.setLatLng([curLat, curLng]);
            if (Number.isFinite(heading)) {
              carMarkerRef.current.setIcon(createCarIcon(heading));
            }
          }

          if (followCar && mapRef.current) {
            mapRef.current.panTo([curLat, curLng], { animate: true });
          }

          // เช็กระยะทางถึงร้านปลายทาง
          const distToShop = calcDistanceMeters(
            curLat,
            curLng,
            shop.lat,
            shop.lng
          );
          setRemainingMeters(distToShop);
          setRemainingSeconds((distToShop / 1000 / 35) * 3600); // ประมาณการที่ 35 กม./ชม.

          if (distToShop <= 35 && !arrivedRef.current) {
            arrivedRef.current = true;
            setArrived(true);
            const msg = `ถึงจุดหมายแล้วค่ะ ${shop.shop_name}`;
            setInstruction(msg);
            speakThai(msg);
            return;
          }

          // เช็กจุดเลี้ยวถัดไปเพื่อพูดบอกทางล่วงหน้า (ในระยะ 80 เมตร)
          const steps = stepsRef.current;
          for (let i = 0; i < steps.length; i++) {
            if (i <= lastSpokenStepRef.current) continue;
            const loc = steps[i]?.maneuver?.location;
            if (!loc) continue;
            const dStep = calcDistanceMeters(curLat, curLng, loc[1], loc[0]);
            if (dStep <= 80) {
              lastSpokenStepRef.current = i;
              const text = translateStepToThai(steps[i]);
              setInstruction(text);
              speakThai(`อีก ${Math.round(dStep)} เมตร ${text}`);
              break;
            }
          }
        },
        () => {},
        { enableHighAccuracy: true, maximumAge: 1000, timeout: 10000 }
      );
    }

    return () => {
      if (watchId !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchId);
      }
      window.speechSynthesis?.cancel();
      map.remove();
    };
  }, [shop, userCoords, fetchRoute, speakThai, followCar]);

  return (
    <div className="fixed inset-0 z-[150] bg-slate-950 flex flex-col">
      {/* แถบด้านบน: คำสั่งบอกทาง + ระยะทาง + เวลาเดินทาง */}
      <div className="px-3.5 py-3 bg-gradient-to-r from-emerald-700 to-teal-700 text-white shadow-lg shrink-0 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-white/15 shrink-0">
              {arrived ? <CheckCircle2 size={20} /> : <Navigation size={20} />}
            </div>
            <div className="min-w-0">
              <div className="font-black text-sm leading-snug">
                {instruction}
              </div>
              <div className="flex items-center gap-3 text-[11px] text-emerald-100 font-bold mt-1">
                <span className="flex items-center gap-1">
                  <Route size={12} /> {formatDistance(remainingMeters)}
                </span>
                <span className="flex items-center gap-1">
                  <Clock size={12} /> {formatDuration(remainingSeconds)}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              window.speechSynthesis?.cancel();
              setVoiceOn((v) => !v);
            }}
            className="p-2 rounded-xl bg-white/15 hover:bg-white/25 shrink-0"
            title={voiceOn ? "ปิดเสียงบอกทาง" : "เปิดเสียงบอกทาง"}
          >
            {voiceOn ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
        </div>
      </div>

      {/* พื้นที่แผนที่ดาวเทียมเต็มจอ */}
      <div className="relative flex-1 w-full bg-slate-900">
        <div ref={mapContainerRef} className="w-full h-full" />

        {/* ปุ่มดึงกล้องกลับมาที่รูปรถ */}
        {!followCar && (
          <button
            type="button"
            onClick={() => {
              setFollowCar(true);
              if (carMarkerRef.current && mapRef.current) {
                mapRef.current.panTo(carMarkerRef.current.getLatLng(), {
                  animate: true,
                });
              }
            }}
            className="absolute bottom-4 right-3 z-[400] px-3 py-2 rounded-full bg-white text-emerald-700 font-extrabold text-xs shadow-xl border border-emerald-200 flex items-center gap-1.5"
          >
            <Crosshair size={15} /> ตามตำแหน่งรถ
          </button>
        )}
      </div>

      {/* แถบด้านล่าง: รูปร้าน + ชื่อร้าน + ประเภทร้าน + ปุ่มปิด */}
      <div className="px-3.5 py-2.5 bg-white border-t border-slate-200 flex items-center justify-between gap-2.5 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={shop.cover_image_url || "https://placehold.co/80x80?text=Shop"}
            alt={shop.shop_name}
            className="w-11 h-11 rounded-xl object-cover border border-slate-200 shrink-0"
          />
          <div className="min-w-0">
            <div className="text-[10px] font-extrabold text-emerald-600 truncate">
              {shop.shop_type_name}
            </div>
            <div className="font-black text-xs text-slate-900 truncate">
              {shop.shop_name}
            </div>
            <div className="text-[10px] text-slate-500 truncate">
              {shop.address}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="px-3.5 py-2 rounded-xl bg-rose-600 text-white font-bold text-xs flex items-center gap-1 shrink-0 hover:bg-rose-700"
        >
          <X size={14} /> จบนำทาง
        </button>
      </div>
    </div>
  );
}