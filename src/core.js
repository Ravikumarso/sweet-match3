// Sweet Match 3 — pure game logic (no Phaser, no DOM) — Developed by RAVI
// Everything here can run in Node, which is how the level balance is tested.

export const N = 8;
export const MAX_LEVEL = 60;
export const K = (r, c) => r * N + c;
export const inb = (r, c) => r >= 0 && c >= 0 && r < N && c < N;

/* ---------- levels ---------- */
// Jelly shapes, ordered small -> big so later jelly levels are harder
const PATS = [
  (r, c) => r >= 2 && r < 5 && c >= 1 && c < 7,                                            // band
  (r, c) => r >= 1 && r < 7 && c >= 1 && c < 7 && (r === 1 || r === 6 || c === 1 || c === 6), // frame
  (r, c) => c >= 1 && c < 7 && (r === 1 || r === 2 || r === 5 || r === 6),                 // two stripes
  (r, c) => Math.abs(r - 3.5) + Math.abs(c - 3.5) <= 3,                                    // diamond
  (r, c) => (r >= 3 && r < 5) || (c >= 3 && c < 5),                                         // cross
  (r, c) => r >= 1 && r < 7 && c >= 1 && c < 7                                              // block
];

// Level structure (kind / colours / jelly shape). Moves + goal numbers come from TABLE below,
// which was calibrated by running a greedy bot through every level (tools/calibrate.mjs).
export function baseLevel(i) {
  const n = i + 1;
  const kind = i < 2 ? "score" : ["score", "collect", "jelly"][i % 3];
  const colors = i < 30 ? 5 : 6;
  const jOrd = (i / 3) | 0;
  const pat = PATS[Math.min(PATS.length - 1, (jOrd / 3.5) | 0)];
  const dbl = i >= 29;
  return {
    n, kind, colors, hard: n % 10 === 0, color: i % colors,
    jelly: (r, c) => kind !== "jelly" || !pat(r, c) ? 0 : dbl && (r + c) % 2 === 0 ? 2 : 1
  };
}
// [moves, goal]  goal = score target (score levels) | candies to collect (collect levels) | unused (jelly)
const TABLE = [[30,2600],[30,3400],[40,0],[30,2500],[30,16],[40,0],[29,3550],[29,17],[37,0],[27,5550],[29,18],[33,0],[28,5300],[28,21],[35,0],[28,5150],[28,24],[36,0],[27,6350],[25,25],[33,0],[27,6350],[27,28],[30,0],[26,7000],[26,32],[28,0],[26,6350],[26,30],[34,0],[25,3700],[25,18],[40,0],[25,4300],[25,17],[40,0],[24,4050],[24,18],[37,0],[22,5000],[24,20],[35,0],[23,4400],[23,23],[40,0],[23,5000],[23,23],[40,0],[22,4750],[20,23],[40,0],[22,5350],[22,23],[40,0],[21,5250],[21,22],[39,0],[21,4550],[21,23],[35,0]];
export function makeLevel(i) {
  const L = baseLevel(i), [moves, goal] = TABLE[i] || [25, 3000];
  return { ...L, moves, target: L.kind === "score" ? goal : 0, count: L.kind === "collect" ? goal : 0 };
}
export const LEVELS = Array.from({ length: MAX_LEVEL }, (_, i) => makeLevel(i));

/* ---------- stars ---------- */
export const starNeeds = total => [Math.ceil(total * 0.2), Math.ceil(total * 0.4)]; // moves left for 2★ and 3★
export const starsFor = (left, total) => { const [a, b] = starNeeds(total); return left >= b ? 3 : left >= a ? 2 : 1; };
export const scoreFor = (n, chain) => n * (30 + 10 * chain);

/* ---------- board ---------- */
export function makeBoard(colors, rnd) {          // rnd(n) -> integer 0..n-1
  let g;
  do {
    g = [];
    for (let r = 0; r < N; r++) {
      g[r] = [];
      for (let c = 0; c < N; c++) {
        let t;
        do { t = rnd(colors); } while ((c > 1 && g[r][c - 1].t === t && g[r][c - 2].t === t) || (r > 1 && g[r - 1][c].t === t && g[r - 2][c].t === t));
        g[r][c] = { t, s: 0 };
      }
    }
  } while (!hasMove(g));
  return g;
}

export function swapCells(g, a, b) { const t = g[a.r][a.c]; g[a.r][a.c] = g[b.r][b.c]; g[b.r][b.c] = t; }
export const isCombo = (A, B) => A.s === "b" || B.s === "b" || (A.s && B.s);

