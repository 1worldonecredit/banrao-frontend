import React, { useState, useEffect, useRef } from "react";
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
} from "lucide-react";

// =========================================================================
// ✏️ เปลี่ยนนามสกุลไฟล์ภาพตรงนี้ได้ (.jpg / .png / .jpeg)
// =========================================================================
const IMG_EXT = ".jpg";

const SLIDES = [
  { id: 0, title: "แนะนำระบบ", file: `/slides/00-intro${IMG_EXT}` },
  { id: 1, title: "1. ประปาหมู่บ้าน", file: `/slides/01-water${IMG_EXT}` },
  { id: 2, title: "2. กองทุนหมู่บ้าน", file: `/slides/02-fund${IMG_EXT}` },
  { id: 3, title: "3. ร้านค้าชุมชน", file: `/slides/03-shop${IMG_EXT}` },
  { id: 4, title: "4. เรียกรถชุมชน", file: `/slides/04-ride${IMG_EXT}` },
  { id: 5, title: "5. จองห้องพัก", file: `/slides/05-booking${IMG_EXT}` },
  { id: 6, title: "6. ฌาปนกิจชุมชน", file: `/slides/06-welfare${IMG_EXT}` },
  { id: 7, title: "7. แชทชุมชน", file: `/slides/07-chat${IMG_EXT}` },
  { id: 8, title: "8. แผนที่ข้อมูล", file: `/slides/08-map${IMG_EXT}` },
  { id: 9, title: "สรุปเครือข่าย", file: `/slides/09-summary${IMG_EXT}` },
];

export default function LandingPage() {
  const navigate = useNavigate();
  const [current, setCurrent] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const touchStartX = useRef(null);

  const prevSlide = () =>
    setCurrent((prev) => (prev === 0 ? SLIDES.length - 1 : prev - 1));
  const nextSlide = () =>
    setCurrent((prev) => (prev === SLIDES.length - 1 ? 0 : prev + 1));

  // เล่นสไลด์อัตโนมัติทุก 6 วินาที
  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => {
      setCurrent((prev) => (prev === SLIDES.length - 1 ? 0 : prev + 1));
    }, 6000);
    return () => clearInterval(timer);
  }, [isPlaying]);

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

  const activeSlide = SLIDES[current];

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-slate-950 flex flex-col items-center justify-between select-none font-['Prompt',sans-serif]">
      {/* พื้นหลังเบลอเปลี่ยนสีอัตโนมัติตามสไลด์ปัจจุบัน (สวยมากบนจอคอม) */}
      <div
        className="fixed inset-0 bg-cover bg-center scale-110 blur-3xl opacity-45 transition-all duration-700 pointer-events-none"
        style={{ backgroundImage: `url(${activeSlide.file})` }}
      />
      <div className="fixed inset-0 bg-gradient-to-b from-slate-950/60 via-slate-950/20 to-slate-950/85 pointer-events-none" />

      {/* ==================== แถบกระจกด้านบน ==================== */}
      <header className="relative z-20 w-full max-w-md px-3 pt-3">
        <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-2xl bg-white/15 backdrop-blur-xl border border-white/30 shadow-lg">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center text-white shadow-md shrink-0">
              <Home className="w-4 h-4" />
            </div>
            <div className="truncate">
              <div className="text-sm font-extrabold text-white tracking-wide leading-tight">
                Banrao.life
              </div>
              <div className="text-[10px] text-emerald-200 truncate">
                {activeSlide.title} ({current + 1}/{SLIDES.length})
              </div>
            </div>
          </div>

          {/* ปุ่มเล่น/หยุดสไลด์ */}
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-[11px] font-semibold transition active:scale-95"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? "หยุด" : "เล่น"}</span>
          </button>
        </div>

        {/* แถบ Progress ด้านบนสไตล์สตอรี่ */}
        <div className="flex gap-1 mt-2 px-1">
          {SLIDES.map((s, idx) => (
            <button
              key={s.id}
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
      </header>

      {/* ==================== ส่วนแสดงภาพสไลด์ 9:16 ==================== */}
      <main
        className="relative z-10 flex-1 w-full max-w-md flex items-center justify-center px-3 py-2"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div className="relative w-full aspect-[9/16] max-h-[72vh] rounded-3xl overflow-hidden bg-white/10 backdrop-blur-md border border-white/35 shadow-[0_20px_60px_rgba(0,0,0,0.6)]">
          <img
            key={activeSlide.file}
            src={activeSlide.file}
            alt={activeSlide.title}
            className="w-full h-full object-contain bg-slate-900/40 transition-opacity duration-500"
          />

          {/* ปุ่มลูกศรซ้าย */}
          <button
            type="button"
            onClick={prevSlide}
            aria-label="สไลด์ก่อนหน้า"
            className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-slate-900/45 hover:bg-slate-900/70 backdrop-blur-md border border-white/35 text-white flex items-center justify-center shadow-lg active:scale-90 transition"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          {/* ปุ่มลูกศรขวา */}
          <button
            type="button"
            onClick={nextSlide}
            aria-label="สไลด์ถัดไป"
            className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-slate-900/45 hover:bg-slate-900/70 backdrop-blur-md border border-white/35 text-white flex items-center justify-center shadow-lg active:scale-90 transition"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </main>

      {/* ==================== แถบปุ่มไอคอนกระจกด้านล่าง (Login & Register) ==================== */}
      <footer className="relative z-20 w-full max-w-md px-3 pb-4 pt-1">
        <div className="p-2.5 rounded-3xl bg-white/15 backdrop-blur-2xl border border-white/35 shadow-[0_12px_40px_rgba(0,0,0,0.45)]">
          <div className="grid grid-cols-2 gap-2.5">
            {/* ปุ่มเข้าสู่ระบบ */}
            <button
              type="button"
              onClick={() => navigate("/login")}
              className="group relative overflow-hidden flex items-center justify-center gap-2.5 py-3 px-3 rounded-2xl bg-white/20 hover:bg-white/30 border border-white/45 text-white shadow-lg active:scale-[0.97] transition-all"
            >
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 flex items-center justify-center shadow-md shadow-sky-500/40 group-hover:scale-105 transition">
                <LogIn className="w-5 h-5 text-white" />
              </div>
              <div className="text-left leading-tight">
                <div className="text-sm font-extrabold tracking-wide">เข้าสู่ระบบ</div>
                <div className="text-[10px] text-sky-100">สมาชิก / ผู้นำชุมชน</div>
              </div>
            </button>

            {/* ปุ่มลงทะเบียนประชาชน */}
            <button
              type="button"
              onClick={() => navigate("/register-citizen")}
              className="group relative overflow-hidden flex items-center justify-center gap-2.5 py-3 px-3 rounded-2xl bg-gradient-to-r from-emerald-500/90 via-teal-500/90 to-cyan-500/90 hover:brightness-110 border border-emerald-200/60 text-white shadow-lg shadow-emerald-500/35 active:scale-[0.97] transition-all"
            >
              <div className="w-9 h-9 rounded-xl bg-white/25 backdrop-blur-md border border-white/40 flex items-center justify-center shadow-inner group-hover:scale-105 transition">
                <UserPlus className="w-5 h-5 text-white" />
              </div>
              <div className="text-left leading-tight">
                <div className="text-sm font-extrabold tracking-wide flex items-center gap-1">
                  ลงทะเบียน <Sparkles className="w-3 h-3 text-yellow-200" />
                </div>
                <div className="text-[10px] text-emerald-50">สำหรับประชาชน</div>
              </div>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}