import React, { useMemo } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutGrid,
  Wallet,
  PlaySquare,
  MessageCircle,
  Store,
  Utensils,
  Car,
  Truck,
  Building,
  AlertCircle,
  Volume2,
} from "lucide-react";
import useSmartShipperState from "../hooks/useSmartShipperState";
import ShipperFloatingStatusPill from "./shipper/ShipperFloatingStatusPill";

const BASE_NAV_ITEMS = [
  {
    path: "/dashboard",
    label: "หน้าหลัก",
    icon: LayoutGrid,
    activeGradient: "linear-gradient(135deg, #10b981, #0d9488)",
    activeColor: "#34d399",
    // TODO [FUTURE]: รองรับ badge แจ้งเตือนภาพรวมรายวัน / ข้อความสำคัญ
  },
  {
    path: "/wallet",
    label: "กระเป๋าเงิน",
    icon: Wallet,
    activeGradient: "linear-gradient(135deg, #0ea5e9, #2563eb)",
    activeColor: "#38bdf8",
    // TODO [FUTURE]: แสดง badge ยอดรอโอน / สถานะสลิป หรือแจ้งเตือนยอดเงินประกันไม่พอ
  },
  {
    path: "/media",
    label: "วีดีโอ",
    icon: PlaySquare,
    activeGradient: "linear-gradient(135deg, #f43f5e, #db2777)",
    activeColor: "#fb7185",
    // TODO [FUTURE]: แสดงจุดแจ้งเตือนคลิปแนะนำ/ประกาศใหม่จากระบบ
  },
  {
    path: "/chat",
    label: "แชท",
    icon: MessageCircle,
    activeGradient: "linear-gradient(135deg, #14b8a6, #059669)",
    activeColor: "#2dd4bf",
    // TODO [FUTURE]: เชื่อมจำนวนข้อความที่ยังไม่อ่าน (unreadCount) แบบเรียลไทม์
  },
  {
    path: "/shop",
    label: "ร้านค้า",
    icon: Store,
    activeGradient: "linear-gradient(135deg, #f59e0b, #ea580c)",
    activeColor: "#fbbf24",
    // TODO [FUTURE]: เชื่อมปุ่มลัดหลังบ้านร้านค้า / ออเดอร์ใหม่เมื่อผู้ใช้เป็นเจ้าของร้าน
  },
];

function resolveCurrentAccountId() {
  try {
    const direct =
      localStorage.getItem("account_id") ||
      localStorage.getItem("banrao_account_id") ||
      "";
    if (direct) return direct;

    const rawUser =
      localStorage.getItem("user") ||
      localStorage.getItem("userData") ||
      localStorage.getItem("banrao_user") ||
      localStorage.getItem("currentUser");
    if (rawUser) {
      const parsed = JSON.parse(rawUser);
      return parsed?.account_id || parsed?.accountId || parsed?.id || "";
    }
  } catch {
    // ignore storage parse error
  }
  return "";
}

function defaultSpeakCyrus(text) {
  try {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = "th-TH";
      utter.rate = 1.02;
      window.speechSynthesis.speak(utter);
    }
  } catch {
    // TODO [FUTURE]: เชื่อม AI Cyrus TTS / Audio Queue ส่วนกลางของระบบบ้านเรา
  }
}

