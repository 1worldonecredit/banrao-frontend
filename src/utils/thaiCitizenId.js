// มาตรฐานตรวจสอบเลขบัตรประชาชนไทย 13 หลัก (5 ชุด + Mod 11) + ประเภทเอกสารต่างชาติ + คำนวณ Overstay

export const DOC_TYPE_OPTIONS = [
  { value: "THAI_ID", label: "บัตรประจำตัวประชาชนไทย (13 หลัก)", isForeigner: false, uses13Digit: true },
  { value: "PINK_CARD", label: "บัตรสีชมพู (คนซึ่งไม่มีสัญชาติไทย 13 หลัก)", isForeigner: true, uses13Digit: true },
  { value: "PASSPORT", label: "หนังสือเดินทาง (Passport / วีซ่า)", isForeigner: true, uses13Digit: false },
  { value: "WORK_PERMIT", label: "ใบอนุญาตทำงาน (Work Permit)", isForeigner: true, uses13Digit: false },
  { value: "BORDER_PASS", label: "บัตรผ่านแดน (Border Pass)", isForeigner: true, uses13Digit: false },
  { value: "CI_TD", label: "เอกสารรับรองบุคคล (CI / TD)", isForeigner: true, uses13Digit: false },
  { value: "OTHER", label: "เอกสารประจำตัวอื่นๆ", isForeigner: true, uses13Digit: false },
];

export const STAY_CATEGORY_OPTIONS = [
  { value: "THAI_CITIZEN", label: "บุคคลสัญชาติไทย (พำนักถาวร)" },
  { value: "PINK_CARD_RESIDENT", label: "ผู้ถือบัตรสีชมพู / แรงงานขึ้นทะเบียน" },
  { value: "WORK_MOU", label: "แรงงานต่างด้าว MOU / ทำงาน (Non-B)" },
  { value: "TOURIST", label: "นักท่องเที่ยว / ผ่อนผันวีซ่า" },
  { value: "FAMILY", label: "ครอบครัว / สมรส (Non-O)" },
  { value: "RETIREMENT", label: "พำนักระยะยาว / เกษียณอายุ" },
  { value: "EDUCATION", label: "นักเรียน / นักศึกษา (Non-ED)" },
  { value: "BORDER_PASS", label: "ผ่านแดนชั่วคราว (Border Pass)" },
  { value: "PERMANENT_RESIDENT", label: "ต่างด้าวมีถิ่นที่อยู่ถาวร" },
  { value: "OTHER", label: "ประเภทการพำนักอื่นๆ" },
];

export const PERSON_TYPE_MAP = {
  "1": "คนไทย แจ้งเกิดภายในกำหนดเวลา (ตั้งแต่ 1 ม.ค. 2527)",
  "2": "คนไทย แจ้งเกิดเกินกำหนดเวลา (ตั้งแต่ 1 ม.ค. 2527)",
  "3": "คนไทย/ต่างด้าวมีใบสำคัญฯ มีชื่อในทะเบียนบ้านก่อน 31 พ.ค. 2527",
  "4": "คนไทย/ต่างด้าวมีใบสำคัญฯ ย้ายเข้าหรือตกสำรวจหลัง 31 พ.ค. 2527",
  "5": "คนไทยที่ได้รับอนุมัติเพิ่มชื่อกรณีตกสำรวจหรือกรณีพิเศษ",
  "6": "ผู้เข้าเมืองไม่ชอบด้วยกฎหมาย หรือเข้าเมืองชั่วคราว (ชนกลุ่มน้อย/ผู้หนีภัย)",
  "7": "บุตรของบุคคลประเภทที่ 6 ซึ่งเกิดในประเทศไทย",
  "8": "คนต่างด้าวได้รับอนุญาตมีถิ่นที่อยู่ในไทย หรือผู้ได้รับสัญชาติไทย",
  "0": "บุคคลไม่มีสถานะทางทะเบียน (รหัสกลุ่ม 0 / บัตรสีชมพู)",
};

