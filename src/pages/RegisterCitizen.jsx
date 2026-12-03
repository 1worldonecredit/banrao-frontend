import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  MapPin, UserCheck, Search, Phone, Lock, Gift,
  CheckCircle2, ShieldCheck, ArrowLeft, Eye, EyeOff, AlertCircle, Home
} from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || 'https://api.banrao.life';

// ✏️ เปลี่ยนนามสกุลไฟล์พื้นหลังตรงนี้หากไฟล์ใน public/bg/ เป็น .png หรือ .jpeg
const BG_IMAGE = '/bg/bg-register.jpg';

const RegisterCitizen = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // พื้นที่: จังหวัด -> อำเภอ -> ตำบล -> หมู่บ้าน
  const [provinces, setProvinces] = useState([]);
  const [amphures, setAmphures] = useState([]);
  const [tambons, setTambons] = useState([]);
  const [villages, setVillages] = useState([]);

  const [selectedProvince, setSelectedProvince] = useState('');
  const [selectedAmphure, setSelectedAmphure] = useState('');
  const [selectedTambon, setSelectedTambon] = useState('');
  const [selectedVillage, setSelectedVillage] = useState('');

  // ข้อมูลผู้ใหญ่บ้าน & Checkbox ยืนยันหมู่บ้าน
  const [villageInfo, setVillageInfo] = useState(null);
  const [confirmMyVillage, setConfirmMyVillage] = useState(false);

  // ค้นหาลูกบ้านด้วยบ้านเลขที่ (ไม่แสดงเลขบัตร ปชช.)
  const [houseNo, setHouseNo] = useState('');
  const [searching, setSearching] = useState(false);
  const [citizenResults, setCitizenResults] = useState([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [selectedCitizen, setSelectedCitizen] = useState(null);

  // ข้อมูลบัญชีสำหรับ Login
  const [phone, setPhone] = useState('');
  const [referralCode, setReferralCode] = useState(searchParams.get('ref') || '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // สถานะตรวจสอบรหัสผ่าน 6 หลัก
  const isPinValid = password.length === 6;
  const isPinMatch = isPinValid && password === confirmPassword;
  const showMismatch = confirmPassword.length > 0 && password !== confirmPassword;

  // 1. โหลดจังหวัด
  useEffect(() => {
    fetch(`${API_URL}/api/sys-provinces`)
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setProvinces(data);
      })
      .catch((err) => console.error(err));
  }, []);

  // 2. โหลดอำเภอ
  useEffect(() => {
    setSelectedAmphure('');
    setSelectedTambon('');
    setSelectedVillage('');
    setVillageInfo(null);
    setConfirmMyVillage(false);
    setCitizenResults([]);
    setSelectedCitizen(null);
    if (!selectedProvince) return setAmphures([]);

    fetch(`${API_URL}/api/sys-amphures/${selectedProvince}`)
      .then((res) => res.json())
      .then((data) => { if (Array.isArray(data)) setAmphures(data); })
      .catch((err) => console.error(err));
  }, [selectedProvince]);

  // 3. โหลดตำบล
  useEffect(() => {
    setSelectedTambon('');
    setSelectedVillage('');
    setVillageInfo(null);
    setConfirmMyVillage(false);
    setCitizenResults([]);
    setSelectedCitizen(null);
    if (!selectedAmphure) return setTambons([]);

    fetch(`${API_URL}/api/sys-tambons-with-count/${selectedAmphure}`)
      .then((res) => res.json())
      .then((data) => { if (Array.isArray(data)) setTambons(data); })
      .catch((err) => console.error(err));
  }, [selectedAmphure]);

  // 4. โหลดหมู่บ้าน
  useEffect(() => {
    setSelectedVillage('');
    setVillageInfo(null);
    setConfirmMyVillage(false);
    setCitizenResults([]);
    setSelectedCitizen(null);
    if (!selectedTambon) return setVillages([]);

    fetch(`${API_URL}/api/villages/by-tambon-id/${selectedTambon}`)
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          const sorted = data.sort((a, b) =>
            String(a.village_no).localeCompare(String(b.village_no), undefined, { numeric: true })
          );
          setVillages(sorted);
        }
      })
      .catch((err) => console.error(err));
  }, [selectedTambon]);

  // 5. โหลดข้อมูลผู้ใหญ่บ้านเมื่อเลือกหมู่บ้าน
  useEffect(() => {
    setVillageInfo(null);
    setConfirmMyVillage(false);
    setCitizenResults([]);
    setSelectedCitizen(null);
    setHasSearched(false);
    if (!selectedVillage) return;

    fetch(`${API_URL}/api/public/village-headman/${selectedVillage}`)
      .then((res) => res.json())
      .then((res) => { if (res.success) setVillageInfo(res.data); })
      .catch((err) => console.error(err));
  }, [selectedVillage]);

  // ค้นหาสมาชิกจากบ้านเลขที่
  const handleSearchHouse = async () => {
    if (!houseNo.trim()) return alert('กรุณากรอกบ้านเลขที่');
    setSearching(true);
    setHasSearched(true);
    setSelectedCitizen(null);
    try {
      const res = await fetch(`${API_URL}/api/public/search-citizens-by-house?village_id=${selectedVillage}&house_no=${encodeURIComponent(houseNo.trim())}`);
      const data = await res.json();
      if (data.success) setCitizenResults(data.data || []);
      else setCitizenResults([]);
    } catch (err) {
      alert('ค้นหาข้อมูลไม่สำเร็จ: ' + err.message);
    } finally {
      setSearching(false);
    }
  };

  // ส่งข้อมูลลงทะเบียน
  const handleRegister = async (e) => {
    e.preventDefault();
    if (!selectedCitizen) return alert('กรุณาเลือกรายชื่อของคุณก่อน');
    if (password.length !== 6) return alert('กรุณากรอกรหัสผ่านเป็นตัวเลข 6 หลักเท่านั้น');
    if (password !== confirmPassword) return alert('รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน');

    setSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/api/register-citizen`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          member_id: selectedCitizen.member_id,
          village_id: selectedVillage,
          username_phone: phone,
          password,
          referred_by: referralCode || null
        })
      });
      const data = await res.json();
      if (data.success) {
        alert('✅ ' + data.message);
        navigate('/login');
      } else {
        alert('❌ ' + data.message);
      }
    } catch (err) {
      alert('❌ เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // สไตล์ Input ธีมกระจกใส
  const inputStyle = {
    width: '100%',
    padding: '11px 12px',
    borderRadius: '12px',
    border: '1.5px solid rgba(16, 185, 129, 0.3)',
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    fontSize: '14px',
    color: '#0f172a',
    boxSizing: 'border-box',
    outline: 'none',
    transition: 'all 0.2s ease'
  };

  const sectionCardStyle = {
    backgroundColor: 'rgba(255, 255, 255, 0.58)',
    backdropFilter: 'blur(12px)',
    WebkitBackdropFilter: 'blur(12px)',
    padding: '16px',
    borderRadius: '18px',
    border: '1.5px solid rgba(255, 255, 255, 0.8)',
    boxShadow: '0 8px 24px rgba(6, 78, 59, 0.08)',
    marginBottom: '16px'
  };

  return (
    <div style={{
      minHeight: '100vh',
      backgroundImage: `url('${BG_IMAGE}')`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      backgroundAttachment: 'fixed',
      padding: '24px 14px 48px 14px',
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'flex-start',
      fontFamily: "'Prompt', sans-serif",
      position: 'relative'
    }}>
      {/* ฟิล์มบางๆ ช่วยให้พื้นหลังละมุนและตัวหนังสือเด่นขึ้น */}
      <div style={{
        position: 'fixed',
        inset: 0,
        background: 'linear-gradient(180deg, rgba(6, 78, 59, 0.12) 0%, rgba(15, 23, 42, 0.22) 100%)',
        pointerEvents: 'none'
      }} />

      {/* การ์ดหลักธีมกระจก (Glassmorphism) */}
      <div style={{
        position: 'relative',
        zIndex: 1,
        width: '100%',
        maxWidth: '580px',
        backgroundColor: 'rgba(255, 255, 255, 0.72)',
        backdropFilter: 'blur(18px)',
        WebkitBackdropFilter: 'blur(18px)',
        borderRadius: '28px',
        padding: '24px',
        border: '1.5px solid rgba(255, 255, 255, 0.85)',
        boxShadow: '0 24px 60px rgba(6, 78, 59, 0.22)',
        color: '#0f172a'
      }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              onClick={() => navigate('/')}
              style={{
                background: 'rgba(255, 255, 255, 0.75)',
                border: '1px solid rgba(255, 255, 255, 0.9)',
                borderRadius: '12px',
                padding: '7px 10px',
                color: '#065f46',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                fontWeight: 700,
                fontSize: '12px',
                boxShadow: '0 4px 12px rgba(0,0,0,0.06)'
              }}
            >
              <Home size={14} /> หน้าแรก
            </button>
            <button
              type="button"
              onClick={() => navigate('/login')}
              style={{
                background: 'rgba(255, 255, 255, 0.75)',
                border: '1px solid rgba(255, 255, 255, 0.9)',
                borderRadius: '12px',
                padding: '7px 10px',
                color: '#334155',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                fontWeight: 700,
                fontSize: '12px',
                boxShadow: '0 4px 12px rgba(0,0,0,0.06)'
              }}
            >
              <ArrowLeft size={14} /> เข้าสู่ระบบ
            </button>
          </div>

          <span style={{
            fontSize: '11px',
            fontWeight: 800,
            color: '#065f46',
            backgroundColor: 'rgba(16, 185, 129, 0.16)',
            border: '1px solid rgba(16, 185, 129, 0.35)',
            padding: '5px 10px',
            borderRadius: '999px'
          }}>
            BANRAO CITIZEN
          </span>
        </div>

        <div style={{ textAlign: 'center', marginBottom: '22px' }}>
          <h1 style={{ margin: 0, fontSize: '23px', fontWeight: 800, color: '#064e3b' }}>
            ลงทะเบียนผู้ใช้งาน (ประชาชน)
          </h1>
          <p style={{ margin: '6px 0 0 0', fontSize: '13px', color: '#334155', fontWeight: 500 }}>
            ยืนยันหมู่บ้านและตัวตนจากฐานข้อมูลหมู่บ้าน เพื่อความปลอดภัยและไม่ซ้ำซ้อน
          </p>
        </div>

        {/* ขั้นตอนที่ 1: เลือกพื้นที่ */}
        <div style={sectionCardStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px', fontWeight: 800, color: '#065f46', marginBottom: '12px' }}>
            <MapPin size={17} color="#059669" /> 1. เลือกพื้นที่หมู่บ้านของคุณ
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <select value={selectedProvince} onChange={(e) => setSelectedProvince(e.target.value)} style={inputStyle}>
              <option value="">-- เลือกจังหวัด --</option>
              {provinces.map((p) => <option key={p.province_code} value={p.province_code}>{p.province_name_th}</option>)}
            </select>

            <select value={selectedAmphure} onChange={(e) => setSelectedAmphure(e.target.value)} disabled={!selectedProvince} style={{ ...inputStyle, opacity: !selectedProvince ? 0.55 : 1 }}>
              <option value="">-- เลือกอำเภอ --</option>
              {amphures.map((a) => <option key={a.amphure_code} value={a.amphure_code}>{a.amphure_name_th}</option>)}
            </select>

            <select value={selectedTambon} onChange={(e) => setSelectedTambon(e.target.value)} disabled={!selectedAmphure} style={{ ...inputStyle, opacity: !selectedAmphure ? 0.55 : 1 }}>
              <option value="">-- เลือกตำบล --</option>
              {tambons.map((t) => <option key={t.tambon_id} value={t.tambon_id}>{t.tambon_name_th}</option>)}
            </select>

            <select value={selectedVillage} onChange={(e) => setSelectedVillage(e.target.value)} disabled={!selectedTambon} style={{ ...inputStyle, opacity: !selectedTambon ? 0.55 : 1 }}>
              <option value="">-- เลือกหมู่บ้าน --</option>
              {villages.map((v) => <option key={v.village_id} value={v.village_id}>หมู่ {v.village_no} {v.village_name}</option>)}
            </select>
          </div>
        </div>

        {/* ขั้นตอนที่ 2: การ์ดข้อมูลผู้ใหญ่บ้าน + Checkbox ยืนยันหมู่บ้าน */}
        {villageInfo && (
          <div style={{
            ...sectionCardStyle,
            backgroundColor: 'rgba(236, 253, 245, 0.72)',
            border: '1.5px solid rgba(16, 185, 129, 0.45)'
          }}>
            <div style={{ fontSize: '12px', fontWeight: 800, color: '#047857', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <ShieldCheck size={16} /> ข้อมูลจากระบบบริหารจัดการหมู่บ้านเพื่อการพัฒนา
            </div>

            <div style={{
              display: 'flex', alignItems: 'center', gap: '14px',
              backgroundColor: 'rgba(255, 255, 255, 0.85)',
              padding: '12px', borderRadius: '14px',
              border: '1px solid rgba(16, 185, 129, 0.25)'
            }}>
              <img
                src={villageInfo.headman_image || '/profile-img.jpg'}
                alt="ผู้ใหญ่บ้าน"
                style={{ width: '64px', height: '64px', borderRadius: '50%', objectFit: 'cover', border: '2.5px solid #10b981', flexShrink: 0 }}
              />
              <div>
                <div style={{ fontSize: '12px', fontWeight: 700, color: '#475569' }}>
                  หมู่ {villageInfo.village_no} {villageInfo.village_name} ต.{villageInfo.tambon_name_th} อ.{villageInfo.amphure_name_th} จ.{villageInfo.province_name_th}
                </div>
                <div style={{ fontSize: '15px', fontWeight: 800, color: '#064e3b', marginTop: '4px' }}>
                  ผู้ใหญ่บ้าน: {villageInfo.headman_first_name ? `${villageInfo.headman_first_name} ${villageInfo.headman_last_name || ''}` : 'ยังไม่ระบุในระบบ'}
                  {villageInfo.headman_nickname ? ` (${villageInfo.headman_nickname})` : ''}
                </div>
              </div>
            </div>

            <label style={{
              display: 'flex', alignItems: 'center', gap: '10px', marginTop: '12px',
              padding: '11px 14px', borderRadius: '12px', cursor: 'pointer',
              backgroundColor: confirmMyVillage ? 'rgba(16, 185, 129, 0.2)' : 'rgba(255, 255, 255, 0.85)',
              border: confirmMyVillage ? '1.5px solid #059669' : '1px solid #cbd5e1',
              fontWeight: 800, fontSize: '14px', color: confirmMyVillage ? '#065f46' : '#1e293b',
              transition: 'all 0.2s ease'
            }}>
              <input
                type="checkbox"
                checked={confirmMyVillage}
                onChange={(e) => setConfirmMyVillage(e.target.checked)}
                style={{ width: '18px', height: '18px', margin: 0, accentColor: '#059669', cursor: 'pointer' }}
              />
              <span>ยืนยัน นี่คือหมู่บ้านของฉัน</span>
            </label>
          </div>
        )}

        {/* ขั้นตอนที่ 3: ค้นหาบ้านเลขที่ (แสดงหลังติ๊กยืนยันหมู่บ้านเท่านั้น) */}
        {confirmMyVillage && (
          <div style={sectionCardStyle}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px', fontWeight: 800, color: '#065f46', marginBottom: '10px' }}>
              <Search size={17} color="#059669" /> 2. ค้นหาตัวตนด้วยบ้านเลขที่
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                type="text"
                placeholder="กรอกบ้านเลขที่ เช่น 45/6"
                value={houseNo}
                onChange={(e) => setHouseNo(e.target.value)}
                style={inputStyle}
              />
              <button
                type="button"
                onClick={handleSearchHouse}
                disabled={searching}
                style={{
                  padding: '0 20px', borderRadius: '12px', border: 'none',
                  background: 'linear-gradient(135deg, #059669, #0284c7)',
                  color: '#ffffff', fontWeight: 700, cursor: 'pointer', flexShrink: 0,
                  boxShadow: '0 6px 16px rgba(5, 150, 105, 0.3)'
                }}
              >
                {searching ? 'ค้นหา...' : 'ค้นหา'}
              </button>
            </div>

            {hasSearched && (
              <div style={{ marginTop: '12px' }}>
                {citizenResults.length === 0 ? (
                  <div style={{ padding: '12px', textAlign: 'center', fontSize: '13px', color: '#b45309', backgroundColor: 'rgba(255, 251, 235, 0.9)', borderRadius: '12px', border: '1px solid #fde68a' }}>
                    ไม่พบรายชื่อในบ้านเลขที่นี้ กรุณาติดต่อผู้ใหญ่บ้านเพื่อเพิ่มข้อมูลเข้าสู่ระบบ
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>เลือกรายชื่อของคุณ (ระบบสงวนเลขบัตรประชาชนเพื่อความปลอดภัย):</div>
                    {citizenResults.map((c) => {
                      const isSelected = selectedCitizen?.member_id === c.member_id;
                      return (
                        <button
                          key={c.member_id}
                          type="button"
                          disabled={c.already_registered}
                          onClick={() => setSelectedCitizen(c)}
                          style={{
                            width: '100%', textAlign: 'left', padding: '12px 14px', borderRadius: '14px',
                            border: isSelected ? '2px solid #059669' : '1px solid rgba(203, 213, 225, 0.9)',
                            backgroundColor: c.already_registered
                              ? 'rgba(241, 245, 249, 0.75)'
                              : isSelected
                                ? 'rgba(209, 250, 229, 0.85)'
                                : 'rgba(255, 255, 255, 0.85)',
                            opacity: c.already_registered ? 0.65 : 1,
                            cursor: c.already_registered ? 'not-allowed' : 'pointer',
                            display: 'flex', justifyContent: 'space-between', alignItems: 'center'
                          }}
                        >
                          <div>
                            <div style={{ fontWeight: 800, fontSize: '14px', color: '#0f172a' }}>
                              {c.first_name} {c.last_name} {c.nickname ? `(${c.nickname})` : ''}
                            </div>
                            <div style={{ fontSize: '12px', color: '#475569' }}>บ้านเลขที่ {c.house_no}</div>
                          </div>
                          {c.already_registered ? (
                            <span style={{ fontSize: '11px', fontWeight: 700, color: '#dc2626' }}>ลงทะเบียนแล้ว</span>
                          ) : isSelected ? (
                            <CheckCircle2 size={20} color="#059669" />
                          ) : (
                            <span style={{ fontSize: '12px', fontWeight: 700, color: '#059669' }}>เลือก</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ขั้นตอนที่ 4: กรอกเบอร์โทร + รหัสผู้แนะนำ + รหัสผ่าน 6 หลัก */}
        {selectedCitizen && (
          <form onSubmit={handleRegister} style={{ ...sectionCardStyle, marginBottom: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px', fontWeight: 800, color: '#065f46', marginBottom: '12px' }}>
              <UserCheck size={17} color="#059669" /> 3. ตั้งค่าบัญชีเข้าสู่ระบบ ({selectedCitizen.first_name} {selectedCitizen.last_name})
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '12px', fontWeight: 700, color: '#1e293b', display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '5px' }}>
                  <Phone size={14} color="#059669" /> เบอร์โทรศัพท์ (ใช้เป็น Username เข้าสู่ระบบ) *
                </label>
                <input
                  required
                  type="tel"
                  inputMode="numeric"
                  placeholder="เช่น 0812345678"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: 700, color: '#1e293b', display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '5px' }}>
                  <Gift size={14} color="#059669" /> รหัสผู้แนะนำ (จากการ Copy แชร์ — ถ้ามี)
                </label>
                <input
                  type="text"
                  placeholder="วางรหัสผู้แนะนำที่นี่ (ไม่บังคับ)"
                  value={referralCode}
                  onChange={(e) => setReferralCode(e.target.value)}
                  style={inputStyle}
                />
              </div>

              {/* ช่องรหัสผ่านตัวเลข 6 หลัก + ปุ่มดูรหัสผ่าน */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#1e293b', display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '5px' }}>
                    <Lock size={14} color="#059669" /> รหัสผ่าน (ตัวเลข 6 หลัก) *
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      required
                      type={showPassword ? 'text' : 'password'}
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={6}
                      placeholder="ตัวเลข 0-9 (6 หลัก)"
                      value={password}
                      onChange={(e) => setPassword(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      style={{
                        ...inputStyle,
                        paddingRight: '38px',
                        letterSpacing: password ? '3px' : 'normal',
                        fontWeight: 700,
                        borderColor: password.length > 0 && !isPinValid ? '#f59e0b' : isPinValid ? '#10b981' : 'rgba(16, 185, 129, 0.3)'
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label="แสดงหรือซ่อนรหัสผ่าน"
                      style={{
                        position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)',
                        background: 'none', border: 'none', color: '#475569', cursor: 'pointer', padding: '4px',
                        display: 'flex', alignItems: 'center'
                      }}
                    >
                      {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#1e293b', display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '5px' }}>
                    <Lock size={14} color="#059669" /> ยืนยันรหัสผ่าน (6 หลัก) *
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      required
                      type={showConfirmPassword ? 'text' : 'password'}
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={6}
                      placeholder="กรอกเลข 6 หลักอีกครั้ง"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      style={{
                        ...inputStyle,
                        paddingRight: '38px',
                        letterSpacing: confirmPassword ? '3px' : 'normal',
                        fontWeight: 700,
                        borderColor: showMismatch ? '#ef4444' : isPinMatch ? '#10b981' : 'rgba(16, 185, 129, 0.3)'
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((v) => !v)}
                      aria-label="แสดงหรือซ่อนยืนยันรหัสผ่าน"
                      style={{
                        position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)',
                        background: 'none', border: 'none', color: '#475569', cursor: 'pointer', padding: '4px',
                        display: 'flex', alignItems: 'center'
                      }}
                    >
                      {showConfirmPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                </div>
              </div>

              {/* แถบแสดงสถานะความครบถ้วนและรหัสผ่านตรงกันแบบเรียลไทม์ */}
              {(password.length > 0 || confirmPassword.length > 0) && (
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '9px 12px',
                  borderRadius: '10px',
                  fontSize: '12px',
                  fontWeight: 700,
                  backgroundColor: showMismatch
                    ? 'rgba(254, 226, 226, 0.9)'
                    : isPinMatch
                      ? 'rgba(209, 250, 229, 0.9)'
                      : 'rgba(254, 243, 199, 0.9)',
                  color: showMismatch ? '#b91c1c' : isPinMatch ? '#047857' : '#b45309',
                  border: `1px solid ${showMismatch ? '#fca5a5' : isPinMatch ? '#6ee7b7' : '#fcd34d'}`
                }}>
                  {showMismatch ? (
                    <>
                      <AlertCircle size={16} />
                      <span>รหัสผ่านไม่ตรงกัน กรุณาตรวจสอบอีกครั้ง</span>
                    </>
                  ) : isPinMatch ? (
                    <>
                      <CheckCircle2 size={16} />
                      <span>รหัสผ่านตัวเลข 6 หลักตรงกัน พร้อมลงทะเบียน</span>
                    </>
                  ) : (
                    <>
                      <AlertCircle size={16} />
                      <span>กรุณากรอกรหัสผ่านตัวเลข 0-9 ให้ครบทั้ง 6 หลักทั้งสองช่อง ({password.length}/6)</span>
                    </>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !isPinMatch}
                style={{
                  marginTop: '6px',
                  width: '100%',
                  padding: '13px',
                  borderRadius: '14px',
                  border: 'none',
                  background: submitting || !isPinMatch
                    ? '#94a3b8'
                    : 'linear-gradient(135deg, #059669 0%, #0d9488 50%, #0284c7 100%)',
                  color: '#ffffff',
                  fontWeight: 800,
                  fontSize: '15px',
                  cursor: submitting || !isPinMatch ? 'not-allowed' : 'pointer',
                  boxShadow: submitting || !isPinMatch ? 'none' : '0 10px 24px rgba(5, 150, 105, 0.35)',
                  transition: 'all 0.2s ease'
                }}
              >
                {submitting ? 'กำลังบันทึกข้อมูล...' : 'ยืนยันการลงทะเบียน'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default RegisterCitizen;