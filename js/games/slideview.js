import { Stage, HUE, INK, shade, rr, mark, label, ease } from './stage.js';
import * as R from '../core/slide.js';
import { S } from '../core/store.js';

// Fill the outline of a block as one solid piece.
function union(g, cells, c, pad, r) {
  const has = (x, y) => cells.some(q => q[0] === x && q[1] === y);
  g.beginPath();
  for (const [x, y] of cells) {
    const X = x * c + pad, Y = y * c + pad, s = c - pad * 2;
    g.roundRect(X, Y, s, s, r);
    if (has(x + 1, y)) g.rect(X + s / 2, Y, c, s);
    if (has(x, y + 1)) g.rect(X, Y + s / 2, s, c);
    if (has(x + 1, y) && has(x, y + 1) && has(x + 1, y + 1)) g.rect(X + s / 2, Y + s / 2, c, c);
  }
  g.fill();
}
export function drawBlock(g, b, c, o = {}) {
  const col = HUE[b.c], p = c * 0.035, r = c * 0.2;
  g.fillStyle = INK; g.save(); g.translate(0, c * 0.05); union(g, b.cells, c, p * 0.2, r); g.restore(); union(g, b.cells, c, p * 0.2, r);
  g.fillStyle = shade(col, -0.32); g.save(); g.translate(0, c * 0.02); union(g, b.cells, c, p * 1.6, r); g.restore();
  g.fillStyle = shade(col, 0.32); g.save(); g.translate(0, -c * 0.015); union(g, b.cells, c, p * 2, r); g.restore();
  g.fillStyle = col; g.save(); g.translate(0, c * 0.012); union(g, b.cells, c, p * 2.7, r * 0.9); g.restore();
  // A dowel peg in every cell
  for (const [x, y] of b.cells) { const X = (x + 0.5) * c, Y = (y + 0.5) * c; g.fillStyle = shade(col, -0.2); g.beginPath(); g.arc(X, Y, c * 0.17, 0, 7); g.fill(); g.fillStyle = shade(col, 0.16); g.beginPath(); g.arc(X, Y + c * 0.022, c * 0.14, 0, 7); g.fill(); if (S.settings.marks) mark(g, b.c, X, Y + 1, c * 0.24); }
  const mid = b.cells.reduce((a, q) => { const d = Math.abs(q[0] + 0.5 - b.w / 2) + Math.abs(q[1] + 0.5 - b.h / 2); return d < a[0] ? [d, q] : a; }, [9, b.cells[0]])[1];
  const X = (mid[0] + 0.5) * c, Y = (mid[1] + 0.5) * c;
  if (o.ice) {
    // Frost that still lets the block's own color show through
    g.save(); g.fillStyle = 'rgba(222,244,255,.62)'; union(g, b.cells, c, p * 1.6, r); g.restore();
    g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = c * 0.045; g.lineCap = 'round';
    for (const [x, y] of b.cells) { const a = x * c, d = y * c; g.beginPath(); g.moveTo(a + c * 0.16, d + c * 0.36); g.lineTo(a + c * 0.36, d + c * 0.16); g.moveTo(a + c * 0.66, d + c * 0.84); g.lineTo(a + c * 0.84, d + c * 0.66); g.stroke(); }
    label(g, String(o.ice), X, Y, c * 0.5, '#fff', '#16506e');
  }
  else if (b.axis) {
    g.save(); g.translate(X, Y); if (b.axis === 'v') g.rotate(Math.PI / 2);
    g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = c * 0.05; g.lineJoin = 'round'; const a = c * 0.36, h = c * 0.18, s = c * 0.07;
    g.beginPath(); g.moveTo(-a, 0); g.lineTo(-a + h, -h); g.lineTo(-a + h, -s); g.lineTo(a - h, -s); g.lineTo(a - h, -h); g.lineTo(a, 0); g.lineTo(a - h, h); g.lineTo(a - h, s); g.lineTo(-a + h, s); g.lineTo(-a + h, h); g.closePath(); g.stroke(); g.fill(); g.restore();
  }
}
const OUT = { l: [-1, 0], r: [1, 0], t: [0, -1], b: [0, 1] };
export class SlideView extends Stage {
  load(L, saved) { this.L = L; this.pos = saved?.pos || L.blocks.map(b => [b.x, b.y]); this.f = null; this.hint = null; this.leave = []; this.off = {}; }
  state() { return { L: this.L, pos: this.pos }; }
  layout() {
    const { W, H } = this.L, f = 0.42; this.c = Math.min((this.W - 10) / (W + f * 2), (this.H - 10) / (H + f * 2), 92);
    this.x0 = (this.W - W * this.c) / 2; this.y0 = (this.H - H * this.c) / 2; this.f0 = f * this.c;
  }
  blockAt(x, y) {
    const X = (x - this.x0) / this.c, Y = (y - this.y0) / this.c; let best = -1, bd = 0.42;
    this.pos.forEach((p, i) => { if (!p) return; for (const [cx, cy] of this.L.blocks[i].cells) { const d = Math.max(Math.abs(X - p[0] - cx - 0.5), Math.abs(Y - p[1] - cy - 0.5)) - 0.5; if (d < bd) { bd = d; best = i; } } });
    return best;
  }
  down(x, y) {
    if (this.over) return;
    const i = this.blockAt(x, y); if (i < 0) return;
    if (this.arm === 'hammer') { this.arm = null; this.api.used('hammer'); this.api.sfx('smash'); return this.remove(i, null); }
    const ice = R.frozen(this.L, this.pos, i);
    if (ice) { this.api.sfx('no'); this.api.toast(`Frozen. Thaws after ${ice} more ${ice > 1 ? 'blocks leave' : 'block leaves'}`); return; }
    this.api.sfx('tap'); this.f = { i, sx: x, sy: y, ox: this.pos[i][0], oy: this.pos[i][1], x: this.pos[i][0], y: this.pos[i][1], g: R.grid(this.L, this.pos, i) }; this.kick();
  }
  free(x, y) {
    const { L, f } = this, e = 0.22;
    for (const [cx, cy] of L.blocks[f.i].cells) {
      const a = Math.floor(x + cx + e), b = Math.floor(x + cx + 1 - e - 1e-6), c = Math.floor(y + cy + e), d = Math.floor(y + cy + 1 - e - 1e-6);
      for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) if (i < 0 || j < 0 || i >= L.W || j >= L.H || f.g[j * L.W + i]) return false;
    }
    return true;
  }
  drag(px, py) {
    const f = this.f; if (!f) return;
    const { L } = this, b = L.blocks[f.i], tx = f.ox + (px - f.sx) / this.c, ty = f.oy + (py - f.sy) / this.c, lim = 0;
    const clamp = (v, m) => Math.max(-lim, Math.min(m + lim, v)), wx = b.axis === 'v' ? f.ox : clamp(tx, L.W - b.w), wy = b.axis === 'h' ? f.oy : clamp(ty, L.H - b.h);
    for (let n = 0; n < 200; n++) {
      const dx = wx - f.x, dy = wy - f.y; if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) break;
      const s = 0.12, mx = Math.sign(dx) * Math.min(s, Math.abs(dx)), my = Math.sign(dy) * Math.min(s, Math.abs(dy)); let ok = false;
      const go = (x, y) => { if (this.free(x, y)) { f.x = x; f.y = y; return true; } return false; };
      const alongX = () => mx && (go(f.x + mx, f.y) || (Math.abs(f.y - Math.round(f.y)) < 0.45 && this.free(f.x + mx, Math.round(f.y)) && go(f.x + mx, f.y + Math.sign(Math.round(f.y) - f.y) * Math.min(s, Math.abs(Math.round(f.y) - f.y))) ) || (Math.abs(f.y - Math.round(f.y)) < 0.45 && this.free(f.x + mx, Math.round(f.y)) && Math.abs(dx) > 0.2 && go(f.x, f.y + Math.sign(Math.round(f.y) - f.y) * Math.min(s, Math.abs(Math.round(f.y) - f.y)))));
      const alongY = () => my && (go(f.x, f.y + my) || (Math.abs(f.x - Math.round(f.x)) < 0.45 && this.free(Math.round(f.x), f.y + my) && Math.abs(dy) > 0.2 && go(f.x + Math.sign(Math.round(f.x) - f.x) * Math.min(s, Math.abs(Math.round(f.x) - f.x)), f.y)));
      const px0 = f.x, py0 = f.y;
      if (Math.abs(dx) > Math.abs(dy)) { ok = alongX(); ok = alongY() || ok; } else { ok = alongY(); ok = alongX() || ok; }
      if (!ok || (Math.abs(px0 - f.x) < 1e-4 && Math.abs(py0 - f.y) < 1e-4)) break;
    }
    // Pushed into its own gate?
    const rx = Math.round(f.x), ry = Math.round(f.y), gt = R.gateAt(L, b, rx, ry);
    if (gt && Math.abs(f.x - rx) < 0.3 && Math.abs(f.y - ry) < 0.3) { const [ox, oy] = OUT[gt.side], push = ox ? (tx - rx) * ox : (ty - ry) * oy; if (push > 0.12) { const i = f.i; this.off[i] = [f.x - rx, f.y - ry]; this.f = null; this.pid = null; this.pos[i] = [rx, ry]; return this.exit(i, gt); } }
    this.kick();
  }
  up() {
    const f = this.f; if (!f) return; this.f = null;
    const x = Math.round(f.x), y = Math.round(f.y), i = f.i, o = [f.x - x, f.y - y]; this.off[i] = o; this.pos[i] = [x, y];
    this.tween(110, k => { this.off[i] = [o[0] * (1 - k), o[1] * (1 - k)]; }, () => { delete this.off[i]; });
    if (x !== f.ox || y !== f.oy) {
      const gt = R.gateAt(this.L, this.L.blocks[i], x, y);
      if (gt) return this.exit(i, gt);
      this.clearHint(); this.api.sfx('drop'); this.api.moved();
    }
  }
  cancel() { this.f = null; this.paint(0); }
  clearHint() { this.hint = null; this.pulse = false; }
  exit(i, gt) {
    this.clearHint(); this.finish(); delete this.off[i]; this.api.sfx('out'); this.remove(i, gt);
    this.api.moved();
  }
  remove(i, gt) {
    const b = this.L.blocks[i], p = this.pos[i], was = this.L.blocks.map((_, j) => R.frozen(this.L, this.pos, j)); this.pos[i] = null;
    const e = { b, x: p[0], y: p[1], gt, k: 0 }; this.leave.push(e);
    const cx = this.x0 + (p[0] + b.w / 2) * this.c, cy = this.y0 + (p[1] + b.h / 2) * this.c;
    const [ox, oy] = gt ? OUT[gt.side] : [0, 0];
    this.burst(gt ? cx + ox * (b.w / 2) * this.c : cx, gt ? cy + oy * (b.h / 2) * this.c : cy, HUE[b.c], 20);
    this.tween(gt ? 340 : 200, k => { e.k = k; }, () => { this.leave = this.leave.filter(q => q !== e); }, 0, gt ? ease.io : ease.out);
    this.L.blocks.forEach((q, j) => { if (was[j] && this.pos[j] && !R.frozen(this.L, this.pos, j)) this.burst(this.x0 + (this.pos[j][0] + q.w / 2) * this.c, this.y0 + (this.pos[j][1] + q.h / 2) * this.c, '#d6f3ff', 16); });
    if (this.pos.every(q => !q)) { this.over = true; this.api.won(); } else if (!gt) this.api.changed();
  }
  setHint(m) { this.hint = m; this.pulse = true; this.kick(); }
  draw(g, t) {
    const { L, c, x0, y0, f0 } = this, bw = L.W * c, bh = L.H * c, beat = 0.5 + 0.5 * Math.sin(t / 170);
    rr(g, x0 - f0, y0 - f0 + 5, bw + f0 * 2, bh + f0 * 2, f0 * 0.8); g.fillStyle = 'rgba(0,0,0,.28)'; g.fill();
    rr(g, x0 - f0, y0 - f0, bw + f0 * 2, bh + f0 * 2, f0 * 0.8); g.fillStyle = '#7a3f12'; g.fill();
    rr(g, x0 - f0 * 0.12, y0 - f0 * 0.12, bw + f0 * 0.24, bh + f0 * 0.24, f0 * 0.2); g.fillStyle = '#2a1608'; g.fill();
    for (let y = 0; y < L.H; y++) for (let x = 0; x < L.W; x++) {
      if (L.wall[y * L.W + x] === '1') { rr(g, x0 + x * c, y0 + y * c, c, c, c * 0.12); g.fillStyle = '#7a3f12'; g.fill(); rr(g, x0 + x * c + c * 0.14, y0 + y * c + c * 0.12, c * 0.72, c * 0.7, c * 0.1); g.fillStyle = '#94531d'; g.fill(); }
      else { rr(g, x0 + x * c + 1.5, y0 + y * c + 1.5, c - 3, c - 3, c * 0.14); g.fillStyle = '#3b210e'; g.fill(); }
    }
    for (const q of L.gates) {
      const v = q.side === 'l' || q.side === 'r', len = q.len * c - 4, th = f0 * 0.92, col = HUE[q.c];
      const x = v ? (q.side === 'l' ? x0 - f0 : x0 + bw + f0 - th) : x0 + q.at * c + 2, y = v ? y0 + q.at * c + 2 : q.side === 't' ? y0 - f0 : y0 + bh + f0 - th, w = v ? th : len, h = v ? len : th;
      rr(g, x, y, w, h, th * 0.22); g.fillStyle = col; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
      const lit = this.hint?.out && R.gateAt(L, L.blocks[this.hint.i], this.hint.x, this.hint.y) === q; if (lit) { g.globalAlpha = beat; g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke(); g.globalAlpha = 1; }
      g.fillStyle = shade(col, -0.45);
      for (let k = 0; k < q.len; k++) { const mx = v ? x + w / 2 : x + (k + 0.5) * c - 2, my = v ? y + (k + 0.5) * c - 2 : y + h / 2, a = th * 0.24; g.save(); g.translate(mx, my); g.rotate({ r: 0, b: 1.5708, l: 3.1416, t: -1.5708 }[q.side]); g.beginPath(); g.moveTo(-a * 0.7, -a * 1.2); g.lineTo(a, 0); g.lineTo(-a * 0.7, a * 1.2); g.closePath(); g.fill(); g.restore(); }
      if (S.settings.marks) mark(g, q.c, x + w / 2, y + h / 2, th * 0.8);
    }
    const put = (i, X, Y, o) => { g.save(); g.translate(x0 + X * c, y0 + Y * c); drawBlock(g, L.blocks[i], c, o); g.restore(); };
    this.pos.forEach((p, i) => { if (!p || this.f?.i === i) return; const o = this.off[i] || [0, 0]; put(i, p[0] + o[0], p[1] + o[1], { ice: R.frozen(L, this.pos, i) }); });
    if (this.arm === 'hammer') { g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x0, y0, bw, bh); }
    for (const e of this.leave) {
      g.save();
      if (e.gt) { const [ox, oy] = OUT[e.gt.side]; g.beginPath(); g.rect(x0 - f0 * 0.5, y0 - f0 * 0.5, bw + f0, bh + f0); g.clip(); g.translate(x0 + (e.x + ox * e.k * (e.b.w + 0.6)) * c, y0 + (e.y + oy * e.k * (e.b.h + 0.6)) * c); }
      else { g.globalAlpha = 1 - e.k; g.translate(x0 + (e.x + e.b.w / 2) * c, y0 + (e.y + e.b.h / 2) * c); g.scale(1 + e.k * 0.3, 1 + e.k * 0.3); g.translate((-e.b.w / 2) * c, (-e.b.h / 2) * c); }
      drawBlock(g, e.b, c); g.restore();
    }
    if (this.f) { g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 14; g.shadowOffsetY = 6; put(this.f.i, this.f.x, this.f.y - 0.04, {}); g.restore(); }
    if (this.hint && this.pos[this.hint.i]) {
      const h = this.hint, b = L.blocks[h.i], p = this.pos[h.i], line = (X, Y, a) => { g.save(); g.globalAlpha = a; g.fillStyle = '#fff'; g.translate(x0 + X * c, y0 + Y * c); union(g, b.cells, c, c * 0.06, c * 0.2); g.restore(); };
      line(p[0], p[1], 0.15 + beat * 0.3); if (h.x !== p[0] || h.y !== p[1]) line(h.x, h.y, 0.25 + beat * 0.35);
    }
  }
}
