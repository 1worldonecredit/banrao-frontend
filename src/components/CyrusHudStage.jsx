import React, { useState, useEffect } from "react";
import {
  Maximize2,
  Minimize2,
  Sparkles,
  MapPin,
  Navigation,
  ShoppingBag,
  CheckCircle2,
  Store,
  Truck,
  Utensils,
  Tv,
  Smartphone,
  ExternalLink,
  X,
  Compass,
  Lock,
} from "lucide-react";
import CyrusInfoCard from "./CyrusInfoCard";
import InAppNavigationMap from "./shop/InAppNavigationMap";
import NearbyShopsMap from "./shop/NearbyShopsMap";


const RAW_API_URL = import.meta.env.VITE_API_URL || "https://api.banrao.life";
const API_URL = String(RAW_API_URL).trim().replace(/\/+$/, "");

function extractYoutubeId(urlOrQuery) {
  const raw = String(urlOrQuery || "").trim();
  const m = raw.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([A-Za-z0-9_-]{6,})/);
  return m ? m[1] : null;
}

// ไอคอนรถมุมสูง (Top View) แบบ SVG คมชัดสำหรับ HUD
function TopViewCarSvg({ className = "w-9 h-9" }) {
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" aria-label="Top view car">
      <rect x="18" y="8" width="28" height="48" rx="12" fill="#06b6d4" stroke="#ecfeff" strokeWidth="2.5" />
      <rect x="22" y="16" width="20" height="10" rx="4" fill="#0f172a" />
      <rect x="22" y="40" width="20" height="8" rx="3" fill="#0f172a" />
      <path d="M32 2L38 10H26L32 2Z" fill="#34d399" />
    </svg>
  );
}

