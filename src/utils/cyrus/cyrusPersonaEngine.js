const GUEST_MEMORY_KEY = "cyrus_guest_memory_v1";

// โหลดความจำชื่อและกลุ่มวัยของผู้เยี่ยมชม (Guest)
export function loadGuestMemory() {
  try {
    return JSON.parse(localStorage.getItem(GUEST_MEMORY_KEY) || "{}");
  } catch {
    return {};
  }
}

export function saveGuestMemory(patch) {
  try {
    const current = loadGuestMemory();
    const updated = { ...current, ...patch, updated_at: Date.now() };
    localStorage.setItem(GUEST_MEMORY_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    return patch;
  }
}

// คำนวณอายุจริงจากวันเกิด (รองรับทั้ง ค.ศ. และ พ.ศ.)
export function calculateAgeFromDob(dobStr) {
  if (!dobStr) return null;
  const parsed = new Date(dobStr);
  if (Number.isNaN(parsed.getTime())) return null;
  let year = parsed.getFullYear();
  if (year > 2400) year -= 543; // แปลง พ.ศ. เป็น ค.ศ.
  const today = new Date();
  let age = today.getFullYear() - year;
  const m = today.getMonth() - parsed.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < parsed.getDate())) age -= 1;
  return age >= 0 && age <= 120 ? age : null;
}

// ดักจับชื่อและภาษา/สรรพนามจากคำพูดของผู้ใช้ เพื่อจำไว้เรียกอย่างเป็นกันเอง
export function learnFromUserSpeech(spokenText) {
  const text = String(spokenText || "").trim();
  if (!text) return loadGuestMemory();

  const patch = {};

  // 1) จับชื่อที่ผู้ใช้แนะนำตัว เช่น "หนูชื่อน้องมิ้นท์", "ชื่อต้น", "เรียกผมว่าพี่เอก"
  const nameMatch = text.match(/(?:หนูชื่อ|ผมชื่อ|ฉันชื่อ|ชื่อเล่น|ชื่อว่า|ชื่อ|เรียก(?:หนู|ผม|ฉัน|พี่|อ้าย|บอง)ว่า)\s*([ก-๙a-zA-Z0-9]{2,18})/i);
  if (nameMatch && nameMatch[1]) {
    patch.preferred_name = nameMatch[1].trim();
  }

  // 2) จับกลุ่มวัยจากคำพูด (กรณี Guest ยังไม่ Login)
  if (/(หนู|นิทาน|การ์ตูน|ทำการบ้าน|คุณครู|แม่จ๋า|พ่อจ๋า)/i.test(text)) {
    patch.detected_age_group = "child";
  } else if (/(หลานเอ๊ย|ตาแก่|ยายแก่|ปวดหลัง|ความดัน|ลูกหลาน)/i.test(text)) {
    patch.detected_age_group = "elderly";
  }

  // 3) จับภาษา/สำเนียงวัฒนธรรม (ลาว / กัมพูชา / ไทย)
  if (/(อ้าย|เอื้อย|เจ้า|เฮ็ด|บ่แม่น|สะบายดี|ໄຊ|ສະບາຍດີ)/i.test(text)) {
    patch.culture = "lao";
  } else if (/(บอง|โอูน|ซัวสเดย|กัมพูชา|เขมร)/i.test(text)) {
    patch.culture = "khmer";
  }

  // 4) จับสรรพนามที่อยากให้ไซรัสแทนตัวเอง (เช่น "แทนตัวว่าพี่", "เรียกตัวเองว่าป้า")
  const selfMatch = text.match(/แทนตัว(?:เอง)?ว่า\s*(พี่สาว|พี่ชาย|พี่|อ้าย|เอื้อย|ลุง|ป้า|น้า|อา|ปู่|ย่า|ตา|ยาย|บอง)/i);
  if (selfMatch && selfMatch[1]) {
    patch.cyrus_self_pronoun = selfMatch[1];
  }

  return Object.keys(patch).length > 0 ? saveGuestMemory(patch) : loadGuestMemory();
}

// สร้างโปรไฟล์การคุย (Persona) ส่งให้ทั้งระบบเสียงและ AI หลังบ้าน
export function buildCyrusPersona(userData) {
  const isLoggedIn = Boolean(userData?.account_id || userData?.id);
  const memory = loadGuestMemory();
  const gender = String(userData?.gender || "").toUpperCase();

  let age = isLoggedIn ? calculateAgeFromDob(userData?.dob || userData?.birth_date) : null;
  let ageGroup = memory.detected_age_group || "adult";

  if (age !== null) {
    if (age < 13) ageGroup = "child";
    else if (age < 20) ageGroup = "teen";
    else if (age >= 60) ageGroup = "elderly";
    else ageGroup = "adult";
  }

  const displayName =
    memory.preferred_name ||
    userData?.nickname ||
    userData?.first_name ||
    "";

  const culture = memory.culture || "thai";

  // กำหนดสรรพนามแทนตัวไซรัส และคำเรียกผู้ใช้
  let cyrusSelf = memory.cyrus_self_pronoun || "ไซรัส";
  let callUser = displayName ? `คุณ${displayName}` : "คุณ";

  if (ageGroup === "child") {
    cyrusSelf = memory.cyrus_self_pronoun || (culture === "lao" ? "อ้ายไซรัส" : "พี่ไซรัส");
    callUser = displayName ? `น้อง${displayName}` : "หนูๆ";
  } else if (ageGroup === "elderly") {
    cyrusSelf = memory.cyrus_self_pronoun || "หลานไซรัส";
    if (gender === "MALE") callUser = displayName ? `คุณตา${displayName}` : "คุณตา";
    else if (gender === "FEMALE") callUser = displayName ? `คุณยาย${displayName}` : "คุณยาย";
    else callUser = displayName ? `คุณ${displayName}` : "คุณลุงคุณป้า";
  } else if (culture === "lao") {
    cyrusSelf = memory.cyrus_self_pronoun || "น้องไซรัส";
    callUser = displayName ? `อ้าย${displayName}` : "อ้าย";
  } else if (culture === "khmer") {
    cyrusSelf = memory.cyrus_self_pronoun || "ไซรัส";
    callUser = displayName ? `บอง${displayName}` : "บอง";
  }

  return {
    is_logged_in: isLoggedIn,
    age,
    age_group: ageGroup, // 'child' | 'teen' | 'adult' | 'elderly'
    culture,             // 'thai' | 'lao' | 'khmer'
    cyrus_self: cyrusSelf,
    call_user: callUser,
    has_preferred_name: Boolean(displayName),
  };
}
