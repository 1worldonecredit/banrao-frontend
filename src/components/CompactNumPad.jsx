import React, { useEffect } from "react";
import { Delete } from "lucide-react";

function sanitizeValue(val, maxLength, mode, allowDecimal) {
  const s = String(val || "");
  if (allowDecimal) {
    let cleaned = "";
    let hasDot = false;
    for (const ch of s) {
      if (/[0-9]/.test(ch)) {
        cleaned += ch;
      } else if (ch === "." && !hasDot) {
        cleaned = cleaned === "" ? "0." : cleaned + ".";
        hasDot = true;
      }
    }
    return cleaned.slice(0, maxLength);
  }
  const rawDigits = s.replace(/\D/g, "").slice(0, maxLength);
  return mode === "amount" ? rawDigits.replace(/^0+(?=\d)/, "") : rawDigits;
}

export default function CompactNumPad({
  value = "",
  onChange,
  maxLength = 6,
  mask = true,
  mode = "pin", // "pin" | "amount"
  allowDecimal = false,
  disabled = false,
}) {
  const digits = sanitizeValue(value, maxLength, mode, allowDecimal);

  const handlePress = (key) => {
    if (disabled || digits.length >= maxLength) return;
    if (key === ".") {
      if (!allowDecimal || digits.includes(".")) return;
      const next = digits === "" ? "0." : `${digits}.`;
      onChange?.(next.slice(0, maxLength));
      return;
    }
    if (allowDecimal) {
      const next = digits === "0" ? String(key) : digits + String(key);
      onChange?.(next.slice(0, maxLength));
      return;
    }
    const next =
      mode === "amount" && digits === "0" ? String(key) : digits + String(key);
    onChange?.(mode === "amount" ? next.replace(/^0+(?=\d)/, "") : next);
  };

  const handleBackspace = () => {
    if (disabled || digits.length === 0) return;
    onChange?.(digits.slice(0, -1));
  };

  const handleClear = () => {
    if (disabled) return;
    onChange?.("");
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if (disabled) return;
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handlePress(e.key);
      } else if (allowDecimal && e.key === ".") {
        e.preventDefault();
        handlePress(".");
      } else if (e.key === "Backspace") {
        e.preventDefault();
        handleBackspace();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

  return (
    <div className="space-y-2 select-none">
      {allowDecimal ? (
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-blue-400">
          <span className="text-base font-black text-blue-800 font-mono truncate">
            {digits || "0"}
          </span>
          <button
            type="button"
            disabled={disabled || digits.length === 0}
            onClick={handleClear}
            className="px-2 py-0.5 rounded bg-rose-50 text-rose-600 font-bold text-[10px] shrink-0 disabled:opacity-40"
          >
            ล้าง
          </button>
        </div>
      ) : mode === "amount" ? (
        <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-slate-50 border border-emerald-400">
          <span className="text-[11px] font-bold text-slate-400">จำนวนเงิน</span>
          <span className="text-base font-black text-emerald-700 font-mono">
            ฿{digits ? Number(digits).toLocaleString() : "0"}
          </span>
        </div>
      ) : maxLength > 6 ? (
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-emerald-400">
          <span className="text-sm font-black text-slate-900 font-mono tracking-wider truncate">
            {digits ? (mask ? "•".repeat(digits.length) : digits) : "-"}
          </span>
          <span className="text-[10px] font-bold text-slate-400 shrink-0">
            {digits.length}/{maxLength}
          </span>
        </div>
      ) : (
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
      )}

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

        {allowDecimal ? (
          <button
            type="button"
            disabled={disabled || digits.includes(".") || digits.length >= maxLength}
            onClick={() => handlePress(".")}
            className="h-8 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-900 font-black text-base transition disabled:opacity-40"
          >
            .
          </button>
        ) : (
          <button
            type="button"
            disabled={disabled || digits.length === 0}
            onClick={handleClear}
            className="h-8 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold text-[11px] transition disabled:opacity-40"
          >
            ล้าง
          </button>
        )}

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