import React from "react";
import { Sparkles, CheckCircle2 } from "lucide-react";

export default function CyrusInfoCard({ card, onClose, onAction }) {
  if (!card) return null;

  return (
    <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-blue-950 to-emerald-950 border border-cyan-400/50 p-3.5 text-white shadow-xl space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 text-[10px] font-black tracking-wide">
          <Sparkles size={11} /> {card.badge || "BANRAO AI"}
        </span>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="text-[10px] text-slate-400 hover:text-white"
          >
            ซ่อน
          </button>
        )}
      </div>

      <div className="font-black text-sm text-white leading-snug">
        {card.title}
      </div>

      {Array.isArray(card.points) && card.points.length > 0 && (
        <ul className="space-y-1.5">
          {card.points.map((pt, idx) => (
            <li key={idx} className="flex items-start gap-2 text-xs text-slate-200 leading-relaxed">
              <CheckCircle2 size={14} className="text-emerald-400 shrink-0 mt-0.5" />
              <span>{pt}</span>
            </li>
          ))}
        </ul>
      )}

      {onAction && (
        <button
          type="button"
          onClick={() => onAction("อยากรู้รายละเอียดเพิ่มเติมเรื่องนี้")}
          className="w-full py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:brightness-110 text-slate-950 font-black text-xs transition"
        >
          ถามไซรัสเพิ่มเติม
        </button>
      )}
    </div>
  );
}