export const THAI_PROVINCE_CODES = {
  "10": "กรุงเทพมหานคร", "11": "สมุทรปราการ", "12": "นนทบุรี", "13": "ปทุมธานี",
  "14": "พระนครศรีอยุธยา", "15": "อ่างทอง", "16": "ลพบุรี", "17": "สิงห์บุรี",
  "18": "ชัยนาท", "19": "สระบุรี", "20": "ชลบุรี", "21": "ระยอง",
  "22": "จันทบุรี", "23": "ตราด", "24": "ฉะเชิงเทรา", "25": "ปราจีนบุรี",
  "26": "นครนายก", "27": "สระแก้ว", "30": "นครราชสีมา", "31": "บุรีรัมย์",
  "32": "สุรินทร์", "33": "ศรีสะเกษ", "34": "อุบลราชธานี", "35": "ยโสธร",
  "36": "ชัยภูมิ", "37": "อำนาจเจริญ", "38": "บึงกาฬ", "39": "หนองบัวลำภู",
  "40": "ขอนแก่น", "41": "อุดรธานี", "42": "เลย", "43": "หนองคาย",
  "44": "มหาสารคาม", "45": "ร้อยเอ็ด", "46": "กาฬสินธุ์", "47": "สกลนคร",
  "48": "นครพนม", "49": "มุกดาหาร", "50": "เชียงใหม่", "51": "ลำพูน",
  "52": "ลำปาง", "53": "อุตรดิตถ์", "54": "แพร่", "55": "น่าน",
  "56": "พะเยา", "57": "เชียงราย", "58": "แม่ฮ่องสอน", "60": "นครสวรรค์",
  "61": "อุทัยธานี", "62": "กำแพงเพชร", "63": "ตาก", "64": "สุโขทัย",
  "65": "พิษณุโลก", "66": "พิจิตร", "67": "เพชรบูรณ์", "70": "ราชบุรี",
  "71": "กาญจนบุรี", "72": "สุพรรณบุรี", "73": "นครปฐม", "74": "สมุทรสาคร",
  "75": "สมุทรสงคราม", "76": "เพชรบุรี", "77": "ประจวบคีรีขันธ์", "80": "นครศรีธรรมราช",
  "81": "กระบี่", "82": "พังงา", "83": "ภูเก็ต", "84": "สุราษฎร์ธานี",
  "85": "ระนอง", "86": "ชุมพร", "90": "สงขลา", "91": "สตูล",
  "92": "ตรัง", "93": "พัทลุง", "94": "ปัตตานี", "95": "ยะลา",
  "96": "นราธิวาส",
};

export function formatThaiCitizenId(value) {
  if (!value) return "";
  const v = String(value).replace(/\D/g, "").slice(0, 13);
  if (v.length <= 1) return v;
  if (v.length <= 5) return `${v.slice(0, 1)}-${v.slice(1)}`;
  if (v.length <= 10) return `${v.slice(0, 1)}-${v.slice(1, 5)}-${v.slice(5)}`;
  if (v.length <= 12) return `${v.slice(0, 1)}-${v.slice(1, 5)}-${v.slice(5, 10)}-${v.slice(10)}`;
  return `${v.slice(0, 1)}-${v.slice(1, 5)}-${v.slice(5, 10)}-${v.slice(10, 12)}-${v.slice(12, 13)}`;
}

export function getDocTypeLabel(code) {
  return DOC_TYPE_OPTIONS.find((o) => o.value === code)?.label || "บัตรประจำตัวประชาชนไทย";
}

export function getStayCategoryLabel(code) {
  return STAY_CATEGORY_OPTIONS.find((o) => o.value === code)?.label || "บุคคลสัญชาติไทย";
}

// คำนวณสถานะสิทธิ์การพำนัก / Overstay ฝั่งหน้าเว็บแบบเรียลไทม์
export function evaluateStayStatus(expiryDateStr, stayCategory = "TOURIST") {
  if (stayCategory === "THAI_CITIZEN") {
    return { code: "THAI_CITIZEN", label: "สัญชาติไทย", color: "bg-slate-100 text-slate-600" };
  }
  if (stayCategory === "PERMANENT_RESIDENT") {
    return { code: "PERMANENT_RESIDENT", label: "ถิ่นที่อยู่ถาวร", color: "bg-blue-50 text-blue-700" };
  }
  if (!expiryDateStr) {
    return { code: "NO_EXPIRY_DATA", label: "ยังไม่ระบุวันหมดสิทธิ์", color: "bg-slate-100 text-slate-500" };
  }
  const clean = String(expiryDateStr).slice(0, 10);
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const diffDays = Math.floor((Date.parse(`${clean}T00:00:00Z`) - Date.parse(`${todayStr}T00:00:00Z`)) / 86400000);

  if (Number.isNaN(diffDays)) {
    return { code: "NO_EXPIRY_DATA", label: "รูปแบบวันที่ไม่ถูกต้อง", color: "bg-slate-100 text-slate-500" };
  }
  if (diffDays < 0) {
    return {
      code: "OVERSTAY",
      label: `เกินกำหนด ${Math.abs(diffDays)} วัน (Overstay)`,
      color: "bg-rose-100 text-rose-700 border border-rose-300",
      daysRemaining: diffDays,
    };
  }
  if (diffDays <= 30) {
    return {
      code: "EXPIRING_SOON",
      label: diffDays === 0 ? "หมดสิทธิ์วันนี้" : `ใกล้หมดสิทธิ์ (อีก ${diffDays} วัน)`,
      color: "bg-amber-100 text-amber-800 border border-amber-300",
      daysRemaining: diffDays,
    };
  }
  return {
    code: "VALID",
    label: `อยู่ในสิทธิ์ปกติ (เหลือ ${diffDays} วัน)`,
    color: "bg-emerald-50 text-emerald-700 border border-emerald-200",
    daysRemaining: diffDays,
  };
}

