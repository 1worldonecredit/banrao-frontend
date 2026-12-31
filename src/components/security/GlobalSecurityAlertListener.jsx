import React, { useEffect, useState } from 'react';
import { ShieldAlert, Smartphone, Monitor, CheckCircle2, Ban } from 'lucide-react';
import MobileQrApproveModal from './MobileQrApproveModal';

const API_URL = import.meta.env.VITE_API_URL || 'https://api.banrao.life';

function playSecurityBeep() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    [980, 740, 980].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.18);
      gain.gain.setValueAtTime(0.25, ctx.currentTime + i * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.18 + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.18);
      osc.stop(ctx.currentTime + i * 0.18 + 0.17);
    });
    navigator.vibrate?.([250, 120, 250]);
  } catch {}
}

export default function GlobalSecurityAlertListener({ token, onForceLogout }) {
  const [alertItem, setAlertItem] = useState(null);
  const [showQrApprove, setShowQrApprove] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const openQr = () => setShowQrApprove(true);
    window.addEventListener('banraoOpenQrApprove', openQr);
    return () => window.removeEventListener('banraoOpenQrApprove', openQr);
  }, []);

  useEffect(() => {
    if (!token) return;
    let lastAlertId = null;

    const pollAlerts = async () => {
      try {
        const res = await fetch(`${API_URL}/api/device-auth/alerts/pending`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.status === 401) {
          const d = await res.json().catch(() => ({}));
          if (d.code === 'SESSION_REVOKED' && onForceLogout) onForceLogout();
          return;
        }
        const d = await res.json();
        const first = d?.alerts?.[0] || null;
        if (first && first.alert_id !== lastAlertId) {
          lastAlertId = first.alert_id;
          setAlertItem(first);
          playSecurityBeep();
        } else if (!first) {
          setAlertItem(null);
        }
      } catch {}
    };

    pollAlerts();
    const t = setInterval(pollAlerts, 3000);
    return () => clearInterval(t);
  }, [token, onForceLogout]);

  const handleRespond = async (action) => {
    if (!alertItem || busy) return;
    setBusy(true);
    try {
      const res = await fetch(`${API_URL}/api/device-auth/alerts/respond`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ alert_id: alertItem.alert_id, action })
      });
      const d = await res.json();
      setAlertItem(null);
      if (d.status === 'REPLACED' && onForceLogout) {
        alert('สลับให้มือถือเครื่องใหม่เป็นเครื่องหลักแล้ว เครื่องนี้จะออกจากระบบ');
        onForceLogout();
      } else if (d.status === 'REJECTED_KICKED') {
        alert('เตะคำขอเข้าระบบออกแล้ว หากไม่ใช่คุณแนะนำให้เปลี่ยนรหัสผ่านทันที');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {alertItem && (
        <div className="fixed inset-0 z-[220] bg-black/75 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl border-2 border-rose-500">
            <div className="bg-rose-600 text-white px-5 py-4 flex items-center gap-3">
              <ShieldAlert size={28} className="shrink-0 animate-pulse" />
              <div>
                <div className="font-black text-base">มีคนพยายามเข้าระบบ!</div>
                <div className="text-xs text-rose-100">ใช่คุณหรือไม่? กรุณาตรวจสอบทันที</div>
              </div>
            </div>

            <div className="p-5 space-y-3 text-sm text-slate-800">
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                <div className="flex items-center gap-2 font-extrabold text-slate-900">
                  {alertItem.device_type === 'MOBILE' ? <Smartphone size={16} /> : <Monitor size={16} />}
                  {alertItem.device_name || 'อุปกรณ์ไม่ทราบชื่อ'}
                </div>
                <div className="text-slate-600">IP: <b>{alertItem.ip_address || '-'}</b></div>
                <div className="text-slate-600">
                  เวลา: <b>{new Date(alertItem.created_at).toLocaleString('th-TH')}</b>
                </div>
                <div className="text-rose-700 font-bold pt-1">
                  {alertItem.alert_type === 'DESKTOP_PASSWORD_BLOCKED'
                    ? 'มีการใส่รหัสผ่านจากเครื่องคอมพิวเตอร์ (ระบบบล็อกไว้ให้แล้ว)'
                    : 'มีมือถือเครื่องที่ 2 พยายามเข้าสู่ระบบด้วยบัญชีของคุณ'}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleRespond('REJECT')}
                  className="py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs flex items-center justify-center gap-1"
                >
                  <Ban size={15} /> ไม่ใช่! เตะออกเลย
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleRespond('APPROVE')}
                  className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-1"
                >
                  <CheckCircle2 size={15} />
                  {alertItem.alert_type === 'SECOND_MOBILE_ATTEMPT' ? 'ใช่ (ย้ายเครื่องหลัก)' : 'ใช่ ฉันเอง'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showQrApprove && (
        <MobileQrApproveModal token={token} onClose={() => setShowQrApprove(false)} />
      )}
    </>
  );
}
