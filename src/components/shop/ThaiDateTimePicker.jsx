import React, { useState, useEffect } from "react";

const THAI_MONTHS = [
  "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
  "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม",
];

const THAI_WEEKDAYS_SHORT = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];

const THAI_24H_TIMES = Array.from({ length: 48 }, (_, i) => {
  const h = String(Math.floor(i / 2)).padStart(2, "0");
  const m = i % 2 === 0 ? "00" : "30";
  return `${h}:${m}`;
});

function splitDateTimeValue(val) {
  if (!val) {
    const now = new Date();
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Bangkok",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(now);
    const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    const rawMin = Number(map.minute || 0);
    const snappedMin = rawMin < 15 ? "00" : rawMin < 45 ? "30" : "00";
    const snappedHour =
      rawMin >= 45
        ? String((Number(map.hour || 0) + 1) % 24).padStart(2, "0")
        : String(map.hour || "00").padStart(2, "0");
    return {
      dateStr: `${map.year}-${map.month}-${map.day}`,
      timeStr: `${snappedHour}:${snappedMin}`,
    };
  }
  const [dPart, tPart] = String(val).split("T");
  const hm = (tPart || "12:00").slice(0, 5);
  return {
    dateStr: dPart,
    timeStr: THAI_24H_TIMES.includes(hm) ? hm : "12:00",
  };
}

function formatThaiDateTimeBadge(val) {
  if (!val) return "เลือกวันและเวลา (พ.ศ. / 24 ชม.)";
  const { dateStr, timeStr } = splitDateTimeValue(val);
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return val;
  return `${d} ${THAI_MONTHS[m - 1]} พ.ศ. ${y + 543} เวลา ${timeStr} น.`;
}

export default function ThaiDateTimePicker({ value, onChange, placeholder }) {
  const [open, setOpen] = useState(false);
  const current = splitDateTimeValue(value);
  const [curYear, curMonth] = current.dateStr.split("-").map(Number);

  const [viewYear, setViewYear] = useState(curYear || 2026);
  const [viewMonth, setViewMonth] = useState((curMonth || 12) - 1);
  const [selectedDate, setSelectedDate] = useState(current.dateStr);
  const [selectedTime, setSelectedTime] = useState(current.timeStr);

  useEffect(() => {
    const p = splitDateTimeValue(value);
    const [y, m] = p.dateStr.split("-").map(Number);
    if (y && m) {
      setViewYear(y);
      setViewMonth(m - 1);
    }
    setSelectedDate(p.dateStr);
    setSelectedTime(p.timeStr);
  }, [value]);

  const firstDayOfWeek = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();

  const shiftMonth = (delta) => {
    const d = new Date(Date.UTC(viewYear, viewMonth + delta, 1));
    setViewYear(d.getUTCFullYear());
    setViewMonth(d.getUTCMonth());
  };

  const handleConfirm = () => {
    onChange(`${selectedDate}T${selectedTime}`);
    setOpen(false);
  };

  const handleClear = () => {
    onChange("");
    setOpen(false);
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-left text-xs font-bold text-slate-800 flex items-center justify-between gap-1.5 hover:border-rose-400"
      >
        <span className={value ? "text-slate-900 truncate" : "text-slate-400 truncate"}>
          {value ? formatThaiDateTimeBadge(value) : placeholder || "เลือกวันและเวลาแบบไทย"}
        </span>
        <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 font-extrabold shrink-0">
          พ.ศ.
        </span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[170] bg-black/50 flex items-end sm:items-center justify-center p-2"
          onClick={() => setOpen(false)}
        >
          <div
            className="bg-white w-full max-w-sm rounded-2xl border border-slate-200 shadow-2xl p-3.5 space-y-3 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 font-black text-slate-700"
              >
                ‹
              </button>
              <div className="font-black text-slate-900 text-sm">
                {THAI_MONTHS[viewMonth]} พ.ศ. {viewYear + 543}
              </div>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 font-black text-slate-700"
              >
                ›
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-extrabold text-slate-500">
              {THAI_WEEKDAYS_SHORT.map((w) => (
                <div key={w} className="py-1">{w}</div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1 text-center">
              {Array.from({ length: firstDayOfWeek }).map((_, idx) => (
                <div key={`empty-${idx}`} />
              ))}
              {Array.from({ length: daysInMonth }, (_, idx) => {
                const dayNum = idx + 1;
                const ymd = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(
                  dayNum
                ).padStart(2, "0")}`;
                const isPicked = selectedDate === ymd;
                return (
                  <button
                    key={ymd}
                    type="button"
                    onClick={() => setSelectedDate(ymd)}
                    className={`py-1.5 rounded-xl font-bold text-xs transition ${
                      isPicked
                        ? "bg-rose-600 text-white shadow-xs"
                        : "text-slate-800 hover:bg-rose-50"
                    }`}
                  >
                    {dayNum}
                  </button>
                );
              })}
            </div>

            <div className="pt-1 border-t border-slate-100 flex items-center justify-between gap-2">
              <span className="font-bold text-slate-700">เวลา (24 ชม.):</span>
              <select
                value={selectedTime}
                onChange={(e) => setSelectedTime(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white font-bold text-slate-900"
              >
                {THAI_24H_TIMES.map((t) => (
                  <option key={t} value={t}>{t} น.</option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={handleClear}
                className="px-3 py-2 rounded-xl bg-slate-100 text-slate-600 font-bold hover:bg-slate-200"
              >
                ล้างค่า
              </button>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-slate-700 font-bold"
                >
                  ปิด
                </button>
                <button
                  type="button"
                  onClick={handleConfirm}
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-extrabold hover:bg-emerald-700"
                >
                  ยืนยันวัน-เวลา
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}