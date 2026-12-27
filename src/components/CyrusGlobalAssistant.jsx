import React, { useState, useEffect, useRef, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Sparkles, Mic, MicOff, Volume2, VolumeX, X, Send, Loader2,
  ShieldCheck, KeyRound, HelpCircle, StopCircle,
  Delete, RotateCcw, MapPin, Utensils, ShoppingBag,
  Navigation, PhoneCall, Maximize2, Minimize2, CheckCircle2, GripVertical,
  Store, Truck, LocateFixed, Award, PackageCheck, Eye, EyeOff
} from "lucide-react";

const RAW_API_URL = import.meta.env.VITE_API_URL || "https://api.banrao.life";
const API_URL = String(RAW_API_URL).trim().replace(/^\[.*\]\((.*)\)$/, "$1").replace(/\/+$/, "");

const SESSION_STORAGE_KEY = "cyrus_trust_session_v1";
const FAB_POS_KEY = "cyrus_fab_pos_v1";

// รองรับสำเนียงไทย, ลาว/อีสาน, อักษรลาว และภาษาอังกฤษ
const WAKE_WORD_REGEX = /(?:(?:ไซ|ไซย|ไช|ไชย|ไส|ไสย|ซาย|ซัย|ซี|ซิ|เซ)(?:รัส|รัด|รัตน์|รัต|รัป|รุต|ลัส|ลัด|ลาส|หลัส|หลัด|หลาส)|(?:ໄຊ|ໄຊຍ|ຊາຍ)(?:ຣັດ|ລັດ|ຣັສ|ລັສ|ຣັບ|ລັບ)|(?:cy|sy|si|sai|say|zy|xy)\s?(?:rus|russ|ras|rat|lat|lus|las))/i;

