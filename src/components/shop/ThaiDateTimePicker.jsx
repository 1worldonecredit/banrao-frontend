import React, { useState, useEffect, useMemo } from "react";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";

const THAI_MONTHS = [
  "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
  "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม",
];

const THAI_DAYS_SHORT = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];

const THAI_24H_TIMES = Array.from({ length: 24 }, (_, h) => {
  const hh = String(h).padStart(2, "0");
  return `${hh}:00`;
});

export default function ThaiDateTimePicker({
  value = "",
  onChange,
  placeholder = "เลือกวัน/เดือน/ปี (พ.ศ.)",
  yearsBack = 25,
}) {
  const [open, setOpen] = useState(false);

  const parsedInitial = useMemo(() => {
    if (value) {
      const [y, m, d] = String(value).slice(0, 10).split("-").map(Number);
      if (y && m && d) {
        return { year: y, month: m - 1, day: d };
      }
    }
    const now = new Date();
    return {
      year: now.getFullYear(),
      month: now.getMonth(),
      day: now.getDate(),
    };
  }, [value]);

  const [viewYear, setViewYear] = useState(parsedInitial.year);
  const [viewMonth, setViewMonth] = useState(parsedInitial.month);
  const [selectedDay, setSelectedDay] = useState(parsedInitial.day);
  const [selectedTime, setSelectedTime] = useState("12:00");

  useEffect(() => {
    setViewYear(parsedInitial.year);
    setViewMonth(parsedInitial.month);
    setSelectedDay(parsedInitial.day);
  }, [parsedInitial.year, parsedInitial.month, parsedInitial.day]);

  // รายการปี ค.ศ. (แสดงเป็น พ.ศ.) ย้อนหลังตาม yearsBack (ค่าเริ่มต้น 25 ปี) และเผื่ออนาคต 25 ปี
  const yearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const maxYear = currentYear + 25;
    const minYear = currentYear - yearsBack;
    const list = [];
    for (let y = maxYear; y >= minYear; y -= 1) {
      list.push({ adYear: y, beYear: y + 543 });
    }
    return list;
  }, [yearsBack]);

  const daysInMonth = useMemo(() => {
    return new Date(viewYear, viewMonth + 1, 0).getDate();
  }, [viewYear, viewMonth]);

  const firstDayOffset = useMemo(() => {
    return new Date(viewYear, viewMonth, 1).getDay();
  }, [viewYear, viewMonth]);

  const formattedDisplay = useMemo(() => {
    if (!value) return "";
    const [y, m, d] = String(value).slice(0, 10).split("-").map(Number);
    if (!y || !m || !d) return value;
    return `${d} ${THAI_MONTHS[m - 1] || ""} พ.ศ. ${y + 543}`;
  }, [value]);

  const handleConfirm = () => {
    const safeDay = Math.min(selectedDay || 1, daysInMonth);
    const mm = String(viewMonth + 1).padStart(2, "0");
    const dd = String(safeDay).padStart(2, "0");
    onChange?.(`${viewYear}-${mm}-${dd}`);
    setOpen(false);
  };

  const handleClear = () => {
    onChange?.("");
    setOpen(false);
  };

  const stepMonth = (delta) => {
    const d = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  return (
    <div className="relative w-full">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-left text-xs font-bold text-slate-800 hover:border-emerald-500"
      >
        <span className="flex items-center gap-2 truncate">
          <Calendar size={14} className="text-emerald-600 shrink-0" />
          <span className={formattedDisplay ? "text-slate-900" : "text-slate-400"}>
            {formattedDisplay || placeholder}
          </span>
        </span>
        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-extrabold text-slate-600 shrink-0">
          พ.ศ.
        </span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-4 shadow-2xl border border-slate-200 space-y-3 text-xs text-slate-800">
            {/* แถบเลือก เดือนไทย + ปี พ.ศ. (ย้อนหลังได้ 25 ปี) */}
            <div className="flex items-center justify-between gap-1.5">
              <button
                type="button"
                onClick={() => stepMonth(-1)}
                className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100"
                title="เดือนก่อนหน้า"
              >
                <ChevronLeft size={15} />
              </button>

              <div className="flex items-center gap-1.5 flex-1 justify-center">
                <select
                  value={viewMonth}
                  onChange={(e) => setViewMonth(Number(e.target.value))}
                  className="rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-black text-slate-900"
                >
                  {THAI_MONTHS.map((mName, idx) => (
                    <option key={mName} value={idx}>
                      {mName}
                    </option>
                  ))}
                </select>

                <select
                  value={viewYear}
                  onChange={(e) => setViewYear(Number(e.target.value))}
                  className="rounded-xl border border-emerald-400 bg-emerald-50 px-2.5 py-1.5 text-xs font-black text-emerald-900"
                >
                  {yearOptions.map((opt) => (
                    <option key={opt.adYear} value={opt.adYear}>
                      พ.ศ. {opt.beYear}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => stepMonth(1)}
                className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100"
                title="เดือนถัดไป"
              >
                <ChevronRight size={15} />
              </button>
            </div>

            {/* หัวตารางวัน อา. - ส. */}
            <div className="grid grid-cols-7 gap-1 text-center font-extrabold text-slate-500">
              {THAI_DAYS_SHORT.map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            {/* ตารางวันที่ */}
            <div className="grid grid-cols-7 gap-1 text-center">
              {Array.from({ length: firstDayOffset }).map((_, i) => (
                <div key={`sp-${i}`} />
              ))}
              {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((dayNum) => {
                const active = selectedDay === dayNum;
                return (
                  <button
                    key={dayNum}
                    type="button"
                    onClick={() => setSelectedDay(dayNum)}
                    className={`py-2 rounded-xl text-xs font-bold transition ${
                      active
                        ? "bg-rose-100 text-rose-700 ring-2 ring-rose-400 font-black"
                        : "hover:bg-slate-100 text-slate-800"
                    }`}
                  >
                    {dayNum}
                  </button>
                );
              })}
            </div>

            {/* แถบเวลาอ้างอิง */}
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
              <span className="font-bold text-slate-600">เวลา (24 ชม.):</span>
              <select
                value={selectedTime}
                onChange={(e) => setSelectedTime(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900"
              >
                {THAI_24H_TIMES.map((t) => (
                  <option key={t} value={t}>
                    {t} น.
                  </option>
                ))}
              </select>
            </div>

            {/* ปุ่มล่าง */}
            <div className="pt-2 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleClear}
                className="px-3 py-2 rounded-xl bg-slate-100 text-slate-600 font-bold hover:bg-slate-200"
              >
                ล้างค่า
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-slate-700 font-bold hover:bg-slate-50"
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