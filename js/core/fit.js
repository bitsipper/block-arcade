// Rules, dealer and level generator for the 8 by 8 block fitting game.
// A cell is 0 when empty, otherwise color (1-15) + gem * 16 (0-2) + stone * 64.
// Stone cells need two line clears: the first cracks the stone, the second removes the cell.
import { rng, tierOf } from './rng.js';

export const N = 8;
export const color = v => v & 15, gem = v => (v >> 4) & 3, stone = v => v >> 6;
const S = str => { const c = []; str.split('/').forEach((row, y) => [...row].forEach((ch, x) => ch === '#' && c.push([x, y]))); return c; };
export const PIECES = [
  ['#', 3], ['##', 5], ['#/#', 5], ['###', 6], ['#/#/#', 6], ['####', 5], ['#/#/#/#', 5], ['#####', 2], ['#/#/#/#/#', 2],
  ['##/##', 7], ['##/#.', 5], ['##/.#', 5], ['#./##', 5], ['.#/##', 5],
  ['###/#..', 3], ['###/..#', 3], ['#../###', 3], ['..#/###', 3], ['##/#./#.', 3], ['##/.#/.#', 3], ['#./#./##', 3], ['.#/.#/##', 3],
  ['###/.#.', 3], ['.#./###', 3], ['#./##/#.', 3], ['.#/##/.#', 3], ['##./.##', 2], ['.##/##.', 2], ['#./##/.#', 2], ['.#/##/#.', 2],
  ['###/###', 3], ['##/##/##', 3], ['###/###/###', 1], ['###/#../#..', 1], ['###/..#/..#', 1], ['#../#../###', 1], ['..#/..#/###', 1],
].map(([s, weight]) => { const cells = S(s); return { cells, w: Math.max(...cells.map(c => c[0])) + 1, h: Math.max(...cells.map(c => c[1])) + 1, weight }; });
const TOTAL = PIECES.reduce((a, p) => a + p.weight, 0);

export function canPlace(b, p, x, y) {
  if (x < 0 || y < 0 || x + p.w > N || y + p.h > N) return false;
  for (const [cx, cy] of p.cells) if (b[(y + cy) * N + x + cx]) return false;
  return true;
}
export function anySpot(b, p) {
  for (let y = 0; y <= N - p.h; y++) for (let x = 0; x <= N - p.w; x++) if (canPlace(b, p, x, y)) return [x, y];
  return null;
}
export function fullLines(b) {
  const rows = [], cols = [];
  for (let i = 0; i < N; i++) {
    let r = true, c = true;
    for (let j = 0; j < N; j++) { if (!b[i * N + j]) r = false; if (!b[j * N + i]) c = false; }
    if (r) rows.push(i); if (c) cols.push(i);
  }
  return { rows, cols };
}
// Place a piece and resolve clears. Returns the new board and what happened.
export function place(b, p, x, y) {
  const out = b.slice();
  p.cells.forEach(([cx, cy], i) => { out[(y + cy) * N + x + cx] = p.c + (p.gem && p.gemAt === i ? p.gem * 16 : 0); });
  const { rows, cols } = fullLines(out), hit = new Set();
  for (const r of rows) for (let j = 0; j < N; j++) hit.add(r * N + j);
  for (const c of cols) for (let j = 0; j < N; j++) hit.add(j * N + c);
  return { board: out, ...smash(out, hit), lines: rows.length + cols.length, rows, cols };
}
export function smash(board, hit, hard = false) {
  const after = board.slice(), gems = [0, 0, 0], cleared = []; let stones = 0;
  for (const i of hit) {
    const v = after[i]; if (!v) continue;
    if (stone(v)) { stones++; if (!hard) { after[i] = v & 63; cleared.push({ i, v, crack: true }); continue; } }
    if (gem(v)) gems[gem(v)]++;
    after[i] = 0; cleared.push({ i, v });
  }
  return { after, gems, stones, cleared };
}
// Can the whole tray be placed in some order? Bounded search.
function playable(b, tray, budget = { n: 400 }) {
  if (!tray.length) return true;
  for (let i = 0; i < tray.length; i++) {
    const p = tray[i], rest = tray.filter((_, j) => j !== i);
    for (let y = 0; y <= N - p.h; y++) for (let x = 0; x <= N - p.w; x++) {
      if (!canPlace(b, p, x, y)) continue;
      if (--budget.n < 0) return false;
      if (playable(place(b, p, x, y).after, rest, budget)) return true;
    }
  }
  return false;
}
// Deal three pieces that are guaranteed to fit in at least one order.
export function deal(L, S) {
  const r = rng(S.seed), boardGems = [0, 0, 0];
  for (const v of S.board) boardGems[gem(v)]++;
  let tray;
  for (let t = 0; ; t++) {
    tray = [0, 1, 2].map(() => {
      let k = r.int(TOTAL), i = 0;
      while ((k -= PIECES[i].weight) >= 0) i++;
      if (t > 25) i = r.int(5);
      const p = PIECES[i];
      return { cells: p.cells, w: p.w, h: p.h, c: 1 + r.int(8) };
    });
    if (t > 60) tray.forEach(p => Object.assign(p, { cells: PIECES[0].cells, w: 1, h: 1 }));
    if (t > 60 || playable(S.board, tray)) break;
  }
  for (const g of [1, 2]) {
    const want = (L.goal['g' + g] || 0) - S.got['g' + g] - boardGems[g];
    for (let i = 0; i < want && i < 2; i++) if (r() < 0.6) { const p = tray[r.int(3)]; if (!p.gem) { p.gem = g; p.gemAt = r.int(p.cells.length); } }
  }
  return { ...S, tray, seed: r.state() };
}
export const start = L => deal(L, { board: L.board.slice(), tray: [null, null, null], seed: L.seed, got: { lines: 0, g1: 0, g2: 0, stone: 0 }, placed: 0 });
export const goalsLeft = (L, S) => Object.keys(L.goal).map(k => [k, Math.max(0, L.goal[k] - S.got[k])]);
export const isWon = (L, S) => goalsLeft(L, S).every(g => !g[1]);
export const isStuck = S => S.tray.some(Boolean) && !S.tray.some(p => p && anySpot(S.board, p));

