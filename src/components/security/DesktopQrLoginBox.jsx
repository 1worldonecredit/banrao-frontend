import React, { useEffect, useState } from 'react';
import { QrCode, RefreshCw, Ban, Smartphone } from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || 'https://api.banrao.life';

export default function DesktopQrLoginBox({ onLoginSuccess }) {
  const [challenge, setChallenge] = useState(null);
  const [status, setStatus] = useState('LOADING');
  const [secsLeft, setSecsLeft] = useState(120);

  const createQr = async () => {
    setStatus('LOADING');
    try {
      const res = await fetch(`${API_URL}/api/device-auth/qr/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      const d = await res.json();
      if (d.success) {
        setChallenge(d);
        setSecsLeft(d.expires_in_sec || 120);
        setStatus('PENDING');
      }
    } catch {
      setStatus('EXPIRED');
    }
  };

  useEffect(() => {
    createQr();
  }, []);

  useEffect(() => {
    if (!['PENDING', 'SCANNED'].includes(status)) return;
    const t = setInterval(() => setSecsLeft((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [status]);

  useEffect(() => {
    if (!challenge || !['PENDING', 'SCANNED'].includes(status)) return;
    const poll = setInterval(async () => {
      try {
        const res = await fetch(
          `${API_URL}/api/device-auth/qr/status?challenge_id=${encodeURIComponent(challenge.challenge_id)}&poll_token=${encodeURIComponent(challenge.poll_token)}`
        );
        const d = await res.json();
        if (d.status === 'APPROVED' && d.token) {
          clearInterval(poll);
          onLoginSuccess(d.token, d.user || d.userData, d.session_token || '');
        } else if (['SCANNED', 'EXPIRED', 'REJECTED_KICKED'].includes(d.status)) {
          setStatus(d.status);
        }
      } catch {}
    }, 2000);
    return () => clearInterval(poll);
  }, [challenge, status, onLoginSuccess]);

  const qrImgUrl = challenge?.qr_payload
    ? `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(challenge.qr_payload)}`
    : '';

  return (
    <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-lg max-w-sm mx-auto text-center space-y-4">
      <div className="flex items-center justify-center gap-2 text-emerald-700 font-black text-base">
        <QrCode size={22} /> เข้าสู่ระบบด้วย QR จากมือถือ
      </div>
      <div className="text-xs text-slate-600 flex items-center justify-center gap-1">
        <Smartphone size={14} /> เปิดแอปบ้านเราบนมือถือเครื่องหลัก แล้วสแกน QR นี้
      </div>

      {status === 'REJECTED_KICKED' ? (
        <div className="p-5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 space-y-3">
          <Ban size={36} className="mx-auto" />
          <div className="font-black text-sm">มือถือเครื่องหลักปฏิเสธการเข้าระบบ</div>
          <button type="button" onClick={createQr} className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold">
            สร้าง QR ใหม่
          </button>
        </div>
      ) : status === 'EXPIRED' ? (
        <div className="p-5 rounded-2xl bg-slate-100 space-y-3">
          <div className="font-bold text-slate-700 text-sm">QR Code หมดอายุแล้ว</div>
          <button type="button" onClick={createQr} className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1">
            <RefreshCw size={14} /> รีเฟรช QR
          </button>
        </div>
      ) : (
        <>
          <div className="w-56 h-56 mx-auto rounded-2xl border-2 border-emerald-200 flex items-center justify-center bg-white overflow-hidden">
            {qrImgUrl ? <img src={qrImgUrl} alt="Login QR" className="w-full h-full object-contain p-2" /> : <span className="text-xs text-slate-400">กำลังสร้าง QR...</span>}
          </div>

          {challenge?.short_code && (
            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
              <div className="text-[11px] text-emerald-800 font-bold">หรือกรอกรหัส 6 หลักนี้บนมือถือ</div>
              <div className="text-2xl font-mono font-black tracking-[0.25em] text-emerald-900">{challenge.short_code}</div>
            </div>
          )}

          <div className="text-xs font-bold text-slate-500">
            {status === 'SCANNED'
              ? '⏳ สแกนแล้ว กำลังรอคุณกดอนุมัติบนมือถือ...'
              : `หมดอายุใน ${secsLeft} วินาที`}
          </div>
        </>
      )}
    </div>
  );
}
