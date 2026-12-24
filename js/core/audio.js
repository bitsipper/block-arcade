// Small synthesised sounds. No audio files to download.
import { S } from './store.js';
let ac, out;
export function wake() {
  if (!S.settings.sound) return;
  try {
    if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = 0.35; out.connect(ac.destination); }
    if (ac.state !== 'running') ac.resume();
  } catch { /* no sound available */ }
}
function tone(f, d, { type = 'sine', to = f, v = 0.5, at = 0 } = {}) {
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.02);
}
function noise(d, { f = 1200, q = 1, v = 0.3, at = 0 } = {}) {
  const t = ac.currentTime + at, n = Math.floor(ac.sampleRate * d), b = ac.createBuffer(1, n, ac.sampleRate), x = b.getChannelData(0);
  for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = b; fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = q; g.gain.value = v;
  s.connect(fl); fl.connect(g); g.connect(out); s.start(t);
}
const FX = {
  tap: () => tone(520, 0.07, { to: 660, v: 0.25 }),
  no: () => tone(190, 0.14, { to: 130, type: 'triangle', v: 0.5 }),
  pour: n => { for (let i = 0; i < n * 2; i++) tone(260 + i * 45 + Math.random() * 40, 0.09, { to: 420 + i * 50, v: 0.22, at: 0.2 + i * 0.06 }); },
  nut: n => { for (let i = 0; i < n; i++) { noise(0.05, { f: 3200, q: 6, v: 0.5, at: 0.3 + i * 0.09 }); tone(880 + i * 60, 0.08, { type: 'triangle', v: 0.16, at: 0.3 + i * 0.09 }); } },
  done: () => [523, 659, 784].forEach((f, i) => tone(f, 0.22, { type: 'triangle', v: 0.35, at: i * 0.07 })),
  drop: () => { noise(0.06, { f: 500, v: 0.6 }); tone(170, 0.09, { to: 110, v: 0.5 }); },
  out: () => { noise(0.16, { f: 900, v: 0.5 }); tone(330, 0.2, { to: 720, type: 'triangle', v: 0.35 }); },
  clear: k => { for (let i = 0; i < 3 + k; i++) tone(440 * 2 ** (([0, 4, 7, 12, 16, 19, 24][i] || 24) / 12), 0.2, { type: 'triangle', v: 0.3, at: i * 0.05 }); },
  smash: () => { noise(0.22, { f: 700, v: 0.9 }); tone(120, 0.2, { to: 50, v: 0.7 }); },
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.35, { type: 'triangle', v: 0.34, at: i * 0.09 })),
  coin: () => { tone(988, 0.07, { type: 'square', v: 0.12 }); tone(1319, 0.2, { type: 'square', v: 0.12, at: 0.07 }); },
};
export function sfx(name, arg) { if (S.settings.sound && ac && ac.state === 'running') try { FX[name](arg); } catch { /* ignore */ } }
