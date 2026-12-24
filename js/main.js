import * as store from './core/store.js';
import * as cloud from './core/cloud.js';
import { PAY, ITEMS, PACK, packPrice, BUNDLE, fastBonus, tidyLimit } from './core/economy.js';
import { sfx, wake } from './core/audio.js';
import { tierOf } from './core/rng.js';
import { best as fitHint } from './core/fit.js';
import { I } from './icons.js';
import { SortView, drawJar, drawNut, drawBolt } from './games/sortview.js';
import { SlideView, drawBlock } from './games/slideview.js';
import { FitView, drawTile, drawGem } from './games/fitview.js';

const $ = id => document.getElementById(id);
const coin = n => `${I.coin}<span>${n < 10000 ? n.toLocaleString('en-US') : (Math.floor(n / 100) / 10).toLocaleString('en-US') + 'k'}</span>`;
export const GAMES = {
  pour: { name: 'Water Sort', View: SortView, dock: ['undo', 'hint', 'shuffle', 'extra', 'freeze'], ground: '#0a4f53', unit: 'jar',
    how: 'Tap a jar, then tap where to pour it. Colors only pour onto the same color or into an empty jar. Fill each jar with one color.' },
  slide: { name: 'Slide Out', View: SlideView, dock: ['hint', 'hammer', 'freeze'], ground: '#c97f0a',
    how: 'Drag blocks around the board. Push each one out through a gate of its own color that is wide enough.' },
  fit: { name: 'Block Fit', View: FitView, dock: ['undo', 'hint', 'swap', 'hammer', 'freeze'], ground: '#a92f16',
    how: 'Drag shapes onto the board. Fill a whole row or column to clear it, and collect what the level asks for.' },
  nut: { name: 'Nut Sort', View: SortView, dock: ['undo', 'hint', 'shuffle', 'extra', 'freeze'], ground: '#22398f', unit: 'bolt',
    how: 'Get every nut of a color onto one bolt. Colors come in different amounts, so big groups need the tall bolts.' },
};
const TIER = ['', 'Hard', 'Super hard'];
const maxPay = t => PAY[t].base + PAY[t].fast + PAY[t].tidy;
const badge = t => (t ? ` <em class="t${t}">${TIER[t]}</em>` : '');

/* ---------- Level factory ---------- */
// Two workers: one builds levels ahead of time, the other answers hints and shuffles right away.
const pool = {}, waits = new Map(), cache = new Map(); let jobId = 0;
function job(name, args) {
  const local = () => import('./core/jobs.js').then(m => m.run(name, args)), lane = name === 'level' ? 'build' : 'ask';
  if (pool[lane] === undefined) {
    try {
      const w = pool[lane] = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
      w.onmessage = e => { const q = waits.get(e.data.id); waits.delete(e.data.id); if (q) e.data.err ? q.no(e.data.err) : q.ok(e.data.ok); };
      w.onerror = () => { pool[lane] = null; for (const [id, q] of waits) if (q.lane === lane) { waits.delete(id); q.local().then(q.ok, q.no); } };
    } catch { pool[lane] = null; }
  }
  if (!pool[lane]) return local();
  return new Promise((ok, no) => { const id = ++jobId; waits.set(id, { ok, no, local, lane }); pool[lane].postMessage({ id, job: name, args }); });
}
function level(game, n) {
  const k = game + n; if (!cache.has(k)) cache.set(k, job('level', { game, n }));
  return cache.get(k).then(L => JSON.parse(JSON.stringify(L)));
}
// Restarting deals a new layout in the games you can get stuck in. One is kept ready so it's instant.
const REMIX = ['pour', 'nut', 'fit'], spares = new Map();
function spare(game, n, base) {
  const k = game + n; if (!spares.has(k)) spares.set(k, job('remix', { game, n, base, seed: Date.now().toString(36) + Math.random().toString(36).slice(2, 6) }));
  return spares.get(k);
}
const prepare = () => { for (const g in GAMES) { const n = store.S.games[g].n; if (!store.S.games[g].cur) level(g, n); level(g, n + 1); } };

/* ---------- Small UI helpers ---------- */
let toastT;
function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 2300); }
const hush = () => $('toast').classList.remove('on');
let onClose = null;
function sheet(html, { close = true, after } = {}) {
  onClose = after || null;
  $('sheet').innerHTML = (close ? `<button class="x" data-do="close" aria-label="Close">${I.x}</button>` : '') + html;
  $('sheet').scrollTop = 0; $('veil').hidden = false; $('veil').dataset.close = close ? '1' : '';
  $('sheet').style.animation = 'none'; void $('sheet').offsetWidth; $('sheet').style.animation = '';
}
function closeSheet() { $('veil').hidden = true; const f = onClose; onClose = null; f?.(); }
function refreshCoins() { for (const id of ['b-shop', 'g-coins']) $(id).innerHTML = coin(store.S.coins); }

