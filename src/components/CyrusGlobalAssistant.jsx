import React, { useState, useEffect, useRef, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Sparkles, Mic, MicOff, Volume2, VolumeX, X, Send, Loader2,
  ShieldCheck, ShieldAlert, Lock, KeyRound, HelpCircle, StopCircle,
  Delete, RotateCcw, MapPin, Star, Clock, Utensils, ShoppingBag,
  Navigation, PhoneCall, Maximize2, Minimize2, CheckCircle2, GripVertical,
  Store, Truck
} from "lucide-react";

const RAW_API_URL = import.meta.env.VITE_API_URL || "[https://api.banrao.life](https://api.banrao.life)";
const API_URL = String(RAW_API_URL).trim().replace(/^\[.*\]\((.*)\)$/, "$1").replace(/\/+$/, "");

const SESSION_STORAGE_KEY = "cyrus_trust_session_v1";
const FAB_POS_KEY = "cyrus_fab_pos_v1";

function loadSavedSession(accountId) {
  if (!accountId) return null;
  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed.account_id === accountId &&
      parsed.session_token &&
      parsed.expires_at &&
      new Date(parsed.expires_at).getTime() > Date.now()
    ) {
      return parsed;
    }
  } catch {}
  return null;
}

function saveSession(accountId, sessionObj) {
  try {
    if (!sessionObj) { sessionStorage.removeItem(SESSION_STORAGE_KEY); return; }
    sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ account_id: accountId, ...sessionObj }));
  } catch {}
}

function cleanUserDisplayName(raw) {
  return String(raw || "")
    .replace(/^(ผู้ใหญ่บ้าน|ผู้ใหญ่|ผู้ช่วยผู้ใหญ่บ้าน|ผู้ช่วย|กำนัน|อสม\.?|คุณ)\s*/g, "")
    .trim() || "ผู้ใช้งาน";
}

function splitTextForTTS(text, maxLen = 150) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];
  const words = clean.split(" ");
  const chunks = [];
  let current = "";
  for (const w of words) {
    if ((current + " " + w).trim().length <= maxLen) current = (current + " " + w).trim();
    else { if (current) chunks.push(current); current = w; }
  }
  if (current) chunks.push(current);
  return chunks;
}

