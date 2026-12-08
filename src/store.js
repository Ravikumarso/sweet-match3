// Sweet Match 3 — save data, settings, daily rewards — Developed by RAVI
import { DAILY, MAX_LEVEL } from "./core.js";

const KEY = "sweet-match3-v3", OLD = "sweet-match3-v2";

const DEFAULTS = () => ({
  unlocked: 1,            // highest unlocked level
  stars: {},              // level -> best stars
  best: {},               // level -> best score
  coins: 100,
  hammer: 3, bomb: 1, rainbow: 1, shuffle: 3,
  music: true, sfx: true, vib: true,
  daily: { last: "", streak: 0 },
  run: null,              // snapshot of the level in progress (offline resume)
  seen: {}                // one-time tips
});

function load() {
  const S = DEFAULTS();
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) {}
  if (!raw) {                                   // migrate the v2 save so nobody loses progress
    try {
      const o = JSON.parse(localStorage.getItem(OLD) || "null");
      if (o) raw = { unlocked: o.unlocked, stars: o.stars, coins: o.coins, hammer: o.hammer, shuffle: o.shuffle, sfx: o.sound !== false, music: o.sound !== false };
    } catch (e) {}
  }
  if (raw && typeof raw === "object") {
    for (const k of Object.keys(S)) if (raw[k] !== undefined && typeof raw[k] === typeof S[k] && raw[k] !== null) S[k] = raw[k];
    if (raw.run && typeof raw.run === "object") S.run = raw.run;
    S.daily = { last: String(S.daily.last || ""), streak: +S.daily.streak || 0 };
  }
  S.unlocked = Math.max(1, Math.min(MAX_LEVEL, Math.floor(+S.unlocked) || 1));
  for (const k of ["coins", "hammer", "bomb", "rainbow", "shuffle"]) S[k] = Math.max(0, Math.floor(+S[k]) || 0);
  return S;
}

export const S = load();
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

export function resetProgress() {
  const keep = { music: S.music, sfx: S.sfx, vib: S.vib };
  for (const k of Object.keys(S)) delete S[k];
  Object.assign(S, DEFAULTS(), keep); save();
}

export const totalStars = () => Object.values(S.stars).reduce((a, b) => a + (+b || 0), 0);

/* ---------- daily reward ---------- */
const pad = n => String(n).padStart(2, "0");
const dstr = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export function dailyInfo() {
  const now = new Date(), today = dstr(now), y = new Date(now); y.setDate(y.getDate() - 1);
  const last = S.daily.last;
  if (!last) return { can: true, idx: 0, today };
  if (last >= today) return { can: false, idx: S.daily.streak % DAILY.length, today };          // already claimed (or clock moved back)
  if (last === dstr(y)) return { can: true, idx: S.daily.streak % DAILY.length, today };         // streak continues
  return { can: true, idx: 0, today };                                                            // missed a day → restart the week
}
export function claimDaily() {
  const d = dailyInfo(); if (!d.can) return null;
  const r = DAILY[d.idx];
  for (const k of Object.keys(r)) S[k] = (S[k] || 0) + r[k];
  S.daily = { last: d.today, streak: d.idx + 1 }; save();
  return { ...r, idx: d.idx };
}