// All 3+ runs. `pref` = the two swapped cells (special candy is created there).
export function findMatches(g, pref = []) {
  const cells = new Map(), spawn = [], Hr = [], Vr = [];
  const eq = (a, b) => a && b && a.t >= 0 && a.t === b.t;
  for (let r = 0; r < N; r++) for (let s = 0, c = 1; c <= N; c++) { if (c < N && eq(g[r][c], g[r][s])) continue; if (c - s >= 3) Hr.push({ r, c0: s, len: c - s }); s = c; }
  for (let c = 0; c < N; c++) for (let s = 0, r = 1; r <= N; r++) { if (r < N && eq(g[r][c], g[s][c])) continue; if (r - s >= 3) Vr.push({ c, r0: s, len: r - s }); s = r; }
  Hr.forEach(h => { for (let i = 0; i < h.len; i++) cells.set(K(h.r, h.c0 + i), [h.r, h.c0 + i]); });
  Vr.forEach(v => { for (let i = 0; i < v.len; i++) cells.set(K(v.r0 + i, v.c), [v.r0 + i, v.c]); });
  const used = new Set(), add = (r, c, s) => { const k = K(r, c); if (used.has(k) || g[r][c].s) return; used.add(k); spawn.push({ r, c, t: g[r][c].t, s }); }; // a candy that is already special just fires, it never re-spawns
  Hr.forEach(h => Vr.forEach(v => { if (v.c >= h.c0 && v.c < h.c0 + h.len && h.r >= v.r0 && h.r < v.r0 + v.len) add(h.r, v.c, "w"); }));
  const pick = a => a.find(([r, c]) => pref.some(p => p.r === r && p.c === c)) || a[a.length >> 1];
  Hr.forEach(h => { if (h.len >= 4) { const [r, c] = pick(Array.from({ length: h.len }, (_, i) => [h.r, h.c0 + i])); add(r, c, h.len >= 5 ? "b" : "v"); } });
  Vr.forEach(v => { if (v.len >= 4) { const [r, c] = pick(Array.from({ length: v.len }, (_, i) => [v.r0 + i, v.c])); add(r, c, v.len >= 5 ? "b" : "h"); } });
  return { cells, spawn };
}

// Chain-react special candies already inside `cs` (mutates cs)
export function expandCells(g, cs) {
  const q = [...cs.values()];
  const add = (r, c) => { if (!inb(r, c) || cs.has(K(r, c))) return; cs.set(K(r, c), [r, c]); q.push([r, c]); };
  while (q.length) {
    const [r, c] = q.pop(), x = g[r][c];
    if (!x || !x.s) continue;
    if (x.s === "h") for (let i = 0; i < N; i++) add(r, i);
    if (x.s === "v") for (let i = 0; i < N; i++) add(i, c);
    if (x.s === "w") for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (Math.abs(i) + Math.abs(j) <= 3) add(r + i, c + j);
    if (x.s === "b") {
      const cnt = {}; g.flat().forEach(y => y && y.t >= 0 && (cnt[y.t] = (cnt[y.t] || 0) + 1));
      const top = +Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0];
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (g[i][j] && g[i][j].t === top) add(i, j);
    }
  }
}

// Swapping two special candies (or a rainbow candy with anything)
export function comboCells(g, A, B, a, b, rnd = Math.random) {
  const cs = new Map(), add = (r, c) => { if (inb(r, c)) cs.set(K(r, c), [r, c]); };
  const all = f => { for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (g[r][c] && f(g[r][c])) add(r, c); };
  if (A.s === "b" && B.s === "b") all(() => true);
  else if (A.s === "b" || B.s === "b") {
    const bm = A.s === "b" ? A : B, o = bm === A ? B : A, bp = bm === A ? b : a; add(bp.r, bp.c);
    if (!o.s) all(x => x.t === o.t);
    else all(x => { if (x.t !== o.t) return false; if (!x.s) x.s = o.s === "w" ? "w" : (rnd() < 0.5 ? "h" : "v"); return true; });
  } else {
    const sa = A.s, sb = B.s, p = b;
    if (sa === "w" && sb === "w") for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) add(p.r + i, p.c + j);
    else if (sa === "w" || sb === "w") { for (let i = -1; i <= 1; i++) for (let k = 0; k < N; k++) { add(p.r + i, k); add(k, p.c + i); } }
    else for (let k = 0; k < N; k++) { add(p.r, k); add(k, p.c); }
  }
  return cs;
}

// First legal swap on the board, or null
export function hasMove(g) {
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) for (const [dr, dc] of [[0, 1], [1, 0]]) {
    const a = { r, c }, b = { r: r + dr, c: c + dc }; if (!inb(b.r, b.c)) continue;
    const A = g[r][c], B = g[b.r][b.c];
    if (isCombo(A, B)) return [a, b];
    swapCells(g, a, b); const ok = findMatches(g).cells.size > 0; swapCells(g, a, b);
    if (ok) return [a, b];
  }
  return null;
}

// Cells hit by booster items
export function boosterCells(g, kind, r, c) {
  const cs = new Map(), add = (rr, cc) => { if (inb(rr, cc) && g[rr][cc]) cs.set(K(rr, cc), [rr, cc]); };
  if (kind === "hammer") add(r, c);
  else if (kind === "bomb") { for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (Math.abs(i) + Math.abs(j) <= 2) add(r + i, c + j); }
  else if (kind === "rainbow") {
    const t = g[r][c] && g[r][c].t;
    if (t >= 0) { for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (g[i][j] && g[i][j].t === t) add(i, j); } else add(r, c);
  }
  return cs;
}