export default function CyrusGlobalAssistant() {
  const location = useLocation();
  const navigate = useNavigate();

  const [userData, setUserData] = useState(() => {
    try { return JSON.parse(localStorage.getItem("userData") || "{}"); } catch { return {}; }
  });

  useEffect(() => {
    try { setUserData(JSON.parse(localStorage.getItem("userData") || "{}")); } catch { setUserData({}); }
  }, [location.pathname]);

  const accountId = userData?.account_id || userData?.id || null;
  const rawName = userData?.nickname || userData?.first_name || userData?.full_name || "ผู้ใช้งาน";
  const cleanName = cleanUserDisplayName(rawName);

  const pathname = String(location.pathname || "/").toLowerCase();
 const shouldHide =
  !accountId ||
  pathname.startsWith("/manage-population") ||
  pathname.startsWith("/merchant-studio") ||
  pathname.startsWith("/login") ||
  pathname.startsWith("/register");


  const [isOpen, setIsOpen] = useState(false);
  const [isVrFullMode, setIsVrFullMode] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [autoListen, setAutoListen] = useState(true);
  const [status, setStatus] = useState("IDLE");
  const [interimText, setInterimText] = useState("");
  const [manualInput, setManualInput] = useState("");
  const [messages, setMessages] = useState([]);

  // พิกัด GPS สด + เวทีแสดงภาพ Zero-UI + ตะกร้าเสียง
  const [userGps, setUserGps] = useState(null);
  const [visualStage, setVisualStage] = useState(null);
  const [commerceState, setCommerceState] = useState({ active_shop_id: null, cart: [] });

  // ตำแหน่งปุ่มลอยแบบลากย้ายได้อิสระ (ค่าเริ่มต้นอยู่เหนือปุ่มออเดอร์ไม่ซ้อนกัน)
  const [fabPos, setFabPos] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(FAB_POS_KEY) || "null");
      if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) return saved;
    } catch {}
    if (typeof window !== "undefined") {
      return { x: Math.max(12, window.innerWidth - 138), y: Math.max(90, window.innerHeight - 210) };
    }
    return { x: 20, y: 400 };
  });
  const dragRef = useRef({ dragging: false, moved: false, startX: 0, startY: 0, origX: 0, origY: 0 });

  // สถานะความปลอดภัย
  const [trustSession, setTrustSession] = useState(null);
  const [securityProfile, setSecurityProfile] = useState(null);
  const [showPinPad, setShowPinPad] = useState(false);
  const [pinDigits, setPinDigits] = useState("");
  const [pinError, setPinError] = useState("");
  const [isVerifyingPin, setIsVerifyingPin] = useState(false);
  const [pendingChallenge, setPendingChallenge] = useState(null);
  const [showVerifyChoice, setShowVerifyChoice] = useState(false);

  const audioRef = useRef(null);
  const speakSessionRef = useRef(0);
  const recognitionRef = useRef(null);
  const chatEndRef = useRef(null);
  const isMountedRef = useRef(true);
  const voiceEnabledRef = useRef(voiceEnabled);
  const autoListenRef = useRef(autoListen);
  const messagesRef = useRef(messages);
  const commerceStateRef = useRef(commerceState);

  useEffect(() => { voiceEnabledRef.current = voiceEnabled; }, [voiceEnabled]);
  useEffect(() => { autoListenRef.current = autoListen; }, [autoListen]);
  useEffect(() => { messagesRef.current = messages; }, [messages]);
  useEffect(() => { commerceStateRef.current = commerceState; }, [commerceState]);

  // ดึง GPS ปัจจุบันเพื่อให้ไซรัสคำนวณระยะทางร้านเป็น กม. ได้แม่นยำ
  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => setUserGps({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => {},
      { enableHighAccuracy: false, timeout: 10000 }
    );
  }, []);

  // ป้องกันปุ่มลอยหลุดขอบจอเมื่อหมุนหรือย่อหน้าต่าง
  useEffect(() => {
    const clampOnResize = () => {
      setFabPos((prev) => ({
        x: Math.min(Math.max(8, prev.x), Math.max(8, window.innerWidth - 130)),
        y: Math.min(Math.max(70, prev.y), Math.max(70, window.innerHeight - 135)),
      }));
    };
    window.addEventListener("resize", clampOnResize);
    return () => window.removeEventListener("resize", clampOnResize);
  }, []);

  useEffect(() => {
    if (!accountId) { setTrustSession(null); return; }
    setTrustSession(loadSavedSession(accountId));
  }, [accountId]);

  useEffect(() => {
    if (!trustSession?.expires_at) return;
    const msLeft = new Date(trustSession.expires_at).getTime() - Date.now();
    if (msLeft <= 0) { setTrustSession(null); saveSession(accountId, null); return; }
    const timer = setTimeout(() => { setTrustSession(null); saveSession(accountId, null); }, msLeft);
    return () => clearTimeout(timer);
  }, [trustSession, accountId]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, showPinPad, showVerifyChoice, interimText]);

  const stopSpeaking = useCallback(() => {
    speakSessionRef.current += 1;
    if (audioRef.current) {
      try { audioRef.current.pause(); audioRef.current.onended = null; audioRef.current.onerror = null; } catch {}
      audioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try { window.speechSynthesis.cancel(); } catch {}
    }
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try { recognitionRef.current.onend = null; recognitionRef.current.stop(); } catch {}
      recognitionRef.current = null;
    }
    setInterimText("");
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => { isMountedRef.current = false; stopSpeaking(); stopListening(); };
  }, [stopSpeaking, stopListening]);

  const fetchSecurityStatus = useCallback(async () => {
    if (!accountId) return null;
    try {
      const qs = new URLSearchParams({
        account_id: accountId,
        ...(trustSession?.session_token ? { session_token: trustSession.session_token } : {}),
      });
      const res = await fetch(`${API_URL}/api/cyrus/security/status?${qs.toString()}`);
      const json = await res.json();
      if (json.success && json.data) {
        setSecurityProfile(json.data);
        if (!json.data.session_verified && trustSession) {
          setTrustSession(null);
          saveSession(accountId, null);
        }
        return json.data;
      }
    } catch {}
    return null;
  }, [accountId, trustSession]);

  useEffect(() => {
    if (isOpen && accountId) {
      fetchSecurityStatus().then((prof) => {
        if (messagesRef.current.length === 0) {
          const callName = prof?.display_call_name || `คุณ${cleanName}`;
          const greet = `สวัสดีค่ะ ${callName} ไซรัสเองค่ะ อยากให้ช่วยค้นหาร้านอาหาร ร้านกาแฟ ดูเมนูพร้อมภาพ หรือสั่งอาหารจองโต๊ะ บอกไซรัสได้เลยนะคะ`;
          setMessages([{ role: "assistant", text: greet }]);
          speakText(greet, true);

        }
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, accountId]);

   const speakText = useCallback(
    (text, shouldAutoListenAfter = false) => {
      if (!text) return;
      stopSpeaking();
      stopListening();
      const mySession = speakSessionRef.current;

      const afterFinish = () => {
        if (!isMountedRef.current || speakSessionRef.current !== mySession) return;
        setStatus("IDLE");
        if (shouldAutoListenAfter && autoListenRef.current) {
          setTimeout(() => {
            if (isMountedRef.current && speakSessionRef.current === mySession) startListening();
          }, 350);
        }
      };

      if (!voiceEnabledRef.current) {
        afterFinish();
        return;
      }

      setStatus("SPEAKING");

      // เสียงภาษาไทยสำรองจากเครื่อง (ทำงานทันทีหากเสียงจากเซิร์ฟเวอร์ขัดข้อง)
      const playBrowserFallback = (fallbackText) => {
        if (typeof window !== "undefined" && "speechSynthesis" in window && fallbackText) {
          try {
            window.speechSynthesis.cancel();
            const utter = new SpeechSynthesisUtterance(fallbackText);
            utter.lang = "th-TH";
            utter.rate = 1.05;
            utter.onend = () => afterFinish();
            utter.onerror = () => afterFinish();
            window.speechSynthesis.speak(utter);
            return;
          } catch {}
        }
        afterFinish();
      };

      const chunks = splitTextForTTS(text, 150);

      const playChunk = (index) => {
        if (!isMountedRef.current || speakSessionRef.current !== mySession) return;
        if (index >= chunks.length) {
          afterFinish();
          return;
        }
        const audio = new Audio(`${API_URL}/api/public/tts?text=${encodeURIComponent(chunks[index])}`);
        audio.playbackRate = 1.08;
        audioRef.current = audio;
        audio.onended = () => playChunk(index + 1);
        audio.onerror = () => playBrowserFallback(chunks.slice(index).join(" "));
        audio.play().catch(() => playBrowserFallback(chunks.slice(index).join(" ")));
      };

      playChunk(0);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stopSpeaking, stopListening]
  );

      const mySession = speakSessionRef.current;

      const afterFinish = () => {
        if (!isMountedRef.current || speakSessionRef.current !== mySession) return;
        setStatus("IDLE");
        if (shouldAutoListenAfter && autoListenRef.current) {
          setTimeout(() => {
            if (isMountedRef.current && speakSessionRef.current === mySession) startListening();
          }, 350);
        }
      };

      if (!voiceEnabledRef.current) { afterFinish(); return; }
      setStatus("SPEAKING");
      const chunks = splitTextForTTS(text, 150);

      const playChunk = (index) => {
        if (!isMountedRef.current || speakSessionRef.current !== mySession) return;
        if (index >= chunks.length) { afterFinish(); return; }
        const audio = new Audio(`${API_URL}/api/public/tts?text=${encodeURIComponent(chunks[index])}`);
        audio.playbackRate = 1.08;
        audioRef.current = audio;
        audio.onended = () => playChunk(index + 1);
        audio.onerror = () => afterFinish();
        audio.play().catch(() => afterFinish());
      };
      playChunk(0);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stopSpeaking, stopListening]
  );

  const requestDynamicChallenge = useCallback(async () => {
    if (!accountId) return;
    setShowPinPad(false);
    setShowVerifyChoice(false);
    setStatus("THINKING");
    try {
      const res = await fetch(`${API_URL}/api/cyrus/security/challenge`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account_id: accountId, purpose: "CYRUS_GLOBAL_CHAT" }),
      });
      const json = await res.json();
      const reply = json.reply_speech || "ไม่สามารถสร้างคำถามยืนยันตัวตนได้ค่ะ";
      setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
      if (json.success && json.data?.challenge_id) {
        setPendingChallenge(json.data);
        speakText(reply, true);
      } else speakText(reply, false);
    } catch {
      setMessages((prev) => [...prev, { role: "assistant", text: "เชื่อมต่อระบบความปลอดภัยไม่สำเร็จค่ะ" }]);
    } finally {
      setStatus("IDLE");
    }
  }, [accountId, speakText]);

  const submitSilentPin = useCallback(
    async (sixDigits) => {
      if (!accountId || sixDigits.length !== 6) return;
      setIsVerifyingPin(true);
      setPinError("");
      try {
        const res = await fetch(`${API_URL}/api/cyrus/security/verify-pin`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ account_id: accountId, pin: sixDigits, purpose: "CYRUS_GLOBAL_ACCESS" }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          setPinError(json.reply_speech || "รหัส PIN ไม่ถูกต้องค่ะ");
          setPinDigits("");
          return;
        }
        setTrustSession(json.data);
        saveSession(accountId, json.data);
        setShowPinPad(false);
        setShowVerifyChoice(false);
        setPendingChallenge(null);
        setPinDigits("");
        const okMsg = json.reply_speech || "ยืนยันรหัส PIN เรียบร้อยแล้วค่ะ";
        setMessages((prev) => [...prev, { role: "assistant", text: okMsg }]);
        speakText(okMsg, true);
      } catch {
        setPinError("เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จค่ะ");
      } finally {
        setIsVerifyingPin(false);
      }
    },
    [accountId, speakText]
  );

  const handlePinKeyPress = (digit) => {
    if (isVerifyingPin || pinDigits.length >= 6) return;
    const next = pinDigits + digit;
    setPinDigits(next);
    setPinError("");
    if (next.length === 6) submitSilentPin(next);
  };

  const handleLockSession = async () => {
    stopSpeaking();
    stopListening();
    if (accountId && trustSession?.session_token) {
      try {
        await fetch(`${API_URL}/api/cyrus/security/logout-session`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ account_id: accountId, session_token: trustSession.session_token }),
        });
      } catch {}
    }
    setTrustSession(null);
    saveSession(accountId, null);
    setPendingChallenge(null);
    setShowPinPad(false);
    setMessages((prev) => [...prev, { role: "assistant", text: "ไซรัสล็อกสิทธิ์ความปลอดภัยเรียบร้อยแล้วค่ะ" }]);
  };

  const sendMessageToCyrus = useCallback(
    async (spokenText) => {
      const cleanText = String(spokenText || "").trim();
      if (!cleanText || !accountId) return;

      stopSpeaking();
      stopListening();
      setStatus("THINKING");

      const nextHistory = [...messagesRef.current, { role: "user", text: cleanText }];
      setMessages(nextHistory);

      try {
        const res = await fetch(`${API_URL}/api/cyrus/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            account_id: accountId,
            session_token: trustSession?.session_token || "",
            page_path: location.pathname,
            user_message: cleanText,
            messages: nextHistory,
            pending_challenge_id: pendingChallenge?.challenge_id || null,
            user_gps: userGps,
            commerce_state: commerceStateRef.current,
          }),
        });
        const data = await res.json();
        const reply = data.reply_speech || "ขออภัยค่ะ ไซรัสไม่ได้รับคำตอบ รบกวนพูดอีกครั้งนะคะ";

        if (!isMountedRef.current) return;
        setMessages((prev) => [...prev, { role: "assistant", text: reply }]);

        if (data.session_update) {
          setTrustSession(data.session_update);
          saveSession(accountId, data.session_update);
        }
        if (data.challenge_cleared) setPendingChallenge(null);
        if (data.require_verification) {
          setShowVerifyChoice(true);
          if (data.preferred_method === "PIN") setShowPinPad(true);
        }
        if (data.commerce_state) setCommerceState(data.commerce_state);
        if (data.visual_stage) setVisualStage(data.visual_stage);

        if (data.device_action?.type === "OPEN_URL" && data.device_action.url) {
          window.open(data.device_action.url, "_blank", "noopener,noreferrer");
        } else if (data.device_action?.type === "CALL_PHONE" && data.device_action.phone) {
          window.location.href = `tel:${data.device_action.phone}`;
        }

        if (data.navigate_to && typeof data.navigate_to === "string") {
          navigate(data.navigate_to);
        }

        const isFarewell = /พอแค่นี้|พักก่อน|ขอบคุณมาก|ปิดไมค์|ไม่เอาแล้ว/i.test(cleanText);
        speakText(reply, !isFarewell && !data.require_verification);
      } catch {
        if (!isMountedRef.current) return;
        const errMsg = "ขออภัยค่ะ เชื่อมต่อไซรัสไม่สำเร็จชั่วคราว ลองใหม่อีกครั้งนะคะ";
        setMessages((prev) => [...prev, { role: "assistant", text: errMsg }]);
        speakText(errMsg, false);
      }
    },
    [accountId, trustSession, location.pathname, pendingChallenge, userGps, navigate, stopSpeaking, stopListening, speakText]
  );

  const startListening = useCallback(() => {
    const SpeechRec =
      typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SpeechRec) {
      alert("เบราว์เซอร์นี้ไม่รองรับการสั่งด้วยเสียง สามารถพิมพ์คุยด้านล่างแทนได้ค่ะ");
      return;
    }
    stopSpeaking();
    stopListening();

    const recognition = new SpeechRec();
    recognition.lang = "th-TH";
    recognition.interimResults = true;
    recognition.continuous = false;

    let finalTranscript = "";
    recognition.onstart = () => { if (isMountedRef.current) { setStatus("LISTENING"); setInterimText(""); } };
    recognition.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalTranscript += piece;
        else interim += piece;
      }
      setInterimText(finalTranscript || interim);
    };
    recognition.onerror = () => { if (isMountedRef.current) { setStatus("IDLE"); setInterimText(""); } };
    recognition.onend = () => {
      if (!isMountedRef.current) return;
      recognitionRef.current = null;
      const txt = finalTranscript.trim();
      setInterimText("");
      if (txt) sendMessageToCyrus(txt);
      else setStatus("IDLE");
    };

    recognitionRef.current = recognition;
    try { recognition.start(); } catch { setStatus("IDLE"); }
  }, [stopSpeaking, stopListening, sendMessageToCyrus]);

  const handleMicClick = () => {
    if (status === "LISTENING") { stopListening(); setStatus("IDLE"); }
    else if (status === "SPEAKING") { stopSpeaking(); startListening(); }
    else if (status === "IDLE") startListening();
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    const txt = manualInput.trim();
    setManualInput("");
    sendMessageToCyrus(txt);
  };

  // ระบบลากย้ายปุ่มลอย "ไซรัส" (รองรับทั้งเมาส์และนิ้วแตะ)
  const handleFabPointerDown = (e) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = {
      dragging: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origX: fabPos.x,
      origY: fabPos.y,
    };
  };

  const handleFabPointerMove = (e) => {
    if (!dragRef.current.dragging) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) dragRef.current.moved = true;
    const nextX = Math.min(Math.max(8, dragRef.current.origX + dx), window.innerWidth - 130);
    const nextY = Math.min(Math.max(70, dragRef.current.origY + dy), window.innerHeight - 135);
    setFabPos({ x: nextX, y: nextY });
  };

  const handleFabPointerUp = (e) => {
    if (!dragRef.current.dragging) return;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    const wasMoved = dragRef.current.moved;
    dragRef.current.dragging = false;
    if (wasMoved) {
      try { localStorage.setItem(FAB_POS_KEY, JSON.stringify(fabPos)); } catch {}
    } else {
      setIsOpen(true);
    }
  };

  if (shouldHide) return null;

  const isVerified = Boolean(trustSession?.session_token);
  const remainMinutes = trustSession?.expires_at
    ? Math.max(1, Math.ceil((new Date(trustSession.expires_at).getTime() - Date.now()) / 60000))
    : 0;
  const cartCount = (commerceState?.cart || []).reduce((s, i) => s + Number(i.quantity || 1), 0);

  // ปุ่มลอยแบบลากย้ายได้อิสระ
  if (!isOpen) {
    return (
      <div
        role="button"
        tabIndex={0}
        onPointerDown={handleFabPointerDown}
        onPointerMove={handleFabPointerMove}
        onPointerUp={handleFabPointerUp}
        style={{
          position: "fixed",
          left: `${fabPos.x}px`,
          top: `${fabPos.y}px`,
          touchAction: "none",
          zIndex: 92,
        }}
        title="แตะเพื่อคุยกับไซรัส หรือกดค้างแล้วลากย้ายตำแหน่งได้"
        className="select-none cursor-grab active:cursor-grabbing flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-gradient-to-r from-slate-900 via-blue-700 to-emerald-600 text-white font-black text-sm shadow-2xl border-2 border-white hover:scale-105 transition-transform"
      >
        <GripVertical size={14} className="text-white/60 -ml-1" />
        <Sparkles size={17} className="text-emerald-300 animate-pulse" />
        <span>ไซรัส</span>
        {cartCount > 0 && (
          <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-amber-400 text-slate-950 font-black">
            {cartCount}
          </span>
        )}
        {isVerified && (
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-white" title="ยืนยันตัวตนแล้ว" />
        )}
      </div>
    );
  }

  return (
    <div
      className={
        isVrFullMode
          ? "fixed inset-2 sm:inset-4 z-[110] bg-slate-950 text-white rounded-3xl shadow-2xl border-2 border-emerald-400/60 overflow-hidden flex flex-col"
          : "fixed bottom-20 right-3 left-3 sm:left-auto sm:w-[430px] z-[95] bg-white rounded-3xl shadow-2xl border-2 border-blue-200 overflow-hidden flex flex-col max-h-[82vh]"
      }
    >
      {/* ส่วนหัว */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-900 to-emerald-900 text-white px-4 py-3 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-2xl bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center shrink-0">
            <Sparkles size={18} className="text-emerald-300" />
          </div>
          <div className="min-w-0">
            <div className="font-black text-sm flex items-center gap-1.5 truncate">
              ไซรัส Zero-UI
              <span
                className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                  status === "LISTENING"
                    ? "bg-rose-500 text-white animate-pulse"
                    : status === "SPEAKING"
                    ? "bg-emerald-500 text-white"
                    : status === "THINKING"
                    ? "bg-amber-500 text-slate-950"
                    : "bg-slate-700 text-slate-200"
                }`}
              >
                {status === "LISTENING" ? "กำลังฟัง..." : status === "SPEAKING" ? "กำลังพูด..." : status === "THINKING" ? "กำลังคิด..." : "พร้อมคุย"}
              </span>
            </div>
            <div className="text-[10px] text-slate-300 truncate">
              พูดค้นหาร้าน • โชว์ภาพอัตโนมัติ • สั่งซื้อ/จองโต๊ะ
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setIsVrFullMode((v) => !v)}
            title={isVrFullMode ? "ย่อขนาดปกติ" : "โหมดภาพเต็มจอ (Zero-UI / VR)"}
            className="p-1.5 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/40 text-emerald-200"
          >
            {isVrFullMode ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          </button>
          <button
            type="button"
            onClick={() => { const next = !voiceEnabled; setVoiceEnabled(next); if (!next) stopSpeaking(); }}
            title={voiceEnabled ? "ปิดเสียงพูด" : "เปิดเสียงพูด"}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white"
          >
            {voiceEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
          </button>
          <button
            type="button"
            onClick={() => {
              stopSpeaking(); stopListening();
              setVisualStage(null); setPendingChallenge(null); setShowPinPad(false);
              setMessages([{ role: "assistant", text: `เริ่มใหม่แล้วค่ะ อยากค้นหาร้านอาหาร กาแฟ หรือสินค้าอะไรบอกไซรัสได้เลยนะคะ` }]);
            }}
            title="เริ่มคุยใหม่"
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white"
          >
            <RotateCcw size={15} />
          </button>
          <button
            type="button"
            onClick={() => { stopSpeaking(); stopListening(); setStatus("IDLE"); setIsVrFullMode(false); setIsOpen(false); }}
            title="ย่อหน้าต่าง"
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* แถบความปลอดภัย */}
      <div
        className={`px-3.5 py-1.5 border-b text-[11px] font-bold flex items-center justify-between gap-2 shrink-0 ${
          isVerified
            ? "bg-emerald-50 border-emerald-200 text-emerald-800"
            : isVrFullMode
            ? "bg-slate-900 border-slate-800 text-slate-300"
            : "bg-slate-100 border-slate-200 text-slate-600"
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0 truncate">
          {isVerified ? (
            <><ShieldCheck size={14} className="text-emerald-600 shrink-0" /><span className="truncate">ยืนยันตัวตนแล้ว (เหลือ ~{remainMinutes} นาที)</span></>
          ) : (
            <><Lock size={13} className="shrink-0 opacity-70" /><span className="truncate">โหมดทั่วไป • ตะกร้า {cartCount} รายการ</span></>
          )}
        </div>
        {isVerified ? (
          <button type="button" onClick={handleLockSession} className="px-2 py-0.5 rounded-lg bg-white border border-emerald-300 text-emerald-800 text-[10px] font-black shrink-0">
            ล็อกทันที
          </button>
        ) : (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => { setShowPinPad((v) => !v); setShowVerifyChoice(false); setPinDigits(""); setPinError(""); }}
              className="px-2 py-0.5 rounded-lg bg-blue-600 text-white hover:bg-blue-700 text-[10px] font-black flex items-center gap-1"
            >
              <KeyRound size={11} /> PIN
            </button>
            <button type="button" onClick={requestDynamicChallenge} className="px-2 py-0.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-[10px] font-black">
              สุ่มถาม
            </button>
          </div>
        )}
      </div>

      {/* === เวทีแสดงภาพอัตโนมัติ (Zero-UI Visual Stage — โชว์รูปร้าน/เมนู/ตะกร้าทันทีที่พูดถึง) === */}
      {visualStage && (
        <div
          className={`p-3 border-b overflow-y-auto shrink-0 ${
            isVrFullMode
              ? "flex-1 bg-slate-900/90 border-slate-800"
              : "max-h-[34vh] bg-gradient-to-b from-slate-900 to-slate-800 border-slate-700 text-white"
          }`}
        >
          {/* โหมด 1: แสดงรายการร้านที่ค้นพบพร้อมภาพ */}
          {visualStage.mode === "SHOP_LIST" && Array.isArray(visualStage.shops) && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs font-black text-emerald-300">
                <span className="flex items-center gap-1.5"><Store size={14} /> ร้านค้าที่ไซรัสแนะนำ ({visualStage.shops.length} ร้าน)</span>
                <button type="button" onClick={() => setVisualStage(null)} className="text-[10px] text-slate-400 hover:text-white">ซ่อนภาพ</button>
              </div>
              <div className={`grid gap-2.5 ${isVrFullMode ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3" : "grid-cols-1"}`}>
                {visualStage.shops.map((s) => (
                  <div
                    key={s.shop_id}
                    onClick={() => sendMessageToCyrus(`แนะนำร้าน${s.shop_name}หน่อย มีเมนูอะไรบ้าง`)}
                    className="cursor-pointer bg-slate-800/90 hover:bg-slate-700/90 border border-slate-700 rounded-2xl overflow-hidden flex gap-3 p-2.5 transition"
                  >
                    <div className="w-24 h-24 rounded-xl bg-slate-700 overflow-hidden shrink-0">
                      {s.cover_image_url ? (
                        <img src={s.cover_image_url} alt={s.shop_name} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-400"><Store size={24} /></div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0 space-y-1 text-left">
                      <div className="font-black text-xs text-white truncate">{s.shop_name}</div>
                      <div className="text-[10px] text-emerald-300 font-bold truncate">{s.shop_type_name}</div>
                      <div className="flex flex-wrap gap-1.5 text-[10px] text-slate-300">
                        {s.distance_km !== null && (
                          <span className="inline-flex items-center gap-0.5 bg-slate-900 px-1.5 py-0.5 rounded-md font-bold text-sky-300">
                            <MapPin size={10} /> {s.distance_km} กม.
                          </span>
                        )}
                        <span className="inline-flex items-center gap-0.5 bg-slate-900 px-1.5 py-0.5 rounded-md font-bold text-amber-300">
                          <Star size={10} /> {s.rating_avg > 0 ? `${s.rating_avg} (${s.review_count})` : "ร้านใหม่"}
                        </span>
                        <span className="inline-flex items-center gap-0.5 bg-slate-900 px-1.5 py-0.5 rounded-md">
                          <Clock size={10} /> {s.active_queue_count} คิว
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 line-clamp-1">{s.story}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* โหมด 2: รายละเอียดร้าน + สตอรี่ + โต๊ะว่าง + ภาพเมนูทุกจาน */}
          {visualStage.mode === "SHOP_DETAIL" && visualStage.shop && (
            <div className="space-y-3 text-white">
              <div className="relative rounded-2xl overflow-hidden border border-slate-700 bg-slate-800">
                {visualStage.shop.cover_image_url && (
                  <img
                    src={visualStage.shop.cover_image_url}
                    alt={visualStage.shop.shop_name}
                    className={`w-full object-cover ${isVrFullMode ? "h-52" : "h-32"}`}
                  />
                )}
                <div className="p-3 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-black text-sm">{visualStage.shop.shop_name}</div>
                      <div className="text-[11px] text-emerald-300 font-bold">{visualStage.shop.shop_type_name} • เปิด {visualStage.shop.operating_hours_text}</div>
                    </div>
                    {visualStage.shop.distance_km !== null && (
                      <span className="px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 text-[10px] font-black shrink-0">
                        {visualStage.shop.distance_km} กม.
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">{visualStage.shop.story}</p>
                  <div className="flex flex-wrap gap-1.5 text-[10px] pt-1">
                    {visualStage.shop.has_dine_in && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold flex items-center gap-1">
                        <Utensils size={10} /> นั่งทานได้ {visualStage.shop.total_tables > 0 ? `(ว่าง ${visualStage.shop.available_tables}/${visualStage.shop.total_tables} โต๊ะ)` : ""}
                      </span>
                    )}
                    {visualStage.shop.has_delivery && (
                      <span className="px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 font-bold flex items-center gap-1">
                        <Truck size={10} /> มีบริการจัดส่ง
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold">
                      คิวรอ {visualStage.shop.active_queue_count} ออเดอร์ (~{visualStage.shop.estimated_wait_minutes} นาที)
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1.5">
                    {visualStage.shop.map_url && (
                      <a
                        href={visualStage.shop.map_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-black flex items-center gap-1"
                      >
                        <Navigation size={11} /> นำทาง
                      </a>
                    )}
                    {visualStage.shop.phone && (
                      <a
                        href={`tel:${visualStage.shop.phone}`}
                        className="px-2.5 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black flex items-center gap-1"
                      >
                        <PhoneCall size={11} /> โทรหาร้าน
                      </a>
                    )}
                    {visualStage.shop.has_dine_in && (
                      <button
                        type="button"
                        onClick={() => sendMessageToCyrus(`อยากจองโต๊ะที่ร้าน${visualStage.shop.shop_name}`)}
                        className="px-2.5 py-1 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-black"
                      >
                        จองโต๊ะ
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* รายการอาหาร/สินค้าพร้อมภาพ */}
              {Array.isArray(visualStage.shop.menu_items) && visualStage.shop.menu_items.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-black text-emerald-300">
                    รายการอาหาร / สินค้า (พูดสั่งหรือแตะเพื่อใส่ตะกร้า)
                  </div>
                  <div className={`grid gap-2 ${isVrFullMode ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4" : "grid-cols-2"}`}>
                    {visualStage.shop.menu_items.map((item) => (
                      <div
                        key={item.item_id}
                        onClick={() => sendMessageToCyrus(`เอา${item.item_name} 1 ที่ ใส่ตะกร้า`)}
                        className="cursor-pointer bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl overflow-hidden flex flex-col transition"
                      >
                        {item.image_url && (
                          <img src={item.image_url} alt={item.item_name} className="w-full h-20 object-cover" />
                        )}
                        <div className="p-2 flex-1 flex flex-col justify-between">
                          <div className="text-[11px] font-bold text-white line-clamp-2">{item.item_name}</div>
                          <div className="text-xs font-black text-emerald-400 mt-1">฿{Number(item.price || 0).toLocaleString()}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* โหมด 3: ตะกร้าสินค้าสดพร้อมภาพ */}
          {visualStage.mode === "CART_CHECKOUT" && (
            <div className="space-y-2 text-white">
              <div className="font-black text-xs text-emerald-300 flex items-center justify-between">
                <span className="flex items-center gap-1.5"><ShoppingBag size={14} /> ตะกร้าของคุณ {visualStage.shop ? `• ${visualStage.shop.shop_name}` : ""}</span>
                <span className="text-sm text-amber-300">รวม ฿{Number(visualStage.subtotal || 0).toLocaleString()}</span>
              </div>
              <div className="space-y-1.5">
                {(visualStage.cart || []).map((c, idx) => (
                  <div key={idx} className="flex items-center gap-2.5 bg-slate-800 p-2 rounded-xl border border-slate-700">
                    {c.image_url && <img src={c.image_url} alt={c.item_name} className="w-11 h-11 rounded-lg object-cover shrink-0" />}
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold truncate">{c.item_name}</div>
                      <div className="text-[11px] text-slate-400">฿{Number(c.price).toLocaleString()} × {c.quantity}</div>
                    </div>
                    <div className="text-xs font-black text-emerald-400">
                      ฿{(Number(c.price) * Number(c.quantity)).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-1.5 pt-1">
                <button type="button" onClick={() => sendMessageToCyrus("คิดเงิน มารับเองที่ร้าน")} className="py-1.5 rounded-xl bg-blue-600 text-[10px] font-black">มารับเอง</button>
                <button type="button" onClick={() => sendMessageToCyrus("คิดเงิน ให้จัดส่ง")} className="py-1.5 rounded-xl bg-emerald-600 text-[10px] font-black">ให้จัดส่ง</button>
                <button type="button" onClick={() => sendMessageToCyrus("คิดเงิน ทานที่ร้านและจองโต๊ะ")} className="py-1.5 rounded-xl bg-amber-500 text-slate-950 text-[10px] font-black">ทานที่ร้าน/จองโต๊ะ</button>
              </div>
            </div>
          )}

          {/* โหมด 4: ยืนยันออเดอร์ / การจองโต๊ะสำเร็จ */}
          {visualStage.mode === "BOOKING_CONFIRMED" && visualStage.order && (
            <div className="bg-emerald-950/70 border border-emerald-500/60 rounded-2xl p-3.5 text-white space-y-2">
              <div className="flex items-center gap-2 font-black text-sm text-emerald-300">
                <CheckCircle2 size={18} /> บันทึกรายการสำเร็จ ({visualStage.order.order_ref})
              </div>
              <div className="text-xs text-slate-200 space-y-1">
                <div>ร้าน: <span className="font-black">{visualStage.order.shop_name}</span></div>
                <div>รูปแบบ: <span className="font-bold">{visualStage.order.fulfillment_type === "DINE_IN" ? `ทานที่ร้าน/จองโต๊ะ (${visualStage.order.party_size || "-"} คน)` : visualStage.order.fulfillment_type === "DELIVERY" ? "จัดส่ง" : "มารับเองที่ร้าน"}</span></div>
                {visualStage.order.scheduled_time_text && <div>เวลา: <span className="font-bold">{visualStage.order.scheduled_time_text}</span></div>}
                <div>ยอดรวม: <span className="font-black text-amber-300">฿{Number(visualStage.order.subtotal_amount || 0).toLocaleString()}</span></div>
              </div>
              {visualStage.shop?.map_url && (
                <a href={visualStage.shop.map_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-xs font-black">
                  <Navigation size={13} /> เปิดแผนที่นำทางไปร้าน
                </a>
              )}
            </div>
          )}
        </div>
      )}

      {/* พื้นที่บทสนทนา */}
      <div
        className={`overflow-y-auto p-3.5 space-y-2.5 ${
          isVrFullMode
            ? "max-h-[26vh] bg-slate-950"
            : "flex-1 bg-slate-50 min-h-[120px] max-h-[26vh]"
        }`}
      >
        {messages.map((m, idx) => (
          <div key={idx} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[88%] px-3.5 py-2 rounded-2xl text-xs leading-relaxed shadow-2xs ${
                m.role === "user"
                  ? "bg-blue-600 text-white rounded-br-sm font-semibold"
                  : isVrFullMode
                  ? "bg-slate-800 text-slate-100 border border-slate-700 rounded-bl-sm"
                  : "bg-white text-slate-800 border border-slate-200 rounded-bl-sm"
              }`}
            >
              {m.text}
            </div>
          </div>
        ))}
        {interimText && (
          <div className="flex justify-end">
            <div className="max-w-[88%] px-3.5 py-1.5 rounded-2xl text-xs bg-blue-100 text-blue-900 italic">
              กำลังได้ยิน: "{interimText}"
            </div>
          </div>
        )}
        {status === "THINKING" && (
          <div className="flex justify-start">
            <div className="px-3.5 py-2 rounded-2xl text-xs bg-white border border-slate-200 text-slate-500 flex items-center gap-2">
              <Loader2 size={14} className="animate-spin text-blue-600" /> ไซรัสกำลังค้นหาและเตรียมภาพ...
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* กล่องเลือกยืนยันตัวตน */}
      {showVerifyChoice && !showPinPad && !isVerified && (
        <div className="mx-3 my-2 p-3 rounded-2xl bg-amber-50 border border-amber-300 space-y-2 shrink-0">
          <div className="text-[11px] font-black text-amber-900 flex items-center gap-1.5">
            <ShieldAlert size={14} className="text-amber-600 shrink-0" /> เลือกวิธียืนยันตัวตนเพื่อเปิดสิทธิ์ 10 นาที
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => { setShowPinPad(true); setPinDigits(""); setPinError(""); }} className="py-2 rounded-xl bg-blue-600 text-white font-black text-xs flex items-center justify-center gap-1">
              <KeyRound size={14} /> กด PIN เงียบ
            </button>
            <button type="button" onClick={requestDynamicChallenge} className="py-2 rounded-xl bg-white text-amber-900 border border-amber-300 font-extrabold text-xs flex items-center justify-center gap-1">
              <HelpCircle size={14} /> สุ่มถามข้อมูลจริง
            </button>
          </div>
        </div>
      )}

      {/* แป้นกด PIN 6 หลักแบบเงียบ */}
      {showPinPad && (
        <div className="mx-3 my-2 p-3.5 rounded-2xl bg-slate-900 text-white space-y-3 shadow-lg shrink-0">
          <div className="flex items-center justify-between">
            <div className="text-xs font-black flex items-center gap-1.5 text-emerald-300">
              <KeyRound size={14} /> กดรหัส PIN 6 หลัก (แบบเงียบ)
            </div>
            <button type="button" onClick={() => { setShowPinPad(false); setPinDigits(""); setPinError(""); }} className="text-slate-400 hover:text-white p-1">
              <X size={14} />
            </button>
          </div>
          <div className="flex items-center justify-center gap-3 py-1">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className={`w-3.5 h-3.5 rounded-full border-2 transition-all ${i < pinDigits.length ? "bg-emerald-400 border-emerald-400 scale-110" : "border-slate-500"}`} />
            ))}
          </div>
          {pinError && <div className="text-[11px] font-bold text-rose-300 text-center bg-rose-950/60 p-1.5 rounded-lg">{pinError}</div>}
          {isVerifyingPin ? (
            <div className="py-4 flex items-center justify-center gap-2 text-xs text-emerald-300"><Loader2 size={16} className="animate-spin" /> กำลังตรวจรหัส PIN...</div>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                <button key={d} type="button" onClick={() => handlePinKeyPress(d)} className="py-2 rounded-xl bg-slate-800 hover:bg-slate-700 font-black text-base">{d}</button>
              ))}
              <button type="button" onClick={requestDynamicChallenge} className="py-2 rounded-xl bg-slate-800/70 text-[10px] font-bold text-amber-300">สุ่มถามแทน</button>
              <button type="button" onClick={() => handlePinKeyPress("0")} className="py-2 rounded-xl bg-slate-800 hover:bg-slate-700 font-black text-base">0</button>
              <button type="button" onClick={() => setPinDigits((p) => p.slice(0, -1))} className="py-2 rounded-xl bg-slate-800/70 flex items-center justify-center text-slate-300"><Delete size={16} /></button>
            </div>
          )}
        </div>
      )}

      {/* แผงไมค์และช่องพิมพ์ */}
      <div className={`p-3 border-t space-y-2 shrink-0 ${isVrFullMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
        <div className="flex items-center justify-between gap-2">
          <label className={`inline-flex items-center gap-1.5 text-[11px] font-bold cursor-pointer select-none ${isVrFullMode ? "text-slate-300" : "text-slate-600"}`}>
            <input type="checkbox" checked={autoListen} onChange={(e) => setAutoListen(e.target.checked)} className="accent-emerald-600 w-3.5 h-3.5" />
            คุยต่อเนื่องอัตโนมัติ (Hands-Free)
          </label>
          {pendingChallenge && <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">รอคำตอบยืนยันตัวตน</span>}
        </div>

        <button
          type="button"
          disabled={status === "THINKING"}
          onClick={handleMicClick}
          className={`flex items-center justify-center gap-2 px-5 py-2.5 rounded-full font-black text-sm text-white shadow-md transition-all w-full ${
            status === "LISTENING" ? "bg-rose-600 hover:bg-rose-700 ring-4 ring-rose-200"
            : status === "SPEAKING" ? "bg-emerald-600 hover:bg-emerald-700"
            : status === "THINKING" ? "bg-amber-500 cursor-wait"
            : "bg-blue-600 hover:bg-blue-700"
          }`}
        >
          {status === "LISTENING" ? <><MicOff size={17} className="animate-pulse" /> กำลังฟัง... (แตะหยุด)</>
          : status === "SPEAKING" ? <><StopCircle size={17} /> ไซรัสกำลังพูด (แตะพูดแทรก)</>
          : status === "THINKING" ? <><Loader2 size={17} className="animate-spin" /> กำลังค้นหาและเตรียมภาพ...</>
          : <><Mic size={17} /> แตะเพื่อสั่งงานไซรัสด้วยเสียง</>}
        </button>

        <form onSubmit={handleManualSubmit} className="flex items-center gap-1.5">
          <input
            type="text"
            value={manualInput}
            onChange={(e) => setManualInput(e.target.value)}
            placeholder="เช่น ค้นหาร้านอาหาร, แนะนำร้านสเต็กยายมัท, เอาสเต็ก 1 ที่ใส่ตะกร้า..."
            className={`flex-1 px-3 py-2 text-xs rounded-xl border outline-none ${
              isVrFullMode
                ? "border-slate-700 bg-slate-800 text-white placeholder-slate-400"
                : "border-slate-200 bg-slate-50 focus:bg-white focus:border-blue-500 text-slate-800"
            }`}
          />
          <button type="submit" disabled={status === "THINKING" || !manualInput.trim()} className="p-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white transition">
            <Send size={15} />
          </button>
        </form>
      </div>
    </div>
  );
}
