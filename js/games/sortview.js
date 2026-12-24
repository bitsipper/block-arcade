// Water Sort (jars) and Nut Sort (bolts). Same input, two very different ways of drawing it.
import { Stage, HUE, NAME, INK, shade, rr, mark, label, ease } from './stage.js';
import * as R from '../core/sort.js';
import { S } from '../core/store.js';

const low = s => s.toLowerCase(), hidden = c => c !== c.toLowerCase();
const cap = t => t[0].toUpperCase() + t.slice(1);
export const JAR = { w: 1, cell: 0.56, top: 0.44, base: 0.1 }, BOLT = { w: 1, cell: 0.36, top: 0.34, base: 0.3 };
export const tall = (m, cap) => (m === 'pour' ? cap * JAR.cell + JAR.top + JAR.base : cap * BOLT.cell + BOLT.top + BOLT.base);

// A jar, drawn with its bottom centre at the origin. minus and plus let a pour be shown mid-flow.
export function drawJar(g, u, cap, cells, o = {}) {
  const w = u * 0.92, H = tall('pour', cap) * u, neck = 0.3 * u, body = H - neck, cu = JAR.cell * u, rot = o.rot || 0, tan = Math.tan(rot);
  const wall = u * 0.055, bot = JAR.base * u;
  const path = pad => rr(g, -w / 2 + pad, -body + pad, w - pad * 2, body - pad * 2, u * 0.26 - pad);
  path(0); g.fillStyle = 'rgba(8,20,22,.72)'; g.fill();
  g.save(); path(wall); g.clip();
  const band = (h0, h1, first) => {
    const a = -w, b = w; g.beginPath();
    g.moveTo(a, -h1 - a * tan); g.lineTo(b, -h1 - b * tan); g.lineTo(b, first ? w * 9 : -h0 - b * tan); g.lineTo(a, first ? w * 9 : -h0 - a * tan); g.closePath(); g.fill();
  };
  let h = bot, left = o.minus || 0; const list = [...cells].map(c => ({ c, a: 1 }));
  for (let i = list.length - 1; i >= 0 && left > 0; i--) { const t = Math.min(1, left); list[i].a -= t; left -= t; }
  if (o.plus) list.push({ c: o.plusC, a: o.plus });
  list.forEach((p, i) => {
    if (p.a <= 0) return;
    const h1 = h + p.a * cu, hid = hidden(p.c), col = hid ? '#46565a' : HUE[p.c];
    g.fillStyle = col; band(i && list[i - 1].c === p.c ? h - 1.5 : h, h1 + 0.6, i === 0);
    if (hid) label(g, '?', 0, -(h + h1) / 2, cu * 0.62, '#aebcbf', null);
    else if (S.settings.marks && p.a === 1 && !rot) mark(g, p.c, 0, -(h + h1) / 2, cu * 0.6);
    const nxt = list[i + 1];
    if (!nxt || nxt.a <= 0) { g.fillStyle = hid ? '#5d6f73' : shade(col, 0.4); band(h1 - cu * 0.12, h1 + 0.6); }
    h = h1;
  });
  g.fillStyle = 'rgba(255,255,255,.2)'; rr(g, -w / 2 + w * 0.13, -body + u * 0.2, w * 0.1, body - u * 0.44, w); g.fill();
  g.restore();
  path(wall / 2); g.lineWidth = wall; g.strokeStyle = o.glow ? '#ffe9a8' : '#c9ecec'; g.stroke();
  // Neck and lip
  g.fillStyle = 'rgba(8,20,22,.72)'; g.fillRect(-w * 0.3, -body - neck * 0.5, w * 0.6, neck * 0.55);
  g.fillStyle = o.glow ? '#ffe9a8' : '#c9ecec'; rr(g, -w * 0.38, -H + neck * 0.12, w * 0.76, neck * 0.42, u); g.fill();
  if (o.lid) {
    const k = o.lid, y = -H + neck * 0.05 - (1 - k) * u * 0.7; g.globalAlpha = Math.min(1, k * 2);
    g.fillStyle = '#8d5a10'; rr(g, -w * 0.42, y - neck * 0.1, w * 0.84, neck * 0.72, u * 0.07); g.fill();
    g.fillStyle = '#f2b530'; rr(g, -w * 0.42, y - neck * 0.22, w * 0.84, neck * 0.62, u * 0.07); g.fill();
    g.fillStyle = '#ffe08a'; g.fillRect(-w * 0.32, y - neck * 0.1, w * 0.5, neck * 0.12); g.globalAlpha = 1;
  }
}
export function drawNut(g, u, y, c, spin = 0) {
  const w = u * 0.9, h = BOLT.cell * u * 0.94, hid = hidden(c), col = hid ? '#5b6076' : HUE[c], x = -w / 2, e = ((spin % 1) + 1) % 1;
  rr(g, x, y - h, w, h, h * 0.26); g.fillStyle = col; g.fill();
  g.save(); g.clip();
  const f = [e - 1, e, e + 1].map(k => -w * 0.27 + k * w * 0.54);
  g.fillStyle = shade(col, -0.24); g.fillRect(x, y - h, f[1] - x, h);
  g.fillStyle = shade(col, 0.22); g.fillRect(Math.max(x, f[1] + w * 0.54), y - h, w, h);
  g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(x, y - h, w, h * 0.16);
  g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x, y - h * 0.14, w, h * 0.14);
  g.restore();
  g.lineWidth = Math.max(1.5, u * 0.035); g.strokeStyle = INK; rr(g, x, y - h, w, h, h * 0.26); g.stroke();
  if (hid) label(g, '?', 0, y - h / 2, h * 0.66, '#c6cbe0', null); else if (S.settings.marks) mark(g, c, 0, y - h / 2, h * 0.72);
}
export function drawBolt(g, u, cap, cells, o = {}) {
  const H = tall('nut', cap) * u, b = BOLT.base * u, sw = u * 0.3, paint = o.paint ? HUE[o.paint] : null;
  const steel = paint || '#aeb7d6', dark = paint ? shade(paint, -0.4) : '#6a749c';
  rr(g, -sw / 2, -H, sw, H - b * 0.6, sw * 0.3); g.fillStyle = steel; g.fill(); g.lineWidth = Math.max(1.5, u * 0.035); g.strokeStyle = INK; g.stroke();
  g.save(); g.clip(); g.strokeStyle = dark; g.lineWidth = u * 0.045;
  for (let y = -H + u * 0.12; y < -b; y += u * 0.12) { g.beginPath(); g.moveTo(-sw, y + u * 0.05); g.lineTo(sw, y - u * 0.05); g.stroke(); }
  g.restore();
  rr(g, -u * 0.46, -b, u * 0.92, b * 0.86, b * 0.3); g.fillStyle = steel; g.fill(); g.lineWidth = Math.max(1.5, u * 0.035); g.strokeStyle = INK; g.stroke();
  g.fillStyle = dark; g.fillRect(-u * 0.4, -b * 0.42, u * 0.8, b * 0.18);
  [...cells].forEach((c, i) => drawNut(g, u, -b - i * BOLT.cell * u - (i >= cells.length - (o.up || 0) ? o.lift || 0 : 0), c));
  if (o.lid) { const y = -b - cells.length * BOLT.cell * u; g.globalAlpha = Math.min(1, o.lid * 2); g.fillStyle = '#f2b530'; g.beginPath(); g.arc(0, y - (1 - o.lid) * u * 0.6, u * 0.27, Math.PI, 0); g.closePath(); g.fill(); g.strokeStyle = INK; g.stroke(); g.globalAlpha = 1; }
}
function drawBag(g, u, H, c) {
  const w = u * 1.06, y = -H - u * 0.05, z = 7;
  g.beginPath(); g.moveTo(-w / 2, 0); g.lineTo(-w / 2, y + u * 0.1);
  for (let i = 0; i <= z; i++) g.lineTo(-w / 2 + (w * i) / z, y + (i % 2 ? 0 : u * 0.1));
  g.lineTo(w / 2, 0); g.closePath(); g.fillStyle = '#d9a96c'; g.fill(); g.lineWidth = u * 0.04; g.strokeStyle = '#6d4319'; g.stroke();
  g.fillStyle = 'rgba(109,67,25,.18)'; g.fillRect(w * 0.26, y + u * 0.1, w * 0.24, H - u * 0.07);
  g.strokeStyle = 'rgba(109,67,25,.45)'; g.lineWidth = u * 0.025; g.beginPath(); g.moveTo(-w / 2, y + u * 0.32); g.lineTo(w / 2, y + u * 0.32); g.stroke();
  const cy = -H * 0.46; g.beginPath(); g.arc(0, cy, u * 0.31, 0, 7); g.fillStyle = HUE[c]; g.fill(); g.lineWidth = u * 0.05; g.strokeStyle = '#fff6e6'; g.stroke();
  if (S.settings.marks) mark(g, c, 0, cy, u * 0.36);
}
function drawLock(g, u, H, n) {
  const y = -H * 0.5, w = u * 0.72, h = u * 0.6;
  g.lineWidth = u * 0.12; g.strokeStyle = '#dfe4f4'; g.beginPath(); g.arc(0, y - h * 0.42, u * 0.2, Math.PI, 0); g.stroke();
  rr(g, -w / 2, y - h * 0.4, w, h, u * 0.12); g.fillStyle = '#f2b530'; g.fill(); g.lineWidth = u * 0.045; g.strokeStyle = INK; g.stroke();
  label(g, String(n), 0, y - h * 0.4 + h / 2 + 1, u * 0.34, INK, null);
}

