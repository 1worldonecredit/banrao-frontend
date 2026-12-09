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
    activeBg: "from-emerald-500 to-teal-500",
    activeText: "text-emerald-300",
    shadow: "shadow-emerald-500/35",
    // TODO [FUTURE]: รองรับ badge แจ้งเตือนภาพรวมรายวัน / ข้อความสำคัญ
  },
  {
    path: "/wallet",
    label: "กระเป๋าเงิน",
    icon: Wallet,
    activeBg: "from-sky-500 to-blue-500",
    activeText: "text-sky-300",
    shadow: "shadow-sky-500/35",
    // TODO [FUTURE]: แสดง badge ยอดรอโอน / สถานะสลิป หรือแจ้งเตือนยอดเงินประกันไม่พอ
  },
  {
    path: "/media",
    label: "วีดีโอ",
    icon: PlaySquare,
    activeBg: "from-rose-500 to-pink-500",
    activeText: "text-rose-300",
    shadow: "shadow-rose-500/35",
    // TODO [FUTURE]: แสดงจุดแจ้งเตือนคลิปแนะนำ/ประกาศใหม่จากระบบ
  },
  {
    path: "/chat",
    label: "แชท",
    icon: MessageCircle,
    activeBg: "from-teal-500 to-emerald-500",
    activeText: "text-teal-300",
    shadow: "shadow-teal-500/35",
    // TODO [FUTURE]: เชื่อมจำนวนข้อความที่ยังไม่อ่าน (unreadCount) แบบเรียลไทม์
  },
  {
    path: "/shop",
    label: "ร้านค้า",
    icon: Store,
    activeBg: "from-amber-500 to-orange-500",
    activeText: "text-amber-300",
    shadow: "shadow-amber-500/35",
    // TODO [FUTURE]: เชื่อมปุ่มลัดหลังบ้านร้านค้า / ออเดอร์ใหม่เมื่อผู้ใช้เป็นเจ้าของร้าน
  },
];

