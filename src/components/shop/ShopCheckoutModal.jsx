import React, { useState, useMemo } from "react";
import {
  ChevronLeft,
  MapPin,
  Store,
  Plus,
  Minus,
  ShieldCheck,
  Wallet,
  Utensils,
  ShoppingBag,
  Bike,
  MessageSquare,
  Loader2,
  CheckCircle2,
} from "lucide-react";

const API_BASE = import.meta.env.VITE_API_URL || "https://api.banrao.life";

export default function ShopCheckoutModal({
  shop,
  cartEntries,
  onUpdateQty,
  onClose,
  onOrderSuccess,
}) {
  const userData = JSON.parse(localStorage.getItem("userData") || "{}");
  const accountId = userData.account_id || userData.id || "";
  const userFullName =
    `${userData.first_name || ""} ${userData.last_name || ""}`.trim() ||
    userData.username_phone ||
    "ลูกค้า Banrao";
  const userPhone = userData.username_phone || userData.phone || "";
  const walletBalance = Number(userData.wallet_balance || 0);

  // เช็กว่าสินค้าในตะกร้ารองรับวิธีรับแบบไหนบ้าง
  const canDelivery = cartEntries.every((c) => c.item.allow_delivery !== false);
  const canPickup = cartEntries.every((c) => c.item.allow_pickup !== false);
  const canDineIn = cartEntries.every((c) => c.item.allow_dine_in !== false);

  const defaultFulfillment = canDelivery
    ? "DELIVERY"
    : canPickup
    ? "SELF_PICKUP"
    : "DINE_IN";

  const [fulfillmentType, setFulfillmentType] = useState(defaultFulfillment);
  const [deliveryAddress, setDeliveryAddress] = useState(
    userData.address || shop?.address || ""
  );
  const [buyerNote, setBuyerNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // คำนวณยอดรวม + ค่าจัดส่ง (10 บาท/กม. ขั้นต่ำ 10 บาท เฉพาะกรณีจัดส่ง)
  const { totalQty, subtotal, deliveryFee, grandTotal } = useMemo(() => {
    const qty = cartEntries.reduce((s, c) => s + c.qty, 0);
    const sub = cartEntries.reduce(
      (s, c) => s + Number(c.item.price || 0) * c.qty,
      0
    );
    const distKm = Number(shop?.distance_km || 0);
    const fee =
      fulfillmentType === "DELIVERY"
        ? Math.max(10, Math.ceil(distKm) * 10)
        : 0;
    return {
      totalQty: qty,
      subtotal: sub,
      deliveryFee: fee,
      grandTotal: sub + fee,
    };
  }, [cartEntries, fulfillmentType, shop?.distance_km]);

  const handleConfirmOrder = async () => {
    if (cartEntries.length === 0) return;
    if (fulfillmentType === "DELIVERY" && !deliveryAddress.trim()) {
      return alert("กรุณาระบุที่อยู่สำหรับจัดส่ง");
    }

    setSubmitting(true);
    try {
      const lastCoords = JSON.parse(
        localStorage.getItem("lastUserCoords") || "null"
      );

      const res = await fetch(`${API_BASE}/api/shops/orders/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shop_id: shop.shop_id,
          buyer_account_id: accountId,
          fulfillment_type: fulfillmentType,
          delivery_address:
            fulfillmentType === "DELIVERY" ? deliveryAddress.trim() : null,
          delivery_lat: lastCoords?.lat || null,
          delivery_lng: lastCoords?.lng || null,
          buyer_note: buyerNote.trim(),
          delivery_fee: deliveryFee,
          items: cartEntries.map((c) => ({
            item_id: c.item.item_id,
            item_name: c.item.item_name,
            unit_price: Number(c.item.price),
            quantity: c.qty,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "ส่งคำสั่งซื้อไม่สำเร็จ");
      }

      alert(`สั่งซื้อสำเร็จ! เลขที่ออเดอร์ ${data.order?.order_no || ""}`);
      onOrderSuccess?.(data.order);
    } catch (err) {
      alert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (cartEntries.length === 0) return null;

  return (
    <div className="fixed inset-0 z-[140] bg-slate-100 flex flex-col max-w-md mx-auto shadow-2xl">
      {/* 1. Header แบบ TikTok Shop */}
      <div className="bg-white px-3 py-3 border-b border-slate-200 flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-full hover:bg-slate-100 text-slate-700"
        >
          <ChevronLeft size={22} />
        </button>
        <div className="flex-1 text-center pr-8">
          <div className="font-black text-slate-900 text-sm">สรุปคำสั่งซื้อ</div>
          <div className="text-[10px] text-emerald-600 font-bold">
            คุ้มครองเงินผ่านระบบกลาง Banrao Escrow
          </div>
        </div>
      </div>

      {/* เนื้อหาเลื่อนได้ */}
      <div className="flex-1 overflow-y-auto space-y-2.5 pb-28">
        {/* 2. เลือกรูปแบบการรับสินค้า */}
        <div className="bg-white p-3.5 space-y-2.5">
          <div className="text-xs font-extrabold text-slate-800">
            เลือกรูปแบบการรับสินค้า
          </div>
          <div className="grid grid-cols-3 gap-2">
            {canDelivery && (
              <button
                type="button"
                onClick={() => setFulfillmentType("DELIVERY")}
                className={`py-2 px-2 rounded-xl border text-[11px] font-bold flex flex-col items-center gap-1 transition ${
                  fulfillmentType === "DELIVERY"
                    ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                    : "border-slate-200 text-slate-500"
                }`}
              >
                <Bike size={16} /> จัดส่งถึงที่
              </button>
            )}
            {canPickup && (
              <button
                type="button"
                onClick={() => setFulfillmentType("SELF_PICKUP")}
                className={`py-2 px-2 rounded-xl border text-[11px] font-bold flex flex-col items-center gap-1 transition ${
                  fulfillmentType === "SELF_PICKUP"
                    ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                    : "border-slate-200 text-slate-500"
                }`}
              >
                <ShoppingBag size={16} /> มารับเอง
              </button>
            )}
            {canDineIn && (
              <button
                type="button"
                onClick={() => setFulfillmentType("DINE_IN")}
                className={`py-2 px-2 rounded-xl border text-[11px] font-bold flex flex-col items-center gap-1 transition ${
                  fulfillmentType === "DINE_IN"
                    ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                    : "border-slate-200 text-slate-500"
                }`}
              >
                <Utensils size={16} /> กินที่ร้าน
              </button>
            )}
          </div>

          {/* ที่อยู่จัดส่ง (แสดงเมื่อเลือกจัดส่ง) */}
          {fulfillmentType === "DELIVERY" && (
            <div className="pt-2 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <MapPin size={14} className="text-rose-500 shrink-0" />
                <span>
                  {userFullName} {userPhone ? `(${userPhone})` : ""}
                </span>
              </div>
              <textarea
                rows={2}
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="ระบุบ้านเลขที่ หมู่ ตำบล จุดสังเกตสำหรับคนส่ง..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-emerald-500"
              />
            </div>
          )}
          {/* เส้นประสีสลับแบบ TikTok Shop */}
          <div className="h-1 w-full rounded-full bg-[repeating-linear-gradient(90deg,#10b981_0_16px,transparent_16px_22px,#f43f5e_22px_38px,transparent_38px_44px)] opacity-70" />
        </div>

        {/* 3. รายการสินค้าในตะกร้า */}
        <div className="bg-white p-3.5 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <div className="flex items-center gap-1.5 font-black text-slate-900 text-xs">
              <Store size={15} className="text-emerald-600" />
              {shop?.shop_name}
            </div>
            <span className="text-[10px] text-slate-400">
              {totalQty} รายการ
            </span>
          </div>

          <div className="space-y-3">
            {cartEntries.map(({ item, qty }) => (
              <div key={item.item_id} className="flex gap-3">
                <img
                  src={
                    item.image_url || "https://placehold.co/150x150?text=Product"
                  }
                  alt={item.item_name}
                  className="w-16 h-16 rounded-xl object-cover border border-slate-100 shrink-0"
                />
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="font-bold text-slate-900 text-xs line-clamp-1">
                      {item.item_name}
                    </div>
                    {item.image_title && (
                      <div className="text-[10px] text-slate-400 truncate">
                        {item.image_title}
                      </div>
                    )}
                    <div className="inline-flex items-center gap-1 text-[10px] text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded mt-0.5 font-bold">
                      <ShieldCheck size={11} /> คืนเงินอัตโนมัติหากร้านไม่รับออเดอร์
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="font-black text-rose-600 text-sm">
                      ฿{(Number(item.price) * qty).toLocaleString()}
                    </span>

                    <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg p-0.5">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item, -1)}
                        className="w-6 h-6 rounded flex items-center justify-center text-slate-600 hover:bg-slate-200"
                      >
                        <Minus size={12} />
                      </button>
                      <span className="w-5 text-center text-xs font-black">
                        {qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item, 1)}
                        className="w-6 h-6 rounded flex items-center justify-center text-slate-600 hover:bg-slate-200"
                      >
                        <Plus size={12} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* เพิ่มข้อความถึงร้าน */}
          <div className="pt-2 border-t border-slate-100 flex items-center gap-2">
            <MessageSquare size={14} className="text-slate-400 shrink-0" />
            <input
              type="text"
              value={buyerNote}
              onChange={(e) => setBuyerNote(e.target.value)}
              placeholder="เพิ่มข้อความถึงร้านค้า (เช่น ไม่ใส่ผัก, แยกน้ำจิ้ม)..."
              className="w-full text-xs text-slate-700 focus:outline-none"
            />
          </div>
        </div>

        {/* 4. สรุปคำสั่งซื้อ (ตัวเลขชัดเจนแบบ TikTok) */}
        <div className="bg-white p-3.5 space-y-2 text-xs">
          <div className="font-black text-slate-900 text-sm mb-1">
            สรุปคำสั่งซื้อ
          </div>
          <div className="flex justify-between text-slate-600">
            <span>ยอดรวมค่าสินค้า ({totalQty} ชิ้น)</span>
            <span className="font-bold text-slate-900">
              ฿{subtotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>
              ค่าจัดส่ง{" "}
              {fulfillmentType === "DELIVERY"
                ? `(${shop?.distance_km || 0} กม.)`
                : "(รับเอง / กินที่ร้าน)"}
            </span>
            <span className="font-bold text-slate-900">
              ฿{deliveryFee.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </span>
          </div>
          <div className="border-t border-slate-100 pt-2 flex justify-between items-center">
            <span className="font-black text-slate-900 text-sm">ทั้งหมด</span>
            <span className="font-black text-slate-900 text-base">
              ฿{grandTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </span>
          </div>
        </div>

        {/* 5. วิธีการชำระเงิน (Banrao Wallet Escrow) */}
        <div className="bg-white p-3.5 space-y-2.5 text-xs">
          <div className="font-black text-slate-900 text-sm">วิธีการชำระเงิน</div>
          <div className="p-3 rounded-xl border-2 border-emerald-500 bg-emerald-50/40 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
                <Wallet size={18} />
              </div>
              <div>
                <div className="font-extrabold text-slate-900">
                  กระเป๋าเงิน Banrao Wallet
                </div>
                <div className="text-[11px] text-slate-500">
                  หักเงินพักไว้ระบบกลาง • ปลอดภัย 100%
                </div>
              </div>
            </div>
            <CheckCircle2 size={20} className="text-emerald-600 shrink-0" />
          </div>
          {walletBalance > 0 && walletBalance < grandTotal && (
            <div className="text-[11px] text-rose-600 font-bold">
              * ยอดเงินในกระเป๋าอาจไม่เพียงพอ (คงเหลือ ฿{walletBalance.toLocaleString()})
            </div>
          )}
        </div>
      </div>

      {/* 6. แถบปุ่มสั่งซื้อติดขอบล่างแบบ TikTok Shop */}
      <div className="bg-white border-t border-slate-200 px-4 py-3 space-y-2 shrink-0">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-slate-700">
            ทั้งหมด ({totalQty} รายการ)
          </span>
          <span className="font-black text-rose-600 text-lg">
            ฿{grandTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </span>
        </div>
        <button
          type="button"
          disabled={submitting}
          onClick={handleConfirmOrder}
          className="w-full py-3 rounded-full bg-rose-500 hover:bg-rose-600 text-white font-black text-sm flex items-center justify-center gap-2 shadow-md transition disabled:opacity-60"
        >
          {submitting && <Loader2 size={16} className="animate-spin" />}
          สั่งซื้อและชำระเงิน
        </button>
      </div>
    </div>
  );
}