export class SortView extends Stage {
  load(L, saved) {
    this.L = L; this.mode = L.mode; this.cells = saved?.cells || L.cells.slice(); this.hist = saved?.hist || [];
    this.sel = -1; this.hint = null; this.v = L.V.map(() => ({ dx: 0, lift: 0, bag: 0 })); this.sync();
  }
  state() { return { L: this.L, cells: this.cells, hist: this.hist.slice(-80) }; }
  sync() { this.st = R.status(this.L, this.cells); this.show = this.cells.slice(); this.v.forEach((v, i) => { v.lid = this.st.done[i] ? 1 : 0; v.bag = this.st.covered[i] ? 1 : 0; v.minus = 0; v.plus = 0; v.pose = null; }); }
  layout() {
    const n = this.L.V.length, hs = this.L.V.map(v => tall(this.mode, v.cap)), gx = this.mode === 'pour' ? 0.2 : 0.16, gy = 0.42;
    let bestU = 0, bestR = 1;
    const split = r => { const out = []; let k = 0; for (let i = 0; i < r; i++) { const c = Math.ceil((n - k) / (r - i)); out.push([k, k + c]); k += c; } return out; };
    for (let r = 1; r <= Math.min(5, n); r++) {
      const rows = split(r), cols = Math.max(...rows.map(([a, b]) => b - a));
      const u = Math.min((this.W - 12) / (cols * (1 + gx) + gx), (this.H - 10) / rows.reduce((s, [a, b]) => s + Math.max(...hs.slice(a, b)) + gy, 0), 92);
      if (u > bestU + 0.5) { bestU = u; bestR = r; }
    }
    const u = (this.u = bestU), rows = split(bestR), tot = rows.reduce((s, [a, b]) => s + Math.max(...hs.slice(a, b)) + gy, 0) * u;
    let y = (this.H - tot) / 2; this.pos = []; this.hgt = hs.map(h => h * u);
    for (const [a, b] of rows) {
      const c = b - a, space = Math.min((this.W - c * u) / (c + 1), u * 0.62); y += (Math.max(...hs.slice(a, b)) + gy) * u;
      const x0 = (this.W - (c * u + (c - 1) * space)) / 2 + u / 2;
      for (let i = a; i < b; i++) this.pos[i] = { x: x0 + (i - a) * (u + space), y: y - gy * 0.12 * u };
    }
  }
  at(x, y) {
    let best = -1, bd = 1e9;
    this.pos.forEach((p, i) => { const dx = Math.abs(x - p.x) / (this.u * 0.72), my = p.y - this.hgt[i] / 2, dy = Math.abs(y - my) / (this.hgt[i] / 2 + this.u * 0.3), d = Math.max(dx, dy); if (d < 1 && d < bd) { bd = d; best = i; } });
    return best;
  }
  down(x, y) {
    const i = this.at(x, y);
    if (this.over) return;
    if (i < 0) return this.pick(-1);
    if (this.sel < 0) return this.trySelect(i);
    if (i === this.sel) return this.pick(-1);
    const n = R.canMove(this.L, this.cells, this.sel, i, this.st);
    if (n) return this.go(this.sel, i, n);
    if (this.st.done[this.sel] && !this.st.covered[i] && !this.st.locked[i] && !this.cells[i]) { this.api.toast('That bolt is too short, or painted another color'); return this.shake(i); }
    if (this.cells[i] && (!this.st.done[i] || R.canRehome(this.L, this.cells[i], i)) && !this.st.covered[i] && !this.st.locked[i]) return this.trySelect(i);
    this.refuse(i);
  }
  trySelect(i) {
    if (this.st.covered[i] || this.st.locked[i]) return this.refuse(i);
    if (!this.cells[i]) return this.shake(i);
    if (this.st.done[i] && !R.canRehome(this.L, this.cells[i], i)) {
      this.api.toast(`${cap(NAME[low(this.cells[i])[0]])} is finished`); return this.shake(i);
    }
    this.finish(t => t.who?.includes(i)); this.pick(i); this.api.sfx('tap');
  }
  refuse(i) {
    if (this.st.covered[i]) this.api.toast(`Finish ${NAME[this.L.V[i].cover]} to lift this bag`);
    else if (this.st.locked[i]) this.api.toast(`Opens after ${this.st.locked[i]} more finished ${this.st.locked[i] > 1 ? 'bolts' : 'bolt'}`);
    else if (this.sel >= 0 && this.L.V[i].paint && low(this.cells[this.sel]).slice(-1) !== this.L.V[i].paint) this.api.toast(`This bolt only takes ${NAME[this.L.V[i].paint]}`);
    this.shake(i);
  }
  shake(i) { this.api.sfx('no'); const v = this.v[i]; this.tween(260, k => { v.dx = Math.sin(k * 18) * (1 - k) * this.u * 0.09; }, () => { v.dx = 0; }, 0, ease.lin); }
  pick(i) {
    const old = this.sel; this.sel = i; const amt = this.u * (this.mode === 'pour' ? 0.24 : 0.32);
    if (old >= 0) { const v = this.v[old], a = v.lift; this.tween(120, k => { v.lift = a * (1 - k); }); }
    if (i >= 0) { const v = this.v[i]; this.tween(150, k => { v.lift = amt * k; }, null, 0, ease.back); }
  }
  go(a, b, n) {
    this.finish(t => t.who && (t.who.includes(a) || t.who.includes(b))); this.finish(t => !t.who);
    this.hint = null; this.pulse = false;
    const before = this.cells, was = this.st, c = low(before[a]).slice(-1);
    this.hist.push(before); this.cells = R.move(this.L, before, a, b, n); this.st = R.status(this.L, this.cells); this.sel = -1;
    this.v[a].lid = 0;
    this.api.moved();
    const land = () => {
      this.show[a] = this.cells[a]; this.show[b] = this.cells[b]; const va = this.v[a], vb = this.v[b];
      va.minus = 0; vb.plus = 0; va.pose = null; va.lift = 0; va.fly = null;
      const big = this.mode === 'pour' && !this.st.done[b] && this.cells[b].length === this.L.V[b].cap && R.topRun(low(this.cells[b])) === this.L.V[b].cap;
      if (big && !this.over) this.api.toast(`${cap(NAME[c])} has ${this.L.need[c]} layers, so this jar stays open`);
      if (this.st.done[b] && !was.done[b]) {
        this.api.sfx('done'); this.burst(this.pos[b].x, this.pos[b].y - this.hgt[b] * 0.6, HUE[c], 22);
        this.tween(320, k => { vb.lid = k; }, () => { vb.lid = 1; }, 0, ease.back);
        this.L.V.forEach((v, i) => { if (was.covered[i] && !this.st.covered[i]) this.tween(520, k => { this.v[i].bag = 1 - k; }, () => { this.v[i].bag = 0; }, 160); });
      }
      if (R.isWon(this.L, this.cells) && !this.over) { this.over = true; this.api.won(); } else if (!R.moves(this.L, this.cells).length) this.api.stuck();
    };
    if (this.mode === 'pour') this.pour(a, b, n, c, land); else this.fly(a, b, n, before[a], land);
  }
  pour(a, b, n, c, land) {
    const u = this.u, A = this.pos[a], B = this.pos[b], va = this.v[a], vb = this.v[b], w = u * 0.92, Ha = this.hgt[a], Hb = this.hgt[b];
    const dir = B.x > this.W / 2 ? 1 : -1, lift = va.lift, from = { x: A.x + (dir * w * 0.38), y: A.y - Ha - lift }, to = { x: B.x - dir * u * 0.04, y: B.y - Hb - u * 0.24 };
    const full = this.show[a].length, cu = JAR.cell * u;
    const tilt = m => { const h = JAR.base * u + (full - m) * cu; return dir * Math.min(1.4, Math.atan(((Ha - 0.3 * u - h) * 2) / w) + 0.05); };
    const T1 = 210, T2 = 110 * n + 60, T3 = 190, T = T1 + T2 + T3;
    this.api.sfx('pour', n);
    const t = this.tween(T, k => {
      const ms = k * T;
      if (ms < T1) { const e = ease.io(ms / T1); va.pose = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e - Math.sin(e * 3.14) * u * 0.2, r: tilt(0) * e * e, dir }; }
      else if (ms < T1 + T2) { const e = (ms - T1) / T2; va.minus = n * e; vb.plus = n * e; vb.plusC = c; va.pose = { x: to.x, y: to.y, r: tilt(n * e), dir, stream: c }; }
      else { const e = ease.io((ms - T1 - T2) / T3); va.minus = n; vb.plus = n; vb.plusC = c; va.pose = { x: to.x + (from.x - to.x) * e, y: to.y + (A.y - Ha - to.y) * e, r: tilt(n) * (1 - e) ** 2, dir }; }
    }, land, 0, ease.lin);
    t.who = [a, b]; this.top = a;
  }
  fly(a, b, n, src, land) {
    const u = this.u, A = this.pos[a], B = this.pos[b], va = this.v[a], cu = BOLT.cell * u, base = BOLT.base * u, seg = 85, one = 400, T = one + (n - 1) * seg;
    const have = this.show[b].length, lift = va.lift; this.api.sfx('nut', n);
    this.show[a] = src.slice(0, -n);
    const nuts = [...src.slice(-n)].reverse().map((c, i) => ({ c, y0: A.y - base - (src.length - 1 - i) * cu - lift, y1: B.y - base - (have + i) * cu, i }));
    const ya = A.y - this.hgt[a] - u * 0.35, yb = B.y - this.hgt[b] - u * 0.35;
    const t = this.tween(T, k => {
      va.fly = nuts.map(q => {
        const p = Math.max(0, Math.min(1, (k * T - q.i * seg) / one));
        let x, y;
        if (p < 0.3) { x = A.x; y = q.y0 + (ya - q.y0) * ease.io(p / 0.3); }
        else if (p < 0.65) { const e = (p - 0.3) / 0.35; x = A.x + (B.x - A.x) * ease.io(e); y = ya + (yb - ya) * e - Math.sin(e * 3.14) * u * 0.3; }
        else { x = B.x; y = yb + (q.y1 - yb) * ease.out((p - 0.65) / 0.35); }
        return { x, y, c: q.c, s: p < 0.3 || p > 0.65 ? p * 5 : 0 };
      });
    }, land, 0, ease.lin);
    t.who = [a, b];
  }
  undo() { if (!this.hist.length) return false; this.finish(); this.pick(-1); this.finish(); this.cells = this.hist.pop(); while (this.cells.length < this.L.V.length) this.cells.push(''); this.sync(); this.paint(0); return true; }
  addExtra() {
    this.finish(); this.L.V.push({ cap: this.mode === 'pour' ? 4 : 3, extra: true }); this.cells = [...this.cells, '']; this.hist = this.hist.map(h => [...h, '']);
    this.v.push({ dx: 0, lift: 0, bag: 0 }); this.sync(); this.layout(); this.paint(0);
    const p = this.pos[this.pos.length - 1]; this.burst(p.x, p.y - this.u, '#ffe08a', 18);
  }
  setCells(c) { this.finish(); this.hist.push(this.cells); this.cells = c; this.pick(-1); this.sync(); const v = this.v; this.tween(420, k => { v.forEach(q => { q.dx = Math.sin(k * 22) * (1 - k) * this.u * 0.12; }); }, () => v.forEach(q => { q.dx = 0; }), 0, ease.lin); }
  setHint(m) { this.pick(-1); this.hint = m; this.pulse = true; this.kick(); }
  draw(g, t) {
    const u = this.u, pour = this.mode === 'pour', order = this.pos.map((_, i) => i).sort((a, b) => (this.v[a].pose ? 1 : 0) - (this.v[b].pose ? 1 : 0));
    for (const i of order) {
      const p = this.pos[i], v = this.v[i], V = this.L.V[i], covered = V.cover && v.bag > 0, H = this.hgt[i];
      const hinted = this.hint && (this.hint[0] === i || this.hint[1] === i), beat = hinted ? 0.5 + 0.5 * Math.sin(t / 160) : 0;
      if (!v.pose) { g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(p.x, p.y + 1, u * 0.5, u * 0.09, 0, 0, 7); g.fill(); }
      if (v.pose?.stream) {
        const b = this.pos.findIndex((_, j) => this.v[j].plus > 0 && j !== i), q = this.pos[b];
        if (q) { const top = JAR.base * u + (this.show[b].length + this.v[b].plus) * JAR.cell * u; g.fillStyle = HUE[v.pose.stream]; rr(g, v.pose.x - u * 0.05, v.pose.y, u * 0.12, q.y - top - v.pose.y + 2, u * 0.05); g.fill(); }
      }
      g.save();
      if (v.pose) { g.translate(v.pose.x, v.pose.y); g.rotate(v.pose.r); g.translate(-v.pose.dir * u * 0.92 * 0.38, H); }
      else g.translate(p.x + v.dx, p.y - (pour ? v.lift + (hinted && this.hint[0] === i ? beat * u * 0.16 : 0) : 0));
      if (covered && v.bag === 1) { drawBag(g, u, H, V.cover); g.restore(); continue; }
      if (this.st.locked[i]) g.globalAlpha = 0.45;
      if (pour) drawJar(g, u, V.cap, this.show[i], { rot: v.pose ? v.pose.r : 0, minus: v.minus, plus: v.plus, plusC: v.plusC, lid: this.sel === i ? 0 : v.lid, glow: hinted || this.sel === i });
      else { const s = this.show[i]; drawBolt(g, u, V.cap, s, { paint: V.paint, up: this.sel === i || (hinted && this.hint[0] === i) ? R.topRun(s) : v.lift > 0 ? R.topRun(s) : 0, lift: v.lift + (hinted && this.hint[0] === i ? beat * u * 0.3 : 0), lid: this.sel === i ? 0 : v.lid }); }
      g.globalAlpha = 1;
      if (this.st.locked[i]) drawLock(g, u, H, this.st.locked[i]);
      if (covered) { g.globalAlpha = v.bag; g.translate(0, -(1 - v.bag) * u * 1.6); drawBag(g, u, H, V.cover); g.globalAlpha = 1; }
      g.restore();
      if (hinted && this.hint[1] === i) { const y = p.y - H - u * (0.3 + beat * 0.18); g.fillStyle = '#ffe08a'; g.beginPath(); g.moveTo(p.x, y + u * 0.2); g.lineTo(p.x - u * 0.2, y - u * 0.04); g.lineTo(p.x + u * 0.2, y - u * 0.04); g.closePath(); g.fill(); }
    }
    for (const v of this.v) if (v.fly) for (const q of v.fly) { g.save(); g.translate(q.x, 0); drawNut(g, u, q.y, q.c, q.s); g.restore(); }
  }
}
