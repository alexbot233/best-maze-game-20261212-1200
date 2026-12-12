// WebAudio synthesized bleeps. No audio files. Created after first user gesture.
let ctx = null;
let enabled = true;

export function ensureAudio() {
  if (!enabled) return null;
  if (!ctx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    ctx = new Ctx();
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

function beep({ freq = 440, dur = 0.08, type = 'sine', vol = 0.08, slide = 0, attack = 0.005, release = 0.04 }) {
  const c = ensureAudio();
  if (!c) return;
  const now = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slide !== 0) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), now + dur);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(vol, now + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(now);
  osc.stop(now + dur + release);
}

export function sfxStep() {
  beep({ freq: 180, dur: 0.04, type: 'triangle', vol: 0.03, slide: -40 });
}
export function sfxBump() {
  beep({ freq: 90, dur: 0.06, type: 'square', vol: 0.03, slide: -20 });
}
export function sfxWrongTurn() {
  beep({ freq: 140, dur: 0.08, type: 'sawtooth', vol: 0.05, slide: -60 });
  setTimeout(() => beep({ freq: 90, dur: 0.1, type: 'triangle', vol: 0.035, slide: -20 }), 45);
}
export function sfxShard() {
  beep({ freq: 660, dur: 0.09, type: 'sine', vol: 0.07, slide: 220 });
  setTimeout(() => beep({ freq: 990, dur: 0.1, type: 'sine', vol: 0.06, slide: 120 }), 50);
}
export function sfxKey() {
  beep({ freq: 440, dur: 0.08, type: 'triangle', vol: 0.06, slide: 120 });
  setTimeout(() => beep({ freq: 660, dur: 0.12, type: 'triangle', vol: 0.05, slide: 80 }), 60);
}
export function sfxUnlock() {
  beep({ freq: 220, dur: 0.08, type: 'square', vol: 0.04, slide: 80 });
  setTimeout(() => beep({ freq: 520, dur: 0.12, type: 'sine', vol: 0.06, slide: 100 }), 70);
}
export function sfxBlink() {
  beep({ freq: 520, dur: 0.12, type: 'sawtooth', vol: 0.035, slide: 500 });
}
export function sfxWin() {
  [440, 660, 880, 1100].forEach((f, i) => {
    setTimeout(() => beep({ freq: f, dur: 0.14, type: 'sine', vol: 0.06, slide: 30 }), i * 90);
  });
}
export function sfxDrain() {
  beep({ freq: 140, dur: 0.25, type: 'sawtooth', vol: 0.04, slide: -80 });
}
export function sfxDrift() {
  beep({ freq: 260, dur: 0.08, type: 'triangle', vol: 0.04, slide: 140 });
}

export function toggleAudio() {
  enabled = !enabled;
  return enabled;
}
