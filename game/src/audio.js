/**
 * audio.js — WebAudio synthesized sound effects.
 * No audio files. All sounds are created on demand after a user gesture.
 */
let ctx = null;

function ensure() {
  if (ctx) return ctx;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  ctx = new Ctx();
  return ctx;
}

export function unlockAudio() {
  const c = ensure();
  if (!c) return;
  if (c.state === 'suspended') {
    c.resume().catch(() => {});
  }
  // play a silent tick to warm up on iOS/mobile policies
  const osc = c.createOscillator();
  const gain = c.createGain();
  gain.gain.value = 0.0001;
  osc.connect(gain).connect(c.destination);
  osc.start();
  osc.stop(c.currentTime + 0.01);
}

function beep({ freq = 440, endFreq = null, dur = 0.12, type = 'sine', vol = 0.08, attack = 0.005, release = 0.06, delay = 0 }) {
  const c = ensure();
  if (!c) return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (endFreq !== null) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + dur);
  }
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export function sfxStep() {
  beep({ freq: 220, endFreq: 140, dur: 0.06, type: 'triangle', vol: 0.035, attack: 0.002, release: 0.04 });
}

export function sfxShard() {
  beep({ freq: 660, endFreq: 990, dur: 0.12, type: 'sine', vol: 0.07, attack: 0.005 });
  beep({ freq: 990, endFreq: 1320, dur: 0.14, type: 'sine', vol: 0.05, attack: 0.005, delay: 0.05 });
}

export function sfxKey() {
  beep({ freq: 440, endFreq: 660, dur: 0.1, type: 'square', vol: 0.03, attack: 0.003 });
  beep({ freq: 660, endFreq: 880, dur: 0.12, type: 'triangle', vol: 0.04, delay: 0.06 });
}

export function sfxUnlock() {
  beep({ freq: 180, endFreq: 120, dur: 0.08, type: 'square', vol: 0.04, attack: 0.002 });
  beep({ freq: 520, endFreq: 780, dur: 0.16, type: 'sine', vol: 0.06, delay: 0.05 });
}

export function sfxBlink() {
  beep({ freq: 300, endFreq: 1200, dur: 0.15, type: 'sawtooth', vol: 0.035, attack: 0.002 });
  beep({ freq: 900, endFreq: 300, dur: 0.1, type: 'sine', vol: 0.04, delay: 0.06 });
}

export function sfxWin() {
  beep({ freq: 523, endFreq: 784, dur: 0.18, type: 'sine', vol: 0.06, delay: 0.0 });
  beep({ freq: 659, endFreq: 988, dur: 0.18, type: 'sine', vol: 0.06, delay: 0.1 });
  beep({ freq: 784, endFreq: 1175, dur: 0.28, type: 'sine', vol: 0.07, delay: 0.2 });
}

export function sfxDry() {
  beep({ freq: 160, endFreq: 60, dur: 0.35, type: 'triangle', vol: 0.06, attack: 0.01 });
}

export function sfxBump() {
  beep({ freq: 90, endFreq: 70, dur: 0.05, type: 'square', vol: 0.02, attack: 0.001 });
}
