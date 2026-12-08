// Sweet Match 3 — Settings, Daily reward and Shop windows (usable from any scene) — Developed by RAVI
import { DAILY, BOOSTERS, BOOSTER_KEYS } from "./core.js";
import { S, save, resetProgress, dailyInfo, claimDaily } from "./store.js";
import { sfx, vib, music } from "./audio.js";
import { W, H, T, plain, btn, chip, popup, toggleRow, CREDIT, VERSION } from "./ui.js";

/* ---------------- SETTINGS ---------------- */
export function openSettings(sc, o = {}) {
  const w = 440, h = 560, pu = popup(sc, w, h, "SETTINGS", { depth: o.depth || 80, onClose: o.onClose }), p = pu.p;
  toggleRow(sc, p, -h / 2 + 150, w - 50, "music", "MUSIC", () => S.music, v => { S.music = v; save(); music.sync(); });
  toggleRow(sc, p, -h / 2 + 230, w - 50, "sfx", "SOUND FX", () => S.sfx, v => { S.sfx = v; save(); });
  toggleRow(sc, p, -h / 2 + 310, w - 50, "vib", "VIBRATION", () => S.vib, v => { S.vib = v; save(); if (v) vib(40); });
  let armed = false;
  const rb = btn(sc, 0, h / 2 - 150, 300, 56, "RESET PROGRESS", 0xb03a4e, () => {
    if (!armed) { armed = true; rb.label.setText("TAP AGAIN TO CONFIRM"); sc.time.delayedCall(3000, () => { armed = false; rb.label.active && rb.label.setText("RESET PROGRESS"); }); return; }
    resetProgress(); sfx("bad"); pu.close(); o.onReset && o.onReset();
  }, 20);
  p.add([rb, btn(sc, 0, h / 2 - 76, 260, 64, "DONE", 0x2fb457, () => pu.close(), 26), sc.add.text(0, h / 2 - 24, `${CREDIT}  ·  ${VERSION}`, plain(13, "#d9b8f5")).setOrigin(.5)]);
  return pu;
}

