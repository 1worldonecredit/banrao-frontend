import React from "react";
import { useNavigate } from "react-router-dom";
import {
  Utensils,
  Car,
  Truck,
  Store,
  Building,
  Volume2,
} from "lucide-react";

export default function SmartBusinessShortcuts({
  smartState,
  speakCyrus,
}) {
  const navigate = useNavigate();
  if (!smartState) return null;

  const {
    hasFoodDelivery,
    hasPassenger,
    hasFreight,
    hasShopOwner,
    hasHotelOwner,
    mustPayBeforeUse,
    isShipperExpired,
  } = smartState;

  const activeItems = [];

  if (hasFoodDelivery) {
    activeItems.push({
      key: "food",
      label: "ส่งอาหาร",
      path: "/shipper-jobs?category=FOOD_DELIVERY",
      isDriver: true,
      bg: "#059669",
      Icon: Utensils,
    });
  }
  if (hasPassenger) {
    activeItems.push({
      key: "taxi",
      label: "แท็กซี่ / โดยสาร",
      path: "/shipper-jobs?category=PASSENGER",
      isDriver: true,
      bg: "#0284c7",
      Icon: Car,
    });
  }
  if (hasFreight) {
    activeItems.push({
      key: "freight",
      label: "รถขนส่ง",
      path: "/shipper-jobs?category=FREIGHT_MOVING",
      isDriver: true,
      bg: "#4f46e5",
      Icon: Truck,
    });
  }
  if (hasShopOwner) {
    activeItems.push({
      key: "shop",
      label: "ร้านค้าของฉัน",
      path: "/my-shop",
      isDriver: false,
      bg: "#d97706",
      Icon: Store,
    });
  }
  if (hasHotelOwner) {
    activeItems.push({
      key: "hotel",
      label: "ที่พัก / โรงแรม",
      path: "/my-accommodation",
      isDriver: false,
      bg: "#7c3aed",
      Icon: Building,
    });
  }

  // ไม่มีธุรกิจ/บทบาทที่เปิดใช้งานอยู่ ไม่แสดงให้เกะกะหน้าจอ
  if (activeItems.length === 0 && !mustPayBeforeUse) return null;

  const handleClickItem = (item) => {
    if (item.isDriver && mustPayBeforeUse) {
      const msg =
        "คุณต้องชำระค่าบริการสำหรับรถคันแรกก่อนครับ ระบบจะพาไปยังหน้าชำระเงินเพื่อรับชุดอุปกรณ์และเปิดใช้งาน 1 ปีครับ";
      if (typeof speakCyrus === "function") speakCyrus(msg);
      navigate("/shipper-register?step=payment");
      return;
    }
    if (item.isDriver && isShipperExpired) {
      const msg =
        "อายุการใช้งานรอบ 1 ปีครบกำหนดแล้วครับ กรุณาต่ออายุการใช้งานก่อนรับงานขั้นถัดไปครับ";
      if (typeof speakCyrus === "function") speakCyrus(msg);
      navigate("/shipper-register?step=renew");
      return;
    }
    navigate(item.path);
  };

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        overflowX: "auto",
        padding: "6px 10px",
        background: "#f8fafc",
        borderTop: "1px solid #e2e8f0",
      }}
    >
      {activeItems.map((item) => {
        const Icon = item.Icon;
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => handleClickItem(item)}
            style={{
              padding: "6px 12px",
              borderRadius: 999,
              border: "none",
              background: item.bg,
              color: "#ffffff",
              fontSize: 11,
              fontWeight: 900,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
              whiteSpace: "nowrap",
              flexShrink: 0,
            }}
          >
            <Icon size={13} />
            <span>{item.label}</span>
          </button>
        );
      })}

      {typeof speakCyrus === "function" && (
        <button
          type="button"
          onClick={() =>
            speakCyrus(
              "แถบเมนูนี้จะแสดงเฉพาะบทบาทและธุรกิจที่คุณเปิดใช้งานจริงครับ หากต้องการเพิ่มรถหลายคันให้ทำในระบบกองรถภายหลังชำระคันแรกผ่านแล้วครับ"
            )
          }
          title="ฟังเสียง AI Cyrus แนะนำ"
          style={{
            marginLeft: "auto",
            padding: "6px 10px",
            borderRadius: 999,
            border: "1px solid #cbd5e1",
            background: "#0f172a",
            color: "#34d399",
            fontSize: 11,
            fontWeight: 800,
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            gap: 4,
            flexShrink: 0,
          }}
        >
          <Volume2 size={13} /> AI Cyrus
        </button>
      )}
    </div>
  );
}