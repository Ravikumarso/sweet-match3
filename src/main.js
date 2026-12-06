// Sweet Match 3 v2 — Developed by RAVI
import Phaser from "phaser";
import "./style.css";

const CREDIT = "Developed by RAVI";
const W = 540, N = 8, CELL = 60, BW = N * CELL, BX = (W - BW) / 2;
const H = Math.round(W * Math.min(2.2, Math.max(1.6, innerHeight / innerWidth)) / 2) * 2;
const BY = Math.max(210, Math.round((H - BW) / 2) - 30);
const X = c => BX + c * CELL + CELL / 2, Y = r => BY + r * CELL + CELL / 2;
const COLORS = [0xff6fb5, 0x4cc9f0, 0xffa63d, 0xa66cff, 0x6bdc5a, 0xf0383c];
const SHAPES = [0, 4, 6, 3, "r", 5];
const FONT = '"Trebuchet MS","Segoe UI","Arial Rounded MT Bold",Arial,sans-serif';
const PRAISE = ["", "", "SWEET!", "TASTY!", "DELICIOUS!", "DIVINE!"];

/* ---------- levels (30) ---------- */
const LEVELS = Array.from({ length: 30 }, (_, i) => {
  const kind = i < 3 ? "score" : ["score", "collect", "jelly"][i % 3];
  const colors = i < 4 ? 4 : i < 14 ? 5 : 6, rows = 2 + (i / 6 | 0);
  return {
    kind, colors, moves: Math.max(16, 30 - (i / 2 | 0)) + (kind === "jelly" ? 4 : 0),
    target: 1200 + i * 260, color: i % colors, count: Math.min(60, 14 + i * 2),
    jelly: (r, c) => kind !== "jelly" ? 0 : (r >= 2 && r < 2 + rows && c >= 1 && c < N - 1) ? (i > 15 && (r + c) % 2 === 0 ? 2 : 1) : 0
  };
});

/* ---------- save ---------- */
const KEY = "sweet-match3-v2";
let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) {}
const S = Object.assign({ unlocked: 1, stars: {}, coins: 0, hammer: 3, shuffle: 3, sound: true }, saved);
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
const vib = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };

/* ---------- synth sound (no assets) ---------- */
let AC;
function sfx(n, k = 0) {
  if (!S.sound) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === "suspended") AC.resume();
    const t = AC.currentTime;
    const tone = (f, d, ty = "sine", v = .15, at = 0, sl = 0) => {
      const o = AC.createOscillator(), g = AC.createGain();
      o.type = ty; o.frequency.setValueAtTime(f, t + at);
      if (sl) o.frequency.exponentialRampToValueAtTime(sl, t + at + d);
      g.gain.setValueAtTime(v, t + at); g.gain.exponentialRampToValueAtTime(.001, t + at + d);
      o.connect(g); g.connect(AC.destination); o.start(t + at); o.stop(t + at + d);
    };
    const p = 1.06 ** Math.min(k, 12);
    ({
      pop: () => tone(520 * p, .18, "triangle", .18, 0, 900 * p), swap: () => tone(300, .1, "sine", .1, 0, 450),
      bad: () => tone(180, .2, "square", .06, 0, 110), click: () => tone(660, .07, "triangle", .1),
      special: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, .2, "triangle", .14, i * .06)),
      win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, .3, "triangle", .16, i * .1)),
      lose: () => [392, 330, 262].forEach((f, i) => tone(f, .3, "sawtooth", .07, i * .14))
    })[n]?.();
  } catch (e) {}
}

