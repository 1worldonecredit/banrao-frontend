import React, { useEffect, useState, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Truck,
  Volume2,
  VolumeX,
  Upload,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Loader2,
  ShieldCheck,
  MapPin,
  Layers,
  Crosshair,
  Calendar,
  Users,
  RefreshCcw,
  XCircle,
  LogIn,
  SlidersHorizontal,
  Lock,
  Gift,
  Package,
  ZoomIn,
  X,
} from "lucide-react";
import { compressImageToBlob, uploadToR2 } from "../utils/uploadToR2";
import ThaiDateTimePicker from "../components/shop/ThaiDateTimePicker";
import TopNavbar from "../components/TopNavbar";
import BottomNavbar from "../components/BottomNavbar";
import ShipperPaymentStepCard from "../components/shipper/ShipperPaymentStepCard";
import useSmartShipperState from "../hooks/useSmartShipperState";
import CompactNumPad from "../components/CompactNumPad";

const API_BASE = import.meta.env.VITE_API_URL || "https://api.banrao.life";
const DRAFT_STORAGE_KEY = "banrao_shipper_register_draft_v1";
const REF_STORAGE_KEY = "banrao_shipper_ref_code";
const LIFETIME_LICENSE_DATE = "2099-12-31";

const STEP_VOICE_KEYS = {
  1: "STEP_1_WELCOME",
  2: "STEP_2_LICENSE",
  3: "STEP_3_VEHICLE",
  4: "STEP_4_TAX_PRB",
  5: "STEP_5_LOCATION",
};

const DEFAULT_MASTER_OPTS = {
  LICENSE_TYPE: [
    { option_code: "PERSONAL", option_label: "ใบขับขี่ส่วนบุคคล" },
    { option_code: "PUBLIC", option_label: "ใบขับขี่สาธารณะ" },
    { option_code: "T2", option_label: "ใบขับขี่ ท.2" },
    { option_code: "T3", option_label: "ใบขับขี่ ท.3" },
    { option_code: "T4", option_label: "ใบขับขี่ ท.4" },
  ],
  VEHICLE_TYPE: [
    { option_code: "MOTORCYCLE", option_label: "รถจักรยานยนต์ (ส่งอาหาร/พัสดุ)" },
    { option_code: "SEDAN", option_label: "รถเก๋ง (รับส่งผู้โดยสาร)" },
    { option_code: "SUV", option_label: "รถ SUV (รับส่งผู้โดยสาร)" },
    { option_code: "VAN_VIP", option_label: "รถตู้ VIP" },
    { option_code: "VAN_10", option_label: "รถตู้ 10 ที่นั่ง" },
    { option_code: "PICKUP", option_label: "รถกระบะ (ย้ายของ/ส่งสินค้า)" },
    { option_code: "PICKUP_BOX", option_label: "รถกระบะตู้ทึบ" },
    { option_code: "TRUCK_6W", option_label: "รถบรรทุก 6 ล้อ" },
    { option_code: "TRUCK_10W", option_label: "รถบรรทุก 10 ล้อ" },
    { option_code: "TRAILER", option_label: "รถบรรทุกเทรลเลอร์" },
  ],
  VEHICLE_BRAND: [
    { option_code: "HONDA", option_label: "Honda" },
    { option_code: "YAMAHA", option_label: "Yamaha" },
    { option_code: "TOYOTA", option_label: "Toyota" },
    { option_code: "ISUZU", option_label: "Isuzu" },
    { option_code: "MITSUBISHI", option_label: "Mitsubishi" },
    { option_code: "FORD", option_label: "Ford" },
    { option_code: "NISSAN", option_label: "Nissan" },
    { option_code: "HINO", option_label: "Hino" },
    { option_code: "FUSO", option_label: "Fuso" },
    { option_code: "OTHER", option_label: "อื่นๆ" },
  ],
  REG_TYPE: [
    { option_code: "RY1", option_label: "รถยนต์นั่งส่วนบุคคลไม่เกิน 7 คน (รย.1)" },
    { option_code: "RY2", option_label: "รถยนต์นั่งส่วนบุคคลเกิน 7 คน (รย.2)" },
    { option_code: "RY3", option_label: "รถยนต์บรรทุกส่วนบุคคล (รย.3)" },
    { option_code: "RY12", option_label: "รถจักรยานยนต์ส่วนบุคคล (รย.12)" },
    { option_code: "RY17", option_label: "รถจักรยานยนต์สาธารณะ (รย.17)" },
    { option_code: "PUBLIC_CAR", option_label: "รถยนต์รับจ้าง / สาธารณะ" },
    { option_code: "TRUCK_YELLOW", option_label: "รถบรรทุกไม่ประจำทาง (ป้ายเหลือง/ท.)" },
  ],
};

const BENEFIT_TABS = [
  { key: "FOOD_DELIVERY", label: "รถส่งอาหาร (มอเตอร์ไซค์)" },
  { key: "PASSENGER", label: "รถโดยสาร / แท็กซี่" },
  { key: "FREIGHT_MOVING", label: "รถขนส่ง / กระบะ" },
];

const DEFAULT_BENEFIT_PACKAGES = {
  FOOD_DELIVERY: {
    title: "ชุดอุปกรณ์ไรเดอร์ส่งอาหาร บ้านเรา (สำหรับรถ 1 คันแรก)",
    subtitle: "รับฟรีทันทีเมื่อผ่านการอนุมัติและชำระค่าลงทะเบียนแรกเข้า",
    cover_image_url: "",
    items: [
      {
        id: "fd-1",
        name: "กล่องใส่อาหารร้อน-เย็น",
        qty: 1,
        unit: "ใบ",
        note: "เก็บอุณหภูมิ กันน้ำ 100% พร้อมโครงเหล็ก",
        image_url: "",
      },
      {
        id: "fd-2",
        name: "เสื้อระบบบ้านเรา",
        qty: 2,
        unit: "ตัว",
        note: "ผ้าไมโครระบายอากาศ สะท้อนแสงกลางคืน",
        image_url: "",
      },
    ],
  },
  PASSENGER: {
    title: "ชุดอุปกรณ์มาตรฐานรถโดยสาร บ้านเรา (สำหรับรถ 1 คันแรก)",
    subtitle: "รับฟรีทันทีเมื่อผ่านการอนุมัติและชำระค่าลงทะเบียนแรกเข้า",
    cover_image_url: "",
    items: [
      {
        id: "ps-1",
        name: "เสื้อโปโลผู้ให้บริการ บ้านเรา",
        qty: 2,
        unit: "ตัว",
        note: "สุภาพ เรียบร้อย พร้อมป้ายชื่อ",
        image_url: "",
      },
      {
        id: "ps-2",
        name: "สติกเกอร์ติดรถมาตรฐาน Banrao",
        qty: 1,
        unit: "ชุด",
        note: "ติดกระจกหน้า-หลังรถ",
        image_url: "",
      },
    ],
  },
  FREIGHT_MOVING: {
    title: "ชุดอุปกรณ์มาตรฐานรถขนส่ง บ้านเรา (สำหรับรถ 1 คันแรก)",
    subtitle: "รับฟรีทันทีเมื่อผ่านการอนุมัติและชำระค่าลงทะเบียนแรกเข้า",
    cover_image_url: "",
    items: [
      {
        id: "fm-1",
        name: "เสื้อสะท้อนแสง & เสื้อทีมขนส่ง บ้านเรา",
        qty: 2,
        unit: "ตัว",
        note: "ปลอดภัยขณะยกของและเดินทาง",
        image_url: "",
      },
      {
        id: "fm-2",
        name: "สายรัดของอเนกประสงค์",
        qty: 1,
        unit: "ชุด",
        note: "รองรับน้ำหนักสูง",
        image_url: "",
      },
    ],
  },
};

function normalizeBenefitPackages(raw) {
  let parsed = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
  }
  const base = JSON.parse(JSON.stringify(DEFAULT_BENEFIT_PACKAGES));
  if (!parsed || typeof parsed !== "object") return base;

  BENEFIT_TABS.forEach((tab) => {
    const src = parsed[tab.key];
    if (src && typeof src === "object") {
      base[tab.key] = {
        title: src.title || base[tab.key].title,
        subtitle: src.subtitle ?? base[tab.key].subtitle,
        cover_image_url: src.cover_image_url || src.image_url || "",
        items: Array.isArray(src.items)
          ? src.items.map((it, idx) => ({
              id: it.id || `${tab.key}-${idx}`,
              name: it.name || "",
              qty: Number(it.qty || 1),
              unit: it.unit || "ชิ้น",
              note: it.note || "",
              image_url: it.image_url || "",
            }))
          : base[tab.key].items,
      };
    }
  });
  return base;
}

