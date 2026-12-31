import React, { useState, useEffect, useRef } from 'react';
import { X, ChevronLeft, ChevronRight, ZoomIn, ZoomOut, Share2, Send, Check } from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || 'https://api.banrao.life';

export default function ChatImageViewerModal({ images = [], initialIndex = 0, myId, onClose }) {
  const [index, setIndex] = useState(initialIndex);
  const [zoom, setZoom] = useState(1);
  const [showShare, setShowShare] = useState(false);
  const [rooms, setRooms] = useState([]);
  const [sharedRoomId, setSharedRoomId] = useState(null);
  const touchStartX = useRef(null);

  const total = images.length;
  const currentUrl = images[index] || '';

  const goNext = () => {
    setZoom(1);
    setIndex((prev) => (prev + 1) % total);
  };
  const goPrev = () => {
    setZoom(1);
    setIndex((prev) => (prev - 1 + total) % total);
  };

  // รับคำสั่งเสียงจากไซรัส: ขยายภาพ, ย่อภาพ, ต่อไป/ภาพต่อไป, ก่อนหน้า, ปิด
  useEffect(() => {
    const onVoiceAction = (e) => {
      const { action } = e.detail || {};
      if (action === 'NEXT') goNext();
      else if (action === 'PREV') goPrev();
      else if (action === 'ZOOM_IN') setZoom((z) => Math.min(3, z + 0.75));
      else if (action === 'ZOOM_OUT') setZoom((z) => Math.max(1, z - 0.75));
      else if (action === 'CLOSE') onClose();
    };
    window.addEventListener('cyrusImageAction', onVoiceAction);
    return () => window.removeEventListener('cyrusImageAction', onVoiceAction);
  }, [total, onClose]);

  // โหลดรายชื่อห้องแชทเมื่อกดปุ่มแชร์
  const openShareModal = async () => {
    setShowShare(true);
    setSharedRoomId(null);
    if (!myId) return;
    try {
      const res = await fetch(`${API_URL}/api/chat/rooms?account_id=${myId}`);
      const d = await res.json();
      if (d.success) setRooms(d.data || []);
    } catch {}
  };

  // ส่งต่อรูปภาพไปยังห้องแชทที่เลือก
  const handleForwardToRoom = async (roomId) => {
    if (!currentUrl || !myId) return;
    try {
      const res = await fetch(`${API_URL}/api/chat/rooms/${roomId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sender_account_id: myId,
          message_type: 'IMAGE_GROUP',
          content: '',
          media_urls: [currentUrl],
          display_mode: 'NORMAL'
        })
      });
      const d = await res.json();
      if (d.success) {
        setSharedRoomId(roomId);
        setTimeout(() => setShowShare(false), 900);
      } else if (d.require_friend) {
        alert('ยังไม่ได้เป็นเพื่อนกับผู้รับรายนี้');
      }
    } catch {}
  };

  // สไลด์ด้วยนิ้ว (Touch Swipe)
  const onTouchStart = (e) => {
    if (zoom > 1) return;
    touchStartX.current = e.touches[0].clientX;
  };
  const onTouchEnd = (e) => {
    if (zoom > 1 || touchStartX.current == null) return;
    const diff = touchStartX.current - e.changedTouches[0].clientX;
    if (diff > 50 && total > 1) goNext();
    else if (diff < -50 && total > 1) goPrev();
    touchStartX.current = null;
  };

  return (
    <div className="fixed inset-0 z-[180] bg-black/95 flex flex-col select-none">
      {/* แถบเครื่องมือด้านบน */}
      <div className="px-4 py-3 flex items-center justify-between text-white bg-black/60 z-10">
        <div className="text-xs font-extrabold">
          ภาพที่ {index + 1} / {total}
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setZoom((z) => Math.max(1, z - 0.5))} className="p-2 rounded-full bg-white/10 hover:bg-white/20" title="ย่อภาพ">
            <ZoomOut size={18} />
          </button>
          <button type="button" onClick={() => setZoom((z) => Math.min(3, z + 0.5))} className="p-2 rounded-full bg-white/10 hover:bg-white/20" title="ขยายภาพ">
            <ZoomIn size={18} />
          </button>
          <button type="button" onClick={openShareModal} className="p-2 rounded-full bg-emerald-600 hover:bg-emerald-700" title="แชร์ไปหาคนอื่น">
            <Share2 size={18} />
          </button>
          <button type="button" onClick={onClose} className="p-2 rounded-full bg-white/10 hover:bg-rose-600" title="ปิด">
            <X size={18} />
          </button>
        </div>
      </div>

      {/* พื้นที่แสดงภาพ + สไลด์ */}
      <div
        className="flex-1 relative flex items-center justify-center overflow-auto"
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        {total > 1 && (
          <button type="button" onClick={goPrev} className="absolute left-2 z-10 p-2.5 rounded-full bg-black/50 text-white hover:bg-black/80">
            <ChevronLeft size={24} />
          </button>
        )}

        <img
          src={currentUrl}
          alt=""
          onDoubleClick={() => setZoom((z) => (z > 1 ? 1 : 2))}
          style={{ transform: `scale(${zoom})`, transition: 'transform 0.2s ease' }}
          className="max-w-full max-h-full object-contain"
        />

        {total > 1 && (
          <button type="button" onClick={goNext} className="absolute right-2 z-10 p-2.5 rounded-full bg-black/50 text-white hover:bg-black/80">
            <ChevronRight size={24} />
          </button>
        )}
      </div>

      {/* หน้าต่างเลือกเพื่อน/กลุ่มเพื่อแชร์รูป */}
      {showShare && (
        <div className="fixed inset-0 z-[190] bg-black/70 flex items-end sm:items-center justify-center p-3">
          <div className="bg-white rounded-2xl w-full max-w-sm max-h-[70vh] flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b flex items-center justify-between font-extrabold text-slate-800 text-sm">
              <span>แชร์รูปภาพนี้ไปยัง...</span>
              <button type="button" onClick={() => setShowShare(false)} className="p-1 text-slate-500"><X size={18} /></button>
            </div>
            <div className="overflow-y-auto divide-y">
              {rooms.map((r) => {
                const rTitle = r.room_type === 'DIRECT' ? (r.peer_name || 'ผู้ใช้งาน') : r.room_name;
                const isDone = sharedRoomId === r.room_id;
                return (
                  <div key={r.room_id} className="px-4 py-2.5 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800 truncate">{rTitle}</span>
                    <button
                      type="button"
                      onClick={() => handleForwardToRoom(r.room_id)}
                      className={`px-3 py-1 rounded-lg text-xs font-extrabold flex items-center gap-1 ${isDone ? 'bg-emerald-100 text-emerald-700' : 'bg-emerald-600 text-white'}`}
                    >
                      {isDone ? <><Check size={13} /> ส่งแล้ว</> : <><Send size={12} /> ส่ง</>}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