export function inspectThaiCitizenId(raw) {
  const cleaned = String(raw || "").replace(/\D/g, "");
  if (cleaned.length === 0) return null;

  const formatted = formatThaiCitizenId(cleaned);
  if (cleaned.length < 13) {
    return {
      complete: false,
      valid: false,
      cleaned,
      formatted,
      errors: [`กรอกไปแล้ว ${cleaned.length} / 13 หลัก`],
      breakdown: null,
    };
  }

  const errors = [];
  if (/^(\d)\1{12}$/.test(cleaned)) errors.push("ตัวเลขซ้ำกันทั้ง 13 หลัก (เลขปลอม)");
  if ("01234567890123456789".includes(cleaned) || "98765432109876543210".includes(cleaned)) {
    errors.push("ตัวเลขเรียงลำดับผิดปกติ (เลขปลอม)");
  }

  const g1 = cleaned.slice(0, 1);
  const provCode = cleaned.slice(1, 3);
  const ampSubCode = cleaned.slice(3, 5);
  const fullAmpCode = cleaned.slice(1, 5);
  const g3 = cleaned.slice(5, 10);
  const g4 = cleaned.slice(10, 12);
  const g5 = cleaned.slice(12, 13);

  const personTypeDesc = PERSON_TYPE_MAP[g1] || null;
  if (!personTypeDesc) errors.push(`หลักที่ 1 เป็นเลข "${g1}" ไม่มีในมาตรฐานไทย (ต้องเป็น 1–8 หรือ 0)`);

  let provinceName = THAI_PROVINCE_CODES[provCode] || null;
  let isOverseas = false;
  let isSpecialGroup0 = false;
  if (!provinceName && provCode === "99" && ampSubCode !== "00" && ampSubCode !== "99") {
    provinceName = "สถานทูต / สถานกงสุลไทยในต่างประเทศ";
    isOverseas = true;
  } else if (!provinceName && g1 === "0" && provCode === "00") {
    provinceName = "รหัสกลุ่มบุคคลไม่มีสถานะทางทะเบียน (00)";
    isSpecialGroup0 = true;
  }

  if (!provinceName) errors.push(`รหัสจังหวัด "${provCode}" (หลักที่ 2–3) ไม่มีอยู่ในประเทศไทย`);
  if (!isSpecialGroup0 && ampSubCode === "00") errors.push(`รหัสสำนักทะเบียน "00" (หลักที่ 4–5) ไม่ถูกต้อง`);
  if (g3 === "00000") errors.push(`เลขชุด/เล่มที่ "00000" (หลักที่ 6–10) ไม่ถูกต้อง`);

  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(cleaned[i]) * (13 - i);
  const expectedCheckDigit = (11 - (sum % 11)) % 10;
  const mod11Valid = expectedCheckDigit === Number(g5);
  if (!mod11Valid) errors.push(`หลักตรวจสอบ (หลักที่ 13) ไม่ตรงสูตร Mod 11 (ต้องเป็นเลข ${expectedCheckDigit})`);

  const ampLabel = isOverseas
    ? `สำนักทะเบียนต่างประเทศ (${ampSubCode})`
    : isSpecialGroup0
    ? `สำนักทะเบียนกลาง (${ampSubCode})`
    : Number(ampSubCode) >= 51
    ? `เทศบาล/ท้องถิ่น รหัส ${ampSubCode}`
    : `อำเภอ/เขต รหัส ${ampSubCode}`;

  const group3Title =
    g1 === "1" || g1 === "2"
      ? "เล่มที่สูติบัตร"
      : ["3", "4", "5"].includes(g1)
      ? "เลขชุดทะเบียนบ้าน"
      : "เลขชุดทะเบียนประวัติ";

  return {
    complete: true,
    valid: errors.length === 0,
    cleaned,
    formatted,
    personTypeCode: g1,
    isNonThai13Digit: ["0", "6", "7", "8"].includes(g1),
    errors,
    expectedCheckDigit,
    mod11Valid,
    breakdown: [
      { label: `ชุด 1 (ประเภทบุคคล: ${g1})`, value: personTypeDesc || "ไม่ถูกต้องตามมาตรฐาน", ok: Boolean(personTypeDesc) },
      {
        label: `ชุด 2 (สำนักทะเบียน: ${fullAmpCode})`,
        value: provinceName ? (isOverseas || isSpecialGroup0 ? provinceName : `จ.${provinceName} • ${ampLabel}`) : `ไม่พบรหัสจังหวัด ${provCode}`,
        ok: Boolean(provinceName) && (isSpecialGroup0 || ampSubCode !== "00"),
      },
      { label: `ชุด 3 (${group3Title}: ${g3})`, value: g3 === "00000" ? "ไม่ถูกต้อง (00000)" : `เล่ม/ชุดที่ ${g3}`, ok: g3 !== "00000" },
      { label: `ชุด 4 (ลำดับบุคคล: ${g4})`, value: `ลำดับที่ ${g4} ในเล่ม/ชุด`, ok: true },
      { label: `ชุด 5 (ตรวจ Mod 11: ${g5})`, value: mod11Valid ? "ถูกต้องตามสูตรกรมการปกครอง" : `ผิดสูตร (ต้องเป็น ${expectedCheckDigit})`, ok: mod11Valid },
    ],
  };
}
