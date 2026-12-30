import React, { useEffect, useRef, useState, useMemo } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Navigation, Store, Search, X } from "lucide-react";

export default function NearbyShopsMap({
  shops = [],
  userGps,
  userCoords,
  initialCategory = "ทั้งหมด",
  onSelectShop,
  onNavigateShop,
  onClose,
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersLayerRef = useRef(null);

  const gps = userGps || userCoords || null;
  const isFullscreenModal = typeof onClose === "function";

  const [selectedCategory, setSelectedCategory] = useState(initialCategory || "ทั้งหมด");
  const [searchText, setSearchText] = useState("");
  const [activeShop, setActiveShop] = useState(null);

  useEffect(() => {
    setSelectedCategory(initialCategory || "ทั้งหมด");
  }, [initialCategory]);

  // ดึงรายชื่อประเภทร้านที่มีอยู่จริงทั้งหมดมาทำปุ่มกรอง
  const categories = useMemo(() => {
    const set = new Set(["ทั้งหมด"]);
    shops.forEach((s) => {
      if (s.shop_type_name) set.add(s.shop_type_name);
    });
    return Array.from(set);
  }, [shops]);

  // กรองร้านตามประเภทและคำค้นหา
  const filteredShops = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return shops.filter((s) => {
      const matchCat =
        selectedCategory === "ทั้งหมด" ||
        String(s.shop_type_name || "").toLowerCase().includes(selectedCategory.toLowerCase());
      const matchText =
        !q ||
        String(s.shop_name || "").toLowerCase().includes(q) ||
        String(s.shop_type_name || "").toLowerCase().includes(q);
      return matchCat && matchText;
    });
  }, [shops, selectedCategory, searchText]);

  // สร้างแผนที่ครั้งแรก
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;
    const centerLat = gps?.lat ?? filteredShops[0]?.lat ?? 16.264;
    const centerLng = gps?.lng ?? filteredShops[0]?.lng ?? 101.096;

    const map = L.map(mapContainerRef.current, { zoomControl: true }).setView([centerLat, centerLng], 15);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 19,
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    setTimeout(() => map.invalidateSize(), 200);

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // อัปเดตหมุดร้านค้าทุกครั้งที่เปลี่ยนประเภทหรือคำค้นหา
  useEffect(() => {
    const map = mapInstanceRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    const bounds = [];

    // หมุดตำแหน่งผู้ใช้
    if (gps?.lat != null && gps?.lng != null) {
      const meIcon = L.divIcon({
        className: "",
        html: `<div style="width:18px;height:18px;border-radius:50%;background:#06b6d4;border:3px solid #fff;box-shadow:0 0 12px rgba(6,182,212,0.9);"></div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });
      L.marker([gps.lat, gps.lng], { icon: meIcon })
        .bindTooltip("ตำแหน่งของคุณ", { direction: "top" })
        .addTo(layer);
      bounds.push([gps.lat, gps.lng]);
    }

    // หมุดร้านค้าแต่ละร้าน
    filteredShops.forEach((s) => {
      const lat = Number(s.lat ?? s.latitude);
      const lng = Number(s.lng ?? s.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

      const shopIcon = L.divIcon({
        className: "",
        html: `<div style="background:#059669;color:#fff;padding:4px 8px;border-radius:999px;font-size:11px;font-weight:800;white-space:nowrap;border:2px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.4);">${s.shop_name}</div>`,
        iconSize: [120, 28],
        iconAnchor: [60, 14],
      });

      const marker = L.marker([lat, lng], { icon: shopIcon }).addTo(layer);
      marker.on("click", () => setActiveShop(s));
      bounds.push([lat, lng]);
    });

    if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [45, 45], maxZoom: 16 });
    } else if (bounds.length === 1) {
      map.setView(bounds[0], 15);
    }
  }, [filteredShops, gps?.lat, gps?.lng]);

  return (
    <div
      className={
        isFullscreenModal
          ? "fixed inset-0 z-[120] w-full h-[100dvh] flex flex-col bg-slate-950 overflow-hidden"
          : "relative w-full h-full flex flex-col bg-slate-950 rounded-2xl overflow-hidden border border-cyan-500/30"
      }
    >
      {/* แถบค้นหา + ปุ่มกรองประเภทร้านด้านบน */}
      <div className="p-2.5 bg-slate-900/95 border-b border-white/10 space-y-2 shrink-0 z-[1001]">
        <div className="flex items-center gap-2">
          <div className="flex-1 flex items-center gap-2 bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-700">
            <Search size={15} className="text-slate-400 shrink-0" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="ค้นหาชื่อร้าน หรือประเภทร้านบนแผนที่..."
              className="w-full bg-transparent text-xs text-white outline-none placeholder:text-slate-400"
            />
            {searchText && (
              <button type="button" onClick={() => setSearchText("")} className="text-slate-400 hover:text-white">
                <X size={14} />
              </button>
            )}
            <span className="text-[11px] font-bold text-emerald-300 shrink-0">
              พบ {filteredShops.length} ร้าน
            </span>
          </div>

          {isFullscreenModal && (
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black flex items-center gap-1 shrink-0"
            >
              <X size={15} /> ปิด
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1 rounded-full text-[11px] font-black whitespace-nowrap transition ${
                selectedCategory === cat
                  ? "bg-emerald-500 text-slate-950"
                  : "bg-slate-800 text-slate-200 hover:bg-slate-700"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* ตัวแผนที่ */}
      <div ref={mapContainerRef} className="w-full flex-1 min-h-0" />

      {/* การ์ดร้านที่กดเลือกบนแผนที่ */}
      {activeShop && (
        <div className="absolute bottom-3 left-3 right-3 z-[1002] bg-slate-900/95 border border-emerald-400/50 rounded-2xl p-3 flex items-center justify-between gap-3 shadow-2xl backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={activeShop.cover_image_url || "https://placehold.co/80x80?text=Shop"}
              alt={activeShop.shop_name}
              className="w-12 h-12 rounded-xl object-cover shrink-0 border border-white/15"
            />
            <div className="min-w-0">
              <div className="text-sm font-black text-white truncate">{activeShop.shop_name}</div>
              <div className="text-xs text-emerald-300 truncate">
                {activeShop.shop_type_name}
                {activeShop.distance_km != null ? ` • ${activeShop.distance_km} กม.` : ""}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onSelectShop?.(activeShop)}
              className="px-2.5 py-1.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-xs font-black flex items-center gap-1"
            >
              <Store size={13} /> ดูร้าน
            </button>
            {onNavigateShop && (
              <button
                type="button"
                onClick={() => onNavigateShop(activeShop)}
                className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1"
              >
                <Navigation size={13} /> นำทาง
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveShop(null)}
              className="p-1.5 rounded-xl bg-white/10 text-slate-300 hover:text-white"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
