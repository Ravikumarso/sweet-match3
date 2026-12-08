// Sweet Match 3 v3 — Developed by RAVI
import Phaser from "phaser";
import "./style.css";
import { MAX_LEVEL, LEVELS } from "./core.js";
import { S, totalStars, dailyInfo } from "./store.js";
import { initAudio } from "./audio.js";
import { W, H, CREDIT, VERSION, T, plain, fmt, base, btn, chip, credit, go, makeTextures } from "./ui.js";
import { openSettings, openDaily, openShop } from "./popups.js";
import { Game } from "./game.js";

class Boot extends Phaser.Scene {
  constructor() { super("Boot"); }
  create() { makeTextures(this); this.scene.start("Menu"); }
}

let dailyShown = false;   // auto-open the daily reward once per app start

class Menu extends Phaser.Scene {
  constructor() { super("Menu"); }
  create() {
    base(this);
    const oy = Math.max(0, (H - 864) * .3);
    for (let i = 0; i < 12; i++) {
      const s = this.add.image(40 + Math.random() * (W - 80), 80 + Math.random() * (H - 160), "c" + (i % 6)).setScale(.5 + Math.random() * .4).setAlpha(.5).setAngle(Math.random() * 40 - 20);
      this.tweens.add({ targets: s, y: s.y + 26, angle: s.angle + 14, duration: 1800 + Math.random() * 1600, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    }
    this.coinChip = chip(this, 130, 46, 210, "coin", S.coins);
    this.starChip = chip(this, W - 110, 46, 170, "star", 0, "#fff"); this.starChip.text.setText(totalStars() + "/" + MAX_LEVEL * 3);

    // logo
    const glow = this.add.image(W / 2, 170 + oy, "glow").setScale(3.2).setAlpha(.7); this.tweens.add({ targets: glow, scale: 3.8, alpha: .4, duration: 1500, yoyo: true, repeat: -1 });
    const ic = this.add.image(W / 2, 170 + oy, "appicon").setScale(.62); this.tweens.add({ targets: ic, y: ic.y - 9, angle: 3, duration: 1700, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    const t1 = this.add.text(W / 2, 300 + oy, "SWEET", { ...T(84, "#fff"), strokeThickness: 14, stroke: "#b23bd6" }).setOrigin(.5);
    const t2 = this.add.text(W / 2, 372 + oy, "MATCH 3", { ...T(60, "#ffe28a"), strokeThickness: 12, stroke: "#c2410c" }).setOrigin(.5);
    [t1, t2].forEach((t, i) => this.tweens.add({ targets: t, scale: 1.05, duration: 1100, yoyo: true, repeat: -1, delay: i * 250, ease: "Sine.easeInOut" }));
    this.add.text(W / 2, 424 + oy, `PUZZLE ADVENTURE  ·  ${MAX_LEVEL} LEVELS`, plain(14, "#f5d8ff")).setOrigin(.5);

    // play
    const lv = S.run ? S.run.lv : Math.min(S.unlocked, MAX_LEVEL);
    const play = btn(this, W / 2, 506 + oy, 350, 96, S.run ? "CONTINUE" : "PLAY", 0xff4fa3, () => go(this, "Game", { level: lv }), 34, { icon: "play", sub: "LEVEL " + lv });
    this.tweens.add({ targets: play, scale: 1.04, duration: 700, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    btn(this, W / 2, 608 + oy, 350, 70, "LEVELS", 0x7b45c9, () => go(this, "Levels"), 28);

    // bottom row
    const by = H - 172, row = [["DAILY", "gift", 0xff4fa3, () => this.daily()], ["SHOP", "coin", 0xff8a3d, () => openShop(this, { onChange: () => this.refresh() })], ["SETTINGS", "gear", 0x7b45c9, () => openSettings(this, { onReset: () => go(this, "Menu") })]];
    row.forEach(([n, i, c, cb], k) => { const x = 100 + k * 170; btn(this, x, by, 140, 84, "", c, cb, 20, { icon: i }); this.add.text(x, by + 58, n, plain(14, "#fff")).setOrigin(.5); });
    this.badge = this.add.container(100 + 52, by - 36); this.badge.add([this.add.circle(0, 0, 14, 0xff3b4e).setStrokeStyle(3, 0xffffff), this.add.text(0, -1, "!", T(18)).setOrigin(.5)]);
    this.tweens.add({ targets: this.badge, scale: 1.25, duration: 500, yoyo: true, repeat: -1 });
    this.refresh();

    credit(this, H - 50, 20); this.add.text(W / 2, H - 26, VERSION, plain(12, "#c9a7e6")).setOrigin(.5);
    if (dailyInfo().can && !dailyShown) { dailyShown = true; this.time.delayedCall(700, () => this.daily()); }
  }
  daily() { openDaily(this, { flyTo: { x: 60, y: 46 }, onChange: () => this.refresh() }); }
  refresh() { this.coinChip.set(S.coins); this.badge.setVisible(dailyInfo().can); }
}

class Levels extends Phaser.Scene {
  constructor() { super("Levels"); }
  init(d) { this.page = d && d.page != null ? d.page : ((Math.min(S.unlocked, MAX_LEVEL) - 1) / 20) | 0; }
  create() {
    base(this);
    this.add.text(W / 2, 62, "SELECT LEVEL", T(40)).setOrigin(.5);
    btn(this, 56, 62, 76, 64, "‹", 0x7b45c9, () => go(this, "Menu"), 40);
    const sc = chip(this, W / 2, 122, 190, "star", 0, "#fff"); sc.text.setText(totalStars() + " / " + MAX_LEVEL * 3);
    this.oy = Math.max(0, (H - 864) * .25);
    this.grid = this.add.container(0, 0);
    this.pages = Math.ceil(MAX_LEVEL / 20);
    this.dots = [];
    for (let i = 0; i < this.pages; i++) this.dots.push(this.add.circle(W / 2 + (i - (this.pages - 1) / 2) * 30, 726 + this.oy, 8, 0xffffff));
    this.prev = btn(this, 130, 726 + this.oy, 90, 60, "‹", 0x7b45c9, () => this.turn(-1), 38);
    this.next = btn(this, W - 130, 726 + this.oy, 90, 60, "›", 0x7b45c9, () => this.turn(1), 38);
    this.build();
    credit(this);
  }
  turn(d) { const p = this.page + d; if (p < 0 || p >= this.pages) return; this.page = p; this.build(); }
  build() {
    this.grid.removeAll(true);
    this.dots.forEach((d, i) => d.setAlpha(i === this.page ? 1 : .3).setScale(i === this.page ? 1.2 : 1));
    this.prev.setEnabled(this.page > 0); this.next.setEnabled(this.page < this.pages - 1);
    for (let k = 0; k < 20; k++) {
      const i = this.page * 20 + k; if (i >= MAX_LEVEL) break;
      const L = LEVELS[i], n = i + 1, ok = n <= S.unlocked, cur = n === Math.min(S.unlocked, MAX_LEVEL), done = S.stars[n] > 0;
      const x = 70 + (k % 5) * 100, y = 212 + this.oy + (k / 5 | 0) * 128;
      const c = this.add.container(x, y), g = this.add.graphics();
      const col = !ok ? 0x4a3a66 : L.hard ? 0xe0455a : done ? 0xff4fa3 : 0x8a52e0;
      g.fillStyle(0x000000, .3).fillCircle(0, 5, 38); g.fillStyle(col).fillCircle(0, 0, 38); g.fillStyle(0xffffff, .25).fillEllipse(-6, -17, 44, 19);
      if (cur) g.lineStyle(5, 0xffd84a).strokeCircle(0, 0, 42);
      c.add(g);
      if (ok) c.add(this.add.text(0, -2, String(n), T(32)).setOrigin(.5)); else c.add(this.add.image(0, 0, "lock").setScale(.55));
      if (ok) { for (let s = 0; s < 3; s++) c.add(this.add.image((s - 1) * 24, 52 - (s === 1 ? 5 : 0), s < (S.stars[n] || 0) ? "star" : "star_off").setScale(.24)); }
      if (ok && L.hard) c.add(this.add.text(0, -46, "HARD", { ...T(12, "#fff"), stroke: "#8a1030" }).setOrigin(.5));
      if (ok) { c.setSize(80, 80).setInteractive({ useHandCursor: true }).on("pointerdown", () => { go(this, "Game", { level: n }); }); }
      if (cur) this.tweens.add({ targets: c, scale: 1.08, duration: 600, yoyo: true, repeat: -1 });
      c.setScale(0); this.tweens.add({ targets: c, scale: 1, duration: 280, delay: k * 18, ease: "Back.easeOut" });
      this.grid.add(c);
    }
  }
}

initAudio();
console.log("%c" + CREDIT + " — Sweet Match 3 " + VERSION, "color:#ff4fa3;font-size:14px;font-weight:bold");
const game = new Phaser.Game({
  type: Phaser.AUTO, parent: "game-root", width: W, height: H, backgroundColor: "#2a1060",
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  input: { activePointers: 1 }, render: { antialias: true, roundPixels: false }, audio: { noAudio: true },
  scene: [Boot, Menu, Levels, Game]
});
if (import.meta.env && import.meta.env.DEV) window.__game = game;
