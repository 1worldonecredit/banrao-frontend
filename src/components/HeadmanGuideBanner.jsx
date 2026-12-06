import React from 'react';
import { useNavigate } from 'react-router-dom';
import { UserCircle, Home, Users, ArrowRight, Volume2, VolumeX } from 'lucide-react';
import useCyrusVoice from '../hooks/useCyrusVoice';

export default function HeadmanGuideBanner({ onScrollToLeaders }) {
  const navigate = useNavigate();
  const { voiceEnabled, isSpeaking, speak, toggleVoice } = useCyrusVoice('COMMUNITY_LEADERS');

  const steps = [
    {
      num: 'เมนู 1',
      tasks: 'ทำข้อ 1',
      title: 'ข้อมูลผู้ใช้งาน',
      desc: 'อัปโหลดรูปโปรไฟล์ผู้ใหญ่บ้าน',
      icon: <UserCircle size={18} className="text-sky-600" />,
      bg: 'bg-sky-50 border-sky-200 hover:bg-sky-100',
      action: () => navigate('/profile')
    },
    {
      num: 'เมนู 2',
      tasks: 'ทำข้อ 2, 3, 4',
      title: 'เพิ่มประชาชนในหมู่บ้าน',
      desc: 'กรอกเป้าครัวเรือน, เพิ่มบ้านเลขที่ และลูกบ้าน',
      icon: <Home size={18} className="text-emerald-600" />,
      bg: 'bg-emerald-50 border-emerald-200 hover:bg-emerald-100',
      action: () => navigate('/add-household')
    },
    {
      num: 'เมนู 3',
      tasks: 'ทำข้อ 5',
      title: 'เพิ่มผังผู้นำชุมชน (หน้านี้)',
      desc: 'เลื่อนลงด้านล่างเพื่อเพิ่มผู้ช่วยผู้ใหญ่บ้าน 2 คน',
      icon: <Users size={18} className="text-indigo-600" />,
      bg: 'bg-indigo-50 border-indigo-200 hover:bg-indigo-100',
      action: () => {
        if (onScrollToLeaders) onScrollToLeaders();
        else window.scrollBy({ top: 380, behavior: 'smooth' });
      }
    }
  ];

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 mb-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h3 className="text-sm font-extrabold text-slate-800 m-0">
            📌 คู่มือผู้ใหญ่บ้าน: ใช้แค่ 3 เมนูหลัก เพื่อปลดล็อกครบ 5 ข้อ (100%)
          </h3>
          <p className="text-xs text-slate-500 m-0 mt-0.5">
            กดที่การ์ดด้านล่างเพื่อไปยังเมนูนั้นได้ทันที
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => speak('GUIDE_3_MENUS')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition"
          >
            <Volume2 size={14} /> {isSpeaking ? 'กำลังอธิบาย...' : 'ฟังไซรัสแนะนำ'}
          </button>
          <button
            type="button"
            onClick={toggleVoice}
            className="p-1.5 rounded-full border border-slate-200 text-slate-600 hover:bg-slate-100"
            title={voiceEnabled ? 'ปิดเสียง' : 'เปิดเสียง'}
          >
            {voiceEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        {steps.map((s, i) => (
          <button
            key={i}
            type="button"
            onClick={s.action}
            className={`text-left p-3 rounded-xl border transition flex items-start justify-between gap-2 cursor-pointer ${s.bg}`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 mb-1">
                {s.icon}
                <span className="text-[11px] font-extrabold text-slate-700">{s.num}</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white text-slate-700 border border-slate-200">
                  {s.tasks}
                </span>
              </div>
              <div className="text-xs font-extrabold text-slate-900">{s.title}</div>
              <div className="text-[11px] text-slate-600 mt-0.5 leading-snug">{s.desc}</div>
            </div>
            <ArrowRight size={15} className="text-slate-400 shrink-0 mt-1" />
          </button>
        ))}
      </div>
    </div>
  );
}