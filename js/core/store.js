// Everything the player owns, kept on this device.
const KEY = 'block-arcade-v1';
const fresh = () => ({
  v: 1, coins: 120,
  items: { undo: 5, hint: 2, shuffle: 1, extra: 1, hammer: 1, swap: 1, freeze: 2 },
  games: { pour: { n: 1, stars: {} }, slide: { n: 1, stars: {} }, fit: { n: 1, stars: {} }, nut: { n: 1, stars: {} } },
  chest: 0, chests: 0, gift: '', cleared: 0, seen: {}, settings: { sound: true, marks: false },
});
const merge = (a, b) => { for (const k in b) { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object') merge(a[k], b[k]); else a[k] = b[k]; } return a; };
export let S = fresh();
export let persistent = true;
let saved = null;
export const onSave = f => { saved = f; };
export function replace(d) { S = merge(fresh(), JSON.parse(JSON.stringify(d))); write(); }
export function load() {
  try { const t = localStorage.getItem(KEY); if (t) S = merge(fresh(), JSON.parse(t)); } catch { persistent = false; }
  navigator.storage?.persist?.().catch(() => {});
}
export function save() { write(); saved?.(); }
function write() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); persistent = true; } catch { persistent = false; }
}
export function backup() {
  const c = JSON.parse(JSON.stringify(S));
  for (const g in c.games) delete c.games[g].cur;
  return btoa(unescape(encodeURIComponent(JSON.stringify(c))));
}
export function restore(code) {
  try {
    const d = JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
    if (d.v !== 1 || typeof d.coins !== 'number' || !d.games?.pour) return false;
    S = merge(fresh(), d); save(); return true;
  } catch { return false; }
}
export function reset() { S = fresh(); save(); }
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
