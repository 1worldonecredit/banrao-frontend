import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useJsApiLoader, GoogleMap, Marker } from '@react-google-maps/api';
import {
  Droplets, MapPin, User, CreditCard, CheckCircle2, Clock,
  Wallet, Banknote, ShieldCheck, Calendar, Receipt, AlertCircle, Lock
} from 'lucide-react';
import TopNavbar from '../components/TopNavbar';
import BottomNavbar from '../components/BottomNavbar';
import DraggableFloatingPill from '../components/DraggableFloatingPill';

const API_URL = import.meta.env.VITE_API_URL || 'https://api.banrao.life';
const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

export default function WaterRequestPage() {
  const navigate = useNavigate();
  const userData = JSON.parse(localStorage.getItem('userData') || '{}');
  const accountId = userData?.account_id || userData?.id;
  const villageId = userData?.village_id;

  const [loading, setLoading] = useState(true);
  const [eligibility, setEligibility] = useState(null);
  const [confirmRequest, setConfirmRequest] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // State สำหรับชำระเงิน
  const [paymentMethod, setPaymentMethod] = useState('WALLET'); // 'WALLET' | 'CASH_ON_SITE'
  const [pin, setPin] = useState('');
  const [paying, setPaying] = useState(false);
  const [slipModal, setSlipModal] = useState(null);

  const { isLoaded } = useJsApiLoader({
    googleMapsApiKey: GOOGLE_MAPS_API_KEY,
    libraries: ['places']
  });

  const loadData = async () => {
    if (!accountId || !villageId) return setLoading(false);
    setLoading(true);
    try {
      const res = await fetch(
        `${API_URL}/api/water/request-eligibility?account_id=${accountId}&village_id=${villageId}`
      );
      const data = await res.json();
      if (data.success) setEligibility(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [accountId, villageId]);

  // ส่งคำขอใช้น้ำใหม่
  const handleSubmitRequest = async () => {
    if (!confirmRequest) return alert('กรุณาติ๊กยืนยัน "ต้องการขอใช้น้ำประปาใหม่" ก่อน');
    const p = eligibility?.profile;
    setSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/api/water/requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          village_id: villageId,
          account_id: accountId,
          member_id: p?.member_id,
          request_type: 'NEW_METER',
          house_no: p?.house_no,
          latitude: p?.latitude,
          longitude: p?.longitude
        })
      });
      const data = await res.json();
      if (data.success) {
        alert('✅ ' + data.message);
        loadData();
      } else {
        alert('❌ ' + data.message);
      }
    } catch (err) {
      alert('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ');
    } finally {
      setSubmitting(false);
    }
  };

  // ชำระเงิน (ตัด Wallet + PIN หรือ เงินสดหน้างาน)
  const handlePay = async (requestId) => {
    if (paymentMethod === 'WALLET' && pin.length !== 6) {
      return alert('กรุณากรอกรหัส PIN 6 หลักเพื่อยืนยันการตัดเงิน Wallet');
    }
    setPaying(true);
    try {
      const res = await fetch(`${API_URL}/api/water/requests/${requestId}/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          account_id: accountId,
          payment_method: paymentMethod,
          pin: paymentMethod === 'WALLET' ? pin : null
        })
      });
      const data = await res.json();
      if (data.success) {
        setSlipModal({
          slip_no: data.slip_no,
          method: paymentMethod,
          amount: eligibility?.latest_request?.quoted_fee,
          install_date: eligibility?.latest_request?.install_date
        });
        setPin('');
        loadData();
      } else {
        alert('❌ ' + data.message);
      }
    } catch (err) {
      alert('ทำรายการไม่สำเร็จ');
    } finally {
      setPaying(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 font-['Prompt',sans-serif]">
        <div className="text-sm font-bold text-slate-500">กำลังโหลดข้อมูลคำขอใช้น้ำประปา...</div>
      </div>
    );
  }

  const profile = eligibility?.profile;
  const req = eligibility?.latest_request;
  const hasCoords = profile?.latitude && profile?.longitude;

  // หากไม่มีสิทธิ์เห็นเมนูนี้ (ไม่มีคณะกรรมการประปา / มีมิเตอร์แล้ว / ติดตั้งเสร็จแล้ว)
  if (!eligibility?.can_show_menu) {
    return (
      <div className="min-h-screen bg-slate-50 font-['Prompt',sans-serif] flex flex-col">
        <TopNavbar userData={userData} />
        <div className="flex-1 flex items-center justify-center p-4 pt-24 pb-24">
          <div className="max-w-md w-full bg-white rounded-3xl p-6 text-center shadow-sm border border-slate-200">
            <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
            <h2 className="text-lg font-extrabold text-slate-800">ไม่สามารถทำรายการคำขอใหม่ได้</h2>
            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
              {eligibility?.already_has_meter || req?.status === 'INSTALLED'
                ? 'ท่านเป็นเจ้าของมิเตอร์น้ำประปาหมู่บ้านเรียบร้อยแล้ว เมนูคำขอใหม่จึงถูกปิดการใช้งานถาวร'
                : 'หมู่บ้านของท่านยังไม่ได้ตั้งคณะกรรมการประปาหมู่บ้านในระบบ'}
            </p>
            <button
              onClick={() => navigate('/dashboard')}
              className="mt-5 px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold"
            >
              กลับหน้าหลัก
            </button>
          </div>
        </div>
        <BottomNavbar />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 font-['Prompt',sans-serif] flex flex-col">
      <TopNavbar userData={userData} />

      <div className="flex-1 px-4 pt-24 pb-28 max-w-2xl mx-auto w-full space-y-4">
        {/* หัวข้อ */}
        <div className="bg-gradient-to-r from-sky-600 to-emerald-600 rounded-3xl p-5 text-white shadow-md flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
            <Droplets className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold m-0">คำขอใช้น้ำประปาหมู่บ้าน</h1>
            <p className="text-xs text-sky-100 m-0 mt-0.5">
              ตรวจสอบข้อมูลส่วนตัว พิกัดบ้าน และยืนยันการขอติดตั้งมิเตอร์น้ำใหม่
            </p>
          </div>
        </div>

        {/* การ์ดข้อมูลผู้ขอ (ดึงอัตโนมัติจากระบบทั้งหมด) */}
        <div className="bg-white rounded-3xl p-5 shadow-sm border border-slate-200 space-y-4">
          <div className="flex items-center gap-4">
            <img
              src={profile?.profile_image || '/profile-img.jpg'}
              alt="โปรไฟล์"
              className="w-16 h-16 rounded-full object-cover border-2 border-emerald-500 shrink-0"
            />
            <div>
              <div className="text-base font-extrabold text-slate-800">
                {profile?.first_name} {profile?.last_name} {profile?.nickname ? `(${profile.nickname})` : ''}
              </div>
              <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5 text-sky-600" />
                เลขบัตร ปชช.: <span className="font-bold text-slate-700">{profile?.citizen_id || '-'}</span>
              </div>
              <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-emerald-600" />
                เบอร์โทร: <span className="font-bold text-slate-700">{profile?.username_phone || '-'}</span>
              </div>
            </div>
          </div>

          <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200 text-xs text-slate-700 leading-relaxed">
            <div className="font-bold text-slate-900 mb-1 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-rose-500" /> ที่อยู่สำหรับติดตั้งมิเตอร์น้ำ
            </div>
            บ้านเลขที่ <b>{profile?.house_no || '-'}</b> หมู่ {profile?.village_no || '-'} {profile?.village_name || ''}{' '}
            ต.{profile?.sub_district || '-'} อ.{profile?.district || '-'} จ.{profile?.province || '-'}
          </div>

          {/* แผนที่ดาวเทียมพิกัดบ้าน */}
          {isLoaded && hasCoords ? (
            <div className="rounded-2xl overflow-hidden border border-slate-200">
              <GoogleMap
                mapContainerStyle={{ width: '100%', height: '220px' }}
                center={{ lat: Number(profile.latitude), lng: Number(profile.longitude) }}
                zoom={18}
                options={{ mapTypeId: 'hybrid', disableDefaultUI: true, zoomControl: true }}
              >
                <Marker position={{ lat: Number(profile.latitude), lng: Number(profile.longitude) }} />
              </GoogleMap>
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
              ยังไม่มีพิกัด GPS ของบ้านเลขที่นี้ในระบบ (คณะกรรมการจะลงพื้นที่ตรวจสอบหน้างาน)
            </div>
          )}
        </div>

        {/* ส่วนจัดการตามสถานะคำขอ */}
        {!req ? (
          /* ยังไม่เคยส่งคำขอ -> แสดง Checkbox เดียว */
          <div className="bg-white rounded-3xl p-5 shadow-sm border border-slate-200 space-y-4">
            <label className="flex items-center gap-3 p-4 rounded-2xl border-2 cursor-pointer transition-all bg-emerald-50/60 border-emerald-400">
              <input
                type="checkbox"
                checked={confirmRequest}
                onChange={(e) => setConfirmRequest(e.target.checked)}
                className="w-5 h-5 accent-emerald-600 cursor-pointer"
              />
              <div>
                <div className="text-sm font-extrabold text-emerald-950">ต้องการขอใช้น้ำประปาใหม่</div>
                <div className="text-[11px] text-emerald-800">
                  ยืนยันข้อมูลและส่งคำขอไปยังคณะกรรมการประปาหมู่บ้านเพื่อแจ้งค่าติดตั้งมิเตอร์
                </div>
              </div>
            </label>

            <button
              type="button"
              disabled={!confirmRequest || submitting}
              onClick={handleSubmitRequest}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-sky-600 disabled:opacity-50 text-white font-extrabold text-sm shadow-md active:scale-[0.99] transition"
            >
              {submitting ? 'กำลังส่งคำขอ...' : 'ยืนยันส่งคำขอใช้น้ำประปาใหม่'}
            </button>
          </div>
        ) : req.status === 'PENDING_QUOTE' ? (
          /* สถานะ: รอคณะกรรมการตอบกลับ */
          <div className="bg-amber-50 rounded-3xl p-5 border border-amber-200 flex items-start gap-3">
            <Clock className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-extrabold text-amber-900">ส่งคำขอแล้ว — รอคณะกรรมการประปาตอบกลับ</div>
              <p className="text-xs text-amber-800 mt-1">
                คณะกรรมการกำลังตรวจสอบพิกัดและจะแจ้งค่าใช้จ่ายการติดตั้งมิเตอร์พร้อมกำหนดวันติดตั้งกลับมาในหน้านี้ครับ
              </p>
            </div>
          </div>
        ) : req.status === 'QUOTED' ? (
          /* สถานะ: แจ้งราคาแล้ว -> เลือกชำระเงิน (Wallet + PIN หรือ เงินสดหน้างาน) */
          <div className="bg-white rounded-3xl p-5 shadow-sm border-2 border-emerald-400 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-extrabold text-emerald-900">ใบแจ้งค่าใช้จ่ายติดตั้งมิเตอร์น้ำ</span>
              <span className="text-xl font-extrabold text-emerald-600">
                ฿{Number(req.quoted_fee).toLocaleString()}
              </span>
            </div>

            <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-xs text-rose-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                <b>หมายเหตุสำคัญ:</b> ค่าใช้จ่ายนี้เป็นค่าติดตั้งมิเตอร์และเชื่อมท่อเมนเท่านั้น{' '}
                <b>ไม่รวมการเดินท่อภายในบ้าน</b> (ผู้ขอใช้น้ำจัดหาช่างเดินท่อภายในเองนอกระบบ)
              </span>
            </div>

            <div className="flex items-center gap-2 text-xs font-bold text-slate-700 bg-sky-50 p-3 rounded-xl border border-sky-200">
              <Calendar className="w-4 h-4 text-sky-600" />
              กำหนดวันติดตั้ง: <span className="text-sky-900">{req.install_date ? new Date(req.install_date).toLocaleDateString('th-TH') : '-'}</span>
            </div>

            {req.committee_note && (
              <div className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl">
                หมายเหตุจากกรรมการ: {req.committee_note}
              </div>
            )}

            {/* เลือกวิธีชำระเงิน */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setPaymentMethod('WALLET')}
                className={`p-3 rounded-2xl border-2 text-left transition ${
                  paymentMethod === 'WALLET' ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200 bg-white'
                }`}
              >
                <Wallet className="w-5 h-5 text-emerald-600 mb-1" />
                <div className="text-xs font-extrabold text-slate-800">จ่ายเลย (ตัด Wallet)</div>
                <div className="text-[10px] text-slate-500">ยืนยัน PIN + ออกสลิปทันที</div>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('CASH_ON_SITE')}
                className={`p-3 rounded-2xl border-2 text-left transition ${
                  paymentMethod === 'CASH_ON_SITE' ? 'border-sky-500 bg-sky-50' : 'border-slate-200 bg-white'
                }`}
              >
                <Banknote className="w-5 h-5 text-sky-600 mb-1" />
                <div className="text-xs font-extrabold text-slate-800">จ่ายเงินสดหน้างาน</div>
                <div className="text-[10px] text-slate-500">ชำระกับช่างวันติดตั้ง</div>
              </button>
            </div>

            {paymentMethod === 'WALLET' && (
              <div>
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5 mb-1.5">
                  <Lock className="w-3.5 h-3.5 text-emerald-600" /> กรอกรหัส PIN 6 หลัก เพื่อยืนยันตัด Wallet
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="ตัวเลข 6 หลัก"
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="w-full p-3 rounded-xl border border-slate-300 text-center tracking-[6px] font-extrabold text-base"
                />
              </div>
            )}

            <button
              type="button"
              disabled={paying}
              onClick={() => handlePay(req.request_id)}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-extrabold text-sm shadow-md"
            >
              {paying
                ? 'กำลังทำรายการ...'
                : paymentMethod === 'WALLET'
                  ? `ยืนยันตัด Wallet ฿${Number(req.quoted_fee).toLocaleString()}`
                  : 'ยืนยันนัดติดตั้ง (จ่ายเงินสดหน้างาน)'}
            </button>
          </div>
        ) : (
          /* สถานะ: ชำระแล้ว / นัดจ่ายหน้างาน -> รอติดตั้ง */
          <div className="bg-emerald-50 rounded-3xl p-5 border border-emerald-200 space-y-2">
            <div className="flex items-center gap-2 text-emerald-900 font-extrabold text-sm">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              {req.status === 'PAID_WALLET' ? 'ชำระเงินผ่าน Wallet เรียบร้อยแล้ว' : 'ยืนยันนัดติดตั้ง (ชำระเงินสดหน้างาน)'}
            </div>
            <div className="text-xs text-emerald-800">เลขที่ใบเสร็จ/อ้างอิง: <b>{req.slip_no}</b></div>
            <div className="text-xs text-emerald-800">
              ยอดค่าติดตั้ง: <b>฿{Number(req.quoted_fee).toLocaleString()}</b> | วันติดตั้ง:{' '}
              <b>{req.install_date ? new Date(req.install_date).toLocaleDateString('th-TH') : '-'}</b>
            </div>
          </div>
        )}
      </div>

      {/* ปุ่มลอยมุมขวาล่าง ลากย้ายได้ แสดงสถานะคำขอ */}
      {req && (
        <DraggableFloatingPill
          icon={<Droplets className="w-4 h-4" />}
          label={
            req.status === 'PENDING_QUOTE'
              ? 'คำขอน้ำ: รอตอบกลับ'
              : req.status === 'QUOTED'
                ? 'แจ้งราคาแล้ว: กดชำระเงิน'
                : 'รอดำเนินการติดตั้ง'
          }
          badgeCount={req.status === 'QUOTED' ? 1 : 0}
          onClick={() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' })}
        />
      )}

      {/* Popup สลิปการชำระเงิน */}
      {slipModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full text-center shadow-2xl space-y-3">
            <Receipt className="w-12 h-12 text-emerald-600 mx-auto" />
            <h3 className="text-lg font-extrabold text-slate-800">บันทึกการทำรายการสำเร็จ</h3>
            <div className="bg-slate-50 rounded-2xl p-4 text-xs text-left space-y-1.5 border border-slate-200">
              <div>เลขที่สลิป: <b>{slipModal.slip_no}</b></div>
              <div>วิธีชำระ: <b>{slipModal.method === 'WALLET' ? 'ตัดยอด Wallet' : 'เงินสดหน้างาน'}</b></div>
              <div>ยอดเงิน: <b>฿{Number(slipModal.amount).toLocaleString()}</b></div>
              <div>วันติดตั้ง: <b>{slipModal.install_date ? new Date(slipModal.install_date).toLocaleDateString('th-TH') : '-'}</b></div>
            </div>
            <button
              onClick={() => setSlipModal(null)}
              className="w-full py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-sm"
            >
              ปิดหน้าต่าง
            </button>
          </div>
        </div>
      )}

      <BottomNavbar />
    </div>
  );
}