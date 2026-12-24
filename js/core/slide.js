// Rules, solver and level generator for the sliding block game.
// Level: { W, H, wall: "0/1 string", gates: [{side, at, len, c}], blocks: [{c, cells, w, h, x, y, axis, ice}], par }
// State: { pos: [[x, y] or null, ...] }. null means the block has left the board.
import { rng, tierOf } from './rng.js';

const SHAPES = {
  one: [[0, 0]],
  h2: [[0, 0], [1, 0]], v2: [[0, 0], [0, 1]],
  h3: [[0, 0], [1, 0], [2, 0]], v3: [[0, 0], [0, 1], [0, 2]],
  sq: [[0, 0], [1, 0], [0, 1], [1, 1]],
  la: [[0, 0], [0, 1], [1, 1]], lb: [[1, 0], [0, 1], [1, 1]], lc: [[0, 0], [1, 0], [0, 1]], ld: [[0, 0], [1, 0], [1, 1]],
  l4: [[0, 0], [0, 1], [0, 2], [1, 2]], j4: [[1, 0], [1, 1], [0, 2], [1, 2]], r4: [[0, 0], [1, 0], [2, 0], [0, 1]], s4: [[0, 0], [1, 0], [2, 0], [2, 1]],
  t4: [[0, 0], [1, 0], [2, 0], [1, 1]], u4: [[1, 0], [0, 1], [1, 1], [2, 1]],
  z4: [[0, 0], [1, 0], [1, 1], [2, 1]], n4: [[1, 0], [0, 1], [1, 1], [0, 2]],
  r6: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]], c6: [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]],
};
export const outCount = pos => { let n = 0; for (const p of pos) if (!p) n++; return n; };
export const frozen = (L, pos, i) => (L.blocks[i].ice ? Math.max(0, L.blocks[i].ice - outCount(pos)) : 0);

export function grid(L, pos, skip = -1) {
  const g = new Uint8Array(L.W * L.H);
  for (let i = 0; i < g.length; i++) if (L.wall[i] === '1') g[i] = 255;
  pos.forEach((p, i) => { if (p && i !== skip) for (const [x, y] of L.blocks[i].cells) g[(p[1] + y) * L.W + p[0] + x] = i + 1; });
  return g;
}
export function fits(L, g, b, x, y) {
  if (x < 0 || y < 0 || x + b.w > L.W || y + b.h > L.H) return false;
  for (const [cx, cy] of b.cells) if (g[(y + cy) * L.W + x + cx]) return false;
  return true;
}
// The gate this block can leave through from (x, y), or null.
export function gateAt(L, b, x, y) {
  for (const gt of L.gates) {
    if (gt.c !== b.c) continue;
    const side = gt.side;
    if (side === 'l' || side === 'r') {
      if (b.axis === 'v') continue;
      if ((side === 'l' ? x === 0 : x + b.w === L.W) && y >= gt.at && y + b.h <= gt.at + gt.len) return gt;
    } else {
      if (b.axis === 'h') continue;
      if ((side === 't' ? y === 0 : y + b.h === L.H) && x >= gt.at && x + b.w <= gt.at + gt.len) return gt;
    }
  }
  return null;
}
// Every cell this block can slide to without anything else moving.
export function reach(L, pos, i) {
  const b = L.blocks[i], [sx, sy] = pos[i], g = grid(L, pos, i);
  const seen = new Set([sy * L.W + sx]), out = [[sx, sy]];
  for (let k = 0; k < out.length; k++) {
    const [x, y] = out[k];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if ((dx && b.axis === 'v') || (dy && b.axis === 'h')) continue;
      const nx = x + dx, ny = y + dy, key = ny * L.W + nx;
      if (seen.has(key) || !fits(L, g, b, nx, ny)) continue;
      seen.add(key); out.push([nx, ny]);
    }
  }
  return out;
}
function exitOf(L, pos, i) {
  if (!pos[i] || frozen(L, pos, i)) return null;
  for (const [x, y] of reach(L, pos, i)) { const g = gateAt(L, L.blocks[i], x, y); if (g) return { i, x, y, out: true }; }
  return null;
}
// Taking a block off never hurts, and any slide can be undone, so progress can be banked greedily:
// find the shortest set of slides that frees some block, take it, repeat.
export function solve(L, start, limit = 4000) {
  let pos = start.slice(); const path = []; let depth = 0;
  for (;;) {
    let any = true;
    while (any) {
      any = false;
      for (let i = 0; i < pos.length; i++) {
        const e = exitOf(L, pos, i);
        if (e) { path.push(e); pos = pos.slice(); pos[i] = null; any = true; }
      }
    }
    if (pos.every(p => !p)) return { path, depth };
    const key = p => p.map(q => (q ? q[1] * L.W + q[0] : '')).join();
    const seen = new Set([key(pos)]);
    const q = [{ pos, up: null, m: null, d: 0 }];
    let hit = null;
    for (let k = 0; k < q.length && !hit; k++) {
      if (q.length > limit) break;
      const s = q[k];
      for (let i = 0; i < pos.length && !hit; i++) {
        if (!s.pos[i] || frozen(L, s.pos, i)) continue;
        for (const [x, y] of reach(L, s.pos, i)) {
          if (x === s.pos[i][0] && y === s.pos[i][1]) continue;
          const np = s.pos.slice(); np[i] = [x, y];
          const kk = key(np); if (seen.has(kk)) continue;
          seen.add(kk);
          const node = { pos: np, up: s, m: { i, x, y }, d: s.d + 1 };
          let e = null;
          for (let j = 0; j < np.length && !e; j++) if (j !== i) e = exitOf(L, np, j);
          if (e) { hit = node; break; }
          q.push(node);
          if (q.length > limit) break;
        }
      }
    }
    if (!hit) return null;
    const steps = [];
    for (let s = hit; s.m; s = s.up) steps.push(s.m);
    path.push(...steps.reverse()); depth += hit.d; pos = hit.pos;
  }
}

