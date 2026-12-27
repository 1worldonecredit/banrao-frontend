// เส้นทางสาธารณะ (ไม่ต้อง Login ก็ให้ Cyrus พาไปดูได้ตามมาตรฐาน E-commerce)
export const PUBLIC_VOICE_ROUTES = [
  { path: "/login", label: "หน้าเข้าสู่ระบบ", regex: /(เข้าสู่ระบบ|ล็อกอิน|ล็อคอิน|ลงชื่อเข้าใช้)/i },
  { path: "/register", label: "หน้าสมัครสมาชิก", regex: /(สมัครสมาชิก|ลงทะเบียน|สร้างบัญชี)/i },
  { path: "/shop", label: "หน้าร้านค้าชุมชน", regex: /(หน้าร้านค้า|ตลาดชุมชน|ไปตลาด|หน้าช้อป|ช้อปปิ้ง|ไปซื้อของ|หาร้านใกล้ฉัน)/i },
  { path: "/restaurants", label: "หน้าร้านอาหาร", regex: /(หน้าร้านอาหาร|รวมร้านอาหาร)/i },
  { path: "/nearby-hotels", label: "หน้าโรงแรมใกล้ฉัน", regex: /(โรงแรมใกล้ฉัน|ที่พักใกล้ฉัน)/i },
  { path: "/hotel-map", label: "หน้าแผนที่โรงแรม", regex: /(แผนที่โรงแรม|แผนที่ที่พัก)/i },
  { path: "/monthly-rentals", label: "หน้าห้องเช่ารายเดือน", regex: /(ห้องเช่า|หอพัก|เช่ารายเดือน)/i },
  { path: "/hotels", label: "หน้าค้นหาโรงแรมและที่พัก", regex: /(โรงแรม|ที่พัก|รีสอร์ท)/i },
  { path: "/taxis", label: "หน้าเรียกรถและแท็กซี่", regex: /(เรียกรถ|แท็กซี่|วินมอเตอร์ไซค์|หารถรับส่ง)/i },
  { path: "/mechanics", label: "หน้าช่างซ่อมและอู่ซ่อมรถ", regex: /(ช่างซ่อม|อู่ซ่อมรถ|รถเสีย|หาช่าง)/i },
  { path: "/jobs", label: "หน้าหางานชุมชน", regex: /(หางาน|สมัครงาน|ตำแหน่งงาน)/i },
  { path: "/media", label: "หน้าวิดีโอและสื่อชุมชน", regex: /(วิดีโอ|ดูคลิป|มีเดีย|สื่อชุมชน)/i },
  { path: "/", label: "หน้าแรก", regex: /(หน้าแรก|หน้าหลัก|หน้าโฮม|กลับโฮม)/i },
];

