import React, { useState, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useJsApiLoader, GoogleMap, Marker, Circle } from '@react-google-maps/api';
import {
    MapPin, Save, User, Key, ChevronLeft, Navigation, Home,
    AlertTriangle, RefreshCcw, Eye, EyeOff, Users, CheckCircle, XCircle, Loader2,
    Volume2, VolumeX
} from 'lucide-react';
import TopNavbar from '../components/TopNavbar';
import BottomNavbar from '../components/BottomNavbar';
import useCyrusVoice from '../hooks/useCyrusVoice';

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
const API_URL = import.meta.env.VITE_API_URL || 'https://api.banrao.life';
const mapContainerStyle = { width: '100%', height: '400px', borderRadius: '16px' };

// ✏️ เปลี่ยนนามสกุลไฟล์พื้นหลังตรงนี้หากไฟล์ใน public/bg/ เป็น .png หรือ .jpeg
const BG_IMAGE = '/bg/bg-register.jpg';

const isVillageRegistered = (v) => {
    if (!v) return false;
    return (
        v.is_registered === true ||
        String(v.registration_status || '').toUpperCase() === 'REGISTERED' ||
        Boolean(v.headman_account_id)
    );
};

const RegisterVillage = () => {
    const navigate = useNavigate();
    const userData = JSON.parse(localStorage.getItem('userData') || '{}');
    const [isSubmitting, setIsSubmitting] = useState(false);

    // 🔊 ระบบเสียง AI Cyrus (ดึงสคริปต์จากฐานข้อมูล REGISTER_VILLAGE)
    const { scripts, voiceEnabled, isSpeaking, speak, stop, toggleVoice } = useCyrusVoice('REGISTER_VILLAGE');
    const [showConfirmModal, setShowConfirmModal] = useState(false);
    const [welcomed, setWelcomed] = useState(false);

    // State แผนที่
    const [mapInstance, setMapInstance] = useState(null);
    const [markerPos, setMarkerPos] = useState(null);
    const [userLocation, setUserLocation] = useState(null);
    const [locationStatus, setLocationStatus] = useState('กำลังค้นหาตำแหน่งของคุณ...');
    const [isLocating, setIsLocating] = useState(true);

    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const [referrerPhone, setReferrerPhone] = useState('');
    const [referrerInfo, setReferrerInfo] = useState(null);
    const [isCheckingReferrer, setIsCheckingReferrer] = useState(false);
    const [isReferrerLocked, setIsReferrerLocked] = useState(false);

    const { isLoaded, loadError } = useJsApiLoader({
        googleMapsApiKey: GOOGLE_MAPS_API_KEY,
        libraries: ['places', 'geometry']
    });

    const onMapLoad = useCallback((map) => setMapInstance(map), []);
    const onMapUnmount = useCallback(() => setMapInstance(null), []);

    const [formData, setFormData] = useState({
        village_id: '', village_no: '', village_name: '', province: '', district: '', sub_district: '',
        citizen_id: '', first_name: '', last_name: '', nickname: '', phone_number: '', password: '', confirm_password: '', gender: '', dob_day: '', dob_month: '', dob_year: ''
    });

    const [villagesList, setVillagesList] = useState([]);

    // พูดทักทายและแนะนำระบบทันทีเมื่อโหลดหน้าและสคริปต์พร้อม
    useEffect(() => {
        if (!welcomed && isLoaded && userLocation && scripts.WELCOME) {
            setWelcomed(true);
            speak('WELCOME');
        }
    }, [welcomed, isLoaded, userLocation, scripts, speak]);

    useEffect(() => {
        if (formData.sub_district) {
            fetch(`${API_URL}/api/villages/by-tambon?tambon_name=${encodeURIComponent(formData.sub_district)}`)
                .then(res => res.json())
                .then(data => {
                    const list = Array.isArray(data) ? data : (data?.data || []);
                    const sortedVillages = [...list].sort((a, b) => {
                        return parseInt(a.village_no, 10) - parseInt(b.village_no, 10);
                    });
                    setVillagesList(sortedVillages);
                })
                .catch(err => console.error("Error fetching villages:", err));
        } else {
            setVillagesList([]);
        }
    }, [formData.sub_district]);

    const fetchCurrentLocation = () => {
        setIsLocating(true);
        setLocationStatus('กำลังดึงตำแหน่ง GPS...');

        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    const pos = { lat: position.coords.latitude, lng: position.coords.longitude };
                    setUserLocation(pos);
                    setMarkerPos(pos);
                    setLocationStatus('พบตำแหน่งของคุณแล้ว');
                    setIsLocating(false);
                    if (isLoaded) reverseGeocode(pos);
                },
                () => {
                    setLocationStatus('ไม่สามารถดึงตำแหน่งได้ ระบบจะใช้ตำแหน่งเริ่มต้น');
                    setIsLocating(false);
                    const defaultPos = { lat: 13.7649, lng: 100.5383 };
                    setUserLocation(defaultPos);
                    setMarkerPos(defaultPos);
                    if (isLoaded) reverseGeocode(defaultPos);
                },
                { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
            );
        } else {
            setLocationStatus('เบราว์เซอร์ไม่รองรับ GPS');
            setIsLocating(false);
        }
    };

    useEffect(() => {
        if (isLoaded) fetchCurrentLocation();
    }, [isLoaded]);

    const reverseGeocode = (pos) => {
        if (!window.google) return;
        const geocoder = new window.google.maps.Geocoder();
        geocoder.geocode({ location: pos, language: 'th' }, (results, status) => {
            if (status === 'OK' && results[0]) {
                extractAddressComponents(results[0].address_components);
            }
        });
    };

    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const refParam = (params.get('ref') || '').trim();
        if (!refParam) return;

        const digitsOnly = refParam.replace(/\D/g, '');
        if (/^0\d{9}$/.test(digitsOnly)) {
            setReferrerPhone(digitsOnly);
            setIsReferrerLocked(true);
            return;
        }

        let cancelled = false;
        setIsCheckingReferrer(true);

        fetch(`${API_URL}/api/referrers/resolve?ref=${encodeURIComponent(refParam)}`)
            .then((res) => res.json())
            .then((data) => {
                if (cancelled) return;
                if (data?.success && data?.referrer_phone) {
                    const cleanPhone = String(data.referrer_phone).replace(/\D/g, '').slice(0, 10);
                    setReferrerPhone(cleanPhone);
                    setIsReferrerLocked(true);
                    if (data.data) {
                        setReferrerInfo(data.data);
                    }
                }
            })
            .catch((err) => console.error('Error resolving referrer:', err))
            .finally(() => {
                if (!cancelled) setIsCheckingReferrer(false);
            });

        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        if (referrerPhone.length === 10) {
            checkReferrer(referrerPhone);
        } else {
            setReferrerInfo(null);
        }
    }, [referrerPhone]);

    const extractAddressComponents = (components) => {
        setFormData((prev) => {
            const newAddress = { ...prev };
            components.forEach(component => {
                const types = component.types;
                if (types.includes('sublocality_level_1') || types.includes('locality')) {
                    const name = component.long_name.replace('แขวง', '').replace('ต.', '').trim();
                    if (name !== 'กรุงเทพมหานคร') newAddress.sub_district = name;
                }
                if (types.includes('administrative_area_level_2')) {
                    newAddress.district = component.long_name.replace('เขต', '').replace('อ.', '').trim();
                }
                if (types.includes('administrative_area_level_1')) {
                    newAddress.province = component.long_name.replace('จ.', '').trim();
                }
            });
            return newAddress;
        });
    };

    const handleMapClick = (event) => {
        if (!userLocation) return;
        const clickedPos = { lat: event.latLng.lat(), lng: event.latLng.lng() };
        const userLatLng = new window.google.maps.LatLng(userLocation.lat, userLocation.lng);
        const distance = window.google.maps.geometry.spherical.computeDistanceBetween(userLatLng, event.latLng);

        if (distance <= 500) {
            setMarkerPos(clickedPos);
            reverseGeocode(clickedPos);
            speak('MAP_PIN');
        } else {
            alert("❌ กรุณาปักหมุดภายในรัศมี 500 เมตรรอบตัวคุณ (พื้นที่วงกลมสีเขียว)");
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData({ ...formData, [name]: value });
    };

    const handlePhoneChange = (e) => {
        const value = e.target.value.replace(/\D/g, '');
        if (value.length <= 10) setFormData({ ...formData, phone_number: value });
    };

    const handlePasswordChange = (e) => {
        const { name, value } = e.target;
        const alphanumericValue = value.replace(/[^a-zA-Z0-9]/g, '');
        setFormData({ ...formData, [name]: alphanumericValue });
    };

    const formatCitizenId = (e) => {
        let val = e.target.value.replace(/\D/g, '');
        let formatted = '';
        if (val.length > 0) formatted += val.substring(0, 1);
        if (val.length > 1) formatted += '-' + val.substring(1, 5);
        if (val.length > 5) formatted += '-' + val.substring(5, 10);
        if (val.length > 10) formatted += '-' + val.substring(10, 12);
        if (val.length > 12) formatted += '-' + val.substring(12, 13);
        setFormData({ ...formData, citizen_id: formatted });
    };

    const checkReferrer = async (phone) => {
        setIsCheckingReferrer(true);
        try {
            const res = await fetch(`${API_URL}/api/users/referrer/${phone}`);
            const data = await res.json();
            if (data.success) {
                setReferrerInfo(data.data);
            } else {
                setReferrerInfo({ notFound: true });
            }
        } catch (e) {
            console.error(e);
        }
        setIsCheckingReferrer(false);
    };

    // ขั้นตอนที่ 1: ตรวจสอบข้อมูล -> เปิดหน้าต่างยืนยัน + ให้ AI Cyrus อ่านทวนข้อมูล
    const handleSubmit = (e) => {
        e.preventDefault();
        if (!formData.village_id) return alert("กรุณาเลือกหมู่บ้านจากรายการ");

        const selectedVillageObj = villagesList.find(v => String(v.village_id) === String(formData.village_id));
        if (selectedVillageObj && isVillageRegistered(selectedVillageObj)) {
            return alert(`หมู่ที่ ${selectedVillageObj.village_no} ${selectedVillageObj.village_name} ลงทะเบียนแล้ว ไม่สามารถลงทะเบียนซ้ำได้`);
        }

        if (formData.phone_number.length !== 10) return alert("กรุณากรอกเบอร์โทรศัพท์ให้ครบ 10 หลัก");
        if (!formData.gender) return alert("กรุณาเลือกเพศ");
        if (!formData.dob_day || !formData.dob_month || !formData.dob_year) return alert("กรุณาเลือกวันเดือนปีเกิดให้ครบถ้วน");
        if (formData.password.length < 6) return alert("รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร");
        if (formData.password !== formData.confirm_password) return alert("รหัสผ่านและการยืนยันรหัสผ่านไม่ตรงกัน!");
        if (!markerPos) return alert("กรุณาปักหมุดที่ตั้งหมู่บ้านบนแผนที่");
        if (!formData.province || !formData.district || !formData.sub_district) return alert("กรุณากรอกข้อมูล ตำบล อำเภอ จังหวัด ให้ครบถ้วน");

        const cleanCitizenId = formData.citizen_id.replace(/-/g, '');
        if (cleanCitizenId && cleanCitizenId.length !== 13) return alert("เลขบัตรประชาชนต้องครบ 13 หลัก");

        setShowConfirmModal(true);
        speak('CONFIRM_SUBMIT', {
            first_name: formData.first_name,
            last_name: formData.last_name,
            village_name: formData.village_name,
            village_no: formData.village_no,
            sub_district: formData.sub_district,
            district: formData.district,
            province: formData.province
        });
    };

    // ขั้นตอนที่ 2: เมื่อผู้ใช้กด "ถูกต้อง" -> บันทึกข้อมูลจริงแล้วพาไปหน้า Login
    const confirmAndRegister = async () => {
        const cleanCitizenId = formData.citizen_id.replace(/-/g, '');
        const ceYear = Number(formData.dob_year) - 543;
        const finalDob = `${ceYear}-${String(formData.dob_month).padStart(2, '0')}-${String(formData.dob_day).padStart(2, '0')}`;

        setIsSubmitting(true);
        try {
            const payload = {
                ...formData,
                citizen_id: cleanCitizenId,
                gender: formData.gender,
                dob: finalDob,
                latitude: markerPos.lat,
                longitude: markerPos.lng,
                referrer_account_id: (referrerInfo && !referrerInfo.notFound) ? referrerInfo.account_id : null
            };

            const res = await fetch(`${API_URL}/api/villages/register`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();

            if (data.success) {
                setShowConfirmModal(false);
                if (voiceEnabled && scripts.SUBMIT_SUCCESS) {
                    speak('SUBMIT_SUCCESS', {}, () => navigate('/login'));
                    setTimeout(() => navigate('/login'), 4500);
                } else {
                    alert('ลงทะเบียนสำเร็จ! เข้าสู่ระบบด้วยเบอร์โทรศัพท์ได้เลยครับ');
                    navigate('/login');
                }
            } else {
                alert('ลงทะเบียนล้มเหลว: ' + data.message);
            }
        } catch {
            alert('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์');
        }
        setIsSubmitting(false);
    };

    const selectedVillage = villagesList.find(v => String(v.village_id) === String(formData.village_id)) || null;
    const registeredCount = villagesList.filter(v => isVillageRegistered(v)).length;
    const unregisteredCount = villagesList.length - registeredCount;

    const inputStyle =
        "w-full p-3 rounded-xl border border-emerald-500/30 bg-white/85 hover:bg-white focus:bg-white focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all text-slate-800 text-sm shadow-xs";
    const labelStyle = "block text-xs font-bold text-slate-700 mb-1.5";

    if (loadError) return <div className="p-6 text-center text-red-600 font-bold">Error loading maps</div>;
    if (!isLoaded || (!userLocation && isLocating)) return (
        <div
            className="min-h-screen flex flex-col items-center justify-center gap-4 bg-cover bg-center bg-fixed font-['Prompt',sans-serif]"
            style={{ backgroundImage: `url('${BG_IMAGE}')` }}
        >
            <div className="bg-white/75 backdrop-blur-xl border border-white/80 rounded-3xl px-8 py-6 shadow-xl flex flex-col items-center gap-3">
                <div className="w-10 h-10 border-4 border-emerald-200 border-t-emerald-600 rounded-full animate-spin" />
                <p className="font-bold text-emerald-950 text-sm">{locationStatus}</p>
            </div>
        </div>
    );

    return (
        <div
            className="relative flex flex-col min-h-screen overflow-hidden bg-cover bg-center bg-fixed font-['Prompt',sans-serif]"
            style={{ backgroundImage: `url('${BG_IMAGE}')` }}
        >
            <div className="fixed inset-0 bg-gradient-to-b from-emerald-950/15 via-slate-900/10 to-slate-950/25 pointer-events-none" />

            <div className="flex-shrink-0 z-40 sticky top-0 w-full">
                <TopNavbar userData={userData} />
            </div>

            <div className="relative z-10 flex-1 overflow-y-auto px-4 pt-[90px] pb-[110px] w-full">
                <div className="max-w-3xl mx-auto">

                    {/* Header Banner ธีมกระจก + ปุ่มเปิด-ปิดเสียง AI Cyrus */}
                    <div className="bg-gradient-to-r from-emerald-600/85 via-teal-600/85 to-sky-600/85 backdrop-blur-xl border border-white/45 rounded-3xl p-5 text-white flex items-center gap-4 mb-5 shadow-[0_14px_35px_rgba(6,78,59,0.28)]">
                        <button
                            type="button"
                            onClick={() => { stop(); navigate(-1); }}
                            className="bg-white/20 p-2.5 rounded-full hover:bg-white/30 border border-white/30 transition-colors active:scale-95"
                        >
                            <ChevronLeft size={22} className="text-white" />
                        </button>
                        <div className="min-w-0 flex-1">
                            <h2 className="text-lg sm:text-xl font-extrabold m-0 drop-shadow-xs">สร้างข้อมูลหมู่บ้าน และ ผู้ใหญ่บ้าน</h2>
                            <p className="text-xs sm:text-sm text-emerald-50 m-0 mt-1">สำหรับผู้นำชุมชน เพื่อใช้ล็อกอินเข้าสู่ระบบ Banrao.life</p>
                        </div>
                        <button
                            type="button"
                            onClick={toggleVoice}
                            className="flex items-center gap-1.5 px-3 py-2 rounded-full bg-white/20 hover:bg-white/30 border border-white/40 text-xs font-bold text-white shrink-0 transition active:scale-95"
                        >
                            {voiceEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
                            <span className="hidden sm:inline">{isSpeaking ? 'กำลังพูด...' : voiceEnabled ? 'เสียงเปิด' : 'เสียงปิด'}</span>
                        </button>
                    </div>

                    {/* Alert Box ธีมกระจกอำพัน */}
                    <div className="bg-amber-50/85 backdrop-blur-md border border-amber-300/80 p-4 rounded-2xl mb-5 flex gap-3 items-start shadow-sm">
                        <AlertTriangle size={22} className="text-amber-600 flex-shrink-0 mt-0.5" />
                        <div>
                            <strong className="text-amber-900 block text-sm mb-1">โปรดตรวจสอบตำแหน่งที่ตั้งและที่อยู่ให้ถูกต้อง!</strong>
                            <p className="text-xs text-amber-800 m-0 leading-relaxed">
                                การปักหมุดสีแดงที่หลังคาบ้านผู้ใหญ่บ้านอย่างแม่นยำจะช่วยให้ระบบระบุเขตการปกครองของคุณได้อย่างถูกต้อง และ 1 หมู่บ้านลงทะเบียนได้เพียง 1 ครั้งเท่านั้น
                            </p>
                        </div>
                    </div>

                    {/* Main Form Container */}
                    <div className="bg-white/75 backdrop-blur-2xl p-6 md:p-8 rounded-3xl shadow-[0_24px_60px_rgba(6,78,59,0.2)] border border-white/85">
                        <form onSubmit={handleSubmit} className="flex flex-col gap-6">

                            {/* Section 1: ข้อมูลที่ตั้งหมู่บ้าน */}
                            <div>
                                <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-emerald-900/10">
                                    <h3 className="text-md font-extrabold text-emerald-950 m-0 flex items-center gap-2">
                                        <Home size={18} className="text-emerald-600" /> 1. ข้อมูลที่ตั้งหมู่บ้าน
                                    </h3>
                                    {villagesList.length > 0 && (
                                        <div className="flex items-center gap-2 text-xs font-bold">
                                            <span className="px-2.5 py-1 rounded-full bg-emerald-100/90 text-emerald-800 border border-emerald-300">
                                                ลงทะเบียนแล้ว {registeredCount} หมู่
                                            </span>
                                            <span className="px-2.5 py-1 rounded-full bg-white/80 text-slate-700 border border-slate-200">
                                                ยังไม่ลงทะเบียน {unregisteredCount} หมู่
                                            </span>
                                        </div>
                                    )}
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="col-span-full">
                                        <label className={labelStyle}>หมู่ที่ และ ชื่อหมู่บ้าน / ชุมชน *</label>
                                        <select
                                            name="village_id"
                                            value={formData.village_id || ''}
                                            onChange={(e) => {
                                                const selected = villagesList.find(v => String(v.village_id) === String(e.target.value));
                                                if (selected) {
                                                    setFormData(prev => ({
                                                        ...prev, village_id: selected.village_id, village_no: selected.village_no, village_name: selected.village_name
                                                    }));
                                                    speak('VILLAGE_SELECTED', {
                                                        village_no: selected.village_no,
                                                        village_name: selected.village_name,
                                                        sub_district: formData.sub_district,
                                                        district: formData.district,
                                                        province: formData.province
                                                    });
                                                } else {
                                                    setFormData(prev => ({ ...prev, village_id: '', village_no: '', village_name: '' }));
                                                }
                                            }}
                                            className={inputStyle}
                                            disabled={!villagesList || villagesList.length === 0}
                                            required
                                        >
                                            <option value="">
                                                {(!villagesList || villagesList.length === 0)
                                                    ? '-- กรุณารอระบบระบุตำบลก่อน หรือ กำลังโหลดข้อมูล... --'
                                                    : '-- เลือกหมู่บ้านของคุณ --'}
                                            </option>
                                            {villagesList && villagesList.map(v => {
                                                const registered = isVillageRegistered(v);
                                                return (
                                                    <option
                                                        key={v.village_id}
                                                        value={v.village_id}
                                                        disabled={registered}
                                                    >
                                                        หมู่ที่ {v.village_no} {v.village_name} — {registered ? '[ลงทะเบียนแล้ว]' : '[ยังไม่ลงทะเบียน]'}
                                                    </option>
                                                );
                                            })}
                                        </select>

                                        {selectedVillage && (
                                            <div className="mt-2">
                                                {isVillageRegistered(selectedVillage) ? (
                                                    <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl bg-red-50/90 text-red-700 border border-red-200">
                                                        <XCircle size={14} /> สถานะ: ลงทะเบียนแล้ว (ไม่สามารถลงทะเบียนซ้ำได้)
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl bg-emerald-50/90 text-emerald-700 border border-emerald-200">
                                                        <CheckCircle size={14} /> สถานะ: ยังไม่ลงทะเบียน (พร้อมลงทะเบียน)
                                                    </span>
                                                )}
                                            </div>
                                        )}
                                    </div>

                                    <div className="col-span-full md:col-span-1">
                                        <label className={labelStyle}>ตำบล/แขวง *</label>
                                        <input required type="text" name="sub_district" value={formData.sub_district} onChange={handleChange} className={inputStyle} />
                                    </div>
                                    <div className="col-span-full md:col-span-1">
                                        <label className={labelStyle}>อำเภอ/เขต *</label>
                                        <input required type="text" name="district" value={formData.district} onChange={handleChange} className={inputStyle} />
                                    </div>
                                    <div className="col-span-full">
                                        <label className={labelStyle}>จังหวัด *</label>
                                        <input required type="text" name="province" value={formData.province} onChange={handleChange} className={inputStyle} />
                                    </div>
                                </div>
                            </div>

                            {/* Section: แผนที่ */}
                            <div>
                                <div className="flex items-center justify-between mb-3">
                                    <div className="flex items-center gap-2 text-slate-700">
                                        <Navigation size={16} className="text-sky-600" />
                                        <span className="font-bold text-xs">เลื่อนหมุดสีแดงปักที่หลังคาบ้านผู้ใหญ่บ้าน</span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={fetchCurrentLocation}
                                        disabled={isLocating}
                                        className="flex items-center gap-1.5 text-xs font-bold text-sky-700 bg-white/80 hover:bg-white border border-sky-200 px-3 py-1.5 rounded-xl transition-colors shadow-xs"
                                    >
                                        <RefreshCcw size={14} className={isLocating ? "animate-spin" : ""} /> {isLocating ? 'กำลังดึงพิกัด...' : 'ดึงตำแหน่งใหม่'}
                                    </button>
                                </div>
                                <div className="border-2 border-white/85 rounded-2xl overflow-hidden relative shadow-md">
                                    {userLocation && (
                                        <GoogleMap
                                            mapContainerStyle={mapContainerStyle}
                                            center={userLocation}
                                            zoom={18}
                                            onLoad={onMapLoad}
                                            onUnmount={onMapUnmount}
                                            onClick={handleMapClick}
                                            options={{ disableDefaultUI: false, zoomControl: true, mapTypeControl: true, mapTypeId: 'hybrid' }}
                                        >
                                            <Circle center={userLocation} radius={500} options={{ fillColor: "#10b981", fillOpacity: 0.15, strokeColor: "#10b981", strokeOpacity: 0.8, strokeWeight: 2, clickable: false }} />
                                            <Marker position={userLocation} icon={{ path: window.google.maps.SymbolPath.CIRCLE, scale: 8, fillColor: "#3b82f6", fillOpacity: 1, strokeColor: "#ffffff", strokeWeight: 2 }} title="ตำแหน่งปัจจุบัน" />
                                            {markerPos && <Marker position={markerPos} animation={window.google.maps.Animation.DROP} draggable={true} onDragEnd={(e) => handleMapClick({ latLng: e.latLng })} />}
                                        </GoogleMap>
                                    )}
                                </div>
                            </div>

                            {/* Section 2: ข้อมูลบัญชี */}
                            <div className="mt-2">
                                <h3 className="text-md font-extrabold text-emerald-950 mb-4 flex items-center gap-2 pb-3 border-b border-emerald-900/10">
                                    <User size={18} className="text-sky-600" /> 2. บัญชีเข้าใช้งาน (ผู้ใหญ่บ้าน)
                                </h3>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="col-span-full">
                                        <label className={labelStyle}>เบอร์โทรศัพท์ (ใช้เป็น Username สำหรับเข้าระบบ) *</label>
                                        <input
                                            required
                                            type="tel"
                                            name="phone_number"
                                            value={formData.phone_number}
                                            onChange={handlePhoneChange}
                                            onFocus={() => speak('PHONE_FOCUS')}
                                            maxLength={10}
                                            placeholder="08xxxxxxxx (กรอกเฉพาะตัวเลข 10 หลัก)"
                                            className={`${inputStyle} border-sky-400/50 bg-sky-50/60 focus:bg-white`}
                                        />
                                    </div>
                                    <div className="col-span-full">
                                        <label className={labelStyle}>เลขบัตรประชาชน (ตัวเลือก)</label>
                                        <input
                                            type="text"
                                            value={formData.citizen_id}
                                            onChange={formatCitizenId}
                                            onFocus={() => speak('CITIZEN_ID_FOCUS')}
                                            maxLength={17}
                                            placeholder="x-xxxx-xxxxx-xx-x"
                                            className={inputStyle}
                                        />
                                    </div>
                                    <div>
                                        <label className={labelStyle}>ชื่อจริง *</label>
                                        <input required type="text" name="first_name" value={formData.first_name} onChange={handleChange} className={inputStyle} />
                                    </div>
                                    <div>
                                        <label className={labelStyle}>นามสกุล *</label>
                                        <input required type="text" name="last_name" value={formData.last_name} onChange={handleChange} className={inputStyle} />
                                    </div>
                                    <div className="col-span-full">
                                        <label className={labelStyle}>ชื่อเรียก / ตำแหน่ง</label>
                                        <input type="text" name="nickname" value={formData.nickname} onChange={handleChange} placeholder="เช่น ผู้ใหญ่สมชาย" className={inputStyle} />
                                    </div>
                                    <div className="col-span-full">
                                        <label className={labelStyle}>เพศ *</label>
                                        <select
                                            required
                                            name="gender"
                                            value={formData.gender}
                                            onChange={handleChange}
                                            className={inputStyle}
                                        >
                                            <option value="">-- เลือก --</option>
                                            <option value="MALE">ชาย</option>
                                            <option value="FEMALE">หญิง</option>
                                        </select>
                                    </div>

                                    <div className="col-span-full p-4 bg-white/60 backdrop-blur-md rounded-2xl border border-white/80 shadow-xs">
                                        <label className={labelStyle}>วันเดือนปีเกิด (แบบไทย) *</label>
                                        <div className="grid grid-cols-3 gap-3 mt-1">
                                            <select required name="dob_day" value={formData.dob_day} onChange={handleChange} className={inputStyle}>
                                                <option value="">- วันที่ -</option>
                                                {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                                                    <option key={d} value={d}>{d}</option>
                                                ))}
                                            </select>

                                            <select required name="dob_month" value={formData.dob_month} onChange={handleChange} className={inputStyle}>
                                                <option value="">- เดือน -</option>
                                                {[
                                                    'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
                                                    'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
                                                ].map((m, idx) => (
                                                    <option key={idx + 1} value={idx + 1}>{m}</option>
                                                ))}
                                            </select>

                                            <select required name="dob_year" value={formData.dob_year} onChange={handleChange} className={inputStyle}>
                                                <option value="">- พ.ศ. -</option>
                                                {Array.from({ length: 100 }, (_, i) => (new Date().getFullYear() + 543) - i).map((y) => (
                                                    <option key={y} value={y}>{y}</option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>
                                </div>

                                <div className="mt-5 p-4 bg-white/60 backdrop-blur-md rounded-2xl border border-white/80 shadow-xs">
                                    <h4 className="text-sm font-extrabold text-emerald-950 flex items-center gap-2 mb-3">
                                        <Key size={16} className="text-emerald-600" /> ตั้งรหัสผ่าน (อังกฤษ/ตัวเลข)
                                    </h4>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="relative">
                                            <input required type={showPassword ? "text" : "password"} name="password" value={formData.password} onChange={handlePasswordChange} placeholder="รหัสผ่าน (อย่างน้อย 6 ตัว)" className={`${inputStyle} pr-10`} />
                                            <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-3 text-slate-500 hover:text-slate-700">
                                                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                            </button>
                                        </div>
                                        <div className="relative">
                                            <input required type={showConfirmPassword ? "text" : "password"} name="confirm_password" value={formData.confirm_password} onChange={handlePasswordChange} placeholder="ยืนยันรหัสผ่านอีกครั้ง" className={`${inputStyle} pr-10 ${formData.confirm_password && formData.password !== formData.confirm_password ? 'border-red-400 bg-red-50/90' : ''}`} />
                                            <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} className="absolute right-3 top-3 text-slate-500 hover:text-slate-700">
                                                {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                            </button>
                                        </div>
                                    </div>
                                    {formData.confirm_password && formData.password !== formData.confirm_password && (
                                        <p className="text-red-600 text-xs mt-2 font-bold flex items-center gap-1"><XCircle size={14} /> รหัสผ่านไม่ตรงกัน</p>
                                    )}
                                </div>
                            </div>

                            {/* Section 3: ระบบผู้แนะนำ */}
                            <div className="bg-sky-50/70 backdrop-blur-md p-5 rounded-2xl border border-sky-200/80 mt-2 shadow-xs">
                                <label className="flex items-center gap-2 text-sm font-extrabold text-sky-900 mb-1">
                                    <Users size={18} className="text-sky-600" /> 3. ผู้แนะนำการใช้งาน (เพื่อรับสิทธิ์แชร์รายได้ระบบ)
                                </label>
                                <p className="text-xs text-slate-600 mb-4 font-medium">
                                    หากมีผู้ใหญ่บ้านท่านอื่นแนะนำคุณมา กรุณากรอกเบอร์โทรศัพท์ของท่าน เพื่อให้ท่านได้รับสิทธิ์ส่วนแบ่งรายได้
                                </p>

                                <input
                                    type="text"
                                    maxLength="10"
                                    readOnly={isReferrerLocked}
                                    disabled={isReferrerLocked}
                                    className={`${inputStyle} border-sky-300/70 ${
                                        isReferrerLocked ? 'bg-slate-100/90 text-slate-700 cursor-not-allowed' : 'bg-white/90'
                                    }`}
                                    placeholder="08xxxxxxxx (กรอกเฉพาะตัวเลข 10 หลัก)"
                                    value={referrerPhone}
                                    onChange={(e) => {
                                        if (!isReferrerLocked) {
                                            setReferrerPhone(e.target.value.replace(/\D/g, ''));
                                        }
                                    }}
                                />
                                {isReferrerLocked && (
                                    <p className="text-xs text-emerald-700 font-bold mt-1.5">
                                        ฝังเบอร์ผู้แนะนำจากลิงก์เชิญแล้ว (ล็อกอัตโนมัติ แก้ไขไม่ได้)
                                    </p>
                                )}

                                {isCheckingReferrer ? (
                                    <p className="text-xs text-sky-600 mt-2 font-bold flex items-center gap-1"><RefreshCcw size={12} className="animate-spin" /> กำลังค้นหาข้อมูล...</p>
                                ) : referrerInfo && !referrerInfo.notFound ? (
                                    <div className="mt-3 p-4 bg-emerald-50/90 border border-emerald-200 rounded-xl flex items-center gap-3.5 shadow-xs">
                                        {referrerInfo.profile_image ? (
                                            <img
                                                src={referrerInfo.profile_image}
                                                alt={`${referrerInfo.first_name} ${referrerInfo.last_name}`}
                                                className="w-14 h-14 rounded-full object-cover border-2 border-emerald-400 flex-shrink-0 bg-white"
                                            />
                                        ) : (
                                            <div className="w-14 h-14 rounded-full bg-emerald-100 border-2 border-emerald-300 flex items-center justify-center text-emerald-700 font-bold text-lg flex-shrink-0">
                                                {(referrerInfo.first_name || 'ผ').charAt(0)}
                                            </div>
                                        )}

                                        <div className="flex flex-col gap-0.5 min-w-0">
                                            <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                                                <CheckCircle size={14} /> พบข้อมูลผู้แนะนำ
                                            </span>
                                            <span className="text-sm font-extrabold text-slate-800 truncate">
                                                ผู้ใหญ่ {referrerInfo.first_name} {referrerInfo.last_name}
                                                {referrerInfo.nickname ? ` (${referrerInfo.nickname})` : ''}
                                            </span>
                                            <span className="text-xs text-emerald-800 font-medium leading-relaxed">
                                                หมู่ {referrerInfo.village_no || '-'} {referrerInfo.village_name || ''}
                                                {referrerInfo.sub_district ? ` ต.${referrerInfo.sub_district.replace(/^ต\.|^ตำบล/, '').trim()}` : ''}
                                                {referrerInfo.district ? ` อ.${referrerInfo.district.replace(/^อ\.|^อำเภอ/, '').trim()}` : ''}
                                                {referrerInfo.province ? ` จ.${referrerInfo.province.replace(/^จ\.|^จังหวัด/, '').trim()}` : ''}
                                            </span>
                                        </div>
                                    </div>
                                ) : referrerInfo && referrerInfo.notFound ? (
                                    <div className="mt-3 p-3 bg-red-50/90 border border-red-200 rounded-xl">
                                        <span className="text-xs font-bold text-red-600 flex items-center gap-1"><XCircle size={14} /> ไม่พบข้อมูลเบอร์โทรศัพท์นี้ในระบบ</span>
                                    </div>
                                ) : null}
                            </div>

                            <button
                                type="submit"
                                disabled={isSubmitting || (selectedVillage && isVillageRegistered(selectedVillage))}
                                className="w-full py-4 mt-2 bg-gradient-to-r from-emerald-600 via-teal-500 to-sky-500 hover:brightness-110 text-white rounded-2xl font-extrabold flex items-center justify-center gap-2 transition-all shadow-lg shadow-emerald-600/30 active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {isSubmitting ? <Loader2 size={20} className="animate-spin" /> : <Save size={20} />}
                                {isSubmitting ? 'กำลังบันทึกข้อมูล...' : 'สร้างข้อมูลหมู่บ้านและบัญชี'}
                            </button>
                        </form>
                    </div>
                </div>
            </div>

            {/* Modal ยืนยันข้อมูล: ถูกต้อง -> บันทึกแล้วไปหน้า Login / แก้ไข -> กลับไปแก้ */}
            {showConfirmModal && (
                <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-emerald-100">
                        <h3 className="text-lg font-extrabold text-emerald-950 mb-2">ยืนยันข้อมูลการลงทะเบียน</h3>
                        <p className="text-sm text-slate-700 leading-relaxed mb-4">
                            คุณ <strong>{formData.first_name} {formData.last_name}</strong><br />
                            ผู้ใหญ่บ้าน <strong>หมู่ที่ {formData.village_no} {formData.village_name}</strong><br />
                            ต.{formData.sub_district} อ.{formData.district} จ.{formData.province}<br />
                            เบอร์โทรเข้าสู่ระบบ: <strong>{formData.phone_number}</strong>
                        </p>
                        <p className="text-xs font-bold text-amber-700 bg-amber-50 p-3 rounded-xl mb-5">
                            ข้อมูลข้างต้นถูกต้องใช่หรือไม่ครับ?
                        </p>
                        <div className="grid grid-cols-2 gap-3">
                            <button
                                type="button"
                                disabled={isSubmitting}
                                onClick={() => {
                                    setShowConfirmModal(false);
                                    speak('EDIT_AGAIN');
                                }}
                                className="py-3 rounded-2xl border border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-sm"
                            >
                                แก้ไข
                            </button>
                            <button
                                type="button"
                                disabled={isSubmitting}
                                onClick={confirmAndRegister}
                                className="py-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-500 text-white font-extrabold text-sm shadow-lg"
                            >
                                {isSubmitting ? 'กำลังบันทึก...' : 'ถูกต้อง (บันทึก)'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <div className="flex-shrink-0 fixed bottom-0 w-full z-40">
                <BottomNavbar />
            </div>
        </div>
    );
};

export default RegisterVillage;