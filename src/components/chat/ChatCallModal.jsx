import React, { useEffect, useRef, useState } from 'react';
import { PhoneOff, Mic, MicOff, Video, VideoOff, PhoneIncoming } from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || 'https://api.banrao.life';
const ICE_SERVERS = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };

export default function ChatCallModal({
  myId,
  myName,
  peerId,
  peerName,
  roomId,
  callType = 'VOICE', // 'VOICE' | 'VIDEO'
  incomingOffer = null, // ถ้าเป็นสายเข้าจะมี object offer
  onClose
}) {
  const [status, setStatus] = useState(incomingOffer ? 'RINGING' : 'CALLING'); // RINGING | CALLING | CONNECTED
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(callType === 'VIDEO');

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const pcRef = useRef(null);
  const localStreamRef = useRef(null);

  const sendSignal = async (type, payload = null) => {
    try {
      await fetch(`${API_URL}/api/chat/call/signal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to_account_id: peerId,
          from_account_id: myId,
          from_name: myName,
          room_id: roomId,
          call_type: callType,
          type,
          payload
        })
      });
    } catch {}
  };

  const cleanup = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
  };

  const initPeer = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: callType === 'VIDEO'
    });
    localStreamRef.current = stream;
    if (localVideoRef.current) localVideoRef.current.srcObject = stream;

    const pc = new RTCPeerConnection(ICE_SERVERS);
    pcRef.current = pc;

    stream.getTracks().forEach((track) => pc.addTrack(track, stream));

    pc.ontrack = (e) => {
      if (remoteVideoRef.current && e.streams[0]) {
        remoteVideoRef.current.srcObject = e.streams[0];
      }
    };

    pc.onicecandidate = (e) => {
      if (e.candidate) sendSignal('ICE', e.candidate);
    };

    return pc;
  };

  // กรณีเป็นฝ่ายโทรออก -> สร้าง Offer ส่งทันที
  useEffect(() => {
    if (incomingOffer) return;
    (async () => {
      try {
        const pc = await initPeer();
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        await sendSignal('OFFER', offer);
      } catch {
        alert('ไม่สามารถเข้าถึงไมโครโฟนหรือกล้องได้ กรุณาอนุญาตสิทธิ์บนเบราว์เซอร์');
        onClose();
      }
    })();
    return cleanup;
  }, []);

  // รับสายเข้า
  const handleAcceptCall = async () => {
    try {
      const pc = await initPeer();
      await pc.setRemoteDescription(new RTCSessionDescription(incomingOffer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await sendSignal('ANSWER', answer);
      setStatus('CONNECTED');
    } catch {
      alert('ไม่สามารถเปิดไมโครโฟนหรือกล้องได้');
      onClose();
    }
  };

  // รับสัญญาณ ANSWER / ICE / HANGUP ระหว่างโทร
  useEffect(() => {
    const onSignalEvent = async (e) => {
      const sig = e.detail;
      if (!sig || String(sig.from_account_id) !== String(peerId)) return;
      if (sig.type === 'ANSWER' && pcRef.current) {
        await pcRef.current.setRemoteDescription(new RTCSessionDescription(sig.payload));
        setStatus('CONNECTED');
      } else if (sig.type === 'ICE' && pcRef.current && sig.payload) {
        try {
          await pcRef.current.addIceCandidate(new RTCIceCandidate(sig.payload));
        } catch {}
      } else if (sig.type === 'HANGUP' || sig.type === 'REJECT') {
        cleanup();
        onClose();
      }
    };
    window.addEventListener('banraoCallSignal', onSignalEvent);
    return () => window.removeEventListener('banraoCallSignal', onSignalEvent);
  }, [peerId, onClose]);

  const handleHangup = async () => {
    await sendSignal(status === 'RINGING' ? 'REJECT' : 'HANGUP');
    cleanup();
    onClose();
  };

  const toggleMic = () => {
    const track = localStreamRef.current?.getAudioTracks()?.[0];
    if (track) {
      track.enabled = !track.enabled;
      setMicOn(track.enabled);
    }
  };

  const toggleCam = () => {
    const track = localStreamRef.current?.getVideoTracks()?.[0];
    if (track) {
      track.enabled = !track.enabled;
      setCamOn(track.enabled);
    }
  };

  return (
    <div className="fixed inset-0 z-[170] bg-slate-950 text-white flex flex-col items-center justify-between p-6">
      <div className="text-center mt-6 z-10">
        <div className="text-xs text-emerald-400 font-bold uppercase tracking-wider">
          {callType === 'VIDEO' ? 'Video Call เข้ารหัส' : 'โทรเสียงเข้ารหัส'}
        </div>
        <div className="text-2xl font-black mt-1">{peerName}</div>
        <div className="text-sm text-slate-300 mt-1">
          {status === 'RINGING' ? 'กำลังโทรเข้า...' : status === 'CALLING' ? 'กำลังเรียกสาย...' : 'กำลังสนทนา'}
        </div>
      </div>

      {/* วิดีโอคู่สนทนา + วิดีโอเรา */}
      <div className="relative w-full max-w-md flex-1 my-4 rounded-3xl overflow-hidden bg-slate-900 flex items-center justify-center">
        <video
          ref={remoteVideoRef}
          autoPlay
          playsInline
          className={`w-full h-full object-cover ${callType === 'VOICE' ? 'hidden' : ''}`}
        />
        {callType === 'VOICE' && (
          <div className="w-28 h-28 rounded-full bg-emerald-600/30 border-4 border-emerald-400 flex items-center justify-center text-4xl font-black">
            {(peerName || 'ส').charAt(0)}
          </div>
        )}
        {callType === 'VIDEO' && (
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            className="absolute bottom-3 right-3 w-24 h-36 object-cover rounded-2xl border-2 border-white shadow-lg"
          />
        )}
      </div>

      {/* ปุ่มควบคุม */}
      <div className="flex items-center gap-5 mb-4 z-10">
        {status === 'RINGING' ? (
          <>
            <button type="button" onClick={handleAcceptCall} className="w-16 h-16 rounded-full bg-emerald-500 hover:bg-emerald-600 flex items-center justify-center shadow-lg">
              <PhoneIncoming size={28} />
            </button>
            <button type="button" onClick={handleHangup} className="w-16 h-16 rounded-full bg-rose-600 hover:bg-rose-700 flex items-center justify-center shadow-lg">
              <PhoneOff size={28} />
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={toggleMic} className={`w-14 h-14 rounded-full flex items-center justify-center ${micOn ? 'bg-slate-800' : 'bg-rose-600'}`}>
              {micOn ? <Mic size={22} /> : <MicOff size={22} />}
            </button>
            {callType === 'VIDEO' && (
              <button type="button" onClick={toggleCam} className={`w-14 h-14 rounded-full flex items-center justify-center ${camOn ? 'bg-slate-800' : 'bg-rose-600'}`}>
                {camOn ? <Video size={22} /> : <VideoOff size={22} />}
              </button>
            )}
            <button type="button" onClick={handleHangup} className="w-16 h-16 rounded-full bg-rose-600 hover:bg-rose-700 flex items-center justify-center shadow-lg">
              <PhoneOff size={28} />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
