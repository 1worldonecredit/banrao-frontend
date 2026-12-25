import React, { useState, useEffect, useRef, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Sparkles,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  X,
  Send,
  Loader2,
  ShieldCheck,
  ShieldAlert,
  Lock,
  KeyRound,
  HelpCircle,
  StopCircle,
  Delete,
  RotateCcw,
} from "lucide-react";

const RAW_API_URL = import.meta.env.VITE_API_URL || "[https://api.banrao.life](https://api.banrao.life)";
const API_URL = String(RAW_API_URL)
  .trim()
  .replace(/^\[.*\]\((.*)\)$/, "$1")
  .replace(/\/+$/, "");

const SESSION_STORAGE_KEY = "cyrus_trust_session_v1";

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
    if (!sessionObj) {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
      return;
    }
    sessionStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({ account_id: accountId, ...sessionObj })
    );
  } catch {}
}

function splitTextForTTS(text, maxLen = 150) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];
  const words = clean.split(" ");
  const chunks = [];
  let current = "";
  for (const w of words) {
    if ((current + " " + w).trim().length <= maxLen) {
      current = (current + " " + w).trim();
    } else {
      if (current) chunks.push(current);
      current = w;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

export default function CyrusGlobalAssistant() {
  const location = useLocation();
  const navigate = useNavigate();

  const [userData, setUserData] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("userData") || "{}");
    } catch {
      return {};
    }
  });

  // อัปเดตข้อมูลผู้ใช้ทุกครั้งที่เปลี่ยนหน้า (เช่น หลังล็อกอิน/ล็อกเอาท์)
  useEffect(() => {
    try {
      setUserData(JSON.parse(localStorage.getItem("userData") || "{}"));
    } catch {
      setUserData({});
    }
  }, [location.pathname]);

  const accountId = userData?.account_id || userData?.id || null;
  const userName =
    userData?.nickname || userData?.first_name || userData?.full_name || "ผู้ใช้งาน";

  // ซ่อนอัตโนมัติในหน้าที่มีผู้ช่วยเฉพาะอยู่แล้ว หรือหน้าที่ยังไม่ได้เข้าสู่ระบบ
  const pathname = String(location.pathname || "/").toLowerCase();
  const shouldHide =
    !accountId ||
    pathname.startsWith("/manage-population") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/register");

  const [isOpen, setIsOpen] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [autoListen, setAutoListen] = useState(false);
  const [status, setStatus] = useState("IDLE"); // IDLE | SPEAKING | LISTENING | THINKING
  const [interimText, setInterimText] = useState("");
  const [manualInput, setManualInput] = useState("");
  const [messages, setMessages] = useState([]);

  // สถานะความปลอดภัย (Trust Session + Silent PIN Pad + Dynamic Challenge)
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

  useEffect(() => { voiceEnabledRef.current = voiceEnabled; }, [voiceEnabled]);
  useEffect(() => { autoListenRef.current = autoListen; }, [autoListen]);
  useEffect(() => { messagesRef.current = messages; }, [messages]);

  // โหลด Trust Session ที่ยังไม่หมดอายุเมื่อเปิดแอปหรือเปลี่ยนบัญชี
  useEffect(() => {
    if (!accountId) {
      setTrustSession(null);
      return;
    }
    const saved = loadSavedSession(accountId);
    setTrustSession(saved);
  }, [accountId]);

  // นับถอยหลังเคลียร์ Session อัตโนมัติเมื่อครบ 10 นาที
  useEffect(() => {
    if (!trustSession?.expires_at) return;
    const msLeft = new Date(trustSession.expires_at).getTime() - Date.now();
    if (msLeft <= 0) {
      setTrustSession(null);
      saveSession(accountId, null);
      return;
    }
    const timer = setTimeout(() => {
      setTrustSession(null);
      saveSession(accountId, null);
    }, msLeft);
    return () => clearTimeout(timer);
  }, [trustSession, accountId]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, showPinPad, showVerifyChoice, interimText]);

  const stopSpeaking = useCallback(() => {
    speakSessionRef.current += 1;
    if (audioRef.current) {
      try {
        audioRef.current.pause();
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
      } catch {}
      audioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try { window.speechSynthesis.cancel(); } catch {}
    }
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }
    setInterimText("");
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      stopSpeaking();
      stopListening();
    };
  }, [stopSpeaking, stopListening]);

  // โหลดสถานะความปลอดภัยและสิทธิ์เมื่อเปิดกล่องไซรัส
  const fetchSecurityStatus = useCallback(async () => {
    if (!accountId) return;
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
      }
    } catch {}
  }, [accountId, trustSession]);

  useEffect(() => {
    if (isOpen && accountId) {
      fetchSecurityStatus();
      if (messages.length === 0) {
        const greet = `สวัสดีค่ะคุณ${userName} ไซรัสเองค่ะ พร้อมช่วยดูแลทุกเรื่องในบ้านเราเลยนะคะ วันนี้ให้ไซรัสช่วยดูอะไรดีคะ?`;
        setMessages([{ role: "assistant", text: greet }]);
      }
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
            if (isMountedRef.current && speakSessionRef.current === mySession) {
              startListening();
            }
          }, 350);
        }
      };

      if (!voiceEnabledRef.current) {
        afterFinish();
        return;
      }

      setStatus("SPEAKING");
      const chunks = splitTextForTTS(text, 150);

      const playChunk = (index) => {
        if (!isMountedRef.current || speakSessionRef.current !== mySession) return;
        if (index >= chunks.length) {
          afterFinish();
          return;
        }
        const audio = new Audio(
          `${API_URL}/api/public/tts?text=${encodeURIComponent(chunks[index])}`
        );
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

  // ขอคำถามสุ่มจากข้อมูลจริง (Dynamic Challenge)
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
      } else {
        speakText(reply, false);
      }
    } catch {
      const errMsg = "เชื่อมต่อระบบความปลอดภัยไม่สำเร็จค่ะ";
      setMessages((prev) => [...prev, { role: "assistant", text: errMsg }]);
      speakText(errMsg, false);
    } finally {
      setStatus("IDLE");
    }
  }, [accountId, speakText]);

  // ส่ง PIN 6 หลักแบบเงียบ (ไม่อ่านออกเสียงเด็ดขาด!)
  const submitSilentPin = useCallback(
    async (sixDigits) => {
      if (!accountId || sixDigits.length !== 6) return;
      setIsVerifyingPin(true);
      setPinError("");
      try {
        const res = await fetch(`${API_URL}/api/cyrus/security/verify-pin`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            account_id: accountId,
            pin: sixDigits,
            purpose: "CYRUS_GLOBAL_ACCESS",
          }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          setPinError(json.reply_speech || "รหัส PIN ไม่ถูกต้องค่ะ");
          setPinDigits("");
          return;
        }

        const nextSess = json.data;
        setTrustSession(nextSess);
        saveSession(accountId, nextSess);
        setShowPinPad(false);
        setShowVerifyChoice(false);
        setPendingChallenge(null);
        setPinDigits("");
        setPinError("");

        const okMsg =
          json.reply_speech || "ยืนยันรหัส PIN เรียบร้อยแล้วค่ะ ใช้งานต่อเนื่องได้ 10 นาทีนะคะ";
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

  // กดปุ่มตัวเลขบนแป้น PIN เงียบ
  const handlePinKeyPress = (digit) => {
    if (isVerifyingPin || pinDigits.length >= 6) return;
    const next = pinDigits + digit;
    setPinDigits(next);
    setPinError("");
    if (next.length === 6) {
      submitSilentPin(next);
    }
  };

  // กดล็อกสิทธิ์ความปลอดภัยทันที
  const handleLockSession = async () => {
    stopSpeaking();
    stopListening();
    if (accountId && trustSession?.session_token) {
      try {
        await fetch(`${API_URL}/api/cyrus/security/logout-session`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            account_id: accountId,
            session_token: trustSession.session_token,
          }),
        });
      } catch {}
    }
    setTrustSession(null);
    saveSession(accountId, null);
    setPendingChallenge(null);
    setShowPinPad(false);
    setMessages((prev) => [
      ...prev,
      { role: "assistant", text: "ไซรัสล็อกสิทธิ์ความปลอดภัยเรียบร้อยแล้วค่ะ" },
    ]);
  };

  // ส่งข้อความสนทนาไปที่สมองกลางไซรัส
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
          }),
        });
        const data = await res.json();
        const reply =
          data.reply_speech || "ขออภัยค่ะ ไซรัสไม่ได้รับคำตอบ รบกวนพูดอีกครั้งนะคะ";

        if (!isMountedRef.current) return;
        setMessages((prev) => [...prev, { role: "assistant", text: reply }]);

        if (data.session_update) {
          setTrustSession(data.session_update);
          saveSession(accountId, data.session_update);
        }
        if (data.challenge_cleared) {
          setPendingChallenge(null);
        }
        if (data.require_verification) {
          setShowVerifyChoice(true);
          if (data.preferred_method === "PIN") {
            setShowPinPad(true);
          }
        }
        if (data.navigate_to && typeof data.navigate_to === "string") {
          navigate(data.navigate_to);
        }

        speakText(reply, Boolean(data.keep_challenge));
      } catch {
        if (!isMountedRef.current) return;
        const errMsg = "ขออภัยค่ะ เชื่อมต่อไซรัสไม่สำเร็จชั่วคราว ลองใหม่อีกครั้งนะคะ";
        setMessages((prev) => [...prev, { role: "assistant", text: errMsg }]);
        speakText(errMsg, false);
      }
    },
    [accountId, trustSession, location.pathname, pendingChallenge, navigate, stopSpeaking, stopListening, speakText]
  );

  const startListening = useCallback(() => {
    const SpeechRec =
      typeof window !== "undefined" &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);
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
    recognition.onstart = () => {
      if (!isMountedRef.current) return;
      setStatus("LISTENING");
      setInterimText("");
    };
    recognition.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalTranscript += piece;
        else interim += piece;
      }
      setInterimText(finalTranscript || interim);
    };
    recognition.onerror = () => {
      if (!isMountedRef.current) return;
      setStatus("IDLE");
      setInterimText("");
    };
    recognition.onend = () => {
      if (!isMountedRef.current) return;
      recognitionRef.current = null;
      const txt = finalTranscript.trim();
      setInterimText("");
      if (txt) sendMessageToCyrus(txt);
      else setStatus("IDLE");
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setStatus("IDLE");
    }
  }, [stopSpeaking, stopListening, sendMessageToCyrus]);

  const handleMicClick = () => {
    if (status === "LISTENING") {
      stopListening();
      setStatus("IDLE");
    } else if (status === "SPEAKING") {
      stopSpeaking();
      startListening();
    } else if (status === "IDLE") {
      startListening();
    }
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    const txt = manualInput.trim();
    setManualInput("");
    sendMessageToCyrus(txt);
  };

  if (shouldHide) return null;

  const isVerified = Boolean(trustSession?.session_token);
  const remainMinutes = trustSession?.expires_at
    ? Math.max(1, Math.ceil((new Date(trustSession.expires_at).getTime() - Date.now()) / 60000))
    : 0;

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="fixed bottom-24 right-4 z-[90] flex items-center gap-2 px-4 py-3 rounded-full bg-gradient-to-r from-slate-900 via-blue-700 to-emerald-600 text-white font-black text-sm shadow-2xl border-2 border-white hover:scale-105 transition-all"
      >
        <Sparkles className="text-emerald-300 animate-pulse" size="{18}"/>
        <span>ไซรัส</span>
        {isVerified && (
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-white" title="ยืนยันตัวตนแล้ว" />
        )}
      </button>
    );
  }

  return (
    <div className="fixed bottom-20 right-3 left-3 sm:left-auto sm:w-[395px] z-[95] bg-white rounded-3xl shadow-2xl border-2 border-blue-200 overflow-hidden flex flex-col max-h-[78vh]">
      {/* ส่วนหัว */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-900 to-emerald-900 text-white px-4 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-2xl bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center shrink-0">
            <Sparkles className="text-emerald-300" size="{18}"/>
          </div>
          <div className="min-w-0">
            <div className="font-black text-sm flex items-center gap-1.5 truncate">
              ไซรัส (Cyrus)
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
                {status === "LISTENING"
                  ? "กำลังฟัง..."
                  : status === "SPEAKING"
                  ? "กำลังพูด..."
                  : status === "THINKING"
                  ? "กำลังคิด..."
                  : "พร้อมคุย"}
              </span>
            </div>
            <div className="text-[10px] text-slate-300 truncate">
              ผู้ช่วยอัจฉริยะบ้านเรา • คุยได้ทุกหน้า
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              const next = !voiceEnabled;
              setVoiceEnabled(next);
              if (!next) stopSpeaking();
            }}
            title={voiceEnabled ? "ปิดเสียงพูด" : "เปิดเสียงพูด"}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white"
          >
            {voiceEnabled ? <Volume2 size="{15}"/> : <VolumeX size="{15}"/>}
          </button>
          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              stopListening();
              setPendingChallenge(null);
              setShowPinPad(false);
              setShowVerifyChoice(false);
              setMessages([
                {
                  role: "assistant",
                  text: `เริ่มบทสนทนาใหม่แล้วค่ะคุณ${userName} วันนี้ให้ไซรัสช่วยดูแลเรื่องอะไรดีคะ?`,
                },
              ]);
            }}
            title="เริ่มคุยใหม่"
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white"
          >
            <RotateCcw size="{15}"/>
          </button>
          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              stopListening();
              setStatus("IDLE");
              setIsOpen(false);
            }}
            title="ย่อหน้าต่าง"
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white"
          >
            <X size="{16}"/>
          </button>
        </div>
      </div>

      {/* แถบสถานะเกราะความปลอดภัย (Trust Session Bar) */}
      <div
        className={`px-3.5 py-2 border-b text-[11px] font-bold flex items-center justify-between gap-2 ${
          isVerified
            ? "bg-emerald-50 border-emerald-200 text-emerald-800"
            : "bg-slate-100 border-slate-200 text-slate-600"
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0 truncate">
          {isVerified ? (
            <>
              <ShieldCheck className="text-emerald-600 shrink-0" size="{14}"/>
              <span className="truncate">
                ยืนยันตัวตนแล้ว (ระดับ {trustSession.trust_level} • เหลือ ~{remainMinutes} นาที)
              </span>
            </>
          ) : (
            <>
              <Lock className="text-slate-500 shrink-0" size="{13}"/>
              <span className="truncate">โหมดทั่วไป (ข้อมูลลับต้องยืนยันตัวตนก่อน)</span>
            </>
          )}
        </div>

        {isVerified ? (
          <button
            type="button"
            onClick={handleLockSession}
            className="px-2 py-0.5 rounded-lg bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-100 text-[10px] font-black shrink-0"
          >
            ล็อกทันที
          </button>
        ) : (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                setShowPinPad((v) => !v);
                setShowVerifyChoice(false);
                setPinDigits("");
                setPinError("");
              }}
              className="px-2 py-0.5 rounded-lg bg-blue-600 text-white hover:bg-blue-700 text-[10px] font-black flex items-center gap-1"
            >
              <KeyRound size="{11}"/> กด PIN
            </button>
            <button
              type="button"
              onClick={requestDynamicChallenge}
              className="px-2 py-0.5 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-200 text-[10px] font-black"
            >
              สุ่มถาม
            </button>
          </div>
        )}
      </div>

      {/* พื้นที่บทสนทนา */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 bg-slate-50 min-h-[160px] max-h-[34vh]">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[88%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed shadow-2xs ${
                m.role === "user"
                  ? "bg-blue-600 text-white rounded-br-sm font-semibold"
                  : "bg-white text-slate-800 border border-slate-200 rounded-bl-sm"
              }`}
            >
              {m.text}
            </div>
          </div>
        ))}

        {interimText && (
          <div className="flex justify-end">
            <div className="max-w-[88%] px-3.5 py-2 rounded-2xl text-xs bg-blue-100 text-blue-900 border border-blue-300 italic">
              กำลังได้ยิน: "{interimText}"
            </div>
          </div>
        )}

        {status === "THINKING" && (
          <div className="flex justify-start">
            <div className="px-3.5 py-2 rounded-2xl text-xs bg-white border border-slate-200 text-slate-500 flex items-center gap-2">
              <Loader2 className="animate-spin text-blue-600" size="{14}"/>
              ไซรัสกำลังตรวจสอบ...
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* ปุ่มเลือกวิธียืนยันตัวตนเมื่อถามข้อมูลสำคัญ */}
      {showVerifyChoice && !showPinPad && !isVerified && (
        <div className="mx-3 my-2 p-3 rounded-2xl bg-amber-50 border border-amber-300 space-y-2">
          <div className="text-[11px] font-black text-amber-900 flex items-center gap-1.5">
            <ShieldAlert className="text-amber-600 shrink-0" size="{14}"/>
            เลือกวิธียืนยันตัวตนเพื่อเปิดสิทธิ์ 10 นาที
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setShowPinPad(true);
                setPinDigits("");
                setPinError("");
              }}
              className="py-2 px-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs flex items-center justify-center gap-1"
            >
              <KeyRound size="{14}"/> กด PIN 6 หลัก (เงียบ)
            </button>
            <button
              type="button"
              onClick={requestDynamicChallenge}
              className="py-2 px-2 rounded-xl bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 font-extrabold text-xs flex items-center justify-center gap-1"
            >
              <HelpCircle size="{14}"/> สุ่มถามข้อมูลจริง
            </button>
          </div>
        </div>
      )}

      {/* แป้นกด PIN 6 หลักแบบเงียบ (Silent PIN Pad — ไม่พูดรหัสออกเสียง) */}
      {showPinPad && (
        <div className="mx-3 my-2 p-3.5 rounded-2xl bg-slate-900 text-white space-y-3 shadow-lg">
          <div className="flex items-center justify-between">
            <div className="text-xs font-black flex items-center gap-1.5 text-emerald-300">
              <KeyRound size="{14}"/> กดรหัส PIN 6 หลัก (แบบเงียบ)
            </div>
            <button
              type="button"
              onClick={() => {
                setShowPinPad(false);
                setPinDigits("");
                setPinError("");
              }}
              className="text-slate-400 hover:text-white p-1"
            >
              <X size="{14}"/>
            </button>
          </div>

          {/* จุดแสดงจำนวนหลักที่กดโดยไม่เปิดเผยตัวเลข */}
          <div className="flex items-center justify-center gap-3 py-1">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className={`w-3.5 h-3.5 rounded-full border-2 transition-all ${
                  i < pinDigits.length
                    ? "bg-emerald-400 border-emerald-400 scale-110"
                    : "border-slate-500 bg-transparent"
                }`}
              />
            ))}
          </div>

          {pinError && (
            <div className="text-[11px] font-bold text-rose-300 text-center bg-rose-950/60 p-1.5 rounded-lg">
              {pinError}
            </div>
          )}

          {isVerifyingPin ? (
            <div className="py-4 flex items-center justify-center gap-2 text-xs text-emerald-300">
              <Loader2 className="animate-spin" size="{16}"/> กำลังตรวจรหัส PIN...
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => handlePinKeyPress(d)}
                  className="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 active:bg-blue-600 font-black text-base transition"
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
                onClick={requestDynamicChallenge}
                className="py-2.5 rounded-xl bg-slate-800/70 hover:bg-slate-700 text-[10px] font-bold text-amber-300"
              >
                สุ่มถามแทน
              </button>
              <button
                type="button"
                onClick={() => handlePinKeyPress("0")}
                className="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 active:bg-blue-600 font-black text-base transition"
              >
                0
              </button>
              <button
                type="button"
                onClick={() => setPinDigits((p) => p.slice(0, -1))}
                className="py-2.5 rounded-xl bg-slate-800/70 hover:bg-rose-900 flex items-center justify-center text-slate-300"
              >
                <Delete size="{16}"/>
              </button>
            </div>
          )}

          {securityProfile && !securityProfile.has_pin && (
            <div className="text-[10px] text-amber-300 text-center">
              ยังไม่ได้ตั้ง PIN 6 หลัก? กดปุ่ม "สุ่มถามแทน" ด้านซ้ายได้เลยค่ะ
            </div>
          )}
        </div>
      )}

      {/* แผงไมค์และช่องพิมพ์ */}
      <div className="p-3 bg-white border-t border-slate-200 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoListen}
              onChange={(e) => setAutoListen(e.target.checked)}
              className="accent-emerald-600 w-3.5 h-3.5"
            />
            เปิดไมค์ฟังต่ออัตโนมัติ
          </label>
          {pendingChallenge && (
            <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
              รอคำตอบยืนยันตัวตน
            </span>
          )}
        </div>

        <button
          type="button"
          disabled={status === "THINKING"}
          onClick={handleMicClick}
          className={`flex items-center justify-center gap-2 px-5 py-2.5 rounded-full font-black text-sm text-white shadow-md transition-all w-full ${
            status === "LISTENING"
              ? "bg-rose-600 hover:bg-rose-700 ring-4 ring-rose-200"
              : status === "SPEAKING"
              ? "bg-emerald-600 hover:bg-emerald-700"
              : status === "THINKING"
              ? "bg-amber-500 cursor-wait"
              : "bg-blue-600 hover:bg-blue-700"
          }`}
        >
          {status === "LISTENING" ? (
            <>
              <MicOff className="animate-pulse" size="{17}"/> กำลังฟัง... (แตะหยุด)
            </>
          ) : status === "SPEAKING" ? (
            <>
              <StopCircle size="{17}"/> ไซรัสกำลังพูด (แตะพูดแทรก)
            </>
          ) : status === "THINKING" ? (
            <>
              <Loader2 className="animate-spin" size="{17}"/> กำลังประมวลผล...
            </>
          ) : (
            <>
              <Mic size="{17}"/> แตะเพื่อคุยกับไซรัส
            </>
          )}
        </button>

        <form onSubmit={handleManualSubmit} className="flex items-center gap-1.5">
          <input
            type="text"
            value={manualInput}
            onChange={(e) => setManualInput(e.target.value)}
            placeholder={
              pendingChallenge
                ? "พิมพ์หรือพูดคำตอบยืนยันตัวตนตรงนี้..."
                : "พิมพ์ถามไซรัสได้เลย..."
            }
            className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none text-slate-800"
          />
          <button
            type="submit"
            disabled={status === "THINKING" || !manualInput.trim()}
            className="p-2 rounded-xl bg-slate-900 hover:bg-blue-600 disabled:opacity-40 text-white transition"
          >
            <Send size="{15}"/>
          </button>
        </form>
      </div>
    </div>
  );
}