const LET = 'abcdefghij';
function attempt(r, n, cfg) {
  const { W, H, k, fill } = cfg;
  const wall = new Uint8Array(W * H);
  if (cfg.pillars) for (let i = 0; i < cfg.pillars; i++) wall[r.range(1, H - 2) * W + r.range(1, W - 2)] = 1;
  if (cfg.notch) for (const [x, y] of r.shuffle([[0, 0], [W - 1, 0], [0, H - 1], [W - 1, H - 1]]).slice(0, cfg.notch)) wall[y * W + x] = 1;
  const cols = r.shuffle([...LET]).slice(0, k);
  // Gates: slice up the edges.
  const used = { l: new Uint8Array(H), r: new Uint8Array(H), t: new Uint8Array(W), b: new Uint8Array(W) };
  const edgeWall = (s, i) => wall[s === 'l' ? i * W : s === 'r' ? i * W + W - 1 : s === 't' ? i : (H - 1) * W + i];
  const gates = [];
  for (let gi = 0; gi < k + (cfg.extra || 0); gi++) {
    const c = cols[gi % k];
    for (let t = 0; t < 30; t++) {
      const side = r.pick(['l', 'r', 't', 'b']), span = used[side].length;
      const len = Math.min(span, r.pick(cfg.gateLens)), at = r.int(span - len + 1);
      let ok = true;
      for (let i = at; i < at + len; i++) if (used[side][i] || edgeWall(side, i)) ok = false;
      if (!ok) continue;
      for (let i = at; i < at + len; i++) used[side][i] = 1;
      gates.push({ side, at, len, c });
      break;
    }
  }
  if (new Set(gates.map(g => g.c)).size < k) return null;
  // Blocks: drop shapes until the board is as full as we want it.
  const occ = wall.slice(), blocks = [], names = cfg.shapes;
  let free = W * H - wall.reduce((a, b) => a + b, 0); const target = free * fill;
  let filled = 0;
  for (let t = 0; t < 220 && filled < target && blocks.length < cfg.max; t++) {
    const cells = SHAPES[r.pick(names)];
    const w = Math.max(...cells.map(c => c[0])) + 1, h = Math.max(...cells.map(c => c[1])) + 1;
    if (w > W || h > H) continue;
    const x = r.int(W - w + 1), y = r.int(H - h + 1);
    if (cells.some(([a, b]) => occ[(y + b) * W + x + a])) continue;
    const opts = cols.filter(c => gates.some(g => g.c === c && (g.side === 'l' || g.side === 'r' ? h <= g.len : w <= g.len)));
    if (!opts.length) continue;
    const c = blocks.length < k ? (opts.includes(cols[blocks.length]) ? cols[blocks.length] : r.pick(opts)) : r.pick(opts);
    const b = { c, cells, w, h, x, y };
    if (r() < cfg.axis) {
      const can = [];
      if (gates.some(g => g.c === c && (g.side === 'l' || g.side === 'r') && h <= g.len && y >= g.at && y + h <= g.at + g.len)) can.push('h');
      if (gates.some(g => g.c === c && (g.side === 't' || g.side === 'b') && w <= g.len && x >= g.at && x + w <= g.at + g.len)) can.push('v');
      if (can.length) b.axis = r.pick(can);
    }
    for (const [a, d] of cells) occ[(y + d) * W + x + a] = 1;
    filled += cells.length; blocks.push(b);
  }
  if (blocks.length < cfg.min || filled < target * 0.86) return null;
  if (cfg.ice) r.shuffle([...blocks.keys()]).slice(0, cfg.ice).forEach((i, j) => { blocks[i].ice = r.range(1 + j, Math.min(blocks.length - 2, 3 + j * 2)); });
  const L = { W, H, wall: [...wall].join(''), gates, blocks };
  // Drop gates nobody needs.
  L.gates = gates.filter(g => blocks.some(b => b.c === g.c));
  return L;
}
const at = (n, steps) => { let v = steps[0][1]; for (const [a, b] of steps) if (n >= a) v = b; return v; };

