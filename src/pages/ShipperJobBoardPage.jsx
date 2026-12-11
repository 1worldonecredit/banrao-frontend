import React, { useEffect, useState, useCallback, useMemo, useRef } from "react";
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
  Volume2,
  BellRing,
  Navigation,
  Map as MapIcon,
  List as ListIcon,
  ShieldCheck,
  Wallet,
  QrCode,
  Store,
  Maximize2,
  Minimize2,
  Crosshair,
} from "lucide-react";
import { compressImageToBlob, uploadToR2 } from "../utils/uploadToR2";
import TopNavbar from "../components/TopNavbar";
import BottomNavbar from "../components/BottomNavbar";
import ShipperRiderHudBar from "../components/shipper/ShipperRiderHudBar";
import ShipperOrderCard from "../components/shipper/ShipperOrderCard";
import ShipperActiveDeliveryOverlay from "../components/ShipperActiveDeliveryOverlay";

function playOrderAlertSound() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const playTone = (freq, start, dur) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, ctx.currentTime + start);
      gain.gain.setValueAtTime(0.18, ctx.currentTime + start);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + start);
      osc.stop(ctx.currentTime + start + dur);
    };
    playTone(880, 0, 0.16);
    playTone(1174.66, 0.14, 0.25);
  } catch {
    // ignore
  }
}

const API_BASE = import.meta.env.VITE_API_URL || "https://api.banrao.life";

const ALL_CATEGORIES = [
  { id: "FOOD_DELIVERY", label: "ส่งอาหาร / สินค้า", icon: Utensils, defaultRadius: 5 },
  { id: "PASSENGER", label: "รถโดยสาร", icon: Car, defaultRadius: 15 },
  { id: "FREIGHT_MOVING", label: "ย้ายของ / ขนส่ง", icon: Package, defaultRadius: 30 },
];

function numberToThaiWords(num) {
  const n = Math.floor(Math.abs(Number(num)));
  if (!Number.isFinite(n)) return "";
  if (n === 0) return "ศูนย์";

  const digits = ["", "หนึ่ง", "สอง", "สาม", "สี่", "ห้า", "หก", "เจ็ด", "แปด", "เก้า"];
  const units = ["", "สิบ", "ร้อย", "พัน", "หมื่น", "แสน", "ล้าน"];

  const readUnderMillion = (x) => {
    const s = String(x);
    const len = s.length;
    let out = "";
    for (let i = 0; i < len; i++) {
      const d = Number(s[i]);
      const pos = len - i - 1;
      if (d === 0) continue;
      if (pos === 1 && d === 1) out += "สิบ";
      else if (pos === 1 && d === 2) out += "ยี่สิบ";
      else if (pos === 0 && d === 1 && len > 1) out += "เอ็ด";
      else out += digits[d] + units[pos];
    }
    return out;
  };

  if (n < 1000000) return readUnderMillion(n);
  const millions = Math.floor(n / 1000000);
  const rem = n % 1000000;
  return `${readUnderMillion(millions)}ล้าน${rem ? readUnderMillion(rem) : ""}`;
}

function formatThaiSpeechText(raw = "") {
  return String(raw)
    .replace(/AI\s*Cyrus/gi, "เอไอ ไซรัส")
    .replace(/Shipper/gi, "ชิปเปอร์")
    .replace(/Wallet/gi, "วอลเล็ต")
    .replace(/(\d+)\.(\d+)\s*กิโลเมตร/g, (_, a, b) => {
      const decWords = String(b)
        .split("")
        .map((d) => numberToThaiWords(Number(d)))
        .join("");
      return `${numberToThaiWords(Number(a))}จุด${decWords}กิโลเมตร`;
    })
    .replace(/฿\s*([0-9,]+)/g, (_, amt) => `${numberToThaiWords(Number(amt.replace(/,/g, "")))}บาท`)
    .replace(/([0-9][0-9,]*)\s*บาท/g, (_, amt) => `${numberToThaiWords(Number(amt.replace(/,/g, "")))}บาท`)
    .replace(/\b([0-9]+)\b/g, (m) => numberToThaiWords(Number(m)));
}

