let audioCtx = null;
let ringTimer = null;
let activeNodes = [];

function getAudioContext() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  return audioCtx;
}

export function unlockCallAudio() {
  try {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  } catch {}
}

function playTone(freq, startOffset, duration, volume = 0.22) {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);
    gain.gain.setValueAtTime(0.001, ctx.currentTime + startOffset);
    gain.gain.exponentialRampToValueAtTime(volume, ctx.currentTime + startOffset + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + startOffset + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime + startOffset);
    osc.stop(ctx.currentTime + startOffset + duration + 0.02);
    activeNodes.push(osc);
  } catch {}
}

export function startRingtone(mode = 'INCOMING') {
  stopRingtone();
  unlockCallAudio();

  const playCycle = () => {
    if (mode === 'INCOMING') {
      playTone(880, 0, 0.22, 0.26);
      playTone(1175, 0.22, 0.22, 0.26);
      playTone(880, 0.55, 0.22, 0.26);
      playTone(1175, 0.77, 0.22, 0.26);
      try { navigator.vibrate?.([400, 200, 400, 1000]); } catch {}
    } else {
      playTone(440, 0, 0.9, 0.12);
    }
  };

  playCycle();
  ringTimer = setInterval(playCycle, mode === 'INCOMING' ? 2400 : 3000);
}

export function stopRingtone() {
  if (ringTimer) {
    clearInterval(ringTimer);
    ringTimer = null;
  }
  activeNodes.forEach((n) => {
    try { n.stop(); } catch {}
  });
  activeNodes = [];
  try { navigator.vibrate?.(0); } catch {}
}