// ตารางเส้นทางครบทุกหน้าจาก App.jsx
const VOICE_NAV_ROUTES = [
  // ระบบบัญชี (ใช้ได้ตั้งแต่ก่อน Login)
  { path: "/login", label: "หน้าเข้าสู่ระบบ", regex: /(เข้าสู่ระบบ|ล็อกอิน|ล็อคอิน|ลงชื่อเข้าใช้)/i },
  { path: "/register", label: "หน้าสมัครสมาชิก", regex: /(สมัครสมาชิก|ลงทะเบียน|สร้างบัญชี)/i },

  // ร้านค้าและออเดอร์
  { path: "/my-shop", label: "หน้าร้านค้าของฉัน", regex: /(ร้านค้าของฉัน|ร้านของฉัน|จัดการร้าน|หลังร้าน|เปิดร้านฉัน)/i },
  { path: "/merchant-studio", label: "หน้าสตูดิโอร้านค้าและสแกนบาร์โค้ด", regex: /(สตูดิโอ|สแกนบาร์โค้ด|จัดการสต็อก|สต็อกสินค้า)/i },
  { path: "/orders", label: "หน้ารายการคำสั่งซื้อและออเดอร์", regex: /(คำสั่งซื้อ|ออเดอร์ของฉัน|ดูออเดอร์|เช็กออเดอร์|เช็คออเดอร์|ติดตามพัสดุ)/i },
  { path: "/bookings", label: "หน้ารายการจอง", regex: /(รายการจอง|การจองของฉัน|ดูการจอง)/i },

  // เรียกรถ & ไรเดอร์
  { path: "/taxis", label: "หน้าเรียกรถและแท็กซี่", regex: /(เรียกรถ|แท็กซี่|วินมอเตอร์ไซค์|หารถรับส่ง)/i },
  { path: "/shipper-register", label: "หน้าสมัครไรเดอร์", regex: /(สมัครไรเดอร์|สมัครคนขับ|สมัครส่งของ)/i },
  { path: "/shipper-jobs", label: "หน้ากระดานงานไรเดอร์", regex: /(งานไรเดอร์|งานส่งของ|กระดานงานไรเดอร์|รับงานส่งของ)/i },

  // การเงิน & สมาชิก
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

  // ระบบประปาและบริหารจัดการหมู่บ้าน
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
  const hasNavVerb = /(พาไป|พาผมไป|พาฉันไป|ไปที่|ไปหน้า|เปิดหน้า|ดูหน้า|เข้าหน้า|กลับไป|เปิด|ดู|ไป|เข้าสู่|สมัคร|ลงทะเบียน)/i.test(clean);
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
  const cleanName = cleanUserDisplayName(userData?.nickname || userData?.first_name || userData?.full_name || "");

  const pathname = String(location.pathname || "/").toLowerCase();
  const shouldHide =
    pathname.startsWith("/manage-population") ||
    pathname.startsWith("/merchant-studio");

  const [isOpen, setIsOpen] = useState(false);
  const [isZeroUiMode, setIsZeroUiMode] = useState(false);
  const [isVrFullMode, setIsVrFullMode] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [autoListen, setAutoListen] = useState(true);
  const [wakeWordActive, setWakeWordActive] = useState(false);
  const [status, setStatus] = useState("IDLE");
  const [interimText, setInterimText] = useState("");
  const [manualInput, setManualInput] = useState("");
  const [messages, setMessages] = useState([]);
  const [voiceEnergy, setVoiceEnergy] = useState(0); // ความแรงเสียงพูดแบบเรียลไทม์สำหรับวงแหวนไซบอร์ก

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

  // Refs สำหรับระบบตรวจจับเสียงพูดแทรก (Smart Barge-In ด้วย Web Audio API + Echo Cancellation)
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

  useEffect(() => {
    if (!accountId) { setTrustSession(null); return; }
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

  // เปิดไมโครโฟนพร้อมระบบตัดเสียงสะท้อน (Echo Cancellation) เพื่อจับเสียงพูดแทรกได้แม่นยำ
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
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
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

  // เริ่มเฝ้าฟังเสียงพูดแทรกขณะไซรัสกำลังพูด (Smart Barge-In)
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

        // หน่วง 500ms แรกกันเสียงเริ่มต้น แล้วตรวจจับเสียงพูดแทรกต่อเนื่อง ~220ms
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

  const speakText = useCallback(
    (text, shouldAutoListenAfter = true) => {
      if (!text) return;
      stopSpeaking();
      stopListening();
      const mySession = speakSessionRef.current;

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

      // เปิดระบบตรวจจับเสียงพูดแทรกทันทีที่ไซรัสเริ่มพูด
      startBargeInWatch(mySession);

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
    [stopSpeaking, stopListening, stopBargeInWatch, startBargeInWatch]
  );

  useEffect(() => {
    if ((isOpen || isZeroUiMode) && messagesRef.current.length === 0) {
      if (!accountId) {
        const guestGreet = "สวัสดีค่ะ ไซรัสพร้อมดูแลแล้วค่ะ ตอนนี้คุณยังไม่ได้เข้าสู่ระบบ พูดสั่งได้เลยว่าอยากเข้าสู่ระบบ หรือสมัครสมาชิกใหม่นะคะ";
        setMessages([{ role: "assistant", text: guestGreet }]);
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
  }, [isOpen, isZeroUiMode, accountId]);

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

      // 0) คำสั่งหยุดพักการสนทนา (กลับสู่โหมดรอเรียกชื่อ "ไซรัส")
      if (/^(พอแค่นี้|พักก่อน|หยุดฟัง|ปิดไมค์|เงียบก่อน|ไว้คุยกันใหม่)/i.test(cleanText)) {
        const bye = "ได้ค่ะ ไซรัสพักรออยู่ตรงนี้นะคะ อยากคุยเมื่อไหร่แค่เรียกชื่อไซรัสได้เลยค่ะ";
        setMessages((prev) => [...prev, { role: "assistant", text: bye }]);
        speakText(bye, false);
        setTimeout(() => {
          if (isMountedRef.current) {
            setIsZeroUiMode(false);
            setIsOpen(false);
          }
        }, 3500);
        return;
      }

      // 1) คำสั่งเข้า-ออก โหมดแว่นตา Zero-UI (Cyborg HUD)
      if (/เปิดโหมดแว่น|โหมดแว่นตา|โหมดไซบอร์ก|ซ่อนหน้าจอ|ซ่อนยูไอ|zero\s?ui/i.test(cleanText)) {
        setIsZeroUiMode(true);
        setIsOpen(true);
        const reply = "เข้าสู่โหมดแว่นตาไซบอร์กแล้วค่ะ หน้าจอทั้งหมดถูกซ่อนไว้เรียบร้อย พูดคุยหรือพูดแทรกได้ทันทีเลยนะคะ";
        setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
        speakText(reply, true);
        return;
      }
      if (/ปิดโหมดแว่น|ออกโหมดแว่น|แสดงหน้าจอ|โชว์หน้าจอ|กลับหน้าปกติ/i.test(cleanText)) {
        setIsZeroUiMode(false);
        const reply = "กลับมาแสดงหน้าจอปกติแล้วค่ะ";
        setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
        speakText(reply, true);
        return;
      }

      // 2) คำสั่งออกจากระบบด้วยเสียง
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

      // 3) ดักคำสั่งค้นหาพิกัดทันทีในเครื่อง
      if (/ค้นหาพิกัด|หาพิกัด|ค้นหาตำแหน่ง|หาตำแหน่ง|อัปเดตตำแหน่ง|จับพิกัด/i.test(cleanText)) {
        resolveReliableGps(false);
        const reply = "กำลังอัปเดตพิกัดตำแหน่งปัจจุบันให้เดี๋ยวนี้เลยค่ะ";
        setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
        speakText(reply, true);
        return;
      }

      // 4) ดักคำสั่งเสียงเปลี่ยนหน้าทันทีในเครื่อง (0.1 วิ)
      const matchedRoute = matchVoiceNavigation(cleanText);
      if (matchedRoute && !pendingChallenge) {
        if (matchedRoute.path === "/shop") resolveReliableGps(true);
        navigate(matchedRoute.path);
        const reply = `พาไปที่${matchedRoute.label}เรียบร้อยแล้วค่ะ`;
        setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
        speakText(reply, true);
        return;
      }

      // 5) ถ้ายังไม่ได้ Login และถามเรื่องอื่นๆ ให้แนะนำ Login ก่อน
      if (!accountId) {
        const reply = "ตอนนี้คุณยังไม่ได้เข้าสู่ระบบค่ะ พูดว่า เข้าสู่ระบบ หรือ สมัครสมาชิก เพื่อให้ไซรัสพาไปเริ่มต้นใช้งานได้เลยนะคะ";
        setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
        speakText(reply, true);
        return;
      }

      // 6) คำสั่งอื่นๆ ส่งเข้าหลังบ้าน AI ตามปกติ
      setStatus("THINKING");
      statusRef.current = "THINKING";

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
        const errMsg = "ขอโทษค่ะ ตอนนี้เชื่อมต่อไม่สำเร็จ ลองพูดใหม่อีกครั้งนะคะ";
        setMessages((prev) => [...prev, { role: "assistant", text: errMsg }]);
        speakText(errMsg, true);
      }
    },
    [accountId, trustSession, location.pathname, pendingChallenge, navShop, navigate, stopSpeaking, stopListening, speakText, resolveReliableGps]
  );

  // ระบบฟังเสียงต่อเนื่องแบบอัจฉริยะ (รอจังหวะพูดจบ 1.1 วิ + ต่อไมค์อัตโนมัติไม่หลุด)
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

      // รอจังหวะเงียบ 1.1 วินาทีหลังคำสุดท้าย เพื่อให้พูดได้เป็นธรรมชาติไม่โดนตัดกลางประโยค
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

      // ถ้าผู้ใช้ยังไม่ได้พูดและเบราว์เซอร์ตัดรอบไมค์ไป ให้ต่อไมค์ฟังรอต่ออัตโนมัติ (ไร้ปุ่ม)
      if (autoListenRef.current && (isOpenRef.current || isZeroUiRef.current) && statusRef.current === "LISTENING") {
        autoRestartTimerRef.current = setTimeout(() => {
          if (isMountedRef.current && autoListenRef.current && (isOpenRef.current || isZeroUiRef.current) && statusRef.current === "LISTENING") {
            startListening();
          }
        }, 250);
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

  // ระบบ Wake-Word: รอฟังคำว่า "ไซรัส" / "Cyrus" เบื้องหลังทุกหน้า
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

  // เมื่อเข้าโหมด Zero-UI หรือเปิดหน้าต่าง ให้เริ่มฟังอัตโนมัติทันทีถ้าสถานะว่างอยู่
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
  const lastAssistantMsg = [...messages].reverse().find((m) => m.role === "assistant")?.text || "";

  // =========================================================================
  // โหมดแว่นตาไซบอร์ก (ZERO-UI SMART GLASSES HUD — ไร้ปุ่ม 100%)
  // =========================================================================
  if (isZeroUiMode) {
    const coreRingColor =
      status === "LISTENING" ? "from-rose-500 via-fuchsia-500 to-cyan-400 shadow-[0_0_95px_rgba(244,63,94,0.7)]"
      : status === "SPEAKING" ? "from-emerald-400 via-cyan-400 to-blue-500 shadow-[0_0_105px_rgba(16,185,129,0.8)]"
      : status === "THINKING" ? "from-amber-400 via-orange-500 to-cyan-400 shadow-[0_0_85px_rgba(251,191,36,0.65)]"
      : "from-cyan-500 via-blue-600 to-emerald-500 shadow-[0_0_70px_rgba(6,182,212,0.45)]";

    const dynamicScale = status === "SPEAKING" ? 1 + voiceEnergy * 0.14 : status === "LISTENING" ? 1.06 : 1;

    return (
      <div className="fixed inset-0 z-[200] bg-slate-950 text-white flex flex-col justify-between overflow-hidden select-none">
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage: "radial-gradient(circle at center, rgba(16,185,129,0.28) 0%, transparent 60%), linear-gradient(rgba(56,189,248,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(56,189,248,0.08) 1px, transparent 1px)",
            backgroundSize: "100% 100%, 40px 40px, 40px 40px",
          }}
        />

        {/* แถบบนแบบ Minimal HUD */}
        <div className="relative z-10 flex items-center justify-between px-5 py-4">
          <div className="flex items-center gap-2 text-xs font-mono text-cyan-300/90">
            <span className={`w-2.5 h-2.5 rounded-full animate-ping ${status === "LISTENING" ? "bg-rose-400" : "bg-emerald-400"}`} />
            <span>CYRUS ZERO-UI • FULL HANDS-FREE</span>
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
              onClick={() => setIsZeroUiMode(false)}
              className="px-3 py-1.5 rounded-full bg-white/10 border border-white/15 hover:bg-white/20 text-xs font-bold text-white flex items-center gap-1.5"
            >
              <EyeOff size={14} /> แสดงหน้าเว็บปกติ
            </button>
          </div>
        </div>

        {/* กลางจอ: แกนพลังงาน Cyborg Cyrus ไร้ปุ่ม */}
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 gap-6 overflow-y-auto">
          <div
            onClick={handleMicClick}
            style={{ transform: `scale(${dynamicScale})` }}
            className="relative flex items-center justify-center cursor-pointer transition-transform duration-150"
          >
            <div className={`w-48 h-48 sm:w-56 sm:h-56 rounded-full bg-gradient-to-tr ${coreRingColor} p-1`}>
              <div className="w-full h-full rounded-full bg-slate-950/90 flex flex-col items-center justify-center border border-cyan-400/30 relative overflow-hidden">
                <div className={`absolute inset-3 rounded-full border border-dashed border-cyan-400/40 ${status === "THINKING" ? "animate-spin" : "animate-pulse"}`} />
                <Sparkles size={44} className={`${status === "LISTENING" ? "text-rose-400" : status === "SPEAKING" ? "text-emerald-300" : "text-cyan-300"} animate-pulse`} />
                <div className="mt-2 font-black tracking-[0.28em] text-sm text-cyan-200">CYRUS</div>
                <div className="text-[11px] text-slate-300 mt-1">
                  {status === "LISTENING" ? "กำลังรับฟังเสียงคุณ..." : status === "SPEAKING" ? "พูดแทรกได้ทันที..." : status === "THINKING" ? "กำลังประมวลผล..." : "พร้อมรับฟังอัตโนมัติ"}
                </div>
              </div>
            </div>
          </div>

          <div className="max-w-xl text-center space-y-2">
            {interimText ? (
              <div className="text-base sm:text-lg font-bold text-cyan-300 animate-pulse">"{interimText}"</div>
            ) : (
              <div className="text-sm sm:text-base text-slate-200/90 leading-relaxed">
                {lastAssistantMsg || "สวัสดีค่ะ ไซรัสพร้อมรับฟังคำสั่งเสียงแล้วค่ะ"}
              </div>
            )}
          </div>

          {/* แสดงภาพร้านค้า / เมนู / แผนที่ ลอยขึ้นมาเฉพาะตอนเรียกดู */}
          {visualStage && (
            <div className="w-full max-w-md bg-slate-900/90 border border-cyan-500/40 rounded-3xl p-3.5 backdrop-blur-xl shadow-2xl max-h-[38vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-black text-cyan-300">ข้อมูลที่เรียกดู</span>
                <button type="button" onClick={() => setVisualStage(null)} className="text-[11px] text-slate-400 hover:text-white">ซ่อนภาพ</button>
              </div>
              {visualStage.mode === "SHOP_LIST" && Array.isArray(visualStage.shops) && (
                <div className="space-y-2">
                  {visualStage.shops.map((s) => (
                    <div key={s.shop_id} onClick={() => sendMessageToCyrus(`ดูร้าน${s.shop_name}`)} className="cursor-pointer bg-slate-800/90 hover:bg-slate-700 rounded-2xl p-2 flex gap-2.5">
                      <img src={s.cover_image_url || "https://placehold.co/100x100?text=Shop"} alt={s.shop_name} className="w-16 h-16 rounded-xl object-cover shrink-0" />
                      <div className="min-w-0">
                        <div className="font-black text-xs text-white truncate">{s.shop_name}</div>
                        <div className="text-[10px] text-emerald-300">{s.shop_type_name}</div>
                        {s.distance_km !== null && <div className="text-[10px] text-sky-300">{s.distance_km} กม.</div>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {visualStage.mode === "SHOP_DETAIL" && visualStage.shop && (
                <div className="space-y-2">
                  <div className="font-black text-sm text-white">{visualStage.shop.shop_name}</div>
                  {visualStage.shop.cover_image_url && <img src={visualStage.shop.cover_image_url} alt={visualStage.shop.shop_name} className="w-full h-28 object-cover rounded-xl" />}
                  <div className="text-xs text-slate-300">{visualStage.shop.story}</div>
                </div>
              )}
              {visualStage.mode === "IN_APP_NAV" && visualStage.shop && (
                <div className="rounded-2xl overflow-hidden h-48 border border-cyan-500/30">
                  <iframe
                    title="Cyrus HUD Nav"
                    src={
                      userGps
                        ? `https://maps.google.com/maps?saddr=${userGps.lat},${userGps.lng}&daddr=${visualStage.shop.lat},${visualStage.shop.lng}&hl=th&output=embed`
                        : `https://maps.google.com/maps?q=${visualStage.shop.lat},${visualStage.shop.lng}&hl=th&z=16&output=embed`
                    }
                    className="w-full h-full border-0"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* แถบล่าง Minimal Status */}
        <div className="relative z-10 px-5 py-4 flex items-center justify-between text-[11px] text-slate-400">
          <span>พูดคุยหรือพูดแทรกได้ทันที • พูด "พักก่อน" เพื่อหยุดฟัง</span>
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
                {status === "LISTENING" ? "กำลังฟังอัตโนมัติ" : status === "SPEAKING" ? "พูดแทรกได้เลย" : status === "THINKING" ? "กำลังค้นหา" : "พร้อมคุย"}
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
            onClick={() => setIsZeroUiMode(true)}
            className="p-1.5 rounded-xl bg-cyan-500/30 hover:bg-cyan-500/50 text-cyan-200"
            title="เข้าโหมดแว่นตาไซบอร์ก (Zero-UI)"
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
              const hi = `เริ่มคุยใหม่แล้วค่ะ อยากไปหน้าไหนหรือดูร้านไหนพูดได้เลยนะคะ`;
              setMessages([{ role: "assistant", text: hi }]);
              speakText(hi, true);
            }}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white"
          >
            <RotateCcw size={15} />
          </button>
          <button
            type="button"
            onClick={() => { stopSpeaking(); stopListening(); setStatus("IDLE"); statusRef.current = "IDLE"; setIsVrFullMode(false); setIsOpen(false); }}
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

        {accountId ? (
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
          <span className="text-[10px] text-amber-700 font-black">โหมดก่อนเข้าสู่ระบบ</span>
        )}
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
    </div>
  );
}
