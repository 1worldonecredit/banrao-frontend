import React, { useState, useEffect, useCallback } from 'react';
import { useJsApiLoader, GoogleMap, Marker } from '@react-google-maps/api';
import {
  Home, Users, UserPlus, Plus, MapPin, Save, Loader2, X, Edit,
  CheckSquare, Square, Globe, ScanLine, BarChart2, RefreshCcw,
  Building2, BellRing, UserMinus, FileText, Map as MapIcon, ChevronDown, ChevronUp,
  Lock, ShieldCheck, ShieldAlert, AlertTriangle, CalendarClock
} from 'lucide-react';
import TopNavbar from '../components/TopNavbar';
import BottomNavbar from '../components/BottomNavbar';
import PopulationVoiceAssistant from '../components/PopulationVoiceAssistant';
import IdCardScannerModal from '../components/IdCardScannerModal';
import { GOOGLE_MAPS_API_KEY, GOOGLE_MAPS_LIBRARIES } from '../config/googleMaps';
import {
  DOC_TYPE_OPTIONS,
  STAY_CATEGORY_OPTIONS,
  formatThaiCitizenId,
  inspectThaiCitizenId,
  evaluateStayStatus,
} from '../utils/thaiCitizenId';

const RAW_API_URL = import.meta.env.VITE_API_URL || '[https://api.banrao.life](https://api.banrao.life)';
const API_URL = String(RAW_API_URL).trim().replace(/^\[.*\]\((.*)\)$/, '$1').replace(/\/+$/, '');

const thaiMonths = [
  "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
  "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"
];
const currentThaiYear = new Date().getFullYear() + 543;
const years = Array.from({ length: 120 }, (_, i) => currentThaiYear - i);
const days = Array.from({ length: 31 }, (_, i) => i + 1);

const OCCUPANCY_OPTIONS = [
  { value: 'OWNER_OCCUPIED', label: 'บ้านพักอาศัยส่วนตัว (เจ้าของ)', badge: 'บ้านส่วนตัว', color: 'bg-slate-100 text-slate-600' },
  { value: 'RENTED', label: 'บ้านเช่า / ห้องเช่า', badge: 'บ้านเช่า', color: 'bg-amber-100 text-amber-700' },
  { value: 'HOTEL_RESORT', label: 'โรงแรม / รีสอร์ท / ที่พัก', badge: 'โรงแรม/รีสอร์ท', color: 'bg-purple-100 text-purple-700' },
  { value: 'COMMERCIAL', label: 'ร้านค้า / เชิงพาณิชย์', badge: 'ร้านค้า', color: 'bg-sky-100 text-sky-700' },
  { value: 'EMPTY', label: 'บ้านว่าง / ร้าง', badge: 'บ้านว่าง', color: 'bg-rose-100 text-rose-600' },
];

const getOccupancyBadge = (status) =>
  OCCUPANCY_OPTIONS.find((o) => o.value === status) || OCCUPANCY_OPTIONS[0];

const mapContainerStyle = { width: '100%', height: '240px', borderRadius: '12px' };