function resolveBenefitCategoryFromVehicle(vehicleCode, vehicleOptions = []) {
  const found = (vehicleOptions || []).find((o) => o.option_code === vehicleCode);
  const metaCat = found?.extra_meta?.service_category;
  if (metaCat && DEFAULT_BENEFIT_PACKAGES[metaCat]) {
    return metaCat;
  }
  const code = String(vehicleCode || "").toUpperCase();
  if (["SEDAN", "SUV", "VAN_VIP", "VAN_10"].includes(code) || /TAXI|CAR|VAN/.test(code)) {
    return "PASSENGER";
  }
  if (
    ["PICKUP", "PICKUP_BOX", "TRUCK_6W", "TRUCK_10W", "TRAILER"].includes(code) ||
    /PICKUP|TRUCK|TRAILER/.test(code)
  ) {
    return "FREIGHT_MOVING";
  }
  return "FOOD_DELIVERY";
}

function parseLocalThaiDate(dateStr) {
  if (!dateStr) return null;
  const s = String(dateStr).trim().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [y, m, d] = s.split("-").map(Number);
    return new Date(y, m - 1, d, 12, 0, 0);
  }
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  return new Date(d.toLocaleString("en-US", { timeZone: "Asia/Bangkok" }));
}

function calcVehicleAge(regDateStr) {
  const reg = parseLocalThaiDate(regDateStr);
  if (!reg) return null;
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Bangkok" }));
  let years = now.getFullYear() - reg.getFullYear();
  let months = now.getMonth() - reg.getMonth();
  if (now.getDate() < reg.getDate()) months -= 1;
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  if (years < 0) return { years: 0, months: 0, label: "รถใหม่ (ยังไม่ถึง 1 เดือน)", warning: false };
  return {
    years,
    months,
    label: `${years} ปี ${months} เดือน`,
    warning: years >= 10,
  };
}

