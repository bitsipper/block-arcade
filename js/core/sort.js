// Rules, solver and level generator for the two sorting games.
// mode 'pour': a jar is finished when it is full of one color.
// mode 'nut' : a bolt is finished when it holds every nut of one color.
//
// A level is { mode, V: [{cap, cover, paint, lock}], cells: [string], need: {a: 4, ...}, par }.
// Each string lists a vessel's contents from bottom to top. 'a'..'l' are colors.
// A capital letter is a color the player can't see yet.
import { rng, tierOf } from './rng.js';

const low = s => s.toLowerCase();
export const topRun = s => {
  if (!s) return 0;
  const c = s[s.length - 1];
  let n = 1;
  while (n < s.length && s[s.length - 1 - n] === c) n++;
  return n;
};
const oneColor = t => { for (let k = 1; k < t.length; k++) if (t[k] !== t[0]) return false; return true; };
const isFull = (L, s, i) => s.length === L.V[i].cap && oneColor(low(s));
// Finished means every layer or nut of that color is here. On tall jar levels one color has 8 layers,
// so a normal jar holding 4 of them is full but not finished, and has to stay open.
export function isDone(L, s, i) {
  if (!s) return false;
  const t = low(s), c = t[0];
  if (L.mode === 'nut') return t.length === L.need[c] && oneColor(t);
  // Levels saved before this rule may have a bag waiting on the 8 layer color. Those keep the old rule.
  return isFull(L, s, i) && (L.need[c] <= t.length || L.V.some(v => v.cover === c));
}
// A finished set can still change bolts, as a whole, if it is sitting on one that is taller than it needs.
export const canRehome = (L, s, i) => L.mode === 'nut' && isDone(L, s, i) && L.V[i].cap > s.length;
// Which vessels are finished, covered or locked right now.
export function status(L, cells) {
  let count = 0, colors = '';
  const done = cells.map((s, i) => {
    const d = isDone(L, s, i);
    if (d) { count++; colors += low(s[0]); }
    return d;
  });
  const covered = L.V.map(v => !!v.cover && !colors.includes(v.cover));
  const locked = L.V.map(v => (v.lock ? Math.max(0, v.lock - count) : 0));
  return { done, covered, locked, count, colors };
}
const shut = (st, i) => st.done[i] || st.covered[i] || st.locked[i] > 0;
export function canMove(L, cells, a, b, st = status(L, cells)) {
  const s = cells[a], t = cells[b], v = L.V[b];
  if (a === b || shut(st, b)) return 0;
  if (st.done[a] && canRehome(L, s, a) && !st.locked[a]) return !t && v.cap >= s.length && (!v.paint || v.paint === low(s[0])) ? s.length : 0;
  if (shut(st, a)) return 0;
  if (!s || t.length >= v.cap) return 0;
  const c = s[s.length - 1];
  if (t && t[t.length - 1] !== c) return 0;
  if (v.paint && v.paint !== c) return 0;
  return Math.min(topRun(s), v.cap - t.length);
}
export function move(L, cells, a, b, n) {
  const out = cells.slice(), s = cells[a];
  const c = s[s.length - 1];
  let rest = s.slice(0, s.length - n);
  if (rest) rest = rest.slice(0, -1) + low(rest[rest.length - 1]);
  out[a] = rest;
  out[b] = cells[b] + c.repeat(n);
  if (isDone(L, out[b], b)) out[b] = low(out[b]);
  if (isDone(L, out[a], a)) out[a] = low(out[a]);
  return out;
}
export function isWon(L, cells) {
  if (L.mode === 'pour') return cells.every((s, i) => !s || isFull(L, s, i));
  const st = status(L, cells);
  return st.count === Object.keys(L.need).length;
}
export function moves(L, cells) {
  const st = status(L, cells), out = [];
  for (let a = 0; a < cells.length; a++) {
    const s = cells[a];
    if (!s || (shut(st, a) && !canRehome(L, s, a))) continue;
    const run = topRun(s), whole = run === s.length;
    const seen = new Set();
    for (let b = 0; b < cells.length; b++) {
      const n = canMove(L, cells, a, b, st);
      if (!n) continue;
      if (!cells[b]) {
        const v = L.V[b], w = L.V[a], kind = v.cap + '/' + (v.paint || '');
        // Moving a pure stack to an empty is only worth it if that frees a taller bolt, or reaches a taller jar.
        if (st.done[a] ? v.cap >= w.cap : whole && !v.paint && v.cap <= w.cap) continue;
        if (seen.has(kind)) continue;                            // identical empties are the same move
        seen.add(kind);
      }
      out.push([a, b, n]);
    }
  }
  return out;
}

