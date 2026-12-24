// The town plan: which houses stand on block n. A pure function of the run's seed and n, so the same run always
// passes the same street, and a block can be drawn up long before anyone gets there.
import { Rng, hash32, noise1, clamp, lerp } from '../../core/rng.js';
import { BLOCK, CROSS_W } from '../../config.js';
import { TYPES, house } from './houses.js';
import { ART } from './facade.js';

const ROOM = BLOCK - CROSS_W;
/** How tall the street wants to be at s, 0..1: three octaves of slow noise, so the skyline rolls instead of jumping. */
const skyline = (seed, side, s) => { const k = seed % 7919 + side * 401; return clamp((.55 * noise1(k, s / 88) + .30 * noise1(k + 11, s / 37) + .15 * noise1(k + 23, s / 15) - .24) / .52); };

// what likes to stand where: [weight when the street is low, weight when it is high]
const LIKES = { brownstone: [3, .4], gable: [3.2, .3], mansard: [2.2, 1.6], loft: [1.4, 2.4], apartment: [0, 3], office: [.3, 1.8], tower: [0, .9] };
const SCENE = { market: { gable: 2.2, mansard: 1.4 }, rush: { office: 3, tower: 2.5, loft: 1.3, brownstone: .3 }, works: { loft: 2.4, apartment: 1.6 }, parade: { mansard: 2.4, gable: 1.4, office: .4 }, quiet: { brownstone: 2.6, gable: 1.5, tower: .4 }, zoo: {} };
const RUNS = { brownstone: 3, gable: 3 };                                    // types that stand in rows

/** The first block is always the same street: it is on the title page. */
const FIRST = { 1: [['cafe', 12, 2], ['gable', 5.4, 3], ['gable', 5.1, 2], ['loft', 9.3, 4], ['mansard', 8.9, 4], ['apartment', 12.3, 7]], '-1': [['mansard', 9.4, 4], ['gable', 5.2, 3], ['loft', 9.3, 5], ['brownstone', 6, 4], ['brownstone', 6, 4], ['cinema', 12.1, 4], ['gable', 5, 3]] };

function row(R, n, side, info, seed, feature) {
  if (n === 0) return FIRST[side].map(([type, w, k]) => ({ type, w, n: k }));
  let best = null;                                                           // a few sketches; keep the one that fits the plot best
  for (let i = 0; i < 9; i++) {
    const out = []; let sum = 0, last = null, inRow = 0;
    const at = feature ? R.range(.2, .75) * ROOM : 1e9; let placed = !feature;
    while (sum < ROOM - 2.4 && out.length < 12) {
      const s = n * BLOCK + CROSS_W + sum, t = skyline(seed, side, s + 4), corner = !out.length; let type;
      if (!placed && sum >= at) { type = feature; placed = true; }
      else type = R.weighted(Object.keys(LIKES), k => { const [a, b] = LIKES[k]; let w = lerp(a, b, t) * (SCENE[info.scene]?.[k] ?? 1); if (k === last) w = RUNS[k] ? (inRow < RUNS[k] ? w * 5 : 0) : 0; if (corner && (k === 'brownstone' || k === 'tower')) w = 0; if (corner && k === 'mansard') w *= 2.5; if (k === 'tower' && t < .55) w = 0; return w; });
      inRow = type === last ? inRow + 1 : 1; last = type; const T = TYPES[type], w = R.range(...T.w);
      out.push({ type, w, n: Math.round(lerp(T.n[0] - .3, T.n[1] + .3, clamp(t + R.gauss() * .13))) }); sum += w;
    }
    const off = Math.abs(ROOM / sum - 1) + (placed ? 0 : 1); if (!best || off < best.off) best = { off, out, k: ROOM / sum };
  }
  best.out.forEach(h => { h.w *= best.k; h.n = clamp(h.n, ...TYPES[h.type].n); });
  if (best.out[1]?.type === 'brownstone') for (let i = 1; i < best.out.length; i++) if (best.out[i].type === 'brownstone' && best.out[i - 1].type === 'brownstone') best.out[i].n = best.out[i - 1].n;   // a terrace keeps its cornice level
  return best.out;
}

/** Everything that stands on block n, both sides, each from near to far. Every house: what Stock.put wants, plus
 *  a, b (metres where it begins and ends), high (roofline), corner, end ('windows' | 'ivy' | 'advert' | 'plain'), after (height of the house before it). */
export function planBlock(n, info, seed) {
  const sides = {}, R0 = new Rng(hash32(seed + ':town:' + n)), star = n === 0 ? null : info.scene === 'market' ? 'hall' : info.scene === 'parade' || R0.chance(.16) ? 'cinema' : null, starSide = R0.sign();
  for (const side of [1, -1]) {
    const R = new Rng(hash32(seed + ':town:' + n + ':' + side)), T = TYPES; let s = n * BLOCK + CROSS_W, before = null;
    sides[side] = row(R, n, side, info, seed, star && side === starSide ? star : null).map((h, i) => {
      const corner = i === 0, pal = T[h.type].pal; let walls = pal.walls.filter(c => !before || c !== before.colours[0]); const same = before && before.type === h.type && h.type === 'brownstone';
      const colours = [R.pick(walls), same ? before.colours[1] : R.pick(pal.trims), R.pick(pal.accents), same ? before.colours[3] : R.pick(pal.roofs)];
      const x = house(R, { type: h.type, w: h.w, n: h.n, side, s: s + h.w / 2, seed: R.next(), phase: R.next(), corner, colours });
      Object.assign(x, { block: n, corner, a: s, b: s + h.w, after: before ? before.high : 0, scene: info.scene });
      const turret = h.type === 'mansard' && corner; x.end = !corner ? (x.high - x.after > 6 && R.chance(.55) ? 'advert' : 'plain') : h.type === 'cafe' ? 'advert' : turret || ['office', 'tower', 'hall'].includes(h.type) ? 'windows' : R.pick(['advert', 'advert', 'windows', 'ivy']);
      if (T[h.type].masonry !== false) x.art = [x.art[0], x.art[1], x.art[2], x.art[3] | (x.end === 'windows' ? ART.ENDWIN : x.end === 'ivy' ? ART.IVY : x.end === 'plain' ? ART.FEWWIN : 0)];
      before = x; s += h.w; return x;
    });
  }
  return { n, info, sides, all: [...sides[1], ...sides[-1]].sort((a, b) => a.a - b.a) };
}
