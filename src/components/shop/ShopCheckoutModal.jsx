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
  Home,
  Lock,
  X,
  QrCode,
  AlertTriangle,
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
    avatar_url: userData.profile_image_url || userData.avatar_url || null,
    wallet_balance: Number(userData.wallet_balance || 0),
  });

  const canDelivery = cartEntries.every((c) => c.item.allow_delivery !== false);
  const canPickup = cartEntries.every((c) => c.item.allow_pickup !== false);
  const canDineIn = cartEntries.every((c) => c.item.allow_dine_in !== false);

  const defaultFulfillment = canDelivery
    ? "DELIVERY"
    : canPickup
    ? "SELF_PICKUP"
    : "DINE_IN";

  const [fulfillmentType, setFulfillmentType] = useState(defaultFulfillment);
  const [addressMode, setAddressMode] = useState("CURRENT_GPS"); // HOME | CURRENT_GPS
  const [deliveryAddress, setDeliveryAddress] = useState(
    userData.address || shop?.address || ""
  );
  const [pinAddressText, setPinAddressText] = useState("");
  const [deliveryPin, setDeliveryPin] = useState({
    lat: Number(cachedCoords?.lat || shop?.lat || 16.4189),
    lng: Number(cachedCoords?.lng || shop?.lng || 101.1551),
  });
  const [buyerNote, setBuyerNote] = useState("");

  // Modal ยืนยัน PIN + สลิปเต็มรูปแบบหลังสั่งซื้อสำเร็จ
  const [showPinModal, setShowPinModal] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [createdOrder, setCreatedOrder] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const mapElRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);

  // ดึงข้อมูลผู้ซื้อจริง (ชื่อ-นามสกุล, รูปโปรไฟล์, ยอด Wallet) + ค่าบริการกลาง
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
          if (d.buyer) setBuyerInfo((prev) => ({ ...prev, ...d.buyer }));
        }
      })
      .catch(() => {})
      .finally(() => setLoadingCtx(false));
  }, [accountId]);

  // แปลงพิกัดหมุดเป็นที่อยู่ละเอียดภาษาไทย (ป้องกันปักหมุดผิด)
  const fetchPinAddress = async (lat, lng) => {
    try {
      const r = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&accept-language=th`
      );
      const d = await r.json();
      if (d?.display_name) {
        setPinAddressText(d.display_name);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (fulfillmentType === "DELIVERY" && deliveryPin.lat && deliveryPin.lng) {
      fetchPinAddress(deliveryPin.lat, deliveryPin.lng);
    }
  }, [deliveryPin.lat, deliveryPin.lng, fulfillmentType]);

  // สร้างหมุดรูปโปรไฟล์ผู้ซื้อบนแผนที่ดาวเทียม
  const buildBuyerAvatarIcon = () => {
    const fallbackAvatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(
      buyerInfo.full_name || "U"
    )}&background=e11d48&color=fff&size=64`;
    const imgSrc = buyerInfo.avatar_url || fallbackAvatar;
    return L.divIcon({
      className: "buyer-pin-icon",
      html: `
        <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-90%);">
          <div style="width:42px;height:42px;border-radius:9999px;border:3px solid #e11d48;overflow:hidden;background:#fff;box-shadow:0 4px 10px rgba(0,0,0,0.4);">
            <img src="${imgSrc}" style="width:100%;height:100%;object-fit:cover;" />
          </div>
          <div style="margin-top:2px;background:#e11d48;color:#fff;font-size:10px;font-weight:800;padding:1px 6px;border-radius:9999px;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.3);">
            จุดส่ง: ${buyerInfo.full_name}
          </div>
        </div>
      `,
      iconSize: [42, 58],
      iconAnchor: [0, 0],
    });
  };

  useEffect(() => {
    if (fulfillmentType !== "DELIVERY" || !mapElRef.current || createdOrder) {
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
        zoom: 17,
        zoomControl: true,
      });

      L.tileLayer("https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}", {
        maxZoom: 20,
        attribution: "Google Satellite",
      }).addTo(map);

      if (shop?.lat && shop?.lng) {
        L.circleMarker([Number(shop.lat), Number(shop.lng)], {
          radius: 8,
          color: "#ffffff",
          weight: 2,
          fillColor: "#10b981",
          fillOpacity: 1,
        })
          .bindTooltip(`ร้าน: ${shop.shop_name}`, { direction: "top" })
          .addTo(map);
      }

      const marker = L.marker([deliveryPin.lat, deliveryPin.lng], {
        draggable: true,
        icon: buildBuyerAvatarIcon(),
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
    } else if (markerRef.current) {
      markerRef.current.setIcon(buildBuyerAvatarIcon());
    }

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
      }
    };
  }, [fulfillmentType, buyerInfo.avatar_url, buyerInfo.full_name, createdOrder]);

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

  const handleSelectAddressMode = (mode) => {
    setAddressMode(mode);
    if (mode === "HOME") {
      setDeliveryAddress(userData.address || shop?.address || "");
    } else {
      handleUseCurrentGPS();
    }
  };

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

  // กดปุ่มสั่งซื้อ → เปิดหน้าต่างยืนยัน PIN 6 หลักก่อนตัดเงิน
  const handleOpenPinConfirm = () => {
    if (cartEntries.length === 0) return;
    if (fulfillmentType === "DELIVERY" && !deliveryAddress.trim() && !pinAddressText) {
      return alert("กรุณาระบุที่อยู่สำหรับจัดส่ง");
    }
    if (insufficientBalance) {
      return alert("ยอดเงินในกระเป๋าไม่เพียงพอ กรุณาเติมเงินก่อนสั่งซื้อ");
    }
    setPinInput("");
    setPinError("");
    setShowPinModal(true);
  };

  // ยืนยัน PIN แล้วส่งคำสั่งซื้อ + หักเงินพักกลาง (Escrow)
  const handleSubmitOrderWithPin = async (e) => {
    e.preventDefault();
    if (pinInput.length < 6) {
      return setPinError("กรุณากรอกรหัส PIN 6 หลักให้ครบ");
    }

    setSubmitting(true);
    setPinError("");
    try {
      const finalAddress =
        deliveryAddress.trim() || pinAddressText || "จัดส่งตามพิกัดหมุด GPS";

      const res = await fetch(`${API_BASE}/api/shops/orders/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shop_id: shop.shop_id,
          buyer_account_id: accountId,
          pin: pinInput,
          fulfillment_type: fulfillmentType,
          delivery_address: fulfillmentType === "DELIVERY" ? finalAddress : null,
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

      if (typeof data.wallet_balance === "number") {
        localStorage.setItem(
          "userData",
          JSON.stringify({ ...userData, wallet_balance: data.wallet_balance })
        );
      }

      setShowPinModal(false);
      setCreatedOrder({
        ...data.order,
        items_snapshot: cartEntries,
        pin_address: pinAddressText,
      });
    } catch (err) {
      setPinError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // ยกเลิกคำสั่งซื้อจากหน้าสลิป (คืนเงินอัตโนมัติ)
  const handleCancelOrder = async () => {
    if (!createdOrder) return;
    if (!window.confirm("ยืนยันยกเลิกคำสั่งซื้อนี้? ระบบจะคืนเงินเข้ากระเป๋าของคุณทันที")) {
      return;
    }
    setCancelling(true);
    try {
      const res = await fetch(
        `${API_BASE}/api/shops/orders/${createdOrder.order_id}/cancel`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            buyer_account_id: accountId,
            reason: "ผู้ซื้อยกเลิกจากหน้าสลิปคำสั่งซื้อ",
          }),
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message);
      if (typeof data.wallet_balance === "number") {
        localStorage.setItem(
          "userData",
          JSON.stringify({ ...userData, wallet_balance: data.wallet_balance })
        );
      }
      alert("ยกเลิกคำสั่งซื้อและคืนเงินเข้ากระเป๋าเรียบร้อยแล้ว");
      onOrderSuccess?.(null);
    } catch (err) {
      alert("ยกเลิกไม่สำเร็จ: " + err.message);
    } finally {
      setCancelling(false);
    }
  };

  if (cartEntries.length === 0 && !createdOrder) return null;


  // =========================================================================
  // สลิปหลักฐานคำสั่งซื้อเต็มรูปแบบ (แสดงทันทีหลังยืนยัน PIN และพักเงินสำเร็จ)
  // =========================================================================
  if (createdOrder) {
    const qrPayload = encodeURIComponent(
      JSON.stringify({
        order_no: createdOrder.order_no,
        token: createdOrder.delivery_qr_token,
      })
    );
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${qrPayload}`;

    return (
      <div className="fixed inset-0 z-[150] bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-3">
        <div className="bg-white rounded-3xl max-w-md w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200">
          {/* หัวสลิปสีเขียว */}
          <div className="bg-gradient-to-r from-emerald-600 to-teal-700 text-white p-5 text-center space-y-1">
            <CheckCircle2 size={40} className="mx-auto text-emerald-200" />
            <div className="font-black text-lg">สลิปยืนยันคำสั่งซื้อ (Escrow)</div>
            <div className="text-xs text-emerald-100">
              พักเงินกลางเรียบร้อย • รอร้านกดรับภายใน {feeSettings.sla_accept_minutes || 5} นาที
            </div>
            <div className="inline-block mt-1 px-3 py-1 rounded-full bg-white/20 font-black text-sm">
              คิวของคุณ: คิวที่ #{createdOrder.queue_number}
            </div>
          </div>

          <div className="p-4 space-y-3 text-xs">
            {/* เลขที่ออเดอร์ + เวลา */}
            <div className="bg-slate-50 rounded-2xl p-3 border border-slate-200 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">เลขที่ออเดอร์</span>
                <span className="font-black text-slate-900">{createdOrder.order_no}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">ร้านค้า</span>
                <span className="font-bold text-slate-900">{shop?.shop_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">ผู้สั่งซื้อ</span>
                <span className="font-bold text-slate-900">
                  {buyerInfo.full_name} ({buyerInfo.phone})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">เวลาที่สั่ง</span>
                <span className="font-bold text-slate-900">
                  {new Date(createdOrder.created_at || Date.now()).toLocaleString("th-TH")}
                </span>
              </div>
            </div>

            {/* ที่อยู่จัดส่งละเอียด */}
            {createdOrder.fulfillment_type === "DELIVERY" && (
              <div className="bg-rose-50/60 rounded-2xl p-3 border border-rose-200 space-y-1">
                <div className="font-extrabold text-rose-700 flex items-center gap-1">
                  <MapPin size={14} /> จุดจัดส่งที่ยืนยันไว้
                </div>
                <div className="text-slate-900 font-bold text-xs leading-relaxed">
                  {createdOrder.delivery_address}
                </div>
                {createdOrder.pin_address && (
                  <div className="text-[11px] text-slate-600 leading-snug">
                    พิกัดแผนที่: {createdOrder.pin_address}
                  </div>
                )}
              </div>
            )}

            {/* รายการสินค้าและยอดเงิน */}
            <div className="border-y border-dashed border-slate-300 py-3 space-y-1.5">
              {createdOrder.items_snapshot?.map(({ item, qty }) => (
                <div key={item.item_id} className="flex justify-between">
                  <span className="text-slate-700 font-bold">
                    {item.item_name} x{qty}
                  </span>
                  <span className="font-bold text-slate-900">
                    ฿{(Number(item.price) * qty).toLocaleString()}
                  </span>
                </div>
              ))}
              <div className="flex justify-between text-slate-500 pt-1">
                <span>ค่าจัดส่ง</span>
                <span>฿{Number(createdOrder.delivery_fee || 0).toLocaleString()}</span>
              </div>
              <div className="flex justify-between font-black text-base text-emerald-700 pt-1">
                <span>ยอดพักเงินกลางสุทธิ</span>
                <span>฿{Number(createdOrder.total_amount).toLocaleString()}</span>
              </div>
            </div>

            {/* QR Code ยืนยันรับสินค้า */}
            <div className="text-center bg-slate-50 rounded-2xl p-3 border border-slate-200 space-y-1.5">
              <div className="font-extrabold text-slate-800 flex items-center justify-center gap-1">
                <QrCode size={15} className="text-emerald-600" /> QR Code ยืนยันรับสินค้า (ใช้คู่กับ PIN)
              </div>
              <img
                src={qrUrl}
                alt="Order QR"
                className="w-36 h-36 mx-auto rounded-xl border border-slate-200 bg-white p-1.5"
              />
              <div className="text-[11px] text-slate-500">
                แสดง QR นี้ให้ผู้ส่งสแกนพร้อมยืนยัน PIN เพื่อปลดล็อกเงินให้ร้านค้า
              </div>
            </div>

            {/* ปุ่มยกเลิกออเดอร์ + ปุ่มปิดสลิป */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                disabled={cancelling}
                onClick={handleCancelOrder}
                className="py-2.5 rounded-xl border border-rose-300 bg-rose-50 text-rose-700 font-extrabold hover:bg-rose-100 flex items-center justify-center gap-1"
              >
                {cancelling ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <AlertTriangle size={14} />
                )}
                ยกเลิกออเดอร์
              </button>
              <button
                type="button"
                onClick={() => onOrderSuccess?.(createdOrder)}
                className="py-2.5 rounded-xl bg-emerald-600 text-white font-extrabold hover:bg-emerald-700"
              >
                เสร็จสิ้น
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // หน้า Preview สรุปคำสั่งซื้อ (ก่อนยืนยัน PIN)
  // =========================================================================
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
        <div className="bg-white p-3.5 space-y-3">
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

          {/* ข้อมูลผู้สั่งซื้อจริงพร้อมรูปโปรไฟล์ */}
          <div className="pt-2 border-t border-slate-100 space-y-2.5">
            <div className="flex items-center gap-2.5">
              <img
                src={
                  buyerInfo.avatar_url ||
                  `https://ui-avatars.com/api/?name=${encodeURIComponent(
                    buyerInfo.full_name || "U"
                  )}&background=e11d48&color=fff&size=64`
                }
                alt={buyerInfo.full_name}
                className="w-10 h-10 rounded-full object-cover border-2 border-rose-500 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="font-black text-slate-900 text-sm truncate">
                  {buyerInfo.full_name}
                </div>
                <div className="text-xs text-slate-600 font-bold">
                  โทร: {buyerInfo.phone}
                </div>
              </div>
            </div>

            {fulfillmentType === "DELIVERY" && (
              <>
                {/* ปุ่มเลือก: ส่งที่บ้าน หรือ พิกัดปัจจุบัน */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleSelectAddressMode("HOME")}
                    className={`py-2 px-2.5 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
                      addressMode === "HOME"
                        ? "border-rose-500 bg-rose-50 text-rose-700"
                        : "border-slate-200 text-slate-600"
                    }`}
                  >
                    <Home size={14} /> ส่งที่บ้าน (ตามระบบ)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectAddressMode("CURRENT_GPS")}
                    className={`py-2 px-2.5 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
                      addressMode === "CURRENT_GPS"
                        ? "border-rose-500 bg-rose-50 text-rose-700"
                        : "border-slate-200 text-slate-600"
                    }`}
                  >
                    <Navigation size={14} /> พิกัดปัจจุบัน (GPS)
                  </button>
                </div>

                {/* แผนที่ดาวเทียมพร้อมหมุดรูปโปรไฟล์ผู้ซื้อ */}
                <div className="space-y-1.5">
                  <div
                    ref={mapElRef}
                    className="w-full h-48 rounded-2xl overflow-hidden border-2 border-slate-200 z-0"
                  />
                  {/* กล่องแสดงที่อยู่ละเอียดจากหมุด (ตัวอักษรใหญ่ ชัด ป้องกันปักหมุดผิด) */}
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 space-y-1">
                    <div className="text-[11px] font-black text-amber-800 flex items-center gap-1">
                      <MapPin size={13} className="text-rose-600" />
                      ตำแหน่งหมุดจัดส่งปัจจุบัน (ระยะทาง {distanceKm} กม. • ~{estTravelMin} นาที)
                    </div>
                    <div className="text-xs font-bold text-slate-900 leading-snug">
                      {pinAddressText ||
                        `พิกัด ${deliveryPin.lat}, ${deliveryPin.lng}`}
                    </div>
                  </div>

                  <textarea
                    rows={2}
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="เพิ่มรายละเอียดบ้านเลขที่ สีรั้ว หรือจุดสังเกตให้ชัดเจน..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-900 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </>
            )}
          </div>

          <div className="h-1 w-full rounded-full bg-[repeating-linear-gradient(90deg,#10b981_0_16px,transparent_16px_22px,#f43f5e_22px_38px,transparent_38px_44px)] opacity-70" />
        </div>

        {/* แถบเวลาประมาณการ */}
        <div className="bg-amber-50 border-y border-amber-200 px-3.5 py-2 flex items-center gap-2 text-[11px] text-amber-900 font-bold">
          <Clock size={14} className="shrink-0 text-amber-600" />
          <span>
            คาดว่าจะได้รับภายใน ~{estTotalMin} นาที (ร้านรับออเดอร์ภายใน{" "}
            {feeSettings.sla_accept_minutes || 5} นาที)
          </span>
        </div>

        {/* 3. รายการสินค้า */}
        <div className="bg-white p-3.5 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <div className="flex items-center gap-1.5 font-black text-slate-900 text-xs">
              <Store size={15} className="text-emerald-600" />
              {shop?.shop_name}
            </div>
            <span className="text-[10px] text-slate-400">{totalQty} รายการ</span>
          </div>

          <div className="space-y-3">
            {cartEntries.map(({ item, qty }) => (
              <div key={item.item_id} className="flex gap-3">
                <img
                  src={item.image_url || "https://placehold.co/150x150?text=Product"}
                  alt={item.item_name}
                  className="w-16 h-16 rounded-xl object-cover border border-slate-100 shrink-0"
                />
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="font-bold text-slate-900 text-xs line-clamp-1">
                      {item.item_name}
                    </div>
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
                      <span className="w-5 text-center text-xs font-black">{qty}</span>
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
              placeholder="เพิ่มข้อความถึงร้านค้า..."
              className="w-full text-xs text-slate-700 focus:outline-none"
            />
          </div>
        </div>

        {/* 4. สรุปคำสั่งซื้อ */}
        <div className="bg-white p-3.5 space-y-2 text-xs">
          <div className="font-black text-slate-900 text-sm mb-1">สรุปคำสั่งซื้อ</div>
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

        {/* 5. กระเป๋าเงิน Wallet */}
        <div className="bg-white p-3.5 space-y-2 text-xs">
          <div className="font-black text-slate-900 text-sm">วิธีการชำระเงิน</div>
          <div className="p-3 rounded-xl border-2 border-emerald-500 bg-emerald-50/40 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
                <Wallet size={18} />
              </div>
              <div>
                <div className="font-extrabold text-slate-900">กระเป๋าเงิน Banrao Wallet</div>
                <div className="text-[11px] text-slate-700 font-bold">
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
        </div>
      </div>

      {/* 6. แถบปุ่มสั่งซื้อติดขอบล่าง */}
      <div className="bg-white border-t border-slate-200 px-4 py-3 space-y-2 shrink-0">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-slate-700">ทั้งหมด ({totalQty} รายการ)</span>
          <span className="font-black text-rose-600 text-lg">
            ฿{grandTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </span>
        </div>
        <button
          type="button"
          disabled={loadingCtx || insufficientBalance}
          onClick={handleOpenPinConfirm}
          className="w-full py-3 rounded-full bg-rose-500 hover:bg-rose-600 text-white font-black text-sm flex items-center justify-center gap-2 shadow-md transition disabled:opacity-50"
        >
          <Lock size={16} />
          {insufficientBalance ? "ยอดเงินในกระเป๋าไม่พอ" : "ยืนยัน PIN และสั่งซื้อ"}
        </button>
      </div>

      {/* Modal ยืนยันรหัส PIN 6 หลักก่อนตัดเงิน */}
      {showPinModal && (
        <div className="fixed inset-0 z-[160] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitOrderWithPin}
            className="bg-white rounded-3xl max-w-xs w-full p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="font-black text-slate-900 text-sm flex items-center gap-1.5">
                <Lock size={16} className="text-emerald-600" /> ยืนยันรหัส PIN 6 หลัก
              </div>
              <button
                type="button"
                onClick={() => setShowPinModal(false)}
                className="p-1 rounded-full hover:bg-slate-100 text-slate-400"
              >
                <X size={18} />
              </button>
            </div>

            <div className="text-center space-y-1">
              <div className="text-xs text-slate-500">ยอดพักเงินกลาง Escrow</div>
              <div className="font-black text-2xl text-rose-600">
                ฿{grandTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </div>
            </div>

            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ""))}
              placeholder="••••••"
              autoFocus
              className="w-full text-center tracking-[0.6em] font-black text-2xl py-3 rounded-2xl border-2 border-slate-300 focus:border-emerald-500 focus:outline-none"
            />

            {pinError && (
              <div className="text-center text-xs font-bold text-rose-600">
                {pinError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setShowPinModal(false)}
                className="py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={submitting || pinInput.length < 6}
                className="py-2.5 rounded-xl bg-emerald-600 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {submitting && <Loader2 size={14} className="animate-spin" />}
                ยืนยันชำระเงิน
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}