import { useState, useEffect, useRef, useCallback } from 'react';

const API_URL = import.meta.env.VITE_API_URL || 'https://api.banrao.life';

export default function useCyrusVoice(pageCode) {
  const [scripts, setScripts] = useState({});
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const audioRef = useRef(null);
  const pendingRef = useRef(null);

  const stop = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    setIsSpeaking(false);
  }, []);

  useEffect(() => {
    fetch(`${API_URL}/api/public/cyrus-scripts/${pageCode}`)
      .then((r) => r.json())
      .then((res) => {
        if (res.success && Array.isArray(res.data)) {
          const map = {};
          res.data.forEach((row) => { map[row.step_key] = row; });
          setScripts(map);
        }
      })
      .catch(() => {});
    return stop;
  }, [pageCode, stop]);

  const speak = useCallback((stepKey, vars = {}, onEnd = null) => {
    stop();
    if (!voiceEnabled) return;
    const item = scripts[stepKey];
    if (!item || !item.speech_text) return;

    let text = String(item.speech_text);
    Object.entries(vars).forEach(([k, v]) => {
      text = text.replace(new RegExp(`\\{\\{${k}\\}\\}`, 'g'), v || '');
    });
    text = text.replace(/\bCyrus\b/gi, 'ไซรัส').replace(/\bAI\b/gi, 'เอไอ');

    const audio = new Audio(`${API_URL}/api/public/tts?text=${encodeURIComponent(text)}`);
    audio.playbackRate = Number(item.speech_rate) || 1.1;
    audioRef.current = audio;

    audio.onplay = () => setIsSpeaking(true);
    audio.onended = () => { setIsSpeaking(false); if (onEnd) onEnd(); };
    audio.onerror = () => setIsSpeaking(false);

    audio.play().catch(() => {
      setIsSpeaking(false);
      pendingRef.current = { stepKey, vars, onEnd };
    });
  }, [voiceEnabled, scripts, stop]);

  useEffect(() => {
    const unlock = () => {
      if (pendingRef.current) {
        const { stepKey, vars, onEnd } = pendingRef.current;
        pendingRef.current = null;
        speak(stepKey, vars, onEnd);
      }
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, [speak]);

  const toggleVoice = () => {
    if (voiceEnabled) { stop(); pendingRef.current = null; }
    setVoiceEnabled((v) => !v);
  };

  return { scripts, voiceEnabled, isSpeaking, speak, stop, toggleVoice };
}