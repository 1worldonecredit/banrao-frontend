import React, { useEffect, useRef, useState } from 'react';
import { X, QrCode, Monitor, CheckCircle2, Ban, Camera } from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || 'https://api.banrao.life';

export default function MobileQrApproveModal({ token, onClose }) {
  const [code, setCode] = useState('');
  const [challenge, setChallenge] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [camSupported, setCamSupported] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  const submitScan = async (payload) => {
    setErr('');
    setBusy(true);
    try {
      const res = await fetch(`${API_URL}/api/device-auth/qr/scan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload)
      });
      const d = await res.json();
      if (!d.success) return setErr(d.message || 'ไม่พบคำขอหรือ QR หมดอายุ');
      stopCamera();
      setChallenge(d.challenge);
    } catch {
      setErr('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!('BarcodeDetector' in window)) return;
    setCamSupported(true);
    let stopped = false;

    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (stopped) { stream.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;

        const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
        const scanLoop = async () => {
          if (stopped || !videoRef.current || challenge) return;
          try {
            const codes = await detector.detect(videoRef.current);
            const raw = codes?.[0]?.rawValue || '';
            if (raw.startsWith('BANRAO_LOGIN:')) {
              await submitScan({ qr_payload: raw });
              return;
            }
          } catch {}
          setTimeout(scanLoop, 500);
        };
        setTimeout(scanLoop, 700);
      } catch {
        setCamSupported(false);
      }
    })();

    return () => {
      stopped = true;
      stopCamera();
    };
  }, []);

  const handleRespond = async (action) => {
    if (!challenge || busy) return;
    setBusy(true);
    try {
      const res = await fetch(`${API_URL}/api/device-auth/qr/respond`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ challenge_id: challenge.challenge_id, action })
      });
      const d = await res.json();
      alert(d.message || (action === 'APPROVE' ? 'อนุมัติแล้ว' : 'เตะออกแล้ว'));
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[230] bg-black/80 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl">
        <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2 font-extrabold text-sm">
            <QrCode size={18} className="text-emerald-400" /> สแกนอนุมัติเข้าคอมพิวเตอร์
          </div>
          <button type="button" onClick={() => { stopCamera(); onClose(); }} className="p-1 text-slate-300"><X size={18} /></button>
        </div>

        <div className="p-5 space-y-4">
          {!challenge ? (
            <>
              {camSupported ? (
                <div className="rounded-2xl overflow-hidden bg-black aspect-square relative">
                  <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                  <div className="absolute inset-8 border-2 border-emerald-400 rounded-2xl pointer-events-none" />
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
                  <Camera size={16} className="shrink-0" /> เบราว์เซอร์นี้ไม่รองรับสแกน QR อัตโนมัติ ให้กรอกรหัส 6 หลักที่แสดงใต้ QR บนคอมฯ ได้เลยครับ
                </div>
              )}

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700">หรือกรอกรหัส 6 หลักใต้ QR บนหน้าคอมฯ</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="000000"
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-center font-mono text-lg tracking-widest font-black"
                  />
                  <button
                    type="button"
                    disabled={busy || code.length !== 6}
                    onClick={() => submitScan({ short_code: code })}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black disabled:opacity-50"
                  >
                    ตรวจสอบ
                  </button>
                </div>
              </div>
              {err && <div className="text-xs font-bold text-rose-600">{err}</div>}
            </>
          ) : (
            <div className="space-y-3 text-sm">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1 text-xs">
                <div className="flex items-center gap-2 font-black text-slate-900 text-sm">
                  <Monitor size={18} className="text-emerald-600" /> {challenge.device_name || 'คอมพิวเตอร์'}
                </div>
                <div>IP: <b>{challenge.ip_address || '-'}</b></div>
                <div className="text-slate-600 pt-1">ยืนยันอนุญาตให้เครื่องนี้เข้าสู่ระบบบ้านเราใช่หรือไม่?</div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" disabled={busy} onClick={() => handleRespond('REJECT')} className="py-2.5 rounded-xl bg-rose-600 text-white font-black text-xs flex items-center justify-center gap-1">
                  <Ban size={15} /> ไม่ใช่! เตะออก
                </button>
                <button type="button" disabled={busy} onClick={() => handleRespond('APPROVE')} className="py-2.5 rounded-xl bg-emerald-600 text-white font-black text-xs flex items-center justify-center gap-1">
                  <CheckCircle2 size={15} /> อนุมัติเข้าสู่ระบบ
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
