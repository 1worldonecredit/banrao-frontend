import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Eye,
  EyeOff,
  AlertCircle,
  Loader2,
  Phone,
  Lock,
  Home,
  ShieldCheck,
  UserPlus,
  Building2,
  Info,
  X,
  ArrowRight
} from 'lucide-react';
import { API_URL } from '../config';
import CompactNumPad from '../components/CompactNumPad';

// ✏️ เปลี่ยนนามสกุลไฟล์พื้นหลังตรงนี้หากไฟล์ใน public/bg/ เป็น .png หรือ .jpeg
const BG_IMAGE = '/bg/bg-login.jpg';

async function handlePostLoginPackageCheck(loggedInUser, navigate) {
  const accountId = loggedInUser?.account_id || loggedInUser?.id;
  const villageId = loggedInUser?.village_id || '';

  // กำหนดหน้าปลายทางปกติตามสิทธิ์เดิมของระบบ
  let targetRoute = '/dashboard';
  if (loggedInUser?.isSuperAdmin) {
    targetRoute = '/menu-management';
  } else if (loggedInUser?.position_name === 'ผู้ใหญ่บ้าน') {
    targetRoute = '/community-leaders';
  } else if (loggedInUser?.position_level === 'AMPHURE') {
    targetRoute = '/district-overview';
  }

  if (!accountId) {
    navigate(targetRoute);
    return;
  }

  try {
    const params = new URLSearchParams({ account_id: String(accountId) });
    if (villageId) params.set('village_id', String(villageId));

    const res = await fetch(`${API_URL}/api/packages/overview?${params.toString()}`);
    const data = await res.json();

    if (data?.success && data?.subscription) {
      const mergedUser = {
        ...loggedInUser,
        package_tier: data.subscription.badge_tier || 'FREE',
        package_name: data.subscription.package_name || 'แพ็กเกจฟรี (Free)'
      };
      localStorage.setItem('userData', JSON.stringify(mergedUser));
      window.dispatchEvent(new Event('userDataUpdated'));

      if (data.subscription.should_prompt_package) {
        if (data.subscription.prompt_reason === 'EXPIRING_SOON') {
          alert(
            `แพ็กเกจ "${data.subscription.package_name}" ของคุณใกล้หมดอายุในอีก ${Math.max(
              0,
              data.subscription.days_remaining ?? 0
            )} วัน (แจ้งเตือนล่วงหน้า ${data.subscription.notify_days_before} วัน)`
          );
        } else if (data.subscription.prompt_reason === 'EXPIRED') {
          alert(
            `แพ็กเกจ "${data.subscription.package_name}" ของคุณหมดอายุแล้ว กรุณาต่ออายุหรือเลือกแพ็กเกจใหม่`
          );
        }
        navigate('/packages');
        return;
      }
    }
  } catch (err) {
    console.error('Post-login package check error:', err);
  }

  navigate(targetRoute);
}

