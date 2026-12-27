import React, { useState, useEffect, useRef, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Sparkles, Mic, MicOff, Volume2, VolumeX, X, Send, Loader2,
  ShieldCheck, KeyRound, HelpCircle, StopCircle,
  Delete, RotateCcw, MapPin, Utensils, ShoppingBag,
  Navigation, PhoneCall, Maximize2, Minimize2, CheckCircle2, GripVertical,
  Store, Truck, LocateFixed, Award, PackageCheck
} from "lucide-react";

const RAW_API_URL = import.meta.env.VITE_API_URL || "https://api.banrao.life";
const API_URL = String(RAW_API_URL).trim().replace(/^\[.*\]\((.*)\)$/, "$1").replace(/\/+$/, "");

const SESSION_STORAGE_KEY = "cyrus_trust_session_v1";
const FAB_POS_KEY = "cyrus_fab_pos_v1";
const WAKE_WORD_REGEX = /(?:(?:ไซ|ไซย|ไช|ไชย|ไส|ไสย|ซาย|ซัย|ซี|ซิ|เซ)(?:รัส|รัด|รัตน์|รัต|รัป|รุต|ลัส|ลัด|ลาส|หลัส|หลัด|หลาส)|(?:ໄຊ|ໄຊຍ|ຊາຍ)(?:ຣັດ|ລັດ|ຣັສ|ລັສ|ຣັບ|ລັບ)|(?:cy|sy|si|sai|say|zy|xy)\s?(?:rus|russ|ras|rat|lat|lus|las))/i;


