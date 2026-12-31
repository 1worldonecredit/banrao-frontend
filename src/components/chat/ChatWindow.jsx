import React, { useState, useEffect, useRef } from 'react';
import {
  Send, Image, Video, Mic, Volume2, ChevronLeft, Check, CheckCheck,
  Loader2, Lock, Unlock, Eye, Trash2, Paperclip, MapPin, Smile, UserPlus,
  QrCode, CheckCircle2, Plus, Phone, ScanLine
} from 'lucide-react';
import QrPayModal from '../wallet/QrPayModal';

const API_URL = import.meta.env.VITE_API_URL || 'https://api.banrao.life';
const R2_UPLOAD_URL = `${API_URL}/api/upload-image`;
const MAX_VIDEO_MB = 30;

export default function ChatWindow({ room, currentUser, onBack, onMessageSent }) {
  const myId = String(currentUser?.account_id || '');
  const [messages, setMessages] = useState([]);
  const [maxOtherReadAt, setMaxOtherReadAt] = useState(null);
  const [text, setText] = useState('');
  const [displayMode, setDisplayMode] = useState('NORMAL'); // NORMAL | SECRET
  const [revealedMsgId, setRevealedMsgId] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [needFriendMsg, setNeedFriendMsg] = useState('');
  const [friendStatus, setFriendStatus] = useState('ACCEPTED'); // NONE | PENDING | ACCEPTED | BLOCKED
  const [friendRequesterId, setFriendRequesterId] = useState(null);
  const [stickers, setStickers] = useState([]);
  const [showStickers, setShowStickers] = useState(false);
  const [showQrForm, setShowQrForm] = useState(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [showScanQrModal, setShowScanQrModal] = useState(false);
  const [qrAmt, setQrAmt] = useState('');
  const [qrNote, setQrNote] = useState('');
  const [chatPayData, setChatPayData] = useState(null);

  const lastIdRef = useRef(0);
  const bottomRef = useRef(null);
  const audioRef = useRef(null);
  const imgInputRef = useRef(null);
  const vidInputRef = useRef(null);
  const fileInputRef = useRef(null);

  // ฟังก์ชันส่งการ์ด QR รับเงินเข้าห้องแชทนี้
  const sendQrRequestToChat = async (amountVal, noteVal = '') => {
    try {
      const wRes = await fetch(`${API_URL}/api/wallets/my-all?account_id=${myId}`);
      const wData = await wRes.json();
      const personal = wData?.wallets?.find((w) => w.owner_type === 'PERSONAL') || wData?.wallets?.[0];
      if (!personal?.public_code) return alert('ไม่พบรหัสกระเป๋าเงินของคุณ');

      const amt = Number(amountVal) > 0 ? Number(amountVal) : 0;
      const cleanNote = String(noteVal || '').trim();
      const payload = `BANRAO_PAY:${JSON.stringify({
        code: personal.public_code,
        name: personal.wallet_name || currentUser?.first_name || 'ผู้รับเงิน',
        amount: amt,
        note: cleanNote
      })}`;
      const qrImg = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(payload)}`;

      await sendMessage(
        'QR_REQUEST',
        `QR รับเงิน${amt > 0 ? ` ${amt.toLocaleString()} บาท` : ''}${cleanNote ? ` (${cleanNote})` : ''}`,
        [qrImg],
        {
          code: personal.public_code,
          name: personal.wallet_name || currentUser?.first_name || 'ผู้รับเงิน',
          amount: amt,
          note: cleanNote
        }
      );
      setShowQrForm(false);
      setQrAmt('');
      setQrNote('');
    } catch {}
  };

  // รับคำสั่งเสียงจากไซรัส "สร้าง QR Code ยอด ... บาท ค่า..." -> ส่งการ์ด QR เข้าห้องแชทนี้ทันที
  useEffect(() => {
    const onCyrusChatQr = (e) => {
      const { amount, note } = e.detail || {};
      sendQrRequestToChat(amount, note);
    };
    window.addEventListener('cyrusChatQrRequest', onCyrusChatQr);
    return () => window.removeEventListener('cyrusChatQrRequest', onCyrusChatQr);
  }, [room?.room_id, myId]);

  // ป้องกันการแคปหน้าจอ: ปิดข้อความลับทันทีเมื่อสลับหน้าต่างหรือกด PrintScreen
  useEffect(() => {
    const hideSecret = () => setRevealedMsgId(null);
    const onKeyUp = (e) => {
      if (e.key === 'PrintScreen') hideSecret();
    };
    window.addEventListener('blur', hideSecret);
    document.addEventListener('visibilitychange', hideSecret);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('blur', hideSecret);
      document.removeEventListener('visibilitychange', hideSecret);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // โหลดสติกเกอร์จากฐานข้อมูล
  useEffect(() => {
    fetch(`${API_URL}/api/chat/stickers`)
      .then((r) => r.json())
      .then((d) => { if (d.success) setStickers(d.data || []); })
      .catch(() => {});
  }, []);

  // โหลดข้อความและสถานะเพื่อนในห้อง
  useEffect(() => {
    if (!room?.room_id) return;
    setMessages([]);
    setNeedFriendMsg('');
    setFriendStatus('ACCEPTED');
    setFriendRequesterId(null);
    lastIdRef.current = 0;

    const fetchMessages = async (isFirst = false) => {
      try {
        const res = await fetch(
          `${API_URL}/api/chat/rooms/${room.room_id}/messages?account_id=${myId}&after_id=${isFirst ? 0 : lastIdRef.current}`
        );
        const data = await res.json();
        if (data.success) {
          if (data.max_other_read_at) setMaxOtherReadAt(data.max_other_read_at);
          if (data.friend_status) setFriendStatus(data.friend_status);
          setFriendRequesterId(data.friend_requester_id || null);

          if (Array.isArray(data.data) && data.data.length > 0) {
            setMessages((prev) => {
              const existingIds = new Set(prev.map((m) => m.message_id));
              const fresh = data.data.filter((m) => !existingIds.has(m.message_id));
              return [...prev.filter((m) => !String(m.message_id).startsWith('tmp-')), ...fresh];
            });
            lastIdRef.current = data.data[data.data.length - 1].message_id;
            setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: isFirst ? 'auto' : 'smooth' }), 50);
          }
        }
      } catch {}
    };

    fetchMessages(true);
    const timer = setInterval(() => fetchMessages(false), 2500);
    return () => clearInterval(timer);
  }, [room?.room_id, myId]);

  // ส่งข้อความ
  const sendMessage = async (type = 'TEXT', content = '', mediaUrls = [], metadata = {}) => {
    if (type === 'TEXT' && !content.trim()) return;
    const tempId = `tmp-${Date.now()}`;
    const optimistic = {
      message_id: tempId,
      sender_account_id: myId,
      message_type: type,
      content,
      media_urls: mediaUrls,
      display_mode: displayMode,
      metadata,
      created_at: new Date().toISOString()
    };
    setMessages((prev) => [...prev, optimistic]);
    setText('');
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 30);

    try {
      const res = await fetch(`${API_URL}/api/chat/rooms/${room.room_id}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sender_account_id: myId,
          message_type: type,
          content,
          media_urls: mediaUrls,
          display_mode: displayMode,
          metadata
        })
      });
      const data = await res.json();
      if (data.require_friend) {
        setMessages((prev) => prev.filter((m) => m.message_id !== tempId));
        setNeedFriendMsg(data.message || 'ต้องเป็นเพื่อนกันก่อนถึงจะส่งข้อความได้');
        if (friendStatus === 'ACCEPTED') setFriendStatus('NONE');
        return;
      }
      if (data.success && data.data) {
        lastIdRef.current = Math.max(lastIdRef.current, data.data.message_id);
        setMessages((prev) => prev.map((m) => (m.message_id === tempId ? data.data : m)));
        if (onMessageSent) onMessageSent();
      }
    } catch {}
  };

  // ส่งคำขอเป็นเพื่อน
  const handleSendFriendRequest = async () => {
    if (!room?.peer_account_id) return;
    try {
      const res = await fetch(`${API_URL}/api/chat/friends/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ my_account_id: myId, target_account_id: room.peer_account_id })
      });
      const data = await res.json();
      if (data.success) {
        setFriendStatus(data.status || 'PENDING');
        if ((data.status || 'PENDING') === 'PENDING') setFriendRequesterId(myId);
        setNeedFriendMsg(data.message || 'ส่งคำขอเป็นเพื่อนแล้ว');
      }
    } catch {}
  };

  // ตอบรับ / ไม่รับ / บล็อก คำขอเป็นเพื่อนจากในห้องแชท
  const handleRespondFriendInChat = async (action) => {
    if (!friendRequesterId) return;
    try {
      const res = await fetch(`${API_URL}/api/chat/friends/respond`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ my_account_id: myId, requester_id: friendRequesterId, action })
      });
      const data = await res.json();
      if (data.success) {
        setFriendStatus(data.status || (action === 'ACCEPT' ? 'ACCEPTED' : 'NONE'));
        setNeedFriendMsg('');
        if (onMessageSent) onMessageSent();
      }
    } catch {}
  };

  // ลบข้อความ
  const handleDeleteMessage = async (messageId, isMe) => {
    const mode = isMe && window.confirm('ต้องการยกเลิกข้อความสำหรับทุกคนหรือไม่? (กด Cancel เพื่อลบเฉพาะฝั่งเรา)') ? 'EVERYONE' : 'ME';
    try {
      await fetch(`${API_URL}/api/chat/rooms/${room.room_id}/messages/${messageId}?account_id=${myId}&mode=${mode}`, {
        method: 'DELETE'
      });
      setMessages((prev) => prev.filter((m) => m.message_id !== messageId));
    } catch {}
  };

  // อัปโหลดรูป (สูงสุด 20 รูป), วิดีโอ (จำกัดขนาด), หรือไฟล์ทั่วไป
  const handleFilesUpload = async (files, type) => {
    const list = Array.from(files || []).slice(0, type === 'IMAGE_GROUP' ? 20 : 1);
    if (list.length === 0) return;

    if (type === 'VIDEO' && list[0].size > MAX_VIDEO_MB * 1024 * 1024) {
      return alert(`วิดีโอต้องมีขนาดไม่เกิน ${MAX_VIDEO_MB} MB`);
    }

    setIsUploading(true);
    try {
      const uploadedUrls = [];
      for (const file of list) {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('image', file);
        const res = await fetch(R2_UPLOAD_URL, { method: 'POST', body: fd });
        const data = await res.json();
        const url = data.url || data.imageUrl || data.data?.url;
        if (url) uploadedUrls.push(url);
      }
      if (uploadedUrls.length > 0) {
        const meta = type === 'FILE' ? { file_name: list[0].name, file_size: list[0].size } : {};
        await sendMessage(type, '', uploadedUrls, meta);
      }
    } finally {
      setIsUploading(false);
    }
  };

  // ส่งพิกัดตำแหน่งปัจจุบัน
  const handleSendLocation = () => {
    if (!navigator.geolocation) return alert('อุปกรณ์ไม่รองรับ GPS');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude: lat, longitude: lng } = pos.coords;
        sendMessage('LOCATION', `พิกัดตำแหน่ง (${lat.toFixed(5)}, ${lng.toFixed(5)})`, [], { lat, lng, is_live: false });
      },
      () => alert('ไม่สามารถดึงพิกัดได้ กรุณาเปิด GPS')
    );
  };

  // ฟังเสียงอ่านข้อความ
  const speakText = (msgText) => {
    if (!msgText) return;
    if (audioRef.current) audioRef.current.pause();
    const audio = new Audio(`${API_URL}/api/public/tts?text=${encodeURIComponent(msgText)}`);
    audio.playbackRate = 1.1;
    audioRef.current = audio;
    audio.play().catch(() => {});
  };

  // พูดเป็นข้อความ
  const startVoiceToText = () => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) return alert('เบราว์เซอร์นี้ไม่รองรับการแปลงเสียงเป็นข้อความ');
    const rec = new SpeechRec();
    rec.lang = 'th-TH';
    rec.onstart = () => setIsListening(true);
    rec.onend = () => setIsListening(false);
    rec.onresult = (e) => {
      const spoken = e.results?.[0]?.[0]?.transcript || '';
      if (spoken) setText((prev) => (prev ? `${prev} ${spoken}` : spoken));
    };
    rec.start();
  };

  const title = room.room_type === 'DIRECT' ? (room.peer_name || 'ผู้ใช้งาน') : room.room_name;

  return (
    <div className="bchat-main select-none" onContextMenu={(e) => e.preventDefault()}>
      {/* Header ห้องแชท */}
      <div className="flex items-center justify-between px-3 py-2.5 bg-white/80 border-b border-slate-200/70">
        <div className="flex items-center gap-2.5 min-w-0">
          <button type="button" onClick={onBack} className="md:hidden p-1.5 rounded-full hover:bg-slate-100">
            <ChevronLeft size={18} />
          </button>
          <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 font-bold flex items-center justify-center overflow-hidden shrink-0">
            {room.peer_avatar || room.room_avatar ? (
              <img src={room.peer_avatar || room.room_avatar} alt="" className="w-full h-full object-cover" />
            ) : (title || 'ช').charAt(0)}
          </div>
          <div className="min-w-0">
            <div className="font-extrabold text-slate-800 truncate text-[13px]">{title}</div>
            <div className="text-[11px] text-emerald-700 flex items-center gap-1">
              <Lock size={10} /> เข้ารหัส AES-256
            </div>
          </div>
        </div>

        {/* ปุ่มโทรเสียง และ Video Call ด้านขวา */}
        {room.room_type === 'DIRECT' && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => alert(`กำลังเริ่มโทรเสียงหา ${title}...`)}
              className="p-2 rounded-full text-emerald-700 hover:bg-emerald-50"
              title="โทรเสียง (Voice Call)"
            >
              <Phone size={17} />
            </button>
            <button
              type="button"
              onClick={() => alert(`กำลังเริ่ม Video Call หา ${title}...`)}
              className="p-2 rounded-full text-sky-700 hover:bg-sky-50"
              title="วิดีโอคอล (Video Call)"
            >
              <Video size={18} />
            </button>
          </div>
        )}
      </div>

      {/* แถบสถานะเพื่อน: คำขอเป็นเพื่อนใหม่ (รับ/ไม่รับ/บล็อก) หรือ ปุ่มเพิ่มเพื่อน */}
      {room.room_type === 'DIRECT' && friendStatus !== 'ACCEPTED' && (
        <div className="px-3 py-2.5 bg-amber-50 border-b border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
          {friendStatus === 'PENDING' && friendRequesterId && friendRequesterId !== myId ? (
            <>
              <span className="font-extrabold">🔔 คำขอเป็นเพื่อนใหม่จาก {title}</span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleRespondFriendInChat('ACCEPT')}
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold"
                >
                  รับเพื่อน
                </button>
                <button
                  type="button"
                  onClick={() => handleRespondFriendInChat('REJECT')}
                  className="px-2.5 py-1 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold"
                >
                  ไม่รับ
                </button>
                <button
                  type="button"
                  onClick={() => handleRespondFriendInChat('BLOCK')}
                  className="px-2.5 py-1 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-700 font-bold"
                >
                  บล็อก
                </button>
              </div>
            </>
          ) : friendStatus === 'PENDING' ? (
            <span className="font-bold text-amber-800">⏳ ส่งคำขอเป็นเพื่อนแล้ว รออีกฝ่ายตอบรับ</span>
          ) : friendStatus === 'BLOCKED' ? (
            <span className="font-bold text-rose-700">🚫 บัญชีนี้ถูกบล็อก ไม่สามารถติดต่อกันได้</span>
          ) : (
            <>
              <span>{needFriendMsg || 'ต้องเพิ่มเพื่อนและรออีกฝ่ายตอบรับก่อน จึงจะส่งข้อความหรือโทรหากันได้'}</span>
              <button
                type="button"
                onClick={handleSendFriendRequest}
                className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold flex items-center gap-1 shrink-0"
              >
                <UserPlus size={12} /> เพิ่มเพื่อน
              </button>
            </>
          )}
        </div>
      )}

      {/* รายการข้อความ */}
      <div className="bchat-messages">
        {messages.map((m) => {
          const isMe = String(m.sender_account_id) === myId;
          const isRead = isMe && maxOtherReadAt && new Date(maxOtherReadAt) >= new Date(m.created_at);
          const media = Array.isArray(m.media_urls) ? m.media_urls : [];
          const isSecret = m.display_mode === 'SECRET';
          const isRevealed = revealedMsgId === m.message_id;

          return (
            <div key={m.message_id} className={`bchat-row ${isMe ? 'me' : 'other'}`}>
              {!isMe && (
                <div className="w-7 h-7 rounded-full bg-emerald-100 text-emerald-700 text-[11px] font-bold flex items-center justify-center overflow-hidden shrink-0 border border-white shadow-xs">
                  {m.sender_avatar ? <img src={m.sender_avatar} alt="" className="w-full h-full object-cover" /> : (m.sender_name || 'ส').charAt(0)}
                </div>
              )}

              <div className="bchat-bubble relative group">
                {!isMe && room.room_type !== 'DIRECT' && (
                  <div className="bchat-sender-name">{m.sender_name || 'สมาชิก'}</div>
                )}

                {m.message_type === 'IMAGE_GROUP' && media.length > 0 && (
                  <div className="bchat-img-grid">
                    {media.map((url, idx) => (
                      <img key={idx} src={url} alt="" onClick={() => window.open(url, '_blank')} />
                    ))}
                  </div>
                )}

                {m.message_type === 'VIDEO' && media[0] && (
                  <video src={media[0]} controls className="max-w-[220px] rounded-lg mb-1" />
                )}

                {m.message_type === 'FILE' && media[0] && (
                  <a href={media[0]} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-xs underline text-sky-700 font-bold mb-1">
                    <Paperclip size={13} /> {m.metadata?.file_name || 'ดาวน์โหลดไฟล์แนบ'}
                  </a>
                )}

                {m.message_type === 'LOCATION' && m.metadata?.lat && (
                  <a
                    href={`https://www.google.com/maps?q=${m.metadata.lat},${m.metadata.lng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 underline mb-1"
                  >
                    <MapPin size={14} /> เปิดดูตำแหน่งบนแผนที่
                  </a>
                )}

                {m.message_type === 'STICKER' && media[0] && (
                  <img src={media[0]} alt="sticker" className="w-24 h-24 object-contain" />
                )}

                {/* การ์ด QR รับเงินในแชท */}
                {m.message_type === 'QR_REQUEST' && (
                  <div className="p-3 rounded-xl bg-white border border-emerald-200 text-center space-y-1.5 min-w-[200px] shadow-xs">
                    <div className="text-[11px] font-extrabold text-emerald-700">📲 QR เรียกเก็บเงิน</div>
                    {media[0] && <img src={media[0]} alt="QR Pay" className="w-40 h-40 mx-auto rounded-lg border border-slate-100" />}
                    <div className="font-extrabold text-slate-800 text-xs">{m.metadata?.name}</div>
                    {Number(m.metadata?.amount) > 0 && (
                      <div className="text-base font-black text-emerald-700">
                        ฿{Number(m.metadata.amount).toLocaleString()} บาท
                      </div>
                    )}
                    {m.metadata?.note && <div className="text-[11px] text-slate-600">รายการ: {m.metadata.note}</div>}
                    {!isMe && m.metadata?.code && (
                      <button
                        type="button"
                        onClick={() =>
                          setChatPayData({
                            code: m.metadata.code,
                            name: m.metadata.name,
                            amount: Number(m.metadata.amount || 0),
                            note: m.metadata.note || '',
                            lockedAmount: Number(m.metadata.amount || 0) > 0
                          })
                        }
                        className="w-full py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
                      >
                        กดจ่ายเงินทันที (ใส่ PIN)
                      </button>
                    )}
                  </div>
                )}

                {/* การ์ดสลิปโอนเงินสำเร็จในแชท */}
                {m.message_type === 'TRANSFER' && (
                  <div className="p-3 rounded-xl bg-gradient-to-br from-emerald-50 to-white border border-emerald-300 space-y-1 min-w-[210px] shadow-xs">
                    <div className="flex items-center gap-1.5 text-emerald-700 font-black text-xs">
                      <CheckCircle2 size={15} /> สลิปโอนเงินสำเร็จ
                    </div>
                    <div className="text-lg font-black text-slate-900">
                      ฿{Number(m.metadata?.amount || 0).toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                    </div>
                    <div className="text-[11px] text-slate-700">
                      จาก: <strong>{m.metadata?.sender_name || m.sender_name}</strong>
                    </div>
                    <div className="text-[11px] text-slate-700">
                      ไปยัง: <strong>{m.metadata?.receiver_name || '-'}</strong>
                    </div>
                    {m.metadata?.note && (
                      <div className="text-[11px] text-emerald-800 font-bold">ค่า: {m.metadata.note}</div>
                    )}
                    {m.metadata?.tx_ref && (
                      <div className="text-[10px] font-mono text-slate-400">อ้างอิง: {m.metadata.tx_ref}</div>
                    )}
                  </div>
                )}

                {/* เนื้อหาข้อความ: โหมดปกติ vs โหมดลับ (กดค้างดวงตาเพื่อดู ปล่อยมือปิดทันที) */}
                {m.content && (
                  isSecret ? (
                    <div className="flex items-center gap-2 py-0.5">
                      <span className={isRevealed ? 'font-medium' : 'tracking-widest text-slate-500 select-none'}>
                        {isRevealed ? m.content : '🔒 ••••••••••••'}
                      </span>
                      <button
                        type="button"
                        onPointerDown={() => setRevealedMsgId(m.message_id)}
                        onPointerUp={() => setRevealedMsgId(null)}
                        onPointerLeave={() => setRevealedMsgId(null)}
                        onPointerCancel={() => setRevealedMsgId(null)}
                        title="กดค้างเพื่อดูข้อความ (ปล่อยมือปิดทันที)"
                        className="p-1 rounded-full bg-slate-800/10 hover:bg-slate-800/20 text-slate-700 touch-none"
                      >
                        <Eye size={14} />
                      </button>
                    </div>
                  ) : (
                    <div>{m.content}</div>
                  )
                )}

                {/* แถบเครื่องมือท้ายข้อความ */}
                <div className="bchat-meta">
                  {m.content && (
                    <button type="button" onClick={() => speakText(m.content)} title="ฟังเสียงอ่านข้อความ" className="hover:text-emerald-700">
                      <Volume2 size={12} />
                    </button>
                  )}
                  <button type="button" onClick={() => handleDeleteMessage(m.message_id, isMe)} title="ลบข้อความ" className="hover:text-rose-600">
                    <Trash2 size={11} />
                  </button>
                  <span>
                    {new Date(m.created_at).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  {isMe && (
                    isRead
                      ? <CheckCheck size={13} className="bchat-tick-read" title="อ่านแล้ว" />
                      : <Check size={13} className="bchat-tick-sent" title="ส่งแล้ว" />
                  )}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* ถาดเลือกสติกเกอร์ */}
      {showStickers && (
        <div className="p-2 bg-white border-t border-slate-200 flex gap-2 overflow-x-auto">
          {stickers.length === 0 ? (
            <span className="text-xs text-slate-400 px-2 py-1">ยังไม่มีสติกเกอร์ในตาราง chat_stickers</span>
          ) : (
            stickers.map((st) => (
              <button
                key={st.sticker_id}
                type="button"
                onClick={() => { sendMessage('STICKER', '', [st.image_url]); setShowStickers(false); }}
                className="p-1 hover:bg-slate-100 rounded-lg shrink-0"
              >
                <img src={st.image_url} alt={st.title} className="w-12 h-12 object-contain" />
              </button>
            ))
          )}
        </div>
      )}

      {/* ฟอร์มสร้าง QR รับเงินส่งเข้าแชท */}
      {showQrForm && (
        <div className="p-2.5 bg-emerald-50 border-t border-emerald-200 flex flex-wrap items-center gap-2 text-xs">
          <input
            type="number"
            value={qrAmt}
            onChange={(e) => setQrAmt(e.target.value)}
            placeholder="ยอดเงิน (บาท)"
            className="w-28 px-2.5 py-1.5 rounded-lg border border-emerald-300 bg-white font-bold"
          />
          <input
            type="text"
            value={qrNote}
            onChange={(e) => setQrNote(e.target.value)}
            placeholder="หมายเหตุ (ค่าอะไร)"
            className="flex-1 min-w-[120px] px-2.5 py-1.5 rounded-lg border border-emerald-300 bg-white"
          />
          <button
            type="button"
            onClick={() => sendQrRequestToChat(qrAmt, qrNote)}
            className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold"
          >
            ส่ง QR เข้าแชท
          </button>
        </div>
      )}

      {/* Modal จ่ายเงินจากการ์ด QR ในแชท */}
      {chatPayData && (
        <QrPayModal
          currentUser={currentUser}
          initialPayData={chatPayData}
          onClose={() => setChatPayData(null)}
          onTransferSuccess={(slip) => {
            sendMessage(
              'TRANSFER',
              `โอนเงิน ${Number(slip.amount).toLocaleString()} บาท${slip.note ? ` (${slip.note})` : ''}`,
              [],
              slip
            );
          }}
        />
      )}

      {/* Modal สแกน QR จ่ายจากปุ่ม + */}
      {showScanQrModal && (
        <QrPayModal
          currentUser={currentUser}
          defaultTab="scan"
          onClose={() => setShowScanQrModal(false)}
          onTransferSuccess={(slip) => {
            sendMessage(
              'TRANSFER',
              `โอนเงิน ${Number(slip.amount).toLocaleString()} บาท${slip.note ? ` (${slip.note})` : ''}`,
              [],
              slip
            );
          }}
        />
      )}

      {/* ถาดเครื่องมือขยายออกเมื่อกดปุ่ม + */}
      {showAttachMenu && (
        <div className="p-3 bg-white border-t border-slate-200 grid grid-cols-4 gap-2 text-[11px] font-bold text-slate-700">
          <button type="button" onClick={() => { setDisplayMode((p) => (p === 'NORMAL' ? 'SECRET' : 'NORMAL')); setShowAttachMenu(false); }} className={`p-2 rounded-xl flex flex-col items-center gap-1 ${displayMode === 'SECRET' ? 'bg-amber-100 text-amber-800' : 'bg-slate-50'}`}>
            {displayMode === 'SECRET' ? <Lock size={18} /> : <Unlock size={18} />}
            <span>{displayMode === 'SECRET' ? 'โหมดลับ' : 'ปกติ'}</span>
          </button>
          <button type="button" onClick={() => { imgInputRef.current?.click(); setShowAttachMenu(false); }} className="p-2 rounded-xl bg-emerald-50 text-emerald-700 flex flex-col items-center gap-1">
            <Image size={18} /><span>รูปภาพ</span>
          </button>
          <button type="button" onClick={() => { vidInputRef.current?.click(); setShowAttachMenu(false); }} className="p-2 rounded-xl bg-sky-50 text-sky-700 flex flex-col items-center gap-1">
            <Video size={18} /><span>วิดีโอ</span>
          </button>
          <button type="button" onClick={() => { fileInputRef.current?.click(); setShowAttachMenu(false); }} className="p-2 rounded-xl bg-indigo-50 text-indigo-700 flex flex-col items-center gap-1">
            <Paperclip size={18} /><span>ส่งไฟล์</span>
          </button>
          <button type="button" onClick={() => { handleSendLocation(); setShowAttachMenu(false); }} className="p-2 rounded-xl bg-rose-50 text-rose-700 flex flex-col items-center gap-1">
            <MapPin size={18} /><span>พิกัด</span>
          </button>
          <button type="button" onClick={() => { setShowStickers((s) => !s); setShowAttachMenu(false); }} className="p-2 rounded-xl bg-amber-50 text-amber-700 flex flex-col items-center gap-1">
            <Smile size={18} /><span>สติกเกอร์</span>
          </button>
          <button type="button" onClick={() => { setShowQrForm((v) => !v); setShowAttachMenu(false); }} className="p-2 rounded-xl bg-teal-50 text-teal-700 flex flex-col items-center gap-1">
            <QrCode size={18} /><span>QR รับเงิน</span>
          </button>
          <button type="button" onClick={() => { setShowScanQrModal(true); setShowAttachMenu(false); }} className="p-2 rounded-xl bg-slate-900 text-amber-300 flex flex-col items-center gap-1">
            <ScanLine size={18} /><span>สแกนจ่าย</span>
          </button>
        </div>
      )}

      {/* แถบพิมพ์ข้อความ */}
      <form
        className="bchat-input-bar flex items-center gap-1.5 px-2 py-2"
        onSubmit={(e) => { e.preventDefault(); sendMessage('TEXT', text); }}
      >
        <input ref={imgInputRef} type="file" accept="image/*" multiple hidden onChange={(e) => handleFilesUpload(e.target.files, 'IMAGE_GROUP')} />
        <input ref={vidInputRef} type="file" accept="video/*" hidden onChange={(e) => handleFilesUpload(e.target.files, 'VIDEO')} />
        <input ref={fileInputRef} type="file" hidden onChange={(e) => handleFilesUpload(e.target.files, 'FILE')} />

        <button
          type="button"
          onClick={() => setShowAttachMenu((v) => !v)}
          className={`p-2 rounded-full shrink-0 transition ${showAttachMenu ? 'bg-emerald-600 text-white rotate-45' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
          title="เมนูเพิ่มเติม"
        >
          <Plus size={18} />
        </button>

        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={displayMode === 'SECRET' ? '🔒 พิมพ์ข้อความลับ...' : (isListening ? 'กำลังฟัง...' : 'พิมพ์ข้อความ...')}
          className="bchat-input flex-1 min-w-0"
        />

        <button
          type="button"
          onClick={startVoiceToText}
          className={`p-2 rounded-full shrink-0 ${isListening ? 'bg-red-100 text-red-600 animate-pulse' : 'text-slate-600 hover:bg-slate-100'}`}
          title="พูดเป็นข้อความ"
        >
          <Mic size={17} />
        </button>

        <button type="submit" disabled={isUploading} className="p-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white shrink-0">
          {isUploading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
        </button>
      </form>
    </div>
  );
}
