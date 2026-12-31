import React, { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  CreditCard,
  Clock,
  CheckCircle2,
  Volume2,
  GripVertical,
} from "lucide-react";

const POS_STORAGE_KEY = "banrao_shipper_pill_pos_v1";
const DEFAULT_POS = { right: 12, bottom: 156 };

function loadSavedPos() {
  try {
    const raw = localStorage.getItem(POS_STORAGE_KEY);
    if (!raw) return DEFAULT_POS;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.right === "number" && typeof parsed?.bottom === "number") {
      return parsed;
    }
  } catch {
    // ignore
  }
  return DEFAULT_POS;
}

export default function ShipperFloatingStatusPill({ profileState, speakCyrus }) {
  const navigate = useNavigate();
  const pillRef = useRef(null);
  const dragRef = useRef({
    dragging: false,
    moved: false,
    startX: 0,
    startY: 0,
    startRight: DEFAULT_POS.right,
    startBottom: DEFAULT_POS.bottom,
  });

  const [pos, setPos] = useState(loadSavedPos);
  const [isDragging, setIsDragging] = useState(false);

  // ป้องกันปุ่มหลุดออกนอกขอบจอเมื่อย่อ/ขยายหน้าต่างหรือหมุนจอมือถือ
  useEffect(() => {
    const clampToViewport = () => {
      const el = pillRef.current;
      const w = el ? el.offsetWidth : 240;
      const h = el ? el.offsetHeight : 44;
      setPos((prev) => {
        const maxRight = Math.max(8, window.innerWidth - w - 8);
        const maxBottom = Math.max(8, window.innerHeight - h - 8);
        return {
          right: Math.min(Math.max(8, prev.right), maxRight),
          bottom: Math.min(Math.max(8, prev.bottom), maxBottom),
        };
      });
    };
    clampToViewport();
    window.addEventListener("resize", clampToViewport);
    return () => window.removeEventListener("resize", clampToViewport);
  }, []);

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

  const handlePointerDown = (e) => {
    dragRef.current = {
      dragging: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      startRight: pos.right,
      startBottom: pos.bottom,
    };
    setIsDragging(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current.dragging) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;

    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
      dragRef.current.moved = true;
    }
    if (!dragRef.current.moved) return;

    const el = pillRef.current;
    const w = el ? el.offsetWidth : 240;
    const h = el ? el.offsetHeight : 44;
    const maxRight = Math.max(8, window.innerWidth - w - 8);
    const maxBottom = Math.max(8, window.innerHeight - h - 8);

    const nextRight = Math.min(Math.max(8, dragRef.current.startRight - dx), maxRight);
    const nextBottom = Math.min(Math.max(8, dragRef.current.startBottom - dy), maxBottom);

    setPos({ right: nextRight, bottom: nextBottom });
  };

  const handlePointerUp = (e) => {
    if (!dragRef.current.dragging) return;
    dragRef.current.dragging = false;
    setIsDragging(false);
    e.currentTarget.releasePointerCapture?.(e.pointerId);

    if (dragRef.current.moved) {
      try {
        localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(pos));
      } catch {
        // ignore
      }
      setTimeout(() => {
        dragRef.current.moved = false;
      }, 60);
    }
  };
    // ซ่อนปุ่มลอยวันใช้งานเมื่ออยู่ในหน้าแชท
  if (window.location.pathname.startsWith('/chat')) return null;


  return (
    <div
      ref={pillRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      style={{
        position: "fixed",
        right: pos.right,
        bottom: pos.bottom,
        zIndex: 45,
        display: "flex",
        alignItems: "center",
        gap: 6,
        touchAction: "none",
        userSelect: "none",
        cursor: isDragging ? "grabbing" : "grab",
      }}
    >
      {typeof speakCyrus === "function" && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (dragRef.current.moved) return;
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
        onClick={() => {
          if (dragRef.current.moved) return;
          navigate(targetPath);
        }}
        style={{
          padding: "8px 12px",
          borderRadius: 999,
          border: `2px solid ${border}`,
          background: bg,
          color: "#ffffff",
          fontSize: 12,
          fontWeight: 900,
          boxShadow: "0 8px 20px rgba(15,23,42,0.28)",
          cursor: isDragging ? "grabbing" : "pointer",
          display: "inline-flex",
          alignItems: "center",
          gap: 5,
        }}
      >
        <GripVertical size={13} style={{ opacity: 0.75 }} />
        <Icon size={15} />
        <span>{label}</span>
      </button>
    </div>
  );
}