/* ---------- Home ---------- */
function ground(c) { document.documentElement.style.setProperty('--ground', c); document.querySelector('meta[name=theme-color]').content = c; }
const ART = {
  pour(g, w, h) {
    const u = Math.min(w * 0.33, h * 0.25); const at = (x, y, r, f) => { g.save(); g.translate(x, y); g.rotate(r); f(); g.restore(); };
    at(w * 0.2, h * 0.98, 0, () => drawJar(g, u, 4, 'gga')); at(w * 0.8, h * 0.98, 0, () => drawJar(g, u, 4, 'iiii', { lid: 1 })); at(w * 0.5, h * 0.98, 0, () => drawJar(g, u, 4, 'ccb'));
  },
  slide(g, w, h) {
    const c = Math.min(w / 4.3, h / 5.4), b = (cells, k, x, y, o) => { const W = Math.max(...cells.map(q => q[0])) + 1, H = Math.max(...cells.map(q => q[1])) + 1; g.save(); g.translate(w / 2 + x * c, h - 0.35 * c + y * c); drawBlock(g, { cells, c: k, w: W, h: H, ...o }, c); g.restore(); };
    b([[0, 0], [0, 1], [1, 1]], 'g', -2, -2); b([[0, 0], [1, 0]], 'a', -1, -2); b([[0, 0], [0, 1]], 'e', 1, -3, { axis: 'v' }); b([[0, 0]], 'k', 0, -1); b([[0, 0]], 'h', 1, -1);
  },
  fit(g, w, h) {
    const c = Math.min(w / 4.6, h / 5.6), T = (x, y, v) => drawTile(g, w / 2 + x * c, h - 0.35 * c + y * c, c, v);
    [[-2, -1, 4], [-1, -1, 4], [0, -1, 4], [1, -1, 2 + 16], [-2, -2, 7], [-1, -2, 7 + 32], [1, -2, 2], [-2, -3, 7]].forEach(q => T(...q));
  },
  nut(g, w, h) {
    const u = Math.min(w * 0.33, h * 0.27);
    [[0.2, 'gab', 5], [0.5, 'cccc', 4, 1], [0.8, 'eie', 5]].forEach(([x, s, cap, lid]) => { g.save(); g.translate(w * x, h * 0.965); drawBolt(g, u, cap, s, { lid }); g.restore(); });
  },
};
function drawHome() {
  if ($('home').hidden) return;
  for (const g in GAMES) {
    const el = document.querySelector(`.cab.${g}`), cv = el.querySelector('canvas'), r = cv.getBoundingClientRect(), d = Math.min(3, devicePixelRatio || 1);
    if (r.width < 10) continue;
    cv.width = r.width * d; cv.height = r.height * d; const x = cv.getContext('2d'); x.scale(d, d); if (r.height < 190) { x.translate(r.width * 0.5, 0); ART[g](x, r.width * 0.49, r.height); } else ART[g](x, r.width, r.height);
    const n = store.S.games[g].n;
    el.querySelector('span').innerHTML = `Level ${n}${badge(tierOf(n))}`;
  }
}
function goHome() {
  if (view) { keep(); view.destroy(); view = null; }
  hush(); cur = null; $('game').hidden = true; $('home').hidden = false; ground('#1b120c');
  $('b-gift').hidden = store.S.gift === store.today(); refreshCoins(); drawHome(); prepare(); if (booted) { cloud.sync().then(offerCode); refresh(); }
}

