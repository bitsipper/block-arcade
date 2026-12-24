import * as sort from './sort.js';
import * as slide from './slide.js';
import * as fit from './fit.js';

const GEN = { pour: sort.genPour, nut: sort.genNut, slide: slide.genSlide, fit: fit.genFit };
export function run(job, a) {
  if (job === 'level') return GEN[a.game](a.n);
  if (job === 'remix') {
    // Same level, new layout. Stay close to the original's length so a restart is neither a gift nor a punishment.
    let top = null;
    for (let i = 0; i < 4; i++) {
      const L = GEN[a.game](a.n, `${a.seed}.${i}/`), gap = Math.abs(L.par - a.base);
      if (!top || gap < Math.abs(top.par - a.base)) top = L;
      if (gap <= Math.max(2, a.base * 0.12)) break;
    }
    top.base = a.base; return top;
  }
  if (job === 'shuffle') return sort.reshuffle(a.L, a.cells, a.seed);
  if (job === 'hint') {
    if (a.L.mode === 'slide') { const s = slide.solve(a.L, a.pos, 30000); return s && s.path[0]; }
    // On the known solution? Use it. Otherwise search from here.
    let c = a.L.cells;
    if (a.L.sol) for (const m of a.L.sol) { if (c.join() === a.cells.join()) return m; if (!c[m[0]]) break; c = sort.move(a.L, c, m[0], m[1], m[2]); }
    const s = sort.solve(a.L, a.cells, 30000);
    return s && s[0];
  }
}