// ตารางเส้นทางครบทุกหน้าจาก App.jsx (Bottom Navbar + Top Navbar + Sidebar + บริการทั้งหมด)
const VOICE_NAV_ROUTES = [
  // ร้านค้าและออเดอร์
  { path: "/my-shop", label: "หน้าร้านค้าของฉัน", regex: /(ร้านค้าของฉัน|ร้านของฉัน|จัดการร้าน|หลังร้าน|เปิดร้านฉัน)/i },
  { path: "/merchant-studio", label: "หน้าสตูดิโอร้านค้าและสแกนบาร์โค้ด", regex: /(สตูดิโอ|สแกนบาร์โค้ด|จัดการสต็อก|สต็อกสินค้า)/i },
  { path: "/orders", label: "หน้ารายการคำสั่งซื้อและออเดอร์", regex: /(คำสั่งซื้อ|ออเดอร์ของฉัน|ดูออเดอร์|เช็กออเดอร์|เช็คออเดอร์|ติดตามพัสดุ)/i },
  { path: "/bookings", label: "หน้ารายการจอง", regex: /(รายการจอง|การจองของฉัน|ดูการจอง)/i },

  // เรียกรถ & ไรเดอร์
  { path: "/taxis", label: "หน้าเรียกรถและแท็กซี่", regex: /(เรียกรถ|แท็กซี่|วินมอเตอร์ไซค์|หารถรับส่ง)/i },
  { path: "/shipper-register", label: "หน้าสมัครไรเดอร์", regex: /(สมัครไรเดอร์|สมัครคนขับ|สมัครส่งของ)/i },
  { path: "/shipper-jobs", label: "หน้ากระดานงานไรเดอร์", regex: /(งานไรเดอร์|งานส่งของ|กระดานงานไรเดอร์|รับงานส่งของ)/i },

  // การเงิน & สมาชิก (Top Navbar / Bottom Navbar)
  { path: "/wallet", label: "หน้ากระเป๋าเงิน", regex: /(กระเป๋าเงิน|วอลเล็ต|วอเล็ต|หน้าโอนเงิน|ไปโอนเงิน|เติมเงิน)/i },
  { path: "/bank-accounts", label: "หน้าบัญชีธนาคาร", regex: /(บัญชีธนาคาร|ผูกบัญชี)/i },
  { path: "/packages", label: "หน้าแพ็กเกจสมาชิก", regex: /(แพ็กเกจ|อัปเกรด|สมาชิกวีไอพี|vip)/i },
  { path: "/profile", label: "หน้าตั้งค่าบัญชีและโปรไฟล์", regex: /(ตั้งค่าบัญชี|โปรไฟล์|ข้อมูลส่วนตัว)/i },
  { path: "/chat", label: "หน้าแชทข้อความ", regex: /(แชท|ข้อความ|กล่องข้อความ)/i },
  { path: "/post-vedio", label: "หน้าโพสต์วิดีโอ", regex: /(โพสต์วิดีโอ|ลงวิดีโอ|อัปโหลดวิดีโอ)/i },
  { path: "/media", label: "หน้าวิดีโอและสื่อชุมชน", regex: /(วิดีโอ|ดูคลิป|มีเดีย|สื่อชุมชน)/i },
  { path: "/team", label: "หน้าทีมงานและเครือข่าย", regex: /(ทีมงาน|เครือข่าย|ผู้แนะนำ)/i },

  // บริการในชุมชน
  { path: "/nearby-hotels", label: "หน้าโรงแรมใกล้ฉัน", regex: /(โรงแรมใกล้ฉัน|ที่พักใกล้ฉัน)/i },
  { path: "/hotel-map", label: "หน้าแผนที่โรงแรม", regex: /(แผนที่โรงแรม|แผนที่ที่พัก)/i },
  { path: "/monthly-rentals", label: "หน้าห้องเช่ารายเดือน", regex: /(ห้องเช่า|หอพัก|เช่ารายเดือน)/i },
  { path: "/hotels", label: "หน้าค้นหาโรงแรมและที่พัก", regex: /(โรงแรม|ที่พัก|รีสอร์ท)/i },
  { path: "/restaurants", label: "หน้าร้านอาหาร", regex: /(หน้าร้านอาหาร|รวมร้านอาหาร)/i },
  { path: "/mechanics", label: "หน้าช่างซ่อมและอู่ซ่อมรถ", regex: /(ช่างซ่อม|อู่ซ่อมรถ|รถเสีย|หาช่าง)/i },
  { path: "/jobs", label: "หน้าหางานชุมชน", regex: /(หางาน|สมัครงาน|ตำแหน่งงาน)/i },
  { path: "/add-place", label: "หน้าเพิ่มสถานที่ชุมชน", regex: /(เพิ่มสถานที่|ปักหมุดสถานที่)/i },
  { path: "/my-places", label: "หน้าสถานที่ของฉัน", regex: /(สถานที่ของฉัน|ที่พักของฉัน)/i },

  // ระบบประปาและบริหารจัดการหมู่บ้าน (Sidebar)
  { path: "/my-water-bills", label: "หน้าบิลค่าน้ำของฉัน", regex: /(บิลค่าน้ำ|จ่ายค่าน้ำ|ค่าน้ำของฉัน)/i },
  { path: "/water-billing", label: "หน้าจดมิเตอร์น้ำและรายงาน", regex: /(จดมิเตอร์|ประปาหมู่บ้าน|ระบบประปา)/i },
  { path: "/water-users", label: "หน้ารายชื่อผู้ใช้น้ำประปา", regex: /(ผู้ใช้น้ำ|สมาชิกประปา)/i },
  { path: "/water-request", label: "หน้าขอติดตั้งน้ำประปา", regex: /(ขอใช้น้ำ|ติดตั้งประปา)/i },
  { path: "/manage-population", label: "หน้าจัดการประชากร", regex: /(จัดการประชากร|ทะเบียนราษฎร์|หน้าประชากร|ข้อมูลลูกบ้าน)/i },
  { path: "/add-household", label: "หน้าเพิ่มครัวเรือน", regex: /(เพิ่มครัวเรือน|เพิ่มบ้าน)/i },
  { path: "/community-leaders", label: "หน้าทำเนียบผู้นำและคณะทำงาน", regex: /(ทำเนียบผู้นำ|คณะทำงาน|ผู้นำชุมชน)/i },
  { path: "/assign-position", label: "หน้าแต่งตั้งตำแหน่ง", regex: /(แต่งตั้งตำแหน่ง|มอบหมายตำแหน่ง)/i },
  { path: "/manage-area", label: "หน้าจัดการโครงสร้างพื้นที่", regex: /(โครงสร้างพื้นที่|จัดการพื้นที่)/i },
  { path: "/menu-management", label: "หน้าจัดการเมนูระบบ", regex: /(จัดการเมนู)/i },
  { path: "/position-management", label: "หน้าจัดการตำแหน่ง", regex: /(จัดการตำแหน่ง)/i },

  // หน้าหลักและตลาดชุมชน
  { path: "/shop", label: "หน้าร้านค้าชุมชน", regex: /(หน้าร้านค้า|ตลาดชุมชน|ไปตลาด|หน้าช้อป|ช้อปปิ้ง|ไปซื้อของ|หาร้านใกล้ฉัน)/i },
  { path: "/dashboard", label: "หน้าแดชบอร์ด", regex: /(แดชบอร์ด|หน้าสรุป)/i },
  { path: "/", label: "หน้าแรก", regex: /(หน้าแรก|หน้าหลัก|หน้าโฮม|กลับโฮม)/i },
];

