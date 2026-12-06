import React, { useState, useEffect, useCallback } from 'react';
import { MessageCircle, Users, Search, UserPlus } from 'lucide-react';
import TopNavbar from '../components/TopNavbar';
import BottomNavbar from '../components/BottomNavbar';
import ChatWindow from '../components/chat/ChatWindow';
import AddFriendModal from '../components/chat/AddFriendModal';
import '../styles/banraoChat.css';

const API_URL = import.meta.env.VITE_API_URL || 'https://api.banrao.life';

export default function ChatPage() {
  const userData = JSON.parse(localStorage.getItem('userData') || '{}');
  const myId = String(userData?.account_id || '');

  const [rooms, setRooms] = useState([]);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [search, setSearch] = useState('');
  const [showAddFriend, setShowAddFriend] = useState(false);

  const loadRooms = useCallback(async () => {
    if (!myId) return;
    try {
      const res = await fetch(`${API_URL}/api/chat/rooms?account_id=${myId}`);
      const data = await res.json();
      if (data.success) setRooms(data.data || []);
    } catch {}
  }, [myId]);

  useEffect(() => {
    if (!myId) return;
    fetch(`${API_URL}/api/chat/sync-village-group`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ account_id: myId })
    }).finally(loadRooms);

    const timer = setInterval(loadRooms, 5000);
    return () => clearInterval(timer);
  }, [myId, loadRooms]);

  const filtered = rooms.filter((r) => {
    const name = r.room_type === 'DIRECT' ? (r.peer_name || '') : (r.room_name || '');
    return name.toLowerCase().includes(search.toLowerCase());
  });

  return (
    <div
      className="min-h-screen flex flex-col bg-cover bg-center bg-fixed font-['Prompt',sans-serif]"
      style={{ backgroundImage: "url('/bg/bg-register.jpg')" }}
    >
      <div className="sticky top-0 z-40"><TopNavbar userData={userData} /></div>

      <div className="flex-1 px-2 sm:px-4 pt-[76px] pb-[76px]">
        <div className="bchat-shell">
          {/* Sidebar รายชื่อห้อง */}
          <div className={`bchat-sidebar ${selectedRoom ? 'hide-mobile' : ''}`}>
            <div className="p-3 border-b border-slate-200/70">
              <div className="flex items-center justify-between mb-2">
                <strong className="text-sm text-emerald-900 flex items-center gap-1.5">
                  <MessageCircle size={16} className="text-emerald-600" /> แชทชุมชนบ้านเรา
                </strong>

                {/* 🌟 ปุ่มเพิ่มเพื่อน (เบอร์โทร / QR ของฉัน / สแกน & คลังภาพ) */}
                <button
                  type="button"
                  onClick={() => setShowAddFriend(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shadow-sm transition cursor-pointer"
                >
                  <UserPlus size={13} /> เพิ่มเพื่อน
                </button>
              </div>

              <div className="relative">
                <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ค้นหาชื่อห้อง หรือ เพื่อน..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-full bg-white/90 border border-slate-200 text-xs outline-none"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto">
              {filtered.map((r) => {
                const name = r.room_type === 'DIRECT' ? (r.peer_name || 'ผู้ใช้งาน') : r.room_name;
                const avatar = r.room_type === 'DIRECT' ? r.peer_avatar : r.room_avatar;
                return (
                  <div
                    key={r.room_id}
                    onClick={() => setSelectedRoom(r)}
                    className={`bchat-room-item ${selectedRoom?.room_id === r.room_id ? 'active' : ''}`}
                  >
                    <div className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-700 font-bold flex items-center justify-center shrink-0 overflow-hidden border border-white shadow-xs">
                      {avatar ? (
                        <img src={avatar} alt="" className="w-full h-full object-cover" />
                      ) : r.room_type === 'VILLAGE_OFFICIAL' ? (
                        <Users size={16} />
                      ) : (
                        (name || 'ช').charAt(0)
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex justify-between items-center gap-1">
                        <span className="font-bold text-slate-800 truncate">{name}</span>
                        {r.unread_count > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                            {r.unread_count}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">{r.last_message_text || 'เริ่มการสนทนา'}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* หน้าต่างแชทฝั่งขวา */}
          {selectedRoom ? (
            <ChatWindow
              room={selectedRoom}
              currentUser={userData}
              onBack={() => setSelectedRoom(null)}
              onMessageSent={loadRooms}
            />
          ) : (
            <div className="bchat-main hide-mobile items-center justify-center text-slate-500 text-xs">
              เลือกห้องแชทหรือกรุ๊ปหมู่บ้านทางซ้ายเพื่อเริ่มคุยได้เลยครับ
            </div>
          )}
        </div>
      </div>

      {/* Modal เพิ่มเพื่อน */}
      {showAddFriend && (
        <AddFriendModal
          currentUser={userData}
          onClose={() => setShowAddFriend(false)}
          onStartChat={(room) => {
            loadRooms();
            setSelectedRoom(room);
          }}
        />
      )}

      <div className="fixed bottom-0 w-full z-40"><BottomNavbar /></div>
    </div>
  );
}