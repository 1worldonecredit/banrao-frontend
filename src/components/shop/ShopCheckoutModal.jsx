import React, { useState, useEffect, useMemo, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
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
  Clock,
  Navigation,
} from "lucide-react";

const API_BASE = import.meta.env.VITE_API_URL || "https://api.banrao.life";

function calcDistanceKm(lat1, lng1, lat2, lng2) {
  if (!lat1 || !lng1 || !lat2 || !lng2) return 0;
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export default function ShopCheckoutModal({
  shop,
  cartEntries,
  onUpdateQty,
  onClose,
  onOrderSuccess,
}) {
  const userData = JSON.parse(localStorage.getItem("userData") || "{}");
  const accountId = userData.account_id || userData.id || "";
  const cachedCoords = JSON.parse(localStorage.getItem("lastUserCoords") || "null");

  const [loadingCtx, setLoadingCtx] = useState(true);
  const [feeSettings, setFeeSettings] = useState({
    buyer_service_fee: 0,
    delivery_base_fee: 10,
    delivery_per_km_fee: 10,
    sla_accept_minutes: 5,
    sla_prep_minutes: 15,
    sla_pack_minutes: 5,
  });
  const [buyerInfo, setBuyerInfo] = useState({
    full_name:
      `${userData.first_name || ""} ${userData.last_name || ""}`.trim() ||
      userData.username_phone ||
      "ลูกค้า Banrao",
    phone: userData.username_phone || userData.phone || "",
    wallet_balance: Number(userData.wallet_balance || 0),
  });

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
  const [deliveryPin, setDeliveryPin] = useState({
    lat: Number(cachedCoords?.lat || shop?.lat || 16.4189),
    lng: Number(cachedCoords?.lng || shop?.lng || 101.1551),
  });
  const [buyerNote, setBuyerNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Refs สำหรับแผนที่ปักหมุดจุดจัดส่ง
  const mapElRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);

  // ดึงข้อมูลผู้ซื้อจริง + ยอด Wallet สด + ค่าบริการกลาง
  useEffect(() => {
    if (!accountId) return setLoadingCtx(false);
    setLoadingCtx(true);
    fetch(
      `${API_BASE}/api/shops/checkout-context?account_id=${encodeURIComponent(accountId)}`
    )
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          if (d.fee_settings) setFeeSettings(d.fee_settings);
          if (d.buyer) setBuyerInfo(d.buyer);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingCtx(false));
  }, [accountId]);

  // สร้างแผนที่ดาวเทียมปักหมุดจุดจัดส่ง (เฉพาะเมื่อเลือกจัดส่ง)
  useEffect(() => {
    if (fulfillmentType !== "DELIVERY" || !mapElRef.current) {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
      }
      return;
    }

    if (!mapRef.current) {
      const map = L.map(mapElRef.current, {
        center: [deliveryPin.lat, deliveryPin.lng],
        zoom: 16,
        zoomControl: true,
      });

      L.tileLayer("https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}", {
        maxZoom: 20,
        attribution: "Google Satellite",
      }).addTo(map);

      // หมุดตำแหน่งร้านค้า (สีเขียว)
      if (shop?.lat && shop?.lng) {
        L.circleMarker([Number(shop.lat), Number(shop.lng)], {
          radius: 7,
          color: "#ffffff",
          weight: 2,
          fillColor: "#10b981",
          fillOpacity: 1,
        })
          .bindTooltip(`ร้าน: ${shop.shop_name}`, { direction: "top" })
          .addTo(map);
      }

      // หมุดจุดจัดส่งของผู้ซื้อ (ลากได้)
      const marker = L.marker([deliveryPin.lat, deliveryPin.lng], {
        draggable: true,
      }).addTo(map);

      marker.on("dragend", () => {
        const pos = marker.getLatLng();
        setDeliveryPin({
          lat: Number(pos.lat.toFixed(6)),
          lng: Number(pos.lng.toFixed(6)),
        });
      });

      map.on("click", (e) => {
        marker.setLatLng([e.latlng.lat, e.latlng.lng]);
        setDeliveryPin({
          lat: Number(e.latlng.lat.toFixed(6)),
          lng: Number(e.latlng.lng.toFixed(6)),
        });
      });

      mapRef.current = map;
      markerRef.current = marker;

      setTimeout(() => map.invalidateSize(), 200);
    }

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
      }
    };
  }, [fulfillmentType]);

  // คำนวณระยะทางจริง, ค่าส่ง, ค่าบริการระบบ และเวลาคาดว่าจะได้รับ
  const {
    totalQty,
    subtotal,
    distanceKm,
    deliveryFee,
    buyerServiceFee,
    grandTotal,
    estTravelMin,
    estTotalMin,
  } = useMemo(() => {
    const qty = cartEntries.reduce((s, c) => s + c.qty, 0);
    const sub = cartEntries.reduce(
      (s, c) => s + Number(c.item.price || 0) * c.qty,
      0
    );
    const dist =
      fulfillmentType === "DELIVERY" && shop?.lat && shop?.lng
        ? calcDistanceKm(
            Number(shop.lat),
            Number(shop.lng),
            deliveryPin.lat,
            deliveryPin.lng
          )
        : 0;
    const baseFee = Number(feeSettings.delivery_base_fee || 10);
    const perKmFee = Number(feeSettings.delivery_per_km_fee || 10);
    const dFee =
      fulfillmentType === "DELIVERY"
        ? Math.max(baseFee, Math.ceil(dist) * perKmFee)
        : 0;
    const srvFee = Number(feeSettings.buyer_service_fee || 0);
    const travelMin =
      fulfillmentType === "DELIVERY"
        ? Math.max(5, Math.ceil((dist / 30) * 60) + 5)
        : 0;
    const prepPackMin =
      Number(feeSettings.sla_prep_minutes || 15) +
      Number(feeSettings.sla_pack_minutes || 5);

    return {
      totalQty: qty,
      subtotal: sub,
      distanceKm: Number(dist.toFixed(2)),
      deliveryFee: dFee,
      buyerServiceFee: srvFee,
      grandTotal: sub + dFee + srvFee,
      estTravelMin: travelMin,
      estTotalMin: prepPackMin + travelMin,
    };
  }, [cartEntries, fulfillmentType, shop?.lat, shop?.lng, deliveryPin, feeSettings]);

  const insufficientBalance = !loadingCtx && buyerInfo.wallet_balance < grandTotal;

  const handleUseCurrentGPS = () => {
    if (!navigator.geolocation) return alert("อุปกรณ์นี้ไม่รองรับ GPS");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setDeliveryPin({ lat, lng });
        markerRef.current?.setLatLng([lat, lng]);
        mapRef.current?.setView([lat, lng], 17);
      },
      () => alert("ไม่สามารถดึงพิกัด GPS ปัจจุบันได้"),
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleConfirmOrder = async () => {
    if (cartEntries.length === 0) return;
    if (fulfillmentType === "DELIVERY" && !deliveryAddress.trim()) {
      return alert("กรุณาระบุที่อยู่สำหรับจัดส่ง");
    }
    if (insufficientBalance) {
      return alert("ยอดเงินในกระเป๋าไม่เพียงพอ กรุณาเติมเงินก่อนสั่งซื้อ");
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/api/shops/orders/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shop_id: shop.shop_id,
          buyer_account_id: accountId,
          fulfillment_type: fulfillmentType,
          delivery_address:
            fulfillmentType === "DELIVERY" ? deliveryAddress.trim() : null,
          delivery_lat: fulfillmentType === "DELIVERY" ? deliveryPin.lat : null,
          delivery_lng: fulfillmentType === "DELIVERY" ? deliveryPin.lng : null,
          buyer_note: buyerNote.trim(),
          items: cartEntries.map((c) => ({
            item_id: c.item.item_id,
            item_name: c.item.item_name,
            quantity: c.qty,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "ส่งคำสั่งซื้อไม่สำเร็จ");
      }

      // อัปเดตยอดเงินใน localStorage ให้แถบด้านบนอัปเดตตาม
      if (typeof data.wallet_balance === "number") {
        localStorage.setItem(
          "userData",
          JSON.stringify({ ...userData, wallet_balance: data.wallet_balance })
        );
      }

      alert(
        `สั่งซื้อสำเร็จ!\nเลขที่ออเดอร์: ${data.order?.order_no}\nคิวของคุณ: คิวที่ #${data.order?.queue_number}\nพักเงินกลางแล้ว ฿${Number(
          data.order?.total_amount
        ).toLocaleString()} (รอร้านกดรับภายใน ${feeSettings.sla_accept_minutes || 5} นาที)`
      );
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
      {/* 1. Header */}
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
            พักเงินผ่านระบบกลาง Banrao Escrow • ปลอดภัย 100%
          </div>
        </div>
      </div>

      {/* เนื้อหาเลื่อนได้ */}
      <div className="flex-1 overflow-y-auto space-y-2.5 pb-28">
        {/* 2. เลือกรูปแบบการรับสินค้า + ข้อมูลผู้ซื้อ + แผนที่ปักหมุด */}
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

          {/* ข้อมูลผู้สั่งซื้อจริง */}
          <div className="pt-2 border-t border-slate-100 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-1.5 font-extrabold text-slate-800">
                <MapPin size={14} className="text-rose-500 shrink-0" />
                <span>{buyerInfo.full_name}</span>
              </div>
              <span className="text-[11px] text-slate-500 font-bold">
                {buyerInfo.phone}
              </span>
            </div>

            {fulfillmentType === "DELIVERY" && (
              <>
                <textarea
                  rows={2}
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="ระบุบ้านเลขที่ หมู่ ตำบล จุดสังเกตสำหรับผู้ส่ง..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-emerald-500"
                />

                {/* แผนที่ดาวเทียมปักหมุดจุดจัดส่ง */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-slate-600">
                      แตะหรือลากหมุดเพื่อระบุจุดจัดส่งจริง
                    </span>
                    <button
                      type="button"
                      onClick={handleUseCurrentGPS}
                      className="inline-flex items-center gap-1 text-emerald-700 font-bold hover:underline"
                    >
                      <Navigation size={11} /> ใช้พิกัดปัจจุบัน
                    </button>
                  </div>
                  <div
                    ref={mapElRef}
                    className="w-full h-40 rounded-xl overflow-hidden border border-slate-200 z-0"
                  />
                  <div className="flex items-center justify-between text-[10px] text-slate-500">
                    <span>
                      พิกัด: {deliveryPin.lat}, {deliveryPin.lng}
                    </span>
                    <span className="font-bold text-emerald-700">
                      ระยะทาง {distanceKm} กม. • เดินทาง ~{estTravelMin} นาที
                    </span>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* เส้นประสีสลับแบบ TikTok Shop */}
          <div className="h-1 w-full rounded-full bg-[repeating-linear-gradient(90deg,#10b981_0_16px,transparent_16px_22px,#f43f5e_22px_38px,transparent_38px_44px)] opacity-70" />
        </div>

        {/* แถบแจ้งเวลาประมาณการ (SLA) */}
        <div className="bg-amber-50 border-y border-amber-200 px-3.5 py-2 flex items-center gap-2 text-[11px] text-amber-800 font-bold">
          <Clock size={14} className="shrink-0 text-amber-600" />
          <span>
            คาดว่าจะได้รับภายใน ~{estTotalMin} นาที (ร้านรับออเดอร์ภายใน{" "}
            {feeSettings.sla_accept_minutes || 5} นาที หากไม่รับคืนเงินอัตโนมัติ)
          </span>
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
                    <div className="inline-flex items-center gap-1 text-[10px] text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded mt-0.5 font-bold">
                      <ShieldCheck size={11} /> ยืนยันรับ-ส่งด้วย QR + PIN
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

        {/* 4. สรุปคำสั่งซื้อ (แสดงทุกรายการราคาอย่างโปร่งใส) */}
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
                ? `(${distanceKm} กม.)`
                : "(รับเอง / กินที่ร้าน)"}
            </span>
            <span className="font-bold text-slate-900">
              ฿{deliveryFee.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </span>
          </div>
          {buyerServiceFee > 0 && (
            <div className="flex justify-between text-slate-600">
              <span>ค่าบริการระบบ Banrao</span>
              <span className="font-bold text-slate-900">
                ฿{buyerServiceFee.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </span>
            </div>
          )}
          <div className="border-t border-slate-100 pt-2 flex justify-between items-center">
            <span className="font-black text-slate-900 text-sm">ยอดชำระทั้งหมด</span>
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
                <div className="text-[11px] text-slate-600 font-bold">
                  {loadingCtx
                    ? "กำลังตรวจสอบยอดเงิน..."
                    : `คงเหลือ ฿${buyerInfo.wallet_balance.toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                      })}`}
                </div>
              </div>
            </div>
            <CheckCircle2 size={20} className="text-emerald-600 shrink-0" />
          </div>
          {insufficientBalance && (
            <div className="text-[11px] text-rose-600 font-bold">
              * ยอดเงินในกระเป๋าไม่เพียงพอสำหรับการสั่งซื้อครั้งนี้
            </div>
          )}
        </div>
      </div>

      {/* 6. แถบปุ่มสั่งซื้อติดขอบล่าง */}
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
          disabled={submitting || loadingCtx || insufficientBalance}
          onClick={handleConfirmOrder}
          className="w-full py-3 rounded-full bg-rose-500 hover:bg-rose-600 text-white font-black text-sm flex items-center justify-center gap-2 shadow-md transition disabled:opacity-50"
        >
          {submitting && <Loader2 size={16} className="animate-spin" />}
          {insufficientBalance ? "ยอดเงินในกระเป๋าไม่พอ" : "สั่งซื้อและพักเงินกลาง"}
        </button>
      </div>
    </div>
  );
}