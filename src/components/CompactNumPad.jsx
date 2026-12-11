import React, { useEffect } from "react";
import { Delete } from "lucide-react";

export default function CompactNumPad({
  value = "",
  onChange,
  maxLength = 6,
  mask = true,
  disabled = false,
}) {
  const digits = String(value || "").replace(/\D/g, "").slice(0, maxLength);

  const handlePress = (num) => {
    if (disabled || digits.length >= maxLength) return;
    onChange?.(digits + String(num));
  };

  const handleBackspace = () => {
    if (disabled || digits.length === 0) return;
    onChange?.(digits.slice(0, -1));
  };

  const handleClear = () => {
    if (disabled) return;
    onChange?.("");
  };

  // รองรับการกดตัวเลขบนคีย์บอร์ดคอมพิวเตอร์ด้วย โดยไม่เด้งคีย์บอร์ดมือถือ
  useEffect(() => {
    const onKeyDown = (e) => {
      if (disabled) return;
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        if (digits.length < maxLength) {
          onChange?.(digits + e.key);
        }
      } else if (e.key === "Backspace") {
        e.preventDefault();
        if (digits.length > 0) {
          onChange?.(digits.slice(0, -1));
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [digits, maxLength, disabled, onChange]);

  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

  return (
    <div className="space-y-2 select-none">
      {/* ช่องแสดงจุด PIN / ตัวเลข 6 หลัก */}
      <div className="flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-xl bg-slate-50 border border-slate-200">
        {Array.from({ length: maxLength }).map((_, idx) => {
          const char = digits[idx];
          const filled = Boolean(char);
          return (
            <div
              key={idx}
              className={`w-7 h-7 rounded-lg flex items-center justify-center font-black text-xs border transition ${
                filled
                  ? "bg-emerald-50 border-emerald-500 text-slate-900"
                  : "bg-white border-slate-300 text-slate-300"
              }`}
            >
              {filled ? (mask ? "●" : char) : ""}
            </div>
          );
        })}
      </div>

      {/* แป้นกดตัวเลขขนาดเล็กกะทัดรัด */}
      <div className="grid grid-cols-3 gap-1">
        {keys.map((k) => (
          <button
            key={k}
            type="button"
            disabled={disabled}
            onClick={() => handlePress(k)}
            className="h-8 rounded-lg bg-slate-100 hover:bg-slate-200 active:bg-emerald-100 active:text-emerald-800 text-slate-900 font-black text-sm transition disabled:opacity-40"
          >
            {k}
          </button>
        ))}
        <button
          type="button"
          disabled={disabled || digits.length === 0}
          onClick={handleClear}
          className="h-8 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold text-[11px] transition disabled:opacity-40"
        >
          ล้าง
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => handlePress("0")}
          className="h-8 rounded-lg bg-slate-100 hover:bg-slate-200 active:bg-emerald-100 active:text-emerald-800 text-slate-900 font-black text-sm transition disabled:opacity-40"
        >
          0
        </button>
        <button
          type="button"
          disabled={disabled || digits.length === 0}
          onClick={handleBackspace}
          aria-label="ลบตัวเลข"
          className="h-8 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs flex items-center justify-center transition disabled:opacity-40"
        >
          <Delete size={14} />
        </button>
      </div>
    </div>
  );
}