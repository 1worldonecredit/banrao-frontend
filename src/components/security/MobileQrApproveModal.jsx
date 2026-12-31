import React, { useEffect, useRef, useState } from 'react';
import { X, QrCode, Monitor, CheckCircle2, Ban, Camera, RefreshCw } from 'lucide-react';
import jsQR from 'jsqr';

const API_URL = import.meta.env.VITE_API_URL || 'https://api.banrao.life';

export default function MobileQrApproveModal({ token, onClose }) {
  const [code, setCode] = useState('');
  const [challenge, setChallenge] = useState(null);
  const [err, setErr] = useState('');
  const [camErr, setCamErr] = useState('');
  const [camReady, setCamReady] = useState(false);
  const [busy, setBusy] = useState(false);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);
  const streamRef = useRef(null);
  const scanTimerRef = useRef(null);
  const stoppedRef = useRef(false);
  const scanningLockRef = useRef(false);

  const stopCamera = () => {
    if (scanTimerRef.current) {
      clearTimeout(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCamReady(false);
  };

  const submitScan = async (payload) => {
    setErr('');
    setBusy(true);
    try {
      const res = await fetch(`${API_URL}/api/device-auth/qr/scan`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });
      const d = await res.json();
      if (!d.success) {
        setErr(d.message || 'ไม่พบคำขอหรือ QR หมดอายุ');
        return false;
      }
      stopCamera();
      setChallenge(d.challenge);
      return true;
    } catch {
      setErr('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ');
      return false;
    } finally {
      setBusy(false);
    }
  };

  // สแกน QR จากการถ่ายรูปด้วยกล้องมือถือจริง (ใช้ได้ 100% บน iPhone ทุกเบราว์เซอร์)
  const handlePhotoQr = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErr('');
    setBusy(true);
    const imgUrl = URL.createObjectURL(file);

    try {
      const img = await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = imgUrl;
      });

      const canvas = canvasRef.current;
      if (!canvas) throw new Error('no canvas');

      const maxDim = 1200;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(1, Math.floor(img.width * scale));
      const h = Math.max(1, Math.floor(img.height * scale));
      canvas.width = w;
      canvas.height = h;

      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, w, h);
      const imageData = ctx.getImageData(0, 0, w, h);
      const decoded = jsQR(imageData.data, w, h, { inversionAttempts: 'attemptBoth' });
      const raw = decoded?.data ? String(decoded.data).trim() : '';

      if (!raw.startsWith('BANRAO_LOGIN:')) {
        setErr('ไม่พบ QR ของบ้านเราในภาพ กรุณาถ่ายให้เห็นกรอบ QR ชัดขึ้น หรือกรอกรหัส 6 หลักครับ');
        return;
      }

      await submitScan({ qr_payload: raw });
    } catch {
      setErr('อ่านภาพไม่สำเร็จ กรุณาลองถ่ายใหม่หรือกรอกรหัส 6 หลักครับ');
    } finally {
      URL.revokeObjectURL(imgUrl);
      setBusy(false);
    }
  };

  const startCamera = async () => {
    stopCamera();
    setCamErr('');
    setErr('');
    scanningLockRef.current = false;

    if (!window.isSecureContext) {
      setCamErr('เว็บไม่ได้เปิดผ่าน HTTPS กรุณาเปิด https://banrao.life หรือกดปุ่ม "ถ่ายรูปสแกน QR" ด้านล่างครับ');
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCamErr('เบราว์เซอร์นี้จำกัดกล้องสด (แนะนำเปิดด้วย Safari หรือกดปุ่ม "ถ่ายรูปสแกน QR" ด้านล่างครับ)');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 720 },
          height: { ideal: 720 }
        },
        audio: false
      });

      if (stoppedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setCamReady(true);

      const scanFrame = async () => {
        if (stoppedRef.current || !streamRef.current) return;

        const video = videoRef.current;
        const canvas = canvasRef.current;

        if (!scanningLockRef.current && video && canvas && video.readyState >= 2 && video.videoWidth > 0) {
          const maxDim = 640;
          const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
          const w = Math.max(1, Math.floor(video.videoWidth * scale));
          const h = Math.max(1, Math.floor(video.videoHeight * scale));

          if (canvas.width !== w) canvas.width = w;
          if (canvas.height !== h) canvas.height = h;

          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(video, 0, 0, w, h);
            const imageData = ctx.getImageData(0, 0, w, h);
            const decoded = jsQR(imageData.data, w, h, {
              inversionAttempts: 'attemptBoth'
            });

            const raw = decoded?.data ? String(decoded.data).trim() : '';
            if (raw.startsWith('BANRAO_LOGIN:')) {
              scanningLockRef.current = true;
              try { navigator.vibrate?.(120); } catch {}
              const ok = await submitScan({ qr_payload: raw });
              if (ok) return;
              setTimeout(() => {
                scanningLockRef.current = false;
              }, 1500);
            }
          }
        }

        if (!stoppedRef.current && streamRef.current) {
          scanTimerRef.current = setTimeout(scanFrame, 250);
        }
      };

      scanTimerRef.current = setTimeout(scanFrame, 500);
    } catch (e) {
      if (e?.name === 'NotAllowedError') {
        setCamErr('ยังไม่ได้อนุญาตสิทธิ์กล้อง กรุณากดอนุญาตกล้องในการตั้งค่าเว็บ หรือกดปุ่ม "ถ่ายรูปสแกน QR" ด้านล่างครับ');
      } else {
        setCamErr('ไม่สามารถเปิดกล้องสดได้ กดปุ่ม "ถ่ายรูปสแกน QR" ด้านล่างแทนได้เลยครับ');
      }
    }
  };

  useEffect(() => {
    stoppedRef.current = false;
    startCamera();
    return () => {
      stoppedRef.current = true;
      stopCamera();
    };
  }, []);

  const handleRespond = async (action) => {
    if (!challenge || busy) return;
    setBusy(true);
    try {
      const res = await fetch(`${API_URL}/api/device-auth/qr/respond`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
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
          <button
            type="button"
            onClick={() => {
              stoppedRef.current = true;
              stopCamera();
              onClose();
            }}
            className="p-1 text-slate-300"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {!challenge ? (
            <>
              <canvas ref={canvasRef} className="hidden" />
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handlePhotoQr}
                className="hidden"
              />

              {!camErr ? (
                <div className="rounded-2xl overflow-hidden bg-black aspect-square relative">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-8 border-2 border-emerald-400 rounded-2xl pointer-events-none shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
                  <div className="absolute bottom-2.5 inset-x-0 text-center text-[11px] font-bold text-white drop-shadow">
                    {camReady ? 'ส่องกรอบสีเขียวไปที่ QR บนหน้าจอคอมพิวเตอร์' : 'กำลังเปิดกล้อง...'}
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2.5">
                  <div className="flex items-start gap-2">
                    <Camera size={16} className="shrink-0 mt-0.5" />
                    <span>{camErr}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black inline-flex items-center gap-1.5"
                    >
                      <Camera size={14} /> ถ่ายรูปสแกน QR
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={startCamera}
                      className="px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <RefreshCw size={13} /> ลองกล้องสดอีกครั้ง
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700">
                  หรือกรอกรหัส 6 หลักใต้ QR บนหน้าคอมฯ
                </label>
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
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleRespond('REJECT')}
                  className="py-2.5 rounded-xl bg-rose-600 text-white font-black text-xs flex items-center justify-center gap-1"
                >
                  <Ban size={15} /> ไม่ใช่! เตะออก
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleRespond('APPROVE')}
                  className="py-2.5 rounded-xl bg-emerald-600 text-white font-black text-xs flex items-center justify-center gap-1"
                >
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