export function genSlide(n) {
  const tier = tierOf(n);
  const small = ['h2', 'v2', 'one', 'h3', 'v3', 'sq', 'la', 'lb', 'lc', 'ld'];
  const big = [...small.filter(s => s !== 'one'), 'l4', 'j4', 'r4', 's4', 't4', 'u4', 'z4', 'n4', 'h3', 'v3'];
  const m = n + tier * Math.min(12, n);
  const size = at(m, [[1, [4, 4]], [3, [4, 5]], [6, [5, 6]], [14, [5, 7]], [24, [6, 7]], [38, [6, 8]], [60, [7, 8]], [95, [7, 9]]]);
  const cfg = {
    W: size[0], H: size[1],
    k: at(m, [[1, 2], [2, 3], [5, 4], [12, 5], [26, 6], [45, 7], [75, 8]]),
    fill: at(m, [[1, 0.4], [3, 0.55], [6, 0.62], [12, 0.68], [25, 0.72], [60, 0.75]]),
    shapes: m < 5 ? small.slice(0, 6) : m < 12 ? small : m < 70 ? big : [...big, 'r6', 'c6'],
    gateLens: m < 12 ? [2, 2, 3] : m < 45 ? [2, 2, 3, 3] : [1, 2, 2, 3, 3],
    axis: m >= 8 ? 0.25 : 0, ice: n >= 14 && (n % 4 === 2 || tier) ? Math.min(4, 1 + tier + Math.floor(n / 50)) : 0,
    pillars: n >= 20 && n % 3 === 1 ? r01(n) + 1 : 0, notch: n >= 10 && n % 4 === 3 ? 1 + r01(n) : 0,
    extra: m >= 30 ? 1 : 0, min: Math.min(3 + Math.floor(m / 6), 9), max: 16,
  };
  // Depth is how many times a block has to be moved aside before something can leave.
  // Normal levels aim to land on the target. Hard ones have to reach well past it.
  const base = at(n, [[1, 0], [3, 1], [8, 2], [15, 3], [25, 4], [45, 5], [80, 6], [130, 7]]);
  const goal = base + tier * (n < 10 ? 2 : n < 30 ? 3 : 4);
  let best = null, bestScore = -1e9, solved = 0;
  for (let salt = 0; salt < 3000; salt++) {
    // If a recipe turns out to be too tight, loosen it rather than ever running out of levels.
    if (!best && salt && salt % 300 === 0) Object.assign(cfg, { ice: Math.max(0, cfg.ice - 2), pillars: 0, notch: 0, fill: cfg.fill * 0.88, min: cfg.min - 2 });
    const r = rng(`slide/${n}/${salt}`);
    const L = attempt(r, n, cfg);
    if (!L) continue;
    const s = solve(L, L.blocks.map(b => [b.x, b.y]), 260);
    if (!s) continue;
    solved++;
    const score = tier ? -2 * Math.max(0, goal - s.depth) - Math.max(0, s.depth - goal - 2) + L.blocks.length * 0.05 : -Math.abs(s.depth - goal);
    if (score > bestScore) { best = L; bestScore = score; best.sol = s; }
    if (tier ? best.sol.depth >= goal && solved >= 6 : best.sol.depth === goal) break;
    if (solved >= (tier ? 24 : 16)) break;
  }
  if (!best) throw new Error('no slide level ' + n);
  const s = best.sol; delete best.sol;
  Object.assign(best, { mode: 'slide', n, tier, par: s.path.length, depth: s.depth, secs: Math.round(10 + s.path.length * 3.2 + s.depth * 4) });
  return best;
}
const r01 = n => rng('p' + n).int(2);
