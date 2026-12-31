import React, { useEffect, useRef, useState } from 'react';
import ChatCallModal from './ChatCallModal';
import { unlockCallAudio } from '../../utils/callRingtone';

const API_URL = import.meta.env.VITE_API_URL || 'https://api.banrao.life';

export default function GlobalCallListener({ currentUser }) {
  const myId = String(currentUser?.account_id || '');
  const myName =
    [currentUser?.first_name, currentUser?.last_name].filter(Boolean).join(' ').trim() ||
    currentUser?.full_name ||
    currentUser?.name ||
    'สมาชิกบ้านเรา';

  const [activeCall, setActiveCall] = useState(null);
  const activeCallRef = useRef(null);

  useEffect(() => {
    activeCallRef.current = activeCall;
  }, [activeCall]);

  useEffect(() => {
    if (!myId) return;
    const onFirstInteract = () => {
      unlockCallAudio();
      if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission().catch(() => {});
      }
    };
    window.addEventListener('pointerdown', onFirstInteract, { once: true });
    window.addEventListener('keydown', onFirstInteract, { once: true });
    return () => {
      window.removeEventListener('pointerdown', onFirstInteract);
      window.removeEventListener('keydown', onFirstInteract);
    };
  }, [myId]);

  useEffect(() => {
    const onStartCall = (e) => {
      const { callType, peerId, peerName, roomId } = e.detail || {};
      if (!peerId || !myId) return;
      unlockCallAudio();
      setActiveCall({
        callType: callType || 'VOICE',
        peerId: String(peerId),
        peerName: peerName || 'ผู้ใช้งาน',
        roomId: roomId || null,
        callId: null,
        incomingOffer: null
      });
    };
    window.addEventListener('banraoStartCall', onStartCall);
    return () => window.removeEventListener('banraoStartCall', onStartCall);
  }, [myId]);

  useEffect(() => {
    if (!myId) return;
    const poll = async () => {
      try {
        const res = await fetch(`${API_URL}/api/chat/call/signal?account_id=${myId}`);
        const d = await res.json();
        if (!d.success || !Array.isArray(d.signals)) return;

        for (const sig of d.signals) {
          if (sig.type === 'OFFER') {
            if (activeCallRef.current) {
              fetch(`${API_URL}/api/chat/call/signal`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  call_id: sig.call_id,
                  to_account_id: sig.from_account_id,
                  from_account_id: myId,
                  type: 'BUSY'
                })
              }).catch(() => {});
              continue;
            }

            setActiveCall({
              callType: sig.call_type || 'VOICE',
              incomingOffer: sig.payload,
              callId: sig.call_id,
              roomId: sig.room_id || null,
              peerId: String(sig.from_account_id),
              peerName: sig.from_name || 'สายเรียกเข้า'
            });

            if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
              try {
                const n = new Notification(
                  sig.call_type === 'VIDEO' ? `📹 วิดีโอคอลจาก ${sig.from_name}` : `📞 สายโทรเข้าจาก ${sig.from_name}`,
                  { body: 'แตะเพื่อเปิดแอปบ้านเราและรับสาย', requireInteraction: true }
                );
                n.onclick = () => { window.focus(); n.close(); };
              } catch {}
            }
          } else {
            window.dispatchEvent(new CustomEvent('banraoCallSignal', { detail: sig }));
          }
        }
      } catch {}
    };

    poll();
    const t = setInterval(poll, 2000);
    return () => clearInterval(t);
  }, [myId]);

  if (!activeCall) return null;

  return (
    <ChatCallModal
      myId={myId}
      myName={myName}
      peerId={activeCall.peerId}
      peerName={activeCall.peerName}
      roomId={activeCall.roomId}
      callType={activeCall.callType}
      callId={activeCall.callId}
      incomingOffer={activeCall.incomingOffer}
      onClose={() => setActiveCall(null)}
    />
  );
}
