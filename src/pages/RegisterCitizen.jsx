import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  MapPin, UserCheck, Search, Phone, Lock, Gift,
  CheckCircle2, ShieldCheck, ArrowLeft, Eye, EyeOff, AlertCircle, Home,
  Volume2, VolumeX, Globe, Sparkles, ShieldAlert, CreditCard
} from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || 'https://api.banrao.life';
const BG_IMAGE = '/bg/bg-register.jpg';

// =========================================================================
// 🎛️ ปรับความเร็วเสียงพูดของ Cyrus ได้ตรงนี้ครับ
// 1.0 = ความเร็วปกติ | 1.10 = เร็วขึ้นเล็กน้อย (แนะนำ) | 1.25 = เร็วกระชับ | 0.9 = ช้าลง
// =========================================================================
const CYRUS_SPEECH_RATE = 1.10;

const WELCOME_MSG =
  'สวัสดีครับ ผม Cyrus ผู้ช่วยระบบบริหารบ้านเรายินดีต้อนรับครับ เพื่อให้คุณลงทะเบียนอย่างถูกต้อง กรุณาเลือก จังหวัดที่อยู่คุณตามบัตรประชาชน ที่ระบุในบัตรประชาชนของคุณ และดูเลขบัตรประชาชนของคุณไว้เพื่อตรวจสอบตัวตนของคูณ';