export const BOOSTERS = {
  hammer:  { name: "HAMMER",  price: 120, desc: "Smash any one candy" },
  bomb:    { name: "BOMB",    price: 160, desc: "Blast a diamond area" },
  rainbow: { name: "RAINBOW", price: 220, desc: "Clear one whole colour" },
  shuffle: { name: "SHUFFLE", price: 100, desc: "Mix up the whole board" }
};
export const BOOSTER_KEYS = ["hammer", "bomb", "rainbow", "shuffle"];

export const DAILY = [
  { coins: 50 }, { coins: 80, hammer: 1 }, { coins: 100, shuffle: 1 }, { coins: 120, bomb: 1 },
  { coins: 150, rainbow: 1 }, { coins: 200, hammer: 1, bomb: 1 }, { coins: 400, hammer: 1, bomb: 1, rainbow: 1, shuffle: 1 }
];

/* ---------- headless simulation (used by tools/sim, not by the game) ---------- */
export function simulate(L, rnd, opts = {}) {
  const R = n => Math.floor(rnd() * n);
  let g = makeBoard(L.colors, R), moves = L.moves, score = 0, got = 0;
  const jl = []; let jLeft = 0;
  for (let r = 0; r < N; r++) { jl[r] = []; for (let c = 0; c < N; c++) { jl[r][c] = L.jelly(r, c); if (jl[r][c]) jLeft++; } }
  const done = () => L.kind === "score" ? score >= L.target : L.kind === "collect" ? got >= L.count : jLeft <= 0;
  const fall = () => {
    for (let c = 0; c < N; c++) {
      let w = N - 1;
      for (let r = N - 1; r >= 0; r--) if (g[r][c]) { if (r !== w) { g[w][c] = g[r][c]; g[r][c] = null; } w--; }
      for (let r = w; r >= 0; r--) g[r][c] = { t: R(L.colors), s: 0 };
    }
  };
  const clear = (cs, sp, chain) => {
    expandCells(g, cs); sp.forEach(s => cs.delete(K(s.r, s.c))); let n = 0;
    for (const [r, c] of cs.values()) {
      const x = g[r][c]; if (!x) continue; n++;
      if (L.kind === "collect" && x.t === L.color) got++;
      if (jl[r][c] > 0 && --jl[r][c] === 0) jLeft--;
      g[r][c] = null;
    }
    score += scoreFor(n, chain);
    sp.forEach(s => { g[s.r][s.c] = { t: s.s === "b" ? -2 : s.t, s: s.s }; });
  };
  const cascade = (cs, sp) => { let chain = 0; while (cs && cs.size) { chain++; clear(cs, sp, chain); fall(); const m = findMatches(g); cs = m.cells; sp = m.spawn; } };
  const evalMove = (a, b) => {
    const gc = g.map(row => row.map(x => x && { ...x })); swapCells(gc, a, b);
    const A = gc[b.r][b.c], B = gc[a.r][a.c]; let cs, sp = [];
    if (isCombo(A, B)) cs = comboCells(gc, A, B, a, b, rnd); else { const m = findMatches(gc, [a, b]); cs = m.cells; sp = m.spawn; }
    let v = 0;
    if (cs.size) {
      const c2 = new Map(cs); expandCells(gc, c2); sp.forEach(s => c2.delete(K(s.r, s.c)));
      v = c2.size + sp.length * 3;
      for (const [r, c] of c2.values()) { const x = gc[r][c]; if (!x) continue; if (L.kind === "jelly" && jl[r][c] > 0) v += 2; if (L.kind === "collect" && x.t === L.color) v += 2; }
      if (isCombo(A, B)) v += 6;
    }
    return { v, cs: cs.size };
  };
  while (moves > 0 && !done()) {
    let best = null, bv = 0;
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) for (const [dr, dc] of [[0, 1], [1, 0]]) {
      const a = { r, c }, b = { r: r + dr, c: c + dc }; if (!inb(b.r, b.c)) continue;
      const e = evalMove(a, b); if (e.cs && e.v + rnd() * 0.5 > bv) { bv = e.v + rnd() * 0.5; best = [a, b]; }
    }
    if (!best) { g = makeBoard(L.colors, R); continue; }
    const [a, b] = best; swapCells(g, a, b);
    const A = g[b.r][b.c], B = g[a.r][a.c]; let cs, sp = [];
    if (isCombo(A, B)) cs = comboCells(g, A, B, a, b, rnd); else { const m = findMatches(g, [a, b]); cs = m.cells; sp = m.spawn; }
    moves--; cascade(cs, sp);
    if (!hasMove(g) && moves > 0 && !done()) g = makeBoard(L.colors, R);
  }
  const win = done();
  return { win, left: win ? moves : 0, stars: win ? starsFor(moves, L.moves) : 0, score };
}