const BottomNavbar = ({ accountId: propAccountId, speakCyrus: propSpeakCyrus }) => {
  const location = useLocation();
  const navigate = useNavigate();

  const accountId = propAccountId || resolveCurrentAccountId();
  const speakCyrus = propSpeakCyrus || defaultSpeakCyrus;

  // ดึงสถานะบทบาทธุรกิจ + การชำระเงินคันแรก + อายุการใช้งาน 1 ปี
  const smartState = useSmartShipperState(accountId);

  const {
    hasFoodDelivery,
    hasPassenger,
    hasFreight,
    hasShopOwner,
    hasHotelOwner,
    mustPayBeforeUse,
    isShipperExpired,
    profileState,
  } = smartState || {};

  const subscription = profileState?.subscription || null;
  const approvalStatus = profileState?.shipper?.approval_status || null;
  const daysRemaining = subscription?.days_remaining;
  const isExpiringSoon = Boolean(subscription?.is_expiring_soon);

  // แสดงเฉพาะบทบาทและธุรกิจที่ผู้ใช้มีจริงเท่านั้น
  const roleShortcuts = useMemo(() => {
    const list = [];

    if (hasFoodDelivery) {
      list.push({
        key: "FOOD_DELIVERY",
        label: "ส่งอาหาร",
        to: "/shipper-jobs?category=FOOD_DELIVERY",
        isDriver: true,
        bg: "#059669",
        icon: Utensils,
        // TODO [FUTURE]: แสดงจำนวนงานเปิดรับใหม่ในโซนใกล้เคียงแบบเรียลไทม์
      });
    }

    if (hasPassenger) {
      list.push({
        key: "PASSENGER",
        label: "แท็กซี่ / โดยสาร",
        to: "/shipper-jobs?category=PASSENGER",
        isDriver: true,
        bg: "#0284c7",
        icon: Car,
        // TODO [FUTURE]: เชื่อมโหมดอู่แท็กซี่ / สถานะรถว่างหรือกำลังให้บริการ
      });
    }

    if (hasFreight) {
      list.push({
        key: "FREIGHT_MOVING",
        label: "รถขนส่ง",
        to: "/shipper-jobs?category=FREIGHT_MOVING",
        isDriver: true,
        bg: "#4f46e5",
        icon: Truck,
        // TODO [FUTURE]: เชื่อมคำนวณน้ำหนัก/ขนาดรถขนส่งและงานเหมาเที่ยว
      });
    }

    if (hasShopOwner) {
      list.push({
        key: "SHOP_OWNER",
        label: "ร้านค้าของฉัน",
        to: "/my-shop",
        isDriver: false,
        bg: "#d97706",
        icon: Store,
        // TODO [FUTURE]: เชื่อมจำนวนออเดอร์รอแพ็ค/รอส่งให้ไรเดอร์
      });
    }

    if (hasHotelOwner) {
      list.push({
        key: "HOTEL_OWNER",
        label: "ที่พัก / โรงแรม",
        to: "/my-accommodation",
        isDriver: false,
        bg: "#7c3aed",
        icon: Building,
        // TODO [FUTURE]: เชื่อมจำนวนห้องว่าง / การเช็กอินวันนี้
      });
    }

    return list;
  }, [hasFoodDelivery, hasPassenger, hasFreight, hasShopOwner, hasHotelOwner]);

  // แจ้งเตือนสำคัญ (บังคับชำระเงินก่อนใช้งาน / เอกสารไม่ผ่าน / ใกล้หมดอายุ 1 ปี)
  const alertBanner = useMemo(() => {
    if (!profileState?.shipper) return null;

    if (approvalStatus === "NEEDS_REVISION") {
      return {
        bg: "rgba(69, 10, 10, 0.96)",
        border: "1px solid rgba(248, 113, 113, 0.75)",
        color: "#fecaca",
        text: "เอกสารขับรถไม่ผ่านการตรวจสอบ • กดเพื่อแก้ไขและส่งตรวจใหม่",
        actionLabel: "ไปหน้าแก้ไข",
        target: "/shipper-register?mode=revise",
        cyrusMsg:
          "เอกสารสมัครขับรถมีจุดที่ต้องแก้ไขครับ กดปุ่มไปหน้าแก้ไขเพื่อตรวจและส่งข้อมูลใหม่ได้เลยครับ",
      };
    }

    if (mustPayBeforeUse || approvalStatus === "APPROVED_WAITING_PAYMENT") {
      return {
        bg: "rgba(69, 26, 3, 0.96)",
        border: "1px solid rgba(251, 191, 36, 0.8)",
        color: "#fef3c7",
        text: "อนุมัติแล้ว! ต้องชำระค่าบริการรถคันแรกก่อนใช้งานเมนูขั้นถัดไป (รับชุดอุปกรณ์ + อายุ 1 ปี)",
        actionLabel: "ชำระเงินเลย",
        target: "/shipper-register?step=payment",
        cyrusMsg:
          "เอกสารผ่านการอนุมัติแล้วครับ ต้องชำระค่าบริการสำหรับรถคันแรกก่อนจึงจะใช้งานเมนูขับรถขั้นถัดไปได้ครับ โดยจะได้รับชุดอุปกรณ์และเริ่มนับอายุการใช้งาน 1 ปีครับ",
      };
    }

    if (isShipperExpired) {
      return {
        bg: "rgba(69, 10, 10, 0.96)",
        border: "1px solid rgba(248, 113, 113, 0.8)",
        color: "#fecaca",
        text: "ครบกำหนดอายุการใช้งาน 1 ปีแล้ว • กรุณาต่ออายุก่อนรับงานขั้นถัดไป",
        actionLabel: "ต่ออายุ 1 ปี",
        target: "/shipper-register?step=renew",
        cyrusMsg:
          "อายุการใช้งานรอบ 1 ปีครบกำหนดแล้วครับ กดปุ่มต่ออายุเพื่อใช้งานระบบรับงานต่อได้เลยครับ",
      };
    }

    if (isExpiringSoon && typeof daysRemaining === "number") {
      return {
        bg: "rgba(69, 26, 3, 0.95)",
        border: "1px solid rgba(251, 191, 36, 0.65)",
        color: "#fef3c7",
        text: `แจ้งเตือนต่ออายุ: อายุการใช้งานระบบ 1 ปี เหลืออีก ${daysRemaining} วัน`,
        actionLabel: "ต่ออายุล่วงหน้า",
        target: "/shipper-register?step=renew",
        cyrusMsg: `อายุการใช้งานระบบบ้านเรา Shipper เหลืออีก ${daysRemaining} วัน แนะนำให้ต่ออายุล่วงหน้าเพื่อความต่อเนื่องครับ`,
      };
    }

    return null;
  }, [
    profileState,
    approvalStatus,
    mustPayBeforeUse,
    isShipperExpired,
    isExpiringSoon,
    daysRemaining,
  ]);

  const handleShortcutClick = (e, item) => {
    if (item.isDriver && (mustPayBeforeUse || isShipperExpired)) {
      e.preventDefault();
      const target = isShipperExpired
        ? "/shipper-register?step=renew"
        : "/shipper-register?step=payment";
      const msg = isShipperExpired
        ? "อายุการใช้งาน 1 ปีครบกำหนดแล้วครับ ระบบจะพาไปยังหน้าต่ออายุก่อนใช้งานครับ"
        : "คุณต้องชำระค่าบริการสำหรับรถคันแรกก่อนครับ ระบบจะพาไปยังหน้าชำระเงินเพื่อรับชุดอุปกรณ์และเริ่มนับอายุ 1 ปีครับ";
      speakCyrus(msg);
      navigate(target);
    }
    // TODO [FUTURE]: เพิ่มการเช็กสถานะใบอนุญาต/ภาษี/พ.ร.บ. หมดอายุแบบเรียลไทม์ก่อนเข้าหน้างานขับรถ
  };

  return (
    <>
      {/* ปุ่มลอยแจ้งสถานะอนุมัติ / แก้ไข / ชำระเงิน / นับถอยหลังอายุ 1 ปี + เสียง AI Cyrus */}
      <ShipperFloatingStatusPill
        profileState={profileState}
        speakCyrus={speakCyrus}
      />

      <nav
        aria-label="แถบนำทางหลักและธุรกิจของผู้ใช้"
        style={{
          position: "fixed",
          bottom: 0,
          left: 0,
          right: 0,
          zIndex: 40,
          padding: "4px 8px 8px 8px",
          pointerEvents: "none",
        }}
      >
        <div
          style={{
            maxWidth: 576,
            margin: "0 auto",
            pointerEvents: "auto",
            display: "flex",
            flexDirection: "column",
            gap: 6,
          }}
        >
          {/* แถบแจ้งเตือนสำคัญ */}
          {alertBanner && (
            <div
              style={{
                background: alertBanner.bg,
                border: alertBanner.border,
                color: alertBanner.color,
                backdropFilter: "blur(16px)",
                WebkitBackdropFilter: "blur(16px)",
                borderRadius: 12,
                padding: "8px 12px",
                boxShadow: "0 8px 24px rgba(2, 6, 23, 0.45)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  minWidth: 0,
                  flex: 1,
                }}
              >
                <AlertCircle size={15} style={{ color: "#fbbf24", flexShrink: 0 }} />
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 800,
                    lineHeight: 1.35,
                    color: alertBanner.color,
                  }}
                >
                  {alertBanner.text}
                </span>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                <button
                  type="button"
                  onClick={() => speakCyrus(alertBanner.cyrusMsg)}
                  title="ให้ AI Cyrus อ่านคำแนะนำ"
                  style={{
                    padding: "4px 8px",
                    borderRadius: 8,
                    background: "#0f172a",
                    color: "#34d399",
                    border: "1px solid rgba(52, 211, 153, 0.45)",
                    fontSize: 10,
                    fontWeight: 800,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 3,
                    cursor: "pointer",
                  }}
                >
                  <Volume2 size={12} /> Cyrus
                </button>
                <button
                  type="button"
                  onClick={() => {
                    speakCyrus(alertBanner.cyrusMsg);
                    navigate(alertBanner.target);
                  }}
                  style={{
                    padding: "5px 10px",
                    borderRadius: 8,
                    background: "#10b981",
                    color: "#020617",
                    border: "none",
                    fontSize: 11,
                    fontWeight: 900,
                    cursor: "pointer",
                  }}
                >
                  {alertBanner.actionLabel}
                </button>
              </div>
            </div>
          )}

          {/* แถบปุ่มลัดตามบทบาท/ธุรกิจที่มีจริงเท่านั้น */}
          {roleShortcuts.length > 0 && (
            <div
              style={{
                background: "rgba(2, 6, 23, 0.94)",
                border: "1px solid rgba(148, 163, 184, 0.35)",
                backdropFilter: "blur(16px)",
                WebkitBackdropFilter: "blur(16px)",
                borderRadius: 12,
                padding: "6px 10px",
                boxShadow: "0 8px 24px rgba(2, 6, 23, 0.4)",
                display: "flex",
                alignItems: "center",
                gap: 6,
                overflowX: "auto",
              }}
            >
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 800,
                  color: "#94a3b8",
                  flexShrink: 0,
                }}
              >
                ธุรกิจของฉัน:
              </span>

              {roleShortcuts.map((sc) => {
                const ScIcon = sc.icon;
                const locked = sc.isDriver && (mustPayBeforeUse || isShipperExpired);
                return (
                  <Link
                    key={sc.key}
                    to={sc.to}
                    onClick={(e) => handleShortcutClick(e, sc)}
                    style={{
                      padding: "4px 10px",
                      borderRadius: 999,
                      background: sc.bg,
                      color: "#ffffff",
                      fontSize: 11,
                      fontWeight: 800,
                      textDecoration: "none",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 4,
                      flexShrink: 0,
                      whiteSpace: "nowrap",
                    }}
                  >
                    <ScIcon size={12} />
                    <span>{sc.label}</span>
                    {locked && (
                      <span
                        style={{
                          fontSize: 9,
                          background: "#fde047",
                          color: "#0f172a",
                          padding: "1px 4px",
                          borderRadius: 4,
                          fontWeight: 900,
                        }}
                      >
                        ชำระก่อน
                      </span>
                    )}
                  </Link>
                );
              })}

              {/* TODO [FUTURE]: เพิ่มปุ่มลัด "กองรถ / เพิ่มรถหลายคัน" เฉพาะผู้ที่ชำระคันแรกและเปิดใช้งาน ACTIVE แล้ว */}
            </div>
          )}

          {/* แถบเมนูหลักกระจกเข้ม อ่านชัด 100% */}
          <div
            style={{
              background: "rgba(15, 23, 42, 0.95)",
              border: "1px solid rgba(148, 163, 184, 0.4)",
              backdropFilter: "blur(20px)",
              WebkitBackdropFilter: "blur(20px)",
              borderRadius: 16,
              boxShadow: "0 12px 32px rgba(2, 6, 23, 0.55)",
              padding: "6px 8px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-around",
            }}
          >
            {BASE_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                location.pathname === item.path ||
                (item.path !== "/dashboard" && location.pathname.startsWith(item.path));

              return (
                <Link
                  key={item.path}
                  to={item.path}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    flex: 1,
                    padding: "2px 0",
                    gap: 3,
                    textDecoration: "none",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: 40,
                      height: 32,
                      borderRadius: 12,
                      background: isActive ? item.activeGradient : "rgba(30, 41, 59, 0.85)",
                      color: isActive ? "#ffffff" : "#e2e8f0",
                      transform: isActive ? "translateY(-2px)" : "none",
                      transition: "all 0.2s ease",
                      position: "relative",
                    }}
                  >
                    <Icon size={19} strokeWidth={isActive ? 2.4 : 2} />
                    {/* TODO [FUTURE]: วางจุดแจ้งเตือน (Notification Dot / Count Badge) ต่อเมนู */}
                  </div>
                  <span
                    style={{
                      fontSize: 11,
                      lineHeight: 1.15,
                      color: isActive ? item.activeColor : "#e2e8f0",
                      fontWeight: isActive ? 800 : 600,
                    }}
                  >
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </nav>
    </>
  );
};

export default BottomNavbar;