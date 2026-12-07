import React, { useEffect, useState } from "react";
import {
  ShoppingBag,
  Plus,
  Minus,
  Utensils,
  Bike,
  X,
  Loader2,
  ShoppingCart,
  BookmarkPlus,
  BookmarkCheck,
  Sparkles,
} from "lucide-react";
import ShopCheckoutModal from "./ShopCheckoutModal";
import ThaiPromoCountdown from "./ThaiPromoCountdown";

const API_BASE = import.meta.env.VITE_API_URL || "https://api.banrao.life";

export default function ShopMenuList({ shop }) {
  const userData = JSON.parse(localStorage.getItem("userData") || "{}");
  const accountId = userData.account_id || userData.id || "";

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [detailItem, setDetailItem] = useState(null);
  const [cart, setCart] = useState({});
  const [showCheckout, setShowCheckout] = useState(false);

  // รายการ product_id ที่ผู้ใช้คนนี้ปักตะกร้าไว้แล้ว
  const [pinnedIds, setPinnedIds] = useState(new Set());
  const [pinningId, setPinningId] = useState(null);

  useEffect(() => {
    if (!shop?.shop_id) return;
    setLoading(true);
    fetch(`${API_BASE}/api/shops/${shop.shop_id}/products`)
      .then((r) => r.json())
      .then((d) => {
        if (d.success) setProducts(d.items || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [shop?.shop_id]);

  // โหลดรายการตะกร้าที่ผู้ใช้ปักไว้แล้ว เพื่อแสดงสถานะปุ่มถูกต้อง
  useEffect(() => {
    if (!accountId) return;
    fetch(`${API_BASE}/api/affiliate/pins?account_id=${encodeURIComponent(accountId)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          setPinnedIds(new Set((d.items || []).map((i) => String(i.product_id))));
        }
      })
      .catch(() => {});
  }, [accountId]);

  const handleTogglePin = async (e, item) => {
    e.stopPropagation();
    if (!accountId) return alert("กรุณาเข้าสู่ระบบก่อนปักตะกร้ารีวิวครับ");
    const pid = String(item.item_id);
    const isPinned = pinnedIds.has(pid);
    setPinningId(pid);

    try {
      if (isPinned) {
        const res = await fetch(
          `${API_BASE}/api/affiliate/pins/${encodeURIComponent(pid)}?account_id=${encodeURIComponent(accountId)}`,
          { method: "DELETE" }
        );
        const d = await res.json();
        if (d.success) {
          setPinnedIds((prev) => {
            const next = new Set(prev);
            next.delete(pid);
            return next;
          });
        }
      } else {
        const res = await fetch(`${API_BASE}/api/affiliate/pins`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            promoter_account_id: accountId,
            shop_id: shop.shop_id,
            product_id: pid,
          }),
        });
        const d = await res.json();
        if (d.success) {
          setPinnedIds((prev) => new Set(prev).add(pid));
        }
      }
    } catch {
      alert("ไม่สามารถอัปเดตตะกร้ารีวิวได้ กรุณาลองใหม่");
    } finally {
      setPinningId(null);
    }
  };

  const updateQty = (item, delta) => {
    setCart((prev) => {
      const current = prev[item.item_id]?.qty || 0;
      const next = current + delta;
      if (next <= 0) {
        const copy = { ...prev };
        delete copy[item.item_id];
        return copy;
      }
      return { ...prev, [item.item_id]: { item, qty: next } };
    });
  };

  const cartEntries = Object.values(cart);
  const totalQty = cartEntries.reduce((sum, c) => sum + c.qty, 0);
  const totalAmount = cartEntries.reduce(
    (sum, c) => sum + Number(c.item.price || 0) * c.qty,
    0
  );

  const formatCommission = (item) => {
    const fee = Number(item.marketing_fee || 0);
    if (fee <= 0) return null;
    if (item.marketing_fee_type === "PERCENT") {
      const baht = (Number(item.price || 0) * fee) / 100;
      return `${fee}% (฿${baht.toLocaleString(undefined, { maximumFractionDigits: 2 })})`;
    }
    return `฿${fee.toLocaleString()}`;
  };

  if (loading) {
    return (
      <div className="py-10 flex flex-col items-center text-slate-400 gap-2">
        <Loader2 size={22} className="animate-spin text-emerald-600" />
        <span className="text-xs font-bold">กำลังโหลดรายการสินค้า...</span>
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className="py-10 text-center text-xs text-slate-400">
        ยังไม่มีรายการอาหาร/สินค้า
      </div>
    );
  }

  return (
    <div className="space-y-3 pb-16">
      <div className="space-y-2.5">
        {products.map((item) => {
          const qty = cart[item.item_id]?.qty || 0;
          const commText = formatCommission(item);
          const isPinned = pinnedIds.has(String(item.item_id));

          return (
            <div
              key={item.item_id}
              onClick={() => setDetailItem(item)}
              className="flex gap-3 p-2.5 rounded-xl border border-slate-200 bg-white hover:border-emerald-300 transition cursor-pointer"
            >
              <img
                src={item.image_url || "https://placehold.co/200x200?text=Product"}
                alt={item.item_name}
                className="w-20 h-20 rounded-xl object-cover border border-slate-100 shrink-0"
              />
              <div className="flex-1 min-w-0 flex flex-col justify-between gap-1">
                <div>
                  <div className="font-extrabold text-slate-900 text-xs truncate">
                    {item.item_name}
                  </div>
                  {item.description && (
                    <div className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                      {item.description}
                    </div>
                  )}

                  {/* นาฬิกานับถอยหลังโปรโมชั่นแบบไทย */}
                  {item.promo_type && item.promo_type !== "NONE" && (
                    <div className="mt-1">
                      <ThaiPromoCountdown
                        promoType={item.promo_type}
                        promoMinSpend={item.promo_min_spend}
                        promoStartAt={item.promo_start_at}
                        promoEndAt={item.promo_end_at}
                        compact
                      />
                    </div>
                  )}

                  <div className="flex flex-wrap gap-1 mt-1">
                    {item.allow_dine_in && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 text-[9px] font-bold">
                        กินที่ร้าน
                      </span>
                    )}
                    {item.allow_pickup && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[9px] font-bold">
                        มารับเอง
                      </span>
                    )}
                    {item.allow_delivery && (
                      <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 text-[9px] font-bold">
                        จัดส่งได้
                      </span>
                    )}
                  </div>
                </div>

                {/* ปุ่มปักตะกร้ารับค่าคอม (แสดงเฉพาะสินค้าที่มีค่าการตลาด > 0) */}
                {commText && (
                  <div className="pt-0.5">
                    <button
                      type="button"
                      disabled={pinningId === String(item.item_id)}
                      onClick={(e) => handleTogglePin(e, item)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-extrabold transition ${
                        isPinned
                          ? "bg-amber-500 text-white shadow-xs"
                          : "bg-amber-50 text-amber-800 border border-amber-300 hover:bg-amber-100"
                      }`}
                    >
                      {isPinned ? <BookmarkCheck size={12} /> : <BookmarkPlus size={12} />}
                      <span>
                        {isPinned ? "ปักตะกร้าแล้ว" : `ปักตะกร้ารับค่าคอม ${commText}`}
                      </span>
                    </button>
                  </div>
                )}

                <div className="flex items-center justify-between pt-1">
                  <span className="font-black text-emerald-600 text-sm">
                    ฿{Number(item.price).toLocaleString()}
                  </span>

                  <div
                    className="flex items-center gap-1.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {qty > 0 ? (
                      <>
                        <button
                          type="button"
                          onClick={() => updateQty(item, -1)}
                          className="w-7 h-7 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center hover:bg-slate-200"
                        >
                          <Minus size={14} />
                        </button>
                        <span className="w-5 text-center text-xs font-black text-slate-900">
                          {qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQty(item, 1)}
                          className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center hover:bg-emerald-700"
                        >
                          <Plus size={14} />
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => updateQty(item, 1)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold flex items-center gap-1 hover:bg-emerald-700"
                      >
                        <Plus size={13} /> สั่งซื้อ
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* แถบสรุปตะกร้าด้านล่าง */}
      {totalQty > 0 && (
        <div className="sticky bottom-0 left-0 right-0 pt-2 bg-white">
          <button
            type="button"
            onClick={() => setShowCheckout(true)}
            className="w-full py-3 px-4 rounded-xl bg-emerald-600 text-white font-extrabold text-xs flex items-center justify-between shadow-lg hover:bg-emerald-700"
          >
            <span className="flex items-center gap-2">
              <ShoppingCart size={16} />
              ตะกร้าสินค้า ({totalQty} ชิ้น)
            </span>
            <span>ชำระเงิน ฿{totalAmount.toLocaleString()} →</span>
          </button>
        </div>
      )}

      {/* Modal ดูรายละเอียดสินค้าเต็ม */}
      {detailItem && (
        <div
          className="fixed inset-0 z-[130] bg-black/70 backdrop-blur-xs flex items-center justify-center p-3"
          onClick={() => setDetailItem(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-sm w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative h-56 bg-slate-100">
              <img
                src={detailItem.image_url || "https://placehold.co/600x400?text=Product"}
                alt={detailItem.item_name}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-4 space-y-2.5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div className="font-black text-slate-900 text-base">
                  {detailItem.item_name}
                </div>
                <div className="font-black text-emerald-600 text-base shrink-0">
                  ฿{Number(detailItem.price).toLocaleString()}
                </div>
              </div>

              {detailItem.promo_type && detailItem.promo_type !== "NONE" && (
                <ThaiPromoCountdown
                  promoType={detailItem.promo_type}
                  promoMinSpend={detailItem.promo_min_spend}
                  promoStartAt={detailItem.promo_start_at}
                  promoEndAt={detailItem.promo_end_at}
                />
              )}

              {detailItem.description && (
                <p className="text-slate-600 leading-relaxed">{detailItem.description}</p>
              )}

              <div className="flex flex-wrap gap-1.5 pt-1">
                {detailItem.allow_dine_in && (
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 text-amber-700 text-[10px] font-bold">
                    <Utensils size={12} /> กินที่ร้านได้
                  </span>
                )}
                {detailItem.allow_pickup && (
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                    <ShoppingBag size={12} /> มารับเองได้
                  </span>
                )}
                {detailItem.allow_delivery && (
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-50 text-sky-700 text-[10px] font-bold">
                    <Bike size={12} /> มีบริการจัดส่ง
                  </span>
                )}
              </div>

              {formatCommission(detailItem) && (
                <button
                  type="button"
                  onClick={(e) => handleTogglePin(e, detailItem)}
                  className={`w-full py-2 rounded-xl font-extrabold flex items-center justify-center gap-1.5 transition ${
                    pinnedIds.has(String(detailItem.item_id))
                      ? "bg-amber-500 text-white"
                      : "bg-amber-50 text-amber-800 border border-amber-300"
                  }`}
                >
                  <Sparkles size={14} />
                  {pinnedIds.has(String(detailItem.item_id))
                    ? "ปักตะกร้ารีวิวไว้แล้ว (แตะเพื่อยกเลิก)"
                    : `ปักตะกร้ารีวิว รับค่าคอม ${formatCommission(detailItem)}`}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  updateQty(detailItem, 1);
                  setDetailItem(null);
                }}
                className="w-full py-2.5 rounded-xl bg-emerald-600 text-white font-extrabold flex items-center justify-center gap-1.5 hover:bg-emerald-700"
              >
                <Plus size={15} /> เพิ่มลงตะกร้า (฿{Number(detailItem.price).toLocaleString()})
              </button>
            </div>
          </div>
        </div>
      )}

      {showCheckout && (
        <ShopCheckoutModal
          shop={shop}
          cartEntries={cartEntries}
          onUpdateQty={updateQty}
          onClose={() => setShowCheckout(false)}
          onOrderSuccess={() => {
            setCart({});
            setShowCheckout(false);
          }}
        />
      )}
    </div>
  );
}