function matchVoiceNavigation(text) {
  const clean = String(text || "").trim();
  if (!clean) return null;
  const hasNavVerb = /(พาไป|พาผมไป|พาฉันไป|ไปที่|ไปหน้า|เปิดหน้า|ดูหน้า|เข้าหน้า|กลับไป|เปิด|ดู|ไป)/i.test(clean);
  if (!hasNavVerb && clean.length > 25) return null;
  for (const r of VOICE_NAV_ROUTES) {
    if (r.regex.test(clean)) return r;
  }
  return null;
}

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
  const navigate = useNavigate();

  const [userData, setUserData] = useState(() => {
    try { return JSON.parse(localStorage.getItem("userData") || "{}"); } catch { return {}; }
  });

  useEffect(() => {
    try { setUserData(JSON.parse(localStorage.getItem("userData") || "{}")); } catch { setUserData({}); }
  }, [location.pathname]);

  const accountId = userData?.account_id || userData?.id || null;
  const cleanName = cleanUserDisplayName(userData?.nickname || userData?.first_name || userData?.full_name || "ผู้ใช้งาน");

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
  const [wakeWordActive, setWakeWordActive] = useState(false);
  const [status, setStatus] = useState("IDLE");
  const [interimText, setInterimText] = useState("");
  const [manualInput, setManualInput] = useState("");
  const [messages, setMessages] = useState([]);

  // พิกัด GPS แบบ 4 ชั้น + บังคับขอ Allow ตั้งแต่เปิดหน้าเว็บ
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
  const wakeRecRef = useRef(null);
  const wakeRestartTimerRef = useRef(null);
  const chatEndRef = useRef(null);
  const isMountedRef = useRef(true);

  const voiceEnabledRef = useRef(voiceEnabled);
  const autoListenRef = useRef(autoListen);
  const messagesRef = useRef(messages);
  const commerceStateRef = useRef(commerceState);
  const userGpsRef = useRef(userGps);
  const isOpenRef = useRef(isOpen);

  useEffect(() => { voiceEnabledRef.current = voiceEnabled; }, [voiceEnabled]);
  useEffect(() => { autoListenRef.current = autoListen; }, [autoListen]);
  useEffect(() => { messagesRef.current = messages; }, [messages]);
  useEffect(() => { commerceStateRef.current = commerceState; }, [commerceState]);
  useEffect(() => { userGpsRef.current = userGps; }, [userGps]);
  useEffect(() => { isOpenRef.current = isOpen; }, [isOpen]);

  useEffect(() => {
    if (!accountId) { setTrustSession(null); return; }
    setTrustSession(loadSavedSession(accountId));
  }, [accountId]);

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

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      stopSpeaking();
      stopListening();
      stopWakeListener();
    };
  }, [stopSpeaking, stopListening, stopWakeListener]);

  // ระบบขอพิกัด GPS 4 ชั้น (เด้งถาม Allow ทันที + เก็บลง lastUserCoords ให้ทั้งเว็บใช้ร่วมกัน)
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

  // บังคับเด้งถาม Allow พิกัดทันทีตั้งแต่เปิดหน้าเว็บ
  useEffect(() => {
    if (accountId) resolveReliableGps(true);
  }, [accountId, resolveReliableGps]);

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

  const speakText = useCallback(
    (text, shouldAutoListenAfter = false) => {
      if (!text) return;
      stopSpeaking();
      stopListening();
      const mySession = speakSessionRef.current;

      const afterFinish = () => {
        if (!isMountedRef.current || speakSessionRef.current !== mySession) return;
        setStatus("IDLE");
        if (shouldAutoListenAfter && autoListenRef.current && isOpenRef.current) {
          setTimeout(() => {
            if (isMountedRef.current && speakSessionRef.current === mySession && isOpenRef.current) startListening();
          }, 320);
        }
      };

      if (!voiceEnabledRef.current) { afterFinish(); return; }
      setStatus("SPEAKING");

      const playBrowserFallback = (fallbackText) => {
        if (typeof window !== "undefined" && "speechSynthesis" in window && fallbackText) {
          try {
            window.speechSynthesis.cancel();
            const utter = new SpeechSynthesisUtterance(cleanTextForThaiTTS(fallbackText));
            utter.lang = "th-TH";
            utter.rate = 1.0;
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

      const chunks = splitNaturalThaiChunks(text, 175);
      if (chunks.length === 0) { afterFinish(); return; }

      const preloaded = chunks.map((chunk) => {
        const a = new Audio(`${API_URL}/api/public/tts?text=${encodeURIComponent(chunk)}`);
        a.preload = "auto";
        a.playbackRate = 1.0;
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
    [stopSpeaking, stopListening]
  );

  useEffect(() => {
    if (isOpen && accountId && messagesRef.current.length === 0) {
      fetchSecurityStatus().then((prof) => {
        if (!isMountedRef.current || messagesRef.current.length > 0) return;
        const callName = prof?.display_call_name || `คุณ${cleanName}`;
        const greet = `สวัสดีค่ะ ${callName} ไซรัสพร้อมช่วยพาไปหน้าต่างๆ ค้นหาร้าน ดูเมนู หรือเปิดแผนที่นำทางให้ค่ะ วันนี้อยากไปหน้าไหนดีคะ`;
        setMessages([{ role: "assistant", text: greet }]);
        speakText(greet, true);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, accountId]);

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
      if (!cleanText || !accountId) return;

      stopSpeaking();
      stopListening();

      const nextHistory = [...messagesRef.current, { role: "user", text: cleanText }];
      setMessages(nextHistory);

      // 1) ดักคำสั่งค้นหาพิกัดทันทีในเครื่อง (ไม่ต้องง้อ AI)
      if (/ค้นหาพิกัด|หาพิกัด|ค้นหาตำแหน่ง|หาตำแหน่ง|อัปเดตตำแหน่ง|จับพิกัด/i.test(cleanText)) {
        resolveReliableGps(false);
        const reply = "กำลังอัปเดตพิกัดตำแหน่งปัจจุบันให้เดี๋ยวนี้เลยค่ะ";
        setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
        speakText(reply, true);
        return;
      }

      // 2) ดักคำสั่งเสียงเปลี่ยนหน้าทันทีในเครื่อง (0.1 วิ ไม่มีทาง Error)
      const matchedRoute = matchVoiceNavigation(cleanText);
      if (matchedRoute && !pendingChallenge) {
        if (matchedRoute.path === "/shop") resolveReliableGps(true);
        navigate(matchedRoute.path);
        const reply = `พาไปที่${matchedRoute.label}เรียบร้อยแล้วค่ะ`;
        setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
        speakText(reply, true);
        return;
      }

      // 3) คำสั่งอื่นๆ ส่งเข้าหลังบ้าน AI ตามปกติ
      setStatus("THINKING");

      try {
        const gpsToSend = userGpsRef.current || readCachedCoords();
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
            user_gps: gpsToSend,
            commerce_state: commerceStateRef.current,
            is_navigating: Boolean(navShop),
          }),
        });
        const data = await res.json();
        const reply = data.reply_speech || "ขอโทษค่ะ ลองพูดอีกครั้งนะคะ";

        if (!isMountedRef.current) return;
        setMessages((prev) => [...prev, { role: "assistant", text: reply }]);

        if (data.session_update) { setTrustSession(data.session_update); saveSession(accountId, data.session_update); }
        if (data.challenge_cleared) setPendingChallenge(null);
        if (data.require_verification) { setShowVerifyChoice(true); if (data.preferred_method === "PIN") setShowPinPad(true); }
        if (data.commerce_state) setCommerceState(data.commerce_state);
        if (data.visual_stage) setVisualStage(data.visual_stage);

        const act = data.device_action;
        if (act?.type === "START_IN_APP_NAV" && act.shop) {
          setNavShop(act.shop);
          setVisualStage({ mode: "IN_APP_NAV", shop: act.shop });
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
          navigate(data.navigate_to);
        }

        const isFarewell = /พอแค่นี้|พักก่อน|ขอบคุณมาก|ปิดไมค์|ไม่เอาแล้ว/i.test(cleanText);
        if (act?.type !== "AUDIO_MUTE") {
          speakText(reply, !isFarewell && !data.require_verification);
        }
      } catch {
        if (!isMountedRef.current) return;
        const errMsg = "ขอโทษค่ะ ตอนนี้เชื่อมต่อไม่สำเร็จ ลองใหม่อีกครั้งนะคะ";
        setMessages((prev) => [...prev, { role: "assistant", text: errMsg }]);
        speakText(errMsg, false);
      }
    },
    [accountId, trustSession, location.pathname, pendingChallenge, navShop, navigate, stopSpeaking, stopListening, speakText, resolveReliableGps]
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
  }, [stopWakeListener, stopSpeaking, stopListening, sendMessageToCyrus]);

  // ระบบ Wake-Word: รอฟังคำว่า "ไซรัส" / "Cyrus" เบื้องหลังทุกหน้าเมื่อหน้าต่างปิดอยู่
  const startWakeListener = useCallback(() => {
    if (shouldHide || isOpenRef.current || wakeRecRef.current) return;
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
      if (isOpenRef.current) return;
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
          }, 250);
        } else if (messagesRef.current.length > 0) {
          const ack = "ขา ไซรัสพร้อมฟังแล้วค่ะ";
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
      if (!isOpenRef.current && !shouldHide) {
        wakeRestartTimerRef.current = setTimeout(() => {
          if (isMountedRef.current && !isOpenRef.current && !shouldHide) startWakeListener();
        }, 700);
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

  // เปิดหูฟังคำว่า "ไซรัส" อัตโนมัติทุกหน้าเมื่อปิดหน้าต่างอยู่ (และกระตุ้นทันทีหลังแตะจอครั้งแรกถ้าเบราว์เซอร์บล็อก)
  useEffect(() => {
    if (shouldHide || isOpen) {
      stopWakeListener();
      return;
    }
    startWakeListener();
    const onFirstGesture = () => {
      if (!isOpenRef.current && !wakeRecRef.current) startWakeListener();
    };
    window.addEventListener("pointerdown", onFirstGesture, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", onFirstGesture);
      stopWakeListener();
    };
  }, [shouldHide, isOpen, startWakeListener, stopWakeListener]);

  const handleMicClick = () => {
    if (status === "LISTENING") { stopListening(); setStatus("IDLE"); }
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

  if (!isOpen) {
    return (
      <div
        role="button"
        tabIndex={0}
        onPointerDown={handleFabPointerDown}
        onPointerMove={handleFabPointerMove}
        onPointerUp={handleFabPointerUp}
        style={{ position: "fixed", left: `${fabPos.x}px`, top: `${fabPos.y}px`, touchAction: "none", zIndex: 92 }}
        className="select-none cursor-grab active:cursor-grabbing flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-gradient-to-r from-slate-900 via-blue-700 to-emerald-600 text-white font-black text-sm shadow-2xl border-2 border-white hover:scale-105 transition-transform"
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
    );
  }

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
                {status === "LISTENING" ? "กำลังฟัง" : status === "SPEAKING" ? "กำลังพูด" : status === "THINKING" ? "กำลังค้นหา" : "พร้อมคุย"}
              </span>
            </div>
            <div className="text-[10px] text-slate-300 truncate">
              {navShop ? `นำทางในแอป → ${navShop.shop_name}` : "เรียก 'ไซรัส' ได้ทุกหน้า • สั่งเปลี่ยนหน้า • ค้นหาร้าน"}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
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
              const hi = `เริ่มคุยใหม่แล้วค่ะ อยากไปหน้าไหนหรือดูร้านไหนบอกไซรัสได้เลยนะคะ`;
              setMessages([{ role: "assistant", text: hi }]);
              speakText(hi, true);
            }}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white"
          >
            <RotateCcw size={15} />
          </button>
          <button
            type="button"
            onClick={() => { stopSpeaking(); stopListening(); setStatus("IDLE"); setIsVrFullMode(false); setIsOpen(false); }}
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
      </div>

      {/* เวทีแสดงภาพ (แผนที่ในแอป / ร้านค้า / รายละเอียด / ตะกร้า) */}
      {visualStage && (
        <div className={`p-3 border-b overflow-y-auto shrink-0 ${
          isVrFullMode ? "flex-1 bg-slate-900 border-slate-800 text-white" : "max-h-[38vh] bg-gradient-to-b from-slate-900 to-slate-800 border-slate-700 text-white"
        }`}>
          {visualStage.mode === "IN_APP_NAV" && visualStage.shop && (
            <div className="space-y-2 text-white">
              <div className="flex items-center justify-between gap-2">
                <div className="font-black text-xs text-emerald-300 flex items-center gap-1.5">
                  <Navigation size={14} /> นำทางในแอป → {visualStage.shop.shop_name}
                  {visualStage.shop.distance_km !== null && <span className="text-sky-300">({visualStage.shop.distance_km} กม.)</span>}
                </div>
                <button
                  type="button"
                  onClick={() => { setNavShop(null); setVisualStage({ mode: "SHOP_DETAIL", shop: visualStage.shop }); }}
                  className="px-2.5 py-1 rounded-xl bg-rose-600 text-[10px] font-black"
                >
                  หยุดนำทาง
                </button>
              </div>
              <div className="rounded-2xl overflow-hidden border border-slate-700 bg-slate-950 h-52">
                <iframe
                  title="Cyrus In-App Navigation"
                  src={
                    userGps
                      ? `https://maps.google.com/maps?saddr=${userGps.lat},${userGps.lng}&daddr=${visualStage.shop.lat},${visualStage.shop.lng}&hl=th&output=embed`
                      : `https://maps.google.com/maps?q=${visualStage.shop.lat},${visualStage.shop.lng}&hl=th&z=16&output=embed`
                  }
                  className="w-full h-full border-0"
                  loading="lazy"
                />
              </div>
            </div>
          )}

          {visualStage.mode === "SHOP_LIST" && Array.isArray(visualStage.shops) && (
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

              {visualStage.shop.menu_items?.length > 0 && (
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

          {visualStage.mode === "PRODUCT_DETAIL" && visualStage.item && visualStage.shop && (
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

          {visualStage.mode === "CART_CHECKOUT" && (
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
      {showVerifyChoice && !showPinPad && !isVerified && (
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

      {/* แผงไมค์และช่องพิมพ์ */}
      <div className="p-3 border-t bg-white border-slate-200 space-y-2 shrink-0">
        <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 cursor-pointer">
          <input type="checkbox" checked={autoListen} onChange={(e) => setAutoListen(e.target.checked)} className="accent-emerald-600" />
          คุยต่อเนื่องอัตโนมัติ (Hands-Free)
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
          {status === "LISTENING" ? <><MicOff size={17} className="animate-pulse" /> กำลังฟัง... (แตะหยุด)</>
          : status === "SPEAKING" ? <><StopCircle size={17} /> ไซรัสกำลังพูด (แตะพูดแทรก)</>
          : status === "THINKING" ? <><Loader2 size={17} className="animate-spin" /> กำลังค้นหา...</>
          : <><Mic size={17} /> แตะเพื่อคุยกับไซรัส</>}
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
            placeholder="พิมพ์หรือพูด เช่น พาไปหน้าร้านค้า, ดูออเดอร์..."
            className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none"
          />
          <button type="submit" disabled={status === "THINKING" || !manualInput.trim()} className="p-2 rounded-xl bg-blue-600 text-white disabled:opacity-40">
            <Send size={15} />
          </button>
        </form>
      </div>
    </div>
  );
}