/* ---------- Playing ---------- */
let view = null, cur = null, ticket = 0;
async function play(game, n = store.S.games[game].n, freshStart = false, base = 0) {
  const G = GAMES[game], my = ++ticket; if (view) { view.destroy(); view = null; }
  hush(); $('home').hidden = true; $('game').hidden = false; ground(G.ground);
  // A new canvas drops any old listeners and pixels.
  const old = $('cv'), cv = old.cloneNode(); old.replaceWith(cv);
  $('g-name').textContent = G.name; $('g-lvl').textContent = `Level ${n}`; $('g-info').textContent = ''; $('g-bonus').innerHTML = ''; $('load').classList.add('on');
  const saved = store.S.games[game].cur, use = !freshStart && saved && saved.n === n && saved.state?.L ? saved : null;
  let L;
  try {
    if (use) L = use.state.L;
    else if (freshStart && base) { L = await spare(game, n, base).catch(() => null); spares.delete(game + n); L = L || await level(game, n); }
    else L = await level(game, n);
  } catch { cache.delete(game + n); toast('That level failed to build. Try again.'); return goHome(); }
  if (my !== ticket) return;
  $('load').classList.remove('on');
  cur = { game, n, L, moves: use?.moves || 0, t: use?.t || 0, frozen: use?.frozen || false, free: use?.free ?? 3, extras: use?.extras || 0, running: (use?.moves || 0) > 0, replay: n < store.S.games[game].n };
  view = new G.View(cv, api); view.load(L, use?.state); fitStage();
  $('g-lvl').innerHTML = `Level ${n}${badge(L.tier)}`;
  if (L.tier && !use) splash(L.tier, cur.replay);
  info(); dock(); bonus(); refreshCoins(); keep();
  if (!cur.replay) level(game, n + 1);
  if (REMIX.includes(game)) spare(game, n, L.base || L.par).catch(() => spares.delete(game + n));
}
// Announce a hard level. It never blocks a tap.
function splash(t, replay) {
  const e = document.createElement('div'); e.className = 'splash t' + t; e.innerHTML = `<b>${TIER[t]} level</b>${replay ? '' : `<span>Pays up to ${maxPay(t)} coins</span>`}`;
  $('stage').append(e); setTimeout(() => e.remove(), 1900);
}
const api = {
  sfx, toast,
  moved() { cur.moves++; cur.running = true; info(); dock(); keep(); },
  changed() { info(); dock(); keep(); },
  used(id) { spend(id); dock(); $('g-info').classList.remove('hot'); info(); keep(); },
  won() { const c = cur; cur.running = false; cur.won = true; info(); setTimeout(() => { if (cur === c) win(); }, 620); },
  stuck() { stuck(); },
};
function keep() {
  if (!cur || !view) return; const g = store.S.games[cur.game];
  if (cur.won) return;
  if (cur.replay) return;
  g.cur = { n: cur.n, state: view.state(), moves: cur.moves, t: cur.t, frozen: cur.frozen, free: cur.free, extras: cur.extras }; store.save();
}
const TIPS = [
  ['pour', L => L.n === 1, 'Tap a jar, then tap another to pour'],
  ['pour', L => /[A-Z]/.test(L.cells.join('')), 'Cloudy layers show their color once they reach the top'],
  ['pour', L => L.V.some(v => v.cover), 'Finish the color on a paper bag to lift it'],
  ['pour', L => L.V.some(v => v.cap === 8), 'One color has 8 layers here. The tall jar holds them all'],
  ['nut', L => L.n < 3, 'Tap a bolt, then another. One color per bolt'],
  ['nut', L => L.V.some(v => v.paint), 'A painted bolt only takes its own color'],
  ['nut', L => L.V.some(v => v.lock), 'Padlocks open after that many finished colors'],
  ['nut', L => /[A-Z]/.test(L.cells.join('')), 'Gray nuts show their color once they reach the top'],
  ['slide', L => L.n < 3, 'Drag each block out through its own color gate'],
  ['slide', L => L.blocks.some(b => b.ice), 'Frozen blocks thaw after that many others leave'],
  ['slide', L => L.blocks.some(b => b.axis), 'Blocks with an arrow only slide along it'],
];
function info() {
  const el = $('g-info'), { game, L } = cur;
  if (view.arm === 'hammer') { el.textContent = game === 'fit' ? 'Tap the middle of the area to smash' : 'Tap the block to smash'; return; }
  if (game === 'fit') {
    const left = Object.fromEntries(view.goals()); el.innerHTML = '';
    for (const k in left) {
      const d = document.createElement('div'); d.className = 'goal' + (left[k] ? '' : ' ok'); const c = document.createElement('canvas'); c.width = c.height = 114; const x = c.getContext('2d');
      if (k === 'lines') { x.fillStyle = '#fff'; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { x.globalAlpha = j === 1 ? 1 : 0.35; x.beginPath(); x.roundRect(6 + i * 36, 6 + j * 36, 30, 30, 6); x.fill(); } }
      else if (k === 'stone') drawTile(x, 4, 4, 106, 5 + 64); else drawGem(x, 57, 57, 44, k === 'g1' ? 1 : 2);
      d.append(c, left[k] ? String(left[k]) : 'Done'); d.setAttribute('aria-label', { lines: 'Lines', stone: 'Stones', g1: 'Blue gems', g2: 'Pink gems' }[k] + ' left: ' + left[k]); el.append(d);
    }
    return;
  }
  const tips = TIPS.filter(t => t[0] === game && t[1](L)), fresh = tips.find(t => (store.S.seen[t[2]] || 0) < 3 || (store.S.seen[t[2]] === cur.n));
  if (fresh && cur.moves === 0 && !cur.tip) { cur.tip = fresh[2]; store.S.seen[fresh[2]] = (store.S.seen[fresh[2]] || 0) + 1; }
  if (cur.tip && cur.moves === 0) { el.textContent = cur.tip; return; }
  el.textContent = `${cur.moves} ${cur.moves === 1 ? 'move' : 'moves'} · tidy in ${tidyLimit(L.par)}`;
}
function bonus() {
  if (!cur) return; const { L } = cur, max = PAY[L.tier].fast, v = cur.replay ? 0 : fastBonus(L.tier, L.secs, cur.t), k = v / max, a = 2 * Math.PI * 9;
  if (cur.shown === v + '' + cur.frozen) return; cur.shown = v + '' + cur.frozen;
  $('g-bonus').className = 'bonus' + (cur.frozen ? ' ice' : ''); $('g-bonus').setAttribute('aria-label', `Speed bonus ${v} coins`);
  $('g-bonus').innerHTML = cur.replay ? '' : `<svg viewBox="0 0 24 24" fill="none" stroke-width="4"><circle cx="12" cy="12" r="9" stroke="rgba(0,0,0,.35)"/><circle cx="12" cy="12" r="9" stroke="${cur.frozen ? '#bfeaff' : '#ffc92e'}" stroke-dasharray="${a * k} ${a}" transform="rotate(-90 12 12)"/></svg>+${v}`;
}
let lastTick = performance.now();
setInterval(() => {
  const now = performance.now(), dt = Math.min(1, (now - lastTick) / 1000); lastTick = now;
  if (!cur || !cur.running || cur.frozen || document.hidden || !$('veil').hidden) return;
  cur.t += dt; bonus();
}, 250);

