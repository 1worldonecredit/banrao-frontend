import React, { useState, useEffect, useRef } from 'react';
import { X, Search, QrCode, Camera, ImagePlus, UserPlus, Download } from 'lucide-react';
import { Html5Qrcode } from 'html5-qrcode';

const API_URL = import.meta.env.VITE_API_URL || 'https://api.banrao.life';

export default function AddFriendModal({ currentUser, onClose, onStartChat }) {
  const [tab, setTab] = useState('phone'); // phone | myqr | scan
  const [phone, setPhone] = useState('');
  const [foundUser, setFoundUser] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const scannerRef = useRef(null);
  const fileInputRef = useRef(null);
  const myId = String(currentUser?.account_id || '');
  const myQrValue = `BANRAO_USER:${myId}`;
  const myQrImgUrl = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(myQrValue)}`;

  // ค้นหาผู้ใช้จากเบอร์โทร หรือ ค่าที่สแกนได้จาก QR
  const handleFindUser = async (keyword) => {
    setErrorMsg('');
    setFoundUser(null);
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/chat/find-user`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keyword, my_account_id: myId })
      });
      const data = await res.json();
      if (data.success && data.user) setFoundUser(data.user);
      else setErrorMsg(data.message || 'ไม่พบผู้ใช้งาน');
    } catch {
      setErrorMsg('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ');
    } finally {
      setLoading(false);
    }
  };

  // เปิด-ปิดกล้องสแกน QR เมื่อสลับแท็บ
  useEffect(() => {
    if (tab !== 'scan') return;
    const html5Qr = new Html5Qrcode('banrao-qr-reader');
    scannerRef.current = html5Qr;

    html5Qr
      .start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          html5Qr.stop().catch(() => {});
          handleFindUser(decodedText);
          setTab('phone');
        },
        () => {}
      )
      .catch(() => setErrorMsg('ไม่สามารถเปิดกล้องได้ กรุณาใช้ปุ่มเลือกรูปจากคลังภาพด้านล่าง'));

    return () => {
      html5Qr.isScanning && html5Qr.stop().catch(() => {});
    };
  }, [tab]);

  // อ่าน QR จากรูปในคลังภาพ
  const handleScanFromGallery = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    try {
      const html5Qr = new Html5Qrcode('banrao-qr-file-tmp');
      const decodedText = await html5Qr.scanFile(file, true);
      await handleFindUser(decodedText);
      setTab('phone');
    } catch {
      setErrorMsg('ไม่พบ QR Code ในรูปภาพนี้ กรุณาเลือกรูปที่ชัดเจน');
    }
  };

  // กดเริ่มแชททันที
  const startDirectChat = async () => {
    if (!foundUser) return;
    const res = await fetch(`${API_URL}/api/chat/direct`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ my_account_id: myId, target_account_id: foundUser.account_id })
    });
    const data = await res.json();
    if (data.success && data.room) {
      onStartChat(data.room);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-3">
      <div className="w-full max-w-sm bg-white/95 backdrop-blur-xl rounded-2xl border border-white shadow-2xl overflow-hidden text-xs">
        <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 text-white">
          <strong className="text-sm flex items-center gap-1.5"><UserPlus size={16} /> เพิ่มเพื่อนใหม่</strong>
          <button type="button" onClick={onClose} className="p-1 rounded-full hover:bg-white/20"><X size={16} /></button>
        </div>

        {/* แท็บ 3 โหมด */}
        <div className="grid grid-cols-3 border-b border-slate-200 bg-slate-50 font-bold">
          <button type="button" onClick={() => setTab('phone')} className={`py-2.5 flex items-center justify-center gap-1 ${tab === 'phone' ? 'text-emerald-700 border-b-2 border-emerald-600 bg-white' : 'text-slate-500'}`}>
            <Search size={14} /> เบอร์โทร
          </button>
          <button type="button" onClick={() => setTab('myqr')} className={`py-2.5 flex items-center justify-center gap-1 ${tab === 'myqr' ? 'text-emerald-700 border-b-2 border-emerald-600 bg-white' : 'text-slate-500'}`}>
            <QrCode size={14} /> QR ของฉัน
          </button>
          <button type="button" onClick={() => setTab('scan')} className={`py-2.5 flex items-center justify-center gap-1 ${tab === 'scan' ? 'text-emerald-700 border-b-2 border-emerald-600 bg-white' : 'text-slate-500'}`}>
            <Camera size={14} /> สแกน QR
          </button>
        </div>

        <div className="p-4">
          {/* แท็บ 1: ค้นหาด้วยเบอร์โทร */}
          {tab === 'phone' && (
            <div className="space-y-3">
              <div className="flex gap-2">
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="กรอกเบอร์โทรศัพท์ 10 หลัก"
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-300 outline-none focus:border-emerald-500"
                />
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleFindUser(phone)}
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700"
                >
                  ค้นหา
                </button>
              </div>

              {errorMsg && <div className="text-rose-600 bg-rose-50 p-2.5 rounded-xl">{errorMsg}</div>}

              {foundUser && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-extrabold text-slate-800 text-sm">{foundUser.full_name}</div>
                    <div className="text-[11px] text-slate-600">
                      {foundUser.village_name ? `หมู่ ${foundUser.village_no} ${foundUser.village_name}` : foundUser.username_phone}
                    </div>
                  </div>
                  <button type="button" onClick={startDirectChat} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold">
                    แชทเลย
                  </button>
                </div>
              )}
            </div>
          )}

          {/* แท็บ 2: QR Code ส่วนตัว */}
          {tab === 'myqr' && (
            <div className="flex flex-col items-center text-center space-y-2.5">
              <div className="p-3 bg-white rounded-2xl border border-emerald-200 shadow-sm">
                <img src={myQrImgUrl} alt="My QR" className="w-44 h-44" />
              </div>
              <div className="font-bold text-slate-800">{currentUser?.first_name} {currentUser?.last_name}</div>
              <div className="text-[11px] text-slate-500">ให้เพื่อนสแกน หรือบันทึกรูปส่งให้เพื่อนเพื่อเพิ่มแชทและรับโอนเงิน</div>
              <a
                href={myQrImgUrl}
                download={`banrao-qr-${myId}.png`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold"
              >
                <Download size={14} /> บันทึกรูป QR
              </a>
            </div>
          )}

          {/* แท็บ 3: สแกนกล้อง + ดึงจากคลังภาพ */}
          {tab === 'scan' && (
            <div className="space-y-3">
              <div id="banrao-qr-reader" className="w-full rounded-xl overflow-hidden bg-slate-100 min-h-[220px]" />
              <div id="banrao-qr-file-tmp" className="hidden" />

              {errorMsg && <div className="text-rose-600 bg-rose-50 p-2 rounded-xl text-center">{errorMsg}</div>}

              <input ref={fileInputRef} type="file" accept="image/*" hidden onChange={handleScanFromGallery} />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-2.5 rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-800 font-bold flex items-center justify-center gap-1.5 hover:bg-emerald-100"
              >
                <ImagePlus size={16} /> เลือกรูป QR จากคลังภาพ
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}