/* ---------------- DAILY REWARD ---------------- */
export function openDaily(sc, o = {}) {
  const w = 470, h = 500, pu = popup(sc, w, h, "DAILY REWARD", { depth: o.depth || 80, onClose: o.onClose }), p = pu.p;
  p.add(sc.add.text(0, -h / 2 + 98, "Come back every day for bigger prizes!", plain(16)).setOrigin(.5));
  const info = dailyInfo(), lastIdx = ((S.daily.streak - 1) % DAILY.length + DAILY.length) % DAILY.length;
  const TW = 98, GAP = 10, x0 = -(4 * TW + 3 * GAP) / 2;
  const lay = i => i < 4 ? { x: x0 + i * (TW + GAP) + TW / 2, y: -84, w: TW } : i < 6 ? { x: x0 + (i - 4) * (TW + GAP) + TW / 2, y: 36, w: TW } : { x: x0 + 2 * (TW + GAP) + (2 * TW + GAP) / 2, y: 36, w: 2 * TW + GAP };
  let can = info.can; const tiles = [];

  const markDone = (i, anim) => {
    const t = tiles[i], L = lay(i);
    const dim = sc.add.graphics().fillStyle(0x1a0a3a, .62).fillRoundedRect(-L.w / 2, -54, L.w, 108, 18), ck = sc.add.image(0, 4, "check").setScale(anim ? 0 : .6);
    t.add([dim, ck]); if (anim) sc.tweens.add({ targets: ck, scale: .6, duration: 300, ease: "Back.easeOut" });
  };
  DAILY.forEach((r, i) => {
    const L = lay(i), cur = can && i === info.idx, c = sc.add.container(L.x, L.y), g = sc.add.graphics(); tiles[i] = c;
    g.fillStyle(0x000000, .25).fillRoundedRect(-L.w / 2, -50, L.w, 108, 18); g.fillStyle(cur ? 0x7b3fe0 : 0x43217a).fillRoundedRect(-L.w / 2, -54, L.w, 108, 18);
    g.lineStyle(cur ? 4 : 2, cur ? 0xffd84a : 0x8a5bd0).strokeRoundedRect(-L.w / 2, -54, L.w, 108, 18);
    c.add(g); c.add(sc.add.text(0, -39, "DAY " + (i + 1), plain(13, cur ? "#ffe28a" : "#d9b8f5")).setOrigin(.5));
    const items = BOOSTER_KEYS.filter(k => r[k]), cy = items.length ? -10 : 8;
    c.add(sc.add.image(-20, cy, "coin").setScale(.36)); c.add(sc.add.text(-2, cy, String(r.coins), T(19, "#ffe28a")).setOrigin(0, .5));
    items.forEach((k, j) => c.add(sc.add.image((j - (items.length - 1) / 2) * 31, 24, k).setScale(.3)));
    p.add(c);
    if (cur) sc.tweens.add({ targets: c, scale: 1.05, duration: 600, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    if (can ? i < info.idx : i <= lastIdx) markDone(i, false);
  });

  const by = h / 2 - 85; let action;
  const fly = (fromX, fromY) => {
    for (let i = 0; i < 12; i++) {
      const s = sc.add.image(fromX, fromY, "coin").setScale(.35).setDepth(300);
      sc.tweens.add({ targets: s, x: o.flyTo ? o.flyTo.x : 80, y: o.flyTo ? o.flyTo.y : 50, scale: .22, duration: 650 + Math.random() * 300, delay: i * 55, ease: "Cubic.easeIn", onComplete: () => { s.destroy(); sfx("coin"); } });
    }
  };
  if (can) {
    action = btn(sc, 0, by, 300, 74, "CLAIM", 0x2fb457, () => {
      const r = claimDaily(); if (!r) return;
      can = false; sfx("claim"); vib(40); markDone(r.idx, true);
      const L = lay(r.idx); fly(W / 2 + L.x, H / 2 + L.y);
      const parts = [`+${r.coins} coins`]; BOOSTER_KEYS.forEach(k => r[k] && parts.push(`+${r[k]} ${BOOSTERS[k].name.toLowerCase()}`));
      const t = sc.add.text(0, by - 66, parts.join("   "), T(20, "#ffe28a")).setOrigin(.5).setAlpha(0); p.add(t); sc.tweens.add({ targets: t, alpha: 1, y: by - 74, duration: 300 });
      action.destroy(); action = btn(sc, 0, by, 300, 74, "AWESOME!", 0xff4fa3, () => pu.close(), 28); p.add(action);
      o.onChange && o.onChange();
    }, 30, { icon: "gift" });
    sc.tweens.add({ targets: action, scale: 1.05, duration: 520, yoyo: true, repeat: -1 });
  } else {
    action = btn(sc, 0, by, 330, 64, "COME BACK TOMORROW", 0x6b5a8e, () => pu.close(), 20);
  }
  p.add(action);
  return pu;
}

/* ---------------- SHOP ---------------- */
export function openShop(sc, o = {}) {
  const w = 480, h = 650, pu = popup(sc, w, h, "SHOP", { depth: o.depth || 80, onClose: o.onClose }), p = pu.p;
  const cc = chip(sc, 0, -h / 2 + 104, 190, "coin", S.coins); p.add(cc);
  const msg = sc.add.text(0, h / 2 - 34, "Earn coins by clearing levels and daily rewards", plain(14)).setOrigin(.5); p.add(msg);
  BOOSTER_KEYS.forEach((k, i) => {
    const B = BOOSTERS[k], y = -h / 2 + 195 + i * 112, g = sc.add.graphics();
    g.fillStyle(0x000000, .22).fillRoundedRect(-w / 2 + 25, y - 48, w - 50, 100, 22); g.fillStyle(0x43217a, .9).fillRoundedRect(-w / 2 + 25, y - 50, w - 50, 100, 22);
    const ring = sc.add.circle(-w / 2 + 88, y, 36, 0x2c1160).setStrokeStyle(3, 0xa876e0), ic = sc.add.image(-w / 2 + 88, y, k).setScale(.62);
    const nm = sc.add.text(-w / 2 + 140, y - 28, B.name, T(22)).setOrigin(0, .5), ds = sc.add.text(-w / 2 + 140, y - 2, B.desc, plain(13)).setOrigin(0, .5);
    const own = sc.add.text(-w / 2 + 140, y + 24, "OWNED: " + S[k], plain(15, "#ffe28a")).setOrigin(0, .5);
    const buy = btn(sc, w / 2 - 96, y, 142, 58, String(B.price), 0xff8a3d, () => {
      if (S.coins < B.price) { sfx("bad"); vib(20); sc.tweens.add({ targets: cc, x: { from: -8, to: 8 }, duration: 50, yoyo: true, repeat: 3, onComplete: () => cc.setX(0) }); msg.setText("Not enough coins!").setColor("#ff9aa8"); sc.time.delayedCall(1400, () => msg.active && msg.setText("Earn coins by clearing levels and daily rewards").setColor("#e9caff")); return; }
      S.coins -= B.price; S[k]++; save(); sfx("coin"); cc.set(S.coins); own.setText("OWNED: " + S[k]);
      sc.tweens.add({ targets: ic, scale: { from: ic.scale * 1.3, to: ic.scale }, duration: 220 }); o.onChange && o.onChange();
    }, 24, { icon: "coin" });
    p.add([g, ring, ic, nm, ds, own, buy]);
  });
  return pu;
}
