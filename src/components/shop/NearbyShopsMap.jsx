import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { X, Crosshair, MapPin, RefreshCw } from "lucide-react";

// สร้างป้ายร้านค้าบนแผนที่ (รูปร้าน + ประเภทร้าน + ชื่อร้าน + ระยะทาง)
function createShopPinIcon(shop) {
  const img = shop.cover_image_url || "https://placehold.co/120x80?text=Shop";
  const name = (shop.shop_name || "ร้านค้า").replace(/</g, "&lt;");
  const type = (shop.shop_type_name || "ร้านค้าชุมชน").replace(/</g, "&lt;");
  const dist = shop.distance_km != null ? `${shop.distance_km} กม.` : "";

  return L.divIcon({
    className: "custom-nearby-shop-pin",
    iconSize: [185, 68],
    iconAnchor: [92, 68],
    html: `
      <div style="display:flex;flex-direction:column;align-items:center;cursor:pointer;">
        <div style="
          display:flex;align-items:center;gap:6px;background:#ffffff;
          border:2px solid #10b981;border-radius:12px;padding:4px 8px 4px 4px;
          box-shadow:0 6px 16px rgba(0,0,0,0.38);max-width:195px;
        ">
          <img src="${img}" style="width:40px;height:40px;border-radius:8px;object-fit:cover;flex-shrink:0;" />
          <div style="min-width:0;line-height:1.25;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;">
              <span style="font-size:9px;font-weight:800;color:#059669;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:85px;">
                ${type}
              </span>
              <span style="font-size:9px;font-weight:800;color:#ffffff;background:#059669;padding:1px 4px;border-radius:4px;flex-shrink:0;">
                ${dist}
              </span>
            </div>
            <div style="font-size:11px;font-weight:900;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:125px;margin-top:2px;">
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

// ไอคอนจุดตำแหน่งปัจจุบันของผู้ใช้
function createUserDotIcon() {
  return L.divIcon({
    className: "custom-user-dot",
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    html: `
      <div style="
        width:20px;height:20px;border-radius:9999px;
        background:#2563eb;border:3px solid #ffffff;
        box-shadow:0 0 0 6px rgba(37,99,235,0.28), 0 2px 6px rgba(0,0,0,0.4);
      "></div>
    `,
  });
}

export default function NearbyShopsMap({
  shops = [],
  userCoords,
  radiusKm,
  onRadiusChange,
  shopTypes = [],
  selectedTypeId,
  onSelectType,
  locatingGps,
  onRefreshGps,
  onSelectShop,
  onClose,
}) {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const markersLayerRef = useRef(null);
  const userLayerRef = useRef(null);

  // 1. สร้างแผนที่ดาวเทียมครั้งเดียวตอนเปิด
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const initLat = userCoords?.lat || 13.7563;
    const initLng = userCoords?.lng || 100.5018;

    const map = L.map(mapContainerRef.current, {
      center: [initLat, initLng],
      zoom: 15,
      zoomControl: false,
    });

    L.tileLayer("https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}", {
      maxZoom: 20,
      attribution: "Google Satellite",
    }).addTo(map);

    userLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // 2. อัปเดตจุดตำแหน่งผู้ใช้ + วงกลมรัศมี
  useEffect(() => {
    const map = mapRef.current;
    const userLayer = userLayerRef.current;
    if (!map || !userLayer || !userCoords?.lat || !userCoords?.lng) return;

    userLayer.clearLayers();

    // วงกลมรัศมีค้นหา
    L.circle([userCoords.lat, userCoords.lng], {
      radius: radiusKm * 1000,
      color: "#10b981",
      weight: 1.5,
      dashArray: "6 6",
      fillColor: "#10b981",
      fillOpacity: 0.06,
      interactive: false,
    }).addTo(userLayer);

    // จุดตำแหน่งปัจจุบัน
    L.marker([userCoords.lat, userCoords.lng], {
      icon: createUserDotIcon(),
      zIndexOffset: 500,
    }).addTo(userLayer);

    map.setView([userCoords.lat, userCoords.lng], map.getZoom(), {
      animate: true,
    });
  }, [userCoords, radiusKm]);

  // 3. อัปเดตหมุดร้านค้าทั้งหมดในรัศมี (คลิกที่ร้านแล้วเปิด ShopDetailModal)
  useEffect(() => {
    const markersLayer = markersLayerRef.current;
    if (!markersLayer) return;

    markersLayer.clearLayers();

    shops.forEach((shop) => {
      if (!shop.lat || !shop.lng) return;
      const marker = L.marker([shop.lat, shop.lng], {
        icon: createShopPinIcon(shop),
      });
      marker.on("click", () => {
        if (onSelectShop) onSelectShop(shop);
      });
      marker.addTo(markersLayer);
    });
  }, [shops, onSelectShop]);

  const handleRecenter = () => {
    if (mapRef.current && userCoords?.lat && userCoords?.lng) {
      mapRef.current.setView([userCoords.lat, userCoords.lng], 16, {
        animate: true,
      });
    }
  };

  return (
    <div className="fixed inset-0 z-[105] bg-slate-950 flex flex-col">
      {/* แถบด้านบน: หัวข้อ + รัศมี + อัปเดต GPS + ปุ่มปิด */}
      <div className="bg-emerald-700 text-white px-3 py-2.5 shadow-lg shrink-0 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <MapPin size={16} className="text-amber-300 shrink-0" />
            <span className="font-black text-sm truncate">
              ร้านค้าใกล้ฉัน ({shops.length} ร้าน)
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <select
              value={radiusKm}
              onChange={(e) => onRadiusChange(Number(e.target.value))}
              className="px-2 py-1 rounded-lg bg-white/15 border border-white/25 text-white text-xs font-bold focus:outline-none"
            >
              <option value={5} className="text-slate-900">5 กม.</option>
              <option value={10} className="text-slate-900">10 กม.</option>
              <option value={25} className="text-slate-900">25 กม.</option>
            </select>

            <button
              type="button"
              onClick={onRefreshGps}
              disabled={locatingGps}
              className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25"
              title="อัปเดตพิกัดปัจจุบัน"
            >
              <RefreshCw size={15} className={locatingGps ? "animate-spin" : ""} />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-rose-500 hover:bg-rose-600 text-white"
              title="ปิดแผนที่"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* แถบเลือกกรองเฉพาะประเภทร้านค้า */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={() => onSelectType("ALL")}
            className={`shrink-0 px-3 py-1 rounded-full text-[11px] font-extrabold transition ${
              selectedTypeId === "ALL"
                ? "bg-amber-400 text-slate-900 shadow"
                : "bg-white/15 text-white hover:bg-white/25"
            }`}
          >
            ทั้งหมด
          </button>
          {shopTypes.map((t) => {
            const active = selectedTypeId === String(t.shop_type_id);
            return (
              <button
                key={t.shop_type_id}
                type="button"
                onClick={() => onSelectType(String(t.shop_type_id))}
                className={`shrink-0 px-3 py-1 rounded-full text-[11px] font-bold transition ${
                  active
                    ? "bg-amber-400 text-slate-900 shadow"
                    : "bg-white/15 text-white hover:bg-white/25"
                }`}
              >
                {t.name_th}
              </button>
            );
          })}
        </div>
      </div>

      {/* พื้นที่แผนที่ดาวเทียมเต็มจอ */}
      <div className="relative flex-1 w-full bg-slate-900">
        <div ref={mapContainerRef} className="w-full h-full" />

        {/* ปุ่มดึงกล้องกลับมาจุดปัจจุบัน */}
        <button
          type="button"
          onClick={handleRecenter}
          className="absolute bottom-5 right-3.5 z-[400] px-3 py-2 rounded-full bg-white text-emerald-700 font-extrabold text-xs shadow-xl border border-emerald-200 flex items-center gap-1.5"
        >
          <Crosshair size={15} /> ตำแหน่งฉัน
        </button>

        {/* แจ้งเตือนกรณีไม่พบร้านในประเภท/รัศมีนี้ */}
        {shops.length === 0 && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[400] px-3.5 py-2 rounded-full bg-slate-900/85 text-white text-xs font-bold shadow-lg whitespace-nowrap">
            ไม่พบร้านค้าในรัศมี {radiusKm} กม. ลองขยายรัศมีหรือเปลี่ยนประเภท
          </div>
        )}
      </div>
    </div>
  );
}