export default function CyrusHudStage({
  visualStage,
  stageScale = "100",
  onChangeScale,
  onClose,
  onSendCommand,
  userGps,
  isGlassesFocus = false,
  isGuest = false,
}) {
  const [ytRatio, setYtRatio] = useState("16:9");
  const [ytIds, setYtIds] = useState([]);
  const [ytIndex, setYtIndex] = useState(0);
  const [ytLoading, setYtLoading] = useState(false);

  const isNav = visualStage?.mode === "IN_APP_NAV" && visualStage?.shop;
  const isYoutube = visualStage?.mode === "YOUTUBE_PLAYER";
  const directVidId = isYoutube
    ? extractYoutubeId(visualStage?.video_url || visualStage?.url || "")
    : null;

  useEffect(() => {
    if (visualStage?.aspect_ratio === "9:16") {
      setYtRatio("9:16");
    } else if (visualStage?.aspect_ratio === "16:9") {
      setYtRatio("16:9");
    }
  }, [visualStage?.aspect_ratio]);

  useEffect(() => {
    if (!isYoutube || directVidId || !visualStage?.query) {
      setYtIds([]);
      setYtIndex(0);
      setYtLoading(false);
      return;
    }
    let cancelled = false;
    setYtLoading(true);
    fetch(`${API_URL}/api/cyrus/youtube-search?q=${encodeURIComponent(visualStage.query)}`)
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled) {
          setYtIds(Array.isArray(d.videoIds) ? d.videoIds : []);
          setYtIndex(0);
        }
      })
      .catch(() => {
        if (!cancelled) setYtIds([]);
      })
      .finally(() => {
        if (!cancelled) setYtLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isYoutube, directVidId, visualStage?.query]);

  if (!visualStage) return null;

  const containerClass =
    "fixed inset-0 z-[220] w-screen h-[100dvh] bg-slate-950 flex flex-col overflow-hidden p-2 sm:p-3 m-0";

  return (
    <div className={containerClass}>
      {isNav ? (
        <div className="w-full flex items-center justify-between gap-3 px-4 py-2 mb-2 rounded-2xl bg-slate-900/95 border border-emerald-400/40 backdrop-blur-md shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={visualStage.shop.cover_image_url || "https://placehold.co/96x96?text=Shop"}
              alt={visualStage.shop.shop_name}
              className="w-11 h-11 rounded-xl object-cover border border-emerald-300/40 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-emerald-300 font-black text-sm truncate">
                {visualStage.shop.shop_name}
              </div>
              <div className="text-xs text-slate-300 truncate">
                {visualStage.shop.shop_type_name || "ร้านในระบบบ้านเรา"}
                {visualStage.shop.distance_km != null ? ` • ${visualStage.shop.distance_km} กม.` : ""}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {visualStage.shop.lat != null && visualStage.shop.lng != null && (
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${visualStage.shop.lat},${visualStage.shop.lng}&travelmode=driving`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-black flex items-center gap-1"
              >
                <ExternalLink size={13} /> Maps
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black flex items-center gap-1"
            >
              <X size={13} /> หยุด
            </button>
          </div>
        </div>
      ) : (
        <div className="w-full flex items-center justify-between gap-2 pb-2 mb-2 border-b border-white/10 shrink-0">
          <span className="text-xs font-black text-cyan-300 flex items-center gap-1.5">
            <Sparkles size={14} />
            {isYoutube ? `YOUTUBE FOCUS (${ytRatio})` : "CYRUS FOCUS"}
          </span>
          <div className="flex items-center gap-1.5">
            {isYoutube && (
              <>
                <button
                  type="button"
                  onClick={() => setYtRatio("16:9")}
                  className={`px-2 py-1 rounded-lg text-[10px] font-black flex items-center gap-1 ${
                    ytRatio === "16:9" ? "bg-rose-500 text-white" : "bg-white/10 text-slate-200"
                  }`}
                >
                  <Tv size={11} /> 16:9
                </button>
                <button
                  type="button"
                  onClick={() => setYtRatio("9:16")}
                  className={`px-2 py-1 rounded-lg text-[10px] font-black flex items-center gap-1 ${
                    ytRatio === "9:16" ? "bg-rose-500 text-white" : "bg-white/10 text-slate-200"
                  }`}
                >
                  <Smartphone size={11} /> 9:16
                </button>
              </>
            )}
            {!isGlassesFocus && onChangeScale && (
              <>
                <button
                  type="button"
                  onClick={() => onChangeScale("80")}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold ${
                    stageScale === "80" ? "bg-cyan-500 text-slate-950" : "bg-white/10 text-slate-200"
                  }`}
                >
                  80%
                </button>
                <button
                  type="button"
                  onClick={() => onChangeScale("100")}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 ${
                    stageScale === "100" ? "bg-emerald-400 text-slate-950" : "bg-white/10 text-slate-200"
                  }`}
                >
                  {stageScale === "100" ? <Minimize2 size={11} /> : <Maximize2 size={11} />} 100%
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-white/10 hover:bg-rose-500/80 text-white"
            >
              ปิดจอนี้
            </button>
          </div>
        </div>
      )}

      <div className="w-full flex-1 min-h-0 overflow-y-auto flex flex-col items-center justify-center">
        {isNav && (
          <div className="relative w-full h-full flex-1 min-h-0 rounded-2xl overflow-hidden border border-cyan-500/30 bg-slate-950">
            <InAppNavigationMap
              shop={visualStage.shop}
              userGps={userGps}
              onClose={onClose}
            />

            {/* HUD รถมุมสูง (Top View) + เข็มทิศ ซ้อนบนแผนที่จริง */}
            <div className="pointer-events-none bottom-4 left-1/2 -translate-x-1/2 absolute z-[1000] flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-slate-950/85 border border-cyan-400/50 shadow-xl">
              <TopViewCarSvg className="w-8 h-8 shrink-0" />
              <div className="text-left leading-tight">
                <div className="text-[10px] uppercase tracking-wider text-cyan-300 font-black flex items-center gap-1">
                  <Compass size={11} /> Top-View HUD
                </div>
                <div className="text-xs font-bold text-white truncate max-w-[180px]">
                  มุ่งหน้าสู่ {visualStage.shop.shop_name}
                </div>
              </div>
            </div>
          </div>
        )}

        {isYoutube && (() => {
          const vidId = directVidId || ytIds[ytIndex] || null;
          const searchUrl =
            visualStage.search_url ||
            `https://www.youtube.com/results?search_query=${encodeURIComponent(visualStage.query || "")}`;
          const frameBoxClass =
            ytRatio === "9:16"
              ? "h-full max-h-[80dvh] aspect-[9/16] w-auto"
              : "w-full max-w-5xl aspect-video max-h-[80dvh]";

          return (
            <div className="w-full h-full flex flex-col items-center justify-center gap-3">
              <div className={`${frameBoxClass} rounded-2xl overflow-hidden border border-white/15 bg-black shadow-2xl`}>
                {vidId ? (
                  <iframe
                    key={vidId}
                    title="Cyrus YouTube Focus"
                    src={`https://www.youtube-nocookie.com/embed/${vidId}?autoplay=1&rel=0&playsinline=1`}
                    className="w-full h-full border-0"
                    allow="autoplay; encrypted-media; picture-in-picture"
                    allowFullScreen
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-6 text-center bg-slate-900">
                    <div className="text-base font-black text-white">
                      {ytLoading
                        ? `กำลังหาคลิป "${visualStage.query}" มาเปิดในแอป...`
                        : visualStage.query || "YouTube"}
                    </div>
                    {!ytLoading && (
                      <a
                        href={searchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-5 py-2.5 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-sm font-black inline-flex items-center gap-2"
                      >
                        <ExternalLink size={16} /> เปิดดูบน YouTube
                      </a>
                    )}
                  </div>
                )}
              </div>

              {ytIds.length > 1 && (
                <button
                  type="button"
                  onClick={() => setYtIndex((i) => (i + 1) % ytIds.length)}
                  className="px-4 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-black"
                >
                  เปลี่ยนคลิปถัดไป ({ytIndex + 1}/{ytIds.length})
                </button>
              )}
            </div>
          );
        })()}
                        {visualStage.mode === "SHOP_MAP" && (
          <CyrusShopMapWrapper
            shops={visualStage.shops || []}
            shopTypes={visualStage.shopTypes || []}
            userGps={userGps}
            onSelectShop={(shop) => onSendCommand(`ดูร้าน${shop.shop_name}`)}
            onClose={() => onSendCommand("ปิดแผนที่")}
          />
        )}


        {visualStage.mode === "INFO_CARD" && visualStage.card && (
          <div className="w-full max-w-2xl">
            <CyrusInfoCard card={visualStage.card} onClose={onClose} onAction={onSendCommand} />
          </div>
        )}

        {!isGuest && visualStage.mode === "SHOP_LIST" && Array.isArray(visualStage.shops) && (
          <div className="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {visualStage.shops.map((s) => (
              <div
                key={s.shop_id}
                onClick={() => onSendCommand(`ดูร้าน${s.shop_name}`)}
                className="cursor-pointer bg-slate-800/90 hover:bg-slate-700 border border-slate-700 rounded-2xl overflow-hidden flex flex-col transition"
              >
                <img
                  src={s.cover_image_url || "https://placehold.co/400x240?text=Shop"}
                  alt={s.shop_name}
                  className="w-full h-44 object-cover"
                />
                <div className="p-3 space-y-1">
                  <div className="font-black text-sm text-white truncate flex items-center gap-1">
                    <Store size={13} className="text-emerald-400 shrink-0" /> {s.shop_name}
                  </div>
                  <div className="text-xs text-emerald-300 truncate">{s.shop_type_name}</div>
                  {s.distance_km !== null && (
                    <div className="text-[11px] text-sky-300 flex items-center gap-1">
                      <MapPin size={11} /> {s.distance_km} กม.
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {visualStage.mode === "SHOP_DETAIL" && visualStage.shop && (
          <div className="w-full space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-800/80 rounded-2xl p-3 border border-slate-700">
              {visualStage.shop.cover_image_url && (
                <img
                  src={visualStage.shop.cover_image_url}
                  alt={visualStage.shop.shop_name}
                  className="w-full h-60 md:h-80 object-cover rounded-xl"
                />
              )}
              <div className="flex flex-col justify-between space-y-2">
                <div className="space-y-1.5">
                  <div className="font-black text-xl text-white">{visualStage.shop.shop_name}</div>
                  <div className="text-xs text-emerald-300 font-bold">
                    {visualStage.shop.shop_type_name} • {visualStage.shop.operating_hours_text}
                  </div>
                  <p className="text-sm text-slate-200 leading-relaxed">{visualStage.shop.story}</p>
                </div>
                <div className="flex flex-wrap gap-2 text-xs">
                  {visualStage.shop.has_delivery && (
                    <span className="px-2.5 py-1 rounded-full bg-blue-500/20 text-blue-300 font-bold flex items-center gap-1">
                      <Truck size={12} /> ส่ง ~฿{visualStage.shop.estimated_delivery_fee ?? 20}
                    </span>
                  )}
                  {visualStage.shop.has_dine_in && (
                    <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 font-bold flex items-center gap-1">
                      <Utensils size={12} /> นั่งทานได้
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onSendCommand(`นำทางไปร้าน${visualStage.shop.shop_name}`)}
                    className="px-3 py-1 rounded-full bg-sky-600 text-white font-black flex items-center gap-1"
                  >
                    <Navigation size={12} /> นำทาง
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {visualStage.mode === "CART_CHECKOUT" && (
          isGuest ? (
            <div className="w-full max-w-md bg-slate-900 border border-amber-400/40 rounded-2xl p-5 text-center space-y-3">
              <div className="mx-auto w-11 h-11 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center">
                <Lock size={20} />
              </div>
              <div className="font-black text-base text-white">ต้องเข้าสู่ระบบก่อนทำรายการสั่งซื้อ</div>
              <p className="text-xs text-slate-300 leading-relaxed">
                โหมดผู้เยี่ยมชมดูภาพรวมระบบบริหารชุมชนบ้านเราได้ แต่การสั่งซื้อและชำระเงินต้องล็อกอินก่อนครับ
              </p>
              <button
                type="button"
                onClick={() => onSendCommand("ไปหน้าเข้าสู่ระบบ")}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm"
              >
                ไปหน้าเข้าสู่ระบบ
              </button>
            </div>
          ) : (
            <div className="w-full max-w-xl space-y-2.5 bg-slate-800/80 p-4 rounded-2xl border border-slate-700">
              <div className="font-black text-sm text-emerald-300 flex justify-between">
                <span className="flex items-center gap-1.5"><ShoppingBag size={15} /> ตะกร้าสินค้า</span>
                <span className="text-amber-300">สุทธิ ฿{Number(visualStage.deduction?.grand_total_amount ?? 0).toLocaleString()}</span>
              </div>
              {(visualStage.cart || []).map((c, idx) => (
                <div key={idx} className="flex justify-between bg-slate-900 px-3 py-2 rounded-xl text-xs">
                  <span>{c.item_name} × {c.quantity}</span>
                  <span className="font-black text-emerald-400">฿{(Number(c.price) * Number(c.quantity)).toLocaleString()}</span>
                </div>
              ))}
              <button
                type="button"
                onClick={() => onSendCommand("ยืนยันสั่งซื้อเลย")}
                className="w-full py-2.5 rounded-xl bg-emerald-600 font-black text-sm flex items-center justify-center gap-1.5"
              >
                <CheckCircle2 size={16} /> ยืนยันสั่งซื้อ
              </button>
            </div>
          )
        )}
      </div>
    </div>
  );
}
      // 1.5) คำสั่งเปิด/ปิด โหมดแผนที่ร้านค้าใกล้ตัว (เปิดโหมดแว่นตาให้อัตโนมัติ)
      if (/^(ปิดแผนที่|ปิดโหมดแผนที่)$/i.test(cleanText)) {
        setVisualStage(null);
        setIsZeroUiMode(false);
        return;
      }

      if (/(โหมดแผนที่|แผนที่ร้าน|ผ่านแผนที่|ดูแผนที่|เปิดแผนที่|พิกัดร้านค้า)/i.test(cleanText)) {
        const catMatch = cleanText.match(/(ร้านอาหาร|เครื่องดื่ม|ของชำ|ค้าปลีก|ตลาดสด|ผักผลไม้|เสื้อผ้า|แฟชั่น|มือถือ|กาแฟ|ส้มตำ)/i);
        const category = catMatch ? catMatch[1] : "ทั้งหมด";

        let mapShops = Array.isArray(visualStage?.shops) ? visualStage.shops : [];
        let shopTypesList = [];
        try {
          const lat = userGps?.lat ?? 16.264304;
          const lng = userGps?.lng ?? 101.09745;
          const [shopsRes, typesRes] = await Promise.all([
            mapShops.length === 0
              ? fetch(`${API_URL}/api/shops/nearby?lat=${lat}&lng=${lng}&show_all=true&shop_type_id=ALL`).then((r) => r.json())
              : Promise.resolve({ items: mapShops }),
            fetch(`${API_URL}/api/shop-types`).then((r) => r.json()).catch(() => ({ items: [] })),
          ]);
          mapShops = shopsRes.items || shopsRes.shops || shopsRes.data || mapShops;
          shopTypesList = typesRes.items || [];
        } catch {}

        setVisualStage({
          mode: "SHOP_MAP",
          shops: mapShops,
          shopTypes: shopTypesList,
          category,
        });
        setIsZeroUiMode(true); // เปิดโหมดแว่นตาเต็มจอทันที

        const reply =
          category === "ทั้งหมด"
            ? `เปิดโหมดแผนที่ร้านค้าใกล้ตัวทั้งหมด ${mapShops.length} ร้านให้แล้วค่ะ`
            : `เปิดโหมดแผนที่กรองประเภท ${category} ให้แล้วค่ะ`;
        setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
        speakText(reply, true);
        return;
      }

