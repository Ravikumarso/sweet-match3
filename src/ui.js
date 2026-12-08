// Sweet Match 3 — layout, procedural art/icons and UI helpers — Developed by RAVI
import Phaser from "phaser";
import { N } from "./core.js";
import { sfx } from "./audio.js";

export const CREDIT = "Developed by RAVI";
export const VERSION = "v3.0";
export const W = 540, CELL = 60, BW = N * CELL, BX = (W - BW) / 2;
export const H = Math.round(W * Math.min(2.2, Math.max(1.6, innerHeight / innerWidth)) / 2) * 2;
export const BY = Math.max(210, Math.round((H - BW) / 2) - 30);
export const X = c => BX + c * CELL + CELL / 2, Y = r => BY + r * CELL + CELL / 2;
export const COLORS = [0xff6fb5, 0x4cc9f0, 0xffa63d, 0xa66cff, 0x6bdc5a, 0xf0383c];
const SHAPES = [0, 4, 6, 3, "r", 5];
export const FONT = '"Trebuchet MS","Segoe UI","Arial Rounded MT Bold",Arial,sans-serif';

/* ---------- text / tween / scene helpers ---------- */
export const T = (s, c = "#fff") => ({ fontFamily: FONT, fontSize: s + "px", fontStyle: "bold", color: c, stroke: "#3a1768", strokeThickness: Math.max(2, s / 8 | 0) });
export const plain = (s, c = "#e9caff") => ({ fontFamily: FONT, fontSize: s + "px", fontStyle: "bold", color: c });
export const tw = (sc, cfg) => new Promise(r => sc.tweens.add({ ...cfg, onComplete: r }));
export const go = (sc, key, data) => { if (sc._leaving) return; sc._leaving = true; sc.cameras.main.fadeOut(180, 30, 10, 70); sc.cameras.main.once("camerafadeoutcomplete", () => sc.scene.start(key, data)); };
export const fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