const Login = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({ username: '', password: '' });
  const [showPhonePad, setShowPhonePad] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showCitizenNotice, setShowCitizenNotice] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (formData.username.length !== 10) {
      setLoginError('กรุณากดเบอร์โทรศัพท์ให้ครบ 10 หลัก');
      setShowPhonePad(true);
      return;
    }

    setShowPhonePad(false);
    setIsLoading(true);
    setLoginError('');

    try {
      const response = await fetch(`${API_URL}/api/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });

      const data = await response.json();

      if (response.ok) {
        localStorage.clear();
        localStorage.setItem('userData', JSON.stringify(data.user));
        localStorage.setItem('token', data.token);

        const loggedInUser = data.user;
        await handlePostLoginPackageCheck(loggedInUser, navigate);
      } else {
        setLoginError(data.message || 'เบอร์โทรศัพท์หรือรหัสผ่านไม่ถูกต้อง');
      }
    } catch (error) {
      setLoginError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ในขณะนี้');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="relative min-h-screen w-full bg-cover bg-center bg-fixed flex items-center justify-center p-3.5 pb-28 font-['Prompt',sans-serif]"
      style={{ backgroundImage: `url('${BG_IMAGE}')` }}
    >
      {/* ชั้นฟิล์มบางๆ ช่วยให้ตัวอักษรและกล่องฟอร์มเด่นชัด */}
      <div className="fixed inset-0 bg-slate-950/35 backdrop-blur-[2px] pointer-events-none" />

      {/* ปุ่มกลับหน้าแรก (LandingPage) มุมซ้ายบน */}
      <button
        type="button"
        onClick={() => navigate('/')}
        className="fixed top-3.5 left-3.5 z-20 flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-white/20 hover:bg-white/30 backdrop-blur-xl border border-white/40 text-white text-xs font-bold shadow-lg active:scale-95 transition"
      >
        <Home className="w-3.5 h-3.5" />
        <span>หน้าแรก</span>
      </button>

      {/* ==================== กล่องฟอร์ม Login ธีมกระจก (กะทัดรัดพอดีมือถือ) ==================== */}
      <div className="relative z-10 w-full max-w-sm rounded-3xl bg-white/15 backdrop-blur-2xl border border-white/35 shadow-[0_24px_60px_rgba(0,0,0,0.45)] p-5 sm:p-6 text-white">
        {/* โลโก้และหัวข้อ */}
        <div className="text-center mb-5">
          <div className="w-12 h-12 mx-auto mb-2.5 rounded-2xl bg-gradient-to-br from-emerald-400 via-teal-500 to-sky-500 flex items-center justify-center shadow-lg shadow-emerald-500/30 border border-white/40">
            <ShieldCheck className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-xl font-extrabold tracking-wide text-white drop-shadow">
            บ้านเรา <span className="text-emerald-300">Banrao.life</span>
          </h1>
          <p className="text-[11px] text-sky-100/90 mt-0.5">
            เข้าสู่ระบบบริหารจัดการชุมชนและบริการออนไลน์
          </p>
        </div>

        <form onSubmit={handleLogin} className="flex flex-col gap-3">
          {/* ช่องเบอร์โทรศัพท์ (ใช้ CompactNumPad ไม่เด้งคีย์บอร์ดมือถือ) */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="flex items-center gap-1.5 text-xs font-bold text-emerald-100">
                <Phone className="w-3.5 h-3.5 text-emerald-300" />
                เบอร์โทรศัพท์ (10 หลัก)
              </label>
              <button
                type="button"
                disabled={isLoading}
                onClick={() => setShowPhonePad((v) => !v)}
                className="text-[11px] font-extrabold text-emerald-200 underline"
              >
                {showPhonePad ? 'ซ่อนแป้นตัวเลข' : 'กดแป้นตัวเลข'}
              </button>
            </div>

            <button
              type="button"
              disabled={isLoading}
              onClick={() => setShowPhonePad((v) => !v)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/95 text-slate-900 text-sm font-bold border border-white/80 focus:outline-none focus:ring-2 focus:ring-emerald-400 shadow-inner flex items-center justify-between transition"
            >
              <span className={formData.username ? 'font-mono tracking-wider text-slate-900' : 'text-slate-400 font-normal'}>
                {formData.username || 'แตะเพื่อกดเบอร์โทร 10 หลัก'}
              </span>
              <span className="text-[11px] font-bold text-slate-400">
                {formData.username.length}/10
              </span>
            </button>

            {showPhonePad && (
              <div className="mt-2 p-2.5 rounded-2xl bg-white/95 shadow-xl border border-emerald-200 max-w-[255px] mx-auto">
                <CompactNumPad
                  value={formData.username}
                  onChange={(val) => {
                    setFormData((prev) => ({ ...prev, username: val }));
                    setLoginError('');
                    if (val.length === 10) setShowPhonePad(false);
                  }}
                  maxLength={10}
                  mask={false}
                  disabled={isLoading}
                />
              </div>
            )}
          </div>

          {/* ช่องรหัสผ่าน */}
          <div>
            <label className="flex items-center gap-1.5 text-xs font-bold text-emerald-100 mb-1">
              <Lock className="w-3.5 h-3.5 text-emerald-300" />
              รหัสผ่าน
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="กรอกรหัสผ่านของคุณ"
                value={formData.password}
                onFocus={() => setShowPhonePad(false)}
                onChange={(e) => {
                  setFormData({ ...formData, password: e.target.value });
                  setLoginError('');
                }}
                required
                disabled={isLoading}
                className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-white/95 text-slate-900 placeholder-slate-400 text-sm font-semibold border border-white/80 focus:outline-none focus:ring-2 focus:ring-emerald-400 shadow-inner transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label="แสดงหรือซ่อนรหัสผ่าน"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 p-1"
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>

          {/* แจ้งเตือน Error */}
          {loginError && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-red-500/25 border border-red-300/60 text-red-100 text-xs font-bold">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-200" />
              <span>{loginError}</span>
            </div>
          )}

          {/* ปุ่มเข้าสู่ระบบ */}
          <button
            type="submit"
            disabled={!formData.username || !formData.password || isLoading}
            className="mt-1 w-full py-3 rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-500 to-sky-500 hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed text-white font-extrabold text-sm shadow-lg shadow-emerald-500/35 flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
          >
            {isLoading ? (
              <>
                <Loader2 size={17} className="animate-spin" />
                <span>กำลังเข้าสู่ระบบ...</span>
              </>
            ) : (
              <span>เข้าสู่ระบบ</span>
            )}
          </button>
        </form>
      </div>

      {/* ==================== ปุ่มลอยมุมขวาล่าง (ลงทะเบียนผู้ใหญ่บ้าน & ประชาชน) ==================== */}
      <div className="fixed bottom-4 right-3.5 z-30 flex flex-col items-end gap-2">
        {/* ปุ่มผู้ใหญ่บ้านลงทะเบียน */}
        <button
          type="button"
          onClick={() => navigate('/register-village')}
          className="group flex items-center gap-2 pl-2.5 pr-3.5 py-2 rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-amber-500 hover:brightness-110 text-white border border-white/60 shadow-[0_10px_28px_rgba(16,185,129,0.45)] active:scale-95 transition-all"
        >
          <div className="w-7 h-7 rounded-full bg-white/25 backdrop-blur-md flex items-center justify-center shadow-inner group-hover:scale-105 transition">
            <Building2 className="w-3.5 h-3.5 text-white" />
          </div>
          <div className="text-left leading-tight">
            <div className="text-[11px] font-extrabold tracking-wide">ผู้ใหญ่บ้านลงทะเบียน</div>
            <div className="text-[9px] text-emerald-50">สร้างข้อมูลหมู่บ้านใหม่</div>
          </div>
        </button>

        {/* ปุ่มประชาชนลงทะเบียน (กดแล้วขึ้นแจ้งเตือนก่อน) */}
        <button
          type="button"
          onClick={() => setShowCitizenNotice(true)}
          className="group flex items-center gap-2 pl-2.5 pr-3.5 py-2 rounded-full bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 hover:brightness-110 text-white border border-white/60 shadow-[0_10px_28px_rgba(37,99,235,0.45)] active:scale-95 transition-all"
        >
          <div className="w-7 h-7 rounded-full bg-white/25 backdrop-blur-md flex items-center justify-center shadow-inner group-hover:scale-105 transition">
            <UserPlus className="w-3.5 h-3.5 text-white" />
          </div>
          <div className="text-left leading-tight">
            <div className="text-[11px] font-extrabold tracking-wide">ประชาชนลงทะเบียน</div>
            <div className="text-[9px] text-sky-100">สำหรับลูกบ้านในระบบ</div>
          </div>
        </button>
      </div>

      {/* ==================== Popup แจ้งเตือนก่อนไปหน้าประชาชนลงทะเบียน (กะทัดรัดพอดีมือถือ) ==================== */}
      {showCitizenNotice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-950/65 backdrop-blur-md">
          <div className="w-full max-w-[305px] rounded-2xl bg-white/95 backdrop-blur-2xl border border-white/80 shadow-[0_24px_60px_rgba(0,0,0,0.4)] p-4 text-center relative overflow-hidden">
            <button
              type="button"
              onClick={() => setShowCitizenNotice(false)}
              className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-slate-200/70 hover:bg-slate-300/80 text-slate-600 flex items-center justify-center transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>

            <div className="w-11 h-11 mx-auto mb-2.5 rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center text-white shadow-md shadow-blue-500/30">
              <Info className="w-5 h-5" />
            </div>

            <h3 className="text-sm font-extrabold text-slate-800 mb-2">
              แจ้งเตือนก่อนลงทะเบียนประชาชน
            </h3>

            <div className="bg-sky-50 border border-sky-200 rounded-xl p-3 mb-3.5">
              <p className="text-xs font-bold text-sky-900 leading-relaxed">
                สำหรับประชาชนที่ผู้นำชุมชนท่านลงทะเบียนแล้วเท่านั้น
              </p>
              <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                หากยังไม่มีรายชื่อหมู่บ้านหรือบ้านเลขที่ของท่านในระบบ กรุณาติดต่อผู้ใหญ่บ้านเพื่อลงทะเบียนหมู่บ้านก่อนครับ
              </p>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowCitizenNotice(false)}
                className="flex-1 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs transition"
              >
                ปิดหน้าต่าง
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowCitizenNotice(false);
                  navigate('/register-citizen');
                }}
                className="flex-[1.5] py-2 px-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:brightness-110 text-white font-extrabold text-xs shadow-md shadow-blue-500/30 flex items-center justify-center gap-1 transition"
              >
                <span>รับทราบ และลงทะเบียน</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Login;