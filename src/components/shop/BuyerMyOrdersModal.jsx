import React, { useState, useEffect, useCallback, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  X,
  Clock,
  CheckCircle2,
  XCircle,
  Store,
  Bike,
  ShoppingBag,
  Phone,
  QrCode,
  RefreshCw,
  Loader2,
  PackageCheck,
  ChefHat,
  Image as ImageIcon,
  Navigation,
  Ban,
  RotateCcw,
} from "lucide-react";
import BuyerLiveTrackingPanel from "../BuyerLiveTrackingPanel";

const API_BASE = import.meta.env.VITE_API_URL || "https://api.banrao.life";

const STATUS_INFO = {
  PENDING: {
    title: "รอร้านค้ารับออเดอร์",
    desc: "ระบบพักเงินกลางไว้แล้ว รอร้านค้ากดยืนยันรับออเดอร์",
    badge: "bg-amber-100 text-amber-800 border-amber-300",
    step: 1,
  },
  PREPARING: {
    title: "ร้านรับออเดอร์แล้ว • กำลังผลิต / แพ็คสินค้า",
    desc: "ร้านค้ากำลังเตรียมรายการสินค้าตามคิวของคุณ",
    badge: "bg-sky-100 text-sky-800 border-sky-300",
    step: 2,
  },
  READY_FOR_PICKUP: {
    title: "ผลิตและแพ็คเสร็จแล้ว • รอไรเดอร์มารับสินค้า",
    desc: "สินค้าแพ็คเรียบร้อย ส่งขึ้นกระดานให้คนส่งเข้ามารับแล้ว",
    badge: "bg-emerald-100 text-emerald-800 border-emerald-300",
    step: 3,
  },
  DELIVERING: {
    title: "ไรเดอร์รับสินค้าแล้ว • กำลังเคลื่อนที่มาส่งคุณ",
    desc: "ติดตามตำแหน่งรถและผู้ส่งได้บนแผนที่เรียลไทม์ด้านล่าง",
    badge: "bg-indigo-100 text-indigo-800 border-indigo-300",
    step: 4,
  },
  COMPLETED: {
    title: "จัดส่งสำเร็จเรียบร้อย",
    desc: "ยืนยันรับสินค้าแล้ว ระบบโอนเงินให้ร้านค้าและไรเดอร์เรียบร้อย",
    badge: "bg-teal-100 text-teal-800 border-teal-300",
    step: 5,
  },
  REJECTED: {
    title: "ร้านค้าไม่รับออเดอร์",
    desc: "คืนเงินเต็มจำนวนกลับเข้า Banrao Wallet อัตโนมัติแล้ว",
    badge: "bg-rose-50 text-rose-700 border-rose-200",
    step: 0,
  },
  CANCELLED: {
    title: "ยกเลิกคำสั่งซื้อแล้ว",
    desc: "คืนเงินเต็มจำนวนกลับเข้า Banrao Wallet เรียบร้อยแล้ว",
    badge: "bg-slate-100 text-slate-600 border-slate-200",
    step: 0,
  },
};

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

function LiveCountdown({ deadlineAt, prefix }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  if (!deadlineAt) return null;
  const diffSec = Math.floor((new Date(deadlineAt).getTime() - now) / 1000);
  const isOver = diffSec < 0;
  const abs = Math.abs(diffSec);
  const m = Math.floor(abs / 60);
  const s = String(abs % 60).padStart(2, "0");

  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black ${
        isOver ? "bg-rose-600 text-white animate-pulse" : "bg-amber-500 text-white"
      }`}
    >
      <Clock size={12} />
      {prefix}: {isOver ? `เกินเวลา +${m}:${s}` : `${m}:${s} นาที`}
    </span>
  );
}

// แผนที่ติดตามรถไรเดอร์เรียลไทม์ (ซิงก์รูปโปรไฟล์ล่าสุดคนขับ/ลูกค้า + ทะเบียนรถ + พิกัดสด)
function LiveRiderTrackingMap({ order, buyerAvatarUrl }) {
  const mapElRef = useRef(null);
  const mapRef = useRef(null);
  const riderMarkerRef = useRef(null);
  const destMarkerRef = useRef(null);
  const lineRef = useRef(null);
  const hasFittedRef = useRef(false);

  const [liveTrack, setLiveTrack] = useState(null);

  useEffect(() => {
    if (!order?.order_id) return;
    let cancelled = false;
    const pullLive = async () => {
      try {
        const res = await fetch(
          `${API_BASE}/api/delivery/track/${encodeURIComponent(order.order_id)}`
        );
        const d = await res.json();
        if (!cancelled && d.success) {
          setLiveTrack(d);
        }
      } catch {
        // ignore polling error
      }
    };
    pullLive();
    const iv = setInterval(pullLive, 4000);
    return () => {
      cancelled = true;
      clearInterval(iv);
    };
  }, [order?.order_id]);

  const tOrder = liveTrack?.order || {};
  const tJob = liveTrack?.job || {};
  const tGps = liveTrack?.latest_gps || {};

  const driverName = tJob.shipper_name || order.rider_name || "ไรเดอร์ Banrao";
  const driverPlate =
    (tJob.vehicle_plate && tJob.vehicle_plate !== "-" ? tJob.vehicle_plate : "") ||
    (tJob.license_plate && tJob.license_plate !== "-" ? tJob.license_plate : "") ||
    (order.rider_plate_no && order.rider_plate_no !== "-" ? order.rider_plate_no : "") ||
    "-";
  const driverVehicleType =
    [tJob.vehicle_brand, tJob.vehicle_model, tJob.vehicle_color].filter(Boolean).join(" ") ||
    order.rider_vehicle_type ||
    "รถจัดส่ง";
  const driverPhone = tJob.shipper_phone || order.rider_phone || "";

  const fallbackDriverImg = `https://ui-avatars.com/api/?name=${encodeURIComponent(
    driverName
  )}&background=4f46e5&color=fff&size=80`;
  const driverAvatar =
    tJob.shipper_avatar_url ||
    tJob.shipper_photo_url ||
    tJob.shipper_pickup_selfie ||
    order.rider_avatar_url ||
    tJob.vehicle_photo_url ||
    order.rider_vehicle_photo_url ||
    fallbackDriverImg;
  const vehiclePhoto = tJob.vehicle_photo_url || order.rider_vehicle_photo_url || "";

  const resolvedBuyerName = tOrder.buyer_name || order.buyer_name || "คุณ";
  const fallbackBuyerImg = `https://ui-avatars.com/api/?name=${encodeURIComponent(
    resolvedBuyerName
  )}&background=e11d48&color=fff&size=64`;
  const resolvedBuyerAvatar = tOrder.buyer_avatar || buyerAvatarUrl || fallbackBuyerImg;

  const shopLat = Number(tOrder.shop_lat || order.shop_lat || 16.4189);
  const shopLng = Number(tOrder.shop_lng || order.shop_lng || 101.1551);
  const destLat = Number(tOrder.delivery_lat || order.delivery_lat || shopLat);
  const destLng = Number(tOrder.delivery_lng || order.delivery_lng || shopLng);
  const riderLat = Number(tGps.lat || order.rider_lat || shopLat);
  const riderLng = Number(tGps.lng || order.rider_lng || shopLng);

  const remainKm = calcDistanceKm(riderLat, riderLng, destLat, destLng);
  const etaMin = Math.max(1, Math.ceil((remainKm / 30) * 60));

  const buildRiderIcon = useCallback(() => {
    const plateBadge = driverPlate !== "-" ? driverPlate : driverName;
    return L.divIcon({
      className: "live-rider-pin",
      html: `
        <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-85%);">
          <div style="background:#312e81;color:#fff;font-size:10px;font-weight:900;padding:2px 8px;border-radius:9999px;white-space:nowrap;box-shadow:0 3px 8px rgba(0,0,0,0.4);margin-bottom:3px;border:1.5px solid #a5b4fc;">
            🛵 ${plateBadge} • ${order.shop_name}
          </div>
          <div style="display:flex;align-items:center;gap:2px;background:#fff;padding:3px;border-radius:9999px;border:3px solid #4f46e5;box-shadow:0 6px 14px rgba(0,0,0,0.45);">
            <img src="${driverAvatar}" onerror="this.onerror=null;this.src='${fallbackDriverImg}';" style="width:36px;height:36px;border-radius:9999px;object-fit:cover;" />
            ${
              vehiclePhoto
                ? `<img src="${vehiclePhoto}" style="width:36px;height:36px;border-radius:9999px;object-fit:cover;" />`
                : `<div style="width:32px;height:32px;border-radius:9999px;background:#eef2ff;display:flex;align-items:center;justify-content:center;font-size:16px;">🏍️</div>`
            }
          </div>
        </div>
      `,
      iconSize: [84, 68],
      iconAnchor: [0, 0],
    });
  }, [driverPlate, driverName, order.shop_name, driverAvatar, vehiclePhoto, fallbackDriverImg]);

  const buildDestIcon = useCallback(() => {
    return L.divIcon({
      className: "dest-buyer-pin",
      html: `
        <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-85%);">
          <div style="width:36px;height:36px;border-radius:9999px;border:3px solid #e11d48;overflow:hidden;background:#fff;box-shadow:0 3px 8px rgba(0,0,0,0.4);">
            <img src="${resolvedBuyerAvatar}" onerror="this.onerror=null;this.src='${fallbackBuyerImg}';" style="width:100%;height:100%;object-fit:cover;" />
          </div>
          <div style="margin-top:2px;background:#e11d48;color:#fff;font-size:9px;font-weight:800;padding:1px 6px;border-radius:9999px;white-space:nowrap;">
            จุดรับสินค้าของคุณ
          </div>
        </div>
      `,
      iconSize: [36, 50],
      iconAnchor: [0, 0],
    });
  }, [resolvedBuyerAvatar, fallbackBuyerImg]);

  useEffect(() => {
    if (!mapElRef.current) return;

    if (!mapRef.current) {
      const map = L.map(mapElRef.current, {
        center: [riderLat, riderLng],
        zoom: 16,
        zoomControl: true,
      });

      L.tileLayer("https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}", {
        maxZoom: 20,
        attribution: "Google Satellite",
      }).addTo(map);

      L.circleMarker([shopLat, shopLng], {
        radius: 8,
        color: "#ffffff",
        weight: 2,
        fillColor: "#10b981",
        fillOpacity: 1,
      })
        .bindTooltip(`ร้าน: ${order.shop_name}`, { direction: "top" })
        .addTo(map);

      const dMarker = L.marker([destLat, destLng], { icon: buildDestIcon() }).addTo(map);

      const rMarker = L.marker([riderLat, riderLng], {
        icon: buildRiderIcon(),
        zIndexOffset: 1000,
      }).addTo(map);

      const poly = L.polyline(
        [
          [riderLat, riderLng],
          [destLat, destLng],
        ],
        { color: "#38bdf8", weight: 4, dashArray: "8, 8" }
      ).addTo(map);

      const bounds = L.latLngBounds([
        [shopLat, shopLng],
        [riderLat, riderLng],
        [destLat, destLng],
      ]);
      map.fitBounds(bounds, { padding: [45, 45], maxZoom: 17 });
      hasFittedRef.current = true;

      mapRef.current = map;
      riderMarkerRef.current = rMarker;
      destMarkerRef.current = dMarker;
      lineRef.current = poly;
      setTimeout(() => map.invalidateSize(), 200);
    } else {
      riderMarkerRef.current?.setLatLng([riderLat, riderLng]);
      riderMarkerRef.current?.setIcon(buildRiderIcon());
      destMarkerRef.current?.setLatLng([destLat, destLng]);
      destMarkerRef.current?.setIcon(buildDestIcon());
      lineRef.current?.setLatLngs([
        [riderLat, riderLng],
        [destLat, destLng],
      ]);
    }
  }, [
    riderLat,
    riderLng,
    destLat,
    destLng,
    shopLat,
    shopLng,
    order.shop_name,
    buildRiderIcon,
    buildDestIcon,
  ]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        riderMarkerRef.current = null;
        destMarkerRef.current = null;
        lineRef.current = null;
      }
    };
  }, []);

  return (
    <div className="space-y-2 rounded-2xl border-2 border-indigo-300 bg-indigo-50/40 p-2.5">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-black text-indigo-900 flex items-center gap-1">
          <Navigation size={13} className="text-indigo-600 animate-pulse" />
          แผนที่ติดตามรถจัดส่งเรียลไทม์
        </span>
        <span className="px-2 py-0.5 rounded-full bg-indigo-600 text-white font-black text-[10px]">
          อีก {remainKm.toFixed(2)} กม. • ถึงใน ~{etaMin} นาที
        </span>
      </div>

      <div
        ref={mapElRef}
        className="w-full h-56 rounded-xl overflow-hidden border border-indigo-200 z-0"
      />

      <div className="bg-white rounded-xl p-2.5 border border-indigo-200 flex items-center gap-2.5">
        <img
          src={driverAvatar}
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = fallbackDriverImg;
          }}
          alt="Driver"
          className="w-12 h-12 rounded-full object-cover border-2 border-indigo-500 shrink-0"
        />
        {vehiclePhoto && (
          <img
            src={vehiclePhoto}
            alt="Vehicle"
            className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
          />
        )}
        <div className="flex-1 min-w-0">
          <div className="font-black text-slate-900 text-xs truncate">
            ผู้ส่ง: {driverName}
          </div>
          <div className="text-[11px] font-extrabold text-indigo-700">
            ทะเบียน: {driverPlate} ({driverVehicleType})
          </div>
          <div className="text-[10px] text-slate-500 truncate">
            นำส่งออเดอร์จากร้าน: <b>{order.shop_name}</b> ({order.order_no})
          </div>
        </div>
        {driverPhone && (
          <a
            href={`tel:${driverPhone}`}
            className="w-9 h-9 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0 hover:bg-emerald-700 shadow"
          >
            <Phone size={16} />
          </a>
        )}
      </div>
    </div>
  );
}

export default function BuyerMyOrdersModal({ onClose, onActiveCountChange }) {
  const userData = JSON.parse(localStorage.getItem("userData") || "{}");
  const accountId = userData.account_id || userData.id || "";
  const buyerAvatarUrl =
    userData.profile_image_url ||
    userData.profile_image ||
    userData.avatar_url ||
    userData.photo_url ||
    null;

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("ACTIVE");
  const [qrOrder, setQrOrder] = useState(null);
  const [cancellingId, setCancellingId] = useState("");
  const [confirmingQr, setConfirmingQr] = useState(false);

  const fetchMyOrders = useCallback(
    async (silent = false) => {
      if (!accountId) return setLoading(false);
      if (!silent) setLoading(true);
      try {
        const res = await fetch(
          `${API_BASE}/api/shops/my-orders?account_id=${encodeURIComponent(accountId)}`
        );
        const data = await res.json();
        if (data.success) {
          setOrders(data.orders || []);
          onActiveCountChange?.(data.active_count || 0);
        }
      } catch (err) {
        console.error("Fetch my orders error:", err);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [accountId, onActiveCountChange]
  );

  useEffect(() => {
    fetchMyOrders(false);
    const timer = setInterval(() => fetchMyOrders(true), 5000);
    return () => clearInterval(timer);
  }, [fetchMyOrders]);

  const activeOrders = orders.filter(
    (o) => !["COMPLETED", "REJECTED", "CANCELLED"].includes(o.status)
  );
  const completedOrders = orders.filter((o) => o.status === "COMPLETED");
  const cancelledOrders = orders.filter((o) =>
    ["REJECTED", "CANCELLED"].includes(o.status)
  );

  const displayedOrders =
    activeTab === "ACTIVE"
      ? activeOrders
      : activeTab === "COMPLETED"
      ? completedOrders
      : cancelledOrders;

  const handleCancelPending = async (order) => {
    if (
      !window.confirm(
        `ยืนยันยกเลิกออเดอร์ ${order.order_no}? ระบบจะคืนเงิน ฿${Number(
          order.total_amount
        ).toLocaleString()} เข้ากระเป๋าของคุณทันที`
      )
    ) {
      return;
    }
    setCancellingId(order.order_id);
    try {
      const res = await fetch(`${API_BASE}/api/shops/orders/${order.order_id}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          buyer_account_id: accountId,
          reason: "ผู้ซื้อยกเลิกจากหน้าติดตามคำสั่งซื้อ",
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      if (typeof data.wallet_balance === "number") {
        localStorage.setItem(
          "userData",
          JSON.stringify({ ...userData, wallet_balance: data.wallet_balance })
        );
      }
      alert("ยกเลิกและคืนเงินเข้ากระเป๋าเรียบร้อยแล้ว");
      await fetchMyOrders(true);
      setActiveTab("CANCELLED");
    } catch (err) {
      alert("ยกเลิกไม่สำเร็จ: " + err.message);
    } finally {
      setCancellingId("");
    }
  };

  const handleConfirmFromQrModal = async (order) => {
    if (!order?.order_id) return;
    setConfirmingQr(true);
    try {
      const res = await fetch(`${API_BASE}/api/delivery/buyer/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order_id: order.order_id,
          rating: 5,
          review_note: "",
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      alert(data.message || "ยืนยันรับสินค้าและจบออเดอร์เรียบร้อยแล้ว!");
      setQrOrder(null);
      await fetchMyOrders(true);
    } catch (err) {
      alert(err.message || "ไม่สามารถยืนยันรับสินค้าได้");
    } finally {
      setConfirmingQr(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[145] bg-slate-100 flex flex-col max-w-md mx-auto shadow-2xl">
      {/* Header */}
      <div className="bg-gradient-to-r from-emerald-600 to-teal-700 text-white px-4 py-3.5 flex items-center justify-between shrink-0">
        <div>
          <div className="font-black text-base flex items-center gap-2">
            ออเดอร์ของฉัน
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-200 animate-ping" />
              อัปเดตสดทุก 5 วิ
            </span>
          </div>
          <div className="text-[11px] text-emerald-100">
            เช็กคิว สถานะการผลิต/แพ็ค และติดตามรถจัดส่งเรียลไทม์
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => fetchMyOrders(false)}
            className="p-2 rounded-full bg-white/15 hover:bg-white/25"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-white/15 hover:bg-white/25"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* แถบแยกหมวดหมู่: กำลังดำเนินการ / สำเร็จแล้ว / รายการยกเลิก */}
      <div className="bg-white border-b border-slate-200 px-3 py-2 grid grid-cols-3 gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => setActiveTab("ACTIVE")}
          className={`py-2 px-2 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1 transition ${
            activeTab === "ACTIVE"
              ? "bg-emerald-600 text-white shadow-xs"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          กำลังดำเนินการ
          {activeOrders.length > 0 && (
            <span
              className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                activeTab === "ACTIVE"
                  ? "bg-white text-emerald-700"
                  : "bg-emerald-600 text-white"
              }`}
            >
              {activeOrders.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("COMPLETED")}
          className={`py-2 px-2 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1 transition ${
            activeTab === "COMPLETED"
              ? "bg-teal-600 text-white shadow-xs"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          สำเร็จแล้ว
          {completedOrders.length > 0 && (
            <span
              className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                activeTab === "COMPLETED"
                  ? "bg-white text-teal-700"
                  : "bg-slate-400 text-white"
              }`}
            >
              {completedOrders.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("CANCELLED")}
          className={`py-2 px-2 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1 transition ${
            activeTab === "CANCELLED"
              ? "bg-rose-600 text-white shadow-xs"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          รายการยกเลิก
          {cancelledOrders.length > 0 && (
            <span
              className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                activeTab === "CANCELLED"
                  ? "bg-white text-rose-700"
                  : "bg-rose-500 text-white"
              }`}
            >
              {cancelledOrders.length}
            </span>
          )}
        </button>
      </div>

      {/* รายการออเดอร์ตามแท็บที่เลือก */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3 pb-20">
        {loading ? (
          <div className="py-16 flex flex-col items-center text-slate-400 gap-2">
            <Loader2 size={28} className="animate-spin text-emerald-600" />
            <span className="text-xs font-bold">กำลังโหลดรายการคำสั่งซื้อ...</span>
          </div>
        ) : displayedOrders.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-2">
            {activeTab === "CANCELLED" ? (
              <>
                <Ban size={36} className="mx-auto text-slate-300" />
                <div className="font-bold text-slate-700 text-sm">ไม่มีรายการที่ถูกยกเลิก</div>
                <p className="text-xs text-slate-500">
                  รายการที่ยกเลิกหรือร้านไม่รับจะแสดงแยกไว้ในหน้านี้
                </p>
              </>
            ) : activeTab === "COMPLETED" ? (
              <>
                <CheckCircle2 size={36} className="mx-auto text-slate-300" />
                <div className="font-bold text-slate-700 text-sm">ยังไม่มีออเดอร์ที่สำเร็จ</div>
              </>
            ) : (
              <>
                <ShoppingBag size={36} className="mx-auto text-slate-300" />
                <div className="font-bold text-slate-700 text-sm">ไม่มีออเดอร์ที่กำลังดำเนินการ</div>
                <p className="text-xs text-slate-500">
                  เลือกซื้อสินค้าจากร้านค้าชุมชนใกล้คุณได้เลยครับ
                </p>
              </>
            )}
          </div>
        ) : (
          displayedOrders.map((order) => {
            const info = STATUS_INFO[order.status] || STATUS_INFO.PENDING;
            const isCancelledOrRejected = ["REJECTED", "CANCELLED"].includes(order.status);

            if (isCancelledOrRejected) {
              const isRejected = order.status === "REJECTED";
              return (
                <div
                  key={order.order_id}
                  className="bg-slate-50/90 rounded-2xl border border-dashed border-slate-300 overflow-hidden text-xs"
                >
                  <div
                    className={`px-3.5 py-2.5 flex items-center justify-between gap-2 border-b ${
                      isRejected
                        ? "bg-rose-100/80 text-rose-900 border-rose-200"
                        : "bg-slate-200/80 text-slate-700 border-slate-300"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Ban
                        size={15}
                        className={isRejected ? "text-rose-600 shrink-0" : "text-slate-500 shrink-0"}
                      />
                      <span className="font-extrabold truncate">{order.shop_name}</span>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-black text-[10px] shrink-0 ${
                        isRejected
                          ? "bg-rose-600 text-white"
                          : "bg-slate-600 text-white"
                      }`}
                    >
                      {isRejected ? "ร้านไม่รับออเดอร์" : "ยกเลิกแล้ว"}
                    </span>
                  </div>

                  <div className="p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="font-bold text-slate-400 line-through">
                          {order.order_no} (คิวที่ #{order.queue_number})
                        </div>
                        <div className="text-[10px] text-slate-500">
                          ยกเลิกเมื่อ{" "}
                          {new Date(order.updated_at || order.created_at).toLocaleString("th-TH", {
                            dateStyle: "short",
                            timeStyle: "short",
                          })}{" "}
                          น.
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 font-extrabold text-[10px]">
                        <RotateCcw size={11} /> คืนเงินแล้ว
                      </span>
                    </div>

                    <div
                      className={`p-2.5 rounded-xl border text-[11px] space-y-0.5 ${
                        isRejected
                          ? "bg-rose-50 border-rose-200 text-rose-800"
                          : "bg-white border-slate-200 text-slate-600"
                      }`}
                    >
                      <div className="font-extrabold">
                        {isRejected ? "ร้านค้าปฏิเสธคำสั่งซื้อนี้" : "คำสั่งซื้อนี้ถูกยกเลิกแล้ว"}
                      </div>
                      {order.reject_reason && <div>เหตุผล: {order.reject_reason}</div>}
                    </div>

                    <div className="border-t border-dashed border-slate-200 pt-2 space-y-1 text-slate-400">
                      {order.items?.map((it) => (
                        <div key={it.order_item_id} className="flex justify-between line-through">
                          <span>
                            {it.item_name} x{it.quantity}
                          </span>
                          <span>฿{Number(it.total_price).toLocaleString()}</span>
                        </div>
                      ))}
                      <div className="flex justify-between items-center pt-1.5 text-slate-700 font-extrabold">
                        <span>ยอดที่คืนเข้า Banrao Wallet</span>
                        <span className="text-emerald-700 text-sm">
                          +฿{Number(order.total_amount).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            }

            const beforePack = order.evidences?.find((e) => e.evidence_type === "BEFORE_PACK");
            const afterPack = order.evidences?.find((e) => e.evidence_type === "AFTER_PACK");
            const hasTopLiveMap =
              (order.status === "DELIVERING" ||
                order.status === "READY_FOR_PICKUP" ||
                order.rider_account_id) &&
              order.fulfillment_type === "DELIVERY";

            return (
              <div
                key={order.order_id}
                className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden text-xs"
              >
                {/* หัวการ์ด: ชื่อร้าน + คิวที่เท่าไหร่ */}
                <div className="px-3.5 py-2.5 bg-slate-900 text-white flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Store size={15} className="text-emerald-400 shrink-0" />
                    <span className="font-black truncate">{order.shop_name}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-500 text-white font-black text-xs">
                      คิวที่ #{order.queue_number}
                    </span>
                  </div>
                </div>

                <div className="p-3.5 space-y-3">
                  {/* เลขที่ออเดอร์ + เวลา + นาฬิกานับถอยหลัง */}
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div>
                      <div className="font-black text-slate-900">{order.order_no}</div>
                      <div className="text-[10px] text-slate-500">
                        สั่งเมื่อ{" "}
                        {new Date(order.created_at).toLocaleString("th-TH", {
                          dateStyle: "short",
                          timeStyle: "short",
                        })}{" "}
                        น.
                      </div>
                    </div>

                    {order.status === "PENDING" && (
                      <LiveCountdown deadlineAt={order.accept_deadline_at} prefix="ร้านรับใน" />
                    )}
                    {order.status === "PREPARING" && (
                      <LiveCountdown deadlineAt={order.pack_deadline_at} prefix="เตรียมเสร็จใน" />
                    )}
                  </div>

                  {/* แถบสถานะปัจจุบันชัดเจน */}
                  <div className={`p-2.5 rounded-xl border ${info.badge} space-y-0.5`}>
                    <div className="font-black text-xs">{info.title}</div>
                    <div className="text-[11px] opacity-90">{info.desc}</div>
                  </div>

                  {/* เส้นความคืบหน้า 5 ขั้นตอน */}
                  <div className="grid grid-cols-5 gap-1 pt-1">
                    {[
                      { step: 1, label: "สั่งซื้อ", icon: Clock },
                      { step: 2, label: "ร้านรับ/ผลิต", icon: ChefHat },
                      { step: 3, label: "แพ็คเสร็จ", icon: PackageCheck },
                      { step: 4, label: "กำลังส่ง", icon: Bike },
                      { step: 5, label: "สำเร็จ", icon: CheckCircle2 },
                    ].map((s) => {
                      const Icon = s.icon;
                      const done = info.step >= s.step;
                      return (
                        <div key={s.step} className="flex flex-col items-center text-center gap-1">
                          <div
                            className={`w-7 h-7 rounded-full flex items-center justify-center ${
                              done
                                ? "bg-emerald-600 text-white"
                                : "bg-slate-100 text-slate-400"
                            }`}
                          >
                            <Icon size={13} />
                          </div>
                          <span
                            className={`text-[9px] font-bold ${
                              done ? "text-emerald-700" : "text-slate-400"
                            }`}
                          >
                            {s.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* แผนที่เรียลไทม์แสดงรูปรถ + Profile คนส่ง + ทะเบียนรถ */}
                  {hasTopLiveMap && (
                    <LiveRiderTrackingMap
                      order={order}
                      buyerAvatarUrl={buyerAvatarUrl}
                    />
                  )}

                  {/* รูปถ่ายหลักฐานก่อนแพ็ค - หลังแพ็ค จากทางร้าน */}
                  {(beforePack || afterPack) && (
                    <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-200 space-y-1.5">
                      <div className="text-[11px] font-extrabold text-slate-700 flex items-center gap-1">
                        <ImageIcon size={13} className="text-emerald-600" />
                        ภาพยืนยันสินค้าจากทางร้าน (แพ็คเสร็จเรียบร้อย)
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {beforePack && (
                          <a href={beforePack.image_url} target="_blank" rel="noreferrer">
                            <img
                              src={beforePack.image_url}
                              alt="Before Pack"
                              className="w-full h-24 object-cover rounded-lg border border-slate-200"
                            />
                            <div className="text-[10px] text-center text-slate-500 mt-0.5">
                              ก่อนแพ็ค
                            </div>
                          </a>
                        )}
                        {afterPack && (
                          <a href={afterPack.image_url} target="_blank" rel="noreferrer">
                            <img
                              src={afterPack.image_url}
                              alt="After Pack"
                              className="w-full h-24 object-cover rounded-lg border border-slate-200"
                            />
                            <div className="text-[10px] text-center text-slate-500 mt-0.5">
                              หลังแพ็คพร้อมส่ง
                            </div>
                          </a>
                        )}
                      </div>
                    </div>
                  )}

                  {/* รายการสินค้า + ยอดเงิน */}
                  <div className="border-t border-dashed border-slate-200 pt-2 space-y-1">
                    {order.items?.map((it) => (
                      <div key={it.order_item_id} className="flex justify-between">
                        <span className="text-slate-700 font-bold">
                          {it.item_name} x{it.quantity}
                        </span>
                        <span className="font-bold text-slate-900">
                          ฿{Number(it.total_price).toLocaleString()}
                        </span>
                      </div>
                    ))}
                    <div className="flex justify-between font-black text-slate-900 pt-1">
                      <span>
                        ยอดสุทธิ (
                        {order.escrow_status === "RELEASED"
                          ? "ชำระให้ร้านค้าแล้ว"
                          : "พักเงินกลาง Escrow"}
                        )
                      </span>
                      <span className="text-emerald-700 text-sm">
                        ฿{Number(order.total_amount).toLocaleString()}
                      </span>
                    </div>
                  </div>

                  {order.status !== "COMPLETED" &&
                    order.status !== "REJECTED" &&
                    order.status !== "CANCELLED" && (
                      <BuyerLiveTrackingPanel
                        orderId={order.order_id}
                        buyerAccountId={order.buyer_account_id}
                        hideDuplicateMapAndDriver={hasTopLiveMap}
                        onOrderCompleted={() => fetchMyOrders(true)}
                        onGoToReceive={() => setQrOrder(order)}
                      />
                    )}

                  {/* ปุ่มดำเนินการฝั่งลูกค้า */}
                  {order.status !== "COMPLETED" && (
                    <div className="flex gap-2 pt-1">
                      {order.status === "PENDING" && (
                        <button
                          type="button"
                          disabled={cancellingId === order.order_id}
                          onClick={() => handleCancelPending(order)}
                          className="flex-1 py-2 rounded-xl border border-rose-300 bg-rose-50 text-rose-700 font-extrabold flex items-center justify-center gap-1 hover:bg-rose-100"
                        >
                          {cancellingId === order.order_id ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <XCircle size={14} />
                          )}
                          ยกเลิกออเดอร์
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setQrOrder(order)}
                        className="flex-1 py-2 rounded-xl bg-slate-900 text-white font-extrabold flex items-center justify-center gap-1.5 hover:bg-slate-800"
                      >
                        <QrCode size={14} /> แสดง QR รับสินค้า + ยืนยันรับของ
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Modal แสดง QR Code + ปุ่มยืนยันรับสินค้าจบออเดอร์ทันที */}
      {qrOrder && (
        <div
          className="fixed inset-0 z-[160] bg-black/75 flex items-center justify-center p-4"
          onClick={() => setQrOrder(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-xs w-full p-5 text-center space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="font-black text-slate-900 text-sm">QR ยืนยันรับสินค้า</span>
              <button type="button" onClick={() => setQrOrder(null)}>
                <X size={18} className="text-slate-400" />
              </button>
            </div>
            <div className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 font-black text-xs inline-block">
              {qrOrder.order_no} • คิวที่ #{qrOrder.queue_number}
            </div>
            <img
              src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(
                JSON.stringify({
                  order_no: qrOrder.order_no,
                  token: qrOrder.delivery_qr_token,
                })
              )}`}
              alt="Delivery QR"
              className="w-44 h-44 mx-auto rounded-2xl border border-slate-200 p-2"
            />
            <p className="text-xs text-slate-600 leading-relaxed">
              แสดง QR Code นี้ให้ผู้ส่ง หรือกดปุ่มสีเขียวด้านล่างเพื่อยืนยันรับสินค้าเรียบร้อยทันที
            </p>
            <button
              type="button"
              disabled={confirmingQr}
              onClick={() => handleConfirmFromQrModal(qrOrder)}
              className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow"
            >
              <CheckCircle2 size={16} />
              {confirmingQr ? "กำลังบันทึก..." : "ยืนยันรับสินค้าเรียบร้อย & จบออเดอร์"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}