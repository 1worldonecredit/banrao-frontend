import React, { useState, useRef } from 'react';

export default function DraggableFloatingPill({
  icon,
  label,
  badgeCount = 0,
  onClick,
  initialBottom = 88,
  initialRight = 16,
}) {
  const [pos, setPos] = useState({ right: initialRight, bottom: initialBottom });
  const dragRef = useRef({ dragging: false, moved: false, startX: 0, startY: 0, origRight: 0, origBottom: 0 });

  const handlePointerDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      dragging: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origRight: pos.right,
      origBottom: pos.bottom,
    };
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current.dragging) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
      dragRef.current.moved = true;
    }
    const nextRight = Math.max(8, Math.min(window.innerWidth - 150, dragRef.current.origRight - dx));
    const nextBottom = Math.max(76, Math.min(window.innerHeight - 90, dragRef.current.origBottom - dy));
    setPos({ right: nextRight, bottom: nextBottom });
  };

  const handlePointerUp = () => {
    const wasMoved = dragRef.current.moved;
    dragRef.current.dragging = false;
    if (!wasMoved && onClick) onClick();
  };

  return (
    <button
      type="button"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      style={{
        position: 'fixed',
        right: `${pos.right}px`,
        bottom: `${pos.bottom}px`,
        zIndex: 9950,
        touchAction: 'none',
      }}
      className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-slate-900/95 text-white border border-emerald-400/70 shadow-[0_8px_24px_rgba(16,185,129,0.4)] hover:brightness-110 active:scale-95 transition-transform cursor-grab active:cursor-grabbing select-none"
    >
      <span className="text-emerald-400 flex items-center">{icon}</span>
      <span className="text-xs font-extrabold tracking-wide whitespace-nowrap">{label}</span>
      {badgeCount > 0 && (
        <span className="ml-0.5 px-2 py-0.5 rounded-full bg-rose-500 text-white text-[11px] font-extrabold shadow">
          {badgeCount}
        </span>
      )}
    </button>
  );
}