function calcHaversineKm(lat1, lng1, lat2, lng2) {
  if (
    lat1 == null ||
    lng1 == null ||
    lat2 == null ||
    lng2 == null ||
    Number.isNaN(Number(lat1)) ||
    Number.isNaN(Number(lat2))
  ) {
    return null;
  }
  const R = 6371;
  const dLat = ((Number(lat2) - Number(lat1)) * Math.PI) / 180;
  const dLng = ((Number(lng2) - Number(lng1)) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((Number(lat1) * Math.PI) / 180) *
      Math.cos((Number(lat2) * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

function formatMinutesAgo(createdAt, nowTs) {
  if (!createdAt) return "เพิ่งเข้ามา";
  const t = new Date(createdAt).getTime();
  if (Number.isNaN(t)) return "เพิ่งเข้ามา";
  const diffMin = Math.max(0, Math.floor((nowTs - t) / 60000));
  if (diffMin < 1) return "เพิ่งขอเมื่อสักครู่";
  if (diffMin < 60) return `ขอมาแล้ว ${diffMin} นาที`;
  const hrs = Math.floor(diffMin / 60);
  const remMin = diffMin % 60;
  return `ขอมาแล้ว ${hrs} ชม. ${remMin} นาที`;
}

function ensureLeafletLoaded() {
  return new Promise((resolve) => {
    if (typeof window !== "undefined" && window.L) {
      resolve(window.L);
      return;
    }
    if (!document.getElementById("leaflet-css-cdn")) {
      const link = document.createElement("link");
      link.id = "leaflet-css-cdn";
      link.rel = "stylesheet";
      link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      document.head.appendChild(link);
    }
    const existingScript = document.getElementById("leaflet-js-cdn");
    if (existingScript) {
      existingScript.addEventListener("load", () => resolve(window.L));
      return;
    }
    const script = document.createElement("script");
    script.id = "leaflet-js-cdn";
    script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    script.async = true;
    script.onload = () => resolve(window.L);
    document.body.appendChild(script);
  });
}


function speakNavigationVoice(text) {
  try {
    const clean = formatThaiSpeechText(text);
    if (!clean) return;
    const audio = new Audio(
      `${API_BASE}/api/public/tts?text=${encodeURIComponent(clean)}`
    );
    audio.playbackRate = 1.05;
    audio.play().catch(() => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(clean);
        utter.lang = "th-TH";
        utter.rate = 1.05;
        window.speechSynthesis.speak(utter);
      }
    });
  } catch {
    // ignore
  }
}

function InteractiveRouteMap({
  driverPos,
  markers = [],
  selectedMarkerId,
  onSelectMarker,
  navTarget,
  onStartNav,
  onClearNav,
  mapStyle,
  onToggleMapStyle,
  radiusKm,
  jobsCount,
  shopsCount,
  activeJob,
  accountId,
  onJobUpdated,
}) {
  const containerRef = useRef(null);
  const mapInstanceRef = useRef(null);
 const tileLayerRef = useRef(null);
  const currentTileStyleRef = useRef(null);
  const hasAutoFittedRef = useRef(false);
  const layerGroupRef = useRef(null);
  const lastSpokenNavKeyRef = useRef("");
  const [isExpandedInApp, setIsExpandedInApp] = useState(false);
  const [routeCoords, setRouteCoords] = useState([]);
  const [routeInfo, setRouteInfo] = useState(null);

  const activeTarget = useMemo(() => {
    if (navTarget && Number.isFinite(Number(navTarget.lat)) && Number.isFinite(Number(navTarget.lng))) {
      return navTarget;
    }
    const found = markers.find((m) => String(m.id) === String(selectedMarkerId));
    if (found && Number.isFinite(Number(found.lat)) && Number.isFinite(Number(found.lng))) {
      return found;
    }
    return null;
  }, [navTarget, markers, selectedMarkerId]);

  useEffect(() => {
    let cancelled = false;
    if (
      !activeTarget ||
      !driverPos ||
      !Number.isFinite(Number(driverPos.lat)) ||
      !Number.isFinite(Number(driverPos.lng))
    ) {
      setRouteCoords([]);
      setRouteInfo(null);
      return;
    }

    const dLat = Number(driverPos.lat);
    const dLng = Number(driverPos.lng);
    const tLat = Number(activeTarget.lat);
    const tLng = Number(activeTarget.lng);
    const straightKm = calcHaversineKm(dLat, dLng, tLat, tLng) ?? 0;

    (async () => {
      try {
        const url = `https://router.project-osrm.org/route/v1/driving/${dLng},${dLat};${tLng},${tLat}?overview=full&geometries=geojson`;
        const res = await fetch(url);
        const data = await res.json();
        const route = data?.routes?.[0];
        if (!cancelled && route?.geometry?.coordinates?.length) {
          const latLngs = route.geometry.coordinates.map(([lng, lat]) => [lat, lng]);
          const distKm = Number((route.distance / 1000).toFixed(2));
          const mins = Math.max(1, Math.round(route.duration / 60));
          setRouteCoords(latLngs);
          setRouteInfo({ distanceKm: distKm, durationMin: mins });
          return;
        }
      } catch {
        // fallback
      }

      if (!cancelled) {
        setRouteCoords([
          [dLat, dLng],
          [tLat, tLng],
        ]);
        setRouteInfo({
          distanceKm: straightKm,
          durationMin: Math.max(1, Math.round((straightKm / 30) * 60)),
        });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeTarget, driverPos]);

  // พูดเสียงนำทางอัตโนมัติเมื่อเริ่มนำทางหรือเปลี่ยนปลายทาง
  useEffect(() => {
    if (!navTarget || !routeInfo) return;
    const key = `${navTarget.id}-${routeInfo.distanceKm}`;
    if (lastSpokenNavKeyRef.current === key) return;
    lastSpokenNavKeyRef.current = key;

    const cleanName = String(navTarget.name || "").replace(/^ร้าน:\s*/, "");
    speakNavigationVoice(
      `เริ่มนำทางไปยัง ${cleanName} ระยะทาง ${routeInfo.distanceKm} กิโลเมตร ใช้เวลาประมาณ ${routeInfo.durationMin} นาทีครับ`
    );
  }, [navTarget, routeInfo]);

  useEffect(() => {
    let destroyed = false;
    (async () => {
      const L = await ensureLeafletLoaded();
      if (destroyed || !L || !containerRef.current) return;

      const baseLat =
        Number(activeTarget?.lat) ||
        Number(driverPos?.lat) ||
        Number(markers[0]?.lat) ||
        16.419;
      const baseLng =
        Number(activeTarget?.lng) ||
        Number(driverPos?.lng) ||
        Number(markers[0]?.lng) ||
        101.156;

      if (!mapInstanceRef.current) {
        mapInstanceRef.current = L.map(containerRef.current, {
          center: [baseLat, baseLng],
          zoom: 15,
          zoomControl: false,
        });
        L.control.zoom({ position: "bottomright" }).addTo(mapInstanceRef.current);
        layerGroupRef.current = L.layerGroup().addTo(mapInstanceRef.current);
      }

      const map = mapInstanceRef.current;
      const group = layerGroupRef.current;
      group.clearLayers();

    const tileUrl =
        mapStyle === "satellite"
          ? "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
          : "https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}";

      if (!tileLayerRef.current || currentTileStyleRef.current !== mapStyle) {
        if (tileLayerRef.current) {
          map.removeLayer(tileLayerRef.current);
          tileLayerRef.current = null;
        }
        const layer = L.tileLayer(tileUrl, {
          subdomains: ["0", "1", "2", "3"],
          maxZoom: 20,
          attribution: "Banrao Map",
        });
        layer.addTo(map);
        tileLayerRef.current = layer;
        currentTileStyleRef.current = mapStyle;
      }

      const boundsPoints = [];

      if (
        driverPos &&
        Number.isFinite(Number(driverPos.lat)) &&
        Number.isFinite(Number(driverPos.lng))
      ) {
        const dLatLng = [Number(driverPos.lat), Number(driverPos.lng)];
        boundsPoints.push(dLatLng);

        const carIcon = L.divIcon({
          className: "banrao-car-marker",
          html: `<div style="background:#0f172a;color:#34d399;border:2.5px solid #10b981;border-radius:999px;width:32px;height:32px;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 12px rgba(0,0,0,0.35);font-size:16px;">🚗</div>`,
          iconSize: [32, 32],
          iconAnchor: [16, 16],
        });

        L.marker(dLatLng, { icon: carIcon, zIndexOffset: 500 })
          .bindTooltip("ตำแหน่งรถของคุณ", { direction: "top" })
          .addTo(group);
      }

      markers.forEach((m, idx) => {
        if (!Number.isFinite(Number(m.lat)) || !Number.isFinite(Number(m.lng))) return;
        const pt = [Number(m.lat), Number(m.lng)];
        boundsPoints.push(pt);
        const isSelected =
          String(m.id) === String(selectedMarkerId) ||
          (activeTarget && String(m.id) === String(activeTarget.id));

        const pinColor = m.isOrder ? "#059669" : isSelected ? "#0284c7" : "#e11d48";
        const shortName = String(m.name || "").replace(/^ร้าน:\s*/, "").slice(0, 14);
        const showLabel = Boolean(m.isOrder || isSelected || idx < 2);

        const shopIcon = L.divIcon({
          className: "banrao-shop-marker",
          html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);pointer-events:auto;">
            ${
              showLabel
                ? `<div style="background:${pinColor};color:#fff;font-size:10px;font-weight:800;padding:2px 6px;border-radius:999px;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.28);border:1.5px solid #fff;max-width:120px;overflow:hidden;text-overflow:ellipsis;">
                    ${m.isOrder ? "งาน: " : ""}${shortName}
                  </div>`
                : ""
            }
            <div style="width:${isSelected ? 14 : 11}px;height:${isSelected ? 14 : 11}px;background:${pinColor};border:2px solid #fff;border-radius:999px;margin-top:2px;box-shadow:0 2px 5px rgba(0,0,0,0.3);"></div>
          </div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });

        const marker = L.marker(pt, {
          icon: shopIcon,
          zIndexOffset: m.isOrder || isSelected ? 400 : 100,
        }).addTo(group);
        marker.on("click", () => {
          onSelectMarker?.(m);
        });
      });

      if (routeCoords.length > 1) {
        L.polyline(routeCoords, {
          color: "#2563eb",
          weight: 5,
          opacity: 0.9,
        }).addTo(group);
      }

     if (!hasAutoFittedRef.current && boundsPoints.length > 0) {
        if (boundsPoints.length > 1) {
          map.fitBounds(boundsPoints, { padding: [36, 36], maxZoom: 16 });
        } else {
          map.setView([baseLat, baseLng], 15);
        }
        hasAutoFittedRef.current = true;
      }

      setTimeout(() => {
        map.invalidateSize(true);
      }, 150);
    })();

    return () => {
      destroyed = true;
    };
  }, [driverPos, markers, selectedMarkerId, activeTarget, routeCoords, mapStyle, onSelectMarker]);

useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    const rebuildTiles = () => {
      map.invalidateSize(true);
      if (tileLayerRef.current) {
        map.removeLayer(tileLayerRef.current);
        tileLayerRef.current = null;
      }
      const tileUrl =
        mapStyle === "satellite"
          ? "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
          : "https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}";
      const layer = L.tileLayer(tileUrl, {
        subdomains: ["0", "1", "2", "3"],
        maxZoom: 20,
        attribution: "Banrao Map",
      });
      layer.addTo(map);
      tileLayerRef.current = layer;
      currentTileStyleRef.current = mapStyle;
    };

    const t1 = setTimeout(rebuildTiles, 120);
    const t2 = setTimeout(() => map.invalidateSize(true), 350);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [isExpandedInApp, mapStyle]);

  useEffect(() => {
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  const handleRecenter = () => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (
      driverPos &&
      Number.isFinite(Number(driverPos.lat)) &&
      Number.isFinite(Number(driverPos.lng))
    ) {
      map.setView([Number(driverPos.lat), Number(driverPos.lng)], 16, {
        animate: true,
      });
    } else if (activeTarget) {
      map.setView([Number(activeTarget.lat), Number(activeTarget.lng)], 16, {
        animate: true,
      });
    }
    map.invalidateSize(true);
  };

  const handleRepeatNavVoice = () => {
    if (!activeTarget) return;
    const cleanName = String(activeTarget.name || "").replace(/^ร้าน:\s*/, "");
    const distText = routeInfo
      ? `ระยะทาง ${routeInfo.distanceKm} กิโลเมตร ใช้เวลาประมาณ ${routeInfo.durationMin} นาทีครับ`
      : "กำลังคำนวณเส้นทางครับ";
    speakNavigationVoice(`นำทางไปยัง ${cleanName} ${distText}`);
  };

  return (
    <div
      className={
        isExpandedInApp
          ? "fixed inset-x-0 top-16 bottom-28 z-30 bg-slate-100 flex flex-col shadow-2xl border-t border-slate-300"
          : "bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs"
      }
    >
      <div className="p-2.5 bg-slate-900 text-white flex items-center justify-between gap-1.5 flex-wrap shrink-0 relative z-10">
        <span className="text-[11px] font-extrabold">
          แผนที่นำทาง ({radiusKm} กม. • {jobsCount} งาน • {shopsCount} ร้าน)
        </span>
        <div className="flex items-center gap-1 flex-wrap">
          <button
            type="button"
            onClick={handleRecenter}
            className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[10px] font-bold flex items-center gap-1"
          >
            <Crosshair size={11} /> จุดรถฉัน
          </button>
          <button
            type="button"
            onClick={onToggleMapStyle}
            className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[10px] font-bold flex items-center gap-1"
          >
            <Layers size={11} /> {mapStyle === "street" ? "ดาวเทียม" : "แผนที่ถนน"}
          </button>
          <button
            type="button"
            onClick={() => setIsExpandedInApp((v) => !v)}
            className="px-2 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[10px] font-extrabold flex items-center gap-1"
          >
            {isExpandedInApp ? <Minimize2 size={11} /> : <Maximize2 size={11} />}
            {isExpandedInApp ? "ย่อจอ" : "ขยายเต็มจอ"}
          </button>
        </div>
      </div>

      {activeTarget && (
        <div className="px-2.5 py-2 bg-emerald-700 text-white flex items-center justify-between gap-1.5 flex-wrap text-[11px] shrink-0 relative z-10">
          <div className="flex items-center gap-1.5 font-extrabold min-w-0">
            <Navigation size={13} className="shrink-0" />
            <span className="truncate">
              นำทาง: {activeTarget.name}
              {routeInfo ? ` • ${routeInfo.distanceKm} กม. (~${routeInfo.durationMin} นาที)` : ""}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleRepeatNavVoice}
              title="ฟังเสียงนำทาง"
              className="px-2 py-1 rounded-lg bg-slate-900/80 hover:bg-slate-900 text-emerald-300 text-[10px] font-extrabold flex items-center gap-1"
            >
              <Volume2 size={11} /> เสียง
            </button>
            {!navTarget && (
              <button
                type="button"
                onClick={() => onStartNav?.(activeTarget)}
                className="px-2 py-1 rounded-lg bg-amber-400 text-slate-950 text-[10px] font-black"
              >
                นำทาง
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                lastSpokenNavKeyRef.current = "";
                onClearNav?.();
              }}
              className="px-2 py-1 rounded-lg bg-black/25 hover:bg-black/40 text-[10px] font-bold"
            >
              ปิด
            </button>
          </div>
        </div>
      )}

          <div
        className={
          isExpandedInApp
            ? "flex-1 min-h-0 w-full relative"
            : "w-full h-72 relative"
        }
      >
       <div
          ref={containerRef}
          style={{ background: "#e2e8f0" }}
          className="w-full h-full relative z-0"
        />
        <ShipperActiveDeliveryOverlay
          activeJob={activeJob}
          accountId={accountId}
          mapEstimatedMinutes={routeInfo?.durationMin || 10}
          onJobUpdated={onJobUpdated}
        />
      </div>

      {markers.length > 0 && (
        <div className="p-2 bg-slate-50 border-t border-slate-200 flex items-center gap-2 overflow-x-auto shrink-0 relative z-10">
          {markers.map((m) => {
            const active = activeTarget && String(activeTarget.id) === String(m.id);
            return (
              <div
                key={m.id}
                onClick={() => onSelectMarker?.(m)}
                className={`cursor-pointer px-2.5 py-1.5 rounded-xl border shrink-0 flex items-center gap-2 transition ${
                  active
                    ? "bg-emerald-50 border-emerald-500 text-emerald-950"
                    : "bg-white border-slate-200 text-slate-800"
                }`}
              >
                <div>
                  <div className="text-[11px] font-black">
                    {m.isOrder ? `ออเดอร์: ${m.name}` : m.name}
                  </div>
                  <div className="text-[10px] font-bold text-slate-500">
                    {m.distanceKm != null ? `ห่าง ${m.distanceKm} กม.` : "โซนลงทะเบียน"}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onStartNav?.(m);
                  }}
                  className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-extrabold shrink-0"
                >
                  นำทาง
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ShopPickupQrPlugSlot({ job, shipper, isOpen, onToggle }) {
  if (!job) return null;

  const qrPayload = JSON.stringify({
    type: "BANRAO_SHIPPER_PICKUP",
    job_id: job.job_id,
    job_no: job.job_no,
    order_id: job.order_id || job.job_no,
    pickup_verify_code: job.pickup_verify_code || "",
    shipper_id: shipper?.shipper_id || shipper?.id || "",
    shipper_code: shipper?.shipper_code || "",
  });

  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(
    qrPayload
  )}`;

  return (
    <div className="rounded-xl border border-indigo-200 bg-indigo-50/80 p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-black text-indigo-950">
          <QrCode size={15} className="text-indigo-600" />
          <span>หน้าจอ QR ให้ร้านสแกนรับ Order #{job.order_id || job.job_no}</span>
        </div>
        <button
          type="button"
          onClick={onToggle}
          className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-extrabold"
        >
          {isOpen ? "ซ่อน QR" : "แสดง QR ให้ร้านสแกน"}
        </button>
      </div>

      {isOpen && (
        <div className="rounded-xl bg-white border border-indigo-200 p-3 flex flex-col sm:flex-row items-center gap-3">
          <img
            src={qrImageUrl}
            alt={`QR รับงาน ${job.job_no}`}
            className="w-36 h-36 rounded-xl border p-1.5 bg-white shrink-0"
          />
          <div className="text-xs space-y-1 text-slate-700 flex-1">
            <div className="font-black text-slate-900">
              ยื่นหน้าจอนี้ให้ร้าน {job.pickup_name} สแกน
            </div>
            <div>
              <strong>เลขที่งาน / Order:</strong> #{job.order_id || job.job_no}
            </div>
            <div>
              <strong>รหัสยืนยันรับงาน:</strong>{" "}
              <span className="font-mono font-black text-indigo-700">
                {job.pickup_verify_code || "-"}
              </span>
            </div>
            <div>
              <strong>ผู้รับงาน:</strong> {shipper?.full_name || shipper?.shipper_code || "-"}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


export default function ShipperJobBoardPage({ extraSlots = {} }) {
  const navigate = useNavigate();
  const userData = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("userData") || "{}");
    } catch {
      return {};
    }
  }, []);
  const accountId = userData.account_id || userData.id || "";

  const [tab, setTab] = useState("BOARD");
  const [category, setCategory] = useState("");
  const [viewMode, setViewMode] = useState("MAP");
  const [mapStyle, setMapStyle] = useState("street");
  const [loading, setLoading] = useState(true);
  const [nowTs, setNowTs] = useState(() => Date.now());

  const [isOnline, setIsOnline] = useState(true);
  const [maxCashFilter, setMaxCashFilter] = useState(null);

  const [gpsPos, setGpsPos] = useState(null);
  const [shipper, setShipper] = useState(null);
  const [compliance, setCompliance] = useState({
    can_accept_jobs: false,
    blockers: [],
    warnings: [],
  });
  const [activeJobs, setActiveJobs] = useState([]);
  const [openJobs, setOpenJobs] = useState([]);
  const [nearbyShops, setNearbyShops] = useState([]);
  const [history, setHistory] = useState([]);
  const [busyJobId, setBusyJobId] = useState("");
  const [uploadingKey, setUploadingKey] = useState("");
  const [openQrJobId, setOpenQrJobId] = useState("");

  const [voiceScripts, setVoiceScripts] = useState({});
  const [selectedMarkerId, setSelectedMarkerId] = useState("");
  const [navTarget, setNavTarget] = useState(null);
  const [floatingAlertJob, setFloatingAlertJob] = useState(null);
  const announcedJobIdsRef = useRef(new Set());

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/public/cyrus-scripts/SHIPPER_JOB_BOARD`);
        if (!res.ok) return;
        const data = await res.json();
        const rawScripts = data?.data || data?.scripts || [];
        if (!active || !Array.isArray(rawScripts)) return;

        const map = {};
        for (const item of rawScripts) {
          const key = item?.step_key || item?.code || item?.key;
          const text = item?.script_text || item?.text;
          if (key && text) {
            map[String(key)] = {
              text: String(text),
              rate: Number(item?.speech_rate || item?.rate || 1.05) || 1.05,
            };
          }
        }
        setVoiceScripts(map);
      } catch {
        // ignore
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const renderTemplate = (tpl, vars = {}) =>
    String(tpl || "").replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) =>
      vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : ""
    );

  const speakFromSystem = useCallback(
    (scriptKey, vars = {}, fallbackText = "") => {
      const entry = voiceScripts[scriptKey];
      const rawText = entry?.text ? renderTemplate(entry.text, vars) : fallbackText;
      const thaiText = formatThaiSpeechText(rawText);
      if (!thaiText) return;

      try {
        const audio = new Audio(
          `${API_BASE}/api/public/tts?text=${encodeURIComponent(thaiText)}`
        );
        audio.playbackRate = entry?.rate || 1.05;
        audio.play().catch(() => {
          if (typeof window !== "undefined" && "speechSynthesis" in window) {
            window.speechSynthesis.cancel();
            const utter = new SpeechSynthesisUtterance(thaiText);
            utter.lang = "th-TH";
            utter.rate = entry?.rate || 1.05;
            window.speechSynthesis.speak(utter);
          }
        });
      } catch {
        // ignore
      }
    },
    [voiceScripts]
  );

  useEffect(() => {
    const t = setInterval(() => setNowTs(Date.now()), 20000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsPos({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      () => {}
    );
  }, []);

  const visibleCategories = useMemo(() => {
    if (!shipper) return [ALL_CATEGORIES[0]];
    const allowed =
      Array.isArray(shipper.allowed_categories) && shipper.allowed_categories.length > 0
        ? shipper.allowed_categories
        : [shipper.service_category || "FOOD_DELIVERY"];
    const filtered = ALL_CATEGORIES.filter((c) => allowed.includes(c.id));
    return filtered.length > 0 ? filtered : [ALL_CATEGORIES[0]];
  }, [shipper]);

  useEffect(() => {
    if (!visibleCategories.length) return;
    const stillValid = visibleCategories.some((c) => c.id === category);
    if (!stillValid) {
      setCategory(visibleCategories[0].id);
    }
  }, [visibleCategories, category]);

  const activeCategory = category || visibleCategories[0]?.id || "FOOD_DELIVERY";

  const adminAssignedRadiusKm = useMemo(() => {
    if (Number(shipper?.effective_radius_km) > 0) {
      return Number(shipper.effective_radius_km);
    }
    if (Number(shipper?.admin_radius_km) > 0) {
      return Number(shipper.admin_radius_km);
    }
    const catMeta = ALL_CATEGORIES.find((c) => c.id === activeCategory);
    return catMeta?.defaultRadius || 5;
  }, [shipper, activeCategory]);

  const registeredPos = useMemo(() => {
    const lat = Number(
      shipper?.registered_lat ?? shipper?.base_lat ?? shipper?.lat ?? userData?.lat
    );
    const lng = Number(
      shipper?.registered_lng ?? shipper?.base_lng ?? shipper?.lng ?? userData?.lng
    );
    if (Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0) {
      return { lat, lng };
    }
    return null;
  }, [shipper, userData]);

  const effectiveDriverPos = useMemo(() => {
    if (registeredPos && gpsPos) {
      const diffKm = calcHaversineKm(registeredPos.lat, registeredPos.lng, gpsPos.lat, gpsPos.lng);
      if (diffKm !== null && diffKm <= 80) return gpsPos;
      return registeredPos;
    }
    return registeredPos || gpsPos;
  }, [registeredPos, gpsPos]);

  useEffect(() => {
    if (!effectiveDriverPos?.lat || !effectiveDriverPos?.lng) return;
    let active = true;
    (async () => {
      try {
        const qs = new URLSearchParams({
          lat: String(effectiveDriverPos.lat),
          lng: String(effectiveDriverPos.lng),
          radius_km: String(adminAssignedRadiusKm),
        });
        if (accountId) qs.set("account_id", String(accountId));

        const res = await fetch(`${API_BASE}/api/shops/nearby?${qs.toString()}`);
        if (!res.ok) return;
        const d = await res.json();
        if (!active || !d.success) return;

        const list = Array.isArray(d.items)
          ? d.items
          : Array.isArray(d.shops)
          ? d.shops
          : [];
        setNearbyShops(list);
      } catch {
        // ignore
      }
    })();
    return () => {
      active = false;
    };
  }, [effectiveDriverPos, adminAssignedRadiusKm, accountId]);

  const loadBoard = useCallback(async () => {
    if (!accountId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(
        `${API_BASE}/api/shipper/jobs/board?account_id=${encodeURIComponent(
          accountId
        )}&category=${activeCategory}`
      );
      if (!res.ok) return;
      const d = await res.json();
      if (d.success) {
        setShipper(d.shipper || null);
        setCompliance(
          d.compliance || { can_accept_jobs: false, blockers: [], warnings: [] }
        );
        setActiveJobs(Array.isArray(d.active_jobs) ? d.active_jobs : []);
        setOpenJobs(Array.isArray(d.open_jobs) ? d.open_jobs : []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [accountId, activeCategory]);

  const loadHistory = useCallback(async () => {
    if (!accountId) return;
    try {
      const res = await fetch(
        `${API_BASE}/api/shipper/jobs/history?account_id=${encodeURIComponent(accountId)}`
      );
      if (!res.ok) return;
      const d = await res.json();
      if (d.success) setHistory(Array.isArray(d.history) ? d.history : []);
    } catch {
      // ignore
    }
  }, [accountId]);

 useEffect(() => {
    loadBoard();
    const intervalMs = isOnline && tab === "BOARD" ? 5000 : 15000;
    const timer = setInterval(loadBoard, intervalMs);
    return () => clearInterval(timer);
  }, [loadBoard, isOnline, tab]);

  // ถ้าออเดอร์ที่เด้งแจ้งเตือนถูกคนอื่นรับไปแล้ว ให้หายไปทันที
  useEffect(() => {
    if (!floatingAlertJob) return;
    const stillOpen = openJobs.some((j) => String(j.job_id) === String(floatingAlertJob.job_id));
    if (!stillOpen) {
      setFloatingAlertJob(null);
    }
  }, [openJobs, floatingAlertJob]);

  useEffect(() => {
    if (tab === "HISTORY") loadHistory();
  }, [tab, loadHistory]);

  const filteredOpenJobs = useMemo(() => {
    return (openJobs || [])
      .map((job) => {
        const distFromDriverKm = effectiveDriverPos
          ? calcHaversineKm(
              effectiveDriverPos.lat,
              effectiveDriverPos.lng,
              job.pickup_lat,
              job.pickup_lng
            )
          : null;
        const routeKm = Number((Number(job.distance_meters || 0) / 1000).toFixed(2));
        return {
          ...job,
          distFromDriverKm,
          routeKm,
        };
      })
     .filter((job) => {
        if (!isOnline) return false;
        if (maxCashFilter !== null) {
          const col = Number(job.item_collateral_amount || 0);
          if (maxCashFilter === 999999 ? col < 1000 : col > maxCashFilter) return false;
        }
        if (job.distFromDriverKm === null) return true;
        return job.distFromDriverKm <= adminAssignedRadiusKm;
      });
  }, [openJobs, effectiveDriverPos, adminAssignedRadiusKm, isOnline, maxCashFilter]);

  // รวมจุดปักหมุดบนแผนที่: ออเดอร์เปิดรับ (ต้นทางร้าน) และร้านค้าใกล้ฉันในรัศมี
  const mapMarkers = useMemo(() => {
    const items = [];
    filteredOpenJobs.forEach((job) => {
      if (job.pickup_lat && job.pickup_lng) {
        items.push({
          id: `job-${job.job_id}`,
          name: job.pickup_name || `งาน #${job.job_no}`,
          lat: Number(job.pickup_lat),
          lng: Number(job.pickup_lng),
          distanceKm: job.distFromDriverKm ?? job.routeKm,
          isOrder: true,
        });
      }
    });
    nearbyShops.forEach((shop) => {
      if (shop.lat && shop.lng) {
        items.push({
          id: `shop-${shop.shop_id}`,
          name: shop.shop_name,
          lat: Number(shop.lat),
          lng: Number(shop.lng),
          distanceKm: shop.distance_km,
          isOrder: false,
        });
      }
    });
    return items;
  }, [filteredOpenJobs, nearbyShops]);

  useEffect(() => {
    if (!filteredOpenJobs.length) return;
    const newest = filteredOpenJobs[0];
    if (!announcedJobIdsRef.current.has(newest.job_id)) {
      playOrderAlertSound();
      announcedJobIdsRef.current.add(newest.job_id);
      setFloatingAlertJob(newest);
      if (!selectedMarkerId && newest.pickup_lat && newest.pickup_lng) {
        setSelectedMarkerId(`job-${newest.job_id}`);
      }

      const storeName = newest.pickup_name || "ร้านค้าในพื้นที่";
      const distanceKm = newest.routeKm > 0 ? newest.routeKm : newest.distFromDriverKm || 1;
      const totalOrderPrice =
        Number(newest.item_collateral_amount || 0) +
        Number(newest.delivery_fee || newest.shipper_net_earning || 0);
      const netIncome = Number(newest.shipper_net_earning || 0);

      speakFromSystem(
        "SHIPPER_NEW_JOB_ALERT",
        {
          shop_name: storeName,
          distance_km: distanceKm,
          total_price: totalOrderPrice,
          net_earning: netIncome,
        },
        `มีงานใหม่เข้ามาครับ จากร้าน ${storeName} ระยะทาง ${distanceKm} กิโลเมตร ราคางานรวม ${totalOrderPrice} บาท รายได้สุทธิของคุณ ${netIncome} บาทครับ`
      );
    }
  }, [filteredOpenJobs, selectedMarkerId, speakFromSystem]);

  useEffect(() => {
    if (!activeJobs.length || !navigator.geolocation) return;
    const pushGPS = () => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          setGpsPos({ lat, lng });
          activeJobs.forEach((job) => {
            fetch(`${API_BASE}/api/shipper/jobs/${job.job_id}/live-location`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ role: "SHIPPER", lat, lng }),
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

  const hasOngoingJob = activeJobs.length > 0;

  const handleAcceptJob = async (job) => {
    if (hasOngoingJob) {
      const warn =
        "คุณยังมีงานที่กำลังจัดส่งค้างอยู่ครับ กรุณาส่งมอบงานเดิมให้สำเร็จก่อนรับงานใหม่ครับ";
      speakFromSystem("SHIPPER_ACTIVE_JOB_LOCK", {}, warn);
      return alert(warn);
    }

    if (!compliance.can_accept_jobs) {
      return alert(compliance.blockers?.[0] || "ไม่สามารถรับงานได้ในขณะนี้");
    }

    const col = Number(job.item_collateral_amount || 0);
    const net = Number(job.shipper_net_earning || 0);
    const confirmText =
      `ยืนยันรับงาน #${job.job_no} จากร้าน ${job.pickup_name}?\n` +
      `• ระบบจะกันเงินประกันเท่าราคาสินค้า: ฿${col.toLocaleString()} จาก Wallet\n` +
      `• เมื่อส่งมอบสำเร็จ: คืนเงินประกัน ฿${col.toLocaleString()} + รับรายได้ ฿${net.toLocaleString()} เข้ากระเป๋าทันที\n` +
      `• ข้อมูลโปรไฟล์และรถของคุณจะส่งให้ร้านค้าตรวจสอบทันที`;

    if (!window.confirm(confirmText)) return;

    setBusyJobId(job.job_id);
    try {
      const distToShopKm = effectiveDriverPos
        ? calcHaversineKm(
            effectiveDriverPos.lat,
            effectiveDriverPos.lng,
            job.pickup_lat,
            job.pickup_lng
          )
        : null;

      const res = await fetch(`${API_BASE}/api/shipper/jobs/${job.job_id}/accept`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          account_id: accountId,
          driver_lat: effectiveDriverPos?.lat || null,
          driver_lng: effectiveDriverPos?.lng || null,
          distance_to_pickup_km: distToShopKm,
        }),
      });
      const d = await res.json();
     if (!res.ok || !d.success) {
        setOpenJobs((prev) => prev.filter((j) => String(j.job_id) !== String(job.job_id)));
        setFloatingAlertJob((prev) =>
          prev && String(prev.job_id) === String(job.job_id) ? null : prev
        );
        alert(d.message || "งานนี้มีผู้รับไปแล้ว หรือไม่สามารถรับงานได้");
        loadBoard();
        return;
      }

      setFloatingAlertJob(null);
      setOpenQrJobId(String(job.job_id));
      speakFromSystem(
        "SHIPPER_JOB_ACCEPTED",
        {
          shop_name: job.pickup_name || "",
          collateral_amount: col,
        },
        `รับงานสำเร็จครับ ระบบหักเงินค้ำประกันสินค้า ${col} บาท และส่งข้อมูลโปรไฟล์กับทะเบียนรถของคุณให้ร้าน ${job.pickup_name} เรียบร้อยแล้วครับ`
      );
      alert(d.message || "รับงานสำเร็จ! ส่งข้อมูลโปรไฟล์และรถให้ร้านค้าแล้ว");
      loadBoard();
    } finally {
      setBusyJobId("");
    }
  };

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

  const handleDropOffPhoto = async (job, file) => {
    if (!file) return;
    const note = window.prompt(
      "ระบุจุดที่วางสินค้า (เช่น แขวนไว้หน้าประตูรั้ว):",
      "วางสินค้าไว้ตามจุดที่ลูกค้าแจ้ง"
    );
    if (note === null) return;
    setUploadingKey(`dropoff-${job.job_id}`);
    try {
      const blob = await compressImageToBlob(file, { maxSide: 900, quality: 0.78 });
      const url = await uploadToR2(blob, "shipper/dropoff", `dropoff-${job.job_no}`);
      const res = await fetch(`${API_BASE}/api/shipper/jobs/${job.job_id}/drop-off`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          account_id: accountId,
          dropoff_photo_url: url,
          dropoff_note: note,
        }),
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
    if (!window.confirm(`ยืนยันส่งมอบสินค้างาน #${job.job_no} ถึงมือลูกค้าเรียบร้อยแล้ว?`))
      return;
    setBusyJobId(job.job_id);
    try {
      const res = await fetch(`${API_BASE}/api/shipper/jobs/${job.job_id}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account_id: accountId }),
      });
      const d = await res.json();
      if (d.success) {
        const col = Number(job.item_collateral_amount || 0);
        const net = Number(job.shipper_net_earning || 0);
        speakFromSystem(
          "SHIPPER_JOB_COMPLETED",
          {
            collateral_amount: col,
            net_earning: net,
          },
          `ส่งมอบงานสำเร็จครับ ระบบคืนเงินประกันสินค้า ${col} บาท และโอนรายได้ค่าส่ง ${net} บาท เข้ากระเป๋าเงินของคุณเรียบร้อยแล้วครับ`
        );
      }
      alert(d.message || "ดำเนินการสำเร็จ");
      loadBoard();
    } finally {
      setBusyJobId("");
    }
  };

  const handleCancelJob = async (job) => {
    const reason = window.prompt(
      "ระบุเหตุผลยกเลิกงาน (ยกเลิกครบ 3 ครั้ง/เดือน ถูกระงับสิทธิ์ 1 เดือน):"
    );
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

  const handleFocusJobRoute = (job) => {
    if (!job.pickup_lat || !job.pickup_lng) return;
    setViewMode("MAP");
    const target = {
      id: `job-${job.job_id}`,
      name: job.pickup_name || `งาน #${job.job_no}`,
      lat: Number(job.pickup_lat),
      lng: Number(job.pickup_lng),
      distanceKm: job.distFromDriverKm ?? job.routeKm,
      isOrder: true,
    };
    setSelectedMarkerId(target.id);
    setNavTarget(target);
  };

  const handleFocusShopRoute = (shop) => {
    if (!shop.lat || !shop.lng) return;
    setViewMode("MAP");
    const target = {
      id: `shop-${shop.shop_id}`,
      name: shop.shop_name,
      lat: Number(shop.lat),
      lng: Number(shop.lng),
      distanceKm: shop.distance_km,
      isOrder: false,
    };
    setSelectedMarkerId(target.id);
    setNavTarget(target);
  };

  return (
    <div className="min-h-screen bg-slate-100 pt-20 pb-36">
      <TopNavbar />

      {floatingAlertJob && !hasOngoingJob && (
        <div className="fixed top-14 left-2 right-2 z-40 max-w-lg mx-auto">
          <div className="rounded-xl bg-slate-950/95 text-white border border-emerald-400/90 shadow-lg px-2.5 py-2 backdrop-blur-md">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 shrink-0">
                  <BellRing size={14} />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] leading-tight">
                    <span className="font-black text-emerald-400 truncate">
                      งานใหม่ #{floatingAlertJob.job_no}
                    </span>
                    <span className="px-1.5 py-0.2 rounded bg-amber-400/20 text-amber-300 text-[9px] font-bold shrink-0">
                      {formatMinutesAgo(floatingAlertJob.created_at, nowTs)}
                    </span>
                  </div>
                  <div className="text-xs font-bold text-white truncate mt-0.5">
                    {floatingAlertJob.pickup_name} • {floatingAlertJob.routeKm} กม.
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setFloatingAlertJob(null)}
                className="text-[11px] text-slate-400 hover:text-white px-1.5 py-0.5 shrink-0"
              >
                ✕
              </button>
            </div>

            <div className="flex items-center justify-between gap-1.5 mt-1.5 pt-1.5 border-t border-slate-800/80">
              <div className="text-[11px] text-slate-300 truncate">
                ยอด ฿
                {(
                  Number(floatingAlertJob.item_collateral_amount || 0) +
                  Number(floatingAlertJob.shipper_net_earning || 0)
                ).toLocaleString()}{" "}
                •{" "}
                <strong className="text-emerald-400">
                  รับสุทธิ ฿{Number(floatingAlertJob.shipper_net_earning || 0).toLocaleString()}
                </strong>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    speakFromSystem(
                      "SHIPPER_NEW_JOB_ALERT",
                      {
                        shop_name: floatingAlertJob.pickup_name || "",
                        distance_km: floatingAlertJob.routeKm,
                        total_price:
                          Number(floatingAlertJob.item_collateral_amount || 0) +
                          Number(floatingAlertJob.shipper_net_earning || 0),
                        net_earning: Number(floatingAlertJob.shipper_net_earning || 0),
                      },
                      `งานจากร้าน ${floatingAlertJob.pickup_name} ระยะทาง ${
                        floatingAlertJob.routeKm
                      } กิโลเมตร รายได้สุทธิ ${Number(
                        floatingAlertJob.shipper_net_earning || 0
                      )} บาทครับ`
                    )
                  }
                  className="px-2 py-1 rounded-lg bg-slate-800 text-emerald-300 border border-emerald-500/40 text-[11px] font-bold flex items-center gap-1"
                >
                  <Volume2 size={12} /> ฟัง
                </button>
                <button
                  type="button"
                  disabled={busyJobId === floatingAlertJob.job_id}
                  onClick={() => handleAcceptJob(floatingAlertJob)}
                  className="px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-black"
                >
                  {busyJobId === floatingAlertJob.job_id ? "กำลังรับ..." : "รับงาน"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-4xl mx-auto px-4 space-y-4">
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-950 text-white rounded-2xl p-4 shadow-lg flex items-center justify-between gap-2">
          <div>
            <h1 className="text-base font-black flex items-center gap-2">
              <Truck className="text-emerald-400" size={20} /> กระดานรับงาน บ้านเรา Shipper
            </h1>
            {shipper ? (
              <div className="text-[11px] text-slate-300 mt-1 flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded-md bg-white/10 font-bold text-emerald-300">
                  {shipper.shipper_code}
                </span>
                <span className="text-amber-400 flex items-center gap-0.5 font-bold">
                  <Star size={11} fill="currentColor" /> {shipper.rating_avg || "5.00"}
                </span>
                <span>• ร้องเรียน {shipper.complaint_count || 0}/3</span>
                <span>• ยกเลิกเดือนนี้ {shipper.monthly_cancel_count || 0}/3</span>
              </div>
            ) : (
              <div className="text-[11px] text-amber-300 mt-0.5">ยังไม่ได้ลงทะเบียน Shipper</div>
            )}
          </div>
          <button
            type="button"
            onClick={loadBoard}
            className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white"
            title="รีเฟรชงานใหม่"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
            <ShipperRiderHudBar
          todayEarning={shipper?.today_earning || 0}
          walletBalance={shipper?.wallet_balance ?? userData?.wallet_balance ?? 0}
          isOnline={isOnline}
          onToggleOnline={() => setIsOnline((v) => !v)}
          maxCashFilter={maxCashFilter}
          onChangeCashFilter={setMaxCashFilter}
          radiusKm={adminAssignedRadiusKm}
          openJobsCount={filteredOpenJobs.length}
          hasOngoingJob={hasOngoingJob}
          loading={loading}
          onRefresh={loadBoard}
        />
        {hasOngoingJob && (
          <div className="bg-amber-950 text-amber-100 border border-amber-500/60 rounded-2xl p-3.5 text-xs flex items-center justify-between gap-2 shadow">
            <div className="flex items-center gap-2">
              <ShieldAlert size={18} className="text-amber-400 shrink-0" />
              <span>
                <strong>ติดงานกำลังจัดส่ง ({activeJobs.length} งาน):</strong> ระบบล็อกปุ่มรับงานใหม่ชั่วคราว จนกว่าคุณจะส่งมอบงานปัจจุบันสำเร็จ
              </span>
            </div>
          </div>
        )}

        {compliance.blockers?.length > 0 && (
          <div className="bg-rose-50 border border-rose-300 rounded-2xl p-4 space-y-2">
            <div className="text-xs font-black text-rose-700 flex items-center gap-1.5">
              <ShieldAlert size={16} /> ไม่สามารถกดรับงานได้ในขณะนี้:
            </div>
            {compliance.blockers.map((b, i) => (
              <div key={i} className="text-xs text-rose-800">
                • {b}
              </div>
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
            {compliance.warnings.map((w, i) => (
              <div key={i}>• {w}</div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setTab("BOARD")}
            className={`py-2.5 rounded-xl text-xs font-extrabold ${
              tab === "BOARD"
                ? "bg-emerald-600 text-white shadow"
                : "bg-white border text-slate-600"
            }`}
          >
            กระดานรับงาน ({filteredOpenJobs.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("HISTORY")}
            className={`py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 ${
              tab === "HISTORY"
                ? "bg-emerald-600 text-white shadow"
                : "bg-white border text-slate-600"
            }`}
          >
            <History size={14} /> ประวัติรับงาน & คะแนน
          </button>
        </div>

        {tab === "BOARD" ? (
          <>
            {visibleCategories.length > 1 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {visibleCategories.map((c) => {
                  const Icon = c.icon;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCategory(c.id)}
                      className={`p-2.5 rounded-xl border text-[11px] font-extrabold flex items-center justify-center gap-1.5 ${
                        activeCategory === c.id
                          ? "bg-slate-900 text-white border-slate-900 shadow"
                          : "bg-white text-slate-600 border-slate-200"
                      }`}
                    >
                      <Icon size={15} />
                      {c.label}
                    </button>
                  );
                })}
              </div>
            )}

            {activeJobs.map((job) => {
              const qrExpanded = openQrJobId === String(job.job_id);
              return (
                <div
                  key={job.job_id}
                  className="bg-emerald-50 border-2 border-emerald-500 rounded-2xl p-4 space-y-3 shadow"
                >
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <span className="text-xs font-black text-emerald-900">
                      งานที่กำลังจัดส่ง #{job.job_no} ({job.status})
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-slate-900 text-amber-300 text-xs font-black tracking-widest">
                      รหัสรับงาน: {job.pickup_verify_code}
                    </span>
                  </div>

                  {extraSlots.shopQrComponent ? (
                    extraSlots.shopQrComponent({ job, shipper })
                  ) : (
                    <ShopPickupQrPlugSlot
                      job={job}
                      shipper={shipper}
                      isOpen={qrExpanded}
                      onToggle={() =>
                        setOpenQrJobId((prev) =>
                          prev === String(job.job_id) ? "" : String(job.job_id)
                        )
                      }
                    />
                  )}

                  <div className="rounded-xl bg-white border border-emerald-300 p-3 flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 text-xs text-slate-800">
                      <ShieldCheck size={18} className="text-emerald-600 shrink-0" />
                      <div>
                        <div className="font-black text-emerald-900">
                          ส่งโปรไฟล์ & ข้อมูลรถให้ร้าน {job.pickup_name} ตรวจสอบแล้ว
                        </div>
                        <div className="text-[11px] text-slate-600">
                          เงินค้ำประกันสินค้า ฿
                          {Number(job.item_collateral_amount || 0).toLocaleString()} ถูกกันไว้ในระบบ (คืนทันทีเมื่อส่งมอบสำเร็จ)
                        </div>
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold ${
                        job.shop_verified_shipper
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {job.shop_verified_shipper
                        ? "ร้านค้า Checked ยืนยันตัวตนแล้ว"
                        : "รอร้านค้า Checked หน้าร้าน"}
                    </span>
                  </div>

                  <div className="text-xs space-y-1 text-slate-800">
                    <div>
                      <strong>จุดรับ:</strong> {job.pickup_name} ({job.pickup_address})
                    </div>
                    <div>
                      <strong>จุดส่ง:</strong> {job.dropoff_name} ({job.dropoff_address})
                    </div>
                    <div className="text-emerald-800 font-bold">
                      ระยะทาง: {(Number(job.distance_meters || 0) / 1000).toFixed(2)} กม. • รายได้ค่าส่งสุทธิ: ฿
                      {Number(job.shipper_net_earning || 0).toLocaleString()}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {!job.shipper_pickup_photo_url ? (
                      <label className="cursor-pointer py-2.5 px-3 rounded-xl bg-sky-600 text-white font-extrabold text-xs flex items-center justify-center gap-1.5">
                        {uploadingKey === `pickup-${job.job_id}` ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <Camera size={14} />
                        )}
                        ถ่ายรูปรับสินค้าจากร้าน (ยืนยันการรับของ)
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
                        {uploadingKey === `dropoff-${job.job_id}` ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <Clock size={14} />
                        )}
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
                      <CheckCircle2 size={14} /> ส่งมอบสำเร็จ (คืนเงินประกัน + รับค่าส่ง)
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
              );
            })}

            {/* รัศมีที่ Admin กำหนด (คนขับปรับเองไม่ได้) + สลับมุมมองแผนที่ / รายการ */}
            <div className="bg-white border border-slate-200 rounded-2xl p-3 shadow-xs space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-xs font-black text-slate-800">
                  <Navigation size={14} className="text-emerald-600 shrink-0" />
                  <span>
                    รัศมีรับงานพื้นที่ของคุณ:{" "}
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-black">
                      ไม่เกิน {adminAssignedRadiusKm} กม.
                    </span>
                  </span>
                </div>

                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setViewMode("MAP")}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold flex items-center gap-1 ${
                      viewMode === "MAP" ? "bg-slate-900 text-white" : "text-slate-600"
                    }`}
                  >
                    <MapIcon size={12} /> แผนที่
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("LIST")}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold flex items-center gap-1 ${
                      viewMode === "LIST" ? "bg-slate-900 text-white" : "text-slate-600"
                    }`}
                  >
                    <ListIcon size={12} /> รายการ
                  </button>
                </div>
              </div>

              <div className="text-[11px] text-slate-500">
                * รัศมีรับงานกำหนดโดยผู้ดูแลระบบตามความหนาแน่นของร้านค้าและจำนวนคนขับในพื้นที่ เพื่อรักษาคุณภาพและความสดใหม่ของอาหารและเครื่องดื่ม
              </div>
            </div>

            {viewMode === "MAP" && (
            <InteractiveRouteMap
              driverPos={effectiveDriverPos}
              markers={mapMarkers}
              selectedMarkerId={selectedMarkerId}
              onSelectMarker={(m) => {
                setSelectedMarkerId(m.id);
                setNavTarget(m);
              }}
              navTarget={navTarget}
              onStartNav={(m) => setNavTarget(m)}
              onClearNav={() => setNavTarget(null)}
              mapStyle={mapStyle}
              onToggleMapStyle={() =>
                setMapStyle((s) => (s === "street" ? "satellite" : "street"))
              }
              radiusKm={adminAssignedRadiusKm}
              jobsCount={filteredOpenJobs.length}
              shopsCount={nearbyShops.length}
              activeJob={activeJobs[0] || null}
              accountId={accountId}
              onJobUpdated={(updatedJob) => {
                if (!updatedJob) return;
                setActiveJobs((prev) =>
                  prev.map((j) =>
                    String(j.job_id) === String(updatedJob.job_id)
                      ? { ...j, ...updatedJob }
                      : j
                  )
                );
              }}
            />
          )}

            {/* ร้านค้าใกล้ฉันในโซนรับงาน (กดเพื่อดูจุดปักหมุดและเส้นทางบนแผนที่) */}
            <div className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-2.5 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-black text-slate-900">
                  <Store size={15} className="text-emerald-600" />
                  <span>
                    ร้านค้าใกล้ฉันในรัศมี {adminAssignedRadiusKm} กม. ({nearbyShops.length} ร้าน)
                  </span>
                </div>
                <span className="text-[11px] font-bold text-emerald-700">
                  พิกัดที่ลงทะเบียน
                </span>
              </div>

              {nearbyShops.length === 0 ? (
                <div className="text-xs text-slate-400 py-2">
                  ไม่พบร้านค้าที่อนุมัติแล้วในรัศมี {adminAssignedRadiusKm} กม.
                </div>
              ) : (
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {nearbyShops.map((shop) => (
                    <button
                      key={shop.shop_id}
                      type="button"
                      onClick={() => handleFocusShopRoute(shop)}
                      className="px-3 py-2 rounded-xl border border-slate-200 hover:border-emerald-400 bg-slate-50 text-left shrink-0 min-w-[180px]"
                    >
                      <div className="text-xs font-black text-slate-900 truncate">
                        {shop.shop_name}
                      </div>
                      <div className="text-[10px] text-slate-600 mt-0.5">
                        {shop.shop_type_name || "ร้านค้า"}
                        {shop.distance_km != null ? ` • ห่าง ${shop.distance_km} กม.` : ""}
                      </div>
                      <div className="text-[10px] font-bold text-emerald-700 mt-0.5">
                        คลิกดูเส้นทางบนแผนที่
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* รายการงานว่าง: คลิกการ์ดออเดอร์เพื่อเห็นเส้นทางไปร้าน */}
            <div className="space-y-3">
              {filteredOpenJobs.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-400">
                  ยังไม่มีงานใหม่ในรัศมี {adminAssignedRadiusKm} กม. ที่ผู้ดูแลระบบกำหนด ลองกดรีเฟรชด้านบน
                </div>
              ) : (
                    filteredOpenJobs.map((job) => (
                  <ShipperOrderCard
                    key={job.job_id}
                    job={job}
                    timeAgoText={formatMinutesAgo(job.created_at, nowTs)}
                    disabledAccept={
                      hasOngoingJob || !compliance.can_accept_jobs || busyJobId === job.job_id
                    }
                    hasOngoingJob={hasOngoingJob}
                    isBusy={busyJobId === job.job_id}
                    onFocusRoute={handleFocusJobRoute}
                    onAccept={handleAcceptJob}
                    onSpeak={(j) =>
                      speakFromSystem(
                        "SHIPPER_NEW_JOB_ALERT",
                        {
                          shop_name: j.pickup_name || "",
                          distance_km: j.routeKm,
                          total_price:
                            Number(j.item_collateral_amount || 0) +
                            Number(j.shipper_net_earning || 0),
                          net_earning: Number(j.shipper_net_earning || 0),
                        },
                        `งานจากร้าน ${j.pickup_name} ระยะทาง ${j.routeKm} กิโลเมตร รายได้ของคุณ ${Number(
                          j.shipper_net_earning || 0
                        )} บาทครับ`
                      )
                    }
                  />
                ))
              )}
            </div>
          </>
        ) : (
          <div className="space-y-2.5">
            {history.length === 0 ? (
              <div className="bg-white border rounded-2xl p-8 text-center text-xs text-slate-400">
                ยังไม่มีประวัติการรับงาน
              </div>
            ) : (
              history.map((h) => (
                <div
                  key={h.job_id}
                  className="bg-white border border-slate-200 rounded-2xl p-3.5 text-xs space-y-1"
                >
                  <div className="flex justify-between font-black text-slate-900">
                    <span>
                      #{h.job_no} ({h.status})
                    </span>
                    <span className="text-emerald-700">
                      +฿{Number(h.shipper_net_earning || 0).toLocaleString()}
                    </span>
                  </div>
                  <div className="text-slate-600">
                    {h.pickup_name} → {h.dropoff_name}
                  </div>
                  {h.rating && (
                    <div className="text-amber-600 font-bold">
                      คะแนนจากลูกค้า: {"⭐".repeat(h.rating)}{" "}
                      {h.review_comment ? `• "${h.review_comment}"` : ""}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>

      <BottomNavbar />
    </div>
  );
}