function calcExpiryPreview(dateStr, label) {
  if (!dateStr || String(dateStr).slice(0, 10) === LIFETIME_LICENSE_DATE) return null;
  const target = parseLocalThaiDate(dateStr);
  if (!target) return null;
  target.setHours(0, 0, 0, 0);
  const today = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Bangkok" }));
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.floor((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  const thaiDate = target.toLocaleDateString("th-TH", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  return {
    label,
    thaiDate,
    diffDays,
    status: diffDays < 0 ? "EXPIRED" : diffDays <= 30 ? "SOON" : "VALID",
  };
}

function formatCitizenIdValue(raw) {
  const digits = String(raw || "").replace(/\D/g, "").slice(0, 13);
  let formatted = "";
  if (digits.length > 0) formatted += digits.substring(0, 1);
  if (digits.length > 1) formatted += "-" + digits.substring(1, 5);
  if (digits.length > 5) formatted += "-" + digits.substring(5, 10);
  if (digits.length > 10) formatted += "-" + digits.substring(10, 12);
  if (digits.length > 12) formatted += "-" + digits.substring(12, 13);
  return formatted;
}

function readSavedDraft() {
  try {
    return JSON.parse(localStorage.getItem(DRAFT_STORAGE_KEY) || "null");
  } catch {
    return null;
  }
}

// การ์ดแสดงรายการของแถมและรูปภาพจริงจาก R2 สำหรับผู้สมัคร
function ApplicantBenefitPackageCard({
  packagesMap,
  selectedCategory,
  onSelectCategory,
  registrationFee = 3500,
  onPreviewImage,
  allowCategorySwitch = true,
}) {
  const pkg = packagesMap?.[selectedCategory] || DEFAULT_BENEFIT_PACKAGES.FOOD_DELIVERY;
  const items = Array.isArray(pkg.items) ? pkg.items : [];

  return (
    <div className="rounded-2xl border-2 border-emerald-400 bg-gradient-to-br from-emerald-50 via-white to-teal-50/70 p-3.5 shadow-xs space-y-3">
      {/* ส่วนหัวการ์ด */}
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Gift size={18} />
          </div>
          <div>
            <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black">
              สิทธิประโยชน์ฟรี • สำหรับรถ 1 คันแรก
            </div>
            <h3 className="text-xs sm:text-sm font-black text-slate-900 mt-0.5 leading-snug">
              {pkg.title}
            </h3>
          </div>
        </div>
        <div className="px-2.5 py-1 rounded-xl bg-slate-900 text-amber-300 text-[10px] font-black shrink-0">
          ค่าแรกเข้า ฿{Number(registrationFee || 3500).toLocaleString()}
        </div>
      </div>

      {pkg.subtitle && (
        <p className="text-[11px] text-slate-600 leading-relaxed">{pkg.subtitle}</p>
      )}

      {/* แถบเลือกดูของแถมตามหมวดรถ */}
      {allowCategorySwitch && (
        <div className="grid grid-cols-3 gap-1.5">
          {BENEFIT_TABS.map((t) => {
            const isSel = selectedCategory === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => onSelectCategory?.(t.key)}
                className={`py-1.5 px-2 rounded-xl text-[10px] font-extrabold border transition text-center leading-tight ${
                  isSel
                    ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                    : "bg-white text-slate-700 border-slate-200 hover:border-emerald-300"
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      )}

      {/* รูปภาพรวมชุดอุปกรณ์ (Cover R2) */}
      {pkg.cover_image_url && (
        <div
          onClick={() =>
            onPreviewImage?.({ url: pkg.cover_image_url, title: pkg.title })
          }
          className="relative rounded-xl overflow-hidden border border-emerald-300 bg-slate-900 cursor-pointer group"
        >
          <img
            src={pkg.cover_image_url}
            alt={pkg.title}
            className="w-full h-40 object-cover group-hover:scale-[1.02] transition"
          />
          <span className="absolute bottom-2 right-2 px-2.5 py-1 rounded-lg bg-slate-900/85 text-white text-[10px] font-bold flex items-center gap-1">
            <ZoomIn size={12} className="text-emerald-400" /> แตะดูภาพชุดเต็ม
          </span>
        </div>
      )}

      {/* รายการของแถมแต่ละชิ้นใน Set พร้อมรูปจาก R2 */}
      <div className="grid grid-cols-2 gap-2.5">
        {items.map((it, idx) => (
          <div
            key={it.id || idx}
            className="rounded-xl bg-white border border-slate-200 overflow-hidden shadow-2xs flex flex-col"
          >
            {it.image_url ? (
              <div
                onClick={() =>
                  onPreviewImage?.({
                    url: it.image_url,
                    title: `${it.name} (${it.qty} ${it.unit})`,
                  })
                }
                className="relative h-28 bg-slate-100 cursor-pointer overflow-hidden group"
              >
                <img
                  src={it.image_url}
                  alt={it.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition"
                />
                <span className="absolute top-1.5 right-1.5 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black shadow">
                  x{it.qty} {it.unit}
                </span>
                <span className="absolute bottom-1.5 right-1.5 p-1 rounded-md bg-black/60 text-white">
                  <ZoomIn size={11} />
                </span>
              </div>
            ) : (
              <div className="relative h-24 bg-slate-100 flex flex-col items-center justify-center text-slate-400 gap-1 border-b border-slate-100">
                <Package size={22} className="text-emerald-600/70" />
                <span className="text-[10px] font-bold">อุปกรณ์มาตรฐานในชุด</span>
                <span className="absolute top-1.5 right-1.5 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black">
                  x{it.qty} {it.unit}
                </span>
              </div>
            )}

            <div className="p-2.5 flex-1 flex flex-col justify-between">
              <div>
                <div className="font-black text-slate-900 text-xs leading-snug">
                  {it.name}
                </div>
                {it.note && (
                  <p className="text-[10px] text-slate-500 mt-0.5 leading-relaxed">
                    {it.note}
                  </p>
                )}
              </div>
              <div className="mt-1.5 text-[10px] font-extrabold text-emerald-700">
                รับฟรี {it.qty} {it.unit}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ShipperRegisterPage() {
  const navigate = useNavigate();
  const userData = JSON.parse(localStorage.getItem("userData") || "{}");
  const accountId = userData.account_id || userData.id || "";
  const audioRef = useRef(null);
  const resolvedRefRef = useRef(false);

  const savedDraft = readSavedDraft();
  const validDraft =
    savedDraft && (!savedDraft.accountId || String(savedDraft.accountId) === String(accountId))
      ? savedDraft
      : null;

  const loginCitizenIdRaw =
    userData.citizen_id || userData.id_card || userData.national_id || "";
  const loginFullName =
    userData.full_name ||
    `${userData.first_name || ""} ${userData.last_name || ""}`.trim() ||
    "";
  const loginPhone = String(userData.phone || userData.phone_number || "")
    .replace(/\D/g, "")
    .slice(0, 10);
  const loginAvatar =
    userData.profile_image || userData.avatar_url || userData.profile_image_url || "";

  const [loading, setLoading] = useState(true);
  const [shipper, setShipper] = useState(null);

  const smartState = useSmartShipperState(accountId);
  const queryStep = new URLSearchParams(window.location.search).get("step");

  const [settings, setSettings] = useState({
    registration_fee: 3500,
    annual_renewal_fee: 500,
    benefit_packages_json: DEFAULT_BENEFIT_PACKAGES,
  });
  const [masterOpts, setMasterOpts] = useState(DEFAULT_MASTER_OPTS);
  const [voiceGuides, setVoiceGuides] = useState({});
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [activeSpeechText, setActiveSpeechText] = useState("");
  const [step, setStep] = useState(() => Number(validDraft?.step) || 1);
  const [mapType, setMapType] = useState("m");

  // หมวดชุดของแถมที่กำลังแสดงผล & Lightbox ดูรูปขยาย
  const [selectedBenefitCat, setSelectedBenefitCat] = useState("FOOD_DELIVERY");
  const [previewImage, setPreviewImage] = useState(null);

  const [referrerPhone, setReferrerPhone] = useState(() => validDraft?.referrerPhone || "");
  const [referrerInfo, setReferrerInfo] = useState(null);
  const [isCheckingReferrer, setIsCheckingReferrer] = useState(false);
  const [isReferrerLocked, setIsReferrerLocked] = useState(() => Boolean(validDraft?.isReferrerLocked));

  const [uploadingField, setUploadingField] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [hasSpokenInitial, setHasSpokenInitial] = useState(false);
  const [activeNumPadField, setActiveNumPadField] = useState(null); // 'phone' | 'referrer' | 'base_lat' | 'base_lng' | null

  useEffect(() => {
    setActiveNumPadField(null);
  }, [step]);

  const [form, setForm] = useState(() => ({
    ...(validDraft?.form || {}),
    citizen_id: formatCitizenIdValue(loginCitizenIdRaw),
    full_name: loginFullName || validDraft?.form?.full_name || "",
    phone: loginPhone || validDraft?.form?.phone || "",
    avatar_url: loginAvatar || validDraft?.form?.avatar_url || "",
    license_type:
      validDraft?.form?.license_type || DEFAULT_MASTER_OPTS.LICENSE_TYPE[0].option_code,
    license_no: validDraft?.form?.license_no || "",
    license_expiry_date: validDraft?.form?.license_expiry_date || "",
    license_image_url: validDraft?.form?.license_image_url || "",
    vehicle_type:
      validDraft?.form?.vehicle_type || DEFAULT_MASTER_OPTS.VEHICLE_TYPE[0].option_code,
    vehicle_brand:
      validDraft?.form?.vehicle_brand || DEFAULT_MASTER_OPTS.VEHICLE_BRAND[0].option_label,
    vehicle_reg_date: validDraft?.form?.vehicle_reg_date || "",
    vehicle_reg_year: validDraft?.form?.vehicle_reg_year || "",
    vehicle_reg_type:
      validDraft?.form?.vehicle_reg_type || DEFAULT_MASTER_OPTS.REG_TYPE[0].option_label,
    license_plate: validDraft?.form?.license_plate || "",
    license_plate_province: validDraft?.form?.license_plate_province || "",
    vehicle_img_front: validDraft?.form?.vehicle_img_front || "",
    vehicle_img_left: validDraft?.form?.vehicle_img_left || "",
    vehicle_img_right: validDraft?.form?.vehicle_img_right || "",
    vehicle_img_back: validDraft?.form?.vehicle_img_back || "",
    tax_expiry_date: validDraft?.form?.tax_expiry_date || "",
    tax_image_url: validDraft?.form?.tax_image_url || "",
    prb_expiry_date: validDraft?.form?.prb_expiry_date || "",
    prb_image_url: validDraft?.form?.prb_image_url || "",
    base_lat: validDraft?.form?.base_lat || "",
    base_lng: validDraft?.form?.base_lng || "",
    base_address: validDraft?.form?.base_address || "",
  }));

  // ซิงก์หมวดชุดของแถมให้ตรงกับประเภทรถที่เลือกอัตโนมัติ
  useEffect(() => {
    const matchedCat = resolveBenefitCategoryFromVehicle(
      form.vehicle_type,
      masterOpts.VEHICLE_TYPE
    );
    setSelectedBenefitCat(matchedCat);
  }, [form.vehicle_type, masterOpts.VEHICLE_TYPE]);

  useEffect(() => {
    if (shipper && shipper.approval_status !== "NEEDS_REVISION") return;
    try {
      localStorage.setItem(
        DRAFT_STORAGE_KEY,
        JSON.stringify({
          accountId,
          step,
          form,
          referrerPhone,
          isReferrerLocked,
          updatedAt: Date.now(),
        })
      );
    } catch {
      // ignore
    }
  }, [accountId, step, form, referrerPhone, isReferrerLocked, shipper]);

  const handleGoToLogin = () => {
    const savedRef = localStorage.getItem(REF_STORAGE_KEY) || "";
    const currentSearch =
      window.location.search || (savedRef ? `?ref=${encodeURIComponent(savedRef)}` : "");
    const returnPath = `/shipper-register${currentSearch}`;
    try {
      localStorage.setItem("postLoginRedirect", returnPath);
    } catch {
      // ignore
    }
    navigate(`/login?redirect=${encodeURIComponent(returnPath)}`);
  };

  const speakGuide = useCallback(
    (stepKey, vars = {}, fallbackText = "") => {
      const item = voiceGuides[stepKey];
      const rawTemplate = item?.text || fallbackText;
      if (!rawTemplate) return;

      let finalText = rawTemplate;
      Object.entries(vars).forEach(([k, v]) => {
        finalText = finalText.replaceAll(`{{${k}}}`, v ?? "");
      });
      setActiveSpeechText(finalText);

      if (!voiceEnabled) return;

      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }

      const speakFallbackBrowserTTS = () => {
        if (!("speechSynthesis" in window)) return;
        const utter = new SpeechSynthesisUtterance(finalText);
        utter.lang = "th-TH";
        utter.rate = Number(item?.rate || 1.05);
        window.speechSynthesis.speak(utter);
      };

      const audio = new Audio(
        `${API_BASE}/api/public/tts?text=${encodeURIComponent(finalText)}`
      );
      audio.playbackRate = Number(item?.rate || 1.1);
      audioRef.current = audio;

      audio.play().catch(() => {
        const unlock = () => {
          if (audioRef.current === audio) {
            audio.play().catch(() => speakFallbackBrowserTTS());
          }
          window.removeEventListener("pointerdown", unlock);
        };
        window.addEventListener("pointerdown", unlock, { once: true });
      });
    },
    [voiceEnabled, voiceGuides]
  );

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      try {
        const [vRes, mRes, pRes, cRes, sRes] = await Promise.all([
          fetch(`${API_BASE}/api/public/cyrus-scripts/SHIPPER_REGISTER`)
            .then((r) => r.json())
            .catch(() => ({})),
          fetch(`${API_BASE}/api/shipper/master-options`)
            .then((r) => r.json())
            .catch(() => ({})),
          accountId
            ? fetch(
                `${API_BASE}/api/shipper/my-profile?account_id=${encodeURIComponent(accountId)}`
              )
                .then((r) => r.json())
                .catch(() => ({}))
            : Promise.resolve({ success: false }),
          accountId
            ? fetch(
                `${API_BASE}/api/shipper/lookup-citizen?account_id=${encodeURIComponent(accountId)}`
              )
                .then((r) => r.json())
                .catch(() => ({}))
            : Promise.resolve({ success: false }),
          fetch(`${API_BASE}/api/admin/shipper/settings`)
            .then((r) => r.json())
            .catch(() => ({})),
        ]);

        if (vRes.success && Array.isArray(vRes.data)) {
          const map = {};
          vRes.data.forEach((g) => {
            map[g.step_key] = { text: g.speech_text, rate: Number(g.speech_rate || 1.1) };
          });
          setVoiceGuides(map);
          if (map.STEP_1_WELCOME?.text) {
            setActiveSpeechText(map.STEP_1_WELCOME.text);
          }
        }

        let mergedOpts = { ...DEFAULT_MASTER_OPTS };
        if (mRes.success && mRes.grouped) {
          mergedOpts = {
            LICENSE_TYPE: mRes.grouped.LICENSE_TYPE?.length
              ? mRes.grouped.LICENSE_TYPE
              : DEFAULT_MASTER_OPTS.LICENSE_TYPE,
            VEHICLE_TYPE: mRes.grouped.VEHICLE_TYPE?.length
              ? mRes.grouped.VEHICLE_TYPE
              : DEFAULT_MASTER_OPTS.VEHICLE_TYPE,
            VEHICLE_BRAND: mRes.grouped.VEHICLE_BRAND?.length
              ? mRes.grouped.VEHICLE_BRAND
              : DEFAULT_MASTER_OPTS.VEHICLE_BRAND,
            REG_TYPE: mRes.grouped.REG_TYPE?.length
              ? mRes.grouped.REG_TYPE
              : DEFAULT_MASTER_OPTS.REG_TYPE,
          };
          setMasterOpts(mergedOpts);
        }

        if (sRes?.success && sRes?.settings) {
          setSettings((prev) => ({ ...prev, ...sRes.settings }));
        }

        const citizenFromApi = cRes?.success && cRes?.citizen ? cRes.citizen : null;

        if (pRes.success) {
          if (pRes.settings) setSettings((prev) => ({ ...prev, ...pRes.settings }));
          if (pRes.shipper) {
            setShipper(pRes.shipper);
            const lockedCitizen =
              citizenFromApi?.citizen_id ||
              loginCitizenIdRaw ||
              pRes.shipper.citizen_id ||
              "";
            setForm((prev) => ({
              ...prev,
              ...pRes.shipper,
              citizen_id: formatCitizenIdValue(lockedCitizen),
              full_name: pRes.shipper.full_name || citizenFromApi?.full_name || prev.full_name,
              phone: String(
                pRes.shipper.phone || citizenFromApi?.phone || prev.phone || ""
              )
                .replace(/\D/g, "")
                .slice(0, 10),
              avatar_url: pRes.shipper.avatar_url || citizenFromApi?.avatar_url || prev.avatar_url,
              license_expiry_date: pRes.shipper.license_expiry_date?.slice(0, 10) || "",
              vehicle_reg_date: pRes.shipper.vehicle_reg_date?.slice(0, 10) || "",
              tax_expiry_date: pRes.shipper.tax_expiry_date?.slice(0, 10) || "",
              prb_expiry_date: pRes.shipper.prb_expiry_date?.slice(0, 10) || "",
            }));
          } else {
            const lockedCitizen = citizenFromApi?.citizen_id || loginCitizenIdRaw || "";
            setForm((prev) => ({
              ...prev,
              citizen_id: formatCitizenIdValue(lockedCitizen),
              full_name: citizenFromApi?.full_name || prev.full_name || loginFullName,
              phone: String(citizenFromApi?.phone || prev.phone || loginPhone)
                .replace(/\D/g, "")
                .slice(0, 10),
              avatar_url: citizenFromApi?.avatar_url || prev.avatar_url || loginAvatar,
              license_type: prev.license_type || mergedOpts.LICENSE_TYPE[0]?.option_code || "",
              vehicle_type: prev.vehicle_type || mergedOpts.VEHICLE_TYPE[0]?.option_code || "",
              vehicle_brand: prev.vehicle_brand || mergedOpts.VEHICLE_BRAND[0]?.option_label || "",
              vehicle_reg_type:
                prev.vehicle_reg_type || mergedOpts.REG_TYPE[0]?.option_label || "",
            }));
          }
        } else if (citizenFromApi) {
          setForm((prev) => ({
            ...prev,
            citizen_id: formatCitizenIdValue(citizenFromApi.citizen_id || loginCitizenIdRaw),
            full_name: citizenFromApi.full_name || prev.full_name,
            phone: String(citizenFromApi.phone || prev.phone || "")
              .replace(/\D/g, "")
              .slice(0, 10),
            avatar_url: citizenFromApi.avatar_url || prev.avatar_url,
          }));
        }
      } finally {
        setLoading(false);
      }
    };
    init();
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, [accountId, loginCitizenIdRaw, loginFullName, loginPhone, loginAvatar]);

  useEffect(() => {
    if (loading || (shipper && shipper.approval_status !== "NEEDS_REVISION")) return;
    const key = STEP_VOICE_KEYS[step];
    if (!voiceGuides[key]?.text) return;
    if (!hasSpokenInitial && step === 1) {
      setHasSpokenInitial(true);
    }
    speakGuide(key);
  }, [step, loading, shipper, voiceGuides, hasSpokenInitial, speakGuide]);

  const checkReferrer = useCallback(
    async (phone) => {
      setIsCheckingReferrer(true);
      try {
        const res = await fetch(`${API_BASE}/api/users/referrer/${phone}`);
        const data = await res.json();
        if (data.success) {
          if (accountId && String(data.data?.account_id) === String(accountId)) {
            setReferrerInfo({ selfError: true });
          } else {
            setReferrerInfo(data.data);
            const refFullName = `${data.data.first_name || ""} ${data.data.last_name || ""}`.trim();
            speakGuide(
              "EVT_REFERRER_FOUND",
              { referrer_name: refFullName },
              `พบข้อมูลผู้แนะนำ คุณ${refFullName} เรียบร้อยแล้วครับ`
            );
          }
        } else {
          setReferrerInfo({ notFound: true });
        }
      } catch (e) {
        console.error(e);
      }
      setIsCheckingReferrer(false);
    },
    [accountId, speakGuide]
  );

  useEffect(() => {
    if (resolvedRefRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const fromUrl = (params.get("ref") || "").trim();
    const fromStorage = (localStorage.getItem(REF_STORAGE_KEY) || "").trim();
    const refParam = fromUrl || fromStorage;
    if (!refParam) return;

    resolvedRefRef.current = true;
    try {
      localStorage.setItem(REF_STORAGE_KEY, refParam);
    } catch {
      // ignore
    }

    const digitsOnly = refParam.replace(/\D/g, "");
    if (/^0\d{9}$/.test(digitsOnly)) {
      setReferrerPhone(digitsOnly);
      setIsReferrerLocked(true);
      return;
    }

    let cancelled = false;
    setIsCheckingReferrer(true);
    fetch(`${API_BASE}/api/referrers/resolve?ref=${encodeURIComponent(refParam)}`)
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        const rawPhone =
          data?.referrer_phone ||
          data?.phone ||
          data?.data?.phone ||
          data?.data?.phone_number ||
          "";
        const cleanPhone = String(rawPhone).replace(/\D/g, "").slice(0, 10);
        if (/^0\d{9}$/.test(cleanPhone)) {
          setReferrerPhone(cleanPhone);
          setIsReferrerLocked(true);
          if (data.data) setReferrerInfo(data.data);
        }
      })
      .catch(() => {})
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
    } else if (!isReferrerLocked) {
      setReferrerInfo(null);
    }
  }, [referrerPhone, isReferrerLocked, checkReferrer]);

  const handleGetCurrentGPS = () => {
    if (!navigator.geolocation) return alert("อุปกรณ์นี้ไม่รองรับการดึงพิกัด GPS");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((f) => ({
          ...f,
          base_lat: pos.coords.latitude.toFixed(6),
          base_lng: pos.coords.longitude.toFixed(6),
        }));
        speakGuide(
          "EVT_GPS_PINNED",
          {},
          "บันทึกพิกัดพื้นที่จอดและวิ่งงานเรียบร้อยแล้วครับ"
        );
      },
      () => alert("ไม่สามารถดึงพิกัด GPS ได้ กรุณาอนุญาตการเข้าถึงตำแหน่งบนเบราว์เซอร์")
    );
  };

  const handleUploadImage = async (fieldKey, file) => {
    if (!file) return;
    if (!accountId) {
      if (
        window.confirm(
          "ต้องเข้าสู่ระบบก่อนอัปโหลดรูปภาพครับ (ระบบบันทึกข้อมูลที่คุณกรอกและรหัสผู้แนะนำไว้ให้แล้ว กดตกลงเพื่อไปเข้าสู่ระบบและกลับมาหน้านี้อัตโนมัติ)"
        )
      ) {
        handleGoToLogin();
      }
      return;
    }
    setUploadingField(fieldKey);
    try {
      const blob = await compressImageToBlob(file, { maxSide: 1200, quality: 0.8 });
      const url = await uploadToR2(
        blob,
        "shipper/docs",
        `${fieldKey}-${String(accountId || "guest").slice(0, 6)}`
      );
      setForm((f) => ({ ...f, [fieldKey]: url }));
    } catch (err) {
      alert("อัปโหลดรูปไม่สำเร็จ: " + (err.message || ""));
    } finally {
      setUploadingField("");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!accountId) {
      if (
        window.confirm(
          "กรุณาเข้าสู่ระบบก่อนส่งใบสมัครครับ (ข้อมูลที่คุณกรอกไว้ทั้งหมดจะถูกกู้คืนให้อัตโนมัติหลังเข้าสู่ระบบ)"
        )
      ) {
        handleGoToLogin();
      }
      return;
    }
    const cleanCitizenId = String(form.citizen_id || "").replace(/\D/g, "");
    const cleanPhone = String(form.phone || "").replace(/\D/g, "");
    if (cleanCitizenId.length !== 13) {
      setStep(1);
      return alert("ไม่พบเลขบัตรประชาชน 13 หลักในบัญชีของคุณ กรุณาอัปเดตข้อมูลส่วนตัวก่อนสมัครครับ");
    }
    if (cleanPhone.length !== 10) {
      setStep(1);
      return alert("กรุณากรอกเบอร์โทรศัพท์ให้ครบ 10 หลัก");
    }
    if (!form.base_lat || !form.base_lng) {
      setStep(5);
      return alert("กรุณาปักหมุดพิกัดรถในขั้นตอนที่ 5 ก่อนส่งคำขอครับ");
    }
    const regYearBE = form.vehicle_reg_date
      ? Number(String(form.vehicle_reg_date).slice(0, 4)) + 543
      : new Date().getFullYear() + 543;

    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/api/shipper/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          citizen_id: cleanCitizenId,
          phone: cleanPhone,
          vehicle_reg_year: regYearBE,
          account_id: accountId,
          referrer_account_id:
            referrerInfo && !referrerInfo.notFound && !referrerInfo.selfError
              ? referrerInfo.account_id
              : null,
        }),
      });
      const d = await res.json();
      if (d.success) {
        try {
          localStorage.removeItem(DRAFT_STORAGE_KEY);
          localStorage.removeItem(REF_STORAGE_KEY);
        } catch {
          // ignore
        }
        speakGuide(
          "STEP_6_SUBMIT_DONE",
          { full_name: form.full_name || "ผู้สมัคร" },
          `ขอบคุณครับ คุณ${form.full_name || "ผู้สมัคร"} ระบบได้รับคำขอลงทะเบียนบ้านเราชิปเปอร์เรียบร้อยแล้ว รอเจ้าหน้าที่ตรวจสอบภายใน 24 ชั่วโมงครับ`
        );
        alert(d.message || "ส่งคำขอลงทะเบียนเรียบร้อยแล้ว รอเจ้าหน้าที่ตรวจสอบภายใน 24 ชั่วโมงครับ");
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

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="animate-spin text-emerald-600" size={28} />
      </div>
    );
  }

  const normalizedPackages = normalizeBenefitPackages(
    smartState?.profileState?.settings?.benefit_packages_json ||
      settings?.benefit_packages_json
  );
  const effectiveSettings = {
    ...settings,
    ...(smartState?.profileState?.settings || {}),
    benefit_packages_json: normalizedPackages,
  };

  const renderImageLightbox = () =>
    previewImage && (
      <div
        onClick={() => setPreviewImage(null)}
        className="fixed inset-0 z-[180] bg-black/85 flex items-center justify-center p-4"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full overflow-hidden shadow-2xl"
        >
          <div className="px-4 py-3 flex items-center justify-between border-b border-slate-800 text-white">
            <span className="font-black text-xs truncate">{previewImage.title}</span>
            <button
              type="button"
              onClick={() => setPreviewImage(null)}
              className="p-1 rounded-full bg-slate-800 text-slate-300 hover:text-white"
            >
              <X size={16} />
            </button>
          </div>
          <img
            src={previewImage.url}
            alt={previewImage.title}
            className="w-full max-h-[72vh] object-contain bg-black"
          />
        </div>
      </div>
    );

  const wrapWithNavbars = (content) => (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <div className="sticky top-0 z-40 w-full">
        <TopNavbar userData={userData} />
      </div>
      <div className="flex-1 w-full pt-[84px] pb-[100px]">
        {content}
      </div>
      <div className="fixed bottom-0 left-0 right-0 z-40 w-full">
        <BottomNavbar />
      </div>
      {renderImageLightbox()}
    </div>
  );

  if (
    shipper &&
    shipper.approval_status === "ACTIVE" &&
    queryStep !== "renew" &&
    queryStep !== "payment"
  ) {
    return wrapWithNavbars(
      <div className="max-w-lg mx-auto p-4 py-8 text-center space-y-4">
        <CheckCircle2 size={56} className="text-emerald-600 mx-auto" />
        <h1 className="text-xl font-black text-slate-900">คุณเป็น บ้านเรา Shipper เรียบร้อยแล้ว</h1>
        <p className="text-sm text-slate-600">
          รหัสผู้ให้บริการ: <strong className="text-emerald-700">{shipper.shipper_code}</strong> • ทะเบียน {shipper.license_plate}
        </p>
        <div className="space-y-2.5 pt-2">
          <button
            type="button"
            onClick={() => navigate("/shipper-jobs")}
            className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm flex items-center justify-center gap-2"
          >
            เข้าสู่กระดานรับงาน & จัดการรถ/คนขับ <ArrowRight size={16} />
          </button>
          <button
            type="button"
            onClick={() => navigate("/profile")}
            className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs flex items-center justify-center gap-1.5"
          >
            <SlidersHorizontal size={14} /> ไปที่หน้าโปรไฟล์เพื่อจัดการกองรถ / คนขับ / สัญญาเช่า
          </button>
        </div>
      </div>
    );
  }

  if (shipper && shipper.approval_status === "PENDING_REVIEW") {
    return wrapWithNavbars(
      <div className="max-w-lg mx-auto p-4 py-8 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-sky-100 text-sky-600 flex items-center justify-center mx-auto">
          <ShieldCheck size={36} />
        </div>
        <h1 className="text-xl font-black text-slate-900">ลงทะเบียนส่งคำขอเรียบร้อยแล้ว</h1>
        <p className="text-sm text-slate-600">
          รหัสคำขอ: <strong>{shipper.shipper_code}</strong> • อยู่ระหว่างรอเจ้าหน้าที่ตรวจสอบเอกสาร
        </p>
        <p className="text-xs text-slate-500 leading-relaxed">
          เมื่อลงทะเบียนและได้รับการอนุมัติแล้ว คุณสามารถเข้าไปเพิ่มรถหลายคัน ตั้งโหมดคนขับ/อู่แท็กซี่ให้เช่า กำหนดระยะเวลา และตั้ง PIN 6 หลักได้จากระบบภายในครับ
        </p>
      </div>
    );
  }

  if (
    shipper &&
    (shipper.approval_status === "APPROVED_WAITING_PAYMENT" ||
      queryStep === "payment" ||
      queryStep === "renew")
  ) {
    const isRenewal = queryStep === "renew" && shipper.approval_status === "ACTIVE";
    const shipperCat = resolveBenefitCategoryFromVehicle(
      shipper.vehicle_type,
      masterOpts.VEHICLE_TYPE
    );
    const resolvedPkg =
      smartState?.profileState?.benefit_package || normalizedPackages[shipperCat];

    return wrapWithNavbars(
      <div className="max-w-lg mx-auto p-4 py-4 space-y-4">
        <ShipperPaymentStepCard
          accountId={accountId}
          shipper={shipper}
          settings={effectiveSettings}
          benefitPackage={resolvedPkg}
          isRenewal={isRenewal}
          speakCyrus={(txt) => {
            try {
              if (typeof window !== "undefined" && "speechSynthesis" in window) {
                window.speechSynthesis.cancel();
                const u = new SpeechSynthesisUtterance(txt);
                u.lang = "th-TH";
                window.speechSynthesis.speak(u);
              }
            } catch {}
          }}
          onPaymentSuccess={(resData) => {
            if (resData?.shipper) setShipper(resData.shipper);
            smartState?.refresh?.();
            navigate("/shipper-jobs");
          }}
        />

        {!isRenewal && (
          <ApplicantBenefitPackageCard
            packagesMap={normalizedPackages}
            selectedCategory={shipperCat}
            allowCategorySwitch={false}
            registrationFee={effectiveSettings.registration_fee}
            onPreviewImage={setPreviewImage}
          />
        )}
      </div>
    );
  }

  const failedChecklist = Object.entries(shipper?.review_checklist_json || {}).filter(
    ([, val]) => val && val.passed === false
  );

  const isLifetimeLicense = form.license_expiry_date === LIFETIME_LICENSE_DATE;
  const vehicleAge = calcVehicleAge(form.vehicle_reg_date);
  const licensePrev = calcExpiryPreview(form.license_expiry_date, "ใบขับขี่");
  const taxPrev = calcExpiryPreview(form.tax_expiry_date, "ภาษีรถยนต์");
  const prbPrev = calcExpiryPreview(form.prb_expiry_date, "พ.ร.บ.");
  const displaySpeechText = activeSpeechText || voiceGuides[STEP_VOICE_KEYS[step]]?.text || "";

  const renderExpiryBadge = (prev) => {
    if (!prev) return null;
    const cls =
      prev.status === "EXPIRED"
        ? "bg-rose-50 border-rose-300 text-rose-800"
        : prev.status === "SOON"
        ? "bg-amber-50 border-amber-300 text-amber-800"
        : "bg-emerald-50 border-emerald-300 text-emerald-800";
    return (
      <div className={`mt-1.5 p-2 rounded-xl border text-[11px] font-bold flex items-center justify-between ${cls}`}>
        <span className="flex items-center gap-1">
          <Calendar size={13} /> หมดอายุ: {prev.thaiDate}
        </span>
        <span>
          {prev.diffDays < 0
            ? `หมดอายุแล้ว ${Math.abs(prev.diffDays)} วัน`
            : `เหลืออีก ${prev.diffDays} วัน`}
        </span>
      </div>
    );
  };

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

  return wrapWithNavbars(
    <div className="max-w-2xl mx-auto px-4 space-y-4">
      <div className="bg-slate-900 text-white rounded-2xl p-4 flex items-center justify-between gap-3 shadow-sm">
        <div>
          <h1 className="text-base font-black flex items-center gap-2">
            <Truck className="text-emerald-400" size={20} /> ลงทะเบียน บ้านเรา Shipper
          </h1>
          <p className="text-[11px] text-slate-300 mt-0.5">
            ขั้นตอนที่ {step} จาก 5 • ลงทะเบียนเสร็จแล้วค่อยเพิ่มรถ/คนขับ/สัญญาเช่าในระบบภายในได้ครับ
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

      {!accountId && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-3.5 flex items-center justify-between gap-3 flex-wrap">
          <div className="text-xs text-amber-950 leading-relaxed">
            <div className="font-black text-amber-900">กรุณาเข้าสู่ระบบก่อนอัปโหลดเอกสารและส่งใบสมัคร</div>
            <div>ระบบจะดึงเลขบัตรประชาชนและข้อมูลของคุณให้อัตโนมัติหลังเข้าสู่ระบบครับ</div>
          </div>
          <button
            type="button"
            onClick={handleGoToLogin}
            className="shrink-0 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold flex items-center gap-1.5"
          >
            <LogIn size={14} /> เข้าสู่ระบบตอนนี้
          </button>
        </div>
      )}

      {displaySpeechText && (
        <div className="bg-sky-50 border border-sky-200 rounded-2xl p-3.5 flex items-start justify-between gap-3">
          <div className="text-xs text-sky-950 leading-relaxed">
            <div className="font-black text-sky-800 mb-0.5">AI Cyrus แนะนำ:</div>
            {displaySpeechText}
          </div>
          <button
            type="button"
            onClick={() => speakGuide(STEP_VOICE_KEYS[step])}
            className="shrink-0 px-3 py-1.5 rounded-xl bg-sky-600 text-white text-[11px] font-bold flex items-center gap-1"
          >
            <Volume2 size={13} /> ฟังซ้ำ
          </button>
        </div>
      )}

      {shipper?.approval_status === "NEEDS_REVISION" && (
        <div className="bg-rose-50 border border-rose-300 rounded-2xl p-4 space-y-2">
          <div className="text-xs font-black text-rose-700 flex items-center gap-1.5">
            <AlertTriangle size={16} /> เจ้าหน้าที่ส่งกลับให้แก้ไขเอกสารตามจุดต่อไปนี้:
          </div>
          {failedChecklist.map(([k, v]) => (
            <div key={k} className="text-xs text-rose-800 pl-2">
              - <strong>{k}</strong>: {v.note || "ไม่ผ่านการตรวจสอบ กรุณาอัปโหลดใหม่"}
            </div>
          ))}
          {shipper.admin_review_note && (
            <div className="text-xs text-rose-900 bg-rose-100 p-2 rounded-lg">
              หมายเหตุ: {shipper.admin_review_note}
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-5 gap-1 text-[10px] font-bold text-center">
        {["1. บุคคล", "2. ใบขับขี่", "3. รถ & อายุ", "4. ภาษี/พรบ", "5. พิกัดรถ"].map((label, i) => (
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
        {step === 1 && (
          <div className="space-y-3 text-xs">
            <div className="text-sm font-black text-slate-900 flex items-center gap-1.5">
              1. ยืนยันตัวตนด้วยเลขบัตรประชาชน (ผูกกับบัญชีที่เข้าสู่ระบบ)
            </div>

            <div>
              <label className="font-bold text-slate-600 flex items-center gap-1">
                <Lock size={12} className="text-emerald-600" /> เลขบัตรประชาชนผู้สมัคร (ล็อกตามบัญชี Login แก้ไขไม่ได้)
              </label>
              <input
                type="text"
                readOnly
                disabled
                value={form.citizen_id || (accountId ? "กำลังโหลดข้อมูล..." : "กรุณาเข้าสู่ระบบก่อน")}
                onKeyDown={(e) => e.preventDefault()}
                className="w-full mt-1 rounded-xl border border-slate-300 bg-slate-100 text-slate-700 px-3 py-2.5 text-sm font-black tracking-wider cursor-not-allowed select-none"
              />
              <p className="text-[11px] text-emerald-700 font-bold mt-1">
                - ระบบดึงเลขบัตรประชาชนจากบัญชีที่คุณเข้าสู่ระบบโดยอัตโนมัติ เพื่อความปลอดภัยในการเชื่อมกระเป๋าเงิน Wallet
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-slate-600">ชื่อ - นามสกุล *</label>
                <input
                  value={form.full_name}
                  onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))}
                  className="w-full mt-1 rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-600">เบอร์โทรศัพท์ *</label>
                  <button
                    type="button"
                    onClick={() => setActiveNumPadField((v) => (v === "phone" ? null : "phone"))}
                    className="text-[11px] font-extrabold text-emerald-700 underline"
                  >
                    {activeNumPadField === "phone" ? "ซ่อนแป้นตัวเลข" : "กดแป้นตัวเลข"}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveNumPadField((v) => (v === "phone" ? null : "phone"))}
                  className="w-full mt-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-left font-bold flex items-center justify-between"
                >
                  <span className={form.phone ? "text-slate-900 font-mono text-sm" : "text-slate-400"}>
                    {form.phone || "แตะเพื่อกดเบอร์โทร 10 หลัก"}
                  </span>
                  <span className="text-[10px] text-slate-400">{(form.phone || "").length}/10</span>
                </button>
                {activeNumPadField === "phone" && (
                  <div className="mt-2 max-w-[250px] mx-auto">
                    <CompactNumPad
                      value={form.phone}
                      onChange={(val) => setForm((f) => ({ ...f, phone: val }))}
                      maxLength={10}
                      mask={false}
                    />
                  </div>
                )}
              </div>
            </div>

            {form.avatar_url && (
              <div className="flex items-center gap-3 bg-slate-50 p-2.5 rounded-xl border">
                <img src={form.avatar_url} alt="profile" className="w-12 h-12 rounded-full object-cover" />
                <div className="text-xs text-emerald-700 font-bold">ดึงรูปโปรไฟล์จากระบบบ้านเราเรียบร้อยแล้ว</div>
              </div>
            )}

            <div className="bg-sky-50/70 p-3.5 rounded-2xl border border-sky-200 mt-2 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="font-extrabold text-sky-900 text-xs flex items-center gap-1.5">
                  <Users size={15} className="text-sky-600 shrink-0" /> ผู้แนะนำการสมัคร (ถ้ามี)
                </label>
                {!isReferrerLocked && (
                  <button
                    type="button"
                    onClick={() => setActiveNumPadField((v) => (v === "referrer" ? null : "referrer"))}
                    className="text-[11px] font-extrabold text-sky-700 underline shrink-0"
                  >
                    {activeNumPadField === "referrer" ? "ซ่อนแป้น" : "กดแป้นตัวเลข"}
                  </button>
                )}
              </div>

              {isReferrerLocked ? (
                <div className="w-full rounded-xl border border-sky-300 px-3 py-2 text-xs font-bold font-mono bg-slate-200 text-slate-700 select-none">
                  {referrerPhone}
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setActiveNumPadField((v) => (v === "referrer" ? null : "referrer"))}
                    className="w-full rounded-xl border border-sky-300 bg-white px-3 py-2 text-left text-xs font-bold flex items-center justify-between"
                  >
                    <span className={referrerPhone ? "text-slate-900 font-mono text-sm" : "text-slate-400"}>
                      {referrerPhone || "แตะกดเบอร์ผู้แนะนำ 10 หลัก (ไม่บังคับ)"}
                    </span>
                    <span className="text-[10px] text-slate-400">{referrerPhone.length}/10</span>
                  </button>
                  {activeNumPadField === "referrer" && (
                    <div className="mt-2 max-w-[250px] mx-auto">
                      <CompactNumPad
                        value={referrerPhone}
                        onChange={(val) => setReferrerPhone(val)}
                        maxLength={10}
                        mask={false}
                      />
                    </div>
                  )}
                </>
              )}
              {isReferrerLocked && (
                <p className="text-[11px] text-emerald-700 font-bold">
                  ฝังเบอร์ผู้แนะนำจากลิงก์เชิญแล้ว (ล็อกอัตโนมัติ แก้ไขไม่ได้)
                </p>
              )}

              {isCheckingReferrer ? (
                <p className="text-xs text-sky-600 font-bold flex items-center gap-1">
                  <RefreshCcw size={12} className="animate-spin" /> กำลังค้นหาข้อมูลผู้แนะนำ...
                </p>
              ) : referrerInfo && !referrerInfo.notFound && !referrerInfo.selfError ? (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-3">
                  {referrerInfo.profile_image ? (
                    <img
                      src={referrerInfo.profile_image}
                      alt={referrerInfo.first_name}
                      className="w-12 h-12 rounded-full object-cover border-2 border-emerald-400 shrink-0 bg-white"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-emerald-100 border-2 border-emerald-300 flex items-center justify-center text-emerald-700 font-bold text-base shrink-0">
                      {(referrerInfo.first_name || "ส").charAt(0)}
                    </div>
                  )}
                  <div className="min-w-0 text-xs">
                    <div className="font-bold text-emerald-700 flex items-center gap-1">
                      <CheckCircle2 size={13} /> พบข้อมูลผู้แนะนำ
                    </div>
                    <div className="font-black text-slate-800 truncate">
                      {referrerInfo.first_name} {referrerInfo.last_name}
                      {referrerInfo.nickname ? ` (${referrerInfo.nickname})` : ""}
                    </div>
                    <div className="text-[11px] text-emerald-800 truncate">
                      หมู่ {referrerInfo.village_no || "-"} {referrerInfo.village_name || ""}
                      {referrerInfo.province
                        ? ` จ.${referrerInfo.province.replace(/^จ\.|^จังหวัด/, "").trim()}`
                        : ""}
                    </div>
                  </div>
                </div>
              ) : referrerInfo?.selfError ? (
                <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-xs font-bold text-amber-700 flex items-center gap-1">
                  <AlertTriangle size={13} /> ไม่สามารถใช้เบอร์โทรของตัวเองเป็นผู้แนะนำได้ครับ
                </div>
              ) : referrerInfo?.notFound ? (
                <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-xs font-bold text-rose-600 flex items-center gap-1">
                  <XCircle size={13} /> ไม่พบข้อมูลเบอร์โทรศัพท์นี้ในระบบ
                </div>
              ) : null}
            </div>

            {/* การ์ดแสดงรายการของแถมและรูปภาพจริงจาก R2 ในหน้าแรก */}
            <div className="pt-2">
              <ApplicantBenefitPackageCard
                packagesMap={normalizedPackages}
                selectedCategory={selectedBenefitCat}
                onSelectCategory={setSelectedBenefitCat}
                registrationFee={effectiveSettings.registration_fee}
                onPreviewImage={setPreviewImage}
              />
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-3 text-xs">
            <div className="text-sm font-black text-slate-900">2. ข้อมูลใบอนุญาตขับขี่</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-slate-600">ประเภทใบขับขี่ *</label>
                <select
                  value={form.license_type}
                  onChange={(e) => {
                    const code = e.target.value;
                    const found = masterOpts.LICENSE_TYPE.find((x) => x.option_code === code);
                    setForm((f) => ({ ...f, license_type: code }));
                    if (found) {
                      speakGuide(
                        "EVT_LICENSE_SELECTED",
                        { license_label: found.option_label },
                        `คุณเลือก${found.option_label}ครับ กรุณาเลือกวันหมดอายุใบขับขี่ตามปฏิทินไทยครับ`
                      );
                    }
                  }}
                  className="w-full mt-1 rounded-xl border border-slate-300 px-3 py-2"
                >
                  {masterOpts.LICENSE_TYPE.map((t) => (
                    <option key={t.option_code} value={t.option_code}>
                      {t.option_label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label className="font-bold text-slate-600">วันหมดอายุใบขับขี่ (พ.ศ.) *</label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer select-none text-[11px] font-extrabold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                    <input
                      type="checkbox"
                      checked={isLifetimeLicense}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setForm((f) => ({ ...f, license_expiry_date: LIFETIME_LICENSE_DATE }));
                          speakGuide(
                            "EVT_LICENSE_LIFETIME",
                            {},
                            "คุณเลือกใบขับขี่ตลอดชีพ ไม่มีวันหมดอายุเรียบร้อยแล้วครับ"
                          );
                        } else {
                          setForm((f) => ({ ...f, license_expiry_date: "" }));
                        }
                      }}
                      className="w-3.5 h-3.5 accent-emerald-600 rounded"
                    />
                    <span>ใบขับขี่ตลอดชีพ</span>
                  </label>
                </div>

                {isLifetimeLicense ? (
                  <div className="mt-1.5 p-2.5 rounded-xl border bg-emerald-50 border-emerald-300 text-emerald-800 text-xs font-extrabold flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <CheckCircle2 size={14} /> ใบขับขี่ตลอดชีพ
                    </span>
                    <span>ใช้งานได้ตลอดชีพ (ไม่มีวันหมดอายุ)</span>
                  </div>
                ) : (
                  <>
                    <div className="mt-1">
                      <ThaiDateTimePicker
                        value={form.license_expiry_date}
                        onChange={(val) => {
                          const cleanDate = String(val || "").slice(0, 10);
                          setForm((f) => ({ ...f, license_expiry_date: cleanDate }));
                          const prev = calcExpiryPreview(cleanDate, "ใบขับขี่");
                          if (prev) {
                            speakGuide(
                              "EVT_LICENSE_EXPIRY",
                              { thai_date: prev.thaiDate, days_left: String(prev.diffDays) },
                              `วันหมดอายุใบขับขี่ ${prev.thaiDate} เหลืออายุการใช้งานอีก ${prev.diffDays} วันครับ`
                            );
                          }
                        }}
                        placeholder="เลือกวันหมดอายุใบขับขี่ (พ.ศ.)"
                      />
                    </div>
                    {renderExpiryBadge(licensePrev)}
                  </>
                )}
              </div>
            </div>
            {renderUploadBox("license_image_url", "ภาพถ่ายใบขับขี่ (ชัดเจนเห็นวันหมดอายุ หรือข้อความตลอดชีพ)")}
          </div>
        )}

        {step === 3 && (
          <div className="space-y-3 text-xs">
            <div className="text-sm font-black text-slate-900">3. ข้อมูลรถ อายุรถ และภาพถ่าย 4 ด้าน</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-slate-600">ประเภทรถที่ลงทะเบียน *</label>
                <select
                  value={form.vehicle_type}
                  onChange={(e) => {
                    const code = e.target.value;
                    const found = masterOpts.VEHICLE_TYPE.find((x) => x.option_code === code);
                    setForm((f) => ({ ...f, vehicle_type: code }));
                    if (found) {
                      speakGuide(
                        "EVT_VEHICLE_SELECTED",
                        { vehicle_label: found.option_label, brand: form.vehicle_brand },
                        `คุณเลือกลงทะเบียน${found.option_label} ยี่ห้อ ${form.vehicle_brand} ครับ`
                      );
                    }
                  }}
                  className="w-full mt-1 rounded-xl border border-slate-300 px-3 py-2"
                >
                  {masterOpts.VEHICLE_TYPE.map((v) => (
                    <option key={v.option_code} value={v.option_code}>
                      {v.option_label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-600">ยี่ห้อรถ *</label>
                <select
                  value={form.vehicle_brand}
                  onChange={(e) => {
                    const brandLabel = e.target.value;
                    const foundVeh = masterOpts.VEHICLE_TYPE.find(
                      (x) => x.option_code === form.vehicle_type
                    );
                    setForm((f) => ({ ...f, vehicle_brand: brandLabel }));
                    speakGuide(
                      "EVT_VEHICLE_SELECTED",
                      { vehicle_label: foundVeh?.option_label || "รถ", brand: brandLabel },
                      `คุณเลือกลงทะเบียน${foundVeh?.option_label || "รถ"} ยี่ห้อ ${brandLabel} ครับ`
                    );
                  }}
                  className="w-full mt-1 rounded-xl border border-slate-300 px-3 py-2"
                >
                  {masterOpts.VEHICLE_BRAND.map((b) => (
                    <option key={b.option_code} value={b.option_label}>
                      {b.option_label}
                    </option>
                  ))}
                </select>
              </div>

              {/* การ์ดแสดงชุดของแถมและรูปภาพจาก R2 ที่ตรงกับประเภทรถที่เลือก */}
              <div className="md:col-span-2">
                <ApplicantBenefitPackageCard
                  packagesMap={normalizedPackages}
                  selectedCategory={selectedBenefitCat}
                  onSelectCategory={setSelectedBenefitCat}
                  registrationFee={effectiveSettings.registration_fee}
                  onPreviewImage={setPreviewImage}
                />
              </div>

              <div className="md:col-span-2">
                <label className="font-bold text-slate-600">วัน/เดือน/ปี จดทะเบียนรถ (พ.ศ. ตามเล่มทะเบียน) *</label>
                <div className="mt-1">
                  <ThaiDateTimePicker
                    value={form.vehicle_reg_date}
                    onChange={(val) => {
                      const cleanDate = String(val || "").slice(0, 10);
                      setForm((f) => ({ ...f, vehicle_reg_date: cleanDate }));
                      const age = calcVehicleAge(cleanDate);
                      if (age) {
                        speakGuide(
                          "EVT_VEHICLE_AGE",
                          { age_label: age.label },
                          `รถของคุณมีอายุการใช้งาน ${age.label} ครับ`
                        );
                      }
                    }}
                    placeholder="เลือกวัน/เดือน/ปี ที่จดทะเบียนรถ (พ.ศ.)"
                  />
                </div>
                {vehicleAge && (
                  <div
                    className={`mt-1.5 p-2.5 rounded-xl border text-xs font-extrabold flex items-center justify-between ${
                      vehicleAge.warning
                        ? "bg-amber-50 border-amber-300 text-amber-800"
                        : "bg-emerald-50 border-emerald-300 text-emerald-800"
                    }`}
                  >
                    <span>อายุรถคำนวณได้: {vehicleAge.label}</span>
                    <span>
                      {vehicleAge.warning
                        ? "รถอายุเกิน 10 ปี (รอเจ้าหน้าที่พิจารณา)"
                        : "อายุรถอยู่ในเกณฑ์ดี"}
                    </span>
                  </div>
                )}
              </div>
              <div className="md:col-span-2">
                <label className="font-bold text-slate-600">ประเภทการจดทะเบียน *</label>
                <select
                  value={form.vehicle_reg_type}
                  onChange={(e) => setForm((f) => ({ ...f, vehicle_reg_type: e.target.value }))}
                  className="w-full mt-1 rounded-xl border border-slate-300 px-3 py-2"
                >
                  {masterOpts.REG_TYPE.map((r) => (
                    <option key={r.option_code} value={r.option_label}>
                      {r.option_label}
                    </option>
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

        {step === 4 && (
          <div className="space-y-3 text-xs">
            <div className="text-sm font-black text-slate-900">4. วันหมดอายุภาษีรถ และ พ.ร.บ. (ปฏิทินไทย)</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-slate-600">วันหมดอายุภาษีรถยนต์ (ป้ายวงกลม) *</label>
                <div className="mt-1">
                  <ThaiDateTimePicker
                    value={form.tax_expiry_date}
                    onChange={(val) => {
                      const cleanDate = String(val || "").slice(0, 10);
                      setForm((f) => ({ ...f, tax_expiry_date: cleanDate }));
                      const prev = calcExpiryPreview(cleanDate, "ภาษีรถยนต์");
                      if (prev) {
                        speakGuide(
                          "EVT_TAX_EXPIRY",
                          { thai_date: prev.thaiDate, days_left: String(prev.diffDays) },
                          `วันหมดอายุป้ายภาษีรถยนต์ ${prev.thaiDate} เหลืออีก ${prev.diffDays} วันครับ`
                        );
                      }
                    }}
                    placeholder="เลือกวันหมดอายุภาษี (พ.ศ.)"
                  />
                </div>
                {renderExpiryBadge(taxPrev)}
              </div>
              <div>
                <label className="font-bold text-slate-600">วันหมดอายุ พ.ร.บ. *</label>
                <div className="mt-1">
                  <ThaiDateTimePicker
                    value={form.prb_expiry_date}
                    onChange={(val) => {
                      const cleanDate = String(val || "").slice(0, 10);
                      setForm((f) => ({ ...f, prb_expiry_date: cleanDate }));
                      const prev = calcExpiryPreview(cleanDate, "พ.ร.บ.");
                      if (prev) {
                        speakGuide(
                          "EVT_PRB_EXPIRY",
                          { thai_date: prev.thaiDate, days_left: String(prev.diffDays) },
                          `วันหมดอายุ พ.ร.บ. ${prev.thaiDate} เหลืออีก ${prev.diffDays} วันครับ`
                        );
                      }
                    }}
                    placeholder="เลือกวันหมดอายุ พ.ร.บ. (พ.ศ.)"
                  />
                </div>
                {renderExpiryBadge(prbPrev)}
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {renderUploadBox("tax_image_url", "ภาพถ่ายป้ายภาษีรถ")}
              {renderUploadBox("prb_image_url", "ภาพถ่ายเอกสาร พ.ร.บ.")}
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-3 text-xs">
            <div className="text-sm font-black text-slate-900 flex items-center gap-1.5">
              <MapPin size={16} className="text-emerald-600" /> 5. ปักหมุดพิกัดพื้นที่จอด/วิ่งงานจริงของรถ
            </div>
            <p className="text-[11px] text-slate-600">
              กรุณากดดึงพิกัดปัจจุบันหรือระบุจุดที่รถจอดวิ่งงานจริง เพื่อให้ระบบส่งงานใกล้คุณได้แม่นยำครับ
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleGetCurrentGPS}
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-extrabold flex items-center gap-1.5"
              >
                <Crosshair size={14} /> ดึงพิกัด GPS ปัจจุบันของรถ
              </button>
              <button
                type="button"
                onClick={() => setMapType((m) => (m === "m" ? "k" : "m"))}
                className="px-3 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold flex items-center gap-1"
              >
                <Layers size={14} /> {mapType === "m" ? "สลับเป็นดาวเทียม" : "สลับเป็นแผนที่ถนน"}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setActiveNumPadField((v) => (v === "base_lat" ? null : "base_lat"))}
                className={`p-2 rounded-xl border text-left ${
                  activeNumPadField === "base_lat" ? "bg-emerald-50 border-emerald-500" : "bg-slate-50 border-slate-300"
                }`}
              >
                <div className="text-[10px] font-bold text-slate-600">ละติจูด (Lat) *</div>
                <div className="text-xs font-black font-mono text-slate-900 mt-0.5 truncate">
                  {form.base_lat || "แตะกดเลข..."}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveNumPadField((v) => (v === "base_lng" ? null : "base_lng"))}
                className={`p-2 rounded-xl border text-left ${
                  activeNumPadField === "base_lng" ? "bg-emerald-50 border-emerald-500" : "bg-slate-50 border-slate-300"
                }`}
              >
                <div className="text-[10px] font-bold text-slate-600">ลองจิจูด (Lng) *</div>
                <div className="text-xs font-black font-mono text-slate-900 mt-0.5 truncate">
                  {form.base_lng || "แตะกดเลข..."}
                </div>
              </button>
            </div>

            {(activeNumPadField === "base_lat" || activeNumPadField === "base_lng") && (
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 max-w-[250px] mx-auto">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                  <span>{activeNumPadField === "base_lat" ? "กรอกละติจูด (Lat)" : "กรอกลองจิจูด (Lng)"}</span>
                  <button
                    type="button"
                    onClick={() => setActiveNumPadField(null)}
                    className="text-emerald-700 underline text-[10px]"
                  >
                    เสร็จสิ้น
                  </button>
                </div>
                <CompactNumPad
                  allowDecimal={true}
                  maxLength={12}
                  value={String(form[activeNumPadField] || "")}
                  onChange={(val) => setForm((f) => ({ ...f, [activeNumPadField]: val }))}
                />
              </div>
            )}

            <div>
              <label className="font-bold text-slate-600">จุดสังเกต / พื้นที่วิ่งงานประจำ</label>
              <input
                value={form.base_address}
                onChange={(e) => setForm((f) => ({ ...f, base_address: e.target.value }))}
                placeholder="เช่น หน้าตลาดบ้านขมวด ต.นายม อ.เมืองเพชรบูรณ์"
                className="w-full mt-1 rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            {form.base_lat && form.base_lng && (
              <iframe
                title="shipper-base-map"
                className="w-full h-56 rounded-2xl border"
                src={`https://maps.google.com/maps?q=${form.base_lat},${form.base_lng}&t=${mapType}&z=16&output=embed`}
              />
            )}
          </div>
        )}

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
          {step < 5 ? (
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