const label = id => (id === 'extra' ? (GAMES[cur.game].unit === 'jar' ? 'Jar' : 'Bolt') : ITEMS[id].name);
const DESC = { undo: 'Take back a move', hint: 'Show a good move', shuffle: 'Remix what is left', extra: 'Add an empty one', hammer: 'Smash a spot', swap: 'Three new shapes', freeze: 'Hold the speed bonus' };
function dock() {
  $('dock').innerHTML = GAMES[cur.game].dock.map(id => {
    const free = id === 'undo' ? cur.free : 0, have = store.S.items[id] + free;
    const off = (id === 'undo' && !view.hist?.length) || (id === 'freeze' && (cur.frozen || cur.replay)) || (id === 'extra' && cur.extras >= 2);
    return `<button class="bst${view.arm === id ? ' on' : ''}${off ? ' off' : ''}" data-use="${id}" aria-label="${label(id)}, ${have} left">${I[id]}<span><span class="nm">${label(id)}</span><span class="ds">${DESC[id]}</span></span><span class="ct${have ? '' : ' buy'}">${have || '+'}</span></button>`;
  }).join('');
}
function spend(id) { if (id === 'undo' && cur.free > 0) cur.free--; else store.S.items[id]--; store.save(); }
let thinking = false;
async function use(id) {
  if (!view || view.over || thinking) return;
  if (view.arm) { const was = view.arm; view.arm = null; view.paint(0); dock(); info(); if (was === id) return; }
  if (id === 'undo' && !view.hist.length) return toast('Nothing to undo yet');
  if (id === 'freeze' && cur.replay) return toast('Replays have no speed bonus');
  if (id === 'freeze' && cur.frozen) return toast('The bonus is already frozen');
  if (id === 'extra' && cur.extras >= 2) return toast('Two extras is the most for one level');
  if (!(store.S.items[id] > 0 || (id === 'undo' && cur.free > 0))) return quickBuy(id);
  const v = view, done = () => { spend(id); sfx('coin'); api.changed(); };
  if (id === 'undo') { v.undo(); spend(id); sfx('tap'); return api.changed(); }
  if (id === 'freeze') { cur.frozen = true; bonus(); done(); return toast('Speed bonus frozen'); }
  if (id === 'hammer') { v.arm = 'hammer'; v.paint(0); dock(); return info(); }
  if (id === 'swap') { v.swap(); return done(); }
  if (id === 'extra') { v.addExtra(); cur.extras++; return done(); }
  thinking = true; v.finish();
  try {
    if (id === 'hint') {
      const at = JSON.stringify(v.cells || v.pos || v.S.placed);
      const m = cur.game === 'fit' ? fitHint(v.L, v.S) : await job('hint', { L: v.L, cells: v.cells, pos: v.pos });
      if (view !== v || at !== JSON.stringify(v.cells || v.pos || v.S.placed)) return;
      if (!m) return toast(cur.game === 'fit' ? 'Nothing fits. Try Swap or Hammer' : 'No way through found from here. Undo a few moves. Hint not used');
      v.setHint(m); done();
    } else if (id === 'shuffle') {
      const at = v.cells.join(), c = await job('shuffle', { L: v.L, cells: v.cells, seed: `${cur.n}/${cur.moves}/${Date.now()}` });
      if (view !== v || at !== v.cells.join()) return;
      if (!c) return toast('Nothing left to shuffle. Shuffle not used');
      v.setCells(c); done();
    }
  } catch { toast('That did not work. Nothing was used'); } finally { thinking = false; }
}
function stuck() {
  const fit = cur.game === 'fit';
  sheet(`<h2>${fit ? 'No room left' : 'No moves left'}</h2><p>${fit ? 'None of these shapes fit. Use a booster to make space, or start the level again.' : 'Use a booster to open things up, or start the level again.'} Restarting is free and deals a new mix.</p>
    <div class="row2">${(fit ? ['swap', 'hammer'] : ['undo', 'extra']).map(id => `<button class="btn alt" data-do="stuck-use" data-id="${id}">${I[id]}${label(id)}</button>`).join('')}</div><button class="btn" data-do="restart">Restart with a new mix</button>`);
}
function win() {
  const { game, n, L } = cur, g = store.S.games[game], P = PAY[L.tier], first = !cur.replay;
  const tidy = cur.moves <= tidyLimit(L.par), fast = cur.t <= L.secs || cur.frozen && cur.t <= L.secs * 1.6;
  const stars = 1 + tidy + fast, had = g.stars[n] || 0; let rows, total;
  if (first) { const f = fastBonus(L.tier, L.secs, cur.t); rows = [['Level cleared', P.base], ['Speed bonus', f], ['Tidy bonus', tidy ? P.tidy : 0]]; total = P.base + f + (tidy ? P.tidy : 0); }
  else { const up = Math.max(0, stars - had); rows = [['New stars', up * 10]]; total = up * 10; }
  store.S.coins += total; g.stars[n] = Math.max(had, stars); let prize = null;
  if (first) { g.n = n + 1; g.cur = null; store.S.cleared++; store.S.chest++; if (store.S.chest >= 5) { store.S.chest = 0; store.S.chests++; prize = openChest(); } }
  if (first) cloud.sync();
  const pips = prize ? 5 : store.S.chest;
  store.save(); refreshCoins(); sfx('win'); if (total) setTimeout(() => sfx('coin'), 620); if (first) level(game, n + 1);
  const st = (on, t) => `<div class="star${on ? ' on' : ''}">${I.star}${t}</div>`;
  sheet(`<h2 style="margin-right:0;text-align:center">Level ${n} cleared</h2><div class="stars">${st(1, 'Cleared')}${st(tidy, `${cur.moves} of ${tidyLimit(L.par)} moves`)}${st(fast, `${clock(cur.t)} of ${clock(L.secs)}`)}</div>
    <div class="pay">${rows.map(r => `<span>${r[0]}</span><b>${r[1]}</b>`).join('')}<span class="tot">Coins</span><b class="tot">+${total}</b></div>
    ${first ? `<div class="chest">${I.chest}<div>${prize ? `Chest opened: ${prize}` : `Chest opens in ${5 - pips} more ${5 - pips === 1 ? 'level' : 'levels'}`}<div class="pips">${[0, 1, 2, 3, 4].map(i => `<i class="${i < pips ? 'on' : ''}"></i>`).join('')}</div></div></div>` : ''}
    ${first && tierOf(n + 1) ? `<div class="warn t${tierOf(n + 1)}"><b>Next: ${TIER[tierOf(n + 1)].toLowerCase()}</b><span>Pays up to ${maxPay(tierOf(n + 1))} coins</span></div>` : ''}<button class="btn" data-do="next">${first ? `Play level ${n + 1}` : `Back to level ${g.n}`}</button><button class="btn alt" data-do="home">All games</button>`, { close: false });
}
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function openChest() {
  const ids = Object.keys(ITEMS), pick = () => ids[Math.floor(Math.random() * ids.length)], a = pick(); let b = pick(); if (b === a) b = ids[(ids.indexOf(a) + 1) % ids.length];
  store.S.coins += 60; store.S.items[a]++; store.S.items[b]++; return `60 coins, ${ITEMS[a].name}, ${ITEMS[b].name}`;
}

