import React from "react";
import { Star, Trash2 } from "lucide-react";

export default function FavoriteTransfersBar({ favorites = [], onSelectFavorite, onRemoveFavorite }) {
  if (!favorites.length) return null;

  return (
    <div className="mb-4">
      <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-700 mb-2">
        <Star size={14} className="fill-amber-400 text-amber-500" />
        รายการโปรด (แตะเพื่อโอนซ้ำ แก้เพียงยอดเงิน)
      </div>
      <div className="flex gap-2.5 overflow-x-auto pb-1">
        {favorites.map((fav) => (
          <div
            key={fav.id}
            onClick={() => onSelectFavorite(fav)}
            className="relative shrink-0 w-32 p-2.5 rounded-2xl bg-white border border-slate-200 hover:border-emerald-400 shadow-sm cursor-pointer transition active:scale-95"
          >
            {onRemoveFavorite && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onRemoveFavorite(fav.id);
                }}
                className="absolute top-1.5 right-1.5 p-1 text-slate-300 hover:text-rose-500"
                title="ลบรายการโปรด"
              >
                <Trash2 size={11} />
              </button>
            )}
            <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 font-black text-xs flex items-center justify-center mb-1.5">
              {(fav.receiverName || "?").slice(0, 2)}
            </div>
            <div className="text-xs font-extrabold text-slate-800 truncate">{fav.receiverName}</div>
            <div className="text-[10px] text-slate-500 font-mono truncate">{fav.receiverAccount}</div>
          </div>
        ))}
      </div>
    </div>
  );
}