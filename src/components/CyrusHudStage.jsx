import React from "react";
import { Maximize2, Minimize2, Sparkles, MapPin, Navigation, ShoppingBag, CheckCircle2, Store, Truck, Utensils } from "lucide-react";
import CyrusInfoCard from "./CyrusInfoCard";

export default function CyrusHudStage({
  visualStage,
  stageScale, // "COMPACT" | "80" | "100"
  onChangeScale,
  onClose,
  onSendCommand,
  userGps,
}) {
  if (!visualStage) return null;

  const sizeClass =
    stageScale === "100"
      ? "w-full h-full max-w-none max-h-none rounded-2xl"
      : stageScale === "80"
        ? "w-[96vw] max-w-6xl h-[80vh] rounded-3xl"
        : "w-full max-w-2xl max-h-[56vh] rounded-3xl";

  return (
    <div
      className={`${sizeClass} bg-slate-900/95 border border-cyan-400/50 p-4 backdrop-blur-xl shadow-2xl flex flex-col overflow-hidden transition-all duration-300`}
    >
      {/* แถบควบคุมขนาดพื้นที่แสดงผล (ปกติ / 80% / 100%) */}
      <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-white/10 shrink-0">
        <span className="text-xs font-black text-cyan-300 flex items-center gap-1.5">
          <Sparkles size={14} /> เวทีแสดงผลสินค้าและบริการ ({stageScale === "100" ? "100% เต็มจอ" : stageScale === "80" ? "80% กว้างพิเศษ" : "พร้อมคุย"})
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onChangeScale("COMPACT")}
            className={`px-2 py-1 rounded-lg text-[10px] font-bold ${stageScale === "COMPACT" ? "bg-cyan-500 text-slate-950" : "bg-white/10 text-slate-200"}`}
          >
            ปกติ
          </button>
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
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-white/10 hover:bg-rose-500/80 text-white"
          >
            ซ่อนภาพ
          </button>
        </div>
      </div>

      {/* เนื้อหาหลัก */}
      <div className="flex-1 overflow-y-auto space-y-3 pr-1">
        {visualStage.mode === "INFO_CARD" && visualStage.card && (
          <CyrusInfoCard card={visualStage.card} onClose={onClose} onAction={onSendCommand} />
        )}

        {visualStage.mode === "SHOP_LIST" && Array.isArray(visualStage.shops) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {visualStage.shops.map((s) => (
              <div
                key={s.shop_id}
                onClick={() => onSendCommand(`ดูร้าน${s.shop_name}`)}
                className="cursor-pointer bg-slate-800/90 hover:bg-slate-700 border border-slate-700 rounded-2xl overflow-hidden flex flex-col transition"
              >
                <img
                  src={s.cover_image_url || "https://placehold.co/400x240?text=Shop"}
                  alt={s.shop_name}
                  className="w-full h-40 object-cover"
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
          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-800/80 rounded-2xl p-3 border border-slate-700">
              {visualStage.shop.cover_image_url && (
                <img
                  src={visualStage.shop.cover_image_url}
                  alt={visualStage.shop.shop_name}
                  className="w-full h-56 md:h-72 object-cover rounded-xl"
                />
              )}
              <div className="flex flex-col justify-between space-y-2">
                <div className="space-y-1.5">
                  <div className="font-black text-lg text-white">{visualStage.shop.shop_name}</div>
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
                    <Navigation size={12} /> นำทางในแอป
                  </button>
                </div>
              </div>
            </div>

            {visualStage.shop.menu_items?.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {visualStage.shop.menu_items.map((item) => (
                  <div
                    key={item.item_id}
                    onClick={() => onSendCommand(`เอา${item.item_name} 1 ที่ ใส่ตะกร้า`)}
                    className="cursor-pointer bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-2xl overflow-hidden flex flex-col"
                  >
                    {item.image_url && (
                      <img src={item.image_url} alt={item.item_name} className="w-full h-32 object-cover" />
                    )}
                    <div className="p-2.5 space-y-1">
                      <div className="text-xs font-bold text-white truncate">{item.item_name}</div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-black text-emerald-400">฿{Number(item.price).toLocaleString()}</span>
                        <span className="text-[10px] text-slate-400">{item.stock_label}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

                {visualStage.mode === "IN_APP_NAV" && visualStage.shop && (
          <div className="space-y-2">
            {visualStage.shop.lat != null && visualStage.shop.lng != null ? (
              <div className="rounded-2xl overflow-hidden h-[62vh] min-h-[320px] border border-cyan-500/30">
                <iframe
                  title="Cyrus HUD Nav"
                  src={
                    userGps
                      ? `https://www.google.com/maps?saddr=${userGps.lat},${userGps.lng}&daddr=${visualStage.shop.lat},${visualStage.shop.lng}&hl=th&output=embed`
                      : `https://www.google.com/maps?q=${visualStage.shop.lat},${visualStage.shop.lng}&hl=th&z=16&output=embed`
                  }
                  className="w-full h-full border-0"
                />
              </div>
            ) : (
              <div className="rounded-2xl bg-slate-800 border border-slate-700 p-4 text-xs text-amber-300">
                ร้านนี้ยังไม่ได้ระบุพิกัดละติจูด/ลองจิจูดในระบบครับ
              </div>
            )}
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                visualStage.shop.lat != null && visualStage.shop.lng != null
                  ? `${visualStage.shop.lat},${visualStage.shop.lng}`
                  : visualStage.shop.shop_name || ""
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600 text-white text-xs font-bold"
            >
              เปิดใน Google Maps
            </a>
          </div>
        )}


        {visualStage.mode === "CART_CHECKOUT" && (
          <div className="space-y-2.5 bg-slate-800/80 p-4 rounded-2xl border border-slate-700">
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
