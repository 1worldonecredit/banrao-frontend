import React, { useEffect, useRef, useState } from "react";
import { X, Navigation, Crosshair, ExternalLink, Clock, Route } from "lucide-react";

function calcDistanceKm(lat1, lng1, lat2, lng2) {
  const toRad = (v) => (v * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function buildNavMapHtml(shop, initialCar) {
  const payload = JSON.stringify({
    destLat: Number(shop.lat ?? shop.latitude),
    destLng: Number(shop.lng ?? shop.longitude),
    shopName: shop.shop_name || "ร้านค้าปลายทาง",
    shopType: shop.shop_type_name || "ร้านค้าชุมชน",
    shopImg: shop.cover_image_url || shop.logo_url || "",
    carLat: initialCar?.lat ?? null,
    carLng: initialCar?.lng ?? null,
  });

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map { height: 100%; width: 100%; margin: 0; padding: 0; background: #0f172a; font-family: 'Prompt', sans-serif; }
    .dest-card-pin {
      display: flex; align-items: center; gap: 7px;
      background: #ffffff; color: #0f172a;
      padding: 5px 8px; border-radius: 12px;
      box-shadow: 0 8px 22px rgba(0,0,0,0.5);
      border: 2px solid #10b981;
      width: max-content; max-width: 230px;
    }
    .dest-card-pin img {
      width: 36px; height: 36px; border-radius: 8px; object-fit: cover; flex-shrink: 0;
    }
    .dest-top { display: flex; align-items: center; gap: 5px; }
    .dest-type { font-size: 9px; font-weight: 800; color: #047857; max-width: 95px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .dest-dist { font-size: 9px; font-weight: 800; color: #ffffff; background: #059669; padding: 1px 6px; border-radius: 999px; white-space: nowrap; }
    .dest-name { font-size: 11px; font-weight: 800; color: #0f172a; margin-top: 2px; max-width: 160px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

    .car-pin-wrap { position: relative; width: 46px; height: 46px; display: flex; align-items: center; justify-content: center; }
    .car-pulse {
      position: absolute; inset: 0; border-radius: 999px;
      background: rgba(14, 165, 233, 0.35);
      animation: pulse 1.6s infinite;
    }
    .car-circle {
      position: relative; z-index: 2; width: 34px; height: 34px; border-radius: 999px;
      background: #0284c7; border: 2.5px solid #ffffff;
      box-shadow: 0 4px 14px rgba(0,0,0,0.5);
      display: flex; align-items: center; justify-content: center; font-size: 18px;
    }
    @keyframes pulse {
      0% { transform: scale(0.8); opacity: 0.9; }
      100% { transform: scale(1.65); opacity: 0; }
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    const cfg = ${payload};
    const map = L.map('map', { zoomControl: true }).setView([cfg.destLat, cfg.destLng], 15);

    // แผนที่ดาวเทียม Google Hybrid แบบเดียวกับภาพที่ 5
    L.tileLayer('https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', {
      maxZoom: 20,
      attribution: '© Google Maps'
    }).addTo(map);

    function makeDestIcon(distText) {
      const imgHtml = cfg.shopImg ? '<img src="' + cfg.shopImg + '" />' : '';
      return L.divIcon({
        className: '',
        html:
          '<div class="dest-card-pin">' + imgHtml +
          '<div><div class="dest-top"><span class="dest-type">' + cfg.shopType + '</span>' +
          '<span class="dest-dist">' + distText + '</span></div>' +
          '<div class="dest-name">' + cfg.shopName + '</div></div></div>',
        iconSize: [200, 50],
        iconAnchor: [100, 52]
      });
    }

    const carIcon = L.divIcon({
      className: '',
      html: '<div class="car-pin-wrap"><div class="car-pulse"></div><div class="car-circle">🚗</div></div>',
      iconSize: [46, 46],
      iconAnchor: [23, 23]
    });

    const destMarker = L.marker([cfg.destLat, cfg.destLng], { icon: makeDestIcon('ปลายทาง') }).addTo(map);
    let carMarker = null;
    let routeLine = null;
    let hasFitted = false;
    let lastRouteFetch = 0;

    async function drawRoute(cLat, cLng) {
      const now = Date.now();
      if (now - lastRouteFetch < 5000 && routeLine) return;
      lastRouteFetch = now;
      try {
        const res = await fetch(
          'https://router.project-osrm.org/route/v1/driving/' +
          cLng + ',' + cLat + ';' + cfg.destLng + ',' + cfg.destLat +
          '?overview=full&geometries=geojson'
        );
        const data = await res.json();
        if (data.routes && data.routes.length > 0) {
          const r = data.routes[0];
          const latlngs = r.geometry.coordinates.map((c) => [c[1], c[0]]);
          if (routeLine) map.removeLayer(routeLine);
          routeLine = L.polyline(latlngs, {
            color: '#38bdf8',
            weight: 6,
            opacity: 0.92
          }).addTo(map);

          const km = (r.distance / 1000).toFixed(2);
          const mins = Math.max(1, Math.round(r.duration / 60));
          destMarker.setIcon(makeDestIcon(km + ' กม.'));
          window.parent.postMessage({ type: 'ROUTE_INFO', km: Number(km), mins }, '*');
          return;
        }
      } catch (e) {}

      // สำรองกรณี OSRM ไม่ตอบ: ลากเส้นตรงประ
      if (routeLine) map.removeLayer(routeLine);
      routeLine = L.polyline([[cLat, cLng], [cfg.destLat, cfg.destLng]], {
        color: '#38bdf8', weight: 4, dashArray: '8, 8'
      }).addTo(map);
    }

    function updateCar(cLat, cLng, forceCenter) {
      if (cLat == null || cLng == null) return;
      if (!carMarker) {
        carMarker = L.marker([cLat, cLng], { icon: carIcon, zIndexOffset: 1000 }).addTo(map);
      } else {
        carMarker.setLatLng([cLat, cLng]);
      }
      drawRoute(cLat, cLng);

      if (!hasFitted) {
        hasFitted = true;
        map.fitBounds([[cLat, cLng], [cfg.destLat, cfg.destLng]], { padding: [70, 70] });
      } else if (forceCenter) {
        map.setView([cLat, cLng], 16, { animate: true });
      }
    }

    if (cfg.carLat != null && cfg.carLng != null) {
      updateCar(cfg.carLat, cfg.carLng, false);
    }

    window.addEventListener('message', (ev) => {
      if (!ev.data) return;
      if (ev.data.type === 'UPDATE_CAR') {
        updateCar(ev.data.lat, ev.data.lng, false);
      } else if (ev.data.type === 'CENTER_CAR' && carMarker) {
        map.setView(carMarker.getLatLng(), 16, { animate: true });
      }
    });
  </script>
</body>
</html>`;
}

export default function ShopNavigationMapModal({ shop, initialCoords, onClose }) {
  const iframeRef = useRef(null);
  const [carCoords, setCarCoords] = useState(initialCoords || null);
  const [routeInfo, setRouteInfo] = useState({ km: null, mins: null });
  const [mapHtml] = useState(() => buildNavMapHtml(shop, initialCoords));

  const destLat = Number(shop?.lat ?? shop?.latitude);
  const destLng = Number(shop?.lng ?? shop?.longitude);

  // ติดตามตำแหน่งรถแบบเรียลไทม์ (GPS watchPosition)
  useEffect(() => {
    if (!navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setCarCoords(next);
        iframeRef.current?.contentWindow?.postMessage(
          { type: "UPDATE_CAR", lat: next.lat, lng: next.lng },
          "*"
        );
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 10000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  // รับระยะทางและเวลาจากเส้นทาง OSRM
  useEffect(() => {
    const onMsg = (ev) => {
      if (ev.data?.type === "ROUTE_INFO") {
        setRouteInfo({ km: ev.data.km, mins: ev.data.mins });
      }
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, []);

  const fallbackKm =
    carCoords && Number.isFinite(destLat) && Number.isFinite(destLng)
      ? calcDistanceKm(carCoords.lat, carCoords.lng, destLat, destLng).toFixed(2)
      : null;

  const displayKm = routeInfo.km !== null ? routeInfo.km.toFixed(2) : fallbackKm;

  const googleMapsUrl = carCoords
    ? `https://www.google.com/maps/dir/?api=1&origin=${carCoords.lat},${carCoords.lng}&destination=${destLat},${destLng}&travelmode=driving`
    : `https://www.google.com/maps/dir/?api=1&destination=${destLat},${destLng}&travelmode=driving`;

  return (
    <div className="fixed inset-0 z-[9999] bg-slate-950 flex flex-col">
      {/* แถบด้านบนสีเขียวสไตล์เดียวกับภาพที่ 5 */}
      <div className="bg-emerald-700 text-white px-3 py-2.5 flex items-center justify-between gap-2 shadow-lg">
        <div className="min-w-0 flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center shrink-0">
            <Navigation size={16} className="text-amber-300" />
          </div>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-extrabold truncate">
              นำทางไป: {shop?.shop_name || "ร้านค้าปลายทาง"}
            </div>
            <div className="flex items-center gap-2 text-[11px] text-emerald-100">
              <span className="inline-flex items-center gap-1 font-bold text-amber-300">
                <Route size={12} /> {displayKm ? `${displayKm} กม.` : "กำลังคำนวณ..."}
              </span>
              {routeInfo.mins && (
                <span className="inline-flex items-center gap-1">
                  <Clock size={12} /> ~{routeInfo.mins} นาที
                </span>
              )}
              <span className="hidden sm:inline opacity-80">• GPS รถยนต์เรียลไทม์</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() =>
              iframeRef.current?.contentWindow?.postMessage({ type: "CENTER_CAR" }, "*")
            }
            className="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-bold flex items-center gap-1"
            title="โฟกัสตำแหน่งรถปัจจุบัน"
          >
            <Crosshair size={14} /> <span className="hidden sm:inline">โฟกัสรถ</span>
          </button>

          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noreferrer"
            className="px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-900 text-xs font-extrabold flex items-center gap-1"
          >
            <ExternalLink size={13} /> <span className="hidden sm:inline">Google Maps</span>
          </a>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-rose-500 hover:bg-rose-600 text-white"
            title="ปิดแผนที่นำทาง"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* แผนที่ดาวเทียมเต็มจอ */}
      <iframe
        ref={iframeRef}
        title="Shop Real-Time Navigation Map"
        srcDoc={mapHtml}
        className="w-full flex-1 border-0"
      />
    </div>
  );
}