import React, { useEffect, useRef, useState } from 'react';
import { X, Navigation, Volume2, VolumeX, Store, Radio } from 'lucide-react';
import { speakBanrao } from '../../utils/banraoVoice';

const API_URL = import.meta.env.VITE_API_URL || 'https://api.banrao.life';

function calcDistanceMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = (v) => (v * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function loadLeafletCDN() {
  return new Promise((resolve, reject) => {
    if (window.L) return resolve(window.L);
    if (!document.getElementById('leaflet-css-cdn')) {
      const link = document.createElement('link');
      link.id = 'leaflet-css-cdn';
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);
    }
    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.onload = () => resolve(window.L);
    script.onerror = reject;
    document.body.appendChild(script);
  });
}

export default function ChatLocationModal({ locationData, onClose }) {
  const mapBoxRef = useRef(null);
  const mapRef = useRef(null);
  const carMarkerRef = useRef(null);
  const routeLineRef = useRef(null);
  const lastSpokenRef = useRef(0);

  const [myPos, setMyPos] = useState(null);
  const [distanceM, setDistanceM] = useState(null);
  const [voiceOn, setVoiceOn] = useState(true);
  const [nearbyShops, setNearbyShops] = useState([]);

  const targetLat = Number(locationData?.lat || 0);
  const targetLng = Number(locationData?.lng || 0);
  const isLive = Boolean(locationData?.is_live);
  const liveUntil = locationData?.live_until ? new Date(locationData.live_until) : null;

  // โหลดร้านค้าในระบบของเราในรัศมี 5 กม.
  useEffect(() => {
    fetch(`${API_URL}/api/shops?lat=${targetLat}&lng=${targetLng}&radius=5`)
      .then((r) => r.json())
      .then((d) => {
        const list = d.shops || d.data || [];
        if (Array.isArray(list)) setNearbyShops(list);
      })
      .catch(() => {});
  }, [targetLat, targetLng]);

  useEffect(() => {
    let watchId = null;
    let destroyed = false;

    loadLeafletCDN().then((L) => {
      if (destroyed || !mapBoxRef.current) return;
      const map = L.map(mapBoxRef.current, { zoomControl: true }).setView([targetLat, targetLng], 16);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '© Banrao Map'
      }).addTo(map);
      mapRef.current = map;

      // หมุดปลายทาง
      const destIcon = L.divIcon({
        className: '',
        html: `<div style="background:#dc2626;color:#fff;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.4);font-size:15px;">📍</div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 15]
      });
      L.marker([targetLat, targetLng], { icon: destIcon })
        .addTo(map)
        .bindPopup(`<b>${locationData?.label || 'พิกัดเป้าหมาย'}</b>`)
        .openPopup();

      // ติดตาม GPS ฝั่งเรา + รูปรถ Top-view หมุนตามทิศ
      if (navigator.geolocation) {
        watchId = navigator.geolocation.watchPosition(
          (pos) => {
            const { latitude, longitude, heading } = pos.coords;
            setMyPos({ lat: latitude, lng: longitude });
            const dist = calcDistanceMeters(latitude, longitude, targetLat, targetLng);
            setDistanceM(dist);

            const rot = Number.isFinite(heading) ? heading : 0;
            const carIcon = L.divIcon({
              className: '',
              html: `<div style="transform:rotate(${rot}deg);width:36px;height:36px;display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 3px 4px rgba(0,0,0,0.45));">
                <svg viewBox="0 0 64 64" width="34" height="34">
                  <rect x="16" y="6" width="32" height="52" rx="12" fill="#059669" stroke="#ffffff" stroke-width="3"/>
                  <rect x="20" y="16" width="24" height="12" rx="4" fill="#a7f3d0"/>
                  <rect x="21" y="38" width="22" height="9" rx="3" fill="#064e3b"/>
                  <circle cx="22" cy="10" r="2.5" fill="#fde047"/>
                  <circle cx="42" cy="10" r="2.5" fill="#fde047"/>
                </svg>
              </div>`,
              iconSize: [36, 36],
              iconAnchor: [18, 18]
            });

            if (!carMarkerRef.current) {
              carMarkerRef.current = L.marker([latitude, longitude], { icon: carIcon }).addTo(map);
              map.fitBounds([[latitude, longitude], [targetLat, targetLng]], { padding: [50, 50] });
            } else {
              carMarkerRef.current.setLatLng([latitude, longitude]);
              carMarkerRef.current.setIcon(carIcon);
            }

            if (routeLineRef.current) map.removeLayer(routeLineRef.current);
            routeLineRef.current = L.polyline(
              [[latitude, longitude], [targetLat, targetLng]],
              { color: '#10b981', weight: 5, dashArray: '8 8' }
            ).addTo(map);

            // เสียงบอกระยะทางทุก 15 วินาที หรือเมื่อเข้าใกล้กว่า 50 เมตร
            const now = Date.now();
            if (voiceOn && now - lastSpokenRef.current > 15000) {
              lastSpokenRef.current = now;
              const txt =
                dist < 50
                  ? 'ถึงจุดหมายเรียบร้อยแล้วค่ะ'
                  : dist >= 1000
                  ? `ระยะทางถึงจุดหมาย ${(dist / 1000).toFixed(1)} กิโลเมตรค่ะ`
                  : `ระยะทางถึงจุดหมาย ${Math.round(dist)} เมตรค่ะ`;
              speakBanrao(txt);
            }
          },
          () => {},
          { enableHighAccuracy: true, maximumAge: 3000 }
        );
      }
    });

    return () => {
      destroyed = true;
      if (watchId && navigator.geolocation) navigator.geolocation.clearWatch(watchId);
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [targetLat, targetLng, voiceOn]);

  // ปักหมุดร้านค้าในระบบของเราในรัศมี
  useEffect(() => {
    if (!mapRef.current || !window.L || nearbyShops.length === 0) return;
    const L = window.L;
    nearbyShops.forEach((s) => {
      const sLat = Number(s.latitude || s.lat);
      const sLng = Number(s.longitude || s.lng);
      if (!sLat || !sLng) return;
      const shopIcon = L.divIcon({
        className: '',
        html: `<div style="background:#f59e0b;color:#fff;padding:2px 6px;border-radius:10px;font-size:10px;font-weight:800;border:2px solid #fff;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.3);">🏪 ${s.shop_name || s.name || 'ร้านค้า'}</div>`,
        iconSize: [90, 22],
        iconAnchor: [45, 11]
      });
      L.marker([sLat, sLng], { icon: shopIcon }).addTo(mapRef.current);
    });
  }, [nearbyShops]);

  const distText =
    distanceM == null
      ? 'กำลังคำนวณระยะทาง...'
      : distanceM >= 1000
      ? `${(distanceM / 1000).toFixed(2)} กม.`
      : `${Math.round(distanceM)} เมตร`;

  return (
    <div className="fixed inset-0 z-[160] bg-slate-950/90 flex flex-col">
      {/* Header นำทาง */}
      <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between border-b border-slate-700">
        <div className="flex items-center gap-2 min-w-0">
          <Navigation size={18} className="text-emerald-400 shrink-0" />
          <div className="min-w-0">
            <div className="text-sm font-extrabold truncate flex items-center gap-1.5">
              {locationData?.label || 'นำทางในแอปบ้านเรา'}
              {isLive && (
                <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-[10px] flex items-center gap-1">
                  <Radio size={10} className="animate-pulse" /> เรียลไทม์
                </span>
              )}
            </div>
            <div className="text-xs text-amber-300 font-bold">
              ระยะทาง: {distText} {liveUntil ? `• แชร์ถึง ${liveUntil.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })} น.` : ''}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setVoiceOn((v) => !v)}
            className={`p-2 rounded-full ${voiceOn ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-slate-300'}`}
            title="เปิด/ปิดเสียงบอกระยะทาง"
          >
            {voiceOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>
          <button type="button" onClick={onClose} className="p-2 rounded-full bg-slate-800 hover:bg-slate-700 text-white">
            <X size={18} />
          </button>
        </div>
      </div>

      {/* ตัวแผนที่เต็มจอในแอป */}
      <div ref={mapBoxRef} className="flex-1 w-full" />

      {/* แถบแสดงร้านค้าในระบบใกล้พิกัดนี้ */}
      <div className="px-4 py-2.5 bg-slate-900 text-white text-xs flex items-center justify-between border-t border-slate-700">
        <div className="flex items-center gap-1.5 text-amber-300 font-bold">
          <Store size={15} /> ร้านค้าในระบบรัศมีใกล้เคียง: {nearbyShops.length} ร้าน
        </div>
        {myPos && (
          <button
            type="button"
            onClick={() => speakBanrao(`ระยะทางถึงจุดหมาย ${distText} ค่ะ`)}
            className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-bold"
          >
            🔊 อ่านระยะทาง
          </button>
        )}
      </div>
    </div>
  );
}
