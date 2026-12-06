import React, { useState, useEffect, useRef } from 'react';
import { Send, Image, Video, Mic, Volume2, ChevronLeft, Check, CheckCheck, Loader2 } from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || 'https://api.banrao.life';
// ✏️ ปรับ Endpoint อัปโหลด R2 ให้ตรงกับของ server.js (เช่น /api/upload-image)
const R2_UPLOAD_URL = `${API_URL}/api/upload-image`;

export default function ChatWindow({ room, currentUser, onBack, onMessageSent }) {
  const [messages, setMessages] = useState([]);
  const [maxOtherReadAt, setMaxOtherReadAt] = useState(null);
  const [text, setText] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [isListening, setIsListening] = useState(false);

  const lastIdRef = useRef(0);
  const bottomRef = useRef(null);
  const audioRef = useRef(null);
  const imgInputRef = useRef(null);
  const vidInputRef = useRef(null);

  const myId = String(currentUser?.account_id || '');

  // โหลดครั้งแรกเมื่อเปลี่ยนห้อง + รีเฟรชเร็วเฉพาะข้อความใหม่ทุก 2.5 วิ
  useEffect(() => {
    if (!room?.room_id) return;
    setMessages([]);
    lastIdRef.current = 0;

    const fetchMessages = async (isFirst = false) => {
      try {
        const res = await fetch(
          `${API_URL}/api/chat/rooms/${room.room_id}/messages?account_id=${myId}&after_id=${isFirst ? 0 : lastIdRef.current}`
        );
        const data = await res.json();
        if (data.success) {
          if (data.max_other_read_at) setMaxOtherReadAt(data.max_other_read_at);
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

  // ส่งข้อความแบบ Optimistic (ขึ้นหน้าจอทันทีไม่ต้องรอ)
  const sendMessage = async (type = 'TEXT', content = '', mediaUrls = []) => {
    if (type === 'TEXT' && !content.trim()) return;
    const tempId = `tmp-${Date.now()}`;
    const optimistic = {
      message_id: tempId,
      sender_account_id: myId,
      message_type: type,
      content,
      media_urls: mediaUrls,
      created_at: new Date().toISOString()
    };
    setMessages((prev) => [...prev, optimistic]);
    setText('');
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 30);

    try {
      const res = await fetch(`${API_URL}/api/chat/rooms/${room.room_id}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sender_account_id: myId, message_type: type, content, media_urls: mediaUrls })
      });
      const data = await res.json();
      if (data.success && data.data) {
        lastIdRef.current = Math.max(lastIdRef.current, data.data.message_id);
        setMessages((prev) => prev.map((m) => (m.message_id === tempId ? data.data : m)));
        if (onMessageSent) onMessageSent();
      }
    } catch {}
  };

  // อัปโหลดรูป (สูงสุด 20 รูป) หรือวิดีโอขึ้น R2
  const handleFilesUpload = async (files, type) => {
    const list = Array.from(files || []).slice(0, type === 'IMAGE_GROUP' ? 20 : 1);
    if (list.length === 0) return;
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
      if (uploadedUrls.length > 0) await sendMessage(type, '', uploadedUrls);
    } finally {
      setIsUploading(false);
    }
  };

  // อ่านข้อความเป็นเสียง (TTS ภาษาไทย)
  const speakText = (msgText) => {
    if (!msgText) return;
    if (audioRef.current) audioRef.current.pause();
    const audio = new Audio(`${API_URL}/api/public/tts?text=${encodeURIComponent(msgText)}`);
    audio.playbackRate = 1.1;
    audioRef.current = audio;
    audio.play().catch(() => {});
  };

  // แปลงเสียงพูดเป็นข้อความ (Speech-to-Text ภาษาไทย)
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
    <div className="bchat-main">
      {/* Header ห้องแชท */}
      <div className="flex items-center gap-2.5 px-3 py-2.5 bg-white/80 border-b border-slate-200/70">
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
          <div className="text-[11px] text-emerald-700">
            {room.room_type === 'VILLAGE_OFFICIAL' ? `กลุ่มหมู่บ้าน • สมาชิก ${room.member_count || 0} คน` : 'ออนไลน์'}
          </div>
        </div>
      </div>

      {/* รายการข้อความ */}
      <div className="bchat-messages">
        {messages.map((m) => {
          const isMe = String(m.sender_account_id) === myId;
          const isRead = isMe && maxOtherReadAt && new Date(maxOtherReadAt) >= new Date(m.created_at);
          const media = Array.isArray(m.media_urls) ? m.media_urls : [];

          return (
            <div key={m.message_id} className={`bchat-row ${isMe ? 'me' : 'other'}`}>
              {!isMe && (
                <div className="w-7 h-7 rounded-full bg-emerald-100 text-emerald-700 text-[11px] font-bold flex items-center justify-center overflow-hidden shrink-0 border border-white shadow-xs">
                  {m.sender_avatar ? (
                    <img src={m.sender_avatar} alt="" className="w-full h-full object-cover" />
                  ) : (
                    (m.sender_name || 'ส').charAt(0)
                  )}
                </div>
              )}
              <div className="bchat-bubble">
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

                {m.content && <div>{m.content}</div>}

                <div className="bchat-meta">
                  {m.content && (
                    <button type="button" onClick={() => speakText(m.content)} title="ฟังเสียงอ่าน" className="hover:text-emerald-700">
                      <Volume2 size={12} />
                    </button>
                  )}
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

      {/* แถบพิมพ์ข้อความ + ปุ่มแนบไฟล์ R2 + พูดเป็นข้อความ */}
      <form
        className="bchat-input-bar"
        onSubmit={(e) => { e.preventDefault(); sendMessage('TEXT', text); }}
      >
        <input ref={imgInputRef} type="file" accept="image/*" multiple hidden onChange={(e) => handleFilesUpload(e.target.files, 'IMAGE_GROUP')} />
        <input ref={vidInputRef} type="file" accept="video/*" hidden onChange={(e) => handleFilesUpload(e.target.files, 'VIDEO')} />

        <button type="button" disabled={isUploading} onClick={() => imgInputRef.current?.click()} className="p-2 rounded-full text-emerald-700 hover:bg-emerald-50" title="ส่งรูป (สูงสุด 20 รูป)">
          {isUploading ? <Loader2 size={17} className="animate-spin" /> : <Image size={17} />}
        </button>
        <button type="button" disabled={isUploading} onClick={() => vidInputRef.current?.click()} className="p-2 rounded-full text-sky-700 hover:bg-sky-50" title="ส่งวิดีโอ">
          <Video size={17} />
        </button>
        <button type="button" onClick={startVoiceToText} className={`p-2 rounded-full ${isListening ? 'bg-red-100 text-red-600 animate-pulse' : 'text-slate-600 hover:bg-slate-100'}`} title="พูดเป็นข้อความ">
          <Mic size={17} />
        </button>

        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={isListening ? 'กำลังฟังเสียงพูด...' : 'พิมพ์ข้อความ...'}
          className="bchat-input"
        />

        <button type="submit" className="p-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white shrink-0">
          <Send size={16} />
        </button>
      </form>
    </div>
  );
}