export function play(L, S, i, x, y) {
  const res = place(S.board, S.tray[i], x, y);
  const got = { lines: S.got.lines + res.lines, g1: S.got.g1 + res.gems[1], g2: S.got.g2 + res.gems[2], stone: S.got.stone + res.stones };
  let next = { ...S, board: res.after, tray: S.tray.map((p, j) => (j === i ? null : p)), got, placed: S.placed + 1 };
  if (!next.tray.some(Boolean) && !isWon(L, next)) next = deal(L, next);
  return { next, res };
}
// A decent player: used to prove a level can be finished, to set par, and to answer hints.
function rate(L, S, res, p) {
  const b = res.after; let edge = 0, holes = 0, left = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const f = b[y * N + x] ? 1 : 0; left += f;
    if (x + 1 < N && f !== (b[y * N + x + 1] ? 1 : 0)) edge++;
    if (y + 1 < N && f !== (b[(y + 1) * N + x] ? 1 : 0)) edge++;
    if (!f && (x === 0 || b[y * N + x - 1]) && (x === N - 1 || b[y * N + x + 1]) && (y === 0 || b[(y - 1) * N + x]) && (y === N - 1 || b[(y + 1) * N + x])) holes++;
  }
  // Prefer rows and columns with goals in them to be nearly full.
  let focus = 0;
  for (let i = 0; i < N; i++) for (const row of [1, 0]) {
    let f = 0, goal = 0;
    for (let j = 0; j < N; j++) { const v = b[row ? i * N + j : j * N + i]; if (v) f++; if (gem(v) || stone(v)) goal++; }
    focus += f * f * (0.05 + goal * 0.12);
  }
  return res.lines * 14 + (res.gems[1] + res.gems[2] + res.stones) * 12 - edge * 1.1 - holes * 7 - left * 0.35 + focus * 0.35;
}
export function best(L, S) {
  let top = null, sc = -1e9;
  S.tray.forEach((p, i) => {
    if (!p) return;
    for (let y = 0; y <= N - p.h; y++) for (let x = 0; x <= N - p.w; x++) {
      if (!canPlace(S.board, p, x, y)) continue;
      const res = place(S.board, p, x, y);
      let v = rate(L, S, res, p) + p.cells.length * 0.6;
      for (let j = 0; j < 3; j++) if (j !== i && S.tray[j] && !anySpot(res.after, S.tray[j])) v -= 60;
      if (v > sc) { sc = v; top = { i, x, y }; }
    }
  });
  return top;
}
export function bot(L, cap = 160) {
  let S = start(L);
  while (S.placed < cap) {
    const m = best(L, S); if (!m) return null;
    S = play(L, S, m.i, m.x, m.y).next;
    if (isWon(L, S)) return S.placed;
  }
  return null;
}

