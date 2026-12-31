const API_URL = import.meta.env.VITE_API_URL || 'https://api.banrao.life';
let currentAudio = null;

export function speakBanrao(text) {
  if (!text) return;
  try {
    if (currentAudio) {
      currentAudio.pause();
      currentAudio = null;
    }
    const audio = new Audio(`${API_URL}/api/public/tts?text=${encodeURIComponent(text)}`);
    audio.playbackRate = 1.05;
    currentAudio = audio;
    audio.play().catch(() => {
      // สำรอง: ใช้เสียงของเครื่องถ้าเล่นไฟล์เสียงไม่สำเร็จ
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'th-TH';
        window.speechSynthesis.speak(u);
      }
    });
  } catch {}
}

// 1. เสียงแจ้งเตือน "เงินเข้า"
export function announceMoneyIn({ myName = '', amount = 0, senderName = '', note = '' }) {
  const num = Number(amount || 0).toLocaleString('th-TH');
  const namePart = myName ? `คุณ${myName} ` : '';
  const fromPart = senderName ? ` จากคุณ${senderName}` : '';
  const notePart = note ? ` ค่า${note}` : '';
  speakBanrao(`${namePart}มียอดเงินเข้า ${num} บาท${fromPart}${notePart} ค่ะ`);
}

// 2. เสียงแจ้งเตือน "โอนเงินออก"
export function announceTransferOut({ recipientName = '', amount = 0, note = '' }) {
  const num = Number(amount || 0).toLocaleString('th-TH');
  const toPart = recipientName ? `ให้ ${recipientName} ` : '';
  const notePart = note ? ` ค่า${note}` : '';
  speakBanrao(`โอนเงิน${toPart}จำนวน ${num} บาท${notePart} สำเร็จค่ะ`);
}

// 3. เสียงแจ้งเตือน "ชำระเงิน"
export function announcePaymentOut({ recipientName = '', amount = 0, note = '' }) {
  const num = Number(amount || 0).toLocaleString('th-TH');
  const toPart = recipientName ? `ให้ ${recipientName} ` : '';
  const notePart = note ? ` ค่า${note}` : '';
  speakBanrao(`คุณชำระเงิน${toPart}ยอดเงิน ${num} บาท${notePart} สำเร็จค่ะ`);
}
