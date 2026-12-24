import { Stage, INK, shade, rr, label, mark, ease } from './stage.js';
import * as R from '../core/fit.js';
import { S as Save } from '../core/store.js';

const KEYS = ' acegbhif'; // color number to palette letter
import { HUE } from './stage.js';
const col = v => HUE[KEYS[R.color(v)] || 'l'];
export function drawGem(g, x, y, r, k) {
  const c = k === 1 ? ['#7ff3ff', '#14b6d9', '#eaffff'] : ['#ffc4ec', '#e0218f', '#fff0fa'];
  g.save(); g.translate(x, y); g.lineJoin = 'round'; g.beginPath();
  const pts = k === 1 ? [[0, -1], [0.95, -0.2], [0, 1], [-0.95, -0.2]] : [[-0.55, -0.85], [0.55, -0.85], [1, 0], [0.55, 0.85], [-0.55, 0.85], [-1, 0]];
  pts.forEach(([a, b], i) => (i ? g.lineTo(a * r, b * r) : g.moveTo(a * r, b * r))); g.closePath(); g.fillStyle = c[1]; g.fill(); g.lineWidth = r * 0.24; g.strokeStyle = INK; g.stroke();
  g.fillStyle = c[0]; g.beginPath(); g.moveTo(0, -r * 0.7); g.lineTo(r * 0.5, -r * 0.1); g.lineTo(-r * 0.5, -r * 0.1); g.closePath(); g.fill();
  g.fillStyle = c[2]; g.beginPath(); g.arc(-r * 0.25, -r * 0.32, r * 0.13, 0, 7); g.fill(); g.restore();
}
export function drawTile(g, x, y, c, v, k = 1) {
  g.save(); g.translate(x + c / 2, y + c / 2); g.scale(k, k); if (c < 4) { g.restore(); return; }
  const h = c / 2 - Math.max(0.8, c * 0.025), base = col(v);
  rr(g, -h, -h, h * 2, h * 2, c * 0.17); g.fillStyle = shade(base, -0.38); g.fill();
  rr(g, -h, -h, h * 2, h * 1.84, c * 0.17); g.fillStyle = shade(base, 0.34); g.fill();
  rr(g, -h + c * 0.035, -h + c * 0.06, h * 2 - c * 0.07, h * 1.84 - c * 0.08, c * 0.14); g.fillStyle = base; g.fill();
  if (Save.settings.marks) mark(g, KEYS[R.color(v)], 0, 0, c * 0.4);
  if (R.gem(v)) drawGem(g, 0, -c * 0.02, c * 0.29, R.gem(v));
  if (R.stone(v)) {
    rr(g, -h, -h, h * 2, h * 2, c * 0.17); g.fillStyle = 'rgba(120,110,104,.86)'; g.fill(); g.lineWidth = c * 0.05; g.strokeStyle = '#cfc6bd'; g.stroke();
    g.strokeStyle = '#4c443e'; g.lineWidth = c * 0.05; g.beginPath(); g.moveTo(-h * 0.6, -h * 0.3); g.lineTo(-h * 0.1, 0); g.lineTo(-h * 0.25, h * 0.55); g.moveTo(-h * 0.1, 0); g.lineTo(h * 0.55, -h * 0.35); g.stroke();
  }
  g.restore();
}
export class FitView extends Stage {
  load(L, saved) { this.L = L; this.S = saved?.S || R.start(L); this.hist = saved?.hist || []; this.f = null; this.fx = []; this.hint = null; this.back = {}; this.pop = 1; }
  state() { return { L: this.L, S: this.S, hist: this.hist.slice(-12) }; }
  goals() { return R.goalsLeft(this.L, this.S); }
  layout() {
    const wide = this.W > this.H * 1.25;
    if (wide) { this.c = Math.min((this.H - 16) / 8, (this.W - 20) / 11.4); this.x0 = (this.W - this.c * 11.2) / 2; this.y0 = (this.H - this.c * 8) / 2; this.slot = i => [this.x0 + this.c * 9.9, this.y0 + this.c * (1.35 + i * 2.65)]; }
    else { this.c = Math.min((this.W - 20) / 8, (this.H - 14) / 11.15, 74); const h = this.c * 11; this.x0 = (this.W - this.c * 8) / 2; this.y0 = Math.max(6, (this.H - h) / 2); this.slot = i => [this.x0 + this.c * (1.33 + i * 2.67), this.y0 + this.c * 9.6]; }
  }
  size(p) { return Math.min(0.7, 2.45 / Math.max(p.w, p.h)); }
  down(x, y) {
    if (this.over) return; const c = this.c;
    if (this.arm === 'hammer') {
      const X = Math.floor((x - this.x0) / c), Y = Math.floor((y - this.y0) / c); if (X < 0 || Y < 0 || X > 7 || Y > 7) return;
      this.arm = null; const hit = new Set(); for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (X + i >= 0 && X + i < 8 && Y + j >= 0 && Y + j < 8) hit.add((Y + j) * 8 + X + i);
      const r = R.smash(this.S.board, hit, true); this.hist.push(this.S);
      this.S = { ...this.S, board: r.after, got: { ...this.S.got, g1: this.S.got.g1 + r.gems[1], g2: this.S.got.g2 + r.gems[2], stone: this.S.got.stone + r.stones } };
      this.api.used('hammer'); this.api.sfx('smash'); this.clearFx(r.cleared, X, Y); this.api.changed(); return this.check();
    }
    for (let i = 0; i < 3; i++) {
      const p = this.S.tray[i]; if (!p) continue; const [sx, sy] = this.slot(i);
      if (Math.abs(x - sx) < c * 1.34 && Math.abs(y - sy) < c * 1.4) { this.api.sfx('tap'); this.f = { i, x, y, k: 0 }; const f = this.f; this.tween(130, k => { f.k = k; }); return; }
    }
  }
  spot(f) { const p = this.S.tray[f.i], c = this.c, X = (f.x - this.x0) / c - p.w / 2, Y = (f.y - this.y0) / c - p.h - 0.75, x = Math.round(X), y = Math.round(Y); return R.canPlace(this.S.board, p, x, y) ? [x, y] : null; }
  drag(x, y) { if (this.f) { this.f.x = x; this.f.y = y; this.kick(); } }
  up() {
    const f = this.f; if (!f) return; this.f = null; const s = this.spot(f);
    if (!s) { const i = f.i; this.back[i] = 0; this.tween(140, k => { this.back[i] = k; }, () => { delete this.back[i]; }); return; }
    this.clearHint(); this.hist.push(this.S); const p = this.S.tray[f.i], { next, res } = R.play(this.L, this.S, f.i, s[0], s[1]), dealt = next.tray.filter(Boolean).length === 3;
    this.S = next; this.api.sfx('drop');
    if (res.lines) { this.api.sfx('clear', res.lines); this.clearFx(res.cleared, s[0] + p.w / 2, s[1] + p.h / 2); if (res.lines > 1) { const e = { text: ['', '', 'Double', 'Triple', 'Quad', 'Wild'][Math.min(5, res.lines)], k: 0 }; this.fx.push(e); this.tween(900, k => { e.k = k; }, () => { this.fx = this.fx.filter(q => q !== e); }, 0, ease.lin); } }
    if (dealt) { this.pop = 0; this.tween(260, k => { this.pop = k; }, () => { this.pop = 1; }, 60, ease.back); }
    this.api.moved(); this.check();
  }
  cancel() { this.f = null; this.paint(0); }
  clearHint() { this.hint = null; this.pulse = false; }
  check() { if (R.isWon(this.L, this.S)) { this.over = true; this.api.won(); } else if (R.isStuck(this.S)) this.api.stuck(); }
  clearFx(list, X, Y) {
    for (const { i, v, crack } of list) {
      const x = i % 8, y = (i / 8) | 0, e = { x, y, v, k: 0 }, d = Math.hypot(x - X, y - Y) * 34;
      if (crack) { this.burst(this.x0 + (x + 0.5) * this.c, this.y0 + (y + 0.5) * this.c, '#b8aea5', 8); continue; }
      this.fx.push(e); this.tween(230, k => { e.k = k; }, () => { this.fx = this.fx.filter(q => q !== e); this.burst(this.x0 + (x + 0.5) * this.c, this.y0 + (y + 0.5) * this.c, R.gem(v) ? '#fff' : col(v), R.gem(v) ? 12 : 4); }, d, ease.lin);
    }
  }
  undo() { if (!this.hist.length) return false; this.finish(); this.clearHint(); this.S = this.hist.pop(); this.paint(0); return true; }
  swap() { this.finish(); this.clearHint(); this.hist.push(this.S); this.S = R.deal(this.L, { ...this.S, seed: (this.S.seed ^ 0x5bd1e995) >>> 0 }); this.pop = 0; this.tween(260, k => { this.pop = k; }, () => { this.pop = 1; }, 0, ease.back); this.check(); }
  setHint(m) { this.hint = m; this.pulse = true; this.kick(); }
  draw(g, t) {
    const { c, x0, y0, S } = this, s = c * 8, beat = 0.5 + 0.5 * Math.sin(t / 170);
    rr(g, x0 - 7, y0 - 3, s + 14, s + 14, 14); g.fillStyle = 'rgba(0,0,0,.25)'; g.fill();
    rr(g, x0 - 7, y0 - 7, s + 14, s + 14, 14); g.fillStyle = '#2b0d07'; g.fill();
    const busy = new Set(this.fx.filter(e => e.v).map(e => e.y * 8 + e.x));
    let ghost = null, lit = new Set();
    if (this.f) { const p = this.S.tray[this.f.i], q = this.spot(this.f); if (q) { ghost = { p, q }; const r = R.place(S.board, p, q[0], q[1]); r.rows.forEach(a => { for (let j = 0; j < 8; j++) lit.add(a * 8 + j); }); r.cols.forEach(a => { for (let j = 0; j < 8; j++) lit.add(j * 8 + a); }); } }
    for (let i = 0; i < 64; i++) {
      const x = x0 + (i % 8) * c, y = y0 + ((i / 8) | 0) * c, v = S.board[i];
      rr(g, x + 1.2, y + 1.2, c - 2.4, c - 2.4, c * 0.15); g.fillStyle = '#47180d'; g.fill();
      if (v && !busy.has(i)) drawTile(g, x, y, c, v);
      if (lit.has(i)) { rr(g, x + 1.2, y + 1.2, c - 2.4, c - 2.4, c * 0.15); g.fillStyle = 'rgba(255,255,255,.34)'; g.fill(); }
    }
    if (ghost) { g.globalAlpha = 0.45; for (const [a, b] of ghost.p.cells) drawTile(g, x0 + (ghost.q[0] + a) * c, y0 + (ghost.q[1] + b) * c, c, ghost.p.c); g.globalAlpha = 1; }
    if (this.hint && S.tray[this.hint.i]) { const p = S.tray[this.hint.i]; g.globalAlpha = 0.3 + beat * 0.5; for (const [a, b] of p.cells) drawTile(g, x0 + (this.hint.x + a) * c, y0 + (this.hint.y + b) * c, c, p.c); g.globalAlpha = 1; }
    if (this.arm === 'hammer') { rr(g, x0, y0, s, s, 8); g.lineWidth = 4; g.strokeStyle = '#ffe08a'; g.stroke(); }
    for (const e of this.fx) if (e.v) drawTile(g, x0 + e.x * c, y0 + e.y * c, c, e.v, 1 - e.k * 0.9);
    const piece = (p, X, Y, k) => p.cells.forEach(([a, b], n) => drawTile(g, X + (a - p.w / 2) * c * k, Y + (b - p.h / 2) * c * k, c * k, p.c + (p.gemAt === n && p.gem ? p.gem * 16 : 0)));
    S.tray.forEach((p, i) => {
      const [sx, sy] = this.slot(i); if (!p || this.f?.i === i) return;
      const hot = this.hint?.i === i ? 1 + beat * 0.12 : 1, sc = this.size(p); if (!R.anySpot(S.board, p)) g.globalAlpha = 0.35;
      piece(p, sx, sy, sc * hot * Math.max(0.01, this.pop) * (this.back[i] ?? 1)); g.globalAlpha = 1;
    });
    if (this.f) { const f = this.f, p = S.tray[f.i], k = this.size(p) + (0.97 - this.size(p)) * f.k; piece(p, f.x, f.y - (p.h / 2 + 0.75) * c * f.k, k); }
    for (const e of this.fx) if (e.text) { g.globalAlpha = Math.min(1, (1 - e.k) * 3); label(g, e.text, x0 + s / 2, y0 + s / 2 - e.k * c, c * (0.9 + Math.min(0.25, e.k * 2)), '#ffe08a'); g.globalAlpha = 1; }
  }
}