export function base(sc) {
  sc._leaving = false;
  sc.cameras.main.fadeIn(250, 30, 10, 70);
  sc.add.image(W / 2, H / 2, "bg");
  for (let i = 0; i < 9; i++) {
    const b = sc.add.image(Math.random() * W, Math.random() * H, "spark").setAlpha(.12).setScale(.8 + Math.random() * 2);
    sc.tweens.add({ targets: b, y: b.y - 120 - Math.random() * 120, alpha: 0.04, duration: 4000 + Math.random() * 3000, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
  }
}

// Glossy pill button. opts.icon = texture key shown left of the label, opts.sub = small second line
export function btn(sc, x, y, w, h, label, col, cb, fs = 26, opts = {}) {
  const c = sc.add.container(x, y), g = sc.add.graphics();
  g.fillStyle(0x000000, .28).fillRoundedRect(-w / 2, -h / 2 + 6, w, h, Math.min(h / 2, 40));
  g.fillStyle(col).fillRoundedRect(-w / 2, -h / 2, w, h, Math.min(h / 2, 40));
  g.fillStyle(0xffffff, .28).fillRoundedRect(-w / 2 + 10, -h / 2 + 5, w - 20, h / 3, Math.min(h / 6, 20));
  c.add(g);
  let tx = 0, ty = -2;
  if (opts.sub) ty = -h * .12;
  if (opts.icon) {
    const ic = sc.add.image(0, 0, opts.icon).setScale(Math.min(h * .62, 56) / 96); c.icon = ic; c.add(ic);
    const lw = label ? label.length * fs * .62 : 0, tot = ic.displayWidth + (label ? 14 + lw : 0);
    ic.x = -tot / 2 + ic.displayWidth / 2; tx = ic.x + ic.displayWidth / 2 + 14 + lw / 2;
    if (!label) ic.x = 0;
  }
  const t = sc.add.text(tx, ty, label, T(fs)).setOrigin(.5); c.add(t); c.label = t;
  if (opts.sub) { const s = sc.add.text(tx, h * .24, opts.sub, { ...plain(Math.max(12, fs * .5), "#fff0c8") }).setOrigin(.5); c.add(s); c.subLabel = s; }
  c.setSize(w, h).setInteractive({ useHandCursor: true });
  c.dis = false;
  c.on("pointerdown", () => { if (c.dis) return; sfx("click"); sc.tweens.add({ targets: c, scale: .9, duration: 70, yoyo: true }); sc.time.delayedCall(120, () => { if (!c.dis && c.active) cb(); }); });
  c.setEnabled = on => { c.dis = !on; c.setAlpha(on ? 1 : .5); return c; };
  return c;
}

export const starRow = (sc, x, y, n, size = 22) => {
  const out = [];
  for (let i = 0; i < 3; i++) out.push(sc.add.image(x + (i - 1) * size * 1.15, y - (i === 1 ? size * .25 : 0), i < n ? "star" : "star_off").setScale(size / 80));
  return out;
};
export const credit = (sc, y = H - 26, s = 16) => sc.add.text(W / 2, y, CREDIT, { fontFamily: FONT, fontSize: s + "px", fontStyle: "bold", color: "#ffd9f6" }).setOrigin(.5).setAlpha(.9);

// "coin 1,234" style chip. Returns {c, set(n)}
export function chip(sc, x, y, w, icon, val, col = "#ffe28a", fs = 22) {
  const c = sc.add.container(x, y), g = sc.add.graphics();
  g.fillStyle(0x000000, .3).fillRoundedRect(-w / 2, -22 + 4, w, 44, 22); g.fillStyle(0x2c1160, .92).fillRoundedRect(-w / 2, -22, w, 44, 22); g.lineStyle(2, 0xa876e0, .8).strokeRoundedRect(-w / 2, -22, w, 44, 22);
  const ic = sc.add.image(-w / 2 + 14 + fs, 0, icon).setScale(fs / 55), t = sc.add.text(-w / 2 + 20 + fs * 2, -1, fmt(val), T(fs, col)).setOrigin(0, .5);
  c.add([g, ic, t]); c.set = n => t.setText(fmt(n)); c.icon = ic; c.text = t; return c;
}

/* ---------- procedural art ---------- */
const OUT = "#2a0f55";
export const mix = (c, t, a) => { const r = c >> 16 & 255, g = c >> 8 & 255, b = c & 255; return `rgb(${r + ((t >> 16 & 255) - r) * a | 0},${g + ((t >> 8 & 255) - g) * a | 0},${b + ((t & 255) - b) * a | 0})`; };

function candy(sc, key, col, shape) {
  const t = sc.textures.createCanvas(key, 96, 96), g = t.getContext();
  g.translate(48, 50); g.lineJoin = "round";
  const path = () => {
    g.beginPath();
    if (shape === 0) g.arc(0, 0, 34, 0, 7);
    else if (shape === "r") g.roundRect(-32, -32, 64, 64, 20);
    else for (let i = 0; i < shape; i++) { const a = (shape === 4 ? Math.PI / 4 : -Math.PI / 2) + i * 2 * Math.PI / shape, rr = shape === 3 ? 40 : 37; i ? g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    g.closePath();
  };
  path(); g.shadowColor = "rgba(0,0,0,.35)"; g.shadowBlur = 8; g.shadowOffsetY = 4;
  g.fillStyle = g.strokeStyle = mix(col, 0, .35); g.lineWidth = 10; g.stroke(); g.fill(); g.shadowColor = "transparent";
  path(); const gr = g.createRadialGradient(-12, -14, 3, 0, 0, 44);
  gr.addColorStop(0, mix(col, 0xffffff, .6)); gr.addColorStop(.55, mix(col, 0, 0)); gr.addColorStop(1, mix(col, 0, .25));
  g.fillStyle = gr; g.strokeStyle = mix(col, 0, .1); g.lineWidth = 7; g.stroke(); g.fill();
  g.fillStyle = "rgba(255,255,255,.75)"; g.beginPath(); g.ellipse(-12, -16, 9, 5, -.6, 0, 7); g.fill(); t.refresh();
}

const starPath = (c, cx, cy, R, r, n = 5) => { c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, rr = i % 2 ? r : R; c[i ? "lineTo" : "moveTo"](cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } c.closePath(); };
const shadow = (c, b = 6, y = 3) => { c.shadowColor = "rgba(0,0,0,.4)"; c.shadowBlur = b; c.shadowOffsetY = y; };
const noShadow = c => { c.shadowColor = "transparent"; c.shadowBlur = 0; c.shadowOffsetY = 0; };
const slash = c => { c.save(); noShadow(c); c.lineCap = "round"; c.strokeStyle = "#2a0f55"; c.lineWidth = 15; c.beginPath(); c.moveTo(16, 16); c.lineTo(80, 80); c.stroke(); c.strokeStyle = "#ff5a6e"; c.lineWidth = 8; c.stroke(); c.restore(); };

const ICONS = {
  coin: c => {
    const g = c.createRadialGradient(38, 36, 4, 48, 48, 40); g.addColorStop(0, "#fff6b0"); g.addColorStop(.5, "#ffd23f"); g.addColorStop(1, "#e8960c");
    shadow(c); c.fillStyle = g; c.strokeStyle = "#b86a00"; c.lineWidth = 6; c.beginPath(); c.arc(48, 48, 34, 0, 7); c.fill(); c.stroke(); noShadow(c);
    c.strokeStyle = "rgba(184,106,0,.5)"; c.lineWidth = 4; c.beginPath(); c.arc(48, 48, 24, 0, 7); c.stroke();
    starPath(c, 48, 49, 15, 6.5); c.fillStyle = "#fff6b0"; c.strokeStyle = "#c77d00"; c.lineWidth = 3; c.lineJoin = "round"; c.fill(); c.stroke();
  },
  star: c => {
    const g = c.createLinearGradient(0, 10, 0, 90); g.addColorStop(0, "#fff08a"); g.addColorStop(1, "#ffb21e");
    shadow(c, 6, 4); starPath(c, 48, 52, 42, 19); c.fillStyle = g; c.strokeStyle = "#b86a00"; c.lineWidth = 7; c.lineJoin = "round"; c.stroke(); c.fill(); noShadow(c);
    c.fillStyle = "rgba(255,255,255,.6)"; c.beginPath(); c.ellipse(38, 38, 8, 4, -.8, 0, 7); c.fill();
  },
  star_off: c => { shadow(c, 3, 2); starPath(c, 48, 52, 42, 19); c.fillStyle = "#5b3d8f"; c.strokeStyle = "#2a0f55"; c.lineWidth = 7; c.lineJoin = "round"; c.stroke(); c.fill(); },
  hammer: c => {
    shadow(c); c.translate(48, 50); c.rotate(-Math.PI / 4); c.lineJoin = "round";
    c.fillStyle = "#e0a050"; c.strokeStyle = "#7a4210"; c.lineWidth = 5; c.beginPath(); c.roundRect(-7, -8, 14, 54, 6); c.fill(); c.stroke();
    const g = c.createLinearGradient(0, -36, 0, -8); g.addColorStop(0, "#ffa46a"); g.addColorStop(1, "#e2532b");
    c.fillStyle = g; c.strokeStyle = "#8a2410"; c.beginPath(); c.roundRect(-28, -38, 56, 30, 8); c.fill(); c.stroke(); noShadow(c);
    c.fillStyle = "rgba(255,255,255,.5)"; c.beginPath(); c.roundRect(-22, -34, 44, 7, 3); c.fill();
  },
  bomb: c => {
    const g = c.createRadialGradient(36, 50, 3, 46, 58, 38); g.addColorStop(0, "#9684c8"); g.addColorStop(.5, "#3a2860"); g.addColorStop(1, "#120a24");
    shadow(c, 8, 4); c.fillStyle = g; c.beginPath(); c.arc(46, 58, 31, 0, 7); c.fill(); noShadow(c);
    c.fillStyle = "#7a69a0"; c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath(); c.roundRect(36, 18, 22, 13, 3); c.fill(); c.stroke();
    c.strokeStyle = "#f0cf94"; c.lineWidth = 5; c.lineCap = "round"; c.beginPath(); c.moveTo(52, 19); c.quadraticCurveTo(60, 6, 72, 12); c.stroke();
    starPath(c, 76, 12, 11, 4.5, 4); c.fillStyle = "#ffe24a"; c.strokeStyle = "#ff8a2a"; c.lineWidth = 2; c.fill(); c.stroke();
    c.fillStyle = "rgba(255,255,255,.55)"; c.beginPath(); c.ellipse(34, 47, 8, 4.5, -.7, 0, 7); c.fill();
  },
  shuffle: c => {
    c.strokeStyle = c.fillStyle = "#fff"; c.lineWidth = 9; c.lineCap = c.lineJoin = "round"; shadow(c, 4, 3);
    c.beginPath(); c.moveTo(14, 66); c.bezierCurveTo(40, 66, 46, 30, 66, 30); c.stroke(); c.beginPath(); c.moveTo(64, 15); c.lineTo(84, 30); c.lineTo(64, 45); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(14, 30); c.bezierCurveTo(40, 30, 46, 66, 66, 66); c.stroke(); c.beginPath(); c.moveTo(64, 51); c.lineTo(84, 66); c.lineTo(64, 81); c.closePath(); c.fill();
  },
  gift: c => {
    shadow(c); c.lineJoin = "round"; c.lineWidth = 5; c.strokeStyle = "#7a1f55";
    c.fillStyle = "#ff4fa3"; c.beginPath(); c.roundRect(18, 46, 60, 36, 6); c.fill(); c.stroke();
    c.fillStyle = "#ff86c4"; c.beginPath(); c.roundRect(13, 33, 70, 17, 5); c.fill(); c.stroke(); noShadow(c);
    c.fillStyle = "#ffe28a"; c.strokeStyle = "#b86a00"; c.lineWidth = 3; c.fillRect(42, 33, 12, 49); c.strokeRect(42, 33, 12, 49);
    c.fillStyle = "#ffe28a"; c.strokeStyle = "#b86a00"; c.lineWidth = 4; c.beginPath(); c.ellipse(36, 24, 14, 9, -.5, 0, 7); c.fill(); c.stroke(); c.beginPath(); c.ellipse(60, 24, 14, 9, .5, 0, 7); c.fill(); c.stroke();
    c.beginPath(); c.arc(48, 29, 6, 0, 7); c.fill(); c.stroke();
  },
  gear: c => {
    c.translate(48, 48); shadow(c, 4, 3); c.fillStyle = "#fff"; c.beginPath();
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, d = (r, o) => [Math.cos(a + o) * r, Math.sin(a + o) * r]; [d(30, -.30), d(40, -.2), d(40, .2), d(30, .30)].forEach(([x, y], i) => c[i || k ? "lineTo" : "moveTo"](x, y)); }
    c.closePath(); c.arc(0, 0, 13, 0, 7, true); c.fill("evenodd");
  },
  music: c => {
    c.fillStyle = "#fff"; shadow(c, 4, 3); c.fillRect(44, 20, 9, 52); c.beginPath(); c.ellipse(36, 72, 15, 10.5, -.35, 0, 7); c.fill();
    c.beginPath(); c.moveTo(53, 20); c.bezierCurveTo(62, 32, 78, 34, 74, 54); c.bezierCurveTo(68, 43, 60, 44, 53, 42); c.closePath(); c.fill();
  },
  sfx: c => {
    c.fillStyle = c.strokeStyle = "#fff"; shadow(c, 4, 3); c.lineCap = "round"; c.lineWidth = 7;
    c.beginPath(); c.moveTo(14, 38); c.lineTo(30, 38); c.lineTo(48, 20); c.lineTo(48, 76); c.lineTo(30, 58); c.lineTo(14, 58); c.closePath(); c.fill();
    c.beginPath(); c.arc(50, 48, 14, -.95, .95); c.stroke(); c.beginPath(); c.arc(50, 48, 28, -.85, .85); c.stroke();
  },
  vib: c => {
    c.strokeStyle = "#fff"; c.fillStyle = "rgba(255,255,255,.25)"; shadow(c, 4, 3); c.lineWidth = 7; c.lineCap = c.lineJoin = "round";
    c.beginPath(); c.roundRect(32, 14, 32, 68, 8); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(20, 34); c.lineTo(13, 42); c.lineTo(13, 54); c.lineTo(20, 62); c.stroke();
    c.beginPath(); c.moveTo(76, 34); c.lineTo(83, 42); c.lineTo(83, 54); c.lineTo(76, 62); c.stroke();
  },
  lock: c => {
    shadow(c); c.strokeStyle = "#cdb8ee"; c.lineWidth = 9; c.beginPath(); c.arc(48, 40, 16, Math.PI, 0); c.lineTo(64, 48); c.moveTo(32, 40); c.lineTo(32, 48); c.stroke();
    c.fillStyle = "#b394e6"; c.strokeStyle = "#5b3d8f"; c.lineWidth = 5; c.beginPath(); c.roundRect(24, 44, 48, 36, 9); c.fill(); c.stroke(); noShadow(c);
    c.fillStyle = "#4a2d7c"; c.beginPath(); c.arc(48, 58, 5, 0, 7); c.fill(); c.fillRect(46, 58, 4, 11);
  },
  play: c => { shadow(c, 5, 3); c.fillStyle = "#fff"; c.lineJoin = "round"; c.lineWidth = 8; c.strokeStyle = "#fff"; c.beginPath(); c.moveTo(30, 18); c.lineTo(30, 78); c.lineTo(78, 48); c.closePath(); c.fill(); c.stroke(); },
  check: c => { c.strokeStyle = OUT; c.lineWidth = 20; c.lineCap = c.lineJoin = "round"; c.beginPath(); c.moveTo(20, 50); c.lineTo(40, 70); c.lineTo(78, 26); c.stroke(); c.strokeStyle = "#3be07a"; c.lineWidth = 12; c.stroke(); },
  glow: c => { const r = c.createRadialGradient(48, 48, 0, 48, 48, 48); r.addColorStop(0, "rgba(255,235,140,.95)"); r.addColorStop(1, "rgba(255,200,60,0)"); c.fillStyle = r; c.fillRect(0, 0, 96, 96); },
  ring: c => { c.strokeStyle = "#fff"; c.lineWidth = 6; c.shadowColor = "rgba(255,255,255,.9)"; c.shadowBlur = 10; c.beginPath(); c.arc(48, 48, 36, 0, 7); c.stroke(); },
  spark: c => { const r = c.createRadialGradient(48, 48, 0, 48, 48, 22); r.addColorStop(0, "#fff"); r.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = r; c.fillRect(0, 0, 96, 96); },
  sh: c => { c.fillStyle = "rgba(255,255,255,.92)"; c.shadowColor = "rgba(0,0,0,.4)"; c.shadowBlur = 4; [30, 44, 58].forEach(y => c.fillRect(16, y, 64, 7)); },
  sv: c => { c.fillStyle = "rgba(255,255,255,.92)"; c.shadowColor = "rgba(0,0,0,.4)"; c.shadowBlur = 4; [30, 44, 58].forEach(x => c.fillRect(x, 16, 7, 64)); },
  sw: c => { c.strokeStyle = "#fff"; c.lineWidth = 7; c.shadowColor = "rgba(255,255,255,.9)"; c.shadowBlur = 10; c.beginPath(); c.arc(48, 49, 31, 0, 7); c.stroke(); },
  // rainbow candy: board special AND the rainbow booster icon
  rainbow: c => {
    shadow(c, 8, 4); c.fillStyle = "#2a0f55"; c.beginPath(); c.arc(48, 50, 38, 0, 7); c.fill(); noShadow(c);
    COLORS.forEach((col, i) => { c.fillStyle = mix(col, 0xffffff, .12); c.beginPath(); c.moveTo(48, 50); c.arc(48, 50, 34, i * Math.PI / 3 - .5, (i + 1) * Math.PI / 3 - .5); c.closePath(); c.fill(); });
    const r = c.createRadialGradient(36, 36, 2, 48, 50, 38); r.addColorStop(0, "rgba(255,255,255,.8)"); r.addColorStop(.5, "rgba(255,255,255,0)"); r.addColorStop(1, "rgba(0,0,0,.28)");
    c.fillStyle = r; c.beginPath(); c.arc(48, 50, 34, 0, 7); c.fill();
    c.fillStyle = "#fff"; c.beginPath(); c.arc(48, 50, 8, 0, 7); c.fill();
  }
};

// App icon / logo emblem (also used to export the Android launcher icons)
export function drawAppIcon(c, s, { bg = true, k = 1 } = {}) {
  c.save(); c.scale(s / 512, s / 512);
  if (bg) {
    const g = c.createLinearGradient(0, 0, 512, 512); g.addColorStop(0, "#9a55ff"); g.addColorStop(.55, "#5a28b0"); g.addColorStop(1, "#2a0f66");
    c.fillStyle = g; c.beginPath(); c.roundRect(0, 0, 512, 512, 118); c.fill();
    const h = c.createRadialGradient(256, 150, 10, 256, 256, 330); h.addColorStop(0, "rgba(255,255,255,.28)"); h.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = h; c.beginPath(); c.roundRect(0, 0, 512, 512, 118); c.fill();
  }
  c.translate(256, 262); c.scale(k, k); c.lineJoin = "round";
  c.shadowColor = "rgba(20,0,60,.45)"; c.shadowBlur = 22; c.shadowOffsetY = 12;
  // wrapper twists
  for (const d of [-1, 1]) {
    c.save(); c.scale(d, 1);
    c.fillStyle = "#ffd84a"; c.strokeStyle = "#c2640c"; c.lineWidth = 10;
    c.beginPath(); c.moveTo(96, -34); c.lineTo(214, -112); c.quadraticCurveTo(178, 0, 214, 112); c.lineTo(96, 34); c.closePath(); c.fill(); c.stroke();
    c.shadowColor = "transparent"; c.strokeStyle = "rgba(194,100,12,.55)"; c.lineWidth = 7;
    for (const y of [-52, 0, 52]) { c.beginPath(); c.moveTo(110, y * .35); c.lineTo(196, y); c.stroke(); }
    c.restore(); c.shadowColor = "rgba(20,0,60,.45)";
  }
  // candy body
  const b = c.createRadialGradient(-40, -52, 14, 0, 0, 150); b.addColorStop(0, "#ffc4e4"); b.addColorStop(.45, "#ff5fae"); b.addColorStop(1, "#c81e78");
  c.fillStyle = b; c.strokeStyle = "#8d0f55"; c.lineWidth = 12; c.beginPath(); c.arc(0, 0, 126, 0, 7); c.fill(); c.stroke();
  c.shadowColor = "transparent";
  c.save(); c.beginPath(); c.arc(0, 0, 120, 0, 7); c.clip(); c.strokeStyle = "rgba(255,255,255,.32)"; c.lineWidth = 26;
  for (const o of [-120, -30, 60]) { c.beginPath(); c.moveTo(o - 90, 130); c.lineTo(o + 90, -130); c.stroke(); } c.restore();
  c.fillStyle = "rgba(255,255,255,.85)"; c.beginPath(); c.ellipse(-52, -66, 38, 20, -.7, 0, 7); c.fill();
  c.restore();
  if (bg) { // sparkles
    c.save(); c.scale(s / 512, s / 512); c.fillStyle = "#fff6b0";
    for (const [x, y, r] of [[96, 100, 30], [430, 90, 24], [440, 420, 28], [76, 410, 20]]) { starPath(c, x, y, r, r * .28, 4); c.fill(); }
    c.restore();
  }
}

export function makeTextures(sc) {
  let t = sc.textures.createCanvas("bg", W, H), g = t.getContext(), gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, "#6a2fb0"); gr.addColorStop(.55, "#3a1a78"); gr.addColorStop(1, "#1e0b44"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(255,255,255,${.03 + Math.random() * .04})`; g.beginPath(); g.arc(Math.random() * W, Math.random() * H, 30 + Math.random() * 90, 0, 7); g.fill(); }
  t.refresh();
  COLORS.forEach((c, i) => candy(sc, "c" + i, c, SHAPES[i]));
  const mk = (k, fn, s = 96) => { const tx = sc.textures.createCanvas(k, s, s), c = tx.getContext(); fn(c); tx.refresh(); };
  Object.entries(ICONS).forEach(([k, fn]) => mk(k, fn));
  ["music", "sfx", "vib"].forEach(k => mk(k + "_off", c => { c.globalAlpha = .45; ICONS[k](c); c.globalAlpha = 1; slash(c); }));
  mk("appicon", c => drawAppIcon(c, 256), 256);
}

/* ---------- popup window ---------- */
// Returns {p, close, w, h}. p is a container centred on screen: add children with local coords (0,0 = centre).
export function popup(sc, w, h, title, { depth = 60, onClose = null, closable = true, border = 0xffd84a } = {}) {
  const ov = sc.add.rectangle(W / 2, H / 2, W, H, 0x12052b, .74).setDepth(depth).setInteractive().setAlpha(0);
  const p = sc.add.container(W / 2, H / 2).setDepth(depth + 1), g = sc.add.graphics();
  g.fillStyle(0x000000, .35).fillRoundedRect(-w / 2, -h / 2 + 8, w, h, 36); g.fillStyle(0x5b2f92).fillRoundedRect(-w / 2, -h / 2, w, h, 36);
  g.fillStyle(0xffffff, .08).fillRoundedRect(-w / 2 + 8, -h / 2 + 8, w - 16, 70, 30); g.lineStyle(4, border).strokeRoundedRect(-w / 2, -h / 2, w, h, 36);
  const tt = sc.add.text(0, -h / 2 + 52, title, T(38, "#ffe28a")).setOrigin(.5);
  p.add([g, tt]);
  const o = { p, ov, w, h, title: tt, closed: false };
  o.close = () => {
    if (o.closed) return; o.closed = true;
    sc.tweens.add({ targets: p, scale: .8, alpha: 0, duration: 140 }); sc.tweens.add({ targets: ov, alpha: 0, duration: 140, onComplete: () => { p.destroy(); ov.destroy(); onClose && onClose(); } });
  };
  if (closable) { const x = btn(sc, w / 2 - 30, -h / 2 + 30, 56, 56, "×", 0xe0405a, () => o.close(), 38); p.add(x); o.x = x; }
  p.setScale(.7).setAlpha(0);
  sc.tweens.add({ targets: p, scale: 1, alpha: 1, duration: 280, ease: "Back.easeOut" }); sc.tweens.add({ targets: ov, alpha: .74, duration: 200 });
  return o;
}

// Settings-style on/off row. get/set are plain functions.
export function toggleRow(sc, p, y, w, icon, label, get, set) {
  const c = sc.add.container(0, y), g = sc.add.graphics();
  g.fillStyle(0x000000, .22).fillRoundedRect(-w / 2, -33, w, 66, 20);
  const ic = sc.add.image(-w / 2 + 44, 0, icon + (get() ? "" : "_off")).setScale(.55), lab = sc.add.text(-w / 2 + 92, 0, label, T(24)).setOrigin(0, .5);
  const sw = sc.add.graphics(), knob = sc.add.circle(0, 0, 17, 0xffffff).setStrokeStyle(3, 0x2a0f55), sx = w / 2 - 66;
  knob.setPosition(sx, 0);
  const draw = (on, anim) => {
    sw.clear().fillStyle(0x000000, .3).fillRoundedRect(sx - 40, -20, 80, 44, 22).fillStyle(on ? 0x2fb457 : 0x6b5a8e).fillRoundedRect(sx - 40, -23, 80, 44, 22);
    const kx = sx + (on ? 20 : -20); anim ? sc.tweens.add({ targets: knob, x: kx, duration: 120 }) : knob.setX(kx);
    ic.setTexture(icon + (on ? "" : "_off"));
  };
  draw(get(), false);
  c.add([g, ic, lab, sw, knob]); c.setSize(w, 66).setInteractive({ useHandCursor: true });
  c.on("pointerdown", () => { set(!get()); draw(get(), true); sfx("click"); });
  p.add(c); return c;
}