class Heap {
  constructor() { this.a = []; }
  push(k, v) {
    const a = this.a; let i = a.length; a.push([k, v]);
    while (i) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; }
  }
  pop() {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) {
      a[0] = last; let i = 0;
      for (;;) {
        let l = 2 * i + 1; if (l >= a.length) break;
        if (l + 1 < a.length && a[l + 1][0] < a[l][0]) l++;
        if (a[i][0] <= a[l][0]) break;
        [a[i], a[l]] = [a[l], a[i]]; i = l;
      }
    }
    return top[1];
  }
}
// Weighted best-first search. Returns a list of [from, to, count] or null.
export function solve(L, start, limit = 6000) {
  const cls = L.V.map(v => [v.cap, v.cover || '', v.paint || '', v.lock || 0].join(''));
  const key = c => { const k = c.map((s, i) => cls[i] + ':' + s); k.sort(); return k.join('|'); };
  const score = c => {
    let h = 0;
    for (let i = 0; i < c.length; i++) {
      const s = c[i]; if (!s) continue;
      for (let k = 1; k < s.length; k++) if (s[k] !== s[k - 1]) h++;
      h++;
      if (isDone(L, s, i)) h -= 1.4;
    }
    return h;
  };
  const heap = new Heap(), seen = new Set([key(start)]);
  heap.push(score(start) * 1.7, { c: start, g: 0, from: null, m: null });
  let n = 0;
  while (heap.a.length && n++ < limit) {
    const node = heap.pop();
    if (isWon(L, node.c)) {
      const path = [];
      for (let p = node; p.m; p = p.from) path.push(p.m);
      return path.reverse();
    }
    for (const m of moves(L, node.c)) {
      const c = move(L, node.c, m[0], m[1], m[2]), k = key(c);
      if (seen.has(k)) continue;
      seen.add(k);
      heap.push(node.g + 1 + score(c) * 1.7, { c, g: node.g + 1, from: node, m });
    }
  }
  return null;
}

const LET = 'abcdefghijkl';
const ramp = (n, steps) => { let v = steps[0][1]; for (const [at, val] of steps) if (n >= at) v = val; return v; };
// Hard levels are picked, not just rolled: build a few that can be won and keep the longest one.
const POOL = [1, 4, 5];
const pure = s => s.length > 1 && topRun(low(s)) === s.length;

// mix is blank for the first try at a level. Restarts pass a fresh one to get a different layout.
export function genPour(n, mix = '') {
  const tier = tierOf(n); let top = null, found = 0;
  for (let salt = 0; salt < 400; salt++) {
    const r = rng(`pour/${mix}${n}/${salt}`);
    let k = ramp(n, [[1, 2], [2, 3], [4, 4], [7, 5], [11, 6], [17, 7], [26, 8], [40, 9], [60, 10]]);
    if (n >= 5) k = Math.min(12, k + tier + (tier || n < 7 ? 0 : n % 10 === 1 || n % 10 === 6 ? -1 : 0));
    if (salt > 200) k = Math.max(3, k - 1);
    const cols = r.shuffle([...LET]).slice(0, k);
    const jug = n >= 20 && (n % 5 === 3 || tier === 2) ? cols[0] : null;
    const need = {}; const bag = [];
    for (const c of cols) { need[c] = c === jug ? 8 : 4; for (let i = 0; i < need[c]; i++) bag.push(c); }
    const caps = cols.map(c => (c === jug ? 8 : 4));
    r.shuffle(bag);
    const V = caps.map(cap => ({ cap }));
    let cells = caps.map(cap => bag.splice(0, cap).join(''));
    const spare = n === 1 ? 1 : 2;
    for (let i = 0; i < spare; i++) { V.push({ cap: 4 }); cells.push(''); }
    // From level 30 some levels swap one whole empty jar for part-filled ones.
    if (n >= 30 && n % 3 === 0 && spare === 2) {
      const e = cells.length - 1;
      const take = r.shuffle([...caps.keys()]).slice(0, 2);
      for (const i of take) { cells[e] += cells[i].slice(-1); cells[i] = cells[i].slice(0, -1); }
    }
    if (cells.some(pure)) continue;
    // Clouded layers: only the top one shows.
    if (n >= 8 && (n % 3 === 2 || tier === 2)) {
      const share = Math.min(0.75, 0.3 + n / 200);
      cells = cells.map(s => (s && r() < share + 0.15 ? s.slice(0, -1).toUpperCase() + s.slice(-1) : s));
    }
    // Cloth covers: lift when the shown color is finished.
    if (n >= 12 && (n % 4 === 0 || tier)) {
      const max = Math.min(Math.floor(k / 2), 1 + Math.floor(n / 14) + tier, 5);
      const picked = [];
      // Only cover a jar if some color still sits entirely in the open, so covers can't trap each other.
      const openCols = () => cols.filter(c => c !== jug && !picked.some(i => low(cells[i]).includes(c)));
      for (const i of r.shuffle([...caps.keys()].filter(i => caps[i] === 4))) {
        if (picked.length >= max) break;
        picked.push(i);
        if (!openCols().length) picked.pop();
      }
      const free = openCols();
      picked.forEach((i, j) => {
        // A later cover may wait on a color that an earlier cover releases.
        const held = picked.slice(j);
        const ok = cols.filter(c => c !== jug && !held.some(h => low(cells[h]).includes(c)));
        V[i].cover = r.pick(r() < 0.4 ? ok : free);
      });
    }
    const order = [...V.keys()].sort((a, b) => V[a].cap - V[b].cap);
    const L = { mode: 'pour', n, tier, V: order.map(i => V[i]), cells: order.map(i => cells[i]), need };
    if (isWon(L, L.cells)) continue;
    const sol = solve(L, L.cells, 5000);
    if (!sol) continue;
    L.sol = sol;
    L.par = sol.length;
    L.secs = Math.round(12 + sol.length * 2.6);
    if (!top || L.par > top.par) top = L;
    if (++found >= POOL[tier]) return top;
  }
  if (top) return top;
  throw new Error('no pour level ' + n);
}

