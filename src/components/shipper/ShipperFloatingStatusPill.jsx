import React from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  CreditCard,
  Clock,
  CheckCircle2,
  Volume2,
} from "lucide-react";

export default function ShipperFloatingStatusPill({ profileState, speakCyrus }) {
  const navigate = useNavigate();
  if (!profileState?.shipper) return null;

  const { shipper, subscription } = profileState;
  const status = shipper.approval_status;
  const daysLeft = subscription?.days_remaining;
  const warnExpiry = subscription?.is_expiring_soon || subscription?.is_expired;

  let label = "สถานะ Shipper";
  let targetPath = "/shipper-register";
  let bg = "#0369a1";
  let border = "#bae6fd";
  let Icon = Clock;
  let cyrusMsg = "ขณะนี้เอกสารสมัครบ้านเรา Shipper ของคุณอยู่ระหว่างการตรวจสอบโดยเจ้าหน้าที่ครับ";

  if (status === "NEEDS_REVISION") {
    label = "เอกสารไม่ผ่าน • กดแก้ไข";
    targetPath = "/shipper-register?mode=revise";
    bg = "#dc2626";
    border = "#fecaca";
    Icon = AlertTriangle;
    cyrusMsg =
      "มีรายการเอกสารที่ต้องแก้ไขครับ กดที่ปุ่มแจ้งเตือนเพื่อเข้าไปแก้ไขจุดที่เจ้าหน้าที่แจ้งได้เลยครับ";
  } else if (subscription?.must_pay_before_use || status === "APPROVED_WAITING_PAYMENT") {
    label = "อนุมัติแล้ว • ชำระค่าบริการ";
    targetPath = "/shipper-register?step=payment";
    bg = "#d97706";
    border = "#fde68a";
    Icon = CreditCard;
    cyrusMsg =
      "เอกสารผ่านการอนุมัติแล้วครับ กรุณาชำระค่าบริการสำหรับรถคันแรก เพื่อรับชุดอุปกรณ์และเปิดใช้งานอายุ 1 ปีครับ";
  } else if (status === "ACTIVE") {
    if (subscription?.is_expired) {
      label = "หมดอายุ 1 ปี • กดต่ออายุ";
      targetPath = "/shipper-register?step=renew";
      bg = "#b45309";
      border = "#fde68a";
      Icon = AlertTriangle;
      cyrusMsg =
        "อายุการใช้งานรอบ 1 ปีของคุณครบกำหนดแล้วครับ กดปุ่มเพื่อต่ออายุการใช้งานและรับงานต่อได้เลยครับ";
    } else if (warnExpiry) {
      label = `ใกล้หมดอายุ • เหลือ ${daysLeft} วัน`;
      targetPath = "/shipper-register?step=renew";
      bg = "#b45309";
      border = "#fde68a";
      Icon = Clock;
      cyrusMsg = `อายุการใช้งานระบบบ้านเรา Shipper ของคุณเหลืออีก ${daysLeft} วัน แนะนำให้ต่ออายุล่วงหน้าเพื่อไม่ให้การรับงานสะดุดครับ`;
    } else {
      label =
        typeof daysLeft === "number"
          ? `ใช้งานได้ • เหลือ ${daysLeft} วัน`
          : "เปิดใช้งานแล้ว • พร้อมรับงาน";
      targetPath = "/shipper-jobs";
      bg = "#059669";
      border = "#6ee7b7";
      Icon = CheckCircle2;
      cyrusMsg =
        typeof daysLeft === "number"
          ? `ระบบบ้านเรา Shipper เปิดใช้งานเรียบร้อยแล้วครับ อายุการใช้งานคงเหลืออีก ${daysLeft} วัน สามารถเข้าสู่ระบบรับงานและจัดการกองรถได้เลยครับ`
          : "ระบบบ้านเรา Shipper เปิดใช้งานเรียบร้อยแล้วครับ พร้อมรับงานและจัดการกองรถได้เลยครับ";
    }
  }

  return (
    <div
      style={{
        position: "fixed",
        right: 14,
        bottom: 84,
        zIndex: 45,
        display: "flex",
        alignItems: "center",
        gap: 6,
      }}
    >
      {typeof speakCyrus === "function" && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            speakCyrus(cyrusMsg);
          }}
          title="ให้ AI Cyrus แนะนำสถานะนี้"
          style={{
            width: 36,
            height: 36,
            borderRadius: "50%",
            border: "2px solid #34d399",
            background: "#0f172a",
            color: "#34d399",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            boxShadow: "0 6px 16px rgba(15,23,42,0.35)",
          }}
        >
          <Volume2 size={15} />
        </button>
      )}

      <button
        type="button"
        onClick={() => navigate(targetPath)}
        style={{
          padding: "9px 14px",
          borderRadius: 999,
          border: `2px solid ${border}`,
          background: bg,
          color: "#ffffff",
          fontSize: 12,
          fontWeight: 900,
          boxShadow: "0 8px 20px rgba(15,23,42,0.28)",
          cursor: "pointer",
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
        }}
      >
        <Icon size={15} />
        <span>{label}</span>
      </button>
    </div>
  );
}