const UNREGISTERED_MSG =
  'หมู่บ้าน หรือชุมชนของคุณยังไม่ลงทะเบียนใช้งาน ช่วยแนะนำให้ผู้นำชุมชนของคุณลงทะเบียนใช้งาน มีสิทธิ์และผลประโยชน์มากมายเพื่อการบริหารชุมชนที่โปร่งใส ตรวจสอบได้ ระบบยังมีระบบสนับสนุนการค้าทั้งออนไลน์และขายหน้าร้านที่ทันสมัย ให้ประชาชนใช้งาน เพื่อรับมือกับการพัฒนาทางเทคโนโลยียุค AI';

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

  // ข้อมูลผู้ใหญ่บ้าน & สถานะการลงทะเบียนของหมู่บ้าน
  const [villageInfo, setVillageInfo] = useState(null);
  const [loadingVillageInfo, setLoadingVillageInfo] = useState(false);
  const [confirmMyVillage, setConfirmMyVillage] = useState(false);

  // ค้นหาลูกบ้านด้วยเลขบัตรประชาชน 13 หลัก
  const [citizenIdInput, setCitizenIdInput] = useState('');
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchStatus, setSearchStatus] = useState(null); // 'found' | 'not_found' | 'already_registered'
  const [selectedCitizen, setSelectedCitizen] = useState(null);
  const [greetingText, setGreetingText] = useState('');

  // ระบบเสียงภาษาไทย 100% (Cyrus AI)
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const audioRef = useRef(null);
  const pendingWelcomeRef = useRef(false);

  // ข้อมูลบัญชีสำหรับ Login
  const [phone, setPhone] = useState('');
  const [referralCode, setReferralCode] = useState(searchParams.get('ref') || '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [registerSuccessMsg, setRegisterSuccessMsg] = useState('');

  // ตรวจสอบว่าหมู่บ้านนี้ลงทะเบียนใช้งานแล้วหรือยัง
  const isVillageRegistered = Boolean(
    villageInfo &&
    (villageInfo.headman_first_name || villageInfo.headman_account_id || villageInfo.is_registered)
  );

  // สถานะตรวจสอบรหัสผ่าน 6 หลัก
  const isPinValid = password.length === 6;
  const isPinMatch = isPinValid && password === confirmPassword;
  const showMismatch = confirmPassword.length > 0 && password !== confirmPassword;

  // หยุดเสียงเมื่อออกจากหน้านี้
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  // ฟังก์ชันสั่ง Cyrus พูดภาษาไทย 100% ผ่าน API (พร้อมรองรับ callback หลังพูดจบ)
  const speakCyrus = useCallback(
    (text, onEndedCallback = null) => {
      if (!voiceEnabled || !text) {
        if (onEndedCallback) onEndedCallback();
        return;
      }

      try {
        if (audioRef.current) {
          audioRef.current.pause();
          audioRef.current.currentTime = 0;
        }

        // แปลงคำภาษาอังกฤษให้ออกเสียงภาษาไทยชัดเจน
        const thaiOnlyText = String(text)
          .replace(/\bCyrus\b/gi, 'ไซรัส')
          .replace(/\bAI\b/gi, 'เอไอ')
          .replace(/\bProfile\b/gi, 'โปรไฟล์');

        const audioUrl = `${API_URL}/api/public/tts?text=${encodeURIComponent(thaiOnlyText)}`;
        const audio = new Audio(audioUrl);

        // 🎛️ กำหนดความเร็วการพูดจากค่า CYRUS_SPEECH_RATE ด้านบนไฟล์
        audio.playbackRate = CYRUS_SPEECH_RATE;
        audioRef.current = audio;

        audio.onplay = () => setIsSpeaking(true);
        audio.onended = () => {
          setIsSpeaking(false);
          if (onEndedCallback) onEndedCallback();
        };
        audio.onerror = () => {
          setIsSpeaking(false);
          if (onEndedCallback) onEndedCallback();
        };

        const playPromise = audio.play();
        if (playPromise !== undefined) {
          playPromise.catch(() => {
            // กรณีเบราว์เซอร์บล็อกเสียงอัตโนมัติตอนเปิดหน้าแรก
            setIsSpeaking(false);
            if (text === WELCOME_MSG) {
              pendingWelcomeRef.current = true;
            }
          });
        }
      } catch (err) {
        console.error('Cyrus Speech Error:', err);
        setIsSpeaking(false);
        if (onEndedCallback) onEndedCallback();
      }
    },
    [voiceEnabled]
  );

  // ทักทายทันทีเมื่อเปิดหน้า (และดักจับคลิกแรกหากเบราว์เซอร์บล็อก Autoplay)
  useEffect(() => {
    speakCyrus(WELCOME_MSG);

    const handleFirstInteraction = () => {
      if (pendingWelcomeRef.current) {
        pendingWelcomeRef.current = false;
        speakCyrus(WELCOME_MSG);
      }
    };

    window.addEventListener('pointerdown', handleFirstInteraction, { once: true });
    window.addEventListener('keydown', handleFirstInteraction, { once: true });
    return () => {
      window.removeEventListener('pointerdown', handleFirstInteraction);
      window.removeEventListener('keydown', handleFirstInteraction);
    };
  }, [speakCyrus]);

  const toggleVoice = () => {
    if (voiceEnabled && audioRef.current) {
      audioRef.current.pause();
      setIsSpeaking(false);
    }
    setVoiceEnabled((prev) => !prev);
  };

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
    setSelectedCitizen(null);
    setHasSearched(false);
    setSearchStatus(null);
    setGreetingText('');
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
    setSelectedCitizen(null);
    setHasSearched(false);
    setSearchStatus(null);
    setGreetingText('');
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
    setSelectedCitizen(null);
    setHasSearched(false);
    setSearchStatus(null);
    setGreetingText('');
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

  // Handler เปลี่ยนพื้นที่พร้อมเสียงถามต่อของ Cyrus
  const handleProvinceChange = (val) => {
    pendingWelcomeRef.current = false;
    setSelectedProvince(val);
    if (val) {
      const prov = provinces.find((p) => String(p.province_code) === String(val));
      if (prov?.province_name_th) {
        speakCyrus(`คุณอาศัยอยู่จังหวัด${prov.province_name_th} อำเภออะไรครับ`);
      }
    }
  };

  const handleAmphureChange = (val) => {
    pendingWelcomeRef.current = false;
    setSelectedAmphure(val);
    if (val) {
      const amp = amphures.find((a) => String(a.amphure_code) === String(val));
      if (amp?.amphure_name_th) {
        speakCyrus(`อำเภอ${amp.amphure_name_th} ตำบลอะไรครับ`);
      }
    }
  };

  const handleTambonChange = (val) => {
    pendingWelcomeRef.current = false;
    setSelectedTambon(val);
    if (val) {
      const tam = tambons.find((t) => String(t.tambon_id) === String(val));
      if (tam?.tambon_name_th) {
        speakCyrus(`ตำบล${tam.tambon_name_th} หมู่บ้านอะไรครับ`);
      }
    }
  };

  // 5. โหลดข้อมูลผู้ใหญ่บ้านเมื่อเลือกหมู่บ้าน + สั่ง Cyrus แจ้งสถานะ
  useEffect(() => {
    setVillageInfo(null);
    setConfirmMyVillage(false);
    setSelectedCitizen(null);
    setHasSearched(false);
    setSearchStatus(null);
    setGreetingText('');
    setCitizenIdInput('');
    if (!selectedVillage) return;

    setLoadingVillageInfo(true);
    fetch(`${API_URL}/api/public/village-headman/${selectedVillage}`)
      .then((res) => res.json())
      .then((res) => {
        if (res.success && res.data) {
          setVillageInfo(res.data);
          const registered = Boolean(
            res.data.headman_first_name || res.data.headman_account_id || res.data.is_registered
          );
          if (!registered) {
            speakCyrus(UNREGISTERED_MSG);
          } else {
            const vName = res.data.village_name || '';
            const vNo = res.data.village_no ? `หมู่ที่ ${res.data.village_no}` : '';
            speakCyrus(`หมู่บ้าน ${vNo} ${vName} ลงทะเบียนใช้งานระบบบ้านเราแล้วครับ กรุณายืนยันข้อมูลของคุณ โดยกรอกเลขบัตรประชาชน 13 หลักเพื่อลงทะเบียนครับ`);
          }
        }
      })
      .catch((err) => console.error(err))
      .finally(() => setLoadingVillageInfo(false));
  }, [selectedVillage, speakCyrus]);

// ค้นหาสมาชิกด้วยเลขบัตรประชาชน 13 หลัก
  const handleSearchCitizenId = async () => {
    const cleanId = citizenIdInput.replace(/\D/g, '');
    if (cleanId.length !== 13) {
      speakCyrus('กรุณากรอกเลขบัตรประชาชนให้ครบ 13 หลักครับ');
      return alert('กรุณากรอกเลขบัตรประชาชนให้ครบ 13 หลัก');
    }

    setSearching(true);
    setHasSearched(true);
    setSelectedCitizen(null);
    setSearchStatus(null);
    setGreetingText('');

    try {
      const res = await fetch(
        `${API_URL}/api/public/search-citizen-by-id-card?village_id=${selectedVillage}&citizen_id=${encodeURIComponent(cleanId)}`
      );
      const data = await res.json();

      if (data.success && data.found && data.data) {
        const citizen = data.data;
        if (citizen.already_registered) {
          setSearchStatus('already_registered');
          speakCyrus(
            `คุณ ${citizen.first_name} ${citizen.last_name || ''} ได้ลงทะเบียนใช้งานระบบเรียบร้อยแล้วครับ สามารถเข้าสู่ระบบได้ทันทีครับ`
          );
        } else {
          setSelectedCitizen(citizen);
          setSearchStatus('found');

          const citizenFullName = `${citizen.first_name} ${citizen.last_name || ''}`.trim();
          const headmanFullName = `${villageInfo?.headman_first_name || ''} ${villageInfo?.headman_last_name || ''}`.trim();
          const vNo = villageInfo?.village_no || '';
          const vName = villageInfo?.village_name || '';

          const msg = `สวัสดีคุณ ${citizenFullName} ระบบบริหารชุมชน หมู่บ้าน ${vName} ยินดีต้อนรับคุณ ${citizenFullName} เข้าสู่หมู่บ้านที่ใช้ระบบบริหารบ้านเราที่ทันสมัย ผม ${headmanFullName} ผู้ใหญ่บ้านหมู่ที่ ${vNo} ${vName} ยินดีต้อนรับครับ`;

          setGreetingText(msg);
          speakCyrus(msg);
        }
      } else {
        setSearchStatus('not_found');
        speakCyrus(
          'ขออภัยครับ ไม่พบข้อมูลเลขบัตรประชาชนนี้ในฐานข้อมูลหมู่บ้าน กรุณาตรวจสอบเลขบัตรประชาชน 13 หลักอีกครั้ง หรือติดต่อผู้ใหญ่บ้านเพื่อเพิ่มรายชื่อของคุณเข้าสู่ระบบครับ'
        );
      }
    } catch (err) {
      speakCyrus('เกิดข้อผิดพลาดในการเชื่อมต่อระบบ กรุณาลองใหม่อีกครั้งครับ');
      alert('ค้นหาข้อมูลไม่สำเร็จ: ' + err.message);
    } finally {
      setSearching(false);
    }
  };

  // ส่งข้อมูลลงทะเบียน
  const handleRegister = async (e) => {
    e.preventDefault();
    if (!selectedCitizen) return alert('กรุณาค้นหาและยืนยันตัวตนด้วยเลขบัตรประชาชนก่อน');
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
        const fullName = `${selectedCitizen.first_name} ${selectedCitizen.last_name || ''}`.trim();
        const successSpeech = `ขอบคุณคุณ ${fullName} กรุณาเข้าสู่ระบบ เพื่อเพิ่มรูป Profile ในหน้าข้อมูลผู้ใช้ กดที่ สามขีด ซ้ายมือบน กรุณาใช้รูปจริงของคุณเพื่อให้เราได้รู้จักกันมากขึ้นครับ`;
        setRegisterSuccessMsg(successSpeech);
        // พูดจนจบแล้วพาไปหน้าเข้าสู่ระบบอัตโนมัติ
        speakCyrus(successSpeech, () => {
          setTimeout(() => navigate('/login'), 1200);
        });
      } else {
        speakCyrus(data.message || 'ลงทะเบียนไม่สำเร็จ กรุณาตรวจสอบข้อมูลอีกครั้งครับ');
        alert('❌ ' + data.message);
      }
    } catch (err) {
      alert('❌ เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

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
      padding: '24px 14px 96px 14px',
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'flex-start',
      fontFamily: "'Prompt', sans-serif",
      position: 'relative'
    }}>
      {/* ฟิล์มบางๆ */}
      <div style={{
        position: 'fixed',
        inset: 0,
        background: 'linear-gradient(180deg, rgba(6, 78, 59, 0.12) 0%, rgba(15, 23, 42, 0.22) 100%)',
        pointerEvents: 'none'
      }} />

      {/* หน้าต่างแจ้งเตือนลงทะเบียนสำเร็จ (ให้ Cyrus พูดจนจบโดยไม่โดนตัดเสียง) */}
      {registerSuccessMsg && (
        <div style={{
          position: 'fixed',
          inset: 0,
          zIndex: 100,
          backgroundColor: 'rgba(15, 23, 42, 0.72)',
          backdropFilter: 'blur(8px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '20px'
        }}>
          <div style={{
            width: '100%',
            maxWidth: '440px',
            backgroundColor: '#ffffff',
            borderRadius: '24px',
            padding: '26px 22px',
            textAlign: 'center',
            boxShadow: '0 24px 60px rgba(0,0,0,0.35)',
            border: '2px solid #10b981'
          }}>
            <div style={{
              width: '60px', height: '60px', borderRadius: '50%',
              backgroundColor: '#d1fae5', color: '#059669',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              margin: '0 auto 14px auto'
            }}>
              <CheckCircle2 size={36} />
            </div>
            <h2 style={{ margin: '0 0 10px 0', fontSize: '20px', fontWeight: 800, color: '#064e3b' }}>
              ลงทะเบียนสำเร็จเรียบร้อย!
            </h2>
            <p style={{ margin: '0 0 18px 0', fontSize: '14px', lineHeight: 1.65, color: '#334155', fontWeight: 500 }}>
              {registerSuccessMsg}
            </p>
            <button
              type="button"
              onClick={() => navigate('/login')}
              style={{
                width: '100%', padding: '12px', borderRadius: '14px', border: 'none',
                background: 'linear-gradient(135deg, #059669, #0284c7)',
                color: '#ffffff', fontWeight: 800, fontSize: '15px', cursor: 'pointer'
              }}
            >
              ไปหน้าเข้าสู่ระบบทันที
            </button>
          </div>
        </div>
      )}

      {/* การ์ดหลักธีมกระจก */}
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
        {/* Header + ปุ่มเปิด/ปิดเสียง Cyrus */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px', gap: '8px', flexWrap: 'wrap' }}>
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

          <button
            type="button"
            onClick={toggleVoice}
            title="เปิดหรือปิดเสียงผู้ช่วย Cyrus"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              fontSize: '11px',
              fontWeight: 800,
              color: voiceEnabled ? '#065f46' : '#64748b',
              backgroundColor: isSpeaking
                ? 'rgba(16, 185, 129, 0.28)'
                : voiceEnabled
                  ? 'rgba(16, 185, 129, 0.14)'
                  : 'rgba(241, 245, 249, 0.85)',
              border: `1px solid ${voiceEnabled ? 'rgba(16, 185, 129, 0.45)' : '#cbd5e1'}`,
              padding: '6px 11px',
              borderRadius: '999px',
              cursor: 'pointer'
            }}
          >
            {voiceEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
            {isSpeaking ? 'Cyrus กำลังพูด...' : voiceEnabled ? 'เสียง Cyrus: เปิด' : 'เสียง Cyrus: ปิด'}
          </button>
        </div>

        <div style={{ textAlign: 'center', marginBottom: '22px' }}>
          <h1 style={{ margin: 0, fontSize: '23px', fontWeight: 800, color: '#064e3b' }}>
            ลงทะเบียนผู้ใช้งาน (ประชาชน)
          </h1>
          <p style={{ margin: '6px 0 0 0', fontSize: '13px', color: '#334155', fontWeight: 500 }}>
            ผู้ช่วย AI Cyrus พร้อมแนะนำทุกขั้นตอน — ยืนยันตัวตนด้วยเลขบัตรประชาชน
          </p>
        </div>

        {/* ขั้นตอนที่ 1: เลือกพื้นที่ */}
        <div style={sectionCardStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px', fontWeight: 800, color: '#065f46', marginBottom: '12px' }}>
            <MapPin size={17} color="#059669" /> 1. เลือกพื้นที่หมู่บ้านของคุณ
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <select value={selectedProvince} onChange={(e) => handleProvinceChange(e.target.value)} style={inputStyle}>
              <option value="">-- เลือกจังหวัด --</option>
              {provinces.map((p) => <option key={p.province_code} value={p.province_code}>{p.province_name_th}</option>)}
            </select>

            <select value={selectedAmphure} onChange={(e) => handleAmphureChange(e.target.value)} disabled={!selectedProvince} style={{ ...inputStyle, opacity: !selectedProvince ? 0.55 : 1 }}>
              <option value="">-- เลือกอำเภอ --</option>
              {amphures.map((a) => <option key={a.amphure_code} value={a.amphure_code}>{a.amphure_name_th}</option>)}
            </select>

            <select value={selectedTambon} onChange={(e) => handleTambonChange(e.target.value)} disabled={!selectedAmphure} style={{ ...inputStyle, opacity: !selectedAmphure ? 0.55 : 1 }}>
              <option value="">-- เลือกตำบล --</option>
              {tambons.map((t) => <option key={t.tambon_id} value={t.tambon_id}>{t.tambon_name_th}</option>)}
            </select>

            <select value={selectedVillage} onChange={(e) => setSelectedVillage(e.target.value)} disabled={!selectedTambon} style={{ ...inputStyle, opacity: !selectedTambon ? 0.55 : 1 }}>
              <option value="">-- เลือกหมู่บ้าน --</option>
              {villages.map((v) => <option key={v.village_id} value={v.village_id}>หมู่ {v.village_no} {v.village_name}</option>)}
            </select>
          </div>
        </div>

        {/* กำลังโหลดข้อมูลหมู่บ้าน */}
        {loadingVillageInfo && (
          <div style={{ ...sectionCardStyle, textAlign: 'center', fontSize: '13px', fontWeight: 700, color: '#065f46' }}>
            กำลังตรวจสอบสถานะการลงทะเบียนของหมู่บ้าน...
          </div>
        )}

        {/* กรณีหมู่บ้าน "ยังไม่ลงทะเบียน" */}
        {!loadingVillageInfo && villageInfo && !isVillageRegistered && (
          <div style={{
            ...sectionCardStyle,
            backgroundColor: 'rgba(254, 242, 242, 0.92)',
            border: '1.5px solid #f87171',
            boxShadow: '0 10px 28px rgba(220, 38, 38, 0.14)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#b91c1c', fontWeight: 800, fontSize: '15px' }}>
                <ShieldAlert size={20} /> หมู่บ้านนี้ยังไม่ลงทะเบียนใช้งาน
              </div>
              <button
                type="button"
                onClick={() => speakCyrus(UNREGISTERED_MSG)}
                style={{
                  background: '#fee2e2', border: '1px solid #fca5a5', borderRadius: '999px',
                  padding: '4px 10px', fontSize: '11px', fontWeight: 700, color: '#b91c1c',
                  cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px'
                }}
              >
                <Volume2 size={13} /> ฟังเสียงแจ้งเตือน
              </button>
            </div>
            <p style={{ margin: 0, fontSize: '13.5px', lineHeight: 1.65, color: '#7f1d1d', fontWeight: 600 }}>
              {UNREGISTERED_MSG}
            </p>
          </div>
        )}

        {/* กรณีหมู่บ้าน "ลงทะเบียนแล้ว" */}
        {!loadingVillageInfo && villageInfo && isVillageRegistered && (
          <div style={{
            ...sectionCardStyle,
            backgroundColor: 'rgba(236, 253, 245, 0.78)',
            border: '1.5px solid rgba(16, 185, 129, 0.5)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '10px', flexWrap: 'wrap' }}>
              <div style={{ fontSize: '12px', fontWeight: 800, color: '#047857', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <ShieldCheck size={16} /> หมู่บ้านนี้ลงทะเบียนใช้งานระบบบ้านเราแล้ว
              </div>
              <span style={{
                fontSize: '11px', fontWeight: 800, color: '#ffffff',
                backgroundColor: '#059669', padding: '3px 9px', borderRadius: '999px'
              }}>
                ✓ พร้อมลงทะเบียน
              </span>
            </div>

            <div style={{
              display: 'flex', alignItems: 'center', gap: '14px',
              backgroundColor: 'rgba(255, 255, 255, 0.88)',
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
                  ผู้ใหญ่บ้าน: {villageInfo.headman_first_name} {villageInfo.headman_last_name || ''}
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

        {/* ขั้นตอนที่ 3: ค้นหาด้วยเลขบัตรประชาชน 13 หลัก */}
        {isVillageRegistered && confirmMyVillage && (
          <div style={sectionCardStyle}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px', fontWeight: 800, color: '#065f46', marginBottom: '10px' }}>
              <CreditCard size={17} color="#059669" /> 2. ยืนยันตัวตนด้วยเลขบัตรประชาชน 13 หลัก
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                type="text"
                inputMode="numeric"
                maxLength={13}
                placeholder="กรอกเลขบัตรประชาชน 13 หลัก (ไม่ต้องมีขีด)"
                value={citizenIdInput}
                onChange={(e) => setCitizenIdInput(e.target.value.replace(/\D/g, '').slice(0, 13))}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleSearchCitizenId(); } }}
                style={{ ...inputStyle, letterSpacing: citizenIdInput ? '1.5px' : 'normal', fontWeight: 700 }}
              />
              <button
                type="button"
                onClick={handleSearchCitizenId}
                disabled={searching}
                style={{
                  padding: '0 20px', borderRadius: '12px', border: 'none',
                  background: 'linear-gradient(135deg, #059669, #0284c7)',
                  color: '#ffffff', fontWeight: 700, cursor: 'pointer', flexShrink: 0,
                  boxShadow: '0 6px 16px rgba(5, 150, 105, 0.3)',
                  display: 'inline-flex', alignItems: 'center', gap: '6px'
                }}
              >
                <Search size={15} /> {searching ? 'ตรวจสอบ...' : 'ตรวจสอบ'}
              </button>
            </div>
            <div style={{ fontSize: '11px', color: '#475569', marginTop: '6px' }}>
              กรอกแล้ว {citizenIdInput.length}/13 หลัก (ระบบตรวจสอบแบบเข้ารหัสปลอดภัย ไม่เปิดเผยรายชื่อผู้อื่น)
            </div>

            {hasSearched && searchStatus === 'not_found' && (
              <div style={{
                marginTop: '12px', padding: '12px 14px', borderRadius: '12px',
                backgroundColor: 'rgba(255, 251, 235, 0.95)', border: '1px solid #f59e0b',
                color: '#92400e', fontSize: '13px', fontWeight: 600
              }}>
                ⚠️ ไม่พบข้อมูลเลขบัตรประชาชนนี้ในฐานข้อมูลหมู่บ้าน กรุณาตรวจสอบเลขบัตรประชาชน 13 หลักอีกครั้ง หรือติดต่อผู้ใหญ่บ้านเพื่อเพิ่มรายชื่อเข้าสู่ระบบ
              </div>
            )}

            {hasSearched && searchStatus === 'already_registered' && (
              <div style={{
                marginTop: '12px', padding: '12px 14px', borderRadius: '12px',
                backgroundColor: 'rgba(254, 226, 226, 0.92)', border: '1px solid #f87171',
                color: '#b91c1c', fontSize: '13px', fontWeight: 700
              }}>
                ❌ เลขบัตรประชาชนนี้ลงทะเบียนใช้งานในระบบเรียบร้อยแล้ว กรุณาไปที่หน้าเข้าสู่ระบบ
              </div>
            )}

            {hasSearched && searchStatus === 'found' && selectedCitizen && (
              <div style={{
                marginTop: '14px',
                padding: '14px 16px',
                borderRadius: '16px',
                background: 'linear-gradient(135deg, rgba(6, 78, 59, 0.95), rgba(15, 118, 110, 0.92))',
                border: '1.5px solid #34d399',
                color: '#ffffff',
                boxShadow: '0 10px 24px rgba(6, 78, 59, 0.28)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 800, color: '#6ee7b7' }}>
                    <Sparkles size={16} /> ยืนยันตัวตนสำเร็จ — ยินดีต้อนรับ
                  </div>
                  <button
                    type="button"
                    onClick={() => speakCyrus(greetingText)}
                    style={{
                      background: 'rgba(255,255,255,0.16)', border: '1px solid rgba(255,255,255,0.35)',
                      borderRadius: '999px', padding: '4px 10px', color: '#ffffff',
                      fontSize: '11px', fontWeight: 700, cursor: 'pointer',
                      display: 'inline-flex', alignItems: 'center', gap: '4px'
                    }}
                  >
                    <Volume2 size={13} /> ฟังเสียงต้อนรับอีกครั้ง
                  </button>
                </div>
                <p style={{ margin: 0, fontSize: '13.5px', lineHeight: 1.65, color: '#f0fdf4', fontWeight: 500 }}>
                  “{greetingText}”
                </p>
                <div style={{ marginTop: '8px', fontSize: '12px', color: '#a7f3d0', fontWeight: 700 }}>
                  👤 {selectedCitizen.first_name} {selectedCitizen.last_name}
                  {selectedCitizen.house_no ? ` • บ้านเลขที่ ${selectedCitizen.house_no}` : ''}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ขั้นตอนที่ 4: ตั้งค่าบัญชีเข้าสู่ระบบ */}
        {isVillageRegistered && selectedCitizen && (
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

      {/* ปุ่มลอยลงทะเบียนสำหรับชาวต่างชาติ */}
      <button
        type="button"
        onClick={() => navigate('/register-foreigner')}
        title="Register for Foreigners / ลงทะเบียนสำหรับชาวต่างชาติ"
        style={{
          position: 'fixed',
          right: '18px',
          bottom: '20px',
          zIndex: 50,
          display: 'inline-flex',
          alignItems: 'center',
          gap: '8px',
          padding: '12px 18px',
          borderRadius: '999px',
          border: '1.5px solid rgba(255, 255, 255, 0.85)',
          background: 'linear-gradient(135deg, #0284c7 0%, #4f46e5 100%)',
          color: '#ffffff',
          fontWeight: 800,
          fontSize: '13px',
          cursor: 'pointer',
          boxShadow: '0 12px 28px rgba(37, 99, 235, 0.45)',
          fontFamily: "'Prompt', sans-serif"
        }}
      >
        <Globe size={18} />
        <span>Foreigner / ชาวต่างชาติ</span>
      </button>
    </div>
  );
};

export default RegisterCitizen; 