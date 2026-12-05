import React, { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  LogIn,
  UserPlus,
  Play,
  Pause,
  Sparkles,
  Home,
  Volume2,
  VolumeX,
  ShoppingBag,
  Building2,
  GripHorizontal,
  X,
  Bell,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

const API_URL = import.meta.env.VITE_API_URL || "https://api.banrao.life";

// 🎛️ ปรับความเร็วเสียงพูด AI Cyrus หน้าต้อนรับ
const CYRUS_SPEECH_RATE = 1.1;

// ข้อมูลสำรองกรณีฐานข้อมูลยังไม่มีสไลด์
const FALLBACK_SLIDES = [
  {
    slide_id: 0,
    campaign_code: "DEFAULT",
    title: "ยินดีต้อนรับสู่ระบบบ้านเรา",
    subtitle: "แพลตฟอร์มบริหารชุมชนอัจฉริยะ 80,000 หมู่บ้านทั่วไทย",
    speech_text:
      "สวัสดีครับ ผม ไซรัส ผู้ช่วยเอไอระบบบ้านเรา ยินดีต้อนรับสู่แพลตฟอร์มบริหารชุมชนยุคใหม่ครับ",
    image_url: "",
    duration_sec: 8,
  },
];

export default function LandingPage() {
  const navigate = useNavigate();

  // ข้อมูลจาก Database (R2 + คำพูด Cyrus + Popup)
  const [slides, setSlides] = useState(FALLBACK_SLIDES);
  const [popup, setPopup] = useState(null);
  const [showPopup, setShowPopup] = useState(false);
  const [loading, setLoading] = useState(true);

  // สถานะสไลด์ & เสียง
  const [current, setCurrent] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const audioRef = useRef(null);
  const pendingSpeechRef = useRef(null);
  const touchStartX = useRef(null);

  // สถานะปุ่มลอยแบบลากย้ายได้ (Draggable Floating Dock)
  const dockRef = useRef(null);
  const [dockPos, setDockPos] = useState(null); // null = จัดกึ่งกลางด้านล่างอัตโนมัติ
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const dragStateRef = useRef({
    dragging: false,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
  });

  // ฟังก์ชันหยุดเสียง
  const stopAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    setIsSpeaking(false);
  }, []);

  // ฟังก์ชันสั่ง AI Cyrus พูดภาษาไทย 100%
  const speakCyrus = useCallback(
    (text, onEndedCallback = null) => {
      stopAudio();
      if (!voiceEnabled || !text || !text.trim()) {
        return;
      }

      try {
        const thaiText = String(text)
          .replace(/\bCyrus\b/gi, "ไซรัส")
          .replace(/\bAI\b/gi, "เอไอ")
          .replace(/\bProfile\b/gi, "โปรไฟล์")
          .replace(/\bShop\b/gi, "ร้านค้า");

        const audio = new Audio(
          `${API_URL}/api/public/tts?text=${encodeURIComponent(thaiText)}`
        );
        audio.playbackRate = CYRUS_SPEECH_RATE;
        audioRef.current = audio;

        audio.onplay = () => setIsSpeaking(true);
        audio.onended = () => {
          setIsSpeaking(false);
          if (onEndedCallback) onEndedCallback();
        };
        audio.onerror = () => {
          setIsSpeaking(false);
        };

        const playPromise = audio.play();
        if (playPromise !== undefined) {
          playPromise.catch(() => {
            // หากเบราว์เซอร์บล็อก Autoplay ก่อนคลิก ให้เก็บไว้พูดทันทีเมื่อผู้ใช้แตะหน้าจอ
            setIsSpeaking(false);
            pendingSpeechRef.current = { text, onEndedCallback };
          });
        }
      } catch (err) {
        console.error("Cyrus Speech Error:", err);
        setIsSpeaking(false);
      }
    },
    [voiceEnabled, stopAudio]
  );

  // ดักจับการแตะหน้าจอครั้งแรกเพื่อปลดล็อกเสียงอัตโนมัติ
  useEffect(() => {
    const unlockAudio = () => {
      if (pendingSpeechRef.current) {
        const { text, onEndedCallback } = pendingSpeechRef.current;
        pendingSpeechRef.current = null;
        speakCyrus(text, onEndedCallback);
      }
    };
    window.addEventListener("pointerdown", unlockAudio, { once: true });
    return () => window.removeEventListener("pointerdown", unlockAudio);
  }, [speakCyrus]);

  // โหลดข้อมูลสไลด์ + Popup จาก Database
  useEffect(() => {
    let mounted = true;
    fetch(`${API_URL}/api/public/welcome-config`)
      .then((res) => res.json())
      .then((data) => {
        if (!mounted) return;
        if (data.success) {
          if (Array.isArray(data.slides) && data.slides.length > 0) {
            setSlides(data.slides);
          }
          if (data.popup) {
            setPopup(data.popup);
            setShowPopup(true);
          }
        }
      })
      .catch((err) => console.error("Load welcome-config error:", err))
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
      stopAudio();
    };
  }, [stopAudio]);

  const prevSlide = useCallback(() => {
    setCurrent((prev) => (prev === 0 ? slides.length - 1 : prev - 1));
  }, [slides.length]);

  const nextSlide = useCallback(() => {
    setCurrent((prev) => (prev === slides.length - 1 ? 0 : prev + 1));
  }, [slides.length]);

  // สั่งพูดเมื่อ Popup เปิดขึ้นมา
  useEffect(() => {
    if (loading) return;
    if (showPopup && popup?.speech_text) {
      speakCyrus(popup.speech_text);
    }
  }, [loading, showPopup, popup, speakCyrus]);

  // สั่งพูดและเลื่อนสไลด์อัตโนมัติ (ทำงานเมื่อปิด Popup แล้ว)
  useEffect(() => {
    if (loading || showPopup) return;
    const active = slides[current];
    if (!active) return;

    let fallbackTimer = null;

    if (voiceEnabled && active.speech_text) {
      // พูดจบแล้วเลื่อนไปสไลด์ถัดไปอัตโนมัติ (ถ้าเปิดโหมดเล่นอัตโนมัติอยู่)
      speakCyrus(active.speech_text, () => {
        if (isPlaying && slides.length > 1) {
          fallbackTimer = setTimeout(() => {
            setCurrent((prev) => (prev === slides.length - 1 ? 0 : prev + 1));
          }, 900);
        }
      });
    } else if (isPlaying && slides.length > 1) {
      // กรณีปิดเสียง ให้นับเวลาตาม duration_sec ที่ตั้งไว้หลังบ้าน
      const ms = (Number(active.duration_sec) || 8) * 1000;
      fallbackTimer = setTimeout(() => {
        setCurrent((prev) => (prev === slides.length - 1 ? 0 : prev + 1));
      }, ms);
    }

    return () => {
      if (fallbackTimer) clearTimeout(fallbackTimer);
    };
  }, [loading, showPopup, current, slides, voiceEnabled, isPlaying, speakCyrus]);

  const toggleVoice = () => {
    if (voiceEnabled) {
      stopAudio();
      pendingSpeechRef.current = null;
    }
    setVoiceEnabled((prev) => !prev);
  };

  // รองรับการปัดซ้าย-ขวาบนมือถือ
  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
  };
  const handleTouchEnd = (e) => {
    if (touchStartX.current === null) return;
    const diff = touchStartX.current - e.changedTouches[0].clientX;
    if (diff > 45) nextSlide();
    if (diff < -45) prevSlide();
    touchStartX.current = null;
  };

  // ==================== ระบบลากย้ายปุ่มลอย (Mouse + Touch) ====================
  const handleDockPointerDown = (e) => {
    if (!dockRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = dockRef.current.getBoundingClientRect();
    dragStateRef.current = {
      dragging: true,
      startX: e.clientX,
      startY: e.clientY,
      originX: rect.left,
      originY: rect.top,
    };
  };

  const handleDockPointerMove = (e) => {
    if (!dragStateRef.current.dragging || !dockRef.current) return;
    const dx = e.clientX - dragStateRef.current.startX;
    const dy = e.clientY - dragStateRef.current.startY;
    const rect = dockRef.current.getBoundingClientRect();

    const maxX = Math.max(8, window.innerWidth - rect.width - 8);
    const maxY = Math.max(8, window.innerHeight - rect.height - 8);
    const nextX = Math.min(Math.max(8, dragStateRef.current.originX + dx), maxX);
    const nextY = Math.min(Math.max(8, dragStateRef.current.originY + dy), maxY);

    setDockPos({ x: nextX, y: nextY });
  };

  const handleDockPointerUp = (e) => {
    if (dragStateRef.current.dragging) {
      dragStateRef.current.dragging = false;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  };

  const activeSlide = slides[current] || FALLBACK_SLIDES[0];

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-slate-950 flex flex-col select-none font-['Prompt',sans-serif]">
      {/* พื้นหลังเบลอไล่สีตามภาพสไลด์ปัจจุบัน (เต็มจอสวยงามทั้งคอม แท็บเล็ต มือถือ) */}
      {activeSlide.image_url ? (
        <div
          className="fixed inset-0 bg-cover bg-center scale-110 blur-3xl opacity-45 transition-all duration-700 pointer-events-none"
          style={{ backgroundImage: `url(${activeSlide.image_url})` }}
        />
      ) : (
        <div className="fixed inset-0 bg-gradient-to-br from-emerald-950 via-slate-950 to-sky-950 pointer-events-none" />
      )}
      <div className="fixed inset-0 bg-gradient-to-b from-slate-950/65 via-slate-950/15 to-slate-950/85 pointer-events-none" />

      {/* ==================== แถบกระจกด้านบน (เต็มความกว้างพอดีตา) ==================== */}
      <header className="relative z-20 w-full max-w-4xl mx-auto px-3 pt-3 shrink-0">
        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-white/12 backdrop-blur-xl border border-white/25 shadow-lg">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center text-white shadow-md shrink-0">
              <Home className="w-4 h-4" />
            </div>
            <div className="truncate">
              <div className="text-sm font-extrabold text-white tracking-wide leading-tight flex items-center gap-1.5">
                Banrao.life
                {activeSlide.campaign_code && activeSlide.campaign_code !== "DEFAULT" && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-amber-400/25 text-amber-200 border border-amber-300/40">
                    {activeSlide.campaign_code}
                  </span>
                )}
              </div>
              <div className="text-[11px] text-emerald-200 truncate">
                {activeSlide.title} ({current + 1}/{slides.length})
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* ปุ่มเปิด/ปิดเสียง AI Cyrus */}
            <button
              type="button"
              onClick={toggleVoice}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition active:scale-95 ${
                voiceEnabled
                  ? "bg-emerald-500/25 border-emerald-300/50 text-emerald-100"
                  : "bg-white/10 border-white/20 text-slate-300"
              }`}
            >
              {voiceEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">
                {isSpeaking ? "Cyrus กำลังพูด..." : voiceEnabled ? "เสียงเปิด" : "เสียงปิด"}
              </span>
            </button>

            {/* ปุ่มเล่น/หยุดสไลด์ */}
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-[11px] font-bold transition active:scale-95"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{isPlaying ? "หยุด" : "เล่น"}</span>
            </button>
          </div>
        </div>

        {/* แถบ Progress ด้านบนสไตล์สตอรี่ */}
        {slides.length > 1 && (
          <div className="flex gap-1.5 mt-2 px-1">
            {slides.map((s, idx) => (
              <button
                key={s.slide_id ?? idx}
                type="button"
                onClick={() => setCurrent(idx)}
                aria-label={s.title}
                className="flex-1 h-1.5 rounded-full overflow-hidden bg-white/25 transition-all"
              >
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    idx === current
                      ? "w-full bg-gradient-to-r from-emerald-300 to-sky-300 shadow-[0_0_8px_rgba(110,231,183,0.9)]"
                      : idx < current
                      ? "w-full bg-white/75"
                      : "w-0"
                  }`}
                />
              </button>
            ))}
          </div>
        )}
      </header>

      {/* ==================== พื้นที่แสดงภาพ Infographic เต็มจอ ==================== */}
      <main
        className="relative z-10 flex-1 w-full max-w-5xl mx-auto flex items-center justify-center px-3 py-2 min-h-0"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div className="relative w-full h-full rounded-3xl overflow-hidden bg-slate-900/50 backdrop-blur-md border border-white/25 shadow-[0_20px_60px_rgba(0,0,0,0.65)] flex items-center justify-center">
          {activeSlide.image_url ? (
            <img
              key={activeSlide.image_url}
              src={activeSlide.image_url}
              alt={activeSlide.title}
              className="w-full h-full object-contain transition-opacity duration-500"
            />
          ) : (
            <div className="p-6 text-center max-w-lg">
              <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-emerald-400 to-sky-500 flex items-center justify-center text-white shadow-xl">
                <Sparkles className="w-8 h-8" />
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white mb-2">
                {activeSlide.title}
              </h2>
              {activeSlide.subtitle && (
                <p className="text-sm sm:text-base text-emerald-100/90 mb-4">
                  {activeSlide.subtitle}
                </p>
              )}
              <div className="inline-block px-4 py-2.5 rounded-2xl bg-white/10 border border-white/20 text-xs sm:text-sm text-slate-100 leading-relaxed">
                🎙️ “{activeSlide.speech_text}”
              </div>
            </div>
          )}

          {/* แถบคำบรรยายด้านล่างภาพ (กรณีมีรูป R2) */}
          {activeSlide.image_url && (
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/60 to-transparent pt-10 pb-4 px-4 pointer-events-none">
              <div className="max-w-2xl mx-auto text-center">
                <div className="text-base sm:text-lg font-extrabold text-white drop-shadow">
                  {activeSlide.title}
                </div>
                {activeSlide.subtitle && (
                  <div className="text-xs sm:text-sm text-emerald-200 mt-0.5 drop-shadow">
                    {activeSlide.subtitle}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ปุ่มลูกศรซ้าย-ขวา */}
          {slides.length > 1 && (
            <>
              <button
                type="button"
                onClick={prevSlide}
                aria-label="สไลด์ก่อนหน้า"
                className="absolute left-2.5 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-slate-950/50 hover:bg-slate-950/75 backdrop-blur-md border border-white/30 text-white flex items-center justify-center shadow-lg active:scale-90 transition"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={nextSlide}
                aria-label="สไลด์ถัดไป"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-slate-950/50 hover:bg-slate-950/75 backdrop-blur-md border border-white/30 text-white flex items-center justify-center shadow-lg active:scale-90 transition"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}
        </div>
      </main>

      {/* ==================== ปุ่มลอยแบบลากย้ายได้อิสระ (Draggable Floating Dock) ==================== */}
      <div
        ref={dockRef}
        style={
          dockPos
            ? { position: "fixed", left: `${dockPos.x}px`, top: `${dockPos.y}px`, zIndex: 40 }
            : { position: "fixed", left: "50%", bottom: "16px", transform: "translateX(-50%)", zIndex: 40 }
        }
        className="max-w-[95vw]"
      >
        <div className="rounded-3xl bg-slate-900/75 backdrop-blur-2xl border border-white/30 shadow-[0_14px_45px_rgba(0,0,0,0.6)] overflow-hidden">
          {/* แถบจับลากย้ายตำแหน่ง + ปุ่มพับ/กาง */}
          <div
            onPointerDown={handleDockPointerDown}
            onPointerMove={handleDockPointerMove}
            onPointerUp={handleDockPointerUp}
            onPointerCancel={handleDockPointerUp}
            style={{ touchAction: "none" }}
            className="flex items-center justify-between gap-3 px-3.5 py-1.5 bg-white/10 border-b border-white/15 cursor-grab active:cursor-grabbing"
          >
            <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-200">
              <GripHorizontal className="w-4 h-4 text-emerald-300" />
              <span>ลากย้ายปุ่มได้</span>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setDockCollapsed((c) => !c);
              }}
              className="flex items-center gap-1 text-[10px] font-bold text-sky-200 hover:text-white px-1.5 py-0.5 rounded-lg bg-white/10"
            >
              {dockCollapsed ? (
                <>
                  <span>กางเมนู</span>
                  <ChevronUp className="w-3.5 h-3.5" />
                </>
              ) : (
                <>
                  <span>พับเก็บ</span>
                  <ChevronDown className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>

          {/* ปุ่มลัด 4 เมนูหลัก */}
          {!dockCollapsed && (
            <div className="p-2 grid grid-cols-2 sm:grid-cols-4 gap-2 w-[320px] sm:w-[540px] max-w-[92vw]">
              <button
                type="button"
                onClick={() => {
                  stopAudio();
                  navigate("/shop");
                }}
                className="flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-110 text-white text-xs font-extrabold shadow-md active:scale-95 transition"
              >
                <ShoppingBag className="w-4 h-4 shrink-0" />
                <span>ร้านค้าชุมชน</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  stopAudio();
                  navigate("/login");
                }}
                className="flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-2xl bg-gradient-to-r from-sky-500 to-blue-600 hover:brightness-110 text-white text-xs font-extrabold shadow-md active:scale-95 transition"
              >
                <LogIn className="w-4 h-4 shrink-0" />
                <span>เข้าสู่ระบบ</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  stopAudio();
                  navigate("/register-citizen");
                }}
                className="flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-white text-xs font-extrabold shadow-md active:scale-95 transition"
              >
                <UserPlus className="w-4 h-4 shrink-0" />
                <span>ลงทะเบียน</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  stopAudio();
                  navigate("/register-village");
                }}
                className="flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/30 text-white text-xs font-extrabold shadow-md active:scale-95 transition"
              >
                <Building2 className="w-4 h-4 shrink-0 text-emerald-300" />
                <span>เปิดหมู่บ้าน</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ==================== Popup ข่าวสารอัปเดตเด้งทับหน้าแรก ==================== */}
      {showPopup && popup && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="relative w-full max-w-md rounded-3xl bg-slate-900 border border-white/25 shadow-[0_24px_70px_rgba(0,0,0,0.8)] overflow-hidden text-white">
            {/* ปุ่มกากบาทปิด */}
            <button
              type="button"
              onClick={() => {
                stopAudio();
                setShowPopup(false);
              }}
              aria-label="ปิดหน้าต่าง"
              className="absolute right-3 top-3 z-10 w-8 h-8 rounded-full bg-slate-950/65 hover:bg-slate-950 text-white flex items-center justify-center border border-white/25"
            >
              <X className="w-4 h-4" />
            </button>

            {popup.image_url && (
              <img
                src={popup.image_url}
                alt={popup.title}
                className="w-full max-h-56 object-cover border-b border-white/15"
              />
            )}

            <div className="p-5">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[11px] font-bold mb-3">
                <Bell className="w-3.5 h-3.5" /> ข่าวสารอัปเดตใหม่
              </div>

              <h2 className="text-lg font-extrabold text-white leading-snug mb-2">
                {popup.title}
              </h2>

              {popup.content && (
                <p className="text-sm text-slate-300 leading-relaxed mb-4">
                  {popup.content}
                </p>
              )}

              <div className="grid grid-cols-2 gap-2.5 mt-2">
                <button
                  type="button"
                  onClick={() => {
                    stopAudio();
                    setShowPopup(false);
                  }}
                  className="py-2.5 px-3 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/25 text-slate-100 text-sm font-bold transition active:scale-95"
                >
                  ข้าม (ดูแนะนำระบบ)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopAudio();
                    setShowPopup(false);
                    navigate(popup.action_url || "/shop");
                  }}
                  className="py-2.5 px-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 hover:brightness-110 text-white text-sm font-extrabold shadow-lg transition active:scale-95"
                >
                  {popup.action_label || "ไปหน้าร้านค้า"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}