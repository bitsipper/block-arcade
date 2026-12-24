// Copies progress to a small database so losing the phone doesn't mean losing the game.
// The phone always keeps its own save. The cloud copy is found by a secret save code, with no account.
// The key below is a public one: it can only call cloud_load and cloud_save (see db/cloud_saves.sql).
import * as store from './store.js';

const API = 'https://refmpbwkewvtdofwxxpy.supabase.co/rest/v1/rpc/';
const KEY = 'sb_publishable_ZX2ImeHYSheH0Lyr9sU6sg_wkkki-Hh';
const META = 'block-arcade-cloud';
const blank = () => ({ on: true, code: '', rev: 0, dirty: false, ok: 0, since: 0, shown: false, copied: false });
export let C = blank();
let hooks = {}, busy = null, timer = 0;
const put = () => { try { localStorage.setItem(META, JSON.stringify(C)); } catch { /* store.persistent already reports this */ } hooks.status?.(); };

const ABC = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // 32 characters, nothing that looks alike
export const tidy = t => t.toUpperCase().replace(/[^A-Z0-9]/g, '');
const group = t => tidy(t).match(/.{1,4}/g)?.join('-') || '';
const makeCode = () => group([...crypto.getRandomValues(new Uint8Array(20))].map(b => ABC[b & 31]).join(''));

function payload() {
  const d = JSON.parse(JSON.stringify(store.S));
  for (const g of Object.values(d.games)) if (g.cur?.state?.hist) g.cur.state.hist = g.cur.state.hist.slice(-10);
  return d;
}
async function call(fn, args, keepalive = false) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 12000);
  try {
    const r = await fetch(API + fn, { method: 'POST', keepalive, signal: stop.signal, headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
    if (!r.ok) throw new Error('http ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}
// Two devices moved on separately: take the one with more levels cleared, then keep the best of both for levels and stars.
export function merge(mine, theirs) {
  const out = JSON.parse(JSON.stringify(theirs.cleared > mine.cleared ? theirs : mine));
  for (const g in out.games) {
    const a = mine.games[g], b = theirs.games?.[g] || { n: 1, stars: {} }, o = out.games[g];
    o.n = Math.max(a.n, b.n); o.stars = { ...a.stars };
    for (const k in b.stars) o.stars[k] = Math.max(o.stars[k] || 0, b.stars[k]);
    o.cur = [a, b].find(x => x.cur && x.cur.n === o.n)?.cur || null;
  }
  out.settings = mine.settings;
  return out;
}
// Bring in a cloud copy. Returns true when the result still has to be uploaded.
function take(remote, rev) {
  const mix = C.dirty && store.S.cleared > 0;
  store.replace(mix ? merge(store.S, remote) : remote);
  C.rev = rev; C.dirty = mix; hooks.changed?.(mix);
  return mix;
}
async function run(pull) {
  if (!C.on) return;
  if (!C.code) { if (!store.S.cleared) return; C.code = makeCode(); C.dirty = true; C.since = Date.now(); put(); }
  const code = C.code, gone = () => C.code !== code || !C.on;
  if (pull && C.rev) {
    const r = await call('cloud_load', { code }); if (gone()) return;
    if (r.error) throw new Error(r.error);
    if (r.rev && r.rev !== C.rev) take(r.data, r.rev);
    C.ok = Date.now(); put();
  }
  for (let i = 0; i < 4 && C.dirty; i++) {
    const data = payload(), sent = JSON.stringify(data);
    const r = await call('cloud_save', { code, data, base_rev: C.rev }); if (gone()) return;
    if (r.error) throw new Error(r.error);
    if (r.conflict) take(r.data, r.rev);
    else { C.rev = r.rev; C.ok = Date.now(); C.dirty = JSON.stringify(payload()) !== sent; if (!C.dirty) C.since = 0; put(); if (C.dirty) return later(); }
  }
  put();
}
// One sync at a time. Failures are quiet here: the phone still has everything, and status() reports them.
export function sync(pull = false) {
  clearTimeout(timer); timer = 0;
  if (!busy) busy = run(pull).then(() => true, () => false).finally(() => { busy = null; hooks.status?.(); });
  return busy;
}
const later = (ms = 15000) => { if (!timer) timer = setTimeout(() => sync(), ms); };
export function mark() {
  if (!C.on || (!C.code && !store.S.cleared)) return;
  if (!C.dirty) { C.dirty = true; C.since = Date.now(); put(); }
  later();
}
// Leaving the app: send what we have without waiting for an answer.
export function flush() {
  if (!C.on || !C.code || !C.dirty || busy) return;
  const body = { code: C.code, data: payload(), base_rev: C.rev };
  call('cloud_save', body, JSON.stringify(body).length < 60000).catch(() => {});
}
export function start(h) {
  hooks = h;
  try { C = { ...blank(), ...JSON.parse(localStorage.getItem(META) || '{}') }; } catch { C = blank(); }
  store.onSave(mark); sync(true);
}
export const seen = k => { C[k] = true; put(); };
export function toggle() { C.on = !C.on; if (C.on) { C.dirty = true; C.since = Date.now(); } put(); return C.on ? sync(true) : Promise.resolve(true); }
export function detach() { clearTimeout(timer); timer = 0; const on = C.on; C = { ...blank(), on }; put(); }
// Move onto a code from another phone. Returns 'ok', 'missing', 'bad' or 'offline'.
export async function join(text) {
  const code = group(text); if (tidy(code).length !== 20) return 'bad';
  let r; try { r = await call('cloud_load', { code }); } catch { return 'offline'; }
  if (r.error) return 'bad'; if (r.missing) return 'missing';
  Object.assign(C, { on: true, code, rev: r.rev, dirty: store.S.cleared > 0, shown: true, copied: true, ok: Date.now(), since: 0 });
  take(r.data, r.rev); put(); if (C.dirty) sync();
  return 'ok';
}
const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} hr ago` : `on ${new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`; };
export const overdue = () => C.on && !!C.code && C.dirty && C.since > 0 && Date.now() - C.since > 3 * 864e5;
export function status() {
  if (!C.on) return 'Off. Progress is only on this phone';
  if (!C.code) return 'Starts after your first cleared level';
  if (overdue()) return `Not working since ${ago(C.since).replace('on ', '')}. Progress is only on this phone`;
  if (!C.ok) return 'Waiting for a connection';
  return C.dirty ? `Newest moves waiting. Last saved ${ago(C.ok)}` : `Saved ${ago(C.ok)}`;
}
export const nudge = () => overdue() || (C.on && C.rev > 0 && !C.copied);
