import React, { useState } from "react";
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
} from "lucide-react";
import CyrusInfoCard from "./CyrusInfoCard";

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
}) {
  const [ytRatio, setYtRatio] = useState("16:9");

  if (!visualStage) return null;

  const isNav = visualStage.mode === "IN_APP_NAV" && visualStage.shop;
  const isYoutube = visualStage.mode === "YOUTUBE_PLAYER";

  const containerClass = isGlassesFocus
    ? "w-full h-full flex flex-col justify-center items-center p-2 sm:p-4 overflow-hidden"
    : stageScale === "100"
      ? "w-full h-full rounded-2xl p-3 flex flex-col overflow-hidden"
      : stageScale === "80"
        ? "w-[96vw] max-w-6xl h-[80vh] rounded-3xl p-4 flex flex-col overflow-hidden bg-slate-900/95 border border-cyan-400/50 backdrop-blur-xl shadow-2xl"
        : "w-full max-w-2xl max-h-[56vh] rounded-3xl p-4 flex flex-col overflow-hidden bg-slate-900/95 border border-cyan-400/50 backdrop-blur-xl shadow-2xl";

  return (
    <div className={containerClass}>
      {isNav ? (
        <div className="w-full flex items-center justify-between gap-3 px-4 py-2.5 mb-2 rounded-2xl bg-slate-900/95 border border-emerald-400/40 backdrop-blur-md shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={visualStage.shop.cover_image_url || "https://placehold.co/96x96?text=Shop"}
              alt={visualStage.shop.shop_name}
              className="w-12 h-12 rounded-xl object-cover border border-emerald-300/40 shrink-0"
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
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${visualStage.shop.lat},${visualStage.shop.lng}&travelmode=driving`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-black flex items-center gap-1"
            >
              <ExternalLink size={13} /> Maps
            </a>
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
                  className={`px-2 py-1 rounded-lg text-[10px] font-black flex items-center gap-1 ${ytRatio === "16:9" ? "bg-rose-500 text-white" : "bg-white/10 text-slate-200"}`}
                >
                  <Tv size={11} /> 16:9
                </button>
                <button
                  type="button"
                  onClick={() => setYtRatio("9:16")}
                  className={`px-2 py-1 rounded-lg text-[10px] font-black flex items-center gap-1 ${ytRatio === "9:16" ? "bg-rose-500 text-white" : "bg-white/10 text-slate-200"}`}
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
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold ${stageScale === "80" ? "bg-cyan-500 text-slate-950" : "bg-white/10 text-slate-200"}`}
                >
                  80%
                </button>
                <button
                  type="button"
                  onClick={() => onChangeScale("100")}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 ${stageScale === "100" ? "bg-emerald-400 text-slate-950" : "bg-white/10 text-slate-200"}`}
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
          <div className="relative w-full h-full min-h-[300px] rounded-2xl overflow-hidden border border-cyan-500/30 bg-slate-950">
            {visualStage.shop.lat != null && visualStage.shop.lng != null ? (
              <iframe
                title="Cyrus HUD Nav"
                src={
                  userGps
                    ? `https://www.google.com/maps?saddr=${userGps.lat},${userGps.lng}&daddr=${visualStage.shop.lat},${visualStage.shop.lng}&hl=th&output=embed`
                    : `https://www.google.com/maps?q=${visualStage.shop.lat},${visualStage.shop.lng}&hl=th&z=16&output=embed`
                }
                className="w-full h-full border-0"
              />
            ) : (
              <div className="h-full flex items-center justify-center text-amber-300 text-sm">
                ร้านนี้ยังไม่ได้ระบุพิกัดในระบบครับ
              </div>
            )}

            {/* HUD รถมุมสูง (Top View) + เข็มทิศ */}
            <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-slate-950/85 border border-cyan-400/50 shadow-xl">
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
          const ratio = visualStage.aspect_ratio === "9:16" ? "9:16" : ytRatio;
          const vidId = extractYoutubeId(visualStage.video_url || visualStage.url || "");
          const searchUrl =
            visualStage.search_url ||
            `https://www.youtube.com/results?search_query=${encodeURIComponent(visualStage.query || "")}`;
          const frameBoxClass =
            ratio === "9:16"
              ? "h-full max-h-[82vh] aspect-[9/16] w-auto"
              : "w-full max-w-5xl aspect-video max-h-[82vh]";

          return (
            <div className="w-full h-full flex flex-col items-center justify-center gap-3">
              <div className={`${frameBoxClass} rounded-2xl overflow-hidden border border-white/15 bg-black shadow-2xl`}>
                {vidId ? (
                  <iframe
                    title="Cyrus YouTube Focus"
                    src={`https://www.youtube.com/embed/${vidId}?autoplay=1&rel=0`}
                    className="w-full h-full border-0"
                    allow="autoplay; encrypted-media; picture-in-picture"
                    allowFullScreen
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-6 text-center bg-slate-900">
                    <div className="text-base font-black text-white">
                      {visualStage.query || "YouTube"}
                    </div>
                    <a
                      href={searchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-5 py-2.5 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-sm font-black inline-flex items-center gap-2"
                    >
                      <ExternalLink size={16} /> เปิดดูบน YouTube
                    </a>
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {visualStage.mode === "INFO_CARD" && visualStage.card && (
          <div className="w-full max-w-2xl">
            <CyrusInfoCard card={visualStage.card} onClose={onClose} onAction={onSendCommand} />
          </div>
        )}

        {visualStage.mode === "SHOP_LIST" && Array.isArray(visualStage.shops) && (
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
        )}
      </div>
    </div>
  );
}