const ManagePopulation = () => {
  const [households, setHouseholds] = useState([]);
  const [householdMembers, setHouseholdMembers] = useState([]);
  const [selectedHousehold, setSelectedHousehold] = useState(null);
  const [locationContext, setLocationContext] = useState(null);

  const [progress, setProgress] = useState({
    target_houses: 0, actual_houses: 0, target_population: 0, actual_population: 0,
  });
  const [floatingArrivals, setFloatingArrivals] = useState([]);
  const [stayAlerts, setStayAlerts] = useState([]);
  const [isEditingTarget, setIsEditingTarget] = useState(false);
  const [targetInputs, setTargetInputs] = useState({ target_houses: '', target_population: '' });
  const [isSavingTarget, setIsSavingTarget] = useState(false);

  const [showMapPicker, setShowMapPicker] = useState(false);
  const [markerPos, setMarkerPos] = useState(null);
  const [userGps, setUserGps] = useState(null);
  const [isLocating, setIsLocating] = useState(false);

  const { isLoaded: isMapLoaded } = useJsApiLoader({
    id: 'google-map-script',
    googleMapsApiKey: GOOGLE_MAPS_API_KEY,
    libraries: GOOGLE_MAPS_LIBRARIES,
  });

  const [showMemberModal, setShowMemberModal] = useState(false);
  const [showIdScannerModal, setShowIdScannerModal] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const [editingHouseId, setEditingHouseId] = useState(null);

  const [isLoadingHouses, setIsLoadingHouses] = useState(false);
  const [isLoadingMembers, setIsLoadingMembers] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [newHouseholdForm, setNewHouseholdForm] = useState({
    house_no: '', expected_member_count: '', owner_name: '', occupancy_status: 'OWNER_OCCUPIED',
  });
  const [isNoHouseNumber, setIsNoHouseNumber] = useState(false);

  const [memberForm, setMemberForm] = useState({
    doc_type: 'THAI_ID', is_foreigner: false, citizen_id: '', passport_no: '', work_permit_no: '',
    nationality: 'ไทย', stay_category: 'THAI_CITIZEN', stay_permit_expiry_date: '',
    first_name: '', last_name: '', nickname: '', gender: '',
    birth_day: '', birth_month: '', birth_year: '', full_date_of_birth: '',
    status: 'ACTIVE', resident_type: 'REGISTERED', household_status: 'ผู้อาศัย', note: ''
  });

  const currentUser = JSON.parse(localStorage.getItem('userData') || '{}');
  const currentVillageId = currentUser.village_id || currentUser.scope_village_id;
  const currentAccountId = currentUser.account_id || currentUser.id || null;
  const currentUserName = currentUser.nickname || currentUser.first_name || currentUser.full_name || 'ผู้ใช้งาน';

  const fetchUserGps = useCallback(() => {
    if (!navigator.geolocation) return;
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserGps(coords);
        setMarkerPos((prev) => prev || coords);
        setIsLocating(false);
      },
      () => { setIsLocating(false); },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, []);

  useEffect(() => { fetchUserGps(); }, [fetchUserGps]);

  const fetchBriefingAndHouses = useCallback(async (focusHouseId = null) => {
    if (!currentVillageId) return;
    setIsLoadingHouses(true);
    try {
      const qs = currentAccountId ? `?account_id=${encodeURIComponent(currentAccountId)}` : '';
      const res = await fetch(`${API_URL}/api/ai/population-briefing/${currentVillageId}${qs}`);
      const json = await res.json();
      if (json.success && json.data) {
        const { village, households: list, stats, floating_arrivals, stay_alerts } = json.data;
        setLocationContext(village);
        setHouseholds(list || []);
        setFloatingArrivals(floating_arrivals || []);
        setStayAlerts(stay_alerts || []);
        setProgress({
          target_houses: stats.target_houses || 0,
          actual_houses: stats.actual_houses || 0,
          target_population: stats.target_population || 0,
          actual_population: stats.actual_population || 0,
        });
        setTargetInputs({
          target_houses: String(stats.target_houses || ''),
          target_population: String(stats.target_population || ''),
        });
        if (focusHouseId) {
          const target = (list || []).find((h) => String(h.household_id) === String(focusHouseId));
          if (target) setSelectedHousehold(target);
        } else {
          setSelectedHousehold((prev) => (!prev ? prev : (list || []).find((h) => h.household_id === prev.household_id) || prev));
        }
      }
    } catch (error) {
      console.error("Error briefing:", error);
    } finally {
      setIsLoadingHouses(false);
    }
  }, [currentVillageId, currentAccountId]);

  const fetchMembers = useCallback(async (householdId) => {
    if (!householdId) return;
    setIsLoadingMembers(true);
    try {
      const res = await fetch(`${API_URL}/api/ai/household-members/${householdId}`);
      const result = await res.json();
      if (result.success) setHouseholdMembers(result.data);
    } catch (error) {
      console.error("Error members:", error);
    } finally {
      setIsLoadingMembers(false);
    }
  }, []);

  useEffect(() => { fetchBriefingAndHouses(); }, [fetchBriefingAndHouses]);
  useEffect(() => {
    if (selectedHousehold) fetchMembers(selectedHousehold.household_id);
    else setHouseholdMembers([]);
  }, [selectedHousehold, fetchMembers]);

  const handleExternalDataChanged = useCallback(async (focusHouseholdId) => {
    await fetchBriefingAndHouses(focusHouseholdId);
    const targetId = focusHouseholdId || selectedHousehold?.household_id;
    if (targetId) await fetchMembers(targetId);
  }, [fetchBriefingAndHouses, fetchMembers, selectedHousehold]);

  const handleSaveTargets = async (e) => {
    e.preventDefault();
    if (!currentVillageId) return alert('ไม่พบรหัสหมู่บ้าน');
    setIsSavingTarget(true);
    try {
      const res = await fetch(`${API_URL}/api/ai/village-targets/${currentVillageId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          target_houses: parseInt(targetInputs.target_houses || '0', 10),
          target_population: parseInt(targetInputs.target_population || '0', 10),
        }),
      });
      const json = await res.json();
      if (json.success) {
        setIsEditingTarget(false);
        fetchBriefingAndHouses();
        alert('บันทึกเป้าหมายการลงพื้นที่สำเร็จ!');
      } else alert(json.message || 'บันทึกเป้าหมายไม่สำเร็จ');
    } catch { alert('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ'); }
    finally { setIsSavingTarget(false); }
  };

  const handleAddHousehold = async (e) => {
    e.preventDefault();
    const finalHouseNo = isNoHouseNumber ? `ไม่มีเลขที่ (${newHouseholdForm.owner_name})` : newHouseholdForm.house_no;
    const isEmptyHouse = newHouseholdForm.occupancy_status === 'EMPTY';
    if (!finalHouseNo || (!isEmptyHouse && !newHouseholdForm.expected_member_count)) return;

    setIsSaving(true);
    const url = editingHouseId ? `${API_URL}/api/ai/households/${editingHouseId}` : `${API_URL}/api/ai/households`;
    const method = editingHouseId ? 'PUT' : 'POST';
    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          village_id: currentVillageId,
          house_no: finalHouseNo,
          expected_member_count: isEmptyHouse ? 0 : parseInt(newHouseholdForm.expected_member_count || '1', 10),
          occupancy_status: newHouseholdForm.occupancy_status || 'OWNER_OCCUPIED',
          latitude: markerPos?.lat ?? userGps?.lat ?? null,
          longitude: markerPos?.lng ?? userGps?.lng ?? null,
          created_by: currentAccountId,
        }),
      });
      const json = await res.json();
      if (json.success) {
        alert(editingHouseId ? 'แก้ไขข้อมูลบ้านสำเร็จ!' : 'บันทึกข้อมูลบ้านสำเร็จ!');
        const createdId = json.data?.household_id || editingHouseId;
        cancelEditHouse();
        fetchBriefingAndHouses(createdId);
      } else alert(json.message || 'บันทึกไม่สำเร็จ');
    } catch { alert('เชื่อมต่อไม่ได้'); }
    finally { setIsSaving(false); }
  };

  const handleEditHouseClick = (house) => {
    setEditingHouseId(house.household_id);
    const isNoNum = house.house_no.startsWith('ไม่มีเลขที่');
    setIsNoHouseNumber(isNoNum);
    let hNo = house.house_no, oName = '';
    if (isNoNum) {
      const match = house.house_no.match(/\((.*?)\)/);
      if (match) oName = match[1];
      hNo = '';
    }
    setNewHouseholdForm({
      house_no: hNo, owner_name: oName,
      expected_member_count: house.expected_member_count ?? '',
      occupancy_status: house.occupancy_status || 'OWNER_OCCUPIED',
    });
    if (house.latitude && house.longitude) setMarkerPos({ lat: Number(house.latitude), lng: Number(house.longitude) });
  };

  const cancelEditHouse = () => {
    setEditingHouseId(null);
    setNewHouseholdForm({ house_no: '', expected_member_count: '', owner_name: '', occupancy_status: 'OWNER_OCCUPIED' });
    setIsNoHouseNumber(false);
    setShowMapPicker(false);
  };

  const openAddMemberModal = () => {
    setEditingMember(null);
    setMemberForm({
      doc_type: 'THAI_ID', is_foreigner: false, citizen_id: '', passport_no: '', work_permit_no: '',
      nationality: 'ไทย', stay_category: 'THAI_CITIZEN', stay_permit_expiry_date: '',
      first_name: '', last_name: '', nickname: '', gender: '',
      birth_day: '', birth_month: '', birth_year: '', full_date_of_birth: '',
      status: 'ACTIVE', resident_type: 'REGISTERED', household_status: 'ผู้อาศัย', note: ''
    });
    setShowMemberModal(true);
  };

  const openEditMemberModal = (member) => {
    setEditingMember(member);
    let bDay = '', bMonth = '', bYear = '', fullDob = '';
    if (member.date_of_birth) {
      const d = new Date(member.date_of_birth);
      bDay = d.getDate().toString();
      bMonth = (d.getMonth() + 1).toString();
      bYear = (d.getFullYear() + 543).toString();
      fullDob = member.date_of_birth.split('T')[0];
    }
    setMemberForm({
      doc_type: member.doc_type || (member.is_foreigner ? 'PASSPORT' : 'THAI_ID'),
      is_foreigner: Boolean(member.is_foreigner),
      citizen_id: formatThaiCitizenId(member.citizen_id || ''),
      passport_no: member.passport_no || '',
      work_permit_no: member.work_permit_no || '',
      nationality: member.nationality || 'ไทย',
      stay_category: member.stay_category || (member.is_foreigner ? 'TOURIST' : 'THAI_CITIZEN'),
      stay_permit_expiry_date: member.stay_permit_expiry_date ? String(member.stay_permit_expiry_date).split('T')[0] : '',
      first_name: member.first_name || '', last_name: member.last_name || '', nickname: member.nickname || '',
      gender: member.gender || '', birth_day: bDay, birth_month: bMonth, birth_year: bYear, full_date_of_birth: fullDob,
      status: member.status || 'ACTIVE', resident_type: member.resident_type || 'REGISTERED',
      household_status: member.relationship || 'ผู้อาศัย', note: member.note || ''
    });
    setShowMemberModal(true);
  };

  const handleMemberDocTypeChange = (nextDocType) => {
    const info = DOC_TYPE_OPTIONS.find((d) => d.value === nextDocType) || DOC_TYPE_OPTIONS[0];
    const nextForeigner = info.isForeigner;
    let nextStayCat = memberForm.stay_category;
    if (nextDocType === 'THAI_ID') nextStayCat = 'THAI_CITIZEN';
    else if (nextDocType === 'PINK_CARD') nextStayCat = 'PINK_CARD_RESIDENT';
    else if (nextDocType === 'WORK_PERMIT') nextStayCat = 'WORK_MOU';
    else if (nextDocType === 'BORDER_PASS') nextStayCat = 'BORDER_PASS';
    else if (nextStayCat === 'THAI_CITIZEN') nextStayCat = 'TOURIST';

    setMemberForm((prev) => ({
      ...prev,
      doc_type: nextDocType,
      is_foreigner: nextForeigner,
      nationality: nextForeigner ? (prev.nationality === 'ไทย' ? '' : prev.nationality) : 'ไทย',
      stay_category: nextStayCat,
      stay_permit_expiry_date: nextDocType === 'THAI_ID' ? '' : prev.stay_permit_expiry_date,
    }));
  };

  const isCitizenIdLocked = Boolean(editingMember && String(editingMember.citizen_id || '').trim());
  const isPassportLocked = Boolean(editingMember && String(editingMember.passport_no || '').trim());
  const isAnyIdentityLocked = isCitizenIdLocked || isPassportLocked;
  const memberDocInfo = DOC_TYPE_OPTIONS.find((d) => d.value === memberForm.doc_type) || DOC_TYPE_OPTIONS[0];
  const needsMember13Digit = memberDocInfo.uses13Digit || String(memberForm.citizen_id || '').replace(/\D/g, '').length > 0;
  const memberIdInspection = needsMember13Digit ? inspectThaiCitizenId(memberForm.citizen_id) : null;
  const memberStayBadge = memberForm.is_foreigner || memberForm.doc_type !== 'THAI_ID'
    ? evaluateStayStatus(memberForm.stay_permit_expiry_date, memberForm.stay_category)
    : null;

  const handleSaveMember = async (e) => {
    e.preventDefault();
    if (!selectedHousehold) return;

    if (!isCitizenIdLocked && needsMember13Digit && (!memberIdInspection || !memberIdInspection.valid)) {
      alert(`ไม่สามารถบันทึกได้: ${memberIdInspection?.errors?.join(' / ') || 'เลขประจำตัว 13 หลักไม่ถูกต้องตามมาตรฐานไทย'}`);
      return;
    }

    let dob = null;
    if (memberForm.resident_type === 'REGISTERED') {
      if (memberForm.birth_year && memberForm.birth_month && memberForm.birth_day) {
        dob = `${parseInt(memberForm.birth_year, 10) - 543}-${String(memberForm.birth_month).padStart(2, '0')}-${String(memberForm.birth_day).padStart(2, '0')}`;
      }
    } else {
      dob = memberForm.full_date_of_birth || null;
    }

    const payload = {
      ...memberForm,
      citizen_id: String(memberForm.citizen_id || '').replace(/\D/g, '') || null,
      passport_no: String(memberForm.passport_no || '').trim().toUpperCase() || null,
      work_permit_no: String(memberForm.work_permit_no || '').trim().toUpperCase() || null,
      nationality: memberForm.is_foreigner ? memberForm.nationality : 'ไทย',
      stay_permit_expiry_date: memberForm.stay_category === 'THAI_CITIZEN' ? null : (memberForm.stay_permit_expiry_date || null),
      date_of_birth: dob,
      relationship: memberForm.household_status,
      household_id: selectedHousehold.household_id
    };

    setIsSaving(true);
    const url = editingMember ? `${API_URL}/api/ai/household-members/${editingMember.member_id}` : `${API_URL}/api/ai/household-members`;
    const method = editingMember ? 'PUT' : 'POST';
    try {
      const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const result = await res.json();
      if (result.success) {
        alert('บันทึกข้อมูลสมาชิกสำเร็จ!');
        setShowMemberModal(false);
        fetchMembers(selectedHousehold.household_id);
        fetchBriefingAndHouses();
      } else alert(result.message);
    } catch { alert('บันทึกไม่สำเร็จ'); }
    finally { setIsSaving(false); }
  };

  const handleUpdateLivingStatus = async (memberId, nextLivingStatus, fullName) => {
    const labelMap = { LIVING_HERE: 'กลับมาอยู่อาศัยปกติ', MOVED_AWAY: 'ย้ายออก / ไปอยู่ที่อื่น', DECEASED: 'เสียชีวิต' };
    if (!window.confirm(`ยืนยันเปลี่ยนสถานะของคุณ${fullName} เป็น "${labelMap[nextLivingStatus]}" ใช่หรือไม่?`)) return;
    try {
      const res = await fetch(`${API_URL}/api/ai/household-members/${memberId}/living-status`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ living_status: nextLivingStatus }),
      });
      if ((await res.json()).success) {
        fetchMembers(selectedHousehold.household_id);
        fetchBriefingAndHouses();
      }
    } catch { alert('เปลี่ยนสถานะไม่สำเร็จ'); }
  };

  const inputStyle = "w-full p-2.5 border border-slate-200 rounded-lg outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 text-sm bg-slate-50 hover:bg-white text-slate-700 transition-all";
  const labelStyle = "block text-xs font-bold text-slate-500 mb-1.5";
  const loc = locationContext || { village_no: '-', village_name: 'กำลังโหลด...', tambon_name_th: '-', amphure_name_th: '-', province_name_th: '-' };
  const isTargetSet = progress.target_houses > 0 && progress.target_population > 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden', backgroundColor: '#f8fafc' }}>
      <div style={{ flexShrink: 0, zIndex: 40, position: 'sticky', top: 0, width: '100%' }}><TopNavbar /></div>

      <div style={{ flex: '1 1 auto', overflowY: 'auto', padding: '90px 16px 130px 16px', width: '100%' }}>
        <div className="max-w-7xl mx-auto space-y-5">

          {/* === หัวข้อหน้า + ปุ่มสแกนบัตร === */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl shadow-sm border border-slate-200">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-blue-50 flex items-center justify-center border border-blue-100 text-blue-600 shrink-0">
                <Users size={26} />
              </div>
              <div>
                <h1 className="text-xl font-extrabold text-slate-700">จัดการทะเบียนบ้านและข้อมูลประชากร</h1>
                <p className="text-sm font-medium text-blue-600 mt-1 flex items-center gap-1.5">
                  <MapPin size={14} /> หมู่ที่ {loc.village_no} บ้าน{loc.village_name} ต.{loc.tambon_name_th} อ.{loc.amphure_name_th} จ.{loc.province_name_th}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowIdScannerModal(true)}
              className="px-5 py-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-black text-sm flex items-center justify-center gap-2 shadow-md transition-all shrink-0"
            >
              <ScanLine size={19} /> สแกนบัตรไทย / บัตรต่างชาติ (AI)
            </button>
          </div>

          {/* === เป้าหมายการลงพื้นที่หมู่บ้าน === */}
          <div className={`bg-white p-5 rounded-2xl shadow-sm border-l-4 ${isTargetSet ? 'border-l-blue-600 border-slate-200' : 'border-l-amber-500 border-amber-200 bg-amber-50/30'} border flex flex-col md:flex-row justify-between md:items-center gap-4`}>
            <div className="flex items-center gap-3.5">
              <div className={`p-3 rounded-2xl ${isTargetSet ? 'bg-blue-50 text-blue-600' : 'bg-amber-100 text-amber-600'}`}>
                <BarChart2 size={24} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-extrabold text-slate-800 text-base">เป้าหมายการลงพื้นที่หมู่บ้าน</h2>
                  {!isTargetSet && <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-200 text-amber-900">ยังไม่ได้ตั้งเป้าหมาย</span>}
                </div>
                <p className="text-xs text-slate-500 mt-0.5">กำหนดเป้าหมายจำนวนบ้านและประชากรทั้งหมดของหมู่บ้าน (พิมพ์แก้หรือบอกไซรัสตั้งให้ได้เลย)</p>
              </div>
            </div>

            {isEditingTarget ? (
              <form onSubmit={handleSaveTargets} className="flex flex-wrap sm:flex-nowrap items-end gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">เป้า: บ้าน (หลัง)</label>
                  <input required type="number" min="0" className="w-28 p-2 text-sm font-bold border border-slate-300 rounded-lg bg-white" value={targetInputs.target_houses} onChange={(e) => setTargetInputs({ ...targetInputs, target_houses: e.target.value })} />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">เป้า: ประชากร (คน)</label>
                  <input required type="number" min="0" className="w-28 p-2 text-sm font-bold border border-slate-300 rounded-lg bg-white" value={targetInputs.target_population} onChange={(e) => setTargetInputs({ ...targetInputs, target_population: e.target.value })} />
                </div>
                <div className="flex gap-1.5">
                  <button type="submit" disabled={isSavingTarget} className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-xs flex items-center gap-1">
                    {isSavingTarget ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} บันทึก
                  </button>
                  <button type="button" onClick={() => setIsEditingTarget(false)} className="px-3 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg font-bold text-xs">ยกเลิก</button>
                </div>
              </form>
            ) : (
              <div className="flex items-center gap-5 sm:gap-7">
                <div className="text-right">
                  <div className="text-[11px] font-bold text-slate-400">บ้าน / หลังคาเรือน</div>
                  <div className={`text-2xl font-black ${isTargetSet && progress.actual_houses >= progress.target_houses ? 'text-emerald-600' : 'text-amber-600'}`}>
                    {progress.actual_houses} <span className="text-sm text-slate-400 font-bold">/ {progress.target_houses || 0}</span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] font-bold text-slate-400">ประชากรที่อยู่จริง</div>
                  <div className={`text-2xl font-black ${isTargetSet && progress.actual_population >= progress.target_population ? 'text-emerald-600' : 'text-blue-600'}`}>
                    {progress.actual_population} <span className="text-sm text-slate-400 font-bold">/ {progress.target_population || 0}</span>
                  </div>
                </div>
                <button type="button" onClick={() => setIsEditingTarget(true)} className="px-3 py-2 bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-blue-600 rounded-xl font-bold text-xs flex items-center gap-1.5 transition">
                  <Edit size={14} /> ตั้งเป้า
                </button>
              </div>
            )}
          </div>

          {/* === แถบแจ้งเตือนชาวต่างชาติสิทธิ์ใกล้หมด / Overstay === */}
          {stayAlerts.length > 0 && (
            <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 space-y-2">
              <div className="font-black text-sm text-rose-900 flex items-center gap-2">
                <AlertTriangle size={18} className="text-rose-600 shrink-0" />
                แจ้งเตือนสิทธิ์การพำนักชาวต่างชาติ (เกินกำหนด / ใกล้หมดอายุ): {stayAlerts.length} คน
              </div>
              <div className="flex flex-wrap gap-1.5">
                {stayAlerts.map((a) => (
                  <button
                    key={a.member_id}
                    type="button"
                    onClick={() => {
                      const target = households.find((h) => String(h.household_id) === String(a.household_id));
                      if (target) setSelectedHousehold(target);
                    }}
                    className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border transition hover:scale-[1.01] ${
                      a.stay_status?.is_overstay
                        ? 'bg-rose-100 border-rose-300 text-rose-900'
                        : 'bg-amber-100 border-amber-300 text-amber-900'
                    }`}
                  >
                    บ้านเลขที่ {a.house_no} • {a.full_name} ({a.nationality}) — {a.stay_status?.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* === แถบรายงานผู้มาอาศัยแฝงใหม่ (วันนี้/เมื่อวาน) === */}
          {floatingArrivals.length > 0 && (
            <div className="bg-purple-50 border border-purple-200 rounded-2xl p-4 flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-purple-100 text-purple-700 shrink-0"><BellRing size={18} /></div>
              <div>
                <div className="font-black text-sm text-purple-900">รายงานผู้มาอาศัยแฝงเข้าพักใหม่ (วันนี้/เมื่อวาน): {floatingArrivals.length} คน</div>
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {floatingArrivals.slice(0, 6).map((item) => (
                    <span key={item.member_id} className="text-[11px] font-bold bg-white border border-purple-200 text-purple-800 px-2.5 py-1 rounded-lg">
                      [{item.day_label}] {item.first_name} {item.last_name} • {item.place_type_label} เลขที่ {item.house_no}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* === จัดการบ้าน (ซ้าย) + สมาชิก (ขวา) === */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 flex flex-col gap-5">
              <div className={`bg-white p-5 rounded-2xl shadow-sm border transition-colors ${editingHouseId ? 'border-amber-400 bg-amber-50/20' : 'border-slate-200'}`}>
                <div className="flex justify-between items-center mb-4 pb-3 border-b border-slate-100">
                  <h3 className="text-md font-bold text-slate-700 flex items-center gap-2">
                    {editingHouseId ? <Edit size={18} className="text-amber-500" /> : <Home size={18} className="text-blue-500" />}
                    {editingHouseId ? 'แก้ไขข้อมูลบ้าน' : 'เพิ่มข้อมูลบ้าน / ที่พัก'}
                  </h3>
                  {editingHouseId && <button onClick={cancelEditHouse} className="text-xs font-bold text-slate-500 bg-slate-100 px-2 py-1 rounded-md">ยกเลิก</button>}
                </div>

                <form onSubmit={handleAddHousehold} className="flex flex-col gap-3.5">
                  <div>
                    <div className="flex justify-between items-center mb-1.5">
                      <label className="text-xs font-bold text-slate-500">บ้านเลขที่ *</label>
                      <label className="flex items-center gap-1.5 cursor-pointer group">
                        <input type="checkbox" className="hidden" checked={isNoHouseNumber} onChange={() => { setIsNoHouseNumber(!isNoHouseNumber); setNewHouseholdForm({ ...newHouseholdForm, house_no: '', owner_name: '' }); }} />
                        {isNoHouseNumber ? <CheckSquare size={14} className="text-blue-600" /> : <Square size={14} className="text-slate-300" />}
                        <span className="text-[11px] font-bold text-slate-500">ไม่มีเลขที่</span>
                      </label>
                    </div>
                    {isNoHouseNumber ? (
                      <div className="space-y-2">
                        <input disabled type="text" className={`${inputStyle} opacity-50 bg-slate-100`} value="ไม่มีเลขที่" />
                        <input required type="text" className={inputStyle} placeholder="ระบุชื่อเจ้าของบ้าน/ชื่อที่พัก" value={newHouseholdForm.owner_name} onChange={e => setNewHouseholdForm({ ...newHouseholdForm, owner_name: e.target.value })} />
                      </div>
                    ) : (
                      <input required type="text" className={inputStyle} placeholder="เช่น 123/4" value={newHouseholdForm.house_no} onChange={e => setNewHouseholdForm({ ...newHouseholdForm, house_no: e.target.value })} />
                    )}
                  </div>

                  <div>
                    <label className={labelStyle}>ประเภทที่อยู่อาศัย / สถานะการใช้สอย *</label>
                    <select className={inputStyle} value={newHouseholdForm.occupancy_status} onChange={(e) => setNewHouseholdForm({ ...newHouseholdForm, occupancy_status: e.target.value })}>
                      {OCCUPANCY_OPTIONS.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                    </select>
                  </div>

                  {newHouseholdForm.occupancy_status !== 'EMPTY' && (
                    <div>
                      <label className={labelStyle}>จำนวนคนตามทะเบียนบ้าน / ห้องพัก *</label>
                      <input required type="number" min="1" className={inputStyle} value={newHouseholdForm.expected_member_count} onChange={e => setNewHouseholdForm({ ...newHouseholdForm, expected_member_count: e.target.value })} />
                    </div>
                  )}

                  <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50/70">
                    <button type="button" onClick={() => setShowMapPicker(!showMapPicker)} className="w-full px-3 py-2.5 flex items-center justify-between text-xs font-bold text-blue-700 hover:bg-blue-50/60 transition">
                      <span className="flex items-center gap-1.5"><MapIcon size={14} /> ปักหมุดพิกัด GPS {markerPos ? '(มีพิกัดแล้ว)' : '(ไม่บังคับ)'}</span>
                      {showMapPicker ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                    </button>
                    {showMapPicker && (
                      <div className="p-2.5 border-t border-slate-200 space-y-2">
                        <div className="flex justify-between items-center text-[11px] text-slate-500">
                          <span>คลิกบนแผนที่หรือลากหมุดได้</span>
                          <button type="button" onClick={fetchUserGps} className="font-bold text-blue-600 flex items-center gap-1">
                            <RefreshCcw size={12} className={isLocating ? 'animate-spin' : ''} /> ดึง GPS
                          </button>
                        </div>
                        {isMapLoaded ? (
                          <GoogleMap mapContainerStyle={mapContainerStyle} center={markerPos || userGps || { lat: 16.419, lng: 101.156 }} zoom={17} onClick={(e) => setMarkerPos({ lat: e.latLng.lat(), lng: e.latLng.lng() })} options={{ mapTypeId: 'hybrid', streetViewControl: false }}>
                            {markerPos && <Marker position={markerPos} draggable onDragEnd={(e) => setMarkerPos({ lat: e.latLng.lat(), lng: e.latLng.lng() })} />}
                          </GoogleMap>
                        ) : <div className="text-center py-6 text-xs text-slate-400">กำลังโหลดแผนที่...</div>}
                      </div>
                    )}
                  </div>

                  <button disabled={isSaving} type="submit" className={`w-full py-3 text-white rounded-xl font-bold flex items-center justify-center gap-2 mt-1 shadow-sm transition-all ${editingHouseId ? 'bg-amber-500 hover:bg-amber-600' : 'bg-blue-600 hover:bg-blue-700'}`}>
                    {editingHouseId ? <Save size={18} /> : <Plus size={18} />}
                    {editingHouseId ? 'บันทึกการแก้ไขบ้าน' : 'สร้างข้อมูลบ้าน'}
                  </button>
                </form>
              </div>

              <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 flex-1 flex flex-col">
                <h3 className="text-md font-bold text-slate-700 mb-4 flex items-center gap-2 pb-3 border-b border-slate-100">
                  <Building2 size={18} className="text-slate-400" /> รายการบ้าน ({households.length})
                </h3>
                <div className="flex flex-col gap-2.5 overflow-y-auto flex-1 custom-scrollbar max-h-[380px]">
                  {isLoadingHouses && households.length === 0 ? (
                    <div className="text-center py-6 text-xs text-slate-400">กำลังโหลดรายการบ้าน...</div>
                  ) : households.map(h => {
                    const cCount = Number(h.current_count || 0);
                    const eCount = Number(h.expected_member_count || 0);
                    const isSelect = selectedHousehold?.household_id === h.household_id;
                    const occInfo = getOccupancyBadge(h.occupancy_status);
                    return (
                      <div key={h.household_id} className={`relative w-full p-4 rounded-xl border text-left transition-all ${isSelect ? 'border-blue-500 bg-blue-50/50 shadow-sm' : 'border-slate-100 hover:border-blue-200 hover:bg-slate-50'}`}>
                        {!editingHouseId && (
                          <button onClick={(e) => { e.stopPropagation(); handleEditHouseClick(h); }} className="absolute top-3 right-3 p-1.5 text-slate-400 hover:text-amber-500 hover:bg-amber-50 rounded-lg">
                            <Edit size={14} />
                          </button>
                        )}
                        <div className="cursor-pointer" onClick={() => setSelectedHousehold(h)}>
                          <div className="font-bold text-slate-700 text-[15px] pr-6 flex items-center flex-wrap gap-1.5">
                            <span>บ้านเลขที่ {h.house_no}</span>
                            {h.occupancy_status && h.occupancy_status !== 'OWNER_OCCUPIED' && (
                              <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${occInfo.color}`}>{occInfo.badge}</span>
                            )}
                          </div>
                          <div className="text-[11px] font-semibold text-slate-500 mt-1.5 flex justify-between">
                            <span>ประชากรอยู่จริง:</span>
                            <span className={cCount >= eCount ? 'text-emerald-600 font-bold' : 'text-amber-600 font-bold'}>{cCount} / {eCount}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* ตารางสมาชิกในบ้าน */}
            <div className="lg:col-span-8">
              {!selectedHousehold ? (
                <div className="bg-white h-full rounded-2xl border border-slate-200 border-dashed flex flex-col items-center justify-center p-10 text-slate-400 min-h-[420px] gap-4 text-center">
                  <h2 className="text-xl font-bold text-slate-500">เลือกรายการบ้านด้านซ้าย คุยกับไซรัส หรือสแกนบัตรได้เลย</h2>
                  <button type="button" onClick={() => setShowIdScannerModal(true)} className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center gap-2 shadow-sm">
                    <ScanLine size={17} /> เริ่มสแกนบัตรทันที
                  </button>
                </div>
              ) : (
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 h-full flex flex-col min-h-[420px]">
                  <div className="flex flex-wrap justify-between items-center gap-2 mb-4 pb-4 border-b border-slate-100">
                    <h2 className="text-xl font-black text-slate-700 flex items-center gap-2">
                      บ้านเลขที่ <span className="text-blue-600">{selectedHousehold.house_no}</span>
                      <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${getOccupancyBadge(selectedHousehold.occupancy_status).color}`}>
                        {getOccupancyBadge(selectedHousehold.occupancy_status).badge}
                      </span>
                    </h2>
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => setShowIdScannerModal(true)} className="px-4 py-2.5 bg-emerald-600 text-white text-sm rounded-xl font-bold hover:bg-emerald-700 flex items-center gap-1.5 shadow-sm">
                        <ScanLine size={16} /> สแกนบัตรเข้าบ้านนี้
                      </button>
                      <button type="button" onClick={openAddMemberModal} className="px-4 py-2.5 bg-blue-600 text-white text-sm rounded-xl font-bold hover:bg-blue-700 flex items-center gap-1.5 shadow-sm">
                        <UserPlus size={16} /> พิมพ์เพิ่มเอง
                      </button>
                    </div>
                  </div>

                  {isLoadingMembers ? (
                    <div className="flex-1 flex items-center justify-center text-slate-400 py-10 text-sm">
                      <Loader2 size={20} className="animate-spin mr-2" /> กำลังโหลดรายชื่อสมาชิก...
                    </div>
                  ) : householdMembers.length === 0 ? (
                    <div className="flex-1 flex items-center justify-center flex-col text-slate-400 py-10">
                      <Users size={40} className="mb-3 opacity-20" />
                      <p className="font-medium text-sm">ยังไม่มีสมาชิกในบ้านนี้</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm text-left whitespace-nowrap">
                        <thead className="bg-slate-50/80 text-slate-600">
                          <tr>
                            <th className="px-3.5 py-3.5 border-b border-slate-100 font-bold rounded-tl-lg">ชื่อ-สกุล</th>
                            <th className="px-3.5 py-3.5 border-b border-slate-100 font-bold">บัตร / ประเภทบุคคล</th>
                            <th className="px-3.5 py-3.5 border-b border-slate-100 font-bold">สิทธิ์พำนัก / Overstay</th>
                            <th className="px-3.5 py-3.5 border-b border-slate-100 font-bold text-center">สถานะอยู่</th>
                            <th className="px-3.5 py-3.5 border-b border-slate-100 font-bold text-center rounded-tr-lg">จัดการ</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                          {householdMembers.map((person) => {
                            const isDeceased = person.living_status === 'DECEASED';
                            const isInactive = person.status !== 'ACTIVE' || person.living_status === 'MOVED_AWAY' || isDeceased;
                            const isReg = person.resident_type === 'REGISTERED';
                            const fullName = `${person.first_name || ''} ${person.last_name || ''}`.trim();
                            const st = person.stay_status || {};

                            return (
                              <tr key={person.member_id} className={`hover:bg-slate-50/50 transition-colors ${isInactive ? 'opacity-60' : ''}`}>
                                <td className="px-3.5 py-3 text-slate-700">
                                  <div className="font-bold flex items-center gap-1.5">
                                    {person.is_foreigner && <Globe size={12} className="text-amber-500" title="ชาวต่างชาติ" />}
                                    {person.first_name} {person.last_name} {person.nickname && `(${person.nickname})`}
                                  </div>
                                  <div className="text-[11px] text-slate-400 font-medium mt-0.5">
                                    {person.relationship || (person.is_head_of_household ? 'เจ้าบ้าน' : 'ผู้อาศัย')} • {isReg ? 'ในทะเบียนบ้าน' : 'ผู้อาศัยแฝง'}
                                  </div>
                                </td>
                                <td className="px-3.5 py-3">
                                  <div className="space-y-0.5">
                                    {person.citizen_id && (
                                      <div className="font-mono text-slate-600 text-xs tracking-wider flex items-center gap-1 font-semibold">
                                        <Lock size={10} className="text-slate-300" />
                                        {formatThaiCitizenId(person.citizen_id)}
                                      </div>
                                    )}
                                    {person.passport_no && (
                                      <div className="font-mono text-slate-600 text-[11px] font-semibold">PP: {person.passport_no}</div>
                                    )}
                                    {person.work_permit_no && (
                                      <div className="font-mono text-indigo-600 text-[10px] font-bold">WP: {person.work_permit_no}</div>
                                    )}
                                    <div className="text-[10px] font-bold text-slate-500">
                                      {person.doc_type_label || 'บัตรประชาชนไทย'} {person.is_foreigner && person.nationality ? `(${person.nationality})` : ''}
                                    </div>
                                  </div>
                                </td>
                                <td className="px-3.5 py-3">
                                  <div className="space-y-1">
                                    <div className="text-[11px] font-bold text-slate-600">
                                      {person.stay_category_label || 'สัญชาติไทย'}
                                    </div>
                                    {st.code && st.code !== 'THAI_CITIZEN' && (
                                      <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-black ${
                                        st.is_overstay
                                          ? 'bg-rose-100 text-rose-700 border border-rose-300'
                                          : st.is_expiring_soon
                                          ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                          : st.code === 'VALID'
                                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                          : 'bg-slate-100 text-slate-500'
                                      }`}>
                                        {st.label}
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="px-3.5 py-3 text-center">
                                  <span
                                    onClick={() => handleUpdateLivingStatus(person.member_id, isInactive ? 'LIVING_HERE' : 'MOVED_AWAY', fullName)}
                                    className={`px-2.5 py-1 rounded-md text-[10px] font-extrabold cursor-pointer ${
                                      isDeceased ? 'bg-rose-100 text-rose-700' : isInactive ? 'bg-amber-100 text-amber-700' : 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                                    }`}
                                  >
                                    {isDeceased ? 'เสียชีวิต' : isInactive ? 'ย้ายออกแล้ว' : 'อยู่จริง'}
                                  </span>
                                </td>
                                <td className="px-3.5 py-3 text-center">
                                  <div className="flex justify-center items-center gap-1.5">
                                    <button onClick={() => openEditMemberModal(person)} title="แก้ไข / ต่ออายุสิทธิ์พำนัก" className="text-blue-600 hover:text-blue-800 p-1.5 bg-blue-50 rounded-lg"><Edit size={14} /></button>
                                    {!isInactive && (
                                      <>
                                        <button onClick={() => handleUpdateLivingStatus(person.member_id, 'MOVED_AWAY', fullName)} title="แจ้งย้ายออก" className="text-amber-600 hover:text-amber-800 p-1.5 bg-amber-50 rounded-lg"><UserMinus size={14} /></button>
                                        <button onClick={() => handleUpdateLivingStatus(person.member_id, 'DECEASED', fullName)} title="แจ้งเสียชีวิต" className="text-rose-600 hover:text-rose-800 p-1.5 bg-rose-50 rounded-lg"><FileText size={14} /></button>
                                      </>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <PopulationVoiceAssistant
        villageId={currentVillageId}
        accountId={currentAccountId}
        userName={currentUserName}
        selectedHousehold={selectedHousehold}
        currentGps={markerPos || userGps}
        onDataChanged={handleExternalDataChanged}
        onOpenIdScanner={() => setShowIdScannerModal(true)}
      />

      <IdCardScannerModal
        isOpen={showIdScannerModal}
        onClose={() => setShowIdScannerModal(false)}
        villageId={currentVillageId}
        accountId={currentAccountId}
        currentGps={markerPos || userGps}
        households={households}
        selectedHousehold={selectedHousehold}
        onSavedSuccess={handleExternalDataChanged}
      />

      <div style={{ flexShrink: 0, position: 'fixed', bottom: 0, width: '100%', zIndex: 40 }}><BottomNavbar /></div>

      {/* Modal เพิ่ม/แก้ไขสมาชิก — ครบทุกประเภทบัตร + สิทธิ์พำนัก/Overstay + ล็อกเลขบัตรถาวร */}
      {showMemberModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-[100] flex justify-center items-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col border border-slate-100">
            <div className="px-6 py-5 border-b border-slate-100 flex justify-between items-center bg-white">
              <h2 className="font-extrabold text-lg text-slate-800 flex items-center gap-2">
                <UserPlus size={20} className="text-blue-600" /> {editingMember ? 'แก้ไขข้อมูลประชากร / ต่ออายุสิทธิ์' : 'เพิ่มสมาชิกใหม่'}
              </h2>
              <button onClick={() => setShowMemberModal(false)} className="text-slate-400 hover:text-slate-600 p-1 bg-slate-50 rounded-full"><X size={20} /></button>
            </div>

            <form onSubmit={handleSaveMember} className="p-6 overflow-y-auto max-h-[76vh] custom-scrollbar bg-slate-50/50 space-y-4">
              <div className="flex bg-slate-100/70 p-1 rounded-xl">
                <button type="button" onClick={() => setMemberForm({ ...memberForm, resident_type: 'REGISTERED', household_status: 'ผู้อาศัย' })} className={`flex-1 py-2.5 text-sm font-bold rounded-lg transition-all ${memberForm.resident_type === 'REGISTERED' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500'}`}>
                  มีชื่อในทะเบียนบ้าน
                </button>
                <button type="button" onClick={() => setMemberForm({ ...memberForm, resident_type: 'NON_REGISTERED', household_status: 'เช่ารายเดือน' })} className={`flex-1 py-2.5 text-sm font-bold rounded-lg transition-all ${memberForm.resident_type === 'NON_REGISTERED' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500'}`}>
                  ผู้อยู่อาศัยแฝง (ไม่มีชื่อในทะเบียน)
                </button>
              </div>

              {/* ประเภทบัตร / เอกสารประจำตัว */}
              <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm space-y-4">
                <div>
                  <label className={labelStyle}>
                    ประเภทประชาชน / ประเภทบัตร * {isAnyIdentityLocked && <span className="text-amber-600">(เลขประจำตัวถูกล็อกถาวร)</span>}
                  </label>
                  <select
                    disabled={isAnyIdentityLocked}
                    className={`${inputStyle} ${isAnyIdentityLocked ? 'bg-slate-100 text-slate-500 cursor-not-allowed' : ''}`}
                    value={memberForm.doc_type}
                    onChange={(e) => handleMemberDocTypeChange(e.target.value)}
                  >
                    {DOC_TYPE_OPTIONS.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                  </select>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(memberDocInfo.uses13Digit || memberForm.doc_type === 'WORK_PERMIT' || memberForm.citizen_id) && (
                    <div className="md:col-span-2 space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-slate-500">เลขประจำตัว 13 หลัก {memberDocInfo.uses13Digit ? '*' : '(ถ้ามี)'}</label>
                        {isCitizenIdLocked && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-black px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                            <Lock size={11} /> ล็อกถาวร แก้ไขไม่ได้
                          </span>
                        )}
                      </div>
                      <input
                        required={memberDocInfo.uses13Digit}
                        disabled={isCitizenIdLocked}
                        type="text"
                        maxLength="17"
                        className={`${inputStyle} font-mono tracking-widest font-bold ${
                          isCitizenIdLocked
                            ? 'bg-slate-100 text-slate-500 cursor-not-allowed'
                            : memberIdInspection?.complete
                            ? memberIdInspection.valid ? 'border-emerald-400 bg-emerald-50/30' : 'border-rose-400 bg-rose-50/30'
                            : ''
                        }`}
                        placeholder="x-xxxx-xxxxx-xx-x"
                        value={memberForm.citizen_id}
                        onChange={e => setMemberForm({ ...memberForm, citizen_id: formatThaiCitizenId(e.target.value) })}
                      />
                      {memberIdInspection && (
                        <div className={`p-3 rounded-xl border text-[11px] space-y-1.5 ${memberIdInspection.valid ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900' : 'bg-rose-50/80 border-rose-200 text-rose-900'}`}>
                          <div className="font-black flex items-center gap-1.5">
                            {memberIdInspection.valid ? (
                              <><ShieldCheck size={15} className="text-emerald-600 shrink-0" /><span>ผ่านมาตรฐานกรมการปกครองครบ 5 ชุดและสูตร Mod 11</span></>
                            ) : (
                              <><ShieldAlert size={15} className="text-rose-600 shrink-0" /><span>ไม่ผ่านมาตรฐาน: {memberIdInspection.errors.join(' • ')}</span></>
                            )}
                          </div>
                          {memberIdInspection.breakdown && (
                            <div className="grid grid-cols-1 gap-1 pt-1 border-t border-black/5">
                              {memberIdInspection.breakdown.map((row, idx) => (
                                <div key={idx} className="flex justify-between gap-2">
                                  <span className="font-bold opacity-80 shrink-0">{row.label}:</span>
                                  <span className={`text-right font-semibold ${row.ok ? '' : 'text-rose-700 font-black'}`}>{row.value}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {memberForm.is_foreigner && (
                    <>
                      <div>
                        <label className={labelStyle}>
                          เลขพาสปอร์ต / บัตรผ่านแดน / CI {isPassportLocked && <span className="text-amber-600">(ล็อกถาวร)</span>}
                        </label>
                        <input
                          required={!memberDocInfo.uses13Digit && !memberForm.work_permit_no}
                          disabled={isPassportLocked}
                          type="text"
                          className={`${inputStyle} font-mono font-bold ${isPassportLocked ? 'bg-slate-100 text-slate-500 cursor-not-allowed' : ''}`}
                          placeholder="เช่น AB1234567"
                          value={memberForm.passport_no}
                          onChange={e => setMemberForm({ ...memberForm, passport_no: e.target.value.toUpperCase() })}
                        />
                      </div>
                      <div>
                        <label className={labelStyle}>เลขใบอนุญาตทำงาน (Work Permit)</label>
                        <input type="text" className={`${inputStyle} font-mono font-bold`} placeholder="(ถ้ามี)" value={memberForm.work_permit_no} onChange={e => setMemberForm({ ...memberForm, work_permit_no: e.target.value.toUpperCase() })} />
                      </div>
                      <div>
                        <label className={labelStyle}>สัญชาติ *</label>
                        <input required type="text" className={inputStyle} placeholder="เช่น เมียนมา, ลาว, กัมพูชา" value={memberForm.nationality} onChange={e => setMemberForm({ ...memberForm, nationality: e.target.value })} />
                      </div>
                      <div>
                        <label className={labelStyle}>ประเภทการมาอยู่ในไทย *</label>
                        <select className={inputStyle} value={memberForm.stay_category} onChange={e => setMemberForm({ ...memberForm, stay_category: e.target.value })}>
                          {STAY_CATEGORY_OPTIONS.filter((o) => o.value !== 'THAI_CITIZEN').map((opt) => (
                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                          ))}
                        </select>
                      </div>
                      <div className="md:col-span-2 bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                            <CalendarClock size={14} className="text-blue-600" /> วันสิ้นสุดสิทธิ์การพำนัก / วันหมดอายุวีซ่า-บัตร (อัปเดตได้เมื่อต่ออายุ)
                          </label>
                          {memberStayBadge && (
                            <span className={`text-[11px] font-black px-2.5 py-0.5 rounded-full ${memberStayBadge.color}`}>
                              {memberStayBadge.label}
                            </span>
                          )}
                        </div>
                        <input type="date" className={inputStyle} value={memberForm.stay_permit_expiry_date} onChange={e => setMemberForm({ ...memberForm, stay_permit_expiry_date: e.target.value })} />
                      </div>
                    </>
                  )}

                  <div><label className={labelStyle}>ชื่อจริง *</label><input required type="text" className={inputStyle} value={memberForm.first_name} onChange={e => setMemberForm({ ...memberForm, first_name: e.target.value })} /></div>
                  <div><label className={labelStyle}>นามสกุล *</label><input required type="text" className={inputStyle} value={memberForm.last_name} onChange={e => setMemberForm({ ...memberForm, last_name: e.target.value })} /></div>
                  <div><label className={labelStyle}>ชื่อเล่น</label><input type="text" className={inputStyle} value={memberForm.nickname} onChange={e => setMemberForm({ ...memberForm, nickname: e.target.value })} /></div>
                  <div>
                    <label className={labelStyle}>เพศ *</label>
                    <select required className={inputStyle} value={memberForm.gender} onChange={e => setMemberForm({ ...memberForm, gender: e.target.value })}>
                      <option value="">-- เลือก --</option><option value="MALE">ชาย</option><option value="FEMALE">หญิง</option><option value="OTHER">LGBTQ</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {memberForm.resident_type === 'REGISTERED' ? (
                    <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-3 gap-3 bg-slate-50/50 p-3.5 rounded-xl border border-slate-100">
                      <div className="md:col-span-3"><label className={labelStyle}>วันเดือนปีเกิด (พ.ศ.)</label></div>
                      <select className={inputStyle} value={memberForm.birth_day} onChange={e => setMemberForm({ ...memberForm, birth_day: e.target.value })}>
                        <option value="">- วันที่ -</option>{days.map(d => <option key={d} value={d}>{d}</option>)}
                      </select>
                      <select className={inputStyle} value={memberForm.birth_month} onChange={e => setMemberForm({ ...memberForm, birth_month: e.target.value })}>
                        <option value="">- เดือน -</option>{thaiMonths.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
                      </select>
                      <select className={inputStyle} value={memberForm.birth_year} onChange={e => setMemberForm({ ...memberForm, birth_year: e.target.value })}>
                        <option value="">- พ.ศ. -</option>{years.map(y => <option key={y} value={y}>{y}</option>)}
                      </select>
                    </div>
                  ) : (
                    <div className="md:col-span-2">
                      <label className={labelStyle}>วันเดือนปีเกิด (ค.ศ.)</label>
                      <input type="date" className={inputStyle} value={memberForm.full_date_of_birth} onChange={e => setMemberForm({ ...memberForm, full_date_of_birth: e.target.value })} />
                    </div>
                  )}

                  <div>
                    <label className={labelStyle}>สถานะในครอบครัว / การอยู่อาศัย</label>
                    <select className={inputStyle} value={memberForm.household_status} onChange={e => setMemberForm({ ...memberForm, household_status: e.target.value })}>
                      {memberForm.resident_type === 'REGISTERED' ? (
                        <><option value="เจ้าบ้าน">เจ้าบ้าน</option><option value="ผู้อาศัย">ผู้อาศัย</option></>
                      ) : (
                        <><option value="ญาติ">ญาติ</option><option value="เช่ารายเดือน">เช่ารายเดือน</option><option value="เช่ารายวัน">เช่ารายวัน</option><option value="ผู้เข้าพักโรงแรม/รีสอร์ท">ผู้เข้าพักโรงแรม/รีสอร์ท</option><option value="พนักงาน/ลูกจ้าง">พนักงาน/ลูกจ้าง</option><option value="คนงาน">คนงาน</option><option value="อื่นๆ">อื่นๆ</option></>
                      )}
                    </select>
                  </div>

                  <div>
                    <label className={labelStyle}>สถานะปัจจุบัน</label>
                    <select className={inputStyle} value={memberForm.status} onChange={e => setMemberForm({ ...memberForm, status: e.target.value })}>
                      <option value="ACTIVE">ปัจจุบันอยู่</option>
                      <option value="INACTIVE">ไปอยู่ที่อื่น / ย้ายออกแล้ว</option>
                    </select>
                  </div>

                  <div className="md:col-span-2">
                    <label className={labelStyle}>โน้ต / รายละเอียดเพิ่มเติม</label>
                    <textarea className={`${inputStyle} resize-none h-20`} placeholder="พิมพ์รายละเอียดเพิ่มเติม..." value={memberForm.note} onChange={e => setMemberForm({ ...memberForm, note: e.target.value })}></textarea>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button type="button" onClick={() => setShowMemberModal(false)} className="px-6 py-2.5 text-slate-500 font-bold hover:bg-slate-200/50 rounded-xl">ยกเลิก</button>
                <button
                  type="submit"
                  disabled={isSaving || (!isCitizenIdLocked && needsMember13Digit && !memberIdInspection?.valid)}
                  className="px-6 py-2.5 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2 shadow-sm"
                >
                  {isSaving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />} บันทึกข้อมูลประชากร
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ManagePopulation;
