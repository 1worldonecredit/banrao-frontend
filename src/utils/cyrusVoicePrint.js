const VOICE_PRINT_KEY = "cyrus_owner_voice_print_v1";

export function loadVoicePrint() {
  try {
    const raw = localStorage.getItem(VOICE_PRINT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveVoicePrint(profile) {
  try {
    localStorage.setItem(VOICE_PRINT_KEY, JSON.stringify(profile));
  } catch {}
}

export function clearVoicePrint() {
  try {
    localStorage.removeItem(VOICE_PRINT_KEY);
  } catch {}
}

// คำนวณความถี่เสียงพูดหลัก (Pitch โดยประมาณ) ด้วย Autocorrelation แบบเบา
function estimatePitch(buffer, sampleRate) {
  let rms = 0;
  for (let i = 0; i < buffer.length; i++) {
    rms += buffer[i] * buffer[i];
  }
  rms = Math.sqrt(rms / buffer.length);
  if (rms < 0.015) return { pitch: 0, rms }; // เงียบเกินไป

  const size = buffer.length;
  const maxOffset = Math.floor(size / 2);
  let bestOffset = -1;
  let bestCorrelation = 0;

  // ช่วงเสียงมนุษย์ประมาณ 80Hz - 350Hz
  const minLag = Math.floor(sampleRate / 350);
  const maxLag = Math.min(maxOffset, Math.floor(sampleRate / 80));

  for (let lag = minLag; lag < maxLag; lag++) {
    let correlation = 0;
    for (let i = 0; i < maxOffset; i++) {
      correlation += buffer[i] * buffer[i + lag];
    }
    if (correlation > bestCorrelation) {
      bestCorrelation = correlation;
      bestOffset = lag;
    }
  }

  const pitch = bestOffset > 0 ? sampleRate / bestOffset : 0;
  return { pitch, rms };
}

/**
 * บันทึกเสียงตัวอย่างเจ้าของเครื่องตามเวลาที่กำหนด (ค่าเริ่มต้น 3.2 วินาที)
 */
export async function recordOwnerVoiceSample(durationMs = 3200, onProgress = null) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const audioCtx = new AudioCtx();
  const source = audioCtx.createMediaStreamSource(stream);
  const analyser = audioCtx.createAnalyser();
  analyser.fftSize = 2048;
  source.connect(analyser);

  const buffer = new Float32Array(analyser.fftSize);
  const pitches = [];
  const energies = [];
  const startTime = Date.now();

  return new Promise((resolve, reject) => {
    const timer = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const pct = Math.min(100, Math.round((elapsed / durationMs) * 100));
      if (onProgress) onProgress(pct);

      analyser.getFloatTimeDomainData(buffer);
      const { pitch, rms } = estimatePitch(buffer, audioCtx.sampleRate);
      if (pitch >= 75 && pitch <= 360) {
        pitches.push(pitch);
        energies.push(rms);
      }

      if (elapsed >= durationMs) {
        clearInterval(timer);
        stream.getTracks().forEach((t) => t.stop());
        audioCtx.close().catch(() => {});

        if (pitches.length < 5) {
          reject(new Error("จับเสียงพูดไม่ชัดครับ ลองพูดดังขึ้นและอยู่ใกล้ไมค์อีกนิดนะคะ"));
          return;
        }

        const avgPitch = pitches.reduce((a, b) => a + b, 0) / pitches.length;
        const avgRms = energies.reduce((a, b) => a + b, 0) / energies.length;

        const profile = {
          phrase: "สวัสดี ไซรัส วันนี้สบายดีไหม",
          avgPitch: Number(avgPitch.toFixed(1)),
          avgRms: Number(avgRms.toFixed(4)),
          toleranceHz: 48, // ยืดหยุ่นตามอารมณ์เสียง ±48 Hz
          samples: pitches.length,
          createdAt: new Date().toISOString(),
        };
        saveVoicePrint(profile);
        resolve(profile);
      }
    }, 80);
  });
}

/**
 * ตรวจว่าเสียงที่กำลังพูดเข้ามาใกล้เคียงกับเสียงเจ้าของเครื่องหรือไม่
 */
export function isVoicePitchMatch(measuredPitch, profile) {
  if (!profile || !profile.avgPitch || !measuredPitch) return true;
  const diff = Math.abs(measuredPitch - profile.avgPitch);
  return diff <= (profile.toleranceHz || 48);
}
