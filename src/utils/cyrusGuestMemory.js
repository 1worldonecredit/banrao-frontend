const GUEST_MEMORY_KEY = "cyrus_guest_memory_v1";

export function loadGuestMemory() {
  try {
    const raw = localStorage.getItem(GUEST_MEMORY_KEY);
    return raw ? JSON.parse(raw) : { profiles: [], lastActiveName: null };
  } catch {
    return { profiles: [], lastActiveName: null };
  }
}

export function saveGuestMemory(mem) {
  try {
    localStorage.setItem(GUEST_MEMORY_KEY, JSON.stringify(mem));
  } catch {}
}

/**
 * ดึงชื่อเด็กจากคำพูดเด็กเอง หรือจากเสียงพ่อแม่เรียกข้างๆ เช่น
 * - "หนูชื่อภูมิ" / "น้องชื่อมิ้นต์" / "ผมชื่อต้นกล้า"
 * - "น้องภูมิมากินข้าว" / "ไอ้ตัวเล็กมา" / "ลูกข้าวหอมไปนอน"
 */
export function extractChildInfoFromSpeech(text) {
  const t = String(text || "").trim();
  if (!t) return null;

  const patterns = [
    /(?:หนู|น้อง|ผม|หนูชื่อ|น้องชื่อ|ชื่อ)\s*(?:ว่า)?\s*([ก-๙a-zA-Z]{2,14})/,
    /^(?:น้อง|หนู|ลูก)\s*([ก-๙a-zA-Z]{2,14})\s*(?:มา|ไป|กิน|อาบ|นอน|อย่า|มานี่|เร็ว)/,
  ];

  let name = null;
  for (const re of patterns) {
    const m = t.match(re);
    if (m && m[1]) {
      const candidate = m[1].replace(/(ครับ|ค่ะ|นะ|จ้า|จ๊ะ|เลย|ก็|มัน)$/g, "").trim();
      if (candidate.length >= 2 && !/^(อะไร|ไหน|ใคร|ไหม|แล้ว|หรือ|อยาก|ชอบ)$/.test(candidate)) {
        name = candidate;
        break;
      }
    }
  }

  // ดึงอายุ เช่น "อายุ 5 ขวบ" หรือ "6 ปี"
  let age = null;
  const ageMatch = t.match(/(?:อายุ)?\s*([1-8])\s*(?:ขวบ|ปี)/);
  if (ageMatch) age = Number(ageMatch[1]);

  // ดึงสิ่งที่ชอบ เช่น "ชอบสีฟ้า" / "ชอบกินไอติม"
  let favoriteColor = null;
  const colorMatch = t.match(/ชอบสี\s*([ก-๙a-zA-Z]{2,12})/);
  if (colorMatch) favoriteColor = colorMatch[1];

  let favoriteFood = null;
  const foodMatch = t.match(/ชอบ(?:กิน|ทาน)\s*([ก-๙a-zA-Z]{2,18})/);
  if (foodMatch) favoriteFood = foodMatch[1];

  if (!name && !age && !favoriteColor && !favoriteFood) return null;
  return { name, age, favoriteColor, favoriteFood };
}

/**
 * บันทึก/อัปเดตโปรไฟล์เด็กลงเครื่อง (จับคู่กับโทนเสียง avgPitch ถ้ามี)
 */
export function rememberChildProfile({ name, age, favoriteColor, favoriteFood, avgPitch = null }) {
  const mem = loadGuestMemory();
  const targetName = name || mem.lastActiveName;
  if (!targetName) return mem;

  const idx = mem.profiles.findIndex((p) => p.name === targetName);
  const existing = idx >= 0 ? mem.profiles[idx] : { name: targetName, age: null, favoriteColor: null, favoriteFood: null, avgPitch: null };

  const updated = {
    ...existing,
    name: targetName,
    age: age ?? existing.age,
    favoriteColor: favoriteColor || existing.favoriteColor,
    favoriteFood: favoriteFood || existing.favoriteFood,
    avgPitch: avgPitch ?? existing.avgPitch,
    updatedAt: new Date().toISOString(),
  };

  if (idx >= 0) mem.profiles[idx] = updated;
  else mem.profiles.push(updated);

  mem.lastActiveName = targetName;
  saveGuestMemory(mem);
  return mem;
}

/**
 * หาโปรไฟล์เด็กที่ตรงกับโทนเสียงปัจจุบัน หรือคนล่าสุดที่คุยไว้
 */
export function findMatchingChildProfile(measuredPitch = null) {
  const mem = loadGuestMemory();
  if (!mem.profiles.length) return null;

  if (measuredPitch) {
    const byPitch = mem.profiles.find(
      (p) => p.avgPitch && Math.abs(p.avgPitch - measuredPitch) <= 55
    );
    if (byPitch) return byPitch;
  }

  return mem.profiles.find((p) => p.name === mem.lastActiveName) || mem.profiles[mem.profiles.length - 1];
}