export function genNut(n, mix = '') {
  const tier = tierOf(n); let top = null, found = 0;
  for (let salt = 0; salt < 400; salt++) {
    const r = rng(`nut/${mix}${n}/${salt}`);
    let k = ramp(n, [[1, 2], [2, 3], [5, 4], [10, 5], [18, 6], [30, 7], [50, 8], [80, 9]]);
    if (n >= 5) k = Math.min(11, k + tier);
    if (salt > 200) k = Math.max(3, k - 1);
    const cols = r.shuffle([...LET]).slice(0, k);
    const hi = n < 3 ? 3 : n < 8 ? 4 : n < 25 ? 5 : 6;
    const need = {}, bag = [], V = [];
    cols.forEach((c, i) => {
      const q = i === 0 ? hi : r.range(3, hi);
      need[c] = q;
      for (let j = 0; j < q; j++) bag.push(c);
      V.push({ cap: q });
    });
    r.shuffle(bag);
    const cells = V.map(v => bag.splice(0, v.cap).join(''));
    V.push({ cap: n < 3 ? 3 : r.range(3, 4) }); cells.push('');
    V.push({ cap: 3 }); cells.push('');
    if (n >= 15 && k > 6 && r() < 0.5) { V.push({ cap: 2 }); cells.push(''); }
    if (cells.some(pure)) continue;
    // Painted bolts only take their own color.
    if (n >= 6 && (n % 3 === 0 || tier)) {
      const c = r.pick(cols.filter(x => need[x] <= 4).concat(cols[0]));
      const e = cells.length - 1;
      V[e].cap = Math.max(V[e].cap, need[c]); V[e].paint = c;
      V.push({ cap: 2 }); cells.push('');
    }
    // Padlocked bolts open once enough colors are finished.
    if (n >= 12 && (n % 4 === 1 || tier)) {
      const m = Math.min(3, 1 + Math.floor(n / 30) + (tier === 2 ? 1 : 0));
      r.shuffle([...cols.keys()]).slice(0, m).forEach((i, j) => { V[i].lock = Math.min(k - 2, j + 1); });
    }
    if (n >= 22 && n % 5 === 2) for (let i = 0; i < k; i++) if (r() < 0.6) cells[i] = cells[i].slice(0, -1).toUpperCase() + cells[i].slice(-1);
    const order = [...V.keys()].sort((a, b) => V[a].cap - V[b].cap);
    const L = { mode: 'nut', n, tier, V: order.map(i => V[i]), cells: order.map(i => cells[i]), need };
    if (isWon(L, L.cells)) continue;
    const sol = solve(L, L.cells, 5000);
    if (!sol) continue;
    L.sol = sol;
    L.par = sol.length;
    L.secs = Math.round(12 + sol.length * 2.8);
    if (!top || L.par > top.par) top = L;
    if (++found >= POOL[tier]) return top;
  }
  if (top) return top;
  throw new Error('no nut level ' + n);
}

// Shuffle booster: remix everything that is still in play, and only accept a mix that can be won.
export function reshuffle(L, cells, seed) {
  const st = status(L, cells);
  for (let t = 0; t < 60; t++) {
    const r = rng(`${seed}/${t}`);
    const open = cells.map((s, i) => (s && !st.done[i] && !st.covered[i] && !st.locked[i] && !L.V[i].paint ? i : -1)).filter(i => i >= 0);
    const bag = r.shuffle([...open.map(i => low(cells[i])).join('')]);
    const out = cells.slice();
    for (const i of open) out[i] = bag.splice(0, cells[i].length).join('');
    if (out.join('|') === cells.join('|')) continue;
    if (solve(L, out, 3000)) return out;
  }
  return null;
}
