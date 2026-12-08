// Sweet Match 3 — the Game scene (board, boosters, win/lose, resume) — Developed by RAVI
import Phaser from "phaser";
import { N, K, inb, LEVELS, MAX_LEVEL, BOOSTERS, BOOSTER_KEYS, findMatches, expandCells, comboCells, hasMove, makeBoard, swapCells, isCombo, boosterCells, scoreFor, starsFor, starNeeds } from "./core.js";
import { S, save } from "./store.js";
import { sfx, vib } from "./audio.js";
import { W, H, BW, BX, BY, X, Y, CELL, COLORS, FONT, T, plain, tw, go, fmt, base, btn, starRow, credit, chip, popup } from "./ui.js";
import { openSettings, openShop } from "./popups.js";

const PRAISE = ["", "", "SWEET!", "TASTY!", "DELICIOUS!", "DIVINE!"];
const BCOL = { hammer: 0xff8a3d, bomb: 0x7b45c9, rainbow: 0xe0409a, shuffle: 0x2fb4e0 };
const HINT = { hammer: "TAP A CANDY TO SMASH IT", bomb: "TAP TO BLAST THE AREA", rainbow: "TAP A CANDY - CLEARS ALL OF ITS COLOUR" };

export class Game extends Phaser.Scene {
  constructor() { super("Game"); }
  init(d) { this.lv = Math.max(1, Math.min(MAX_LEVEL, d.level || 1)); this.L = LEVELS[this.lv - 1]; this.fresh = !!d.fresh; }
  tw(cfg) { return tw(this, cfg); }
  wait(ms) { return new Promise(r => this.time.delayedCall(ms, r)); }
  rnd() { return Phaser.Math.Between(0, this.L.colors - 1); }

  create() {
    const L = this.L;
    base(this);
    this.moves = L.moves; this.score = 0; this.got = 0; this.extra = 0;
    this.busy = true; this.over = false; this.modal = false; this.sel = null; this.down = null; this.mode = null;
    const run = !this.fresh && this.validRun(S.run) ? S.run : null;
    if (!run) { S.run = null; save(); }

    /* top bar */
    btn(this, 48, 52, 64, 64, "II", 0x7b45c9, () => this.pause(), 24);
    this.add.text(W / 2, 52, "LEVEL " + this.lv, T(34)).setOrigin(.5);
    this.coinChip = chip(this, W - 68, 52, 124, "coin", S.coins, "#ffe28a", 20).setSize(124, 44).setInteractive({ useHandCursor: true });
    this.coinChip.on("pointerdown", () => { if (!this.busy && !this.modal && !this.over) this.openShopWin(); });

    /* HUD */
    const pg = this.add.graphics(); pg.fillStyle(0x000000, .3).fillRoundedRect(30, 88, 480, 104, 26); pg.fillStyle(0x5b2f92, .95).fillRoundedRect(30, 82, 480, 104, 26); pg.lineStyle(3, 0xa876e0).strokeRoundedRect(30, 82, 480, 104, 26);
    const lab = (x, s) => this.add.text(x, 104, s, { fontFamily: FONT, fontSize: "14px", fontStyle: "bold", color: "#e9caff" }).setOrigin(.5);
    lab(105, "MOVES"); lab(270, "GOAL"); lab(435, "SCORE");
    this.mv = this.add.text(105, 136, "", T(36)).setOrigin(.5);
    this.gl = this.add.text(285, 136, "", T(30, "#ffe28a")).setOrigin(.5);
    this.gi = this.add.image(190, 134, "c" + L.color).setScale(.42).setVisible(L.kind === "collect");
    this.sc = this.add.text(435, 136, "", T(30)).setOrigin(.5);
    this.bar = this.add.graphics();
    this.hs = starRow(this, 92, 172, 3, 19);   // live star preview (what you would earn if you finished now)

    /* board */
    const bg = this.add.graphics(); bg.fillStyle(0x000000, .3).fillRoundedRect(BX - 10, BY - 4, BW + 20, BW + 20, 24); bg.fillStyle(0x3a1a6b, .95).fillRoundedRect(BX - 10, BY - 10, BW + 20, BW + 20, 24); bg.lineStyle(3, 0xa876e0).strokeRoundedRect(BX - 10, BY - 10, BW + 20, BW + 20, 24);
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) bg.fillStyle(0xffffff, (r + c) % 2 ? .06 : .12).fillRoundedRect(BX + c * CELL + 2, BY + r * CELL + 2, CELL - 4, CELL - 4, 10);