/* ---------- Shop, settings, sheets ---------- */
const price = (n, act, id = '') => `<button class="price${store.S.coins < n ? ' no' : ''}" data-do="${act}" data-id="${id}" aria-label="Buy for ${n} coins">${I.coin}${n}</button>`;
function shop(keepScroll) {
  const top = keepScroll ? $('sheet').scrollTop : 0;
  const body = `<h2>Shop</h2><p>You have <b>${store.S.coins.toLocaleString('en-US')} coins</b>. Every coin comes from playing.</p>
    <div class="bundle"><div><b>Toolbox</b><span>One of every booster</span></div>${price(BUNDLE, 'bundle')}</div>
    ${Object.entries(ITEMS).map(([id, t]) => `<div class="item"><div class="im">${I[id]}</div><div><b>${t.name}<small>${store.S.items[id]} owned</small></b><p>${t.text}</p></div>${price(t.price, 'buy', id)}</div>`).join('')}`;
  sheet(body, { after: onShopClose }); $('sheet').scrollTop = top; if (keepScroll) $('sheet').style.animation = 'none';
}
const onShopClose = () => { refreshCoins(); if (cur && view) dock(); };
function pay(n) { if (store.S.coins < n) { sfx('no'); toast(`You need ${n - store.S.coins} more coins`); return false; } store.S.coins -= n; sfx('coin'); return true; }
function quickBuy(id) {
  const t = ITEMS[id];
  sheet(`<h2>Out of ${id === 'extra' ? 'extras' : t.name.toLowerCase() + 's'}</h2><p>${t.text}</p><div class="row2"><button class="btn gold" data-do="qb" data-id="${id}" data-n="1" ${store.S.coins < t.price ? 'disabled' : ''}>1 for ${I.coin}${t.price}</button><button class="btn gold" data-do="qb" data-id="${id}" data-n="${PACK}" ${store.S.coins < packPrice(id) ? 'disabled' : ''}>${PACK} for ${I.coin}${packPrice(id)}</button></div><p style="margin:14px 0 0">You have ${store.S.coins.toLocaleString('en-US')} coins.${store.S.coins < t.price ? ' Clear another level to earn more.' : ''}</p>`, { after: onShopClose });
}
const standalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const codeBox = () => `<div class="code" id="save-code">${cloud.C.code}</div>`;
function offerCode() {
  if (cur || !$('veil').hidden || cloud.C.shown || !cloud.C.rev || !cloud.C.on) return; cloud.seen('shown');
  sheet(`<h2>Your progress is backed up</h2><p>Every level and coin now saves online too. This code is the only key to it, so keep it in Notes or your password app. On a new phone, enter it and carry on.</p>${codeBox()}<button class="btn" data-do="copy-code">${I.cloud}Copy save code</button><button class="btn alt" data-do="close">Later</button>`);
}
function cloudSheet() {
  const { on, code } = cloud.C;
  sheet(`<h2>Cloud save</h2><p id="cloud-st">${cloud.status()}.</p>${on && code ? `${codeBox()}<p style="font-size:14px;margin-top:8px">Keep this code somewhere other than this phone. Anyone who has it can load and change your progress.</p><button class="btn" data-do="copy-code">${I.cloud}Copy save code</button>` : ''}
    ${on && code ? '<button class="btn alt" data-do="cloud-now">Save now</button>' : ''}
    <button class="opt" style="margin-top:14px" data-do="cloud-join"><span>Enter a save code<small>Bring progress over from another phone</small></span></button>
    <button class="opt" role="switch" aria-checked="${on}" data-do="cloud-toggle"><span>Save to the cloud<small>The phone always keeps its own copy too</small></span><span class="sw"></span></button>`);
}
function settings() {
  const o = (k, t, d) => `<button class="opt" role="switch" aria-checked="${store.S.settings[k]}" data-do="opt" data-id="${k}"><span>${t}<small>${d}</small></span><span class="sw"></span></button>`;
  sheet(`<h2>Settings</h2>${o('sound', 'Sound', 'Pours, clicks and chimes')}${o('marks', 'Color symbols', 'Adds a shape to every color, easier to tell apart')}
    ${standalone() ? '' : '<button class="opt" data-do="install"><span>Add to Home Screen<small>Full screen and playable offline</small></span></button>'}
    <button class="opt" data-do="cloud"><span>Cloud save<small>${cloud.status()}</small></span>${cloud.nudge() ? '<i class="dot"></i>' : ''}</button>
    <button class="opt" data-do="backup"><span>Export a copy<small>The whole save as text, works without the cloud</small></span></button>
    <button class="opt" data-do="reset"><span>Erase progress<small>Levels, coins and boosters</small></span></button>
    ${store.persistent ? '' : '<p>This browser is blocking saves, so progress will be lost when you close the page.</p>'}
    <p style="margin:14px 0 0;font-size:14px">${store.S.cleared} levels cleared, ${store.S.chests} chests opened</p>`);
}
function levels(game) {
  const g = store.S.games[game], from = Math.max(1, g.n - 299); let h = '';
  for (let i = g.n; i >= from; i--) h += `<button data-do="lvl" data-id="${game}" data-n="${i}" class="${i === g.n ? 'now' : ''} t${tierOf(i)}" aria-label="Level ${i}${tierOf(i) ? ', ' + TIER[tierOf(i)] : ''}">${i}<small>${'★'.repeat(g.stars[i] || 0) || '&nbsp;'}</small></button>`;
  sheet(`<h2>${GAMES[game].name}</h2><p>${GAMES[game].how}</p>${cur ? '<button class="btn" data-do="restart">' + (REMIX.includes(cur.game) ? 'Restart with a new mix' : 'Restart this level') + '</button>' : ''}<p style="margin:14px 0 0">Replay a level to win stars you missed. Each new star pays 10 coins.</p><div class="lv">${h}</div>`);
}
const DO = {
  close: closeSheet, home() { closeSheet(); goHome(); },
  next() { const g = cur.game; closeSheet(); play(g); },
  restart() { const { game, n, L } = cur, base = REMIX.includes(game) ? L.base || L.par : 0; closeSheet(); if (n === store.S.games[game].n) store.S.games[game].cur = null; play(game, n, true, base); },
  'stuck-use'(d) { closeSheet(); use(d.id); },
  lvl(d) { closeSheet(); if (cur && cur.game === d.id && cur.n === +d.n) return; keep(); play(d.id, +d.n); },
  buy(d) { if (pay(ITEMS[d.id].price)) { store.S.items[d.id]++; store.save(); refreshCoins(); shop(true); } },
  bundle() { if (pay(BUNDLE)) { for (const id in ITEMS) store.S.items[id]++; store.save(); refreshCoins(); shop(true); } },
  qb(d) { const n = +d.n; if (pay(n === 1 ? ITEMS[d.id].price : packPrice(d.id))) { store.S.items[d.id] += n; store.save(); closeSheet(); use(d.id); } },
  opt(d) { store.S.settings[d.id] = !store.S.settings[d.id]; store.save(); wake(); settings(); $('sheet').style.animation = 'none'; view?.paint(0); drawHome(); },
  install() { sheet(`<h2>Add to Home Screen</h2><ol class="steps"><li>Open this page in Safari.</li><li>Tap Share. If it is not showing, tap the ••• menu first.</li><li>Choose Add to Home Screen, keep Open as Web App on, then tap Add.</li></ol><p>Open it once from the new icon while online. After that it works offline. The icon keeps its own save, so start playing from there.</p>`); },
  backup() { sheet(`<h2>Export a copy</h2><p>Copy this text somewhere safe. To restore, paste an export over it and tap Restore.</p><textarea id="code" spellcheck="false" autocapitalize="off" aria-label="Exported save">${store.backup()}</textarea><div class="row2"><button class="btn" data-do="copy">Copy</button><button class="btn alt" data-do="restore">Restore</button></div>`); },
  copy() { const t = $('code'); t.value = store.backup(); const by = () => { t.focus(); t.select(); toast('Select the text and copy it'); }; navigator.clipboard?.writeText ? navigator.clipboard.writeText(t.value).then(() => toast('Copied'), by) : by(); },
  restore() { if (store.restore($('code').value)) { closeSheet(); if (view) { view.destroy(); view = null; } cur = null; goHome(); toast('Progress restored'); } else toast('That text is not a valid export. Nothing changed'); },
  reset() { sheet(`<h2>Erase everything?</h2><p>This removes all levels, stars, coins and boosters from this phone and starts over.</p>${cloud.C.rev ? `<p>Your cloud save stays. You can get it back with this code, so copy it first:</p>${codeBox()}` : '<p>There is no cloud save yet, so this can\'t be undone.</p>'}<button class="btn" data-do="close">Keep my progress</button><button class="btn alt" data-do="erase">Erase progress</button>`); },
  cloud() { cloudSheet(); },
  'copy-code'() { const by = () => { const r = document.createRange(); r.selectNodeContents($('save-code')); getSelection().removeAllRanges(); getSelection().addRange(r); toast('Select the code and copy it'); }, ok = () => { cloud.seen('copied'); toast('Copied. Paste it somewhere safe'); }; navigator.clipboard?.writeText ? navigator.clipboard.writeText(cloud.C.code).then(ok, by) : by(); },
  async 'cloud-now'() { toast('Saving'); await cloud.sync(true); const ok = !cloud.C.dirty && Date.now() - cloud.C.ok < 20000; toast(ok ? 'Saved' : "Can't reach the cloud. Your phone still has everything"); if ($('cloud-st')) $('cloud-st').textContent = cloud.status() + '.'; },
  async 'cloud-toggle'() { const p = cloud.toggle(); cloudSheet(); $('sheet').style.animation = 'none'; await p; if ($('cloud-st')) $('cloud-st').textContent = cloud.status() + '.'; },
  'cloud-join'() { sheet(`<h2>Enter a save code</h2><p>${store.S.cleared ? 'Your levels and stars here are combined with that save. Coins and boosters come from whichever has more cleared levels.' : 'This phone picks up where that save left off.'}</p><input id="join" class="code" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" aria-label="Save code"><button class="btn" data-do="cloud-load">Load progress</button>`); },
  async 'cloud-load'() { toast('Looking it up'); const r = await cloud.join($('join').value); if (r === 'ok') { closeSheet(); if (view) { view.destroy(); view = null; } cur = null; goHome(); } toast({ ok: 'Progress loaded', bad: 'That code should have 20 letters and numbers', missing: 'No save found under that code', offline: "Can't reach the cloud. Try again in a moment" }[r]); },
  erase() { cloud.detach(); store.reset(); closeSheet(); if (view) { view.destroy(); view = null; } cur = null; goHome(); toast('Progress erased'); },
};

