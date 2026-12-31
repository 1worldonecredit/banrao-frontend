import React, { useState, useEffect, useRef, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Sparkles, Mic, MicOff, Volume2, VolumeX, X, Send, Loader2,
  ShieldCheck, KeyRound, HelpCircle, StopCircle,
  Delete, RotateCcw, MapPin, Utensils, ShoppingBag,
  Navigation, PhoneCall, Maximize2, Minimize2, CheckCircle2, GripVertical,
  Store, Truck, LocateFixed, Award, PackageCheck, Eye, EyeOff
} from "lucide-react";
import { matchVoiceNavigation } from "../utils/cyrus/cyrusRoutesConfig";
import { parseEmotionFromText, extractYoutubeCommand } from "../utils/cyrus/cyrusVoiceEngine";
import { learnFromUserSpeech, buildCyrusPersona } from "../utils/cyrus/cyrusPersonaEngine";
import CyrusInfoCard from "./CyrusInfoCard";
import CyrusHudStage from "./CyrusHudStage";
import CyrusVoiceEnrollModal from "./CyrusVoiceEnrollModal";
import { loadVoicePrint } from "../utils/cyrusVoicePrint";
import { announceMoneyIn } from '../utils/banraoVoice';

import {
  extractChildInfoFromSpeech,
  rememberChildProfile,
  findMatchingChildProfile,
} from "../utils/cyrusGuestMemory";

const RAW_API_URL = import.meta.env.VITE_API_URL || "https://api.banrao.life";
const API_URL = String(RAW_API_URL).trim().replace(/^\[.*\]\((.*)\)$/, "$1").replace(/\/+$/, "");

const SESSION_STORAGE_KEY = "cyrus_trust_session_v1";
const FAB_POS_KEY = "cyrus_fab_pos_v1";

// รองรับสำเนียงไทย, ลาว/อีสาน, อักษรลาว และภาษาอังกฤษ
const WAKE_WORD_REGEX = /(?:(?:ไซ|ไซย|ไช|ไชย|ไส|ไสย|ซาย|ซัย|ซี|ซิ|เซ)(?:รัส|รัด|รัตน์|รัต|รัป|รุต|ลัส|ลัด|ลาส|หลัส|หลัด|หลาส)|(?:ໄຊ|ໄຊຍ|ຊາຍ)(?:ຣັດ|ລັດ|ຣັສ|ລັສ|ຣັບ|ລັບ)|(?:cy|sy|si|sai|say|zy|xy)\s?(?:rus|russ|ras|rat|lat|lus|las))/i;

function loadSavedSession(accountId) {
  if (!accountId) return null;
  try {
    const parsed = JSON.parse(sessionStorage.getItem(SESSION_STORAGE_KEY) || "null");
    if (parsed?.account_id === accountId && parsed.session_token && new Date(parsed.expires_at).getTime() > Date.now()) {
      return parsed;
    }
  } catch {}
  return null;
}

function saveSession(accountId, sessionObj) {
  try {
    if (!sessionObj) sessionStorage.removeItem(SESSION_STORAGE_KEY);
    else sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ account_id: accountId, ...sessionObj }));
  } catch {}
}

function readCachedCoords() {
  try {
    const c = JSON.parse(localStorage.getItem("lastUserCoords") || "null");
    if (c && Number.isFinite(Number(c.lat)) && Number.isFinite(Number(c.lng)) && Number(c.lat) !== 0) {
      return { lat: Number(c.lat), lng: Number(c.lng) };
    }
  } catch {}
  try {
    const u = JSON.parse(localStorage.getItem("userData") || "{}");
    const lat = Number(u.lat ?? u.address_lat);
    const lng = Number(u.lng ?? u.address_lng);
    if (Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0) return { lat, lng };
  } catch {}
  return null;
}

function cleanUserDisplayName(raw) {
  return String(raw || "")
    .replace(/^(ผู้ใหญ่บ้าน|ผู้ใหญ่|ผู้ช่วยผู้ใหญ่บ้าน|ผู้ช่วย|กำนัน|อสม\.?|คุณ)\s*/g, "")
    .trim() || "ผู้ใช้งาน";
}