export function genFit(n, mix = '') {
  const tier = tierOf(n), more = [1, 1.2, 1.45][tier]; let top = null, found = 0;
  for (let salt = 0; salt < 200; salt++) {
    const r = rng(`fit/${mix}${n}/${salt}`), m = n + tier * Math.min(14, n);
    const goal = {}, board = new Array(64).fill(0);
    if (n < 4) goal.lines = [3, 5, 6][n - 1];
    else if (n % 4 === 0) goal.lines = Math.min(24, 6 + Math.floor(m / 5));
    else {
      goal.g1 = Math.min(18, 4 + Math.floor(m / 6));
      if (n >= 7 && n % 2) goal.g2 = Math.min(16, 3 + Math.floor(m / 8));
    }
    for (const k in goal) goal[k] = Math.round(goal[k] * more);
    const stones = n >= 10 && (n % 3 === 1 || tier) ? Math.min(14, 3 + Math.floor(m / 10)) : 0;
    if (stones) goal.stone = stones;
    // Starting pattern: mirrored, so boards look designed.
    const fill = n === 1 ? 0.3 : Math.min(0.46, 0.18 + m / 260), mirror = r.pick(['x', 'y', 'xy', 'rot']);
    const dens = Math.max(fill, (stones + Math.min(8, (goal.g1 || 0) + (goal.g2 || 0))) / 64 + 0.06);
    const c1 = 1 + r.int(8), c2 = 1 + r.int(8);
    const put = (x, y, v) => { board[y * N + x] = v; };
    let guard = 0;
    while (board.filter(Boolean).length < dens * 64 && guard++ < 200) {
      const x = r.int(8), y = r.int(8), v = r() < 0.6 ? c1 : c2;
      const pts = mirror === 'x' ? [[x, y], [7 - x, y]] : mirror === 'y' ? [[x, y], [x, 7 - y]] : mirror === 'xy' ? [[x, y], [7 - x, y], [x, 7 - y], [7 - x, 7 - y]] : [[x, y], [7 - y, x], [7 - x, 7 - y], [y, 7 - x]];
      for (const [a, b] of pts) put(a, b, v);
    }
    const f = fullLines(board);
    for (const i of f.rows) board[i * N + r.int(8)] = 0;
    for (const i of f.cols) board[r.int(8) * N + i] = 0;
    const filled = r.shuffle([...board.keys()].filter(i => board[i]));
    let q = 0;
    for (let i = 0; i < stones && q < filled.length; i++) board[filled[q++]] += 64;
    if (q < stones) continue;
    for (const g of [1, 2]) for (let i = 0; i < Math.min(5, goal['g' + g] || 0) && q < filled.length; i++) board[filled[q++]] += g * 16;
    const L = { mode: 'fit', n, tier, board, goal, seed: r.int(2 ** 31) };
    const par = bot(L);
    if (!par) continue;
    L.par = par; L.secs = Math.round(12 + par * 4);
    // Aim for a length: longer on hard levels, but never a slog.
    const want = Math.min([14, 24, 32][tier] + n * [0.25, 0.3, 0.35][tier], [40, 55, 65][tier]);
    if (!top || Math.abs(par - want) < Math.abs(top.par - want)) top = L;
    if (++found >= 6) return top;
  }
  if (top) return top;
  throw new Error('no fit level ' + n);
}