/* ---------- Wiring ---------- */
function fitStage() { if (view) { const r = $('stage').getBoundingClientRect(); view.resize(Math.floor(r.width), Math.floor(r.height)); } }
let sizing = 0;
const resize = () => { cancelAnimationFrame(sizing); sizing = requestAnimationFrame(() => { fitStage(); drawHome(); }); };
new ResizeObserver(resize).observe($('stage')); new ResizeObserver(resize).observe($('cabs'));
addEventListener('resize', resize); visualViewport?.addEventListener('resize', resize);
document.addEventListener('visibilitychange', () => { if (document.hidden) { keep(); cloud.flush(); } else { cloud.sync(true); reg?.update().catch(() => {}); refresh(); lastTick = performance.now(); resize(); setTimeout(resize, 300); } });
addEventListener('pagehide', keep);
addEventListener('pointerdown', wake, true); addEventListener('touchend', wake, true);
document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('dblclick', e => e.preventDefault());
document.addEventListener('contextmenu', e => { if (e.target.id !== 'code') e.preventDefault(); });

$('cabs').innerHTML = Object.entries(GAMES).map(([g, G]) => `<button class="cab ${g}" data-game="${g}"><canvas aria-hidden="true"></canvas><div class="tx"><b>${G.name}</b><span></span></div></button>`).join('');
$('b-set').innerHTML = I.gear; $('b-gift').innerHTML = I.gift; $('g-back').innerHTML = I.back;
$('cabs').onclick = e => { const b = e.target.closest('[data-game]'); if (b) { sfx('tap'); play(b.dataset.game); } };
$('g-back').onclick = goHome; $('b-set').onclick = settings; $('b-shop').onclick = $('g-coins').onclick = () => shop();
$('g-menu').onclick = () => cur && !cur.won && levels(cur.game);
$('dock').onclick = e => { const b = e.target.closest('[data-use]'); if (b) use(b.dataset.use); };
$('b-gift').onclick = () => {
  if (store.S.gift === store.today()) return; store.S.gift = store.today();
  const ids = Object.keys(ITEMS), id = ids[Math.floor(Math.random() * ids.length)]; store.S.coins += 50; store.S.items[id]++; store.save(); sfx('win'); refreshCoins(); $('b-gift').hidden = true;
  sheet(`<h2>Today's gift</h2><div class="chest" style="margin-bottom:4px">${I[id]}<div>50 coins and one ${ITEMS[id].name}</div></div><p style="margin-top:10px">Another one is here tomorrow. Missing a day costs nothing.</p><button class="btn" data-do="close">Take it</button>`);
};
$('veil').onclick = e => { const b = e.target.closest('[data-do]'); if (b) return DO[b.dataset.do]?.(b.dataset); if (e.target === $('veil') && $('veil').dataset.close) closeSheet(); };
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('veil').hidden && $('veil').dataset.close) closeSheet(); });

let booted = false;
store.load(); refreshCoins(); goHome(); booted = true;
cloud.start({
  status() { $('b-set').classList.toggle('dotted', cloud.nudge()); },
  // Newer progress arrived from another phone. Show it without throwing away the board being played.
  changed(merged) {
    refreshCoins(); if (!cur) return drawHome(); if (cur.won || cur.replay || !view) return;
    if (merged && store.S.games[cur.game].n === cur.n) return keep();
    closeSheet(); const g = cur.game; view.destroy(); view = null; play(g); toast('Newer progress loaded');
  },
});
addEventListener('online', () => cloud.sync(true));
document.fonts?.ready.then(() => { drawHome(); view?.paint(0); });
// Updates: look for one whenever the app comes back, and switch over only from the home screen.
let reg = null, stale = false;
function refresh() { if (stale && !cur && $('veil').hidden) location.reload(); }
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => { reg = r; }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) { stale = true; refresh(); } });
}
window.__arcade = { get view() { return view; }, get cur() { return cur; }, store, play, cloud };