function cleanTextForThaiTTS(text) {
  return String(text || "")
    .replace(/\*\*/g, "")
    .replace(/[`*_•]/g, " ")
    .replace(/\/\s*[A-Za-z0-9\s'-]{2,}/g, "")
    .replace(/฿\s*([0-9,]+(?:\.[0-9]+)?)/g, "$1 บาท")
    .replace(/#\s*(\d+)/g, "ที่ $1")
    .replace(/~\s*/g, "ประมาณ ")
    .replace(/(\d+)\s*%/g, "$1 เปอร์เซ็นต์")
    .replace(/กม\./g, "กิโลเมตร")
    .replace(/\bGPS\b/gi, "จีพีเอส")
    .replace(/\bBanrao\b/gi, "บ้านเรา")
    .replace(/[()\[\]]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function splitNaturalThaiChunks(text, maxLen = 175) {
  const clean = cleanTextForThaiTTS(text);
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];
  const parts = clean.split(/(?<=[.!?])\s+|\s+/);
  const chunks = [];
  let cur = "";
  for (const p of parts) {
    if ((cur + " " + p).trim().length <= maxLen) cur = (cur + " " + p).trim();
    else {
      if (cur) chunks.push(cur);
      cur = p;
    }
  }
  if (cur) chunks.push(cur);
  return chunks;
}

export default function CyrusGlobalAssistant() {
  const location = useLocation();

    // ปิดแผนที่นำทางและหน้าต่างซ้อนทั้งหมดอัตโนมัติทุกครั้งที่เปลี่ยนหน้า
  useEffect(() => {
    setNavShop(null);
    setVisualStage(null);
    window.dispatchEvent(new CustomEvent("cyrusShopAction", { detail: { action: "CLOSE_NEARBY_MAP" } }));
  }, [location.pathname]);

  const navigate = useNavigate();

  const [userData, setUserData] = useState(() => {
    try { return JSON.parse(localStorage.getItem("userData") || "{}"); } catch { return {}; }
  });

  // ซิงก์ userData ทุกครั้งที่เปลี่ยนหน้า หรือหลัง Login.jsx บันทึกข้อมูล
  useEffect(() => {
    const syncUser = () => {
      try {
        setUserData(JSON.parse(localStorage.getItem("userData") || "{}"));
      } catch {
        setUserData({});
      }
    };
    syncUser();
    window.addEventListener("userDataUpdated", syncUser);
    window.addEventListener("storage", syncUser);
    return () => {
      window.removeEventListener("userDataUpdated", syncUser);
      window.removeEventListener("storage", syncUser);
    };
  }, [location.pathname]);

  const accountId = userData?.account_id || userData?.id || null;
  const isLoggedIn = Boolean(accountId && String(accountId).toUpperCase() !== "GUEST");
  const cleanName = cleanUserDisplayName(userData?.nickname || userData?.first_name || userData?.full_name || "");

  const pathname = String(location.pathname || "/").toLowerCase();
  const shouldHide =
    pathname.startsWith("/manage-population") ||
    pathname.startsWith("/merchant-studio");

  const [isOpen, setIsOpen] = useState(false);
  const [isZeroUiMode, setIsZeroUiMode] = useState(false);
  const [hudStageScale, setHudStageScale] = useState("100");

  const [showVoiceEnroll, setShowVoiceEnroll] = useState(false);
  const [voicePrint, setVoicePrint] = useState(() => loadVoicePrint());

  const [isVrFullMode, setIsVrFullMode] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
    const [ttsVolume, setTtsVolume] = useState(0.9);

      const [closeHint, setCloseHint] = useState("");
  const closeHintTimerRef = useRef(null);

  const handleCloseCyrus = () => {
    setIsOpen(false);
    isOpenRef.current = false;
    const isMediaPage = location.pathname.toLowerCase().startsWith("/media");
    const hintText = isMediaPage
      ? 'เรียก "ไซรัส" เพื่อสั่ง: ต่อไป • ย้อนกลับ • เบาเสียง • ชอบวิดีโอนี้ • แชร์ให้เพื่อน'
      : 'เรียก "ไซรัส" ได้ตลอด เช่น: เบาเสียง • เพิ่มเสียง • ปิดโหมดรับคำสั่งเสียง';
    setCloseHint(hintText);
    if (closeHintTimerRef.current) clearTimeout(closeHintTimerRef.current);
    closeHintTimerRef.current = setTimeout(() => setCloseHint(""), 5500);
  };

  const ttsVolumeRef = useRef(0.9);
  const emptyListenCountRef = useRef(0);
  useEffect(() => { ttsVolumeRef.current = ttsVolume; }, [ttsVolume]);

  const [autoListen, setAutoListen] = useState(true);
  const [wakeWordActive, setWakeWordActive] = useState(false);
  const [status, setStatus] = useState("IDLE");
  const [interimText, setInterimText] = useState("");
  const [manualInput, setManualInput] = useState("");
  const [messages, setMessages] = useState([]);
  const [voiceEnergy, setVoiceEnergy] = useState(0);
  const [currentEmotionLabel, setCurrentEmotionLabel] = useState("");

  const [userGps, setUserGps] = useState(() => readCachedCoords());
  const [gpsAccuracyLabel, setGpsAccuracyLabel] = useState(() => (readCachedCoords() ? "พร้อมใช้งาน" : "รอจับพิกัด"));
  const [isLocatingGps, setIsLocatingGps] = useState(false);

  const [visualStage, setVisualStage] = useState(null);
  const [commerceState, setCommerceState] = useState({ active_shop_id: null, cart: [], fulfillment_type: "DELIVERY", tip_amount: 0, tip_asked: false });
  const [navShop, setNavShop] = useState(null);

  const [fabPos, setFabPos] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(FAB_POS_KEY) || "null");
      if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) return saved;
    } catch {}
    if (typeof window !== "undefined") return { x: Math.max(12, window.innerWidth - 155), y: Math.max(90, window.innerHeight - 210) };
    return { x: 20, y: 400 };
  });
  const dragRef = useRef({ dragging: false, moved: false, startX: 0, startY: 0, origX: 0, origY: 0 });

  const [trustSession, setTrustSession] = useState(null);
  const [showPinPad, setShowPinPad] = useState(false);
  const [pinDigits, setPinDigits] = useState("");
  const [pinError, setPinError] = useState("");
  const [isVerifyingPin, setIsVerifyingPin] = useState(false);
  const [pendingChallenge, setPendingChallenge] = useState(null);
  const [showVerifyChoice, setShowVerifyChoice] = useState(false);

  const audioRef = useRef(null);
  const speakSessionRef = useRef(0);
  const recognitionRef = useRef(null);
  const silenceTimerRef = useRef(null);
  const autoRestartTimerRef = useRef(null);
  const wakeRecRef = useRef(null);
  const wakeRestartTimerRef = useRef(null);
  const chatEndRef = useRef(null);
  const isMountedRef = useRef(true);
  const prevAccountIdRef = useRef(accountId);

  const micStreamRef = useRef(null);
  const audioCtxRef = useRef(null);
  const analyserRef = useRef(null);
  const bargeInRafRef = useRef(null);

  const voiceEnabledRef = useRef(voiceEnabled);
  const autoListenRef = useRef(autoListen);
  const messagesRef = useRef(messages);
  const commerceStateRef = useRef(commerceState);
  const userGpsRef = useRef(userGps);
  const isOpenRef = useRef(isOpen);
  const isZeroUiRef = useRef(isZeroUiMode);
  const statusRef = useRef(status);

  useEffect(() => { voiceEnabledRef.current = voiceEnabled; }, [voiceEnabled]);
  useEffect(() => { autoListenRef.current = autoListen; }, [autoListen]);
  useEffect(() => { messagesRef.current = messages; }, [messages]);
  useEffect(() => { commerceStateRef.current = commerceState; }, [commerceState]);
  useEffect(() => { userGpsRef.current = userGps; }, [userGps]);
  useEffect(() => { isOpenRef.current = isOpen; }, [isOpen]);
  useEffect(() => { isZeroUiRef.current = isZeroUiMode; }, [isZeroUiMode]);
  useEffect(() => { statusRef.current = status; }, [status]);

  // ล้างบริบทแชทเก่าเมื่อเปลี่ยนสถานะ Guest <-> Login เพื่อไม่ให้ไซรัสจำสับสน
  useEffect(() => {
    if (prevAccountIdRef.current !== accountId) {
      prevAccountIdRef.current = accountId;
      setMessages([]);
      messagesRef.current = [];
      setVisualStage(null);
      setNavShop(null);
      setPendingChallenge(null);
      setShowPinPad(false);
      setShowVerifyChoice(false);
    }
    if (!accountId) {
      setTrustSession(null);
      return;
    }
    setTrustSession(loadSavedSession(accountId));
  }, [accountId]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, showPinPad, showVerifyChoice, interimText]);

  const stopBargeInWatch = useCallback(() => {
    if (bargeInRafRef.current) {
      cancelAnimationFrame(bargeInRafRef.current);
      bargeInRafRef.current = null;
    }
    setVoiceEnergy(0);
  }, []);

  const stopSpeaking = useCallback(() => {
    speakSessionRef.current += 1;
    stopBargeInWatch();
    if (audioRef.current) {
      try { audioRef.current.pause(); audioRef.current.onended = null; audioRef.current.onerror = null; } catch {}
      audioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try { window.speechSynthesis.cancel(); } catch {}
    }
  }, [stopBargeInWatch]);

  const stopListening = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (autoRestartTimerRef.current) {
      clearTimeout(autoRestartTimerRef.current);
      autoRestartTimerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.onresult = null;
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }
    setInterimText("");
  }, []);

  const stopWakeListener = useCallback(() => {
    if (wakeRestartTimerRef.current) {
      clearTimeout(wakeRestartTimerRef.current);
      wakeRestartTimerRef.current = null;
    }
    if (wakeRecRef.current) {
      try {
        wakeRecRef.current.onend = null;
        wakeRecRef.current.onresult = null;
        wakeRecRef.current.stop();
      } catch {}
      wakeRecRef.current = null;
    }
    setWakeWordActive(false);
  }, []);

  const ensureBargeInAnalyser = useCallback(async () => {
    if (analyserRef.current && audioCtxRef.current?.state !== "closed") {
      if (audioCtxRef.current.state === "suspended") {
        try { await audioCtxRef.current.resume(); } catch {}
      }
      return analyserRef.current;
    }
    if (!navigator.mediaDevices?.getUserMedia) return null;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      if (!isMountedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return null;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
      micStreamRef.current = stream;
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
      return analyser;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      stopSpeaking();
      stopListening();
      stopWakeListener();
      if (micStreamRef.current) {
        micStreamRef.current.getTracks().forEach((t) => t.stop());
        micStreamRef.current = null;
      }
      if (audioCtxRef.current) {
        try { audioCtxRef.current.close(); } catch {}
        audioCtxRef.current = null;
      }
    };
  }, [stopSpeaking, stopListening, stopWakeListener]);

  const resolveReliableGps = useCallback((silent = false) => {
    const cached = readCachedCoords();
    if (cached && !userGpsRef.current) {
      setUserGps(cached);
      userGpsRef.current = cached;
      setGpsAccuracyLabel("พิกัดล่าสุด");
    }

    if (!navigator.geolocation) {
      if (!silent && !cached) setGpsAccuracyLabel("อุปกรณ์ไม่รองรับ");
      return;
    }

    setIsLocatingGps(true);

    const onSuccess = (pos, label) => {
      if (!isMountedRef.current) return;
      const coords = {
        lat: Number(pos.coords.latitude.toFixed(6)),
        lng: Number(pos.coords.longitude.toFixed(6)),
      };
      setUserGps(coords);
      userGpsRef.current = coords;
      setGpsAccuracyLabel(label);
      setIsLocatingGps(false);
      try { localStorage.setItem("lastUserCoords", JSON.stringify(coords)); } catch {}
    };

    navigator.geolocation.getCurrentPosition(
      (pos) => onSuccess(pos, "GPS สดแม่นยำ"),
      () => {
        navigator.geolocation.getCurrentPosition(
          (pos) => onSuccess(pos, "พิกัดเครือข่าย"),
          () => {
            if (!isMountedRef.current) return;
            setIsLocatingGps(false);
            const fallback = readCachedCoords();
            if (fallback) {
              setUserGps(fallback);
              userGpsRef.current = fallback;
              setGpsAccuracyLabel("พิกัดล่าสุด");
            } else {
              setGpsAccuracyLabel("กรุณากดอนุญาตตำแหน่ง");
            }
          },
          { enableHighAccuracy: false, timeout: 10000, maximumAge: 180000 }
        );
      },
      { enableHighAccuracy: true, timeout: 6000, maximumAge: 30000 }
    );
  }, []);

  useEffect(() => {
    resolveReliableGps(true);
  }, [resolveReliableGps]);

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
        if (!json.data.session_verified && trustSession) { setTrustSession(null); saveSession(accountId, null); }
        return json.data;
      }
    } catch {}
    return null;
  }, [accountId, trustSession]);

  const startBargeInWatch = useCallback(
    async (mySession) => {
      if (!autoListenRef.current) return;
      const analyser = await ensureBargeInAnalyser();
      if (!analyser || !isMountedRef.current || speakSessionRef.current !== mySession) return;

      const dataArray = new Uint8Array(analyser.fftSize);
      const startedAt = Date.now();
      let loudFrames = 0;

      const tick = () => {
        if (!isMountedRef.current || speakSessionRef.current !== mySession || statusRef.current !== "SPEAKING") {
          setVoiceEnergy(0);
          return;
        }
        analyser.getByteTimeDomainData(dataArray);
        let sumSq = 0;
        for (let i = 0; i < dataArray.length; i++) {
          const norm = (dataArray[i] - 128) / 128;
          sumSq += norm * norm;
        }
        const rms = Math.sqrt(sumSq / dataArray.length);
        setVoiceEnergy(Math.min(1, rms * 5));

        if (Date.now() - startedAt > 500) {
          if (rms > 0.085) {
            loudFrames += 1;
            if (loudFrames >= 12) {
              stopSpeaking();
              startListening();
              return;
            }
          } else {
            loudFrames = Math.max(0, loudFrames - 1);
          }
        }
        bargeInRafRef.current = requestAnimationFrame(tick);
      };

      bargeInRafRef.current = requestAnimationFrame(tick);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ensureBargeInAnalyser, stopSpeaking]
  );

  // ระบบพูดพร้อมอารมณ์
  const speakText = useCallback(
    (rawText, shouldAutoListenAfter = true) => {
      if (!rawText) return;
      stopSpeaking();
      stopListening();
      const mySession = speakSessionRef.current;

      const currentPersona = buildCyrusPersona(userData);
      const { cleanText, profile } = parseEmotionFromText(rawText, currentPersona.age_group);
      setCurrentEmotionLabel(profile.label !== "ปกติ" ? profile.label : "");

      const afterFinish = () => {
        if (!isMountedRef.current || speakSessionRef.current !== mySession) return;
        stopBargeInWatch();
        setStatus("IDLE");
        statusRef.current = "IDLE";
        if (shouldAutoListenAfter && autoListenRef.current && (isOpenRef.current || isZeroUiRef.current)) {
          setTimeout(() => {
            if (isMountedRef.current && speakSessionRef.current === mySession && (isOpenRef.current || isZeroUiRef.current)) {
              startListening();
            }
          }, 260);
        }
      };

      if (!voiceEnabledRef.current) { afterFinish(); return; }
      setStatus("SPEAKING");
      statusRef.current = "SPEAKING";

      startBargeInWatch(mySession);

      const playBrowserFallback = (fallbackText) => {
        if (typeof window !== "undefined" && "speechSynthesis" in window && fallbackText) {
          try {
            window.speechSynthesis.cancel();
            const utter = new SpeechSynthesisUtterance(cleanTextForThaiTTS(fallbackText));
            utter.lang = "th-TH";
            utter.rate = profile.rate;
            utter.pitch = profile.pitch;
           utter.volume = Math.min(1, Math.max(0.1, profile.volume * ttsVolumeRef.current));

            const voices = window.speechSynthesis.getVoices() || [];
            const femaleThai = voices.find((v) => /th/i.test(v.lang) && /(premwadee|kanya|google|female|หญิง)/i.test(v.name)) || voices.find((v) => /th/i.test(v.lang));
            if (femaleThai) utter.voice = femaleThai;
            utter.onend = () => afterFinish();
            utter.onerror = () => afterFinish();
            window.speechSynthesis.speak(utter);
            return;
          } catch {}
        }
        afterFinish();
      };

      const chunks = splitNaturalThaiChunks(cleanText, 175);
      if (chunks.length === 0) { afterFinish(); return; }

      const preloaded = chunks.map((chunk) => {
        const a = new Audio(`${API_URL}/api/public/tts?text=${encodeURIComponent(chunk)}`);
        a.preload = "auto";
        a.playbackRate = profile.rate;
       a.volume = Math.min(1, Math.max(0.1, profile.volume * ttsVolumeRef.current));

        return a;
      });

      const playChunk = (index) => {
        if (!isMountedRef.current || speakSessionRef.current !== mySession) return;
        if (index >= preloaded.length) { afterFinish(); return; }
        const audio = preloaded[index];
        audioRef.current = audio;
        audio.onended = () => playChunk(index + 1);
        audio.onerror = () => playBrowserFallback(chunks.slice(index).join(" "));
        audio.play().catch(() => playBrowserFallback(chunks.slice(index).join(" ")));
      };

      playChunk(0);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [userData, stopSpeaking, stopListening, stopBargeInWatch, startBargeInWatch]
  );

  useEffect(() => {
    if ((isOpen || isZeroUiMode) && messagesRef.current.length === 0) {
      if (!isLoggedIn) {
        const p = buildCyrusPersona(userData);
        const guestGreet = p.has_preferred_name
          ? `[happy] สวัสดีค่ะ ${p.call_user} ${p.cyrus_self}จำได้นะคะ วันนี้อยากดูระบบบริหารชุมชนบ้านเรา เล่านิทาน หรือเปิดยูทูปดีคะ`
          : `[happy] สวัสดีค่ะ ไซรัสพร้อมแนะนำระบบบริหารชุมชนบ้านเรา 360 องศาแล้วค่ะ อยากให้ไซรัสเรียกคุณว่าอะไรดีคะ`;
        const { cleanText } = parseEmotionFromText(guestGreet, p.age_group);
        setMessages([{ role: "assistant", text: cleanText }]);
        speakText(guestGreet, true);
        return;
      }
      fetchSecurityStatus().then((prof) => {
        if (!isMountedRef.current || messagesRef.current.length > 0) return;
        const callName = prof?.display_call_name || (cleanName ? `คุณ${cleanName}` : "ผู้ใช้งาน");
        const greet = `สวัสดีค่ะ ${callName} ไซรัสพร้อมคุยแบบไร้ปุ่มแล้วค่ะ พูดสั่งหรือพูดแทรกได้ตลอดเวลาเลยนะคะ`;
        setMessages([{ role: "assistant", text: greet }]);
        speakText(greet, true);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, isZeroUiMode, isLoggedIn]);

      // ตรวจจับยอดเงินเข้าแบบเรียลไทม์ -> ประกาศเสียง "คุณ... มียอดเงินเข้า ... บาท"
  const lastBalanceRef = useRef(null);
  useEffect(() => {
    if (!isLoggedIn || !accountId) return;
    const checkIncomingMoney = async () => {
      try {
        const res = await fetch(`${API_URL}/api/wallets/my-all?account_id=${accountId}`);
        const data = await res.json();
        if (!data?.success || !Array.isArray(data.wallets) || data.wallets.length === 0) return;

        // เลือกกระเป๋าส่วนตัว (PERSONAL) หรือกระเป๋าใบแรก
        const personalWallet =
          data.wallets.find((w) => w.owner_type === 'PERSONAL') || data.wallets[0];
        const currentBal = Number(personalWallet?.balance ?? NaN);
        if (!Number.isFinite(currentBal)) return;

        if (lastBalanceRef.current !== null && currentBal > lastBalanceRef.current) {
          const diff = Number((currentBal - lastBalanceRef.current).toFixed(2));
          announceMoneyIn({ myName: cleanName, amount: diff });
        }
        lastBalanceRef.current = currentBal;
      } catch {}
    };
    checkIncomingMoney();
    const timer = setInterval(checkIncomingMoney, 8000);
    return () => clearInterval(timer);
  }, [isLoggedIn, accountId, cleanName]);



  const requestDynamicChallenge = useCallback(async () => {
    if (!accountId) return;
    setShowPinPad(false); setShowVerifyChoice(false); setStatus("THINKING");
    try {
      const res = await fetch(`${API_URL}/api/cyrus/security/challenge`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account_id: accountId }),
      });
      const json = await res.json();
      const reply = json.reply_speech || "ไม่สามารถสร้างคำถามยืนยันตัวตนได้ค่ะ";
      setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
      if (json.success && json.data?.challenge_id) { setPendingChallenge(json.data); speakText(reply, true); }
      else speakText(reply, false);
    } catch {
      setMessages((prev) => [...prev, { role: "assistant", text: "เชื่อมต่อระบบไม่สำเร็จค่ะ" }]);
    } finally { setStatus("IDLE"); }
  }, [accountId, speakText]);

  const submitSilentPin = useCallback(async (sixDigits) => {
    if (!accountId || sixDigits.length !== 6) return;
    setIsVerifyingPin(true); setPinError("");
    try {
      const res = await fetch(`${API_URL}/api/cyrus/security/verify-pin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account_id: accountId, pin: sixDigits }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) { setPinError(json.reply_speech || "รหัสพินไม่ถูกต้องค่ะ"); setPinDigits(""); return; }
      setTrustSession(json.data); saveSession(accountId, json.data);
      setShowPinPad(false); setShowVerifyChoice(false); setPendingChallenge(null); setPinDigits("");
      const okMsg = json.reply_speech || "ยืนยันรหัสเรียบร้อยแล้วค่ะ";
      setMessages((prev) => [...prev, { role: "assistant", text: okMsg }]);
      speakText(okMsg, true);
    } catch { setPinError("เชื่อมต่อไม่สำเร็จค่ะ"); }
    finally { setIsVerifyingPin(false); }
  }, [accountId, speakText]);

  const handlePinKeyPress = (digit) => {
    if (isVerifyingPin || pinDigits.length >= 6) return;
    const next = pinDigits + digit;
    setPinDigits(next); setPinError("");
    if (next.length === 6) submitSilentPin(next);
  };

  const handleLockSession = async () => {
    stopSpeaking(); stopListening();
    if (accountId && trustSession?.session_token) {
      fetch(`${API_URL}/api/cyrus/security/logout-session`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account_id: accountId, session_token: trustSession.session_token }),
      }).catch(() => {});
    }
    setTrustSession(null); saveSession(accountId, null); setPendingChallenge(null); setShowPinPad(false);
    setMessages((prev) => [...prev, { role: "assistant", text: "ล็อกสิทธิ์ความปลอดภัยเรียบร้อยแล้วค่ะ" }]);
  };

  const sendMessageToCyrus = useCallback(
    async (spokenText) => {
      const cleanText = String(spokenText || "").trim();
      if (!cleanText) return;

      stopSpeaking();
      stopListening();

      const nextHistory = [...messagesRef.current, { role: "user", text: cleanText }];
      setMessages(nextHistory);
      learnFromUserSpeech(cleanText);
      const activePersona = buildCyrusPersona(userData);

           // 0.0) กรองเสียงรบกวนสั้นๆ / เสียงคนข้างๆ ไม่ให้ส่งไปถาม AI มั่ว
      if (
        cleanText.length < 2 ||
        /^(อืม|เอ่อ|เออ|อ่า|ห๊ะ|ฮะ|นะ|จ้า|ครับ|ค่ะ|โอเค)$/i.test(cleanText)
      ) {
        setStatus("IDLE");
        statusRef.current = "IDLE";
        return;
      }

      // 0.1) คำสั่งปิด/เปิด "โหมดรับคำสั่งเสียง" (ใช้ได้ทุกหน้า)
      if (/(หยุดใช้โหมดรับคำสั่งเสียง|ปิดโหมดรับคำสั่งเสียง|ปิดโหมดเสียง|หยุดรับคำสั่งเสียง)/i.test(cleanText)) {
        stopSpeaking();
        stopListening();
        setAutoListen(false);
        autoListenRef.current = false;
        setStatus("IDLE");
        statusRef.current = "IDLE";
        setMessages((prev) => [...prev, { role: "assistant", text: "ปิดโหมดรับคำสั่งเสียงแล้วค่ะ" }]);
        return;
      }
      if (/(ใช้โหมดคำสั่งเสียง|เปิดโหมดรับคำสั่งเสียง|เปิดโหมดเสียง|รับคำสั่งเสียง)/i.test(cleanText)) {
        setAutoListen(true);
        autoListenRef.current = true;
        const reply = "เปิดโหมดรับคำสั่งเสียงแล้วค่ะ";
        setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
        speakText(reply, true);
        return;
      }

      // 0.2) คำสั่งควบคุมเสียง "ใช้ได้ทุกหน้า" (ปรับทั้งเสียงไซรัส และวิดีโอถ้าอยู่หน้า Media)
      if (/(เบาเสียง|ลดเสียง|ลดเสียงอีก)/i.test(cleanText)) {
        const nextVol = Math.max(0.15, Number((ttsVolumeRef.current - 0.25).toFixed(2)));
        setTtsVolume(nextVol);
        ttsVolumeRef.current = nextVol;
        if (location.pathname.toLowerCase().startsWith("/media")) {
          window.dispatchEvent(new CustomEvent("cyrusMediaControl", { detail: { action: "VOLUME_DOWN" } }));
        }
        return;
      }
      if (/(เพิ่มเสียง|เพิ่มเสียงอีก|ดังขึ้น)/i.test(cleanText)) {
        const nextVol = Math.min(1, Number((ttsVolumeRef.current + 0.25).toFixed(2)));
        setTtsVolume(nextVol);
        ttsVolumeRef.current = nextVol;
        if (location.pathname.toLowerCase().startsWith("/media")) {
          window.dispatchEvent(new CustomEvent("cyrusMediaControl", { detail: { action: "VOLUME_UP" } }));
        }
        return;
      }

      // 0.3) คำสั่งหยุดพูด / เงียบ / พักก่อน -> เงียบทันที ไม่ต้องพูดลาเยิ่นเย้อ
      if (/^(พอแค่นี้|พักก่อน|หยุดพูด|หยุดก่อน|หยุดฟัง|ปิดไมค์|ปิดเสียง|เงียบก่อน|เงียบ|ไว้คุยกันใหม่)$/i.test(cleanText)) {
        stopSpeaking();
        stopListening();
        setStatus("IDLE");
        statusRef.current = "IDLE";
        if (location.pathname.toLowerCase().startsWith("/media") && /ปิดเสียง/i.test(cleanText)) {
          window.dispatchEvent(new CustomEvent("cyrusMediaControl", { detail: { action: "MUTE" } }));
        }
        return;
      }


      // 1) คำสั่งเข้า-ออก โหมดแว่นตา Zero-UI (Full Screen 100%)
      if (/เปิดโหมดแว่น|โหมดแว่นตา|โหมดไซบอร์ก|ซ่อนหน้าจอ|ซ่อนยูไอ|zero\s?ui/i.test(cleanText)) {
        setIsZeroUiMode(true);
        setIsOpen(true);
        const reply = "เข้าสู่โหมดแว่นตาเต็มจอแล้วค่ะ พูดคุยหรือพูดแทรกได้ทันทีเลยนะคะ";
        setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
        speakText(reply, true);
        return;
      }
      if (/(ปิด|ออก|เลิก|ยกเลิก).{0,8}(แว่น|ไซบอร์ก|zero\s?ui)|(แสดง|โชว์|กลับ).{0,10}(หน้าจอ|หน้าเว็บ|ปกติ)/i.test(cleanText)) {
        stopSpeaking();
        stopListening();
        setIsZeroUiMode(false);
        isZeroUiRef.current = false;
        setIsOpen(false);
        isOpenRef.current = false;
        setStatus("IDLE");
        statusRef.current = "IDLE";
        const reply = "กลับมาแสดงหน้าจอปกติแล้วค่ะ";
        setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
        speakText(reply, false);
        return;
      }
      if (/(100\s?%|เต็มจอ|ขยายสุด)/i.test(cleanText)) {
        setIsZeroUiMode(true);
        setHudStageScale("100");
        const reply = "ขยายพื้นที่แสดงผลเต็มจอ 100 เปอร์เซ็นต์ให้แล้วค่ะ";
        setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
        speakText(reply, true);
        return;
      }
      if (/(80\s?%|ขยายจอ|จอใหญ่|ขอภาพใหญ่)/i.test(cleanText)) {
        setIsZeroUiMode(true);
        setHudStageScale("80");
        const reply = "ขยายพื้นที่แสดงผลเป็น 80 เปอร์เซ็นต์ให้แล้วค่ะ";
        setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
        speakText(reply, true);
        return;
      }

            // 1.0) คำสั่งเสียงควบคุมห้องแชทปัจจุบัน (โทรเลย, วิดีโอคอลเลย, แชร์พิกัด/เรียลไทม์, ส่งรูปเลย)
      if (location.pathname.startsWith('/chat')) {
        if (/^(โทรเลย|เริ่มโทร|โทรเสียงเลย)$/i.test(cleanText)) {
          window.dispatchEvent(new CustomEvent('cyrusChatAction', { detail: { action: 'VOICE_CALL' } }));
          const reply = 'กำลังเริ่มโทรเสียงให้ค่ะ';
          setMessages((prev) => [...prev, { role: 'assistant', text: reply }]);
          speakText(reply, true);
          return;
        }
        if (/^(วิดีโอคอลเลย|เปิดวิดีโอคอล|โทรวิดีโอเลย)$/i.test(cleanText)) {
          window.dispatchEvent(new CustomEvent('cyrusChatAction', { detail: { action: 'VIDEO_CALL' } }));
          const reply = 'กำลังเริ่ม Video Call ให้ค่ะ';
          setMessages((prev) => [...prev, { role: 'assistant', text: reply }]);
          speakText(reply, true);
          return;
        }
        if (/(แชร์พิกัด|ส่งพิกัด|แชร์ตำแหน่ง|ส่งตำแหน่ง)/i.test(cleanText)) {
          const minMatch = cleanText.match(/(\d+)\s*(นาที|ชั่วโมง|ชม)/i);
          let liveMinutes = 0;
          if (/เรียลไทม์|สด/i.test(cleanText) || minMatch) {
            const num = minMatch ? Number(minMatch[1]) : 15;
            liveMinutes = minMatch && /ชั่วโมง|ชม/i.test(minMatch[2]) ? num * 60 : num;
          }
          window.dispatchEvent(new CustomEvent('cyrusChatAction', { detail: { action: 'SHARE_LOCATION', liveMinutes } }));
          const reply = liveMinutes > 0
            ? `แชร์ตำแหน่งเรียลไทม์ ${liveMinutes} นาที เข้าห้องแชทให้เรียบร้อยแล้วค่ะ`
            : 'แชร์พิกัดปัจจุบันเข้าห้องแชทให้เรียบร้อยแล้วค่ะ';
          setMessages((prev) => [...prev, { role: 'assistant', text: reply }]);
          speakText(reply, true);
          return;
        }
        if (/^(ส่งรูปเลย|ส่งวิดีโอเลย|ส่งเลย)$/i.test(cleanText)) {
          window.dispatchEvent(new CustomEvent('cyrusChatAction', { detail: { action: 'SEND_PENDING_MEDIA' } }));
          const reply = 'กำลังส่งไฟล์ที่เลือกไว้เข้าห้องแชทให้ค่ะ';
          setMessages((prev) => [...prev, { role: 'assistant', text: reply }]);
          speakText(reply, true);
          return;
        }
                if (/^(ขยายภาพ|ซูมเข้า|ซูมภาพ)$/i.test(cleanText)) {
          window.dispatchEvent(new CustomEvent('cyrusImageAction', { detail: { action: 'ZOOM_IN' } }));
          return;
        }
        if (/^(ย่อภาพ|ซูมออก)$/i.test(cleanText)) {
          window.dispatchEvent(new CustomEvent('cyrusImageAction', { detail: { action: 'ZOOM_OUT' } }));
          return;
        }
        if (/^(ต่อไป|ภาพต่อไป|รูปต่อไป|เลื่อนไป)$/i.test(cleanText)) {
          window.dispatchEvent(new CustomEvent('cyrusImageAction', { detail: { action: 'NEXT' } }));
          return;
        }
        if (/^(ก่อนหน้า|ภาพก่อนหน้า|รูปก่อนหน้า|ย้อนกลับ)$/i.test(cleanText)) {
          window.dispatchEvent(new CustomEvent('cyrusImageAction', { detail: { action: 'PREV' } }));
          return;
        }
        if (/^(ปิดภาพ|ปิดรูป|ปิดหน้าต่าง)$/i.test(cleanText)) {
          window.dispatchEvent(new CustomEvent('cyrusImageAction', { detail: { action: 'CLOSE' } }));
          return;
        }

      }


              // 1.1) คำสั่งเสียงแชทครบทุกคำ (โทรหา, Video หา, chat หา/ถึง, ส่งข้อความถึง/ให้, ส่งภาพ/Video ให้, ค้นหา, ตอบกลับ)
      const chatVoiceMatch = cleanText.match(
        /(โทรหา|โทรเสียงหา|วิดีโอหา|video\s*หา|วิดีโอคอลหา|ส่งภาพให้|ส่งรูปให้|ส่งวิดีโอให้|ส่ง\s*video\s*ให้|ส่งข้อความถึง|ส่งข้อความให้|ส่งข้อความหา|ตอบกลับ|chat\s*หา|chat\s*ถึง|แชทหา|แชทถึง|ทักหา|คุยกับ|ติดต่อ|เปิดแชท|ค้นหา)\s*(.+)/i
      );

      if (chatVoiceMatch && !/(ร้าน|แผนที่|แอดมิน|ระบบ|สินค้า|เมนู)/i.test(chatVoiceMatch[2])) {
        const actionWord = chatVoiceMatch[1].toLowerCase();
        const restText = chatVoiceMatch[2].trim();

        // แยกชื่อผู้รับ กับ เนื้อหาข้อความ (กรณีมีคำว่า "ว่า ...")
        const msgSplit = restText.split(/\s*ว่า\s*/i);
        const rawName = (msgSplit[0] || '')
          .replace(/^(คุณ|พี่|น้อง|ลุง|ป้า|ผู้ใหญ่|กำนัน)\s*/i, '')
          .trim()
          .toLowerCase();
        const messageBody = msgSplit.length > 1 ? msgSplit.slice(1).join(' ว่า ').trim() : '';

        if (rawName && accountId) {
          try {
            const [roomsRes, memRes] = await Promise.all([
              fetch(`${API_URL}/api/chat/rooms?account_id=${accountId}`).then((r) => r.json()).catch(() => ({ data: [] })),
              fetch(`${API_URL}/api/chat/village-members?account_id=${accountId}`).then((r) => r.json()).catch(() => ({ data: [] }))
            ]);

            const directRooms = (roomsRes.data || []).filter((r) => r.room_type === 'DIRECT');
            const membersList = memRes.data || [];

            const foundRoom = directRooms.find((r) => String(r.peer_name || '').toLowerCase().includes(rawName));
            const foundMember = membersList.find((m) => String(m.full_name || '').toLowerCase().includes(rawName));

            const targetId = foundRoom?.peer_account_id || foundMember?.account_id;
            const targetName = foundRoom?.peer_name || foundMember?.full_name;

            if (targetId) {
              // เปิดห้องแชทเป้าหมาย
              sessionStorage.setItem('cyrus_pending_chat_target', String(targetId));
              if (!location.pathname.startsWith('/chat')) {
                navigate('/chat');
              } else {
                window.dispatchEvent(
                  new CustomEvent('cyrusOpenDirectChat', { detail: { target_account_id: String(targetId) } })
                );
              }

              // กรณีมีข้อความ "ว่า ..." -> ยิงส่งข้อความเข้าห้องแชทจริงทันที
              if (messageBody) {
                const dirRes = await fetch(`${API_URL}/api/chat/direct`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ my_account_id: accountId, target_account_id: targetId })
                }).then((r) => r.json());

                if (dirRes?.success && dirRes?.room?.room_id) {
                  const sendRes = await fetch(`${API_URL}/api/chat/rooms/${dirRes.room.room_id}/messages`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      sender_account_id: accountId,
                      message_type: 'TEXT',
                      content: messageBody,
                      display_mode: 'NORMAL'
                    })
                  }).then((r) => r.json());

                  const reply = sendRes?.require_friend
                    ? `ยังส่งข้อความถึงคุณ${targetName} ไม่ได้ค่ะ เพราะยังไม่ได้เป็นเพื่อนกัน กดปุ่มเพิ่มเพื่อนบนหน้าจอได้เลยนะคะ`
                    : `ส่งข้อความถึงคุณ${targetName} ว่า "${messageBody}" เรียบร้อยแล้วค่ะ`;
                  setMessages((prev) => [...prev, { role: 'assistant', text: reply }]);
                  speakText(reply, true);
                  return;
                }
              }

              // ตอบกลับตามประเภทคำสั่ง
              let reply = `เปิดห้องแชทคุณ${targetName} ให้เรียบร้อยแล้วค่ะ จะให้โทรผ่านแชท หรือส่งข้อความคะ?`;
              if (/โทร/.test(actionWord)) {
                reply = `เปิดห้องแชทคุณ${targetName} แล้วค่ะ กดปุ่มรูปโทรศัพท์มุมขวาบนเพื่อเริ่มโทรเสียงได้เลยนะคะ`;
              } else if (/วิดีโอ|video/.test(actionWord) && /หา|คอล/.test(actionWord)) {
                reply = `เปิดห้องแชทคุณ${targetName} แล้วค่ะ กดปุ่มรูปกล้องวิดีโอมุมขวาบนเพื่อเริ่ม Video Call ได้เลยนะคะ`;
              } else if (/ส่งภาพ|ส่งรูป/.test(actionWord)) {
                reply = `เปิดห้องแชทคุณ${targetName} แล้วค่ะ กดปุ่มบวกด้านล่างแล้วเลือกรูปภาพได้เลยนะคะ`;
              } else if (/ส่งวิดีโอ|ส่ง\s*video/.test(actionWord)) {
                reply = `เปิดห้องแชทคุณ${targetName} แล้วค่ะ กดปุ่มบวกด้านล่างแล้วเลือกวิดีโอได้เลยนะคะ`;
              }

              setMessages((prev) => [...prev, { role: 'assistant', text: reply }]);
              speakText(reply, true);
              return;
            }
          } catch {}
        }
      }

           
            // 1.2) โฟลว์โอนเงินด้วยเสียงแบบครบขั้นตอน (หาเลขบัญชี -> ตรวจสอบ -> ถามโน๊ตถ้ายังไม่มี -> Preview สลิป -> ยืนยัน)
      if (pendingVoiceTransferRef.current?.step === 'AWAIT_NOTE') {
        const draft = pendingVoiceTransferRef.current;
        const noteText = cleanText
          .replace(/^(เพิ่มโน๊ต|เพิ่มโน้ต|โน๊ตว่า|โน้ตว่า|บันทึกว่า|เพื่อ|ค่า|เข้าไปว่า|เข้าไป)\s*/i, '')
          .trim();
        const finalNote = /^(ไม่ใส่|ไม่มี|ข้าม)$/i.test(noteText) ? '' : noteText;

        pendingVoiceTransferRef.current = { ...draft, note: finalNote, step: 'AWAIT_CONFIRM' };
        window.dispatchEvent(
          new CustomEvent('cyrusWalletAction', {
            detail: { action: 'PREVIEW_SLIP', code: draft.code, amount: draft.amount, note: finalNote }
          })
        );
        const reply = `เปิดหน้าตรวจสอบสลิปแล้วค่ะ กำลังจะโอนเงินให้ ${draft.name} จำนวน ${draft.amount.toLocaleString()} บาท${finalNote ? ` เพื่อ${finalNote}` : ''} ยืนยันการโอนโดยกดใส่รหัส PIN 6 หลักบนหน้าจอได้เลยนะคะ`;
        setMessages((prev) => [...prev, { role: 'assistant', text: reply }]);
        speakText(reply, true);
        return;
      }

      if (/(ทำรายการโอน|ต้องการโอนเงิน|โอนเงินให้|โอนเงินไปหา|โอนเงินไป|อยากโอนเงิน)/i.test(cleanText)) {
        const amtMatch = cleanText.replace(/,/g, '').match(/(\d+(?:\.\d+)?)/);
        const amount = amtMatch ? Number(amtMatch[1]) : 0;
        const noteMatch = cleanText.match(/(?:ค่า|เพื่อ|โน๊ตว่า|โน้ตว่า|หมายเหตุ)\s*(.+)/i);
        const note = noteMatch ? noteMatch[1].replace(/\d+(?:,\d+)*(?:\.\d+)?\s*บาท?/g, '').trim() : '';

        // แกะชื่อผู้รับจากประโยค เช่น "โอนเงินให้ไอริน 2,000"
        const nameMatch = cleanText.match(/(?:ให้|ไปหา|ไปที่)\s*([^\d\s]+(?:\s+[^\d\s]+)?)/i);
        const rawTargetName = nameMatch
          ? nameMatch[1].replace(/(บาท|ค่า|เพื่อ|โน๊ต|โน้ต).*$/i, '').trim()
          : '';

        setShowPinPad(false);
        setShowVerifyChoice(false);
        navigate('/wallet');

        // ค้นหาเลขบัญชี BR-XXXXXXXXXX ของผู้รับจากสมาชิกในหมู่บ้านอัตโนมัติ
        let foundCode = '';
        let foundName = rawTargetName;
        if (rawTargetName && accountId) {
          try {
            const memRes = await fetch(`${API_URL}/api/chat/village-members?account_id=${accountId}`).then((r) => r.json());
            const list = memRes.data || [];
            const person = list.find((m) => String(m.full_name || '').includes(rawTargetName));
            if (person?.account_id) {
              foundName = person.full_name;
              const wRes = await fetch(`${API_URL}/api/wallets/my-all?account_id=${person.account_id}`).then((r) => r.json());
              const targetW = wRes?.wallets?.find((w) => w.owner_type === 'PERSONAL') || wRes?.wallets?.[0];
              if (targetW?.public_code) foundCode = targetW.public_code;
            }
          } catch {}
        }

        // กรณีบอกโน๊ตมาตั้งแต่แรก -> กรอกครบและเปิด Preview สลิปทันที
        if (foundCode && amount > 0 && note) {
          pendingVoiceTransferRef.current = { code: foundCode, name: foundName, amount, note, step: 'AWAIT_CONFIRM' };
          setTimeout(() => {
            window.dispatchEvent(
              new CustomEvent('cyrusWalletAction', {
                detail: { action: 'PREVIEW_SLIP', code: foundCode, amount, note }
              })
            );
          }, 350);
          const reply = `พบบัญชีคุณ${foundName} แล้วค่ะ เปิดสลิปโอนเงิน ${amount.toLocaleString()} บาท เพื่อ${note} ให้เรียบร้อยแล้ว ยืนยันใส่ PIN 6 หลักบนหน้าจอได้เลยนะคะ`;
          setMessages((prev) => [...prev, { role: 'assistant', text: reply }]);
          speakText(reply, true);
          return;
        }

        // กรณีเจอบัญชีและยอดเงิน แต่ยังไม่ได้บอกโน๊ต -> กรอกเลขบัญชี+ตรวจสอบ แล้วถามโน๊ต
        setTimeout(() => {
          window.dispatchEvent(
            new CustomEvent('cyrusWalletAction', {
              detail: { action: 'PREPARE_TRANSFER', code: foundCode, amount, note }
            })
          );
        }, 350);

        if (foundCode && amount > 0) {
          pendingVoiceTransferRef.current = { code: foundCode, name: foundName, amount, note: '', step: 'AWAIT_NOTE' };
          const reply = `พบบัญชีคุณ${foundName} ยอดโอน ${amount.toLocaleString()} บาทค่ะ จะให้โน๊ตว่าโอนเพื่ออะไรคะ?`;
          setMessages((prev) => [...prev, { role: 'assistant', text: reply }]);
          speakText(reply, true);
          return;
        }

        const reply = amount > 0
          ? `เปิดหน้าโอนเงินยอด ${amount.toLocaleString()} บาทให้แล้วค่ะ กรุณาระบุเลขบัญชีปลายทางและตรวจสอบได้เลยนะคะ`
          : 'เปิดหน้าโอนเงินให้เรียบร้อยแล้วค่ะ';
        setMessages((prev) => [...prev, { role: 'assistant', text: reply }]);
        speakText(reply, true);
        return;
      }



              // 1.3) คำสั่งเสียง สร้าง QR รับเงิน (ระบุยอด + ค่าอะไร) และ สแกน QR จ่าย
      if (/(สร้าง\s*qr|สร้างคิวอาร์|ขอ\s*qr|รับเงินด้วย\s*qr)/i.test(cleanText)) {
        const amtMatch = cleanText.replace(/,/g, '').match(/(\d+(?:\.\d+)?)/);
        const amount = amtMatch ? Number(amtMatch[1]) : 0;
        const noteMatch = cleanText.match(/(?:ค่า|หมายเหตุ|รายการ)\s*(.+)/i);
        const note = noteMatch ? noteMatch[1].trim() : '';

        if (location.pathname.startsWith('/chat')) {
          window.dispatchEvent(new CustomEvent('cyrusChatQrRequest', { detail: { amount, note } }));
          const reply = `ส่ง QR Code รับเงิน${amount > 0 ? ` ยอด ${amount.toLocaleString()} บาท` : ''}${note ? ` ค่า${note}` : ''} เข้าห้องแชทให้เรียบร้อยแล้วค่ะ`;
          setMessages((prev) => [...prev, { role: 'assistant', text: reply }]);
          speakText(reply, true);
          return;
        }

        navigate('/wallet');
        setTimeout(() => {
          window.dispatchEvent(new CustomEvent('cyrusWalletAction', { detail: { action: 'CREATE_QR', amount, note } }));
        }, 300);
        const reply = `สร้าง QR Code รับเงิน${amount > 0 ? ` ยอด ${amount.toLocaleString()} บาท` : ''}${note ? ` ค่า${note}` : ''} บนหน้าจอให้เรียบร้อยแล้วค่ะ`;
        setMessages((prev) => [...prev, { role: 'assistant', text: reply }]);
        speakText(reply, true);
        return;
      }

      if (/(สแกน\s*qr|สแกนคิวอาร์|สแกนจ่าย|สแกนโอน)/i.test(cleanText)) {
        navigate('/wallet');
        setTimeout(() => {
          window.dispatchEvent(new CustomEvent('cyrusWalletAction', { detail: { action: 'OPEN_SCAN_QR' } }));
        }, 300);
        const reply = 'เปิดกล้องสแกน QR Code เพื่อโอนเงินให้เรียบร้อยแล้วค่ะ';
        setMessages((prev) => [...prev, { role: 'assistant', text: reply }]);
        speakText(reply, true);
        return;
      }

    

            // 1.4) คำสั่งนำทางไปร้านค้าด้วยเสียง (ใช้ได้จากทุกหน้า)
      const navMatch = cleanText.match(/(?:นำทางไปที่|นำทางไป|พาไปที่|พาไปร้าน|ไปที่ร้าน)\s*(.+)/i);
      if (navMatch && !/(หน้าหลัก|โปรไฟล์|กระเป๋า|วิดีโอ|แชท|ร้านค้าใกล้ฉัน|หน้าร้านค้า|ลงทะเบียน)/i.test(navMatch[1])) {
        const keyword = navMatch[1].replace(/^(ร้าน)/, "").trim().toLowerCase();
        try {
          const lat = userGps?.lat ?? 16.264304;
          const lng = userGps?.lng ?? 101.09745;
          const res = await fetch(`${API_URL}/api/shops/nearby?lat=${lat}&lng=${lng}&show_all=true&shop_type_id=ALL`).then((r) => r.json());
          const allShops = res.items || res.shops || res.data || [];
          const found = allShops.find((s) =>
            String(s.shop_name || "").toLowerCase().includes(keyword)
          );
          if (found) {
            setNavShop(found);
            const reply = `กำลังเปิดแผนที่นำทางไปที่ ${found.shop_name} ให้แล้วค่ะ`;
            setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
            speakText(reply, true);
            return;
          }
        } catch {}
      }


              // 1.5) คำสั่งเปิด/ปิด แผนที่ร้านค้าใกล้ฉัน (ดักคำสั่งปิดให้ครอบคลุมก่อนเปิดเสมอ)
      if (/(ปิดแผนที่|ปิดโหมดแผนที่|ปิดหน้าร้าน|ปิดร้านใกล้|ปิดหน้านี้|ออกจากแผนที่|กลับหน้าร้านค้า|ไปที่หน้าร้านค้า|ไปหน้าร้านค้า)/i.test(cleanText)) {
        setVisualStage(null);
        window.dispatchEvent(new CustomEvent("cyrusShopAction", { detail: { action: "CLOSE_NEARBY_MAP" } }));
        if (/(ไปที่หน้าร้านค้า|ไปหน้าร้านค้า|กลับหน้าร้านค้า)/i.test(cleanText)) {
          navigate("/shop");
        }
        const reply = "ปิดหน้าแผนที่กลับสู่หน้าร้านค้าให้แล้วค่ะ";
        setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
        speakText(reply, true);
        return;
      }

      if (
        !/(ปิด|ออก)/i.test(cleanText) &&
        /(ร้านค้าใกล้ฉัน|ร้านใกล้ฉัน|โหมดแผนที่|แผนที่ร้าน|ผ่านแผนที่|ดูแผนที่|เปิดแผนที่|พิกัดร้านค้า)/i.test(cleanText)
      ) {
        const catMatch = cleanText.match(/(ร้านอาหาร|เครื่องดื่ม|ของชำ|ค้าปลีก|ตลาดสด|ผักผลไม้|เสื้อผ้า|แฟชั่น|มือถือ|กาแฟ|ส้มตำ)/i);
        const category = catMatch ? catMatch[1] : "ทั้งหมด";

        // โหมดปกติ (คอม/มือถือ) -> พาไปหน้า /shop แล้วเปิดแผนที่ดาวเทียมเหมือนใช้เมาส์คลิกทันที
        if (!isZeroUiRef.current) {
          navigate("/shop");
          setTimeout(() => {
            window.dispatchEvent(
              new CustomEvent("cyrusShopAction", { detail: { action: "OPEN_NEARBY_MAP", category } })
            );
          }, 250);
          const reply = "เปิดแผนที่ร้านค้าใกล้ฉันให้แล้วค่ะ";
          setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
          speakText(reply, true);
          return;
        }

        // โหมดแว่นตา -> แสดงแผนที่ในหน้าจอแว่นตาเหมือนเดิม
        let mapShops = Array.isArray(visualStage?.shops) ? visualStage.shops : [];
        let shopTypesList = [];
        try {
          const lat = userGps?.lat ?? 16.264304;
          const lng = userGps?.lng ?? 101.09745;
          const [shopsRes, typesRes] = await Promise.all([
            mapShops.length === 0
              ? fetch(`${API_URL}/api/shops/nearby?lat=${lat}&lng=${lng}&show_all=true&shop_type_id=ALL`).then((r) => r.json())
              : Promise.resolve({ items: mapShops }),
            fetch(`${API_URL}/api/shop-types`).then((r) => r.json()).catch(() => ({ items: [] })),
          ]);
          mapShops = shopsRes.items || shopsRes.shops || shopsRes.data || mapShops;
          shopTypesList = typesRes.items || [];
        } catch {}

        setVisualStage({
          mode: "SHOP_MAP",
          shops: mapShops,
          shopTypes: shopTypesList,
          category,
        });
        const reply =
          category === "ทั้งหมด"
            ? `เปิดโหมดแผนที่ร้านค้าใกล้ตัวทั้งหมด ${mapShops.length} ร้านให้แล้วค่ะ`
            : `เปิดโหมดแผนที่กรองประเภท ${category} ให้แล้วค่ะ`;
        setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
        speakText(reply, true);
        return;
      }




      // 1.6) คำสั่งไปหน้าลงทะเบียนร้านค้า (ดักคำที่ไมค์ชอบฟังเพี้ยนด้วย) & หน้าเพิ่มสินค้า
      if (/(ลงทะเบียนร้าน|โรงศพทะเบียนร้าน|สมัครร้านค้า|เปิดร้านค้าใหม่|ขอเปิดร้าน)/i.test(cleanText)) {
        navigate("/shop");
        setTimeout(() => window.dispatchEvent(new CustomEvent("cyrusOpenShopApply")), 300);
        const reply = "เปิดหน้าลงทะเบียนเปิดร้านค้าให้แล้วค่ะ";
        setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
        speakText(reply, true);
        return;
      }
      if (/(เพิ่มสินค้า|ลงสินค้า|จัดการร้านค้า|ร้านค้าของฉัน)/i.test(cleanText)) {
        navigate("/my-shop");
        const reply = "พาไปที่หน้าร้านค้าของฉันเพื่อเพิ่มสินค้าแล้วค่ะ";
        setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
        speakText(reply, true);
        return;
      }




            // 2) คำสั่งควบคุมวิดีโอ/โพสต์ในหน้า Media ด้วยเสียง (แทน YouTube)
      const isOnMedia = location.pathname.toLowerCase().startsWith("/media");
      const mediaShareMatch = cleanText.match(/(?:แชร์|ส่ง)(?:วิดีโอ|คลิป|อัน)?นี้(?:ไป)?ให้(?:คุณ|พี่|น้อง)?\s*(.+)/i);
      const mediaSearchMatch = cleanText.match(/(?:หา|ค้นหา|เปิด|ดู)(?:วิดีโอ|คลิป|โพสต์)(?:เรื่อง|ชื่อ|ประเภท|เกี่ยวกับ)?\s*(.+)/i);

      if (mediaShareMatch) {
        const targetName = mediaShareMatch[1].replace(/(ในแชท|ในระบบแชท|หน่อย|ด้วย|ค่ะ|ครับ)/g, "").trim();
        window.dispatchEvent(new CustomEvent("cyrusMediaControl", { detail: { action: "SHARE_TO_CHAT", targetName } }));
        const reply = targetName ? `กำลังแชร์วิดีโอนี้ไปให้คุณ${targetName}ในแชทค่ะ` : "เปิดหน้าแชทให้เลือกเพื่อนที่จะแชร์แล้วค่ะ";
        setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
        speakText(reply, true);
        return;
      }
      if (mediaSearchMatch && !/ยูทูป|youtube/i.test(cleanText)) {
        const query = mediaSearchMatch[1].replace(/(หน่อย|ให้หน่อย|ค่ะ|ครับ)/g, "").trim();
        if (!isOnMedia) navigate("/media");
        setTimeout(() => {
          window.dispatchEvent(new CustomEvent("cyrusMediaControl", { detail: { action: "SEARCH", query } }));
        }, isOnMedia ? 50 : 400);
        const reply = `ค้นหาวิดีโอ ${query} ในระบบบ้านเราให้แล้วค่ะ`;
        setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
        speakText(reply, true);
        return;
      }
      if (isOnMedia && /^(ต่อไป|คลิปต่อไป|วิดีโอต่อไป|เลื่อนลง|ถัดไป)$/i.test(cleanText)) {
        window.dispatchEvent(new CustomEvent("cyrusMediaControl", { detail: { action: "NEXT" } }));
        return;
      }
      if (isOnMedia && /^(ย้อนกลับ|คลิปก่อนหน้า|วิดีโอก่อนหน้า|เลื่อนขึ้น|ก่อนหน้า)$/i.test(cleanText)) {
        window.dispatchEvent(new CustomEvent("cyrusMediaControl", { detail: { action: "PREV" } }));
        return;
      }
      if (isOnMedia && /(เบาเสียง|ลดเสียง|ลดเสียงอีก)/i.test(cleanText)) {
        window.dispatchEvent(new CustomEvent("cyrusMediaControl", { detail: { action: "VOLUME_DOWN" } }));
        return;
      }
      if (isOnMedia && /(เพิ่มเสียง|เพิ่มเสียงอีก|ดังขึ้น)/i.test(cleanText)) {
        window.dispatchEvent(new CustomEvent("cyrusMediaControl", { detail: { action: "VOLUME_UP" } }));
        return;
      }
      if (isOnMedia && /^(ปิดเสียง|ปิดเสียงวิดีโอ)$/i.test(cleanText)) {
        window.dispatchEvent(new CustomEvent("cyrusMediaControl", { detail: { action: "MUTE" } }));
        return;
      }
      if (isOnMedia && /(ชอบวิดีโอนี้|ถูกใจวิดีโอนี้|กดไลค์|กดถูกใจ)/i.test(cleanText)) {
        window.dispatchEvent(new CustomEvent("cyrusMediaControl", { detail: { action: "LIKE" } }));
        const reply = "กดถูกใจวิดีโอนี้ให้แล้วค่ะ";
        setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
        speakText(reply, true);
        return;
      }


      // 3) คำสั่งออกจากระบบด้วยเสียง
      if (/ออกจากระบบ|ล็อกเอาท์|ล็อคเอาท์|logout/i.test(cleanText)) {
        localStorage.removeItem("userData");
        localStorage.removeItem("token");
        localStorage.removeItem("menuPermissions");
        saveSession(accountId, null);
        setTrustSession(null);
        setUserData({});
        navigate("/login");
        const reply = "ออกจากระบบให้เรียบร้อยแล้วค่ะ หากต้องการเข้าสู่ระบบใหม่บอกไซรัสได้เลยนะคะ";
        setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
        speakText(reply, true);
        return;
      }

      // 4) ดักคำสั่งค้นหาพิกัดทันทีในเครื่อง
      if (/ค้นหาพิกัด|หาพิกัด|ค้นหาตำแหน่ง|หาตำแหน่ง|อัปเดตตำแหน่ง|จับพิกัด/i.test(cleanText)) {
        resolveReliableGps(false);
        const reply = "กำลังอัปเดตพิกัดตำแหน่งปัจจุบันให้เดี๋ยวนี้เลยค่ะ";
        setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
        speakText(reply, true);
        return;
      }

      // 5) ดักคำสั่งเสียงเปลี่ยนหน้าทันที (แยกสิทธิ์ Guest vs สมาชิกชุมชน)
      const matchedRoute = matchVoiceNavigation(cleanText, isLoggedIn);
      if (matchedRoute && !pendingChallenge) {
        if (matchedRoute.requiresLogin) {
          setVisualStage(null);
          navigate("/login");
          const reply = `หน้า${matchedRoute.label}เป็นระบบชุมชนและการเงิน เพื่อความปลอดภัยกรุณาเข้าสู่ระบบก่อนนะคะ ไซรัสพามาหน้าเข้าสู่ระบบให้แล้วค่ะ`;
          setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
          speakText(reply, true);
          return;
        }
        if (matchedRoute.path === "/shop") resolveReliableGps(true);
        navigate(matchedRoute.path);
        const reply = `พาไปที่${matchedRoute.label}เรียบร้อยแล้วค่ะ`;
        setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
        speakText(reply, true);
        return;
      }

      // 6) ก่อน Login ห้ามสั่งซื้อ/ทำธุรกรรม
      const wantsOrderOrCheckout =
        /(สั่งซื้อ|ยืนยันสั่ง|จ่ายเงิน|ชำระเงิน|โอนเงิน|ถอนเงิน|เบิกเงิน)/i.test(cleanText);
      if (!isLoggedIn && wantsOrderOrCheckout) {
        setVisualStage(null);
        navigate("/login", { state: { from: location.pathname, reason: "ORDER_LOGIN_REQUIRED" } });
        const reply = "การสั่งซื้อและทำธุรกรรมต้องเข้าสู่ระบบก่อนนะคะ ไซรัสพามาหน้าเข้าสู่ระบบแล้ว ล็อกอินเสร็จค่อยกลับมาใช้งานต่อได้เลยค่ะ";
        setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
        speakText(reply, true);
        return;
      }

      // 7) ส่งเข้าหลังบ้าน AI (รองรับทั้งสมาชิกและ Guest)
      setStatus("THINKING");
      statusRef.current = "THINKING";

      try {
        let personaToSend = activePersona;
        if (!isLoggedIn) {
          const detectedChild = extractChildInfoFromSpeech(cleanText);
          if (detectedChild) {
            rememberChildProfile({
              ...detectedChild,
              avgPitch: voicePrint?.avgPitch || null,
            });
          }
          const matchedChild = findMatchingChildProfile(voicePrint?.avgPitch || null);
          if (matchedChild) {
            personaToSend = {
              ...activePersona,
              age_group: matchedChild.age && matchedChild.age <= 8 ? "child" : activePersona?.age_group,
              age: matchedChild.age ?? activePersona?.age,
              call_user: matchedChild.name,
              has_preferred_name: true,
            };
          }
        }

        const gpsToSend = userGpsRef.current || readCachedCoords();
        const res = await fetch(`${API_URL}/api/cyrus/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            account_id: isLoggedIn ? accountId : "GUEST",
            is_guest: !isLoggedIn,
            user_persona: personaToSend,
            speaker_lock: { enabled: Boolean(voicePrint) },
            session_token: trustSession?.session_token || "",
            page_path: location.pathname,
            user_message: cleanText,
            messages: nextHistory,
            pending_challenge_id: pendingChallenge?.challenge_id || null,
            user_gps: gpsToSend,
            commerce_state: commerceStateRef.current,
            is_navigating: Boolean(navShop),
          }),
        });
        const data = await res.json();
        if (!isMountedRef.current) return;

        // กรองเสียงคนข้างๆ แทรก
        if (data.ignored_bystander) {
          setStatus("IDLE");
          statusRef.current = "IDLE";
          return;
        }

        // คำสั่งหยุดพูด/ปิดเสียงจากหลังบ้าน
        if (data.audio_control?.action === "MUTE_AND_STANDBY") {
          stopSpeaking();
          stopListening();
          setStatus("IDLE");
          statusRef.current = "IDLE";
          return;
        }

        const rawReply = data.reply_speech || "ขอโทษค่ะ ลองพูดอีกครั้งนะคะ";
        const { cleanText: displayReply } = parseEmotionFromText(rawReply);

        setMessages((prev) => [...prev, { role: "assistant", text: displayReply }]);

        if (data.session_update && isLoggedIn) { setTrustSession(data.session_update); saveSession(accountId, data.session_update); }
        if (data.challenge_cleared) setPendingChallenge(null);
        if (data.require_verification && isLoggedIn) { setShowVerifyChoice(true); if (data.preferred_method === "PIN") setShowPinPad(true); }
        if (data.commerce_state) setCommerceState(data.commerce_state);

        if (data.visual_stage) {
          const vs = data.visual_stage;
          if (!isLoggedIn && (vs.mode === "SHOP_LIST" || vs.mode === "CART_CHECKOUT")) {
            setVisualStage(null);
          } else {
            setVisualStage(vs);
            if (vs.mode === "YOUTUBE_PLAYER" || vs.mode === "IN_APP_NAV") {
              setIsZeroUiMode(true);
              setHudStageScale("100");
            }
          }
        }

        const act = data.device_action;
        if (act?.type === "START_IN_APP_NAV" && act.shop) {
          setNavShop(act.shop);
          setVisualStage({ mode: "IN_APP_NAV", shop: act.shop });
          setIsZeroUiMode(true);
          setHudStageScale("100");
        } else if (act?.type === "STOP_IN_APP_NAV") {
          setNavShop(null);
          setVisualStage(null);
        } else if (act?.type === "REQUEST_GPS") {
          resolveReliableGps(false);
        } else if (act?.type === "AUDIO_MUTE") {
          setVoiceEnabled(false);
          stopSpeaking();
        } else if (act?.type === "AUDIO_UNMUTE") {
          setVoiceEnabled(true);
        } else if (act?.type === "CALL_PHONE" && act.phone) {
          window.location.href = `tel:${act.phone}`;
        }

        if (data.navigate_to && typeof data.navigate_to === "string" && data.navigate_to.startsWith("/")) {
          if (data.navigate_to === "/login") setVisualStage(null);
          navigate(data.navigate_to);
        }

        const isFarewell = /พอแค่นี้|พักก่อน|ขอบคุณมาก|ปิดไมค์|ไม่เอาแล้ว/i.test(cleanText);
        if (act?.type !== "AUDIO_MUTE") {
          speakText(rawReply, !isFarewell && !data.require_verification);
        }
      } catch {
        if (!isMountedRef.current) return;
        const errMsg = "ขอโทษค่ะ ตอนนี้เชื่อมต่อไม่สำเร็จ ลองพูดใหม่อีกครั้งนะคะ";
        setMessages((prev) => [...prev, { role: "assistant", text: errMsg }]);
        speakText(errMsg, true);
      }
    },
    [accountId, isLoggedIn, userData, voicePrint, trustSession, location.pathname, pendingChallenge, navShop, navigate, stopSpeaking, stopListening, speakText, resolveReliableGps]
  );
  const startListening = useCallback(() => {
    const SpeechRec = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SpeechRec) return;
    stopWakeListener();
    stopSpeaking();
    stopListening();

    const recognition = new SpeechRec();
    recognition.lang = "th-TH";
    recognition.interimResults = true;
    recognition.continuous = true;

    let finalTranscript = "";
    let latestInterim = "";
    let submitted = false;

    const commitSpeech = () => {
      if (submitted) return;
      const combined = (finalTranscript + " " + latestInterim).trim();
      if (!combined) return;
      submitted = true;
      stopListening();
      sendMessageToCyrus(combined);
    };

    recognition.onstart = () => {
      if (isMountedRef.current) {
        setStatus("LISTENING");
        statusRef.current = "LISTENING";
        setInterimText("");
      }
    };

    recognition.onresult = (event) => {
      if (submitted) return;
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalTranscript += piece + " ";
        else interim += piece;
      }
      latestInterim = interim;
      const preview = (finalTranscript + " " + interim).trim();
      setInterimText(preview);

      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      if (preview.length > 0) {
        silenceTimerRef.current = setTimeout(() => {
          commitSpeech();
        }, 1100);
      }
    };

    recognition.onerror = (ev) => {
      if (!isMountedRef.current) return;
      if (ev?.error === "not-allowed" || ev?.error === "service-not-allowed") {
        setStatus("IDLE");
        statusRef.current = "IDLE";
        setInterimText("");
      }
    };

    recognition.onend = () => {
      if (!isMountedRef.current) return;
      recognitionRef.current = null;
      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current);
        silenceTimerRef.current = null;
      }
      if (submitted) return;

      const combined = (finalTranscript + " " + latestInterim).trim();
      setInterimText("");

      if (combined) {
        submitted = true;
        sendMessageToCyrus(combined);
        return;
      }

      if (autoListenRef.current && (isOpenRef.current || isZeroUiRef.current) && statusRef.current === "LISTENING") {
        // ถ้าเงียบติดกัน 2 รอบ ให้หยุดฟังและเงียบตาม ไม่วนจับเสียงรบกวน
        emptyListenCountRef.current += 1;
        if (emptyListenCountRef.current >= 2) {
          emptyListenCountRef.current = 0;
          setStatus("IDLE");
          statusRef.current = "IDLE";
          return;
        }
        autoRestartTimerRef.current = setTimeout(() => {
          if (isMountedRef.current && autoListenRef.current && (isOpenRef.current || isZeroUiRef.current) && statusRef.current === "LISTENING") {
            startListening();
          }
        }, 400);
      } else {
        setStatus("IDLE");
        statusRef.current = "IDLE";
      }

    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setStatus("IDLE");
      statusRef.current = "IDLE";
    }
  }, [stopWakeListener, stopSpeaking, stopListening, sendMessageToCyrus]);

  const startWakeListener = useCallback(() => {
    if (shouldHide || isOpenRef.current || isZeroUiRef.current || wakeRecRef.current) return;
    const SpeechRec = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SpeechRec) return;

    const wakeRec = new SpeechRec();
    wakeRec.lang = "th-TH";
    wakeRec.continuous = true;
    wakeRec.interimResults = true;

    wakeRec.onstart = () => {
      if (isMountedRef.current) setWakeWordActive(true);
    };

    wakeRec.onresult = (event) => {
      if (isOpenRef.current || isZeroUiRef.current) return;
      let transcript = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript + " ";
      }
      const clean = transcript.trim();
      if (WAKE_WORD_REGEX.test(clean)) {
        stopWakeListener();
        const commandAfterWake = clean.replace(WAKE_WORD_REGEX, "").trim();
        setIsOpen(true);
        isOpenRef.current = true;

        if (commandAfterWake.length >= 2) {
          setTimeout(() => {
            if (isMountedRef.current) sendMessageToCyrus(commandAfterWake);
          }, 220);
        } else if (messagesRef.current.length > 0) {
          const ack = "ขา ไซรัสฟังอยู่แล้วค่ะ";
          setMessages((prev) => [...prev, { role: "assistant", text: ack }]);
          speakText(ack, true);
        }
      }
    };

    wakeRec.onerror = () => {
      if (isMountedRef.current) setWakeWordActive(false);
    };

    wakeRec.onend = () => {
      wakeRecRef.current = null;
      if (!isMountedRef.current) return;
      setWakeWordActive(false);
      if (!isOpenRef.current && !isZeroUiRef.current && !shouldHide) {
        wakeRestartTimerRef.current = setTimeout(() => {
          if (isMountedRef.current && !isOpenRef.current && !isZeroUiRef.current && !shouldHide) startWakeListener();
        }, 650);
      }
    };

    wakeRecRef.current = wakeRec;
    try {
      wakeRec.start();
    } catch {
      wakeRecRef.current = null;
      setWakeWordActive(false);
    }
  }, [shouldHide, stopWakeListener, sendMessageToCyrus, speakText]);

  useEffect(() => {
    if (shouldHide || isOpen || isZeroUiMode) {
      stopWakeListener();
      return;
    }
    startWakeListener();
    const onFirstGesture = () => {
      if (!isOpenRef.current && !isZeroUiRef.current && !wakeRecRef.current) startWakeListener();
    };
    window.addEventListener("pointerdown", onFirstGesture, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", onFirstGesture);
      stopWakeListener();
    };
  }, [shouldHide, isOpen, isZeroUiMode, startWakeListener, stopWakeListener]);

  useEffect(() => {
    if ((isOpen || isZeroUiMode) && autoListen && status === "IDLE" && messagesRef.current.length > 0) {
      const t = setTimeout(() => {
        if (isMountedRef.current && (isOpenRef.current || isZeroUiRef.current) && statusRef.current === "IDLE") {
          startListening();
        }
      }, 400);
      return () => clearTimeout(t);
    }
  }, [isOpen, isZeroUiMode, autoListen, status, startListening]);

  const handleMicClick = () => {
    if (status === "LISTENING") { stopListening(); setStatus("IDLE"); statusRef.current = "IDLE"; }
    else if (status === "SPEAKING") { stopSpeaking(); startListening(); }
    else if (status === "IDLE") startListening();
  };

  const handleFabPointerDown = (e) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = { dragging: true, moved: false, startX: e.clientX, startY: e.clientY, origX: fabPos.x, origY: fabPos.y };
  };
  const handleFabPointerMove = (e) => {
    if (!dragRef.current.dragging) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) dragRef.current.moved = true;
    setFabPos({
      x: Math.min(Math.max(8, dragRef.current.origX + dx), window.innerWidth - 150),
      y: Math.min(Math.max(70, dragRef.current.origY + dy), window.innerHeight - 135),
    });
  };
  const handleFabPointerUp = (e) => {
    if (!dragRef.current.dragging) return;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    const wasMoved = dragRef.current.moved;
    dragRef.current.dragging = false;
    if (wasMoved) { try { localStorage.setItem(FAB_POS_KEY, JSON.stringify(fabPos)); } catch {} }
    else setIsOpen(true);
  };

  if (shouldHide) return null;

  const isVerified = Boolean(trustSession?.session_token);
  const cartCount = (commerceState?.cart || []).reduce((s, i) => s + Number(i.quantity || 1), 0);

  // โหมดแว่นตา / Full Screen 100% (ซ่อนข้อความแชทและข้อความเสียงทั้งหมด)
  if (isZeroUiMode) {
    const coreRingColor =
      status === "LISTENING" ? "from-rose-500 via-fuchsia-500 to-cyan-400 shadow-[0_0_95px_rgba(244,63,94,0.7)]"
      : status === "SPEAKING" ? "from-emerald-400 via-cyan-400 to-blue-500 shadow-[0_0_105px_rgba(16,185,129,0.8)]"
      : status === "THINKING" ? "from-amber-400 via-orange-500 to-cyan-400 shadow-[0_0_85px_rgba(251,191,36,0.65)]"
      : "from-cyan-500 via-blue-600 to-emerald-500 shadow-[0_0_70px_rgba(6,182,212,0.45)]";

    const hasFocusContent = Boolean(visualStage);

    return (
      <div className="fixed inset-0 z-[200] w-screen h-[100dvh] bg-slate-950 text-white flex flex-col justify-between overflow-hidden select-none">
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage: "radial-gradient(circle at center, rgba(16,185,129,0.28) 0%, transparent 60%), linear-gradient(rgba(56,189,248,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(56,189,248,0.08) 1px, transparent 1px)",
            backgroundSize: "100% 100%, 40px 40px, 40px 40px",
          }}
        />

        <div className="relative z-10 flex items-center justify-between px-5 py-4">
          <div className="flex items-center gap-2 text-xs font-mono text-cyan-300/90">
            <span className={`w-2.5 h-2.5 rounded-full animate-ping ${status === "LISTENING" ? "bg-rose-400" : "bg-emerald-400"}`} />
            <span>CYRUS ZERO-UI • {isLoggedIn ? "ONLINE" : "GUEST"} {currentEmotionLabel ? `• ${currentEmotionLabel}` : ""}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => { const n = !voiceEnabled; setVoiceEnabled(n); if (!n) stopSpeaking(); }}
              className="p-2 rounded-full bg-white/5 border border-white/10 hover:bg-white/15 text-cyan-200"
            >
              {voiceEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
            </button>
            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                stopListening();
                setVisualStage(null);
                setIsZeroUiMode(false);
                isZeroUiRef.current = false;
                setIsOpen(false);
                isOpenRef.current = false;
                setStatus("IDLE");
                statusRef.current = "IDLE";
              }}
              className="px-3 py-1.5 rounded-full bg-white/10 border border-white/15 hover:bg-white/20 text-xs font-bold text-white flex items-center gap-1.5"
            >
              <EyeOff size={14} /> แสดงหน้าเว็บปกติ
            </button>
          </div>
        </div>

        <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 gap-6 overflow-hidden">
          {!hasFocusContent && (
            <div
              onClick={handleMicClick}
              style={{ transform: "scale(1)" }}
              className="relative flex items-center justify-center cursor-pointer transition-transform duration-150"
            >
              <div className={`w-48 h-48 sm:w-56 sm:h-56 rounded-full bg-gradient-to-tr ${coreRingColor} p-1`}>
                <div className="w-full h-full rounded-full bg-slate-950/90 flex flex-col items-center justify-center border border-cyan-400/30 relative overflow-hidden">
                  <div className={`absolute inset-3 rounded-full border border-dashed border-cyan-400/40 ${status === "THINKING" ? "animate-spin" : "animate-pulse"}`} />
                  <Sparkles size={44} className={`${status === "LISTENING" ? "text-rose-400" : status === "SPEAKING" ? "text-emerald-300" : "text-cyan-300"} animate-pulse`} />
                  <div className="mt-2 font-black tracking-[0.28em] text-sm text-cyan-200">CYRUS</div>
                </div>
              </div>
            </div>
          )}

          <CyrusHudStage
            visualStage={visualStage}
            stageScale={hudStageScale}
            onChangeScale={setHudStageScale}
            onClose={() => { setVisualStage(null); setNavShop(null); }}
            onSendCommand={sendMessageToCyrus}
            userGps={userGps}
            isGlassesFocus={hasFocusContent}
            isGuest={!isLoggedIn}
          />
        </div>

        <div className="relative z-10 px-5 py-3 flex items-center justify-between text-[11px] text-slate-400">
          <span>CYRUS FULL SCREEN</span>
          <span className="text-emerald-400/90 font-mono">
            {userGps ? `GPS ${userGps.lat.toFixed(3)}, ${userGps.lng.toFixed(3)}` : "GPS STANDBY"}
          </span>
        </div>
      </div>
    );
  }

    // ปุ่มลอยตอนปิดหน้าต่าง
  if (!isOpen) {
    return (
      <>
        {closeHint && (
          <div
            onClick={() => setCloseHint("")}
            className="fixed bottom-28 right-4 z-[190] max-w-[270px] px-3.5 py-2.5 rounded-2xl bg-slate-900/95 text-white text-xs leading-relaxed border border-cyan-400/50 shadow-2xl backdrop-blur-md cursor-pointer"
          >
            <div className="font-black text-cyan-300 mb-0.5">💡 คำสั่งเสียงด่วน</div>
            <div>{closeHint}</div>
          </div>
        )}

        <div
          role="button"
          tabIndex={0}
          onPointerDown={handleFabPointerDown}
          onPointerMove={handleFabPointerMove}
          onPointerUp={handleFabPointerUp}
          style={{ position: "fixed", left: `${fabPos.x}px`, top: `${fabPos.y}px`, touchAction: "none", zIndex: 92 }}
          className="select-none cursor-grab active:cursor-grabbing flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-gradient-to-r from-slate-900 via-blue-700 to-emerald-600 text-white font-black text-xs shadow-2xl border border-white/25"
          title="เรียกชื่อ 'ไซรัส' หรือ 'Cyrus' ได้เลยไม่ต้องคลิก"
        >
          <GripVertical size={14} className="text-white/60 -ml-1" />
          <Sparkles size={17} className="text-emerald-300 animate-pulse" />
          <span>ไซรัส</span>
          {wakeWordActive && (
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-emerald-200 animate-ping" title="กำลังรอฟังคำว่า ไซรัส / Cyrus" />
          )}
          {cartCount > 0 && <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-amber-400 text-slate-950 font-black">{cartCount}</span>}
        </div>
      </>
    );
  }


  // หน้าต่างสนทนาปกติ
  return (
    <div
      className={
        isVrFullMode
          ? "fixed inset-2 sm:inset-4 z-[110] bg-slate-950 text-white rounded-3xl shadow-2xl border-2 border-emerald-400/60 overflow-hidden flex flex-col"
          : "fixed bottom-20 right-3 left-3 sm:left-auto sm:w-[430px] z-[95] bg-white rounded-3xl shadow-2xl border-2 border-blue-200 overflow-hidden flex flex-col max-h-[84vh]"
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
              ไซรัส
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                status === "LISTENING" ? "bg-rose-500 text-white animate-pulse"
                : status === "SPEAKING" ? "bg-emerald-500 text-white"
                : status === "THINKING" ? "bg-amber-500 text-slate-950"
                : "bg-slate-700 text-slate-200"
              }`}>
                {status === "LISTENING" ? "กำลังฟังอัตโนมัติ" : status === "SPEAKING" ? (currentEmotionLabel || "พูดแทรกได้เลย") : status === "THINKING" ? "กำลังค้นหา" : "พร้อมคุย"}
              </span>
            </div>
            <div className="text-[10px] text-slate-300 truncate">
              {navShop ? `นำทางในแอป → ${navShop.shop_name}` : "คุยต่อเนื่องไร้ปุ่ม • พูด 'เปิดโหมดแว่นตา'"}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">

          <button
            type="button"
            onClick={() => setShowVoiceEnroll(true)}
            className={`px-2 py-1 rounded-xl text-[10px] font-black ${
              voicePrint ? "bg-emerald-500/30 text-emerald-200" : "bg-amber-500/30 text-amber-200"
            }`}
            title="บันทึกและล็อกเสียงเจ้าของเครื่อง"
          >
            {voicePrint ? "จำเสียงแล้ว" : "ตั้งค่าเสียง"}
          </button>

          <button
            type="button"
            onClick={() => setIsZeroUiMode(true)}
            className="p-1.5 rounded-xl bg-cyan-500/30 hover:bg-cyan-500/50 text-cyan-200"
            title="เข้าโหมดแว่นตาเต็มจอ (Zero-UI)"
          >
            <Eye size={15} />
          </button>
          <button
            type="button"
            onClick={() => { const n = !voiceEnabled; setVoiceEnabled(n); if (!n) stopSpeaking(); }}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white"
          >
            {voiceEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
          </button>
          <button
            type="button"
            onClick={() => setIsVrFullMode((v) => !v)}
            className="p-1.5 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/40 text-emerald-200"
          >
            {isVrFullMode ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          </button>
          <button
            type="button"
            onClick={() => {
              stopSpeaking(); stopListening(); setVisualStage(null); setNavShop(null);
              const hi = `เริ่มคุยใหม่แล้วค่ะ อยากไปหน้าไหนหรือให้ช่วยเรื่องอะไรพูดได้เลยนะคะ`;
              setMessages([{ role: "assistant", text: hi }]);
              speakText(hi, true);
            }}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white"
          >
            <RotateCcw size={15} />
          </button>
          <button
            type="button"
            onClick={() => { stopSpeaking(); stopListening(); setStatus("IDLE"); statusRef.current = "IDLE"; setIsVrFullMode(false); handleCloseCyrus(); }}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* แถบพิกัด GPS + ความปลอดภัย */}
      <div className="px-3 py-1.5 border-b bg-slate-100 border-slate-200 text-slate-600 text-[11px] font-bold flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={() => resolveReliableGps(false)}
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-black transition ${
            userGps ? "bg-emerald-100 text-emerald-800" : "bg-amber-200 text-amber-900"
          }`}
        >
          <LocateFixed size={11} className={isLocatingGps ? "animate-spin" : ""} />
          {isLocatingGps ? "กำลังอัปเดตพิกัด..." : userGps ? `${gpsAccuracyLabel} (${userGps.lat.toFixed(3)}, ${userGps.lng.toFixed(3)})` : "กดอนุญาตพิกัด GPS"}
        </button>

        {isLoggedIn ? (
          <div className="flex items-center gap-1 shrink-0">
            {isVerified ? (
              <button type="button" onClick={handleLockSession} className="px-2 py-0.5 rounded-lg bg-emerald-600 text-white text-[10px] font-black flex items-center gap-1">
                <ShieldCheck size={11} /> ล็อก
              </button>
            ) : (
              <>
                <button type="button" onClick={() => { setShowPinPad((v) => !v); setShowVerifyChoice(false); setPinDigits(""); setPinError(""); }} className="px-2 py-0.5 rounded-lg bg-blue-600 text-white text-[10px] font-black flex items-center gap-1">
                  <KeyRound size={11} /> PIN
                </button>
                <button type="button" onClick={requestDynamicChallenge} className="px-2 py-0.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-[10px] font-black">
                  สุ่มถาม
                </button>
              </>
            )}
          </div>
        ) : (
          <span className="text-[10px] text-amber-700 font-black">โหมดผู้เยี่ยมชม (Guest)</span>
        )}
      </div>

      {/* เวทีแสดงภาพ */}
      {visualStage && (
        <div className={`p-3 border-b overflow-y-auto shrink-0 ${
          isVrFullMode ? "flex-1 bg-slate-900 border-slate-800 text-white" : "max-h-[38vh] bg-gradient-to-b from-slate-900 to-slate-800 border-slate-700 text-white"
        }`}>
          {visualStage.mode === "INFO_CARD" && visualStage.card && (
            <CyrusInfoCard card={visualStage.card} onClose={() => setVisualStage(null)} onAction={sendMessageToCyrus} />
          )}

          {isLoggedIn && visualStage.mode === "SHOP_LIST" && Array.isArray(visualStage.shops) && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-black text-emerald-300">
                <span className="flex items-center gap-1.5"><Store size={14} /> ร้านค้าใกล้คุณ ({visualStage.shops.length} ร้าน)</span>
                <button type="button" onClick={() => setVisualStage(null)} className="text-[10px] text-slate-400">ซ่อน</button>
              </div>
              {visualStage.shops.map((s) => (
                <div
                  key={s.shop_id}
                  onClick={() => sendMessageToCyrus(`ดูร้าน${s.shop_name}`)}
                  className="cursor-pointer bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-2xl flex gap-2.5 p-2 transition"
                >
                  <img src={s.cover_image_url || "https://placehold.co/120x120?text=Shop"} alt={s.shop_name} className="w-20 h-20 rounded-xl object-cover shrink-0" />
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="font-black text-xs text-white truncate">{s.shop_name}</div>
                    <div className="text-[10px] text-emerald-300 font-bold truncate">{s.shop_type_name}</div>
                    <div className="flex flex-wrap gap-1 text-[10px]">
                      {s.distance_km !== null && <span className="bg-slate-900 px-1.5 py-0.5 rounded font-bold text-sky-300"><MapPin size={9} className="inline" /> {s.distance_km} กม.</span>}
                      <span className="bg-slate-900 px-1.5 py-0.5 rounded font-bold text-amber-300">คิวถัดไป #{s.next_queue_number}</span>
                      {s.has_delivery && s.estimated_delivery_fee !== null && <span className="bg-slate-900 px-1.5 py-0.5 rounded font-bold text-emerald-300">ส่ง ~฿{s.estimated_delivery_fee}</span>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {visualStage.mode === "SHOP_DETAIL" && visualStage.shop && (
            <div className="space-y-2.5">
              <div className="rounded-2xl overflow-hidden border border-slate-700 bg-slate-800">
                {visualStage.shop.cover_image_url && <img src={visualStage.shop.cover_image_url} alt={visualStage.shop.shop_name} className="w-full h-28 object-cover" />}
                <div className="p-3 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-black text-sm">{visualStage.shop.shop_name}</div>
                      <div className="text-[11px] text-emerald-300 font-bold">{visualStage.shop.shop_type_name} • {visualStage.shop.operating_hours_text}</div>
                    </div>
                    {visualStage.shop.distance_km !== null && (
                      <span className="px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 text-[10px] font-black shrink-0">{visualStage.shop.distance_km} กม.</span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-300">{visualStage.shop.story}</p>
                  <div className="flex flex-wrap gap-1.5 text-[10px]">
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-black">คิวถัดไป #{visualStage.shop.next_queue_number}</span>
                    {visualStage.shop.has_delivery && (
                      <span className="px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 font-black flex items-center gap-1">
                        <Truck size={10} /> ส่ง ~฿{visualStage.shop.estimated_delivery_fee ?? 20}
                      </span>
                    )}
                    {visualStage.shop.has_dine_in && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold flex items-center gap-1"><Utensils size={10} /> นั่งทานได้</span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <button type="button" onClick={() => sendMessageToCyrus(`นำทางไปร้าน${visualStage.shop.shop_name}`)} className="px-2.5 py-1 rounded-xl bg-sky-600 text-white text-[11px] font-black flex items-center gap-1">
                      <Navigation size={11} /> นำทางในแอป
                    </button>
                    {visualStage.shop.phone && (
                      <a href={`tel:${visualStage.shop.phone}`} className="px-2.5 py-1 rounded-xl bg-emerald-600 text-white text-[11px] font-black flex items-center gap-1">
                        <PhoneCall size={11} /> โทรหาร้าน
                      </a>
                    )}
                  </div>
                </div>
              </div>

              {isLoggedIn && visualStage.shop.menu_items?.length > 0 && (
                <div className="grid grid-cols-2 gap-2">
                  {visualStage.shop.menu_items.map((item) => (
                    <div
                      key={item.item_id}
                      onClick={() => sendMessageToCyrus(`เอา${item.item_name} 1 ที่ ใส่ตะกร้า`)}
                      className="cursor-pointer bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl overflow-hidden flex flex-col"
                    >
                      {item.image_url && <img src={item.image_url} alt={item.item_name} className="w-full h-16 object-cover" />}
                      <div className="p-2 flex-1 flex flex-col justify-between gap-0.5">
                        <div className="text-[11px] font-bold truncate">{item.item_name}</div>
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black text-emerald-400">฿{Number(item.price).toLocaleString()}</span>
                          <span className="text-[9px] text-slate-400">{item.stock_label}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {isLoggedIn && visualStage.mode === "PRODUCT_DETAIL" && visualStage.item && visualStage.shop && (
            <div className="bg-slate-800 border border-emerald-500/50 rounded-2xl p-3 space-y-2 text-xs">
              <div className="flex justify-between font-black">
                <span>{visualStage.item.item_name}</span>
                <span className="text-amber-300">฿{Number(visualStage.item.price).toLocaleString()}</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[11px] bg-slate-900 p-2 rounded-xl">
                <div className="flex items-center gap-1"><Award size={12} className="text-amber-400" /> {visualStage.item.quality_grade}</div>
                <div className="flex items-center gap-1"><PackageCheck size={12} className="text-emerald-400" /> {visualStage.item.stock_label}</div>
              </div>
              <button type="button" onClick={() => sendMessageToCyrus(`เอา${visualStage.item.item_name} 1 ที่ ใส่ตะกร้า`)} className="w-full py-2 rounded-xl bg-emerald-600 font-black text-xs">
                ใส่ตะกร้าเลย
              </button>
            </div>
          )}

          {isLoggedIn && visualStage.mode === "CART_CHECKOUT" && (
            <div className="space-y-2">
              <div className="font-black text-xs text-emerald-300 flex justify-between">
                <span className="flex items-center gap-1"><ShoppingBag size={14} /> ตะกร้าสินค้า</span>
                <span className="text-amber-300">สุทธิ ฿{Number(visualStage.deduction?.grand_total_amount ?? 0).toLocaleString()}</span>
              </div>
              {(visualStage.cart || []).map((c, idx) => (
                <div key={idx} className="flex justify-between bg-slate-800 px-2.5 py-1.5 rounded-xl text-xs">
                  <span className="truncate">{c.item_name} × {c.quantity}</span>
                  <span className="font-black text-emerald-400">฿{(Number(c.price) * Number(c.quantity)).toLocaleString()}</span>
                </div>
              ))}
              {visualStage.fulfillment_type === "DELIVERY" && (
                <div className="grid grid-cols-5 gap-1">
                  {[0, 10, 20, 30, 50].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => sendMessageToCyrus(amt === 0 ? "ไม่ให้ทิปค่ะ สรุปยอดเลย" : `ให้ทิป ${amt} บาทค่ะ สรุปยอดเลย`)}
                      className={`py-1 rounded-lg text-[10px] font-black ${Number(visualStage.tip_amount || 0) === amt ? "bg-amber-400 text-slate-950" : "bg-slate-800 text-slate-200"}`}
                    >
                      {amt === 0 ? "ไม่ให้ทิป" : `+฿${amt}`}
                    </button>
                  ))}
                </div>
              )}
              <button type="button" onClick={() => sendMessageToCyrus("ยืนยันสั่งซื้อเลย")} className="w-full py-2 rounded-xl bg-emerald-600 font-black text-xs flex items-center justify-center gap-1">
                <CheckCircle2 size={14} /> ยืนยันสั่งซื้อ
              </button>
            </div>
          )}

          {visualStage.mode === "BOOKING_CONFIRMED" && visualStage.order && (
            <div className="bg-emerald-950/70 border border-emerald-500/60 rounded-2xl p-3 text-xs space-y-1">
              <div className="font-black text-emerald-300 flex items-center gap-1.5"><CheckCircle2 size={16} /> ยืนยันสำเร็จ ({visualStage.order.order_ref})</div>
              <div>ร้าน {visualStage.order.shop_name} • คิวที่ #{visualStage.order.queue_no_assigned || 1}</div>
              <div className="font-black text-amber-300">ยอดรวม ฿{Number(visualStage.order.grand_total_amount || 0).toLocaleString()}</div>
            </div>
          )}
        </div>
      )}

      {/* พื้นที่สนทนา */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-2 bg-slate-50 min-h-[110px] max-h-[25vh]">
        {messages.map((m, idx) => (
          <div key={idx} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[88%] px-3.5 py-2 rounded-2xl text-xs leading-relaxed ${
              m.role === "user" ? "bg-blue-600 text-white rounded-br-sm font-semibold" : "bg-white text-slate-800 border border-slate-200 rounded-bl-sm"
            }`}>
              {m.text}
            </div>
          </div>
        ))}
        {interimText && (
          <div className="flex justify-end">
            <div className="px-3 py-1.5 rounded-2xl text-xs bg-blue-100 text-blue-900 italic">"{interimText}"</div>
          </div>
        )}
        {status === "THINKING" && (
          <div className="flex justify-start">
            <div className="px-3 py-2 rounded-2xl text-xs bg-white border border-slate-200 text-slate-500 flex items-center gap-1.5">
              <Loader2 size={13} className="animate-spin text-blue-600" /> ไซรัสกำลังหาข้อมูลให้ค่ะ...
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* ยืนยันตัวตน + แป้น PIN */}
      {showVerifyChoice && !showPinPad && !isVerified && isLoggedIn && (
        <div className="mx-3 my-2 p-2.5 rounded-2xl bg-amber-50 border border-amber-300 grid grid-cols-2 gap-2 shrink-0">
          <button type="button" onClick={() => { setShowPinPad(true); setPinDigits(""); setPinError(""); }} className="py-2 rounded-xl bg-blue-600 text-white font-black text-xs flex items-center justify-center gap-1"><KeyRound size={13} /> กด PIN</button>
          <button type="button" onClick={requestDynamicChallenge} className="py-2 rounded-xl bg-white text-amber-900 border border-amber-300 font-bold text-xs flex items-center justify-center gap-1"><HelpCircle size={13} /> สุ่มถาม</button>
        </div>
      )}

      {showPinPad && (
        <div className="mx-3 my-2 p-3 rounded-2xl bg-slate-900 text-white space-y-2.5 shrink-0">
          <div className="flex items-center justify-between text-xs font-black text-emerald-300">
            <span>กดรหัส PIN 6 หลัก</span>
            <button type="button" onClick={() => setShowPinPad(false)} className="text-slate-400"><X size={14} /></button>
          </div>
          <div className="flex justify-center gap-3">
            {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className={`w-3 h-3 rounded-full border-2 ${i < pinDigits.length ? "bg-emerald-400 border-emerald-400" : "border-slate-500"}`} />)}
          </div>
          {pinError && <div className="text-[11px] text-rose-300 text-center">{pinError}</div>}
          <div className="grid grid-cols-3 gap-1.5">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => <button key={d} type="button" onClick={() => handlePinKeyPress(d)} className="py-1.5 rounded-xl bg-slate-800 font-black">{d}</button>)}
            <button type="button" onClick={requestDynamicChallenge} className="py-1.5 rounded-xl bg-slate-800 text-[10px] text-amber-300">สุ่มถาม</button>
            <button type="button" onClick={() => handlePinKeyPress("0")} className="py-1.5 rounded-xl bg-slate-800 font-black">0</button>
            <button type="button" onClick={() => setPinDigits((p) => p.slice(0, -1))} className="py-1.5 rounded-xl bg-slate-800 flex justify-center items-center"><Delete size={15} /></button>
          </div>
        </div>
      )}

      {/* แผงสถานะไมค์อัตโนมัติและช่องพิมพ์สำรอง */}
      <div className="p-3 border-t bg-white border-slate-200 space-y-2 shrink-0">
        <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 cursor-pointer">
          <input type="checkbox" checked={autoListen} onChange={(e) => setAutoListen(e.target.checked)} className="accent-emerald-600" />
          คุยต่อเนื่องอัตโนมัติ + พูดแทรกได้ทันที (ไร้ปุ่ม)
        </label>

        <button
          type="button"
          disabled={status === "THINKING"}
          onClick={handleMicClick}
          className={`flex items-center justify-center gap-2 px-5 py-2.5 rounded-full font-black text-sm text-white shadow-md w-full ${
            status === "LISTENING" ? "bg-rose-600 ring-4 ring-rose-200"
            : status === "SPEAKING" ? "bg-emerald-600"
            : status === "THINKING" ? "bg-amber-500 cursor-wait"
            : "bg-blue-600 hover:bg-blue-700"
          }`}
        >
          {status === "LISTENING" ? <><Mic size={17} className="animate-pulse" /> กำลังฟังเสียงคุณอัตโนมัติ...</>
          : status === "SPEAKING" ? <><StopCircle size={17} /> ไซรัสกำลังพูด (พูดแทรกได้ทันที)</>
          : status === "THINKING" ? <><Loader2 size={17} className="animate-spin" /> กำลังประมวลผล...</>
          : <><MicOff size={17} /> พร้อมฟังเสียงอัตโนมัติ</>}
        </button>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!manualInput.trim()) return;
            const t = manualInput.trim();
            setManualInput("");
            sendMessageToCyrus(t);
          }}
          className="flex items-center gap-1.5"
        >
          <input
            type="text"
            value={manualInput}
            onChange={(e) => setManualInput(e.target.value)}
            placeholder="พิมพ์สำรอง หรือพูดคุยได้เลยไม่ต้องพิมพ์..."
            className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none"
          />
          <button type="submit" disabled={status === "THINKING" || !manualInput.trim()} className="p-2 rounded-xl bg-blue-600 text-white disabled:opacity-40">
            <Send size={15} />
          </button>
        </form>
      </div>

      {showVoiceEnroll && (
        <CyrusVoiceEnrollModal
          onClose={() => setShowVoiceEnroll(false)}
          onSaved={(vp) => {
            setVoicePrint(vp);
            setShowVoiceEnroll(false);
          }}
        />
      )}
    </div>
  );
}
