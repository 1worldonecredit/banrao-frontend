import React, { useEffect, useState } from "react";
import { Clock, Flame } from "lucide-react";

const PROMO_LABELS = {
  BUY_1_GET_1: "ซื้อ 1 แถม 1",
  FREE_SHIPPING: "ฟรีจัดส่ง",
  MIN_SPEND: "โปรซื้อครบขั้นต่ำ",
};

export default function ThaiPromoCountdown({
  promoType,
  promoMinSpend,
  promoStartAt,
  promoEndAt,
  compact = false,
}) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (!promoEndAt || promoType === "NONE") return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [promoEndAt, promoType]);

  if (!promoType || promoType === "NONE") return null;

  const startMs = promoStartAt ? new Date(promoStartAt).getTime() : 0;
  const endMs = promoEndAt ? new Date(promoEndAt).getTime() : 0;

  // ถ้าหมดเวลาแล้วไม่แสดง
  if (endMs && now > endMs) return null;

  const isWaiting = startMs && now < startMs;
  const targetMs = isWaiting ? startMs : endMs;
  const diffSec = targetMs ? Math.max(0, Math.floor((targetMs - now) / 1000)) : 0;

  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;

  const pad = (n) => String(n).padStart(2, "0");
  const timeText = targetMs
    ? days > 0
      ? `${days} วัน ${pad(hours)}:${pad(mins)}:${pad(secs)} น.`
      : `${pad(hours)}:${pad(mins)}:${pad(secs)} น.`
    : "";

  const label =
    promoType === "MIN_SPEND" && Number(promoMinSpend) > 0
      ? `ซื้อครบ ฿${Number(promoMinSpend).toLocaleString()}`
      : PROMO_LABELS[promoType] || "โปรโมชั่น";

  return (
    <div
      className={`inline-flex flex-wrap items-center gap-1 rounded-lg bg-gradient-to-r from-rose-600 to-orange-500 text-white font-bold shadow-xs ${
        compact ? "px-1.5 py-0.5 text-[9.5px]" : "px-2 py-1 text-[11px]"
      }`}
    >
      <Flame size={compact ? 10 : 12} className="shrink-0 fill-amber-300 text-amber-300" />
      <span>{label}</span>
      {timeText && (
        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-black/25 font-mono">
          <Clock size={compact ? 9 : 11} />
          {isWaiting ? `เริ่มใน ${timeText}` : `เหลือ ${timeText}`}
        </span>
      )}
    </div>
  );
}