/* ---------- ui helpers ---------- */
const T = (s, c = "#fff") => ({ fontFamily: FONT, fontSize: s + "px", fontStyle: "bold", color: c, stroke: "#3a1768", strokeThickness: Math.max(2, s / 8 | 0) });
const tw = (sc, cfg) => new Promise(r => sc.tweens.add({ ...cfg, onComplete: r }));
const go = (sc, key, data) => { sc.cameras.main.fadeOut(180, 30, 10, 70); sc.cameras.main.once("camerafadeoutcomplete", () => sc.scene.start(key, data)); };
function base(sc) {
  sc.cameras.main.fadeIn(250, 30, 10, 70);
  sc.add.image(W / 2, H / 2, "bg");
  for (let i = 0; i < 9; i++) {
    const b = sc.add.image(Math.random() * W, Math.random() * H, "spark").setAlpha(.12).setScale(.8 + Math.random() * 2);
    sc.tweens.add({ targets: b, y: b.y - 120 - Math.random() * 120, alpha: 0.04, duration: 4000 + Math.random() * 3000, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
  }
}
function btn(sc, x, y, w, h, label, col, cb, fs = 26) {
  const c = sc.add.container(x, y), g = sc.add.graphics();
  g.fillStyle(0x000000, .28).fillRoundedRect(-w / 2, -h / 2 + 6, w, h, h / 2);
  g.fillStyle(col).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
  g.fillStyle(0xffffff, .28).fillRoundedRect(-w / 2 + 10, -h / 2 + 5, w - 20, h / 3, h / 6);
  const t = sc.add.text(0, -2, label, T(fs)).setOrigin(.5);
  c.add([g, t]).setSize(w, h).setInteractive({ useHandCursor: true });
  c.on("pointerdown", () => { sfx("click"); sc.tweens.add({ targets: c, scale: .9, duration: 70, yoyo: true }); sc.time.delayedCall(120, cb); });
  c.label = t; return c;
}
const stars = (sc, x, y, n, size = 22) => { for (let i = 0; i < 3; i++) sc.add.text(x + (i - 1) * size * 1.1, y - (i === 1 ? 6 : 0), "★", { fontSize: size + "px", color: i < n ? "#ffd84a" : "#5b3d8f", stroke: "#2a0f55", strokeThickness: 3 }).setOrigin(.5); };
const credit = (sc, y = H - 26, s = 16) => sc.add.text(W / 2, y, CREDIT, { fontFamily: FONT, fontSize: s + "px", fontStyle: "bold", color: "#ffd9f6" }).setOrigin(.5).setAlpha(.9);
const soundBtn = (sc, x, y) => { const b = btn(sc, x, y, 64, 64, S.sound ? "🔊" : "🔇", 0x7b45c9, () => { S.sound = !S.sound; save(); b.label.setText(S.sound ? "🔊" : "🔇"); }, 28); return b; };

/* ---------- procedural art ---------- */
const mix = (c, t, a) => { const r = c >> 16 & 255, g = c >> 8 & 255, b = c & 255; return `rgb(${r + ((t >> 16 & 255) - r) * a | 0},${g + ((t >> 8 & 255) - g) * a | 0},${b + ((t & 255) - b) * a | 0})`; };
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
function makeTextures(sc) {
  let t = sc.textures.createCanvas("bg", W, H), g = t.getContext(), gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, "#6a2fb0"); gr.addColorStop(.55, "#3a1a78"); gr.addColorStop(1, "#1e0b44"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(255,255,255,${.03 + Math.random() * .04})`; g.beginPath(); g.arc(Math.random() * W, Math.random() * H, 30 + Math.random() * 90, 0, 7); g.fill(); }
  t.refresh();
  COLORS.forEach((c, i) => candy(sc, "c" + i, c, SHAPES[i]));
  const mk = (k, fn) => { const tx = sc.textures.createCanvas(k, 96, 96), c = tx.getContext(); fn(c); tx.refresh(); };
  mk("sh", c => { c.fillStyle = "rgba(255,255,255,.92)"; c.shadowColor = "rgba(0,0,0,.4)"; c.shadowBlur = 4; [30, 44, 58].forEach(y => c.fillRect(16, y, 64, 7)); });
  mk("sv", c => { c.fillStyle = "rgba(255,255,255,.92)"; c.shadowColor = "rgba(0,0,0,.4)"; c.shadowBlur = 4; [30, 44, 58].forEach(x => c.fillRect(x, 16, 7, 64)); });
  mk("sw", c => { c.strokeStyle = "#fff"; c.lineWidth = 7; c.shadowColor = "rgba(255,255,255,.9)"; c.shadowBlur = 10; c.beginPath(); c.arc(48, 49, 31, 0, 7); c.stroke(); });
  mk("bomb", c => {
    const r = c.createRadialGradient(38, 36, 4, 48, 48, 40); r.addColorStop(0, "#7a6aa8"); r.addColorStop(1, "#1d1033");
    c.shadowColor = "rgba(0,0,0,.4)"; c.shadowBlur = 8; c.fillStyle = r; c.beginPath(); c.arc(48, 50, 36, 0, 7); c.fill(); c.shadowColor = "transparent";
    COLORS.forEach((col, i) => { const a = i * 1.05; c.fillStyle = mix(col, 0xffffff, .2); c.beginPath(); c.arc(48 + Math.cos(a) * 22, 50 + Math.sin(a) * 22, 7, 0, 7); c.fill(); });
    c.fillStyle = "#fff"; c.beginPath(); c.arc(48, 50, 8, 0, 7); c.fill();
  });
  mk("spark", c => { const r = c.createRadialGradient(48, 48, 0, 48, 48, 22); r.addColorStop(0, "#fff"); r.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = r; c.fillRect(0, 0, 96, 96); });
}

/* ---------- scenes ---------- */
class Boot extends Phaser.Scene {
  constructor() { super("Boot"); }
  create() { makeTextures(this); this.scene.start("Menu"); }
}

class Menu extends Phaser.Scene {
  constructor() { super("Menu"); }
  create() {
    base(this);
    for (let i = 0; i < 12; i++) {
      const s = this.add.image(40 + Math.random() * (W - 80), 80 + Math.random() * (H - 160), "c" + (i % 6)).setScale(.5 + Math.random() * .4).setAlpha(.55).setAngle(Math.random() * 40 - 20);
      this.tweens.add({ targets: s, y: s.y + 26, angle: s.angle + 14, duration: 1800 + Math.random() * 1600, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    }
    const t1 = this.add.text(W / 2, 200, "SWEET", { ...T(96, "#fff"), strokeThickness: 14, stroke: "#b23bd6" }).setOrigin(.5);
    const t2 = this.add.text(W / 2, 290, "MATCH 3", { ...T(70, "#ffe28a"), strokeThickness: 12, stroke: "#c2410c" }).setOrigin(.5);
    [t1, t2].forEach((t, i) => this.tweens.add({ targets: t, scale: 1.06, duration: 1100, yoyo: true, repeat: -1, delay: i * 250, ease: "Sine.easeInOut" }));
    this.add.text(W / 2, 352, "PUZZLE ADVENTURE • 30 LEVELS", { fontFamily: FONT, fontSize: "15px", color: "#f5d8ff", fontStyle: "bold" }).setOrigin(.5);
    btn(this, W / 2, 500, 340, 90, `PLAY  ·  LEVEL ${Math.min(S.unlocked, 30)}`, 0xff4fa3, () => go(this, "Game", { level: Math.min(S.unlocked, 30) }), 28);
    btn(this, W / 2, 610, 340, 76, "LEVELS", 0x7b45c9, () => go(this, "Levels"), 26);
    soundBtn(this, W - 48, 50);
    this.add.text(48, 50, "🪙 " + S.coins, T(24, "#ffe28a")).setOrigin(0, .5);
    const c = credit(this, H - 70, 24); this.tweens.add({ targets: c, alpha: .55, duration: 1400, yoyo: true, repeat: -1 });
    this.add.text(W / 2, H - 38, "Swipe candies • Make specials • Clear 30 levels", { fontFamily: FONT, fontSize: "13px", color: "#c9a7e6" }).setOrigin(.5);
  }
}

class Levels extends Phaser.Scene {
  constructor() { super("Levels"); }
  create() {
    base(this);
    this.add.text(W / 2, 62, "SELECT LEVEL", T(44)).setOrigin(.5);
    btn(this, 60, 62, 80, 64, "‹", 0x7b45c9, () => go(this, "Menu"), 40);
    LEVELS.forEach((L, i) => {
      const n = i + 1, ok = n <= S.unlocked, x = 62 + (i % 5) * 104 + 20, y = 190 + (i / 5 | 0) * 118;
      const c = this.add.container(x, y), g = this.add.graphics();
      g.fillStyle(0x000000, .3).fillCircle(0, 5, 40); g.fillStyle(ok ? (S.stars[n] ? 0xff4fa3 : 0x8a52e0) : 0x4a3a66).fillCircle(0, 0, 40);
      g.fillStyle(0xffffff, .25).fillEllipse(-6, -18, 46, 20);
      c.add([g, this.add.text(0, -2, ok ? String(n) : "🔒", T(ok ? 34 : 28)).setOrigin(.5)]);
      if (ok) { stars(this, x, y + 50, S.stars[n] || 0, 18); c.setSize(80, 80).setInteractive({ useHandCursor: true }).on("pointerdown", () => { sfx("click"); go(this, "Game", { level: n }); }); }
      c.setScale(0); this.tweens.add({ targets: c, scale: 1, duration: 300, delay: i * 18, ease: "Back.easeOut" });
    });
    credit(this);
  }
}

class Game extends Phaser.Scene {
  constructor() { super("Game"); }
  init(d) { this.lv = d.level || 1; this.L = LEVELS[this.lv - 1]; }
  tw(cfg) { return tw(this, cfg); }
  rnd() { return Phaser.Math.Between(0, this.L.colors - 1); }

  create() {
    const L = this.L;
    base(this);
    this.moves = L.moves; this.score = 0; this.got = 0; this.busy = true; this.over = false; this.modal = false; this.sel = null; this.down = null; this.mode = null;
    btn(this, 48, 52, 64, 64, "II", 0x7b45c9, () => this.pause(), 24);
    this.add.text(W / 2, 52, "LEVEL " + this.lv, T(38)).setOrigin(.5);
    soundBtn(this, W - 48, 52);
    const pg = this.add.graphics(); pg.fillStyle(0x000000, .3).fillRoundedRect(30, 88, 480, 104, 26); pg.fillStyle(0x5b2f92, .95).fillRoundedRect(30, 82, 480, 104, 26); pg.lineStyle(3, 0xa876e0).strokeRoundedRect(30, 82, 480, 104, 26);
    const lab = (x, s) => this.add.text(x, 104, s, { fontFamily: FONT, fontSize: "14px", fontStyle: "bold", color: "#e9caff" }).setOrigin(.5);
    lab(105, "MOVES"); lab(270, "GOAL"); lab(435, "SCORE");
    this.mv = this.add.text(105, 136, "", T(36)).setOrigin(.5);
    this.gl = this.add.text(285, 136, "", T(30, "#ffe28a")).setOrigin(.5);
    this.gi = this.add.image(190, 134, "c" + L.color).setScale(.42).setVisible(L.kind === "collect");
    this.sc = this.add.text(435, 136, "", T(30)).setOrigin(.5);
    this.bar = this.add.graphics();

    const bg = this.add.graphics(); bg.fillStyle(0x000000, .3).fillRoundedRect(BX - 10, BY - 4, BW + 20, BW + 20, 24); bg.fillStyle(0x3a1a6b, .95).fillRoundedRect(BX - 10, BY - 10, BW + 20, BW + 20, 24); bg.lineStyle(3, 0xa876e0).strokeRoundedRect(BX - 10, BY - 10, BW + 20, BW + 20, 24);
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) bg.fillStyle(0xffffff, (r + c) % 2 ? .06 : .12).fillRoundedRect(BX + c * CELL + 2, BY + r * CELL + 2, CELL - 4, CELL - 4, 10);

    this.jl = []; this.jLeft = 0;
    for (let r = 0; r < N; r++) { this.jl[r] = []; for (let c = 0; c < N; c++) { const lv = L.jelly(r, c); if (lv) { this.jLeft++; this.jl[r][c] = { lv, spr: this.add.rectangle(X(c), Y(r), CELL - 4, CELL - 4, 0x39d0ff, lv > 1 ? .8 : .45).setStrokeStyle(2, 0xffffff, .8) }; } } }

    const by = BY + BW + 78;
    this.hb = btn(this, 150, by, 190, 70, "🔨 " + S.hammer, 0xff8a3d, () => this.hammerBtn(), 28);
    this.sb = btn(this, 390, by, 190, 70, "🔀 " + S.shuffle, 0x2fb4e0, () => this.shuffleBtn(), 28);
    credit(this);

    this.fill(); this.setupInput(); this.hud();
    this.rebuild().then(() => { this.busy = false; this.hintTimer(); });
  }

  /* ---- data ---- */
  fill() {
    do {
      this.g = [];
      for (let r = 0; r < N; r++) { this.g[r] = []; for (let c = 0; c < N; c++) { let t; do { t = this.rnd(); } while ((c > 1 && this.g[r][c - 1].t === t && this.g[r][c - 2].t === t) || (r > 1 && this.g[r - 1][c].t === t && this.g[r - 2][c].t === t)); this.g[r][c] = { t, s: 0 }; } }
    } while (!this.hintMove());
  }
  mk(cell, x, y) {
    const n = this.add.container(x, y).setDepth(2);
    n.add(this.add.image(0, 0, cell.s === "b" ? "bomb" : "c" + cell.t).setScale(.66));
    if (cell.s && cell.s !== "b") { const o = this.add.image(0, 0, "s" + cell.s).setScale(.66); n.add(o); if (cell.s === "w") this.tweens.add({ targets: o, scale: .76, duration: 500, yoyo: true, repeat: -1 }); }
    cell.n = n; return n;
  }
  async rebuild() {
    const ps = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const cell = this.g[r][c]; cell.n && cell.n.destroy();
      const n = this.mk(cell, X(c), Y(r)).setScale(0); ps.push(this.tw({ targets: n, scale: 1, duration: 320, delay: (r + c) * 25, ease: "Back.easeOut" }));
    }
    await Promise.all(ps);
  }
  pl(r, c, dur = 170, ease = "Quad.easeInOut") { const n = this.g[r][c] && this.g[r][c].n; return n ? this.tw({ targets: n, x: X(c), y: Y(r), duration: dur, ease }) : Promise.resolve(); }
  sw(a, b) { const t = this.g[a.r][a.c]; this.g[a.r][a.c] = this.g[b.r][b.c]; this.g[b.r][b.c] = t; }
  inb(p) { return p.r >= 0 && p.c >= 0 && p.r < N && p.c < N; }

  /* ---- input: swipe + tap ---- */
  cellAt(p) { const c = Math.floor((p.x - BX) / CELL), r = Math.floor((p.y - BY) / CELL); return this.inb({ r, c }) ? { r, c } : null; }
  setupInput() {
    this.input.on("pointerdown", p => {
      if (this.busy || this.over || this.modal) return;
      const c = this.cellAt(p); if (!c) return; this.stopHint();
      if (this.mode === "hammer") { this.useHammer(c); return; }
      this.down = { ...c, x: p.x, y: p.y };
    });
    this.input.on("pointermove", p => {
      if (!this.down || !p.isDown) return;
      const a = this.down, dx = p.x - a.x, dy = p.y - a.y, n = this.g[a.r][a.c].n, h = Math.abs(dx) > Math.abs(dy);
      if (Math.hypot(dx, dy) < CELL * .4) { n.setPosition(X(a.c) + (h ? Phaser.Math.Clamp(dx, -18, 18) : 0), Y(a.r) + (h ? 0 : Phaser.Math.Clamp(dy, -18, 18))); return; }
      this.down = null; this.unsel();
      const b = h ? { r: a.r, c: a.c + Math.sign(dx) } : { r: a.r + Math.sign(dy), c: a.c };
      this.inb(b) ? this.swapTry(a, b) : this.pl(a.r, a.c, 120);
    });
    this.input.on("pointerup", () => {
      if (!this.down) return; const a = this.down; this.down = null; this.pl(a.r, a.c, 100);
      if (this.sel) { const s = this.sel; this.unsel(); if (Math.abs(s.r - a.r) + Math.abs(s.c - a.c) === 1) this.swapTry(s, a); else if (s.r !== a.r || s.c !== a.c) this.select(a); }
      else this.select(a);
    });
  }
  select(a) { this.sel = a; sfx("click"); this.selTw = this.tweens.add({ targets: this.g[a.r][a.c].n, scale: 1.18, duration: 220, yoyo: true, repeat: -1 }); }
  unsel() { if (!this.sel) return; this.selTw && this.selTw.stop(); const x = this.g[this.sel.r][this.sel.c]; x && x.n && x.n.setScale(1); this.sel = null; }

  /* ---- turn ---- */
  async swapTry(a, b) {
    if (this.busy || this.over) return; this.busy = true; sfx("swap");
    this.sw(a, b); await Promise.all([this.pl(a.r, a.c), this.pl(b.r, b.c)]);
    const A = this.g[b.r][b.c], B = this.g[a.r][a.c]; let cs = null, sp = [];
    if (A.s === "b" || B.s === "b" || (A.s && B.s)) cs = this.combo(A, B, a, b);
    else { const m = this.find([a, b]); cs = m.cells; sp = m.spawn; }
    if (!cs.size) { sfx("bad"); vib(20); this.sw(a, b); await Promise.all([this.pl(a.r, a.c), this.pl(b.r, b.c)]); this.busy = false; this.hintTimer(); return; }
    this.moves--; this.hud(); await this.cascade(cs, sp); await this.after();
  }
  async after() {
    if (this.goalDone()) return this.win();
    if (this.moves <= 0) return this.lose();
    if (!this.hintMove()) { this.toast("NO MOVES — SHUFFLING"); await this.shuffle(); }
    this.busy = false; this.hintTimer();
  }
  async cascade(cs, sp) {
    let chain = 0;
    while (cs && cs.size) { chain++; await this.clear(cs, sp, chain); await this.fall(); const m = this.find(); cs = m.cells; sp = m.spawn; }
  }
  expand(cs) {
    const q = [...cs.values()], add = (r, c) => { if (!this.inb({ r, c }) || cs.has(r * N + c)) return; cs.set(r * N + c, [r, c]); q.push([r, c]); };
    while (q.length) {
      const [r, c] = q.pop(), x = this.g[r][c]; if (!x || !x.s) continue;
      if (x.s === "h") for (let i = 0; i < N; i++) add(r, i);
      if (x.s === "v") for (let i = 0; i < N; i++) add(i, c);
      if (x.s === "w") for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (Math.abs(i) + Math.abs(j) <= 3) add(r + i, c + j);
      if (x.s === "b") { const cnt = {}; this.g.flat().forEach(y => y && y.t >= 0 && (cnt[y.t] = (cnt[y.t] || 0) + 1)); const top = +Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0]; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (this.g[i][j] && this.g[i][j].t === top) add(i, j); }
    }
  }
  async clear(cs, sp, chain) {
    this.expand(cs); sp.forEach(s => cs.delete(s.r * N + s.c));
    const ps = []; let n = 0;
    for (const [r, c] of cs.values()) {
      const x = this.g[r][c]; if (!x) continue; n++;
      if (this.L.kind === "collect" && x.t === this.L.color) this.got++;
      this.jellyHit(r, c); ps.push(this.pop(x)); this.g[r][c] = null;
    }
    const gain = n * (30 + 10 * chain); this.score += gain; sfx("pop", chain); vib(12);
    const mid = [...cs.values()][cs.size >> 1] || [3, 3]; this.float(X(mid[1]), Y(mid[0]), "+" + gain);
    if (chain > 1) this.toast(PRAISE[Math.min(chain, 5)] + (chain > 2 ? "  x" + chain : ""));
    sp.forEach(s => {
      const old = this.g[s.r][s.c]; old && old.n && old.n.destroy();
      const cell = { t: s.s === "b" ? -2 : s.t, s: s.s }; this.g[s.r][s.c] = cell;
      const nd = this.mk(cell, X(s.c), Y(s.r)).setScale(0); ps.push(this.tw({ targets: nd, scale: 1, duration: 380, delay: 120, ease: "Back.easeOut" }));
    });
    if (sp.length) sfx("special");
    this.hud(); await Promise.all(ps);
  }
  pop(x) {
    const n = x.n; if (!n) return Promise.resolve();
    const e = this.add.particles(n.x, n.y, "spark", { speed: { min: 70, max: 260 }, lifespan: 480, scale: { start: .8, end: 0 }, tint: COLORS[x.t] ?? 0xffffff, emitting: false }).setDepth(5);
    e.explode(x.s ? 14 : 7); this.time.delayedCall(700, () => e.destroy());
    return this.tw({ targets: n, scale: x.s ? 1.6 : 1.25, alpha: 0, duration: 220, ease: "Back.easeIn" }).then(() => n.destroy());
  }
  async fall() {
    const ps = [];
    for (let c = 0; c < N; c++) {
      let w = N - 1;
      for (let r = N - 1; r >= 0; r--) if (this.g[r][c]) { if (r !== w) { this.g[w][c] = this.g[r][c]; this.g[r][c] = null; ps.push(this.pl(w, c, 220 + (w - r) * 40, "Bounce.easeOut")); } w--; }
      for (let r = w, k = 1; r >= 0; r--, k++) { const cell = { t: this.rnd(), s: 0 }; this.g[r][c] = cell; this.mk(cell, X(c), Y(0) - k * CELL - 20); ps.push(this.pl(r, c, 260 + r * 40, "Bounce.easeOut")); }
    }
    await Promise.all(ps);
  }

  /* ---- matching ---- */
  find(pref = []) {
    const g = this.g, cells = new Map(), spawn = [], Hr = [], Vr = [], eq = (a, b) => a && b && a.t >= 0 && a.t === b.t;
    for (let r = 0; r < N; r++) for (let s = 0, c = 1; c <= N; c++) { if (c < N && eq(g[r][c], g[r][s])) continue; if (c - s >= 3) Hr.push({ r, c0: s, len: c - s }); s = c; }
    for (let c = 0; c < N; c++) for (let s = 0, r = 1; r <= N; r++) { if (r < N && eq(g[r][c], g[s][c])) continue; if (r - s >= 3) Vr.push({ c, r0: s, len: r - s }); s = r; }
    Hr.forEach(h => { for (let i = 0; i < h.len; i++) cells.set(h.r * N + h.c0 + i, [h.r, h.c0 + i]); });
    Vr.forEach(v => { for (let i = 0; i < v.len; i++) cells.set((v.r0 + i) * N + v.c, [v.r0 + i, v.c]); });
    const used = new Set(), add = (r, c, s) => { const k = r * N + c; if (used.has(k)) return; used.add(k); spawn.push({ r, c, t: g[r][c].t, s }); };
    Hr.forEach(h => Vr.forEach(v => { if (v.c >= h.c0 && v.c < h.c0 + h.len && h.r >= v.r0 && h.r < v.r0 + v.len) add(h.r, v.c, "w"); }));
    const pick = a => a.find(([r, c]) => pref.some(p => p.r === r && p.c === c)) || a[a.length >> 1];
    Hr.forEach(h => { if (h.len >= 4) { const [r, c] = pick(Array.from({ length: h.len }, (_, i) => [h.r, h.c0 + i])); add(r, c, h.len >= 5 ? "b" : "v"); } });
    Vr.forEach(v => { if (v.len >= 4) { const [r, c] = pick(Array.from({ length: v.len }, (_, i) => [v.r0 + i, v.c])); add(r, c, v.len >= 5 ? "b" : "h"); } });
    return { cells, spawn };
  }
  combo(A, B, a, b) {
    const cs = new Map(), add = (r, c) => { if (this.inb({ r, c })) cs.set(r * N + c, [r, c]); };
    const all = f => { for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (this.g[r][c] && f(this.g[r][c])) add(r, c); };
    if (A.s === "b" && B.s === "b") all(() => true);
    else if (A.s === "b" || B.s === "b") {
      const bm = A.s === "b" ? A : B, o = bm === A ? B : A, bp = bm === A ? b : a; add(bp.r, bp.c);
      if (!o.s) all(x => x.t === o.t);
      else all(x => { if (x.t !== o.t) return false; if (!x.s) x.s = o.s === "w" ? "w" : (Math.random() < .5 ? "h" : "v"); return true; });
    } else {
      const sa = A.s, sb = B.s, p = b;
      if (sa === "w" && sb === "w") for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) add(p.r + i, p.c + j);
      else if (sa === "w" || sb === "w") { for (let i = -1; i <= 1; i++) for (let k = 0; k < N; k++) { add(p.r + i, k); add(k, p.c + i); } }
      else for (let k = 0; k < N; k++) { add(p.r, k); add(k, p.c); }
    }
    return cs;
  }
  hintMove() {
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) for (const [dr, dc] of [[0, 1], [1, 0]]) {
      const a = { r, c }, b = { r: r + dr, c: c + dc }; if (!this.inb(b)) continue;
      const A = this.g[r][c], B = this.g[b.r][b.c]; if (A.s === "b" || B.s === "b" || (A.s && B.s)) return [a, b];
      this.sw(a, b); const ok = this.find().cells.size > 0; this.sw(a, b); if (ok) return [a, b];
    }
    return null;
  }
  async shuffle() {
    const list = this.g.flat().map(x => ({ t: x.t, s: x.s })); let tries = 0;
    do { Phaser.Utils.Array.Shuffle(list); let i = 0; this.g.forEach(row => row.forEach((x, c) => { row[c] = { ...list[i++] }; })); } while ((this.find().cells.size || !this.hintMove()) && ++tries < 60);
    await this.rebuild();
  }

  /* ---- goals / jelly ---- */
  jellyHit(r, c) { const j = this.jl[r][c]; if (!j || j.lv <= 0) return; j.lv--; if (j.lv <= 0) { j.spr.destroy(); this.jLeft--; } else j.spr.setFillStyle(0x39d0ff, .45); }
  goalDone() { const L = this.L; return L.kind === "score" ? this.score >= L.target : L.kind === "collect" ? this.got >= L.count : this.jLeft <= 0; }
  hud() {
    const L = this.L; this.mv.setText(this.moves).setColor(this.moves <= 5 ? "#ff8a8a" : "#ffffff"); this.sc.setText(this.score);
    let p, txt; if (L.kind === "score") { p = this.score / L.target; txt = "" + L.target; } else if (L.kind === "collect") { p = this.got / L.count; txt = Math.min(this.got, L.count) + "/" + L.count; } else { const tot = this.jl.flat().filter(Boolean).length || 1; p = 1 - this.jLeft / Math.max(1, this.totalJ || (this.totalJ = this.jLeft)); txt = "JELLY " + this.jLeft; }
    this.gl.setText(txt); this.bar.clear().fillStyle(0x000000, .35).fillRoundedRect(60, 166, 420, 12, 6).fillStyle(0xffd84a).fillRoundedRect(60, 166, Math.max(10, 420 * Math.min(1, p)), 12, 6);
  }
  float(x, y, s) { const t = this.add.text(x, y, s, T(26, "#ffe28a")).setOrigin(.5).setDepth(20); this.tweens.add({ targets: t, y: y - 60, alpha: 0, duration: 800, onComplete: () => t.destroy() }); }
  toast(s) { const t = this.add.text(W / 2, BY + BW / 2, s, { ...T(44, "#fff"), stroke: "#c2185b", strokeThickness: 8 }).setOrigin(.5).setDepth(30).setScale(.3); this.tweens.add({ targets: t, scale: 1, duration: 260, ease: "Back.easeOut" }); this.tweens.add({ targets: t, alpha: 0, y: t.y - 40, delay: 750, duration: 400, onComplete: () => t.destroy() }); }

  /* ---- hints & boosters ---- */
  hintTimer() { this.stopHint(); this.ht = this.time.delayedCall(6000, () => { const m = this.hintMove(); if (!m || this.busy || this.over) return; this.hintTw = m.map(p => this.tweens.add({ targets: this.g[p.r][p.c].n, scale: 1.2, duration: 350, yoyo: true, repeat: -1 })); this.hintCells = m; }); }
  stopHint() { this.ht && this.ht.remove(); (this.hintTw || []).forEach(t => t.stop()); this.hintTw = null; (this.hintCells || []).forEach(p => { const x = this.g[p.r][p.c]; x && x.n && x.n.setScale(1); }); this.hintCells = null; }
  hammerBtn() { if (this.busy || this.over || this.modal) return; if (S.hammer <= 0) return this.toast("NO HAMMERS"); this.mode = this.mode ? null : "hammer"; this.hb.setAlpha(this.mode ? .6 : 1); if (this.mode) this.toast("TAP A CANDY"); }
  async useHammer(c) {
    this.mode = null; this.hb.setAlpha(1); S.hammer--; save(); this.hb.label.setText("🔨 " + S.hammer); this.busy = true;
    await this.cascade(new Map([[c.r * N + c.c, [c.r, c.c]]]), []); await this.after();
  }
  async shuffleBtn() { if (this.busy || this.over || this.modal) return; if (S.shuffle <= 0) return this.toast("NO SHUFFLES"); S.shuffle--; save(); this.sb.label.setText("🔀 " + S.shuffle); this.busy = true; this.stopHint(); sfx("special"); await this.shuffle(); this.busy = false; this.hintTimer(); }

  /* ---- panels ---- */
  panel(title, sub, st, buttons) {
    this.modal = true; this.stopHint();
    const c = this.add.container(0, 0).setDepth(60), sh = this.add.rectangle(W / 2, H / 2, W, H, 0x12052b, .7).setInteractive();
    const h = 330 + buttons.length * 84, g = this.add.graphics(); g.fillStyle(0x000000, .35).fillRoundedRect(W / 2 - 205, H / 2 - h / 2 + 8, 410, h, 36); g.fillStyle(0x5b2f92).fillRoundedRect(W / 2 - 205, H / 2 - h / 2, 410, h, 36); g.lineStyle(4, 0xffd84a).strokeRoundedRect(W / 2 - 205, H / 2 - h / 2, 410, h, 36);
    c.add([sh, g, this.add.text(W / 2, H / 2 - h / 2 + 60, title, T(40, "#ffe28a")).setOrigin(.5), this.add.text(W / 2, H / 2 - h / 2 + 195, sub, { fontFamily: FONT, fontSize: "20px", fontStyle: "bold", color: "#fff" }).setOrigin(.5)]);
    if (st != null) { stars(this, W / 2, H / 2 - h / 2 + 130, st, 54); this.children.list.slice(-3).forEach(x => c.add(x)); }
    buttons.forEach((b, i) => c.add(btn(this, W / 2, H / 2 - h / 2 + 270 + i * 84, 310, 66, b[0], b[1], b[2], 24)));
    this.panelC = c; c.setScale(.7).setAlpha(0); this.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 280, ease: "Back.easeOut" });
    c.setPosition(0, 0); c.x = (W / 2) * .3; c.y = (H / 2) * .3; this.tweens.add({ targets: c, x: 0, y: 0, duration: 280, ease: "Back.easeOut" });
  }
  pause() { if (this.busy || this.modal || this.over) return; this.panel("PAUSED", CREDIT, null, [["RESUME", 0x2fb457, () => { this.modal = false; this.panelC && this.panelC.destroy(); this.panelC = null; this.hintTimer(); }], ["RESTART", 0xff8a3d, () => go(this, "Game", { level: this.lv })], ["MENU", 0x7b45c9, () => go(this, "Levels")]]); }
  win() {
    this.over = true; sfx("win"); vib(80);
    const ratio = this.moves / this.L.moves, st = 1 + (ratio > .2) + (ratio > .4), coins = 50 + this.moves * 5;
    if (st > (S.stars[this.lv] || 0)) S.stars[this.lv] = st; S.unlocked = Math.max(S.unlocked, Math.min(30, this.lv + 1)); S.coins += coins; Math.random() < .5 ? S.hammer++ : S.shuffle++; save();
    const e = this.add.particles(W / 2, -20, "spark", { x: { min: 0, max: W }, speedY: { min: 200, max: 420 }, lifespan: 2500, scale: { start: 1.2, end: .3 }, frequency: 25, tint: COLORS, quantity: 2 }).setDepth(55); this.time.delayedCall(2200, () => e.stop());
    const next = this.lv < 30 ? ["NEXT LEVEL", 0x2fb457, () => go(this, "Game", { level: this.lv + 1 })] : ["ALL LEVELS", 0x2fb457, () => go(this, "Levels")];
    this.time.delayedCall(600, () => this.panel("LEVEL CLEAR!", `Score ${this.score}   🪙 +${coins}`, st, [next, ["REPLAY", 0xff8a3d, () => go(this, "Game", { level: this.lv })], ["LEVELS", 0x7b45c9, () => go(this, "Levels")]]));
  }
  lose() { this.over = true; sfx("lose"); this.time.delayedCall(500, () => this.panel("OUT OF MOVES", `Score ${this.score}`, 0, [["TRY AGAIN", 0xff4fa3, () => go(this, "Game", { level: this.lv })], ["LEVELS", 0x7b45c9, () => go(this, "Levels")]])); }
}

console.log("%c" + CREDIT + " — Sweet Match 3", "color:#ff4fa3;font-size:14px;font-weight:bold");
new Phaser.Game({
  type: Phaser.AUTO, parent: "game-root", width: W, height: H, backgroundColor: "#2a1060",
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  input: { activePointers: 1 }, render: { antialias: true, roundPixels: false },
  scene: [Boot, Menu, Levels, Game]
});
