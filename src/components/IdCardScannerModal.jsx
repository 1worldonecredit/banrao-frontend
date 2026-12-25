import React, { useState, useRef, useEffect } from "react";
import {
  Camera, Upload, X, ScanLine, CheckCircle2, AlertTriangle, Loader2, Save,
  RotateCcw, Home, UserCheck, PlusCircle, ShieldCheck, ShieldAlert, CalendarClock
} from "lucide-react";
import {
  DOC_TYPE_OPTIONS,
  STAY_CATEGORY_OPTIONS,
  formatThaiCitizenId,
  inspectThaiCitizenId,
  evaluateStayStatus,
} from "../utils/thaiCitizenId";

const RAW_API_URL = import.meta.env.VITE_API_URL || "[https://api.banrao.life](https://api.banrao.life)";
const API_URL = String(RAW_API_URL).trim().replace(/^\[.*\]\((.*)\)$/, "$1").replace(/\/+$/, "");

const thaiMonths = [
  "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
  "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม",
];
const currentThaiYear = new Date().getFullYear() + 543;
const years = Array.from({ length: 120 }, (_, i) => currentThaiYear - i);
const days = Array.from({ length: 31 }, (_, i) => i + 1);

function compressImageFile(file, maxSide = 1280, quality = 0.84) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("ไม่สามารถอ่านไฟล์รูปภาพได้"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("ไฟล์นี้ไม่ใช่รูปภาพที่รองรับ"));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          if (width >= height) {
            height = Math.round((height * maxSide) / width);
            width = maxSide;
          } else {
            width = Math.round((width * maxSide) / height);
            height = maxSide;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        canvas.getContext("2d").drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export default function IdCardScannerModal({
  isOpen, onClose, villageId, accountId = null, currentGps = null,
  households = [], selectedHousehold = null, onSavedSuccess,
}) {
  const cameraInputRef = useRef(null);
  const galleryInputRef = useRef(null);

  const [step, setStep] = useState("CAPTURE");
  const [previewUrl, setPreviewUrl] = useState("");
  const [isScanning, setIsScanning] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [debugError, setDebugError] = useState("");

  const [houseMode, setHouseMode] = useState("EXISTING");
  const [targetHouseholdId, setTargetHouseholdId] = useState("");
  const [newHouseNo, setNewHouseNo] = useState("");
  const [newHouseExpectedCount, setNewHouseExpectedCount] = useState("1");

  const [scanMeta, setScanMeta] = useState({
    address_full: "", duplicate_member: null, server_amphure_text: "",
  });

  const [form, setForm] = useState({
    doc_type: "THAI_ID",
    is_foreigner: false,
    citizen_id: "",
    passport_no: "",
    work_permit_no: "",
    nationality: "ไทย",
    stay_category: "THAI_CITIZEN",
    stay_permit_expiry_date: "",
    first_name: "",
    last_name: "",
    nickname: "",
    gender: "",
    birth_day: "",
    birth_month: "",
    birth_year: "",
    full_date_of_birth: "",
    resident_type: "REGISTERED",
    relationship: "ผู้อาศัย",
    status: "ACTIVE",
    note: "",
  });

  const [savedSummary, setSavedSummary] = useState(null);

  useEffect(() => {
    if (isOpen) resetForNextScan();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const resetForNextScan = () => {
    setStep("CAPTURE");
    setPreviewUrl("");
    setErrorMsg("");
    setDebugError("");
    setSavedSummary(null);
    setScanMeta({ address_full: "", duplicate_member: null, server_amphure_text: "" });
    if (selectedHousehold?.household_id) {
      setHouseMode("EXISTING");
      setTargetHouseholdId(String(selectedHousehold.household_id));
    } else if (households.length > 0) {
      setHouseMode("EXISTING");
      setTargetHouseholdId(String(households[0].household_id));
    } else {
      setHouseMode("CREATE_NEW");
      setTargetHouseholdId("");
    }
    setNewHouseNo("");
    setNewHouseExpectedCount("1");
  };

  if (!isOpen) return null;

  const docInfo = DOC_TYPE_OPTIONS.find((d) => d.value === form.doc_type) || DOC_TYPE_OPTIONS[0];
  const needs13DigitValidation = docInfo.uses13Digit || String(form.citizen_id || "").replace(/\D/g, "").length > 0;
  const idInspection = needs13DigitValidation ? inspectThaiCitizenId(form.citizen_id) : null;
  const stayBadge = form.is_foreigner || form.doc_type !== "THAI_ID"
    ? evaluateStayStatus(form.stay_permit_expiry_date, form.stay_category)
    : null;

  const handleDocTypeChange = (nextDocType) => {
    const info = DOC_TYPE_OPTIONS.find((d) => d.value === nextDocType) || DOC_TYPE_OPTIONS[0];
    const nextForeigner = info.isForeigner;
    let nextStayCat = form.stay_category;
    if (nextDocType === "THAI_ID") nextStayCat = "THAI_CITIZEN";
    else if (nextDocType === "PINK_CARD") nextStayCat = "PINK_CARD_RESIDENT";
    else if (nextDocType === "WORK_PERMIT") nextStayCat = "WORK_MOU";
    else if (nextDocType === "BORDER_PASS") nextStayCat = "BORDER_PASS";
    else if (nextStayCat === "THAI_CITIZEN") nextStayCat = "TOURIST";

    setForm((prev) => ({
      ...prev,
      doc_type: nextDocType,
      is_foreigner: nextForeigner,
      nationality: nextForeigner ? (prev.nationality === "ไทย" ? "" : prev.nationality) : "ไทย",
      stay_category: nextStayCat,
      stay_permit_expiry_date: nextDocType === "THAI_ID" ? "" : prev.stay_permit_expiry_date,
    }));
  };

  const handleFileSelected = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    setErrorMsg("");
    setDebugError("");
    setIsScanning(true);

    try {
      const compressedDataUrl = await compressImageFile(file, 1280, 0.84);
      setPreviewUrl(compressedDataUrl);

      const res = await fetch(`${API_URL}/api/ai/scan-id-card`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          image_base64: compressedDataUrl,
          mime_type: "image/jpeg",
          village_id: villageId,
        }),
      });

      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        throw new Error(`เซิร์ฟเวอร์ตอบกลับผิดรูปแบบ (HTTP ${res.status})`);
      }

      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMsg(json.message || "ไม่สามารถอ่านข้อมูลจากบัตรได้ กรุณาถ่ายใหม่อีกครั้ง");
        setDebugError(json.debug_error || "");
        setIsScanning(false);
        return;
      }

      const d = json.data || {};
      setScanMeta({
        address_full: d.address_full || "",
        duplicate_member: json.duplicate_member || null,
        server_amphure_text: d.citizen_id_analysis?.breakdown?.group2?.meaning || "",
      });

      if (json.matched_household?.household_id) {
        setHouseMode("EXISTING");
        setTargetHouseholdId(String(json.matched_household.household_id));
      } else if (selectedHousehold?.household_id) {
        setHouseMode("EXISTING");
        setTargetHouseholdId(String(selectedHousehold.household_id));
        if (d.house_no) setNewHouseNo(d.house_no);
      } else if (d.house_no) {
        setHouseMode("CREATE_NEW");
        setNewHouseNo(d.house_no);
        setNewHouseExpectedCount("1");
      } else if (households.length > 0) {
        setHouseMode("EXISTING");
        setTargetHouseholdId(String(households[0].household_id));
      } else {
        setHouseMode("CREATE_NEW");
      }

      const isForeign = Boolean(d.is_foreigner);
      setForm({
        doc_type: d.doc_type || (isForeign ? "PASSPORT" : "THAI_ID"),
        is_foreigner: isForeign,
        citizen_id: formatThaiCitizenId(d.citizen_id || ""),
        passport_no: d.passport_no || "",
        work_permit_no: d.work_permit_no || "",
        nationality: isForeign ? (d.nationality || "") : "ไทย",
        stay_category: d.stay_category || (isForeign ? "TOURIST" : "THAI_CITIZEN"),
        stay_permit_expiry_date: d.stay_permit_expiry_date || "",
        first_name: d.first_name || "",
        last_name: d.last_name || "",
        nickname: "",
        gender: d.gender || "",
        birth_day: d.birth_day || "",
        birth_month: d.birth_month || "",
        birth_year: d.birth_year || "",
        full_date_of_birth: d.date_of_birth || "",
        resident_type: isForeign && d.doc_type !== "PINK_CARD" ? "NON_REGISTERED" : "REGISTERED",
        relationship: isForeign && d.doc_type !== "PINK_CARD" ? "เช่ารายเดือน" : "ผู้อาศัย",
        status: "ACTIVE",
        note: "",
      });

      setStep("REVIEW");
    } catch (err) {
      setErrorMsg(err.message || "เกิดข้อผิดพลาดระหว่างสแกนบัตร");
    } finally {
      setIsScanning(false);
    }
  };

  const handleSaveScannedMember = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setDebugError("");

    if (needs13DigitValidation && (!idInspection || !idInspection.valid)) {
      setErrorMsg(`ไม่สามารถบันทึกได้: ${idInspection?.errors?.join(" / ") || "เลข 13 หลักไม่ถูกต้องตามมาตรฐานไทย"}`);
      return;
    }

    let finalHouseholdId = targetHouseholdId;
    let finalHouseNoLabel = "";

    setIsSaving(true);
    try {
      if (houseMode === "CREATE_NEW") {
        const cleanHouseNo = String(newHouseNo || "").trim();
        if (!cleanHouseNo) throw new Error("กรุณาระบุบ้านเลขที่ก่อนบันทึก");
        const hRes = await fetch(`${API_URL}/api/ai/households`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            village_id: villageId,
            house_no: cleanHouseNo,
            expected_member_count: Math.max(1, parseInt(newHouseExpectedCount || "1", 10)),
            occupancy_status: "OWNER_OCCUPIED",
            latitude: currentGps?.lat ?? null,
            longitude: currentGps?.lng ?? null,
            created_by: accountId,
          }),
        });
        const hJson = await hRes.json();
        if (!hJson.success || !hJson.data?.household_id) throw new Error(hJson.message || "สร้างข้อมูลบ้านไม่สำเร็จ");
        finalHouseholdId = hJson.data.household_id;
        finalHouseNoLabel = hJson.data.house_no;
      } else {
        if (!finalHouseholdId) throw new Error("กรุณาเลือกบ้านเลขที่ที่จะเพิ่มสมาชิก");
        const found = households.find((h) => String(h.household_id) === String(finalHouseholdId));
        finalHouseNoLabel = found?.house_no || "";
      }

      let dob = null;
      if (form.resident_type === "REGISTERED") {
        if (form.birth_year && form.birth_month && form.birth_day) {
          dob = `${parseInt(form.birth_year, 10) - 543}-${String(form.birth_month).padStart(2, "0")}-${String(form.birth_day).padStart(2, "0")}`;
        }
      } else {
        dob = form.full_date_of_birth || null;
      }

      const payload = {
        household_id: finalHouseholdId,
        doc_type: form.doc_type,
        is_foreigner: form.is_foreigner,
        citizen_id: String(form.citizen_id || "").replace(/\D/g, "") || null,
        passport_no: String(form.passport_no || "").trim().toUpperCase() || null,
        work_permit_no: String(form.work_permit_no || "").trim().toUpperCase() || null,
        nationality: form.is_foreigner ? form.nationality : "ไทย",
        stay_category: form.stay_category,
        stay_permit_expiry_date: form.stay_category === "THAI_CITIZEN" ? null : (form.stay_permit_expiry_date || null),
        first_name: String(form.first_name || "").trim(),
        last_name: String(form.last_name || "").trim(),
        nickname: String(form.nickname || "").trim(),
        gender: form.gender,
        date_of_birth: dob,
        resident_type: form.resident_type,
        relationship: form.relationship,
        status: form.status,
        note: form.note || "",
      };

      const mRes = await fetch(`${API_URL}/api/ai/household-members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const mJson = await mRes.json();
      if (!mJson.success) throw new Error(mJson.message || "บันทึกข้อมูลสมาชิกไม่สำเร็จ");

      setSavedSummary({
        full_name: `${payload.first_name} ${payload.last_name}`,
        house_no: finalHouseNoLabel,
        household_id: finalHouseholdId,
      });
      setStep("SAVED");
      onSavedSuccess?.(finalHouseholdId);
    } catch (err) {
      setErrorMsg(err.message || "บันทึกไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setIsSaving(false);
    }
  };

  const inputStyle = "w-full p-2.5 border border-slate-200 rounded-lg outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 text-sm bg-slate-50 focus:bg-white text-slate-800 transition-all";
  const labelStyle = "block text-xs font-bold text-slate-600 mb-1";

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[120] flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[92vh] border border-slate-200">
        <div className="px-5 py-4 bg-gradient-to-r from-blue-700 via-blue-600 to-emerald-600 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-white/15 flex items-center justify-center">
              <ScanLine size={22} />
            </div>
            <div>
              <h2 className="font-black text-base">สแกนบัตรประชาชน / บัตรต่างชาติ (AI)</h2>
              <p className="text-[11px] text-blue-100">
                รองรับบัตรไทย • บัตรสีชมพู • Work Permit • พาสปอร์ต/วีซ่า • บัตรผ่านแดน + ตรวจ Overstay
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-full bg-white/15 hover:bg-white/25 transition">
            <X size={18} />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 bg-slate-50/70 space-y-4">
          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-300 text-rose-800 text-xs font-bold space-y-1">
              <div className="flex items-start gap-2">
                <AlertTriangle size={16} className="shrink-0 mt-0.5 text-rose-600" />
                <span>{errorMsg}</span>
              </div>
              {debugError && (
                <div className="text-[10px] font-mono bg-rose-100/80 p-2 rounded-lg text-rose-900 break-all">
                  รายละเอียดเทคนิค: {debugError}
                </div>
              )}
            </div>
          )}

          {step === "CAPTURE" && (
            <div className="bg-white rounded-2xl border-2 border-dashed border-blue-200 p-6 text-center space-y-5">
              <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleFileSelected} />
              <input ref={galleryInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileSelected} />

              {isScanning ? (
                <div className="py-8 flex flex-col items-center justify-center gap-3">
                  {previewUrl && <img src={previewUrl} alt="กำลังสแกน" className="max-h-44 rounded-xl border border-slate-200 shadow-sm object-contain" />}
                  <Loader2 size={36} className="animate-spin text-blue-600" />
                  <div className="font-black text-slate-800 text-sm">ไซรัสกำลังแยกประเภทบัตร อ่านข้อมูล และตรวจสิทธิ์พำนัก...</div>
                </div>
              ) : (
                <>
                  <div className="w-16 h-16 rounded-3xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto border border-blue-100">
                    <Camera size={32} />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-black text-slate-800 text-base">ถ่ายรูปบัตรประจำตัว หรือเอกสารต่างชาติ</h3>
                    <p className="text-xs text-slate-500">
                      รองรับ: บัตรประชาชนไทย • บัตรสีชมพู • ใบอนุญาตทำงาน (Work Permit) • พาสปอร์ต/หน้าตราประทับวีซ่า • บัตรผ่านแดน
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md mx-auto pt-2">
                    <button type="button" onClick={() => cameraInputRef.current?.click()} className="py-3.5 px-4 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-black text-sm flex items-center justify-center gap-2 shadow-md transition">
                      <Camera size={18} /> เปิดกล้องถ่ายรูปบัตร
                    </button>
                    <button type="button" onClick={() => galleryInputRef.current?.click()} className="py-3.5 px-4 rounded-2xl bg-white hover:bg-slate-100 text-slate-700 border-2 border-slate-200 font-extrabold text-sm flex items-center justify-center gap-2 transition">
                      <Upload size={18} /> เลือกรูปจากเครื่อง
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {step === "REVIEW" && (
            <form onSubmit={handleSaveScannedMember} className="space-y-4">
              <div className="bg-white p-3.5 rounded-2xl border border-slate-200 flex flex-col sm:flex-row items-center gap-3">
                {previewUrl && <img src={previewUrl} alt="บัตรที่สแกน" className="w-full sm:w-40 h-28 object-cover rounded-xl border border-slate-200 shrink-0" />}
                <div className="flex-1 space-y-1.5 text-xs w-full">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-emerald-700 flex items-center gap-1">
                      <CheckCircle2 size={15} /> อ่านเอกสารเรียบร้อย
                    </span>
                    <button type="button" onClick={resetForNextScan} className="text-[11px] font-bold text-blue-600 hover:underline flex items-center gap-1">
                      <RotateCcw size={12} /> ถ่ายใหม่
                    </button>
                  </div>

                  {scanMeta.address_full && (
                    <div className="text-[11px] text-slate-500 bg-slate-50 p-2 rounded-lg border border-slate-100">
                      <span className="font-bold text-slate-700">ที่อยู่บนบัตร:</span> {scanMeta.address_full}
                    </div>
                  )}

                  {scanMeta.duplicate_member && (
                    <div className="text-[11px] font-bold text-rose-800 bg-rose-50 border border-rose-200 p-2 rounded-lg flex items-center gap-1.5">
                      <AlertTriangle size={14} className="shrink-0 text-rose-600" />
                      พบเลขนี้ในระบบแล้ว: คุณ{scanMeta.duplicate_member.first_name} {scanMeta.duplicate_member.last_name} (บ้านเลขที่ {scanMeta.duplicate_member.house_no || "-"})
                    </div>
                  )}
                </div>
              </div>

              {/* เลือกบ้านเลขที่ */}
              <div className="bg-white p-4 rounded-2xl border border-blue-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-black text-xs text-slate-700 flex items-center gap-1.5">
                    <Home size={15} className="text-blue-600" /> บันทึกเข้าบ้านเลขที่
                  </div>
                  <div className="flex bg-slate-100 p-0.5 rounded-lg text-[11px] font-bold">
                    <button type="button" onClick={() => setHouseMode("EXISTING")} className={`px-3 py-1 rounded-md transition ${houseMode === "EXISTING" ? "bg-white text-blue-700 shadow-xs" : "text-slate-500"}`}>
                      เลือกบ้านที่มีอยู่ ({households.length})
                    </button>
                    <button type="button" onClick={() => setHouseMode("CREATE_NEW")} className={`px-3 py-1 rounded-md transition flex items-center gap-1 ${houseMode === "CREATE_NEW" ? "bg-white text-emerald-700 shadow-xs" : "text-slate-500"}`}>
                      <PlusCircle size={12} /> สร้างบ้านใหม่เลย
                    </button>
                  </div>
                </div>

                {houseMode === "EXISTING" ? (
                  <select required className={inputStyle} value={targetHouseholdId} onChange={(e) => setTargetHouseholdId(e.target.value)}>
                    <option value="">-- เลือกบ้านเลขที่ --</option>
                    {households.map((h) => (
                      <option key={h.household_id} value={h.household_id}>
                        บ้านเลขที่ {h.house_no} (บันทึกแล้ว {h.current_count || 0} / {h.expected_member_count || 0} คน)
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelStyle}>บ้านเลขที่ใหม่ *</label>
                      <input required type="text" className={inputStyle} placeholder="เช่น 25/3" value={newHouseNo} onChange={(e) => setNewHouseNo(e.target.value)} />
                    </div>
                    <div>
                      <label className={labelStyle}>จำนวนคนตามทะเบียนบ้าน *</label>
                      <input required type="number" min="1" className={inputStyle} value={newHouseExpectedCount} onChange={(e) => setNewHouseExpectedCount(e.target.value)} />
                    </div>
                  </div>
                )}
              </div>

              {/* ประเภทบัตร & สิทธิ์การพำนักในไทย */}
              <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="sm:col-span-2">
                    <label className={labelStyle}>ประเภทเอกสาร / ประเภทบัตรที่สแกนได้ *</label>
                    <select className={inputStyle} value={form.doc_type} onChange={(e) => handleDocTypeChange(e.target.value)}>
                      {DOC_TYPE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  </div>

                  {(docInfo.uses13Digit || form.doc_type === "WORK_PERMIT") && (
                    <div className="sm:col-span-2 space-y-2">
                      <label className={labelStyle}>
                        เลขประจำตัว 13 หลัก {docInfo.uses13Digit ? "(บังคับ — ล็อกถาวรหลังบันทึก) *" : "(ถ้ามีบนบัตร)"}
                      </label>
                      <input
                        required={docInfo.uses13Digit}
                        type="text"
                        maxLength={17}
                        className={`${inputStyle} font-mono tracking-widest font-black text-base ${
                          idInspection?.complete ? (idInspection.valid ? "border-emerald-400 bg-emerald-50/40" : "border-rose-400 bg-rose-50/40") : ""
                        }`}
                        value={form.citizen_id}
                        onChange={(e) => setForm({ ...form, citizen_id: formatThaiCitizenId(e.target.value) })}
                      />
                      {idInspection && (
                        <div className={`p-3 rounded-xl border text-[11px] space-y-1.5 ${idInspection.valid ? "bg-emerald-50/80 border-emerald-200 text-emerald-900" : "bg-rose-50/80 border-rose-200 text-rose-900"}`}>
                          <div className="font-black flex items-center gap-1.5">
                            {idInspection.valid ? (
                              <><ShieldCheck size={15} className="text-emerald-600 shrink-0" /><span>ผ่านมาตรฐานเลข 13 หลักไทย 100% {scanMeta.server_amphure_text ? `(${scanMeta.server_amphure_text})` : ""}</span></>
                            ) : (
                              <><ShieldAlert size={15} className="text-rose-600 shrink-0" /><span>ไม่ผ่านมาตรฐาน: {idInspection.errors.join(" • ")}</span></>
                            )}
                          </div>
                          {idInspection.breakdown && (
                            <div className="grid grid-cols-1 gap-1 pt-1 border-t border-black/5">
                              {idInspection.breakdown.map((row, idx) => (
                                <div key={idx} className="flex justify-between gap-2">
                                  <span className="font-bold opacity-80 shrink-0">{row.label}:</span>
                                  <span className={`text-right font-semibold ${row.ok ? "" : "text-rose-700 font-black"}`}>{row.value}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {form.is_foreigner && (
                    <>
                      <div>
                        <label className={labelStyle}>เลขพาสปอร์ต / เลขบัตรผ่านแดน / CI {!docInfo.uses13Digit ? "*" : ""}</label>
                        <input
                          required={!docInfo.uses13Digit && !form.work_permit_no}
                          type="text"
                          className={`${inputStyle} font-mono font-bold`}
                          placeholder="เช่น AB1234567"
                          value={form.passport_no}
                          onChange={(e) => setForm({ ...form, passport_no: e.target.value.toUpperCase() })}
                        />
                      </div>
                      <div>
                        <label className={labelStyle}>เลขใบอนุญาตทำงาน (Work Permit)</label>
                        <input
                          type="text"
                          className={`${inputStyle} font-mono font-bold`}
                          placeholder="(ถ้ามี)"
                          value={form.work_permit_no}
                          onChange={(e) => setForm({ ...form, work_permit_no: e.target.value.toUpperCase() })}
                        />
                      </div>
                      <div>
                        <label className={labelStyle}>สัญชาติ *</label>
                        <input required type="text" className={inputStyle} placeholder="เช่น เมียนมา, ลาว, กัมพูชา" value={form.nationality} onChange={(e) => setForm({ ...form, nationality: e.target.value })} />
                      </div>
                      <div>
                        <label className={labelStyle}>ประเภทการมาอยู่ในไทย *</label>
                        <select className={inputStyle} value={form.stay_category} onChange={(e) => setForm({ ...form, stay_category: e.target.value })}>
                          {STAY_CATEGORY_OPTIONS.filter((o) => o.value !== "THAI_CITIZEN").map((opt) => (
                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-2 bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                            <CalendarClock size={14} className="text-blue-600" /> วันสิ้นสุดสิทธิ์การพำนัก / วันหมดอายุวีซ่า-บัตร (ค.ศ.)
                          </label>
                          {stayBadge && (
                            <span className={`text-[11px] font-black px-2.5 py-0.5 rounded-full ${stayBadge.color}`}>
                              {stayBadge.label}
                            </span>
                          )}
                        </div>
                        <input
                          type="date"
                          className={inputStyle}
                          value={form.stay_permit_expiry_date}
                          onChange={(e) => setForm({ ...form, stay_permit_expiry_date: e.target.value })}
                        />
                      </div>
                    </>
                  )}

                  <div>
                    <label className={labelStyle}>ชื่อจริง *</label>
                    <input required type="text" className={inputStyle} value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} />
                  </div>
                  <div>
                    <label className={labelStyle}>นามสกุล *</label>
                    <input required type="text" className={inputStyle} value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} />
                  </div>
                  <div>
                    <label className={labelStyle}>ชื่อเล่น</label>
                    <input type="text" className={inputStyle} placeholder="(ถ้ามี)" value={form.nickname} onChange={(e) => setForm({ ...form, nickname: e.target.value })} />
                  </div>
                  <div>
                    <label className={labelStyle}>เพศ *</label>
                    <select required className={inputStyle} value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                      <option value="">-- เลือก --</option>
                      <option value="MALE">ชาย</option>
                      <option value="FEMALE">หญิง</option>
                      <option value="OTHER">LGBTQ</option>
                    </select>
                  </div>

                  {form.resident_type === "REGISTERED" ? (
                    <div className="sm:col-span-2 grid grid-cols-3 gap-2">
                      <div className="col-span-3"><label className={labelStyle}>วันเดือนปีเกิด (พ.ศ.)</label></div>
                      <select className={inputStyle} value={form.birth_day} onChange={(e) => setForm({ ...form, birth_day: e.target.value })}>
                        <option value="">- วันที่ -</option>{days.map((d) => <option key={d} value={d}>{d}</option>)}
                      </select>
                      <select className={inputStyle} value={form.birth_month} onChange={(e) => setForm({ ...form, birth_month: e.target.value })}>
                        <option value="">- เดือน -</option>{thaiMonths.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
                      </select>
                      <select className={inputStyle} value={form.birth_year} onChange={(e) => setForm({ ...form, birth_year: e.target.value })}>
                        <option value="">- พ.ศ. -</option>{years.map((y) => <option key={y} value={y}>{y}</option>)}
                      </select>
                    </div>
                  ) : (
                    <div className="sm:col-span-2">
                      <label className={labelStyle}>วันเดือนปีเกิด (ค.ศ.)</label>
                      <input type="date" className={inputStyle} value={form.full_date_of_birth} onChange={(e) => setForm({ ...form, full_date_of_birth: e.target.value })} />
                    </div>
                  )}

                  <div>
                    <label className={labelStyle}>กลุ่มทะเบียน</label>
                    <select className={inputStyle} value={form.resident_type} onChange={(e) => setForm({ ...form, resident_type: e.target.value })}>
                      <option value="REGISTERED">มีชื่อในทะเบียนบ้าน</option>
                      <option value="NON_REGISTERED">ผู้อยู่อาศัยแฝง (ไม่มีชื่อในทะเบียน)</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelStyle}>สถานะในบ้าน</label>
                    <select className={inputStyle} value={form.relationship} onChange={(e) => setForm({ ...form, relationship: e.target.value })}>
                      <option value="เจ้าบ้าน">เจ้าบ้าน</option>
                      <option value="ผู้อาศัย">ผู้อาศัย</option>
                      <option value="ญาติ">ญาติ</option>
                      <option value="เช่ารายเดือน">เช่ารายเดือน</option>
                      <option value="เช่ารายวัน">เช่ารายวัน</option>
                      <option value="ผู้เข้าพักโรงแรม/รีสอร์ท">ผู้เข้าพักโรงแรม/รีสอร์ท</option>
                      <option value="พนักงาน/ลูกจ้าง">พนักงาน/ลูกจ้าง</option>
                      <option value="คนงาน">คนงาน</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button type="button" onClick={resetForNextScan} className="px-4 py-2.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-sm">
                  สแกนใหม่
                </button>
                <button
                  type="submit"
                  disabled={isSaving || (needs13DigitValidation && !idInspection?.valid)}
                  className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-black text-sm flex items-center gap-2 shadow-md transition"
                >
                  {isSaving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
                  ยืนยันบันทึกเข้าทะเบียนบ้าน
                </button>
              </div>
            </form>
          )}

          {step === "SAVED" && savedSummary && (
            <div className="bg-white rounded-2xl border border-emerald-200 p-6 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto border-2 border-emerald-200">
                <UserCheck size={34} />
              </div>
              <div className="space-y-1">
                <h3 className="font-black text-lg text-emerald-800">บันทึกข้อมูลประชากรสำเร็จ!</h3>
                <p className="text-sm font-bold text-slate-700">
                  คุณ{savedSummary.full_name} → บ้านเลขที่ {savedSummary.house_no}
                </p>
              </div>
              <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
                <button type="button" onClick={resetForNextScan} className="px-5 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-black text-sm flex items-center justify-center gap-2 shadow-md">
                  <Camera size={18} /> สแกนบัตรคนถัดไปต่อเลย
                </button>
                <button type="button" onClick={onClose} className="px-5 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm">
                  ปิดหน้าต่าง
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