    this.jl = []; this.jLeft = 0; this.hitsLeft = 0; this.hitsTotal = 0;
    for (let r = 0; r < N; r++) {
      this.jl[r] = [];
      for (let c = 0; c < N; c++) {
        const full = L.jelly(r, c), lv = run ? run.jl[r][c] : full; this.hitsTotal += full;
        if (lv) { this.jLeft++; this.hitsLeft += lv; this.jl[r][c] = { lv, spr: this.add.rectangle(X(c), Y(r), CELL - 4, CELL - 4, 0x39d0ff, lv > 1 ? .8 : .45).setStrokeStyle(2, 0xffffff, .8) }; }
      }
    }

    this.armHint = this.add.text(W / 2, BY + BW + 12, "", plain(15, "#ffe28a")).setOrigin(.5).setDepth(5);
    this.makeBoosters();
    credit(this);

    if (run) { this.moves = run.moves; this.score = run.score; this.got = run.got; this.extra = run.extra || 0; this.g = run.g.map(row => row.map(([t, s]) => ({ t, s }))); }
    else this.fill();
    this.setupInput(); this.hud();
    this.rebuild().then(() => {
      if (run) { this.toast("WELCOME BACK!", 36); this.begin(); }
      else this.intro();
    });
  }

  validRun(r) {
    try {
      return r && r.lv === this.lv && r.moves > 0 && r.g.length === N && r.g.every(row => row.length === N && row.every(c => Array.isArray(c) && c[0] >= -2 && c[0] < this.L.colors)) && r.jl.length === N;
    } catch (e) { return false; }
  }
  begin() { this.modal = false; this.busy = false; this.hintTimer(this.lv === 1 && !S.seen.tip1 ? 1500 : 6000); }

  /* ---- data ---- */
  fill() { this.g = makeBoard(this.L.colors, n => Phaser.Math.Between(0, n - 1)); }
  mk(cell, x, y) {
    const n = this.add.container(x, y).setDepth(2);
    n.add(this.add.image(0, 0, cell.s === "b" ? "rainbow" : "c" + cell.t).setScale(.66));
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
  sw(a, b) { swapCells(this.g, a, b); }
  inb(p) { return inb(p.r, p.c); }

  /* ---- input: swipe + tap ---- */
  cellAt(p) { const c = Math.floor((p.x - BX) / CELL), r = Math.floor((p.y - BY) / CELL); return this.inb({ r, c }) ? { r, c } : null; }
  setupInput() {
    this.input.on("pointerdown", p => {
      if (this.busy || this.over || this.modal) return;
      const c = this.cellAt(p); if (!c) return; this.stopHint();
      if (this.mode) { this.useBooster(this.mode, c); return; }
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
    if (isCombo(A, B)) cs = comboCells(this.g, A, B, a, b);
    else { const m = findMatches(this.g, [a, b]); cs = m.cells; sp = m.spawn; }
    if (!cs.size) { sfx("bad"); vib(20); this.sw(a, b); await Promise.all([this.pl(a.r, a.c), this.pl(b.r, b.c)]); this.busy = false; this.hintTimer(); return; }
    S.seen.tip1 = 1; this.moves--; this.hud(); await this.cascade(cs, sp); await this.after();
  }
  async after() {
    if (this.goalDone()) return this.win();
    if (this.moves <= 0) return this.lose();
    if (!hasMove(this.g)) { this.toast("NO MOVES - SHUFFLING"); await this.shuffle(); }
    this.saveRun(); this.busy = false; this.hintTimer();
  }
  async cascade(cs, sp) {
    let chain = 0;
    while (cs && cs.size) { chain++; await this.clear(cs, sp, chain); await this.fall(); const m = findMatches(this.g); cs = m.cells; sp = m.spawn; }
  }
  async clear(cs, sp, chain) {
    expandCells(this.g, cs); sp.forEach(s => cs.delete(K(s.r, s.c)));
    const ps = []; let n = 0;
    for (const [r, c] of cs.values()) {
      const x = this.g[r][c]; if (!x) continue; n++;
      if (this.L.kind === "collect" && x.t === this.L.color) this.got++;
      this.jellyHit(r, c); ps.push(this.pop(x)); this.g[r][c] = null;
    }
    const gain = scoreFor(n, chain); this.score += gain; sfx("pop", chain); vib(12);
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
  async shuffle() {
    const list = this.g.flat().map(x => ({ t: x.t, s: x.s })); let tries = 0;
    do { Phaser.Utils.Array.Shuffle(list); let i = 0; this.g.forEach(row => row.forEach((x, c) => { row[c] = { ...list[i++] }; })); } while ((findMatches(this.g).cells.size || !hasMove(this.g)) && ++tries < 60);
    await this.rebuild();
  }

  /* ---- goals / jelly / HUD ---- */
  jellyHit(r, c) {
    const j = this.jl[r][c]; if (!j || j.lv <= 0) return;
    j.lv--; this.hitsLeft--;
    if (j.lv <= 0) { this.tweens.add({ targets: j.spr, alpha: 0, scale: 1.4, duration: 220, onComplete: () => j.spr.destroy() }); this.jLeft--; } else j.spr.setFillStyle(0x39d0ff, .45);
  }
  goalDone() { const L = this.L; return L.kind === "score" ? this.score >= L.target : L.kind === "collect" ? this.got >= L.count : this.jLeft <= 0; }
  progress() { const L = this.L; return Math.max(0, Math.min(1, L.kind === "score" ? this.score / L.target : L.kind === "collect" ? this.got / L.count : 1 - this.hitsLeft / Math.max(1, this.hitsTotal))); }
  hud() {
    const L = this.L, p = this.progress(), st = starsFor(this.moves, L.moves);
    this.mv.setText(this.moves).setColor(this.moves <= 5 ? "#ff8a8a" : "#ffffff"); this.sc.setText(fmt(this.score));
    const txt = L.kind === "score" ? fmt(L.target) : L.kind === "collect" ? Math.min(this.got, L.count) + "/" + L.count : "JELLY " + this.jLeft;
    this.gl.setText(txt).setFontSize(L.kind === "score" && txt.length > 5 ? 26 : 30);
    this.bar.clear().fillStyle(0x000000, .35).fillRoundedRect(150, 166, 330, 12, 6).fillStyle(0xffd84a).fillRoundedRect(150, 166, Math.max(10, 330 * p), 12, 6);
    this.hs.forEach((s, i) => s.setTexture(i < st ? "star" : "star_off"));
  }
  float(x, y, s) { const t = this.add.text(x, y, s, T(26, "#ffe28a")).setOrigin(.5).setDepth(20); this.tweens.add({ targets: t, y: y - 60, alpha: 0, duration: 800, onComplete: () => t.destroy() }); }
  toast(s, size = 44) { const t = this.add.text(W / 2, BY + BW / 2, s, { ...T(size, "#fff"), stroke: "#c2185b", strokeThickness: 8, align: "center", wordWrap: { width: BW } }).setOrigin(.5).setDepth(30).setScale(.3); this.tweens.add({ targets: t, scale: 1, duration: 260, ease: "Back.easeOut" }); this.tweens.add({ targets: t, alpha: 0, y: t.y - 40, delay: 750, duration: 400, onComplete: () => t.destroy() }); }

  /* ---- offline resume ---- */
  saveRun() {
    if (this.over) return;
    S.run = { lv: this.lv, moves: this.moves, score: this.score, got: this.got, extra: this.extra, g: this.g.map(r => r.map(x => [x.t, x.s])), jl: this.jl.map(r => r.map(j => j ? j.lv : 0)) };
    save();
  }

  /* ---- hints ---- */
  hintTimer(ms = 6000) { this.stopHint(); this.ht = this.time.delayedCall(ms, () => { const m = hasMove(this.g); if (!m || this.busy || this.over || this.modal) return; this.hintTw = m.map(p => this.tweens.add({ targets: this.g[p.r][p.c].n, scale: 1.2, duration: 350, yoyo: true, repeat: -1 })); this.hintCells = m; }); }
  stopHint() { this.ht && this.ht.remove(); (this.hintTw || []).forEach(t => t.stop()); this.hintTw = null; (this.hintCells || []).forEach(p => { const x = this.g[p.r][p.c]; x && x.n && x.n.setScale(1); }); this.hintCells = null; }

  /* ---- boosters ---- */
  makeBoosters() {
    const bw = 112, bh = 96, gap = 14, x0 = (W - (4 * bw + 3 * gap)) / 2 + bw / 2, y = BY + BW + 84;
    this.bb = {};
    BOOSTER_KEYS.forEach((k, i) => {
      const c = this.add.container(x0 + i * (bw + gap), y), g = this.add.graphics();
      g.fillStyle(0x000000, .28).fillRoundedRect(-bw / 2, -bh / 2 + 6, bw, bh, 22); g.fillStyle(BCOL[k]).fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 22); g.fillStyle(0xffffff, .25).fillRoundedRect(-bw / 2 + 8, -bh / 2 + 5, bw - 16, bh / 3, 14);
      const sel = this.add.graphics().lineStyle(5, 0xffffff).strokeRoundedRect(-bw / 2 - 3, -bh / 2 - 3, bw + 6, bh + 6, 24).setVisible(false);
      const ic = this.add.image(0, -13, k).setScale(.6), nm = this.add.text(0, 31, "", plain(14, "#fff")).setOrigin(.5), cn = this.add.image(-24, 31, "coin").setScale(.3);
      const bd = this.add.circle(bw / 2 - 10, -bh / 2 + 10, 16, 0xffffff).setStrokeStyle(3, 0x2a0f55), bt = this.add.text(bw / 2 - 10, -bh / 2 + 10, "", { fontFamily: FONT, fontSize: "18px", fontStyle: "bold", color: "#3a1768" }).setOrigin(.5);
      c.add([g, sel, ic, nm, cn, bd, bt]).setSize(bw, bh).setInteractive({ useHandCursor: true });
      c.on("pointerdown", () => { this.tweens.add({ targets: c, scale: .92, duration: 70, yoyo: true }); this.boosterTap(k); });
      this.bb[k] = { c, sel, nm, cn, bd, bt };
    });
    this.updBoosters();
  }
  updBoosters() {
    BOOSTER_KEYS.forEach(k => {
      const b = this.bb[k], n = S[k];
      b.bd.setVisible(n > 0); b.bt.setVisible(n > 0).setText(n);
      b.cn.setVisible(n <= 0); b.nm.setText(n > 0 ? BOOSTERS[k].name : String(BOOSTERS[k].price)).setX(n > 0 ? 0 : 8);
      b.sel.setVisible(this.mode === k);
    });
    this.coinChip && this.coinChip.set(S.coins);
  }
  setMode(k) {
    this.mode = k; this.stopHint(); this.updBoosters(); this.armHint.setText(k ? HINT[k] : "");
    BOOSTER_KEYS.forEach(x => { const b = this.bb[x]; this.tweens.killTweensOf(b.sel); b.sel.setAlpha(1); if (this.mode === x) this.tweens.add({ targets: b.sel, alpha: .35, duration: 350, yoyo: true, repeat: -1 }); });
    if (!k && !this.busy) this.hintTimer();
  }
  async boosterTap(k) {
    if (this.busy || this.over || this.modal) return;
    if (this.mode === k) { this.setMode(null); sfx("click"); return; }
    if (S[k] <= 0) {
      const price = BOOSTERS[k].price;
      if (S.coins < price) { sfx("bad"); vib(20); this.toast("NOT ENOUGH COINS", 34); this.tweens.add({ targets: this.coinChip, x: { from: this.coinChip.x - 6, to: this.coinChip.x + 6 }, duration: 50, yoyo: true, repeat: 3, onComplete: () => this.coinChip.setX(W - 68) }); return; }
      S.coins -= price; S[k]++; save(); sfx("coin"); this.updBoosters();
    }
    if (k === "shuffle") {
      S.shuffle--; save(); this.updBoosters(); this.busy = true; this.setMode(null); this.stopHint(); sfx("shuffle");
      await this.shuffle(); this.saveRun(); this.busy = false; this.hintTimer(); return;
    }
    this.setMode(k);
  }
  async useBooster(k, c) {
    const cs = boosterCells(this.g, k, c.r, c.c); if (!cs.size) return;
    this.busy = true; this.setMode(null); S[k]--; save(); this.updBoosters(); this.stopHint(); vib(30);
    const px = X(c.c), py = Y(c.r), cam = this.cameras.main;
    if (k === "hammer") {
      const h = this.add.image(px + 46, py - 70, "hammer").setScale(.95).setDepth(40).setAngle(-35);
      await this.tw({ targets: h, x: px + 10, y: py - 16, angle: 25, duration: 170, ease: "Quad.easeIn" });
      sfx("hammer"); cam.shake(120, .006); this.tweens.add({ targets: h, alpha: 0, y: h.y - 30, duration: 200, onComplete: () => h.destroy() });
    } else if (k === "bomb") {
      const b = this.add.image(px, py - 220, "bomb").setScale(.85).setDepth(40);
      await this.tw({ targets: b, y: py, duration: 260, ease: "Bounce.easeOut" });
      sfx("boom"); cam.shake(320, .012); b.destroy();
      const ring = this.add.image(px, py, "ring").setDepth(40).setScale(.3).setTint(0xffd84a); this.tweens.add({ targets: ring, scale: 4.2, alpha: 0, duration: 420, onComplete: () => ring.destroy() });
      const fl = this.add.image(px, py, "glow").setDepth(39).setScale(1.2); this.tweens.add({ targets: fl, scale: 5, alpha: 0, duration: 380, onComplete: () => fl.destroy() });
    } else {
      sfx("rainbow");
      const gfx = this.add.graphics().setDepth(40), t = this.g[c.r][c.c].t, col = COLORS[t] ?? 0xffffff;
      gfx.lineStyle(7, 0xffffff, .9);
      for (const [r2, c2] of cs.values()) { gfx.lineStyle(9, col, .85).lineBetween(px, py, X(c2), Y(r2)); gfx.lineStyle(3, 0xffffff, 1).lineBetween(px, py, X(c2), Y(r2)); }
      const src = this.g[c.r][c.c].n; src && this.tweens.add({ targets: src, scale: 1.5, duration: 200, yoyo: true });
      this.tweens.add({ targets: gfx, alpha: 0, duration: 420, delay: 120, onComplete: () => gfx.destroy() }); await this.wait(320);
    }
    await this.cascade(cs, []); await this.after();
  }

  /* ---- windows ---- */
  lock() { this.modal = true; this.stopHint(); }
  openShopWin() { this.lock(); openShop(this, { depth: 70, onChange: () => this.updBoosters(), onClose: () => { this.modal = false; this.updBoosters(); this.hintTimer(); } }); }

  intro() {
    const L = this.L, w = 440, h = 520, [n2, n3] = starNeeds(L.moves);
    this.modal = true;
    let started = false;
    const pu = popup(this, w, h, "LEVEL " + this.lv, { closable: true, onClose: () => { if (!started) go(this, "Levels"); } }), p = pu.p;
    let y = -h / 2 + 106;
    if (L.hard) { const t = this.add.text(0, y, "HARD LEVEL", { ...T(20, "#fff"), stroke: "#8a1030" }).setOrigin(.5); p.add(t); this.tweens.add({ targets: t, scale: 1.12, duration: 500, yoyo: true, repeat: -1 }); }
    y += 40;
    p.add(this.add.text(0, y, "GOAL", plain(15)).setOrigin(.5)); y += 38;
    if (L.kind === "score") p.add(this.add.text(0, y, "Score " + fmt(L.target), T(32, "#ffe28a")).setOrigin(.5));
    else if (L.kind === "collect") { p.add(this.add.image(-70, y, "c" + L.color).setScale(.5)); p.add(this.add.text(-30, y, "Collect " + L.count, T(32, "#ffe28a")).setOrigin(0, .5)); }
    else p.add(this.add.text(0, y, "Clear all jelly", T(32, "#ffe28a")).setOrigin(.5));
    y += 50; p.add(this.add.text(0, y, "MOVES  " + L.moves, T(26)).setOrigin(.5));
    y += 56;
    [["Reach the goal", 1], ["Finish with " + n2 + "+ moves left", 2], ["Finish with " + n3 + "+ moves left", 3]].forEach(([t, n], i) => {
      starRow(this, -122, y + i * 42, n, 20).forEach(s => { p.add(s); });
      p.add(this.add.text(-62, y + i * 42 + 1, t, plain(17, "#fff")).setOrigin(0, .5));
    });
    if (this.lv <= 2) p.add(this.add.text(0, h / 2 - 112, "Swap two neighbouring candies to match 3!", plain(14, "#ffd9f6")).setOrigin(.5));
    const st = btn(this, 0, h / 2 - 70, 300, 74, "START", 0x2fb457, () => { started = true; pu.close(); this.begin(); }, 32, { icon: "play" }); p.add(st);
    this.tweens.add({ targets: st, scale: 1.05, duration: 520, yoyo: true, repeat: -1 });
  }

  pause() {
    if (this.busy || this.modal || this.over) return;
    this.lock(); this.setMode(null);
    const w = 420, h = 540, pu = popup(this, w, h, "PAUSED", { closable: false, onClose: () => { this.modal = false; this.hintTimer(); } }), p = pu.p;
    p.add(this.add.text(0, -h / 2 + 96, "LEVEL " + this.lv, plain(18)).setOrigin(.5));
    const rows = [["RESUME", 0x2fb457, () => pu.close()], ["RESTART", 0xff8a3d, () => { pu.ov.destroy(); go(this, "Game", { level: this.lv, fresh: true }); }], ["SETTINGS", 0x7b45c9, () => openSettings(this, { depth: 90 })], ["LEVELS", 0xb03a8e, () => { pu.ov.destroy(); go(this, "Levels"); }]];
    rows.forEach((r, i) => p.add(btn(this, 0, -h / 2 + 160 + i * 86, 310, 66, r[0], r[1], r[2], 26)));
    p.add(this.add.text(0, h / 2 - 28, "Progress is saved automatically", plain(13, "#d9b8f5")).setOrigin(.5));
  }

  /* ---- win ---- */
  async win() {
    this.over = true; this.stopHint(); this.setMode(null); S.run = null;
    const L = this.L, left = this.moves, st = starsFor(left, L.moves);
    sfx("win"); vib(80);
    if (left > 0) await this.finale(left);
    const first = !S.stars[this.lv], newThree = st === 3 && (S.stars[this.lv] || 0) < 3;
    const coins = 40 + st * 20 + left * 3 + (first ? 60 : 0);
    const gift = first || newThree ? BOOSTER_KEYS[Phaser.Math.Between(0, 3)] : null;
    const prevBest = S.best[this.lv] || 0, newBest = this.score > prevBest;
    if (st > (S.stars[this.lv] || 0)) S.stars[this.lv] = st;
    if (newBest) S.best[this.lv] = this.score;
    S.unlocked = Math.max(S.unlocked, Math.min(MAX_LEVEL, this.lv + 1)); S.coins += coins; if (gift) S[gift]++; save();
    const e = this.add.particles(W / 2, -20, "spark", { x: { min: 0, max: W }, speedY: { min: 200, max: 420 }, lifespan: 2500, scale: { start: 1.2, end: .3 }, frequency: 25, tint: COLORS, quantity: 2 }).setDepth(55); this.time.delayedCall(2400, () => e.stop());
    await this.wait(450);
    this.winPanel(st, coins, gift, newBest && prevBest > 0);
  }
  async finale(left) {
    this.toast("BONUS MOVES!", 40); sfx("special");
    const free = []; for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (this.g[r][c] && !this.g[r][c].s) free.push([r, c]);
    Phaser.Utils.Array.Shuffle(free);
    const cells = new Map(), n = Math.min(left, 6);
    let k = 0;
    for (const [r, c] of free.slice(0, n)) {
      await this.wait(150);
      const cell = this.g[r][c]; cell.s = Math.random() < .5 ? "h" : "v"; cell.n && cell.n.destroy();
      const nd = this.mk(cell, X(c), Y(r)).setScale(0); this.tw({ targets: nd, scale: 1, duration: 220, ease: "Back.easeOut" });
      this.moves--; this.hud(); sfx("pop", k++); cells.set(K(r, c), [r, c]);
    }
    if (left > n) this.score += (left - n) * 150; this.moves = 0; this.hud();
    await this.wait(350); await this.cascade(cells, []);
  }
  winPanel(st, coins, gift, newBest) {
    const w = 440, h = 690, pu = popup(this, w, h, "LEVEL CLEAR!", { closable: false, border: 0xffd84a }), p = pu.p, top = -h / 2;
    pu.title.setScale(.4); this.tweens.add({ targets: pu.title, scale: 1, duration: 500, ease: "Back.easeOut", delay: 150 });
    const sy = top + 160, stars = [];
    for (let i = 0; i < 3; i++) { const s = this.add.image((i - 1) * 96, sy - (i === 1 ? 22 : 0), "star_off").setScale(.95); p.add(s); stars.push(s); }
    stars.forEach((s, i) => { if (i < st) this.time.delayedCall(450 + i * 380, () => {
      s.setTexture("star"); sfx("star", i); vib(25); this.tweens.add({ targets: s, scale: { from: 1.9, to: .95 }, angle: { from: -25, to: 0 }, duration: 380, ease: "Back.easeOut" });
      const e = this.add.particles(W / 2 + s.x, H / 2 + s.y, "spark", { speed: { min: 80, max: 260 }, lifespan: 600, scale: { start: 1, end: 0 }, tint: [0xffd84a, 0xffffff, 0xff8ad0], emitting: false }).setDepth(150); e.explode(16); this.time.delayedCall(800, () => e.destroy());
    }); });
    p.add(this.add.text(0, top + 262, "SCORE  " + fmt(this.score), T(30)).setOrigin(.5));
    if (newBest) { const nb = this.add.text(0, top + 296, "NEW BEST!", { ...T(18, "#fff"), stroke: "#c2185b" }).setOrigin(.5); p.add(nb); this.tweens.add({ targets: nb, scale: 1.2, duration: 400, yoyo: true, repeat: -1 }); }
    const cy = top + 345; p.add(this.add.image(-70, cy, "coin").setScale(.55));
    const ct = this.add.text(-38, cy, "+0", T(34, "#ffe28a")).setOrigin(0, .5); p.add(ct);
    const cnt = { v: 0 }; this.tweens.add({ targets: cnt, v: coins, duration: 1000, delay: 500, onUpdate: () => ct.setText("+" + Math.round(cnt.v)) });
    for (let i = 0; i < 6; i++) this.time.delayedCall(550 + i * 150, () => sfx("coin"));
    let by = top + 405;
    if (gift) { p.add(this.add.image(-100, by + 20, gift).setScale(.52)); const gt = this.add.text(-62, by + 20, "+1 " + BOOSTERS[gift].name, T(24, "#fff")).setOrigin(0, .5); p.add(gt); this.tweens.add({ targets: gt, scale: 1.08, duration: 450, yoyo: true, repeat: -1 }); }
    const bt = top + 530;
    const next = this.lv < MAX_LEVEL ? ["NEXT LEVEL", 0x2fb457, () => { pu.ov.destroy(); go(this, "Game", { level: this.lv + 1, fresh: true }); }] : ["ALL LEVELS", 0x2fb457, () => { pu.ov.destroy(); go(this, "Levels"); }];
    [next, ["REPLAY", 0xff8a3d, () => { pu.ov.destroy(); go(this, "Game", { level: this.lv, fresh: true }); }], ["LEVELS", 0x7b45c9, () => { pu.ov.destroy(); go(this, "Levels", { page: ((this.lv) / 20) | 0 }); }]]
      .forEach((b, i) => { const x = btn(this, i === 0 ? 0 : (i === 1 ? -108 : 108), bt + (i === 0 ? 0 : 82), i === 0 ? 330 : 204, i === 0 ? 70 : 60, b[0], b[1], b[2], i === 0 ? 28 : 22); x.setAlpha(0); p.add(x); this.tweens.add({ targets: x, alpha: 1, duration: 300, delay: 700 + i * 120 }); if (i === 0) this.tweens.add({ targets: x, scale: 1.05, duration: 520, yoyo: true, repeat: -1, delay: 1200 }); });
  }

  /* ---- lose ---- */
  lose() {
    this.over = true; this.stopHint(); this.setMode(null); S.run = null; save(); sfx("lose"); vib(120);
    this.cameras.main.shake(300, .01);
    this.g.flat().forEach(x => { if (x && x.n) { this.tweens.add({ targets: x.n, alpha: .5, angle: Phaser.Math.Between(-9, 9), duration: 400 + Math.random() * 300 }); } });
    this.time.delayedCall(800, () => this.losePanel());
  }
  losePanel() {
    const L = this.L, p0 = this.progress(), close = p0 >= .7, cost = 100 * (this.extra + 1), w = 440, h = 560;
    const pu = popup(this, w, h, close ? "SO CLOSE!" : "OUT OF MOVES", { closable: false, border: 0xff7a8a }), p = pu.p, top = -h / 2;
    const info = L.kind === "score" ? `Score ${fmt(this.score)} / ${fmt(L.target)}` : L.kind === "collect" ? `Collected ${Math.min(this.got, L.count)} / ${L.count}` : `Jelly left: ${this.jLeft}`;
    p.add(this.add.text(0, top + 118, info, T(24, "#ffe28a")).setOrigin(.5));
    const bg = this.add.graphics().fillStyle(0x000000, .35).fillRoundedRect(-170, top + 150, 340, 18, 9).fillStyle(0xffd84a).fillRoundedRect(-170, top + 150, Math.max(14, 340 * p0), 18, 9); p.add(bg);
    p.add(this.add.text(0, top + 196, close ? "Just a few more moves!" : "Don't give up, you can do it!", plain(16, "#fff")).setOrigin(.5));
    const ext = btn(this, 0, top + 280, 340, 84, "+5 MOVES", 0x2fb457, () => {
      if (S.coins < cost) { sfx("bad"); ext.subLabel.setText("NOT ENOUGH COINS").setColor("#ffb0bb"); return; }
      S.coins -= cost; this.extra++; this.moves += 5; save(); this.updBoosters(); sfx("claim"); vib(40); pu.close();
      this.g.flat().forEach(x => { if (x && x.n) { this.tweens.killTweensOf(x.n); x.n.setAlpha(1).setAngle(0); } });
      this.over = false; this.modal = false; this.hud(); this.toast("+5 MOVES!", 44); this.saveRun(); this.busy = false; this.hintTimer();
    }, 28, { icon: "coin", sub: cost + " coins" });
    p.add(ext); if (S.coins >= cost) this.tweens.add({ targets: ext, scale: 1.05, duration: 520, yoyo: true, repeat: -1 });
    p.add(btn(this, 0, top + 380, 300, 66, "TRY AGAIN", 0xff4fa3, () => { pu.ov.destroy(); go(this, "Game", { level: this.lv, fresh: true }); }, 26));
    p.add(btn(this, 0, top + 460, 300, 66, "LEVELS", 0x7b45c9, () => { pu.ov.destroy(); go(this, "Levels", { page: ((this.lv - 1) / 20) | 0 }); }, 26));
  }
}
