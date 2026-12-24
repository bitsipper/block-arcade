// Shared canvas plumbing: sizing, tweens, particles, and the palette every game draws with.
export const INK = '#1b120c';
export const HUE = {
  a: '#e6323a', b: '#ff8a1c', c: '#ffd52e', d: '#a4d930', e: '#1c9c5b', f: '#35d3c9',
  g: '#2b7df2', h: '#8a4be0', i: '#ff84c1', j: '#a5633a', k: '#f6f1e6', l: '#7f93ab',
};
export const NAME = { a: 'red', b: 'orange', c: 'yellow', d: 'lime', e: 'green', f: 'aqua', g: 'blue', h: 'purple', i: 'pink', j: 'brown', k: 'white', l: 'gray' };
const MARK = { a: '●', b: '■', c: '▲', d: '◆', e: '✚', f: '★', g: '○', h: '▬', i: '♠', j: '⬢', k: '≡', l: '∴' };
export function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
export function rr(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
export function mark(g, c, x, y, size) {
  g.save(); g.font = `700 ${size}px Figtree, system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(20,12,8,.62)'; g.fillText((MARK[c] || '●') + '\uFE0E', x, y); g.restore();
}
export function label(g, t, x, y, size, fill = '#fff', stroke = INK) {
  g.save(); g.font = `400 ${size}px "Dela Gothic One", system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  if (stroke) { g.lineWidth = size * 0.22; g.strokeStyle = stroke; g.strokeText(t, x, y); }
  g.fillStyle = fill; g.fillText(t, x, y); g.restore();
}
export const ease = { out: t => 1 - (1 - t) ** 3, io: t => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2), lin: t => t, back: t => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2 };
const calm = matchMedia('(prefers-reduced-motion: reduce)');

export class Stage {
  constructor(canvas, api) {
    this.cv = canvas; this.g = canvas.getContext('2d'); this.api = api;
    this.tw = []; this.bits = []; this.raf = 0; this.dead = false; this.arm = null;
    this.on = {};
    const pt = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    this.on.pointerdown = e => { if (this.pid != null) return; e.preventDefault(); this.pid = e.pointerId; try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic */ } this.down(...pt(e), e); };
    this.on.pointermove = e => { if (e.pointerId === this.pid) this.drag(...pt(e), e); };
    this.on.pointerup = e => { if (e.pointerId === this.pid) { this.pid = null; this.up(...pt(e)); } };
    this.on.pointercancel = e => { if (e.pointerId === this.pid) { this.pid = null; this.cancel(); } };
    for (const k in this.on) canvas.addEventListener(k, this.on[k]);
  }
  destroy() { this.dead = true; cancelAnimationFrame(this.raf); for (const k in this.on) this.cv.removeEventListener(k, this.on[k]); }
  down() {} drag() {} up() {} cancel() {}
  resize(w, h) {
    if (w < 10 || h < 10) return;
    const d = Math.min(3, window.devicePixelRatio || 1);
    this.W = w; this.H = h; this.cv.width = Math.round(w * d); this.cv.height = Math.round(h * d);
    this.cv.style.width = w + 'px'; this.cv.style.height = h + 'px'; this.d = d;
    if (this.pid != null) { this.pid = null; this.cancel(); }
    this.layout(); this.paint(performance.now());
  }
  tween(ms, fn, done, delay = 0, e = ease.io) {
    if (calm.matches) ms = Math.min(ms, 80);
    const t = { t0: performance.now() + delay, ms, fn, done, e }; this.tw.push(t); this.kick(); return t;
  }
  finish(filter = () => true) {
    const now = this.tw.filter(filter); this.tw = this.tw.filter(t => !now.includes(t));
    for (const t of now) { t.fn(1); t.done?.(); }
  }
  burst(x, y, col, n = 14, v = 1) {
    if (calm.matches) return;
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = (60 + Math.random() * 190) * v; this.bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 90 * v, r: 2 + Math.random() * 4, c: col, life: 0.5 + Math.random() * 0.4, t: 0, q: Math.random() * 6 }); }
    this.kick();
  }
  kick() { if (!this.raf && !this.dead) { this.last = performance.now(); this.raf = requestAnimationFrame(t => this.tick(t)); } }
  tick(t) {
    this.raf = 0; if (this.dead) return;
    const dt = Math.min(0.05, (t - this.last) / 1000); this.last = t;
    const live = this.tw; this.tw = []; const ended = [];
    for (const w of live) {
      const k = Math.max(0, Math.min(1, (t - w.t0) / w.ms));
      if (t >= w.t0) w.fn(w.e(k));
      if (k >= 1) ended.push(w); else this.tw.push(w);
    }
    for (const w of ended) w.done?.();
    this.bits = this.bits.filter(b => { b.t += dt; b.vy += 620 * dt; b.x += b.vx * dt; b.y += b.vy * dt; return b.t < b.life; });
    this.paint(t);
    if (this.tw.length || this.bits.length || this.pulse) this.raf = requestAnimationFrame(u => this.tick(u));
  }
  paint(t) {
    if (!this.W) return;
    const g = this.g; g.setTransform(this.d, 0, 0, this.d, 0, 0); g.clearRect(0, 0, this.W, this.H);
    this.draw(g, t);
    for (const b of this.bits) { g.save(); g.globalAlpha = 1 - b.t / b.life; g.translate(b.x, b.y); g.rotate(b.q + b.t * 6); g.fillStyle = b.c; g.fillRect(-b.r, -b.r * 0.7, b.r * 2, b.r * 1.4); g.restore(); }
  }
}
