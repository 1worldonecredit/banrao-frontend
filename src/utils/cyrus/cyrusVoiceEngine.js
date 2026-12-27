// โปรไฟล์อารมณ์เสียงของ Cyrus (ครบทุกอารมณ์ ยกเว้นอารมณ์โกรธ)
export const EMOTION_PROFILES = {
  normal:  { rate: 1.0,  pitch: 1.0,  volume: 1.0,  label: "ปกติ" },
  whisper: { rate: 0.86, pitch: 0.92, volume: 0.42, label: "กระซิบความลับ" },
  happy:   { rate: 1.08, pitch: 1.16, volume: 1.0,  label: "ดีใจสดใส" },
  shout:   { rate: 1.12, pitch: 1.22, volume: 1.0,  label: "ตะโกนตื่นเต้น" },
  sad:     { rate: 0.84, pitch: 0.86, volume: 0.78, label: "อ่อนโยนปลอบใจ" },
  story:   { rate: 0.93, pitch: 1.18, volume: 0.95, label: "เล่านิทาน" },
  elderly: { rate: 0.85, pitch: 0.95, volume: 1.0,  label: "ช้าชัดอบอุ่น" },
};

// วิเคราะห์อารมณ์จากคำพูดหรือแท็กที่ AI ส่งมา (เช่น [whisper], [happy], [sad], [shout], [story])
export function parseEmotionFromText(rawText, audience = "adult") {
  let text = String(rawText || "");
  let emotion = audience === "elderly" ? "elderly" : audience === "child" ? "story" : "normal";

  const tagMatch = text.match(/\[(whisper|happy|shout|sad|story|elderly|normal)\]/i);
  if (tagMatch) {
    emotion = tagMatch[1].toLowerCase();
    text = text.replace(/\[(whisper|happy|shout|sad|story|elderly|normal)\]/gi, "").trim();
  } else {
    if (/กระซิบ|ความลับ|เบาๆ|จุ๊ๆ/i.test(text)) emotion = "whisper";
    else if (/เย้|ไชโย|สุดยอด|ว้าว|ยินดีด้วย/i.test(text)) emotion = "happy";
    else if (/ระวัง|ด่วนมาก|ตะโกน|เฮ้/i.test(text)) emotion = "shout";
    else if (/เสียใจ|ไม่เป็นไรนะ|กอดๆ|เศร้า|ขอโทษจริงๆ/i.test(text)) emotion = "sad";
    else if (/กาลครั้งหนึ่ง|นิทาน|น้องๆ|หนูๆ/i.test(text)) emotion = "story";
  }

  return {
    cleanText: text,
    emotion,
    profile: EMOTION_PROFILES[emotion] || EMOTION_PROFILES.normal,
  };
}

// ดักคำสั่งเชื่อมต่อ YouTube (เช่น "เปิดยูทูปการ์ตูนชินจัง", "หาเพลงลูกทุ่งในยูทูป")
export function extractYoutubeCommand(text) {
  const clean = String(text || "").trim();
  if (!/(ยูทูป|ยูทูบ|youtube|เปิดการ์ตูน|หาการ์ตูน|เปิดเพลง|ฟังเพลง|ดูการ์ตูน)/i.test(clean)) {
    return null;
  }
  const query = clean
    .replace(/(ไซรัส|cyrus|ช่วย|เปิด|หา|ดู|ฟัง|ใน|จาก|บน|ให้หน่อย|ที|นะ|ค่ะ|ครับ|ยูทูป|ยูทูบ|youtube)/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return {
    query: query || "การ์ตูนเด็กสนุกๆ",
    url: `https://www.youtube.com/results?search_query=${encodeURIComponent(query || "การ์ตูนเด็กสนุกๆ")}`,
  };
}
