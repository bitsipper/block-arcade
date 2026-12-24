import * as sort from './sort.js';
import * as slide from './slide.js';
import * as fit from './fit.js';

const GEN = { pour: sort.genPour, nut: sort.genNut, slide: slide.genSlide, fit: fit.genFit };
export function run(job, a) {
  if (job === 'level') return GEN[a.game](a.n);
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
