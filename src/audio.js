// Sweet Match 3 — synthesized sound, background music and vibration (no audio files) — Developed by RAVI
import { S } from "./store.js";

let AC = null, sfxBus = null, musBus = null;

function ctx() {
  if (!AC) {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return null;
    AC = new A();
    sfxBus = AC.createGain(); sfxBus.gain.value = 1; sfxBus.connect(AC.destination);
    musBus = AC.createGain(); musBus.gain.value = 0.5; musBus.connect(AC.destination);
  }
  if (AC.state === "suspended") AC.resume().catch(() => {});
  return AC;
}

export const vib = ms => { if (S.vib) { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} } };

function tone(bus, f, d, type = "sine", v = 0.15, at = 0, slide = 0) {
  const t = AC.currentTime + at, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.001, t + d);
  o.connect(g); g.connect(bus); o.start(t); o.stop(t + d + 0.02);
}
function noise(d, v = 0.2, at = 0, lp = 900) {
  const t = AC.currentTime + at, n = Math.floor(AC.sampleRate * d), b = AC.createBuffer(1, n, AC.sampleRate), a = b.getChannelData(0);
  for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = b; f.type = "lowpass"; f.frequency.value = lp; g.gain.value = v;
  s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t);
}

export function sfx(name, k = 0) {
  if (!S.sfx) return;
  try {
    if (!ctx()) return;
    const T = (...a) => tone(sfxBus, ...a), p = 1.06 ** Math.min(k, 12);
    ({
      pop: () => T(520 * p, 0.18, "triangle", 0.18, 0, 900 * p),
      swap: () => T(300, 0.1, "sine", 0.1, 0, 450),
      bad: () => T(180, 0.2, "square", 0.06, 0, 110),
      click: () => T(660, 0.07, "triangle", 0.1),
      special: () => [523, 659, 784, 1047].forEach((f, i) => T(f, 0.2, "triangle", 0.14, i * 0.06)),
      win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => T(f, 0.3, "triangle", 0.16, i * 0.1)),
      lose: () => [392, 330, 262].forEach((f, i) => T(f, 0.3, "sawtooth", 0.07, i * 0.14)),
      coin: () => { T(1318, 0.09, "square", 0.05); T(1760, 0.16, "square", 0.05, 0.07); },
      star: () => { T(660 * (1 + k * 0.25), 0.25, "triangle", 0.18, 0, 1320 * (1 + k * 0.25)); T(1320 * (1 + k * 0.25), 0.3, "sine", 0.08, 0.05); },
      boom: () => { noise(0.5, 0.5, 0, 700); T(110, 0.4, "sine", 0.3, 0, 40); },
      hammer: () => { noise(0.18, 0.4, 0, 1500); T(160, 0.15, "square", 0.12, 0, 70); },
      rainbow: () => { for (let i = 0; i < 8; i++) T(400 * 1.122 ** i, 0.18, "triangle", 0.1, i * 0.04); },
      shuffle: () => { for (let i = 0; i < 5; i++) T(300 + Math.random() * 500, 0.07, "sine", 0.08, i * 0.045); },
      claim: () => [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => T(f, 0.25, "triangle", 0.13, i * 0.07))
    })[name]?.();
  } catch (e) {}
}

/* ---------- background music: soft music-box loop, C – Am – F – G ---------- */
const CH = [[261.63, 329.63, 392.0, 523.25], [220.0, 261.63, 329.63, 440.0], [174.61, 220.0, 261.63, 349.23], [196.0, 246.94, 293.66, 392.0]];
const BASS = [130.81, 110.0, 87.31, 98.0];
const ARP = [0, 1, 2, 3, 2, 1, 2, 3], MEL = [3, -1, 2, -1, 3, 2, -1, 1];
let timer = null, nextT = 0, step = 0, wanted = false;

function schedule() {
  if (!AC || AC.state !== "running") return;
  if (nextT < AC.currentTime) nextT = AC.currentTime + 0.05;
  while (nextT < AC.currentTime + 0.35) {
    const bar = (step >> 3) & 3, i = step & 7, ch = CH[bar], at = nextT - AC.currentTime;
    tone(musBus, ch[ARP[i]], 0.55, "sine", 0.09, at);
    if (i === 0 || i === 4) tone(musBus, BASS[bar], 0.9, "triangle", 0.1, at);
    if (MEL[i] >= 0 && (step >> 5) % 2 === 1) tone(musBus, ch[MEL[i]] * 2, 0.45, "triangle", 0.04, at + 0.02);
    nextT += 0.27; step++;
  }
}
export const music = {
  // call after any change: setting toggled, tab hidden/shown, first tap
  sync() {
    wanted = S.music && !document.hidden;
    if (wanted) {
      if (!ctx()) return;
      if (!timer) { nextT = 0; timer = setInterval(schedule, 120); }
      schedule();
    } else if (timer) { clearInterval(timer); timer = null; }
  }
};

// Browsers/WebViews only allow audio after a touch → unlock on the first tap, pause when the app is hidden
export function initAudio() {
  const unlock = () => { music.sync(); };
  window.addEventListener("pointerdown", unlock, { capture: true });
  window.addEventListener("keydown", unlock, { capture: true });
  document.addEventListener("visibilitychange", () => { music.sync(); if (AC) document.hidden ? AC.suspend().catch(() => {}) : AC.resume().catch(() => {}); });
}