// เส้นทางระบบชุมชน / การเงิน / ส่วนตัว (ต้อง Login ก่อนเท่านั้น)
export const PROTECTED_VOICE_ROUTES = [
  { path: "/my-shop", label: "หน้าร้านค้าของฉัน", regex: /(ร้านค้าของฉัน|ร้านของฉัน|จัดการร้าน|หลังร้าน|เปิดร้านฉัน)/i },
  { path: "/merchant-studio", label: "หน้าสตูดิโอร้านค้าและสแกนบาร์โค้ด", regex: /(สตูดิโอ|สแกนบาร์โค้ด|จัดการสต็อก|สต็อกสินค้า)/i },
  { path: "/orders", label: "หน้ารายการคำสั่งซื้อและออเดอร์", regex: /(คำสั่งซื้อ|ออเดอร์ของฉัน|ดูออเดอร์|เช็กออเดอร์|เช็คออเดอร์|ติดตามพัสดุ)/i },
  { path: "/bookings", label: "หน้ารายการจอง", regex: /(รายการจอง|การจองของฉัน|ดูการจอง)/i },
  { path: "/shipper-register", label: "หน้าสมัครไรเดอร์", regex: /(สมัครไรเดอร์|สมัครคนขับ|สมัครส่งของ)/i },
  { path: "/shipper-jobs", label: "หน้ากระดานงานไรเดอร์", regex: /(งานไรเดอร์|งานส่งของ|กระดานงานไรเดอร์|รับงานส่งของ)/i },
  { path: "/wallet", label: "หน้ากระเป๋าเงิน", regex: /(กระเป๋าเงิน|วอลเล็ต|วอเล็ต|หน้าโอนเงิน|ไปโอนเงิน|เติมเงิน)/i },
  { path: "/bank-accounts", label: "หน้าบัญชีธนาคาร", regex: /(บัญชีธนาคาร|ผูกบัญชี)/i },
  { path: "/packages", label: "หน้าแพ็กเกจสมาชิก", regex: /(แพ็กเกจ|อัปเกรด|สมาชิกวีไอพี|vip)/i },
  { path: "/profile", label: "หน้าตั้งค่าบัญชีและโปรไฟล์", regex: /(ตั้งค่าบัญชี|โปรไฟล์|ข้อมูลส่วนตัว)/i },
  { path: "/chat", label: "หน้าแชทข้อความ", regex: /(แชท|ข้อความ|กล่องข้อความ)/i },
  { path: "/post-vedio", label: "หน้าโพสต์วิดีโอ", regex: /(โพสต์วิดีโอ|ลงวิดีโอ|อัปโหลดวิดีโอ)/i },
  { path: "/team", label: "หน้าทีมงานและเครือข่าย", regex: /(ทีมงาน|เครือข่าย|ผู้แนะนำ)/i },
  { path: "/add-place", label: "หน้าเพิ่มสถานที่ชุมชน", regex: /(เพิ่มสถานที่|ปักหมุดสถานที่)/i },
  { path: "/my-places", label: "หน้าสถานที่ของฉัน", regex: /(สถานที่ของฉัน|ที่พักของฉัน)/i },
  { path: "/my-water-bills", label: "หน้าบิลค่าน้ำของฉัน", regex: /(บิลค่าน้ำ|จ่ายค่าน้ำ|ค่าน้ำของฉัน)/i },
  { path: "/water-billing", label: "หน้าจดมิเตอร์น้ำและรายงาน", regex: /(จดมิเตอร์|ประปาหมู่บ้าน|ระบบประปา)/i },
  { path: "/water-users", label: "หน้ารายชื่อผู้ใช้น้ำประปา", regex: /(ผู้ใช้น้ำ|สมาชิกประปา)/i },
  { path: "/water-request", label: "หน้าขอติดตั้งน้ำประปา", regex: /(ขอใช้น้ำ|ติดตั้งประปา)/i },
  { path: "/manage-population", label: "หน้าจัดการประชากร", regex: /(จัดการประชากร|ทะเบียนราษฎร์|หน้าประชากร|ข้อมูลลูกบ้าน)/i },
  { path: "/add-household", label: "หน้าเพิ่มครัวเรือน", regex: /(เพิ่มครัวเรือน|เพิ่มบ้าน)/i },
  { path: "/community-leaders", label: "หน้าทำเนียบผู้นำและคณะทำงาน", regex: /(ทำเนียบผู้นำ|คณะทำงาน|ผู้นำชุมชน)/i },
  { path: "/assign-position", label: "หน้าแต่งตั้งตำแหน่ง", regex: /(แต่งตั้งตำแหน่ง|มอบหมายตำแหน่ง)/i },
  { path: "/manage-area", label: "หน้าจัดการโครงสร้างพื้นที่", regex: /(โครงสร้างพื้นที่|จัดการพื้นที่)/i },
  { path: "/menu-management", label: "หน้าจัดการเมนูระบบ", regex: /(จัดการเมนู)/i },
  { path: "/position-management", label: "หน้าจัดการตำแหน่ง", regex: /(จัดการตำแหน่ง)/i },
  { path: "/dashboard", label: "หน้าแดชบอร์ด", regex: /(แดชบอร์ด|หน้าสรุป)/i },
];

export function matchVoiceNavigation(text, isLoggedIn) {
  const clean = String(text || "").trim();
  if (!clean) return null;
  const hasNavVerb = /(พาไป|พาผมไป|พาฉันไป|ไปที่|ไปหน้า|เปิดหน้า|ดูหน้า|เข้าหน้า|กลับไป|เปิด|ดู|ไป|เข้าสู่|สมัคร|ลงทะเบียน)/i.test(clean);
  if (!hasNavVerb && clean.length > 25) return null;

  for (const r of PROTECTED_VOICE_ROUTES) {
    if (r.regex.test(clean)) {
      return isLoggedIn ? { ...r, requiresLogin: false } : { ...r, requiresLogin: true };
    }
  }
  for (const r of PUBLIC_VOICE_ROUTES) {
    if (r.regex.test(clean)) {
      return { ...r, requiresLogin: false };
    }
  }
  return null;
}