// ดึง account_id จาก localStorage ให้ยืดหยุ่นตามโครงสร้างโปรเจกต์
function resolveCurrentAccountId() {
  try {
    const direct =
      localStorage.getItem("account_id") ||
      localStorage.getItem("banrao_account_id") ||
      "";
    if (direct) return direct;

    const rawUser =
      localStorage.getItem("user") ||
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

// ตัวช่วยเสียง AI Cyrus (รองรับ Web Speech API ภาษาไทยและพร้อมเชื่อมเสียงสังเคราะห์/ไฟล์เสียง AI Cyrus ในอนาคต)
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

  // สร้างปุ่มเมนูเฉพาะบทบาทและธุรกิจที่ผู้ใช้มีจริง (ไม่มีอะไรที่ผ่านลงทะเบียนจะไม่แสดง)
  const roleShortcuts = useMemo(() => {
    const list = [];

    if (hasFoodDelivery) {
      list.push({
        key: "FOOD_DELIVERY",
        label: "ส่งอาหาร",
        to: "/shipper-jobs?category=FOOD_DELIVERY",
        isDriver: true,
        badgeBg: "bg-emerald-600/90 hover:bg-emerald-500 text-white border-emerald-400/50",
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
        badgeBg: "bg-sky-600/90 hover:bg-sky-500 text-white border-sky-400/50",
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
        badgeBg: "bg-indigo-600/90 hover:bg-indigo-500 text-white border-indigo-400/50",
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
        badgeBg: "bg-amber-600/90 hover:bg-amber-500 text-white border-amber-400/50",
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
        badgeBg: "bg-violet-600/90 hover:bg-violet-500 text-white border-violet-400/50",
        icon: Building,
        // TODO [FUTURE]: เชื่อมจำนวนห้องว่าง / การเช็กอินวันนี้
      });
    }

    return list;
  }, [hasFoodDelivery, hasPassenger, hasFreight, hasShopOwner, hasHotelOwner]);

  // ข้อความแจ้งเตือนสำคัญ (บังคับชำระเงินก่อนใช้งาน / เอกสารไม่ผ่าน / ใกล้หมดอายุ 1 ปี)
  const alertBanner = useMemo(() => {
    if (!profileState?.shipper) return null;

    if (approvalStatus === "NEEDS_REVISION") {
      return {
        tone: "bg-rose-950/95 border-rose-500/70 text-rose-100",
        text: "เอกสารขับรถไม่ผ่านการตรวจสอบ • กดเพื่อแก้ไขและส่งตรวจใหม่",
        actionLabel: "ไปหน้าแก้ไข",
        target: "/shipper-register?mode=revise",
        cyrusMsg:
          "เอกสารสมัครขับรถมีจุดที่ต้องแก้ไขครับ กดปุ่มไปหน้าแก้ไขเพื่อตรวจและส่งข้อมูลใหม่ได้เลยครับ",
      };
    }

    if (mustPayBeforeUse || approvalStatus === "APPROVED_WAITING_PAYMENT") {
      return {
        tone: "bg-amber-950/95 border-amber-400/75 text-amber-100",
        text: "อนุมัติแล้ว! ต้องชำระค่าบริการสำหรับรถคันแรกก่อนใช้งานเมนูขั้นถัดไป (รับชุดอุปกรณ์ + อายุ 1 ปี)",
        actionLabel: "ชำระเงินเลย",
        target: "/shipper-register?step=payment",
        cyrusMsg:
          "เอกสารผ่านการอนุมัติแล้วครับ ต้องชำระค่าบริการสำหรับรถคันแรกก่อนจึงจะใช้งานเมนูขับรถขั้นถัดไปได้ครับ โดยจะได้รับชุดอุปกรณ์และเริ่มนับอายุการใช้งาน 1 ปีครับ",
      };
    }

    if (isShipperExpired) {
      return {
        tone: "bg-rose-950/95 border-rose-500/75 text-rose-100",
        text: "ครบกำหนดอายุการใช้งาน 1 ปีแล้ว • กรุณาต่ออายุก่อนรับงานขั้นถัดไป",
        actionLabel: "ต่ออายุ 1 ปี",
        target: "/shipper-register?step=renew",
        cyrusMsg:
          "อายุการใช้งานรอบ 1 ปีครบกำหนดแล้วครับ กดปุ่มต่ออายุเพื่อใช้งานระบบรับงานต่อได้เลยครับ",
      };
    }

    if (isExpiringSoon && typeof daysRemaining === "number") {
      return {
        tone: "bg-amber-950/90 border-amber-400/60 text-amber-100",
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

  // กฎ Hard-Lock: หากยังไม่ชำระค่าบริการคันแรกหรือหมดอายุ ห้ามเข้าหน้างานขับรถขั้นถัดไป ให้บังคับเปิดหน้าชำระเงินทันที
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
        className="fixed bottom-0 left-0 right-0 z-40 px-2 pb-2 pt-1 pointer-events-none"
      >
        <div className="max-w-xl mx-auto pointer-events-auto flex flex-col gap-1.5">
          {/* แถบแจ้งเตือนสำคัญ (บังคับชำระเงินก่อนใช้งาน / เอกสารไม่ผ่าน / ใกล้หมดอายุ 1 ปี) */}
          {alertBanner && (
            <div
              className={`backdrop-blur-xl border rounded-xl px-3 py-2 shadow-lg flex items-center justify-between gap-2 ${alertBanner.tone}`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <AlertCircle size={16} className="shrink-0 text-amber-300" />
                <span className="text-[11px] font-bold leading-snug truncate">
                  {alertBanner.text}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => speakCyrus(alertBanner.cyrusMsg)}
                  title="ให้ AI Cyrus อ่านคำแนะนำ"
                  className="px-2 py-1 rounded-lg bg-slate-900/90 hover:bg-slate-800 text-emerald-300 border border-emerald-500/40 text-[10px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Volume2 size={12} /> Cyrus
                </button>
                <button
                  type="button"
                  onClick={() => {
                    speakCyrus(alertBanner.cyrusMsg);
                    navigate(alertBanner.target);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-black cursor-pointer"
                >
                  {alertBanner.actionLabel}
                </button>
              </div>
            </div>
          )}

          {/* แถบปุ่มลัดตามบทบาท/ธุรกิจที่มีจริงเท่านั้น (ไม่มีอะไรที่ผ่านลงทะเบียนจะไม่แสดง) */}
          {roleShortcuts.length > 0 && (
            <div className="bg-slate-950/90 backdrop-blur-xl border border-slate-700/80 rounded-xl px-2.5 py-1.5 shadow-lg flex items-center gap-1.5 overflow-x-auto">
              <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider shrink-0 mr-0.5">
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
                    className={`px-2.5 py-1 rounded-full border text-[11px] font-extrabold no-underline inline-flex items-center gap-1 shrink-0 transition-all ${sc.badgeBg} ${
                      locked ? "opacity-85 ring-1 ring-amber-300/80" : ""
                    }`}
                  >
                    <ScIcon size={12} />
                    <span>{sc.label}</span>
                    {locked && (
                      <span className="text-[9px] bg-amber-300 text-slate-950 px-1 rounded font-black">
                        ชำระก่อน
                      </span>
                    )}
                  </Link>
                );
              })}

              {/* TODO [FUTURE]: เพิ่มปุ่มลัด "กองรถ / เพิ่มรถหลายคัน" เฉพาะผู้ที่ชำระคันแรกและเปิดใช้งาน ACTIVE แล้ว */}
            </div>
          )}

          {/* แถบเมนูหลักสไตล์กระจกเข้ม (Dark Frosted Glass) */}
          <div className="bg-slate-900/92 backdrop-blur-2xl border border-slate-700/85 rounded-2xl shadow-[0_10px_34px_rgba(2,6,23,0.55)] px-2 py-1.5 flex items-center justify-around">
            {BASE_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                location.pathname === item.path ||
                (item.path !== "/dashboard" && location.pathname.startsWith(item.path));

              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className="flex flex-col items-center justify-center flex-1 py-0.5 gap-0.5 no-underline group transition-all duration-200 active:scale-95"
                >
                  <div
                    className={`relative flex items-center justify-center w-10 h-8 rounded-xl transition-all duration-200 ${
                      isActive
                        ? `bg-gradient-to-tr ${item.activeBg} text-white shadow-md ${item.shadow} -translate-y-0.5`
                        : "text-slate-300 group-hover:bg-slate-800/90 group-hover:text-white"
                    }`}
                  >
                    <Icon size={19} strokeWidth={isActive ? 2.4 : 2} />
                    {/* TODO [FUTURE]: วางจุดแจ้งเตือน (Notification Dot / Count Badge) ต่อเมนู */}
                  </div>
                  <span
                    className={`text-[11px] leading-tight transition-colors ${
                      isActive
                        ? `${item.activeText} font-extrabold`
                        : "text-slate-300 font-semibold group-hover:text-white"
                    }`}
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