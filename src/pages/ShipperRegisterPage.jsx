import React, { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Truck,
  Volume2,
  VolumeX,
  Search,
  Upload,
  CheckCircle2,
  AlertTriangle,
  CreditCard,
  ArrowRight,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { compressImageToBlob, uploadToR2 } from "../utils/uploadToR2";

const API_BASE = import.meta.env.VITE_API_URL || "https://api.banrao.life";

const LICENSE_TYPES = [
  { value: "PERSONAL", label: "ใบขับขี่ส่วนบุคคล" },
  { value: "PUBLIC", label: "ใบขับขี่สาธารณะ" },
  { value: "T2", label: "ใบขับขี่ ท.2" },
  { value: "T3", label: "ใบขับขี่ ท.3" },
  { value: "T4", label: "ใบขับขี่ ท.4" },
];

const VEHICLE_TYPES = [
  { value: "MOTORCYCLE", label: "รถจักรยานยนต์ (ส่งอาหาร/พัสดุ)" },
  { value: "SEDAN", label: "รถเก๋ง (รับส่งผู้โดยสาร)" },
  { value: "SUV", label: "รถ SUV (รับส่งผู้โดยสาร)" },
  { value: "VAN_VIP", label: "รถตู้ VIP" },
  { value: "VAN_10", label: "รถตู้ 10 ที่นั่ง" },
  { value: "PICKUP", label: "รถกระบะ (ย้ายของ/ส่งสินค้า)" },
  { value: "PICKUP_BOX", label: "รถกระบะตู้ทึบ" },
  { value: "TRUCK_6W", label: "รถบรรทุก 6 ล้อ" },
  { value: "TRUCK_10W", label: "รถบรรทุก 10 ล้อ" },
  { value: "TRAILER", label: "รถบรรทุกเทรลเลอร์" },
];

const VEHICLE_BRANDS = [
  "Honda", "Yamaha", "Suzuki", "Kawasaki", "Vespa",
  "Toyota", "Isuzu", "Mitsubishi", "Ford", "Nissan",
  "Mazda", "MG", "BYD", "Hino", "Fuso", "Scania", "Volvo", "อื่นๆ",
];

const REG_TYPES = [
  "รถยนต์นั่งส่วนบุคคลไม่เกิน 7 คน (รย.1)",
  "รถยนต์นั่งส่วนบุคคลเกิน 7 คน (รย.2)",
  "รถยนต์บรรทุกส่วนบุคคล (รย.3)",
  "รถจักรยานยนต์ส่วนบุคคล (รย.12)",
  "รถจักรยานยนต์สาธารณะ (รย.17)",
  "รถยนต์รับจ้าง / สาธารณะ",
  "รถบรรทุกไม่ประจำทาง (ป้ายเหลือง/ท.)",
];

export default function ShipperRegisterPage() {
  const navigate = useNavigate();
  const userData = JSON.parse(localStorage.getItem("userData") || "{}");
  const accountId = userData.account_id || userData.id || "";

  const [loading, setLoading] = useState(true);
  const [shipper, setShipper] = useState(null);
  const [settings, setSettings] = useState({ registration_fee: 3500, annual_renewal_fee: 500 });
  const [voiceGuides, setVoiceGuides] = useState({});
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [step, setStep] = useState(1); // 1=ข้อมูลบุคคล, 2=ใบขับขี่, 3=รถและภาพ4ด้าน, 4=ภาษีและพ.ร.บ.

  const [uploadingField, setUploadingField] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [paying, setPaying] = useState(false);
  const [shippingAddress, setShippingAddress] = useState("");

  const [form, setForm] = useState({
    citizen_id: "",
    full_name: "",
    phone: "",
    avatar_url: "",
    license_type: "PERSONAL",
    license_no: "",
    license_expiry_date: "",
    license_image_url: "",
    vehicle_type: "MOTORCYCLE",
    vehicle_brand: "Honda",
    vehicle_model: "",
    vehicle_reg_year: String(new Date().getFullYear() + 543),
    vehicle_reg_type: REG_TYPES[3],
    license_plate: "",
    license_plate_province: "",
    vehicle_img_front: "",
    vehicle_img_left: "",
    vehicle_img_right: "",
    vehicle_img_back: "",
    tax_expiry_date: "",
    tax_image_url: "",
    prb_expiry_date: "",
    prb_image_url: "",
    equipment_shipping_address: "",
  });

  // ฟังก์ชันพูดเสียงแนะนำ AI Cyrus
  const speakGuide = useCallback(
    (stepKey) => {
      if (!voiceEnabled || !("speechSynthesis" in window)) return;
      const text = voiceGuides[stepKey];
      if (!text) return;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = "th-TH";
      utter.rate = 1.05;
      window.speechSynthesis.speak(utter);
    },
    [voiceEnabled, voiceGuides]
  );

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      try {
        const [vRes, pRes] = await Promise.all([
          fetch(`${API_BASE}/api/shipper/voice-guides`).then((r) => r.json()),
          accountId
            ? fetch(`${API_BASE}/api/shipper/my-profile?account_id=${encodeURIComponent(accountId)}`).then((r) => r.json())
            : Promise.resolve({ success: false }),
        ]);

        if (vRes.success && Array.isArray(vRes.guides)) {
          const map = {};
          vRes.guides.forEach((g) => (map[g.step_key] = g.voice_text));
          setVoiceGuides(map);
        }
        if (pRes.success) {
          if (pRes.settings) setSettings(pRes.settings);
          if (pRes.shipper) {
            setShipper(pRes.shipper);
            setShippingAddress(pRes.shipper.equipment_shipping_address || "");
            setForm((prev) => ({
              ...prev,
              ...pRes.shipper,
              license_expiry_date: pRes.shipper.license_expiry_date?.slice(0, 10) || "",
              tax_expiry_date: pRes.shipper.tax_expiry_date?.slice(0, 10) || "",
              prb_expiry_date: pRes.shipper.prb_expiry_date?.slice(0, 10) || "",
              vehicle_reg_year: String(pRes.shipper.vehicle_reg_year || ""),
            }));
          }
        }
      } finally {
        setLoading(false);
      }
    };
    init();
    return () => {
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, [accountId]);

  useEffect(() => {
    if (loading || (shipper && shipper.approval_status !== "NEEDS_REVISION")) return;
    const keys = { 1: "WELCOME", 2: "LICENSE", 3: "VEHICLE_INFO", 4: "TAX_PRB" };
    speakGuide(keys[step]);
  }, [step, loading, shipper, speakGuide]);

  // ค้นหาข้อมูลบุคคลจากเลขบัตรประชาชนที่มีอยู่ในระบบ
  const handleLookupCitizen = async () => {
    if (!form.citizen_id.trim()) return alert("กรุณากรอกเลขบัตรประชาชน 13 หลัก");
    try {
      const res = await fetch(
        `${API_BASE}/api/shipper/lookup-citizen?citizen_id=${encodeURIComponent(form.citizen_id.trim())}&account_id=${encodeURIComponent(accountId)}`
      );
      const d = await res.json();
      if (d.success && d.citizen) {
        setForm((f) => ({
          ...f,
          full_name: d.citizen.full_name || f.full_name,
          phone: d.citizen.phone || f.phone,
          avatar_url: d.citizen.avatar_url || f.avatar_url,
          citizen_id: d.citizen.citizen_id || f.citizen_id,
        }));
      } else {
        alert(d.message || "ไม่พบข้อมูลบัตรประชาชนในระบบ");
      }
    } catch {
      alert("ค้นหาข้อมูลไม่สำเร็จ");
    }
  };

  // อัปโหลดรูปขึ้น Cloudflare R2
  const handleUploadImage = async (fieldKey, file) => {
    if (!file) return;
    setUploadingField(fieldKey);
    try {
      const blob = await compressImageToBlob(file, 1200, 0.82);
      const url = await uploadToR2(blob, `shipper/${accountId || "guest"}_${fieldKey}_${Date.now()}.jpg`);
      setForm((f) => ({ ...f, [fieldKey]: url }));
    } catch (err) {
      alert("อัปโหลดรูปไม่สำเร็จ: " + (err.message || ""));
    } finally {
      setUploadingField("");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!accountId) return alert("กรุณาเข้าสู่ระบบก่อนลงทะเบียน");
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/api/shipper/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, account_id: accountId }),
      });
      const d = await res.json();
      if (d.success) {
        speakGuide("SUBMIT_DONE");
        alert(d.message || "ส่งคำขอลงทะเบียนเรียบร้อยแล้ว");
        setShipper(d.shipper);
      } else {
        alert(d.message || "กรุณากรอกข้อมูลและอัปโหลดรูปให้ครบทุกช่อง");
      }
    } catch {
      alert("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setSubmitting(false);
    }
  };

  const handlePayRegistration = async () => {
    if (!shippingAddress.trim()) {
      return alert("กรุณากรอกที่อยู่สำหรับจัดส่งเสื้อ 2 ตัว + กระเป๋า / สติ๊กเกอร์ ถึงบ้าน");
    }
    if (!window.confirm(`ยืนยันชำระค่าสมัคร ฿${Number(settings.registration_fee || 3500).toLocaleString()} จาก Banrao Wallet?`)) {
      return;
    }
    setPaying(true);
    try {
      const res = await fetch(`${API_BASE}/api/shipper/pay-registration`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          account_id: accountId,
          equipment_shipping_address: shippingAddress.trim(),
        }),
      });
      const d = await res.json();
      if (d.success) {
        alert(d.message || "ชำระค่าสมัครเรียบร้อย! พร้อมรับงานแล้ว");
        navigate("/shipper-jobs");
      } else {
        alert(d.message || "ชำระเงินไม่สำเร็จ");
      }
    } finally {
      setPaying(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="animate-spin text-emerald-600" size={28} />
      </div>
    );
  }

  // กรณีสมัครผ่านแล้วและเปิดใช้งาน -> ปุ่มไปกระดานรับงาน
  if (shipper && shipper.approval_status === "ACTIVE") {
    return (
      <div className="max-w-lg mx-auto p-4 py-10 text-center space-y-4">
        <CheckCircle2 size={56} className="text-emerald-600 mx-auto" />
        <h1 className="text-xl font-black text-slate-900">คุณเป็น บ้านเรา Shipper เรียบร้อยแล้ว</h1>
        <p className="text-sm text-slate-600">
          รหัสผู้ให้บริการ: <strong className="text-emerald-700">{shipper.shipper_code}</strong> • ทะเบียน {shipper.license_plate}
        </p>
        <button
          type="button"
          onClick={() => navigate("/shipper-jobs")}
          className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm flex items-center justify-center gap-2"
        >
          เข้าสู่กระดานรับงาน <ArrowRight size={16} />
        </button>
      </div>
    );
  }

  // กรณีรอ Admin ตรวจสอบ
  if (shipper && shipper.approval_status === "PENDING_REVIEW") {
    return (
      <div className="max-w-lg mx-auto p-4 py-10 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-sky-100 text-sky-600 flex items-center justify-center mx-auto">
          <ShieldCheck size={36} />
        </div>
        <h1 className="text-xl font-black text-slate-900">อยู่ระหว่างรอเจ้าหน้าที่ตรวจสอบเอกสาร</h1>
        <p className="text-sm text-slate-600">
          รหัสคำขอ: <strong>{shipper.shipper_code}</strong> ({shipper.application_type === "RESUBMITTED" ? "คำขอแก้ไข" : "คำขอใหม่"})
        </p>
        <p className="text-xs text-slate-500">
          เมื่อเจ้าหน้าที่อนุมัติเอกสารแล้ว ระบบจะแจ้งให้ชำระค่าสมัคร ฿{Number(settings.registration_fee || 3500).toLocaleString()} เพื่อรับอุปกรณ์และเปิดรับงานได้ทันที
        </p>
      </div>
    );
  }

  // กรณีเอกสารผ่านแล้ว -> รอชำระค่าสมัคร 3,500 บาท
  if (shipper && shipper.approval_status === "APPROVED_WAITING_PAYMENT") {
    return (
      <div className="max-w-lg mx-auto p-4 py-6 space-y-4">
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-emerald-800 font-black text-base">
            <CheckCircle2 size={22} /> เอกสารผ่านการตรวจสอบแล้ว!
          </div>
          <p className="text-xs text-emerald-900 leading-relaxed">
            กรุณาชำระค่าสมัครแรกเข้า <strong>฿{Number(settings.registration_fee || 3500).toLocaleString()}</strong> ผ่าน Banrao Wallet เพื่อเปิดสิทธิ์รับงานทันที
            <br />• รถจักรยานยนต์: รับเสื้อ 2 ตัว + กระเป๋าเก็บอาหาร จัดส่งฟรีถึงบ้าน
            <br />• รถยนต์/รถบรรทุก: รับสติ๊กเกอร์บ้านเรา Shipper จัดส่งฟรีถึงบ้าน
            <br />• ต่ออายุการใช้งานระบบปีถัดไปเพียงปีละ ฿{Number(settings.annual_renewal_fee || 500).toLocaleString()}
          </p>
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700">ที่อยู่จัดส่งอุปกรณ์ถึงบ้าน *</label>
            <textarea
              rows={3}
              value={shippingAddress}
              onChange={(e) => setShippingAddress(e.target.value)}
              placeholder="บ้านเลขที่ หมู่ ตำบล อำเภอ จังหวัด รหัสไปรษณีย์ และเบอร์โทร..."
              className="w-full rounded-xl border border-slate-300 p-2.5 text-xs bg-white"
            />
          </div>
          <button
            type="button"
            disabled={paying}
            onClick={handlePayRegistration}
            className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm flex items-center justify-center gap-2"
          >
            <CreditCard size={16} />
            {paying ? "กำลังตัดยอดจาก Banrao Wallet..." : `ชำระค่าสมัคร ฿${Number(settings.registration_fee || 3500).toLocaleString()} และเปิดรับงาน`}
          </button>
        </div>
      </div>
    );
  }

  // ดึงจุดที่ Admin มาร์คว่าไม่ผ่าน (กรณีถูกส่งกลับแก้ไข)
  const failedChecklist = Object.entries(shipper?.review_checklist_json || {}).filter(
    ([, val]) => val && val.passed === false
  );

  const renderUploadBox = (fieldKey, label) => (
    <div className="border border-dashed border-slate-300 rounded-xl p-3 bg-slate-50 flex flex-col gap-2">
      <div className="text-xs font-bold text-slate-700">{label} *</div>
      {form[fieldKey] && (
        <img src={form[fieldKey]} alt={label} className="w-full h-32 object-cover rounded-lg border" />
      )}
      <label className="cursor-pointer inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-slate-900 text-white text-xs font-bold">
        {uploadingField === fieldKey ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
        {uploadingField === fieldKey ? "กำลังอัปโหลดขึ้น R2..." : form[fieldKey] ? "เปลี่ยนรูปภาพ" : "อัปโหลดรูปภาพ"}
        <input
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => handleUploadImage(fieldKey, e.target.files?.[0])}
        />
      </label>
    </div>
  );

  return (
    <div className="max-w-2xl mx-auto p-4 pb-24 space-y-4">
      {/* ส่วนหัว + ปุ่มเปิด/ปิดเสียง AI Cyrus */}
      <div className="bg-slate-900 text-white rounded-2xl p-4 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-black flex items-center gap-2">
            <Truck className="text-emerald-400" size={20} /> ลงทะเบียน บ้านเรา Shipper
          </h1>
          <p className="text-[11px] text-slate-300 mt-0.5">
            ขั้นตอนที่ {step} จาก 4 • มีเสียง AI Cyrus แนะนำทีละขั้นตอน
          </p>
        </div>
        <button
          type="button"
          onClick={() => setVoiceEnabled((v) => !v)}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
            voiceEnabled ? "bg-emerald-600 text-white" : "bg-slate-700 text-slate-300"
          }`}
        >
          {voiceEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
          {voiceEnabled ? "เสียงแนะนำ: เปิด" : "ปิดเสียง"}
        </button>
      </div>

      {/* แจ้งเตือนจุดที่ต้องแก้ไข (ถ้าถูก Admin ส่งกลับ) */}
      {shipper?.approval_status === "NEEDS_REVISION" && (
        <div className="bg-rose-50 border border-rose-300 rounded-2xl p-4 space-y-2">
          <div className="text-xs font-black text-rose-700 flex items-center gap-1.5">
            <AlertTriangle size={16} /> เจ้าหน้าที่ส่งกลับให้แก้ไขเอกสารตามจุดต่อไปนี้:
          </div>
          {failedChecklist.map(([k, v]) => (
            <div key={k} className="text-xs text-rose-800 pl-2">
              • <strong>{k}</strong>: {v.note || "ไม่ผ่านการตรวจสอบ กรุณาอัปโหลดใหม่"}
            </div>
          ))}
          {shipper.admin_review_note && (
            <div className="text-xs text-rose-900 bg-rose-100 p-2 rounded-lg">
              หมายเหตุ: {shipper.admin_review_note}
            </div>
          )}
        </div>
      )}

      {/* แถบ Step */}
      <div className="grid grid-cols-4 gap-1.5 text-[11px] font-bold text-center">
        {["1. ข้อมูลบุคคล", "2. ใบขับขี่", "3. รถ 4 ด้าน", "4. ภาษี & พ.ร.บ."].map((label, i) => (
          <button
            key={label}
            type="button"
            onClick={() => setStep(i + 1)}
            className={`py-2 rounded-xl border ${
              step === i + 1
                ? "bg-emerald-600 text-white border-emerald-600"
                : "bg-white text-slate-600 border-slate-200"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4 shadow-xs">
        {/* ขั้นที่ 1: ดึงข้อมูลจากบัตรประชาชน */}
        {step === 1 && (
          <div className="space-y-3">
            <div className="text-sm font-black text-slate-900">1. ยืนยันตัวตนด้วยเลขบัตรประชาชน</div>
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={13}
                placeholder="กรอกเลขบัตรประชาชน 13 หลัก"
                value={form.citizen_id}
                onChange={(e) => setForm((f) => ({ ...f, citizen_id: e.target.value }))}
                className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
              />
              <button
                type="button"
                onClick={handleLookupCitizen}
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-extrabold flex items-center gap-1"
              >
                <Search size={14} /> ดึงข้อมูล
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="font-bold text-slate-600">ชื่อ - นามสกุล *</label>
                <input
                  value={form.full_name}
                  onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))}
                  className="w-full mt-1 rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">เบอร์โทรศัพท์ *</label>
                <input
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  className="w-full mt-1 rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
            </div>
            {form.avatar_url && (
              <div className="flex items-center gap-3 bg-slate-50 p-2.5 rounded-xl border">
                <img src={form.avatar_url} alt="profile" className="w-12 h-12 rounded-full object-cover" />
                <div className="text-xs text-emerald-700 font-bold">ดึงรูปโปรไฟล์จากระบบบ้านเราเรียบร้อยแล้ว</div>
              </div>
            )}
          </div>
        )}

        {/* ขั้นที่ 2: ใบขับขี่ */}
        {step === 2 && (
          <div className="space-y-3 text-xs">
            <div className="text-sm font-black text-slate-900">2. ข้อมูลใบอนุญาตขับขี่</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-slate-600">ประเภทใบขับขี่ *</label>
                <select
                  value={form.license_type}
                  onChange={(e) => setForm((f) => ({ ...f, license_type: e.target.value }))}
                  className="w-full mt-1 rounded-xl border border-slate-300 px-3 py-2"
                >
                  {LICENSE_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-600">วันหมดอายุใบขับขี่ *</label>
                <input
                  type="date"
                  value={form.license_expiry_date}
                  onChange={(e) => setForm((f) => ({ ...f, license_expiry_date: e.target.value }))}
                  className="w-full mt-1 rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
            </div>
            {renderUploadBox("license_image_url", "ภาพถ่ายใบขับขี่ (ชัดเจนเห็นวันหมดอายุ)")}
          </div>
        )}

        {/* ขั้นที่ 3: ข้อมูลรถ + ภาพ 4 ด้าน */}
        {step === 3 && (
          <div className="space-y-3 text-xs">
            <div className="text-sm font-black text-slate-900">3. ข้อมูลรถและภาพถ่ายรถ 4 ด้าน</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-slate-600">ประเภทรถที่ลงทะเบียน *</label>
                <select
                  value={form.vehicle_type}
                  onChange={(e) => setForm((f) => ({ ...f, vehicle_type: e.target.value }))}
                  className="w-full mt-1 rounded-xl border border-slate-300 px-3 py-2"
                >
                  {VEHICLE_TYPES.map((v) => (
                    <option key={v.value} value={v.value}>{v.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-600">ยี่ห้อรถ *</label>
                <select
                  value={form.vehicle_brand}
                  onChange={(e) => setForm((f) => ({ ...f, vehicle_brand: e.target.value }))}
                  className="w-full mt-1 rounded-xl border border-slate-300 px-3 py-2"
                >
                  {VEHICLE_BRANDS.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-600">รุ่นรถ / สี</label>
                <input
                  placeholder="เช่น Wave 125i สีแดง"
                  value={form.vehicle_model}
                  onChange={(e) => setForm((f) => ({ ...f, vehicle_model: e.target.value }))}
                  className="w-full mt-1 rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">ปีรถจดทะเบียน (พ.ศ.) *</label>
                <input
                  type="number"
                  value={form.vehicle_reg_year}
                  onChange={(e) => setForm((f) => ({ ...f, vehicle_reg_year: e.target.value }))}
                  className="w-full mt-1 rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
              <div className="md:col-span-2">
                <label className="font-bold text-slate-600">ประเภทการจดทะเบียน *</label>
                <select
                  value={form.vehicle_reg_type}
                  onChange={(e) => setForm((f) => ({ ...f, vehicle_reg_type: e.target.value }))}
                  className="w-full mt-1 rounded-xl border border-slate-300 px-3 py-2"
                >
                  {REG_TYPES.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-600">ทะเบียนรถ *</label>
                <input
                  placeholder="เช่น 1กข 1234"
                  value={form.license_plate}
                  onChange={(e) => setForm((f) => ({ ...f, license_plate: e.target.value }))}
                  className="w-full mt-1 rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">จังหวัดป้ายทะเบียน *</label>
                <input
                  placeholder="เช่น เพชรบูรณ์"
                  value={form.license_plate_province}
                  onChange={(e) => setForm((f) => ({ ...f, license_plate_province: e.target.value }))}
                  className="w-full mt-1 rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              {renderUploadBox("vehicle_img_front", "ภาพรถด้านหน้า")}
              {renderUploadBox("vehicle_img_left", "ภาพรถด้านซ้าย")}
              {renderUploadBox("vehicle_img_right", "ภาพรถด้านขวา")}
              {renderUploadBox("vehicle_img_back", "ภาพรถด้านหลัง")}
            </div>
          </div>
        )}

        {/* ขั้นที่ 4: ภาษีรถ + พ.ร.บ. */}
        {step === 4 && (
          <div className="space-y-3 text-xs">
            <div className="text-sm font-black text-slate-900">4. วันหมดอายุภาษีรถ และ พ.ร.บ.</div>
            <p className="text-[11px] text-amber-700 bg-amber-50 p-2.5 rounded-xl border border-amber-200">
              หากภาษีรถหรือ พ.ร.บ. ตัวใดตัวหนึ่งหมดอายุ ระบบจะระงับปุ่มรับงานอัตโนมัติจนกว่าจะอัปโหลดเอกสารฉบับใหม่
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-slate-600">วันหมดอายุภาษีรถยนต์ (ป้ายวงกลม) *</label>
                <input
                  type="date"
                  value={form.tax_expiry_date}
                  onChange={(e) => setForm((f) => ({ ...f, tax_expiry_date: e.target.value }))}
                  className="w-full mt-1 rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">วันหมดอายุ พ.ร.บ. *</label>
                <input
                  type="date"
                  value={form.prb_expiry_date}
                  onChange={(e) => setForm((f) => ({ ...f, prb_expiry_date: e.target.value }))}
                  className="w-full mt-1 rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {renderUploadBox("tax_image_url", "ภาพถ่ายป้ายภาษีรถ")}
              {renderUploadBox("prb_image_url", "ภาพถ่ายเอกสาร พ.ร.บ.")}
            </div>
          </div>
        )}

        {/* ปุ่มเปลี่ยนขั้นตอน / ส่งคำขอ */}
        <div className="flex justify-between gap-2 pt-3 border-t border-slate-100">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s - 1)}
              className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold"
            >
              ย้อนกลับ
            </button>
          ) : (
            <div />
          )}

          {step < 4 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s + 1)}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-extrabold flex items-center gap-1"
            >
              ขั้นตอนถัดไป <ArrowRight size={14} />
            </button>
          ) : (
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
            >
              {submitting ? "กำลังส่งข้อมูล..." : "ส่งคำขอลงทะเบียน บ้านเรา Shipper"}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}