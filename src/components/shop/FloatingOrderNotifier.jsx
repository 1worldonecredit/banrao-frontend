import React, { useEffect, useState, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  ShoppingBag,
  Store,
  Wallet,
  GripVertical,
  Bell,
} from "lucide-react";
import BuyerMyOrdersModal from "./BuyerMyOrdersModal";

const API_BASE = import.meta.env.VITE_API_URL || "https://api.banrao.life";
const STORAGE_KEY = "banrao_floating_notifier_pos";

export default function FloatingOrderNotifier() {
  const navigate = useNavigate();
  const userData = JSON.parse(localStorage.getItem("userData") || "{}");
  const accountId = userData.account_id || userData.id || "";

  // สถานะแจ้งเตือน 2 ฝั่ง
  const [hasShop, setHasShop] = useState(false);
  const [merchantPending, setMerchantPending] = useState(0);
  const [buyerActiveOrders, setBuyerActiveOrders] = useState(0);
  const [pendingCommission, setPendingCommission] = useState(0);

  const [showBuyerOrders, setShowBuyerOrders] = useState(false);
  const [expanded, setExpanded] = useState(false);

  // ตำแหน่งปุ่มลอย (จำค่าล่าสุดไว้ใน localStorage)
  const [pos, setPos] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (saved && typeof saved.x === "number" && typeof saved.y === "number") {
        return saved;
      }
    } catch {}
    return {
      x: Math.max(12, window.innerWidth - 170),
      y: Math.max(80, window.innerHeight - 155),
    };
  });

  const dragRef = useRef({
    dragging: false,
    moved: false,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
  });

  // ดึงข้อมูลแจ้งเตือนทั้งฝั่งร้านค้า + ฝั่งผู้ซื้อ/นักรีวิว ทุก 25 วินาที
  const fetchAlerts = useCallback(async () => {
    if (!accountId) return;
    try {
      const [shopRes, commRes] = await Promise.all([
        fetch(`${API_BASE}/api/merchant/my-shop?account_id=${encodeURIComponent(accountId)}`),
        fetch(`${API_BASE}/api/affiliate/summary?account_id=${encodeURIComponent(accountId)}`),
      ]);
      const shopData = await shopRes.json();
      const commData = await commRes.json();

      if (shopData.success && shopData.shop) {
        setHasShop(true);
        // นับออเดอร์เข้าใหม่ของร้าน (ถ้ามีฟิลด์ pending_orders_count หรือดึงจาก endpoint ออเดอร์)
        if (typeof shopData.pending_orders_count === "number") {
          setMerchantPending(shopData.pending_orders_count);
        }
      }
      if (commData.success && commData.summary) {
        setPendingCommission(Number(commData.summary.pending_amount || 0));
      }
    } catch {
      // ignore
    }
  }, [accountId]);

  useEffect(() => {
    if (!accountId) return;
    fetchAlerts();
    const t = setInterval(fetchAlerts, 25000);
    return () => clearInterval(t);
  }, [accountId, fetchAlerts]);

  // จัดการลากย้าย (Pointer Events ใช้ได้ทั้งนิ้วบนมือถือและเมาส์บนคอม)
  const onPointerDown = (e) => {
    dragRef.current = {
      dragging: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      originX: pos.x,
      originY: pos.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e) => {
    if (!dragRef.current.dragging) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
      dragRef.current.moved = true;
    }

    const maxX = window.innerWidth - 150;
    const maxY = window.innerHeight - 95; // กันไม่ให้ทับแถบเมนูล่าง
    const nextX = Math.min(Math.max(8, dragRef.current.originX + dx), Math.max(8, maxX));
    const nextY = Math.min(Math.max(64, dragRef.current.originY + dy), Math.max(64, maxY));

    setPos({ x: nextX, y: nextY });
  };

  const onPointerUp = (e) => {
    if (!dragRef.current.dragging) return;
    dragRef.current.dragging = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
    localStorage.setItem(STORAGE_KEY, JSON.stringify(pos));
  };

  if (!accountId) return null;

  const totalBadge = merchantPending + buyerActiveOrders;

  return (
    <>
      <div
        style={{ left: `${pos.x}px`, top: `${pos.y}px`, touchAction: "none" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        className="fixed z-[95] select-none flex flex-col items-end gap-1.5"
      >
        {/* เมนูย่อยเมื่อแตะขยาย (แยก 2 ฝั่งชัดเจน: ร้านค้า / ผู้ซื้อ-นักรีวิว) */}
        {expanded && (
          <div className="bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-slate-200 p-2 w-48 space-y-1.5 text-xs">
            {/* ฝั่งร้านค้า */}
            {hasShop && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setExpanded(false);
                  navigate("/my-shop");
                }}
                className="w-full px-2.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-extrabold flex items-center justify-between transition"
              >
                <span className="flex items-center gap-1.5">
                  <Store size={14} className="text-emerald-600" />
                  ออเดอร์ร้านค้า
                </span>
                {merchantPending > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black">
                    {merchantPending}
                  </span>
                )}
              </button>
            )}

            {/* ฝั่งผู้ซื้อ */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setExpanded(false);
                setShowBuyerOrders(true);
              }}
              className="w-full px-2.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 font-extrabold flex items-center justify-between transition"
            >
              <span className="flex items-center gap-1.5">
                <ShoppingBag size={14} className="text-sky-600" />
                ออเดอร์ของฉัน
              </span>
              {buyerActiveOrders > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-sky-600 text-white text-[10px] font-black">
                  {buyerActiveOrders}
                </span>
              )}
            </button>

            {/* ฝั่งนักรีวิว / ค่าคอมมิชชั่น */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setExpanded(false);
                navigate("/profile");
              }}
              className="w-full px-2.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 font-extrabold flex items-center justify-between transition"
            >
              <span className="flex items-center gap-1.5">
                <Wallet size={14} className="text-amber-600" />
                ตะกร้าค่าคอม
              </span>
              {pendingCommission > 0 && (
                <span className="text-[10px] font-black text-amber-700">
                  +฿{pendingCommission.toLocaleString()}
                </span>
              )}
            </button>
          </div>
        )}

        {/* ปุ่มลอยหลัก (ลากย้ายได้ + แตะเพื่อเปิดเมนู 2 ฝั่ง) */}
        <button
          type="button"
          onClick={() => {
            if (dragRef.current.moved) return; // ถ้าเพิ่งลากย้าย ไม่ต้องเปิดเมนู
            setExpanded((prev) => !prev);
          }}
          className="px-3 py-2.5 rounded-full bg-slate-900 text-white font-extrabold text-xs shadow-xl flex items-center gap-1.5 border-2 border-emerald-400 active:scale-95 transition cursor-grab active:cursor-grabbing"
        >
          <GripVertical size={13} className="text-slate-400 -ml-1" />
          <Bell
            size={15}
            className={totalBadge > 0 ? "text-amber-400 animate-bounce" : "text-emerald-400"}
          />
          <span>{hasShop ? "ร้านค้า/ออเดอร์" : "ออเดอร์ของฉัน"}</span>
          {totalBadge > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black">
              {totalBadge}
            </span>
          )}
        </button>
      </div>

      {/* Modal ออเดอร์ฝั่งผู้ซื้อ */}
      {showBuyerOrders && (
        <BuyerMyOrdersModal
          onClose={() => setShowBuyerOrders(false)}
          onActiveCountChange={setBuyerActiveOrders}
        />
      )}
    </>
  );
}