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
  const [villageMembers, setVillageMembers] = useState([]);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [search, setSearch] = useState('');
  const [showAddFriend, setShowAddFriend] = useState(false);

    const [pendingFriends, setPendingFriends] = useState([]);

  const loadPendingFriends = useCallback(async () => {
    if (!myId) return;
    try {
      const res = await fetch(`${API_URL}/api/chat/friends/pending?account_id=${myId}`);
      const data = await res.json();
      if (data.success) setPendingFriends(data.data || []);
    } catch {}
  }, [myId]);

  const handleRespondFriend = async (requesterId, action) => {
    try {
      const res = await fetch(`${API_URL}/api/chat/friends/respond`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ my_account_id: myId, requester_id: requesterId, action })
      });
      const data = await res.json();
      if (data.success) {
        loadPendingFriends();
        loadRooms();
      }
    } catch {}
  };


  const loadRooms = useCallback(async () => {
    if (!myId) return;
    try {
      const res = await fetch(`${API_URL}/api/chat/rooms?account_id=${myId}`);
      const data = await res.json();
      if (data.success) setRooms(data.data || []);
    } catch {}
  }, [myId]);

  const loadVillageMembers = useCallback(async () => {
    if (!myId) return;
    try {
      const res = await fetch(`${API_URL}/api/chat/village-members?account_id=${myId}`);
      const data = await res.json();
      if (data.success) setVillageMembers(data.data || []);
    } catch {}
  }, [myId]);

  useEffect(() => {
    if (!myId) return;
    fetch(`${API_URL}/api/chat/sync-village-group`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ account_id: myId })
    }).finally(() => {
      loadRooms();
      loadVillageMembers();
    });

    const timer = setInterval(loadRooms, 5000);
    return () => clearInterval(timer);
  }, [myId, loadRooms, loadVillageMembers]);

  // กดที่ชื่อสมาชิกในหมู่บ้านเพื่อเปิดแชทเดี่ยวทันที
  const handleStartDirectChat = async (targetAccountId) => {
    try {
      const res = await fetch(`${API_URL}/api/chat/direct`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ my_account_id: myId, target_account_id: targetAccountId })
      });
      const data = await res.json();
      if (data.success && data.room) {
        loadRooms();
        setSelectedRoom(data.room);
      }
    } catch {}
  };

    // รับคำสั่งจากไซรัสให้เปิดห้องแชทเดี่ยวของเป้าหมายทันที (รองรับทั้งตอนอยู่หน้าแชทแล้ว และเพิ่งย้ายมา)
  useEffect(() => {
    if (!myId) return;

    const openTargetFromCyrus = (targetAccountId) => {
      if (!targetAccountId) return;
      handleStartDirectChat(targetAccountId);
    };

    // กรณีเพิ่งถูกไซรัสพามาที่หน้า /chat
    const pendingTarget = sessionStorage.getItem('cyrus_pending_chat_target');
    if (pendingTarget) {
      sessionStorage.removeItem('cyrus_pending_chat_target');
      openTargetFromCyrus(pendingTarget);
    }

    // กรณีอยู่หน้า /chat อยู่แล้ว
    const onCyrusOpenChat = (e) => {
      const targetId = e.detail?.target_account_id;
      if (targetId) openTargetFromCyrus(targetId);
    };

    window.addEventListener('cyrusOpenDirectChat', onCyrusOpenChat);
    return () => window.removeEventListener('cyrusOpenDirectChat', onCyrusOpenChat);
  }, [myId]);


  const kw = search.toLowerCase();

  const filteredRooms = rooms.filter((r) => {
    const name = r.room_type === 'DIRECT' ? (r.peer_name || '') : (r.room_name || '');
    return name.toLowerCase().includes(kw);
  });

  // กรองสมาชิกในหมู่บ้านที่ยังไม่มีห้องแชทเดี่ยว (หรือจะแสดงทั้งหมดก็ได้ แต่กรองซ้ำจะสะอาดกว่า)
  const existingPeerIds = new Set(
    rooms.filter((r) => r.room_type === 'DIRECT').map((r) => String(r.peer_account_id))
  );
  const filteredMembers = villageMembers.filter(
    (m) => !existingPeerIds.has(String(m.account_id)) && (m.full_name || '').toLowerCase().includes(kw)
  );

  return (
    <div
      className="min-h-screen flex flex-col bg-cover bg-center bg-fixed font-['Prompt',sans-serif]"
      style={{ backgroundImage: "url('/bg/bg-register.jpg')" }}
    >
      <div className="sticky top-0 z-40"><TopNavbar userData={userData} /></div>

      <div className="flex-1 px-2 sm:px-4 pt-[68px] pb-[84px]">
        <div className="bchat-shell">
          {/* Sidebar รายชื่อห้อง + สมาชิกในหมู่บ้าน */}
          <div className={`bchat-sidebar ${selectedRoom ? 'hide-mobile' : ''}`}>
            <div className="p-3 border-b border-slate-200/70">
              <div className="flex items-center justify-between mb-2">
                <strong className="text-sm text-emerald-900 flex items-center gap-1.5">
                  <MessageCircle size={16} className="text-emerald-600" /> แชทชุมชนบ้านเรา
                </strong>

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
                  placeholder="ค้นหาชื่อห้อง หรือ สมาชิกในหมู่บ้าน..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-full bg-white/90 border border-slate-200 text-xs outline-none"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto">
              {/* 1. ห้องแชทที่มีอยู่ */}
              {filteredRooms.map((r) => {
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

              {/* 2. รายชื่อสมาชิกทั้งหมดในหมู่บ้าน */}
              {filteredMembers.length > 0 && (
                <>
                  <div className="px-3 py-1.5 text-[11px] font-extrabold text-emerald-800 bg-emerald-50/80 border-y border-emerald-100/80 flex items-center justify-between">
                    <span>สมาชิกในหมู่บ้าน</span>
                    <span className="text-emerald-600">{filteredMembers.length} คน</span>
                  </div>
                  {filteredMembers.map((m) => (
                    <div
                      key={m.account_id}
                      onClick={() => handleStartDirectChat(m.account_id)}
                      className="bchat-room-item"
                    >
                      <div className="w-9 h-9 rounded-full bg-teal-100 text-teal-700 font-bold flex items-center justify-center shrink-0 overflow-hidden border border-white shadow-xs">
                        {m.avatar_url ? (
                          <img src={m.avatar_url} alt="" className="w-full h-full object-cover" />
                        ) : (
                          (m.full_name || 'ส').charAt(0)
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-slate-800 truncate">{m.full_name}</span>
                          {m.is_headman && (
                            <span className="px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[9px] font-extrabold shrink-0">
                              ผู้ใหญ่บ้าน
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {m.house_no ? `บ้านเลขที่ ${m.house_no} • แตะเพื่อแชท` : 'แตะเพื่อเริ่มแชท'}
                        </div>
                      </div>
                    </div>
                  ))}
                </>
              )}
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
              เลือกห้องแชทหรือสมาชิกในหมู่บ้านทางซ้ายเพื่อเริ่มคุยได้เลยครับ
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