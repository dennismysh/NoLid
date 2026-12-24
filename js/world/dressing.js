// What stands where. For every block it draws up a plan from the block's scene (quiet, market, works, rush, parade,
// zoo), the time of year and how far order has slipped, and stamps the plan into a strip (strip.js).
//
// The sidewalk has three zones: hardware by the kerb (|x| about 3.4 to 4.3), goods by the houses (5.3 to 6.2), and the
// walkway between them, which stays free for the crowd.
import * as THREE from '../../vendor/three.min.js';
import { Rng, hash32, PHI, clamp } from '../core/rng.js';
import { BLOCK, CROSS_W, CURB_H, VIEW } from '../config.js';
import { SWATCH } from '../gfx/palette.js';
import { SLOT } from '../gfx/kit.js';
import { Strip } from './strip.js';
import { streetInk } from './streetink.js';
import { stampOf } from './props.js';
import { perch } from './overhead.js';
import { CROSS, LAMPS, KERB, LITTER } from './ground.js';

const KERBSIDE = 3.74, WALLSIDE = 5.72, HALF = Math.PI / 2, NEAR = 13, DARK = 62;
const frac = x => x - Math.floor(x);

/** Seeds that make the swatch sheet give a certain column, so a tree can be asked to be yellow. */
const seedsFor = slot => { const by = SWATCH[slot].map(() => []); for (let i = 0; i < 256; i++) by[Math.floor(frac(i / 255 * 7.31 + slot * .371) * 16) % SWATCH[slot].length].push(i / 255); return by; };
const LEAF_SEEDS = seedsFor(SLOT.LEAF);
const LEAVES = { spring: [2, 7, 0, 2, 3], summer: [0, 7, 1, 0, 3], autumn: [4, 6, 6, 2, 4] };           // columns of the LEAF row

/** A year goes by in about twenty-six blocks. Trees do not all turn on the same day. */
const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
const seasonAt = n => SEASONS[Math.floor(clamp(n, 0, 1e6) / 6.5) % 4];

// What each scene likes to put by the kerb and by the houses: [name, variants, weight, room it needs along the street, how it stands]
const BY_KERB = {
  quiet:  [['bench', 1, 4, 2.0, 'road'], ['bikes', 3, 2, 2.4, 'rack'], ['planter', 3, 2, 1.0, 'cam'], ['bin', 2, 2, .7, 'cam'], ['postbox', 1, 1.4, .7, 'cam'], ['phonebox', 2, 1, 1.2, 'cam'], ['moped', 1, 1.2, 1.4, 'rack'], ['papers', 3, .8, 1.4, 'cam'], ['meters', 1, 1, 2.6, 'road']],
  market: [['stack', 2, 3, .8, 'cam'], ['buckets', 3, 2, 1.6, 'cam'], ['bin', 2, 1, .7, 'cam'], ['planter', 3, 1.5, 1.0, 'cam'], ['bikes', 3, 1.5, 2.4, 'rack'], ['moped', 1, 1, 1.4, 'rack'], ['crates', 5, 2, 1.6, 'cam']],
  works:  [['fence', 1, 3, 2.2, 'road'], ['pipes', 1, 2, 2.8, 'cam'], ['cones', 1, 3, 2.0, 'cam'], ['sand', 1, 1.5, 2.0, 'cam'], ['drum', 1, 1.2, 1.3, 'cam'], ['mesh', 1, 2, 2.6, 'road']],
  rush:   [['shelter', 1, 2.2, 3.8, 'road'], ['bollards', 1, 3, 3.6, 'road'], ['scooters', 1, 2, 1.6, 'rack'], ['papers', 3, 2, 1.6, 'cam'], ['meters', 1, 1.5, 2.6, 'road'], ['moped', 1, 1.5, 1.4, 'rack'], ['bin', 2, 1.2, .7, 'cam'], ['bikes', 3, 1.5, 2.4, 'rack'], ['phonebox', 2, .8, 1.2, 'cam']],
  parade: [['hurdles', 1, 5, 4.4, 'road'], ['flagpole', 4, 3, .7, 'cam'], ['pinwheel', 1, 1.2, .8, 'cam'], ['bin', 2, .8, .7, 'cam']],
  zoo:    [['benchWrong', 1, 2.2, 2.0, 'wall'], ['postboxHat', 1, 2, .7, 'cam'], ['door', 1, 1.6, 1.4, 'cam'], ['tub', 1, 1.6, 1.8, 'cam'], ['tower', 1, 1.4, .8, 'cam'], ['phonebox', 2, 1, 1.2, 'cam'], ['bikes', 3, 1, 2.4, 'rack'], ['planter', 3, 1, 1.0, 'cam']],
};
const BY_WALL = {
  quiet:  [['planter', 4, 3, 1.2, 'cam'], ['cafe', 2, 2.4, 2.2, 'road'], ['buckets', 3, 1.4, 1.6, 'road'], ['crates', 5, 1.4, 1.6, 'road'], ['sandwich', 1, 1.6, .8, 'cam'], ['cat', 1, 1, .5, 'cam'], ['bikeLean', 2, 1.4, 1.9, 'wall']],
  market: [['stall', 3, 7, 3.1, 'road'], ['crates', 5, 2, 1.6, 'road'], ['buckets', 3, 1.6, 1.6, 'road'], ['sandwich', 1, .8, .8, 'cam']],
  works:  [['cabin', 1, 1.6, 3.2, 'road'], ['loo', 1, 1.4, 1.3, 'road'], ['mesh', 1, 1.5, 2.6, 'road'], ['drum', 1, 1, 1.4, 'road'], ['stack', 2, .5, .8, 'cam']],
  rush:   [['cafe', 2, 1.6, 2.2, 'road'], ['sandwich', 1, 1.4, .8, 'cam'], ['planter', 4, 1.4, 1.2, 'cam'], ['crates', 5, 1.4, 1.6, 'road'], ['bikeLean', 2, 1, 1.9, 'wall']],
  parade: [['planter', 4, 2, 1.2, 'cam'], ['pinwheel', 1, 1.4, .7, 'cam'], ['cafe', 2, 1.4, 2.2, 'road'], ['chairs', 1, 2, 2.4, 'road']],
  zoo:    [['parasolWrong', 1, 1.4, 1.8, 'cam'], ['cafe', 2, 1.6, 2.2, 'road'], ['tub', 1, 1, 1.9, 'cam'], ['cat', 1, 1.6, .5, 'cam'], ['tower', 1, 1.2, .8, 'cam'], ['planter', 4, 1, 1.2, 'cam']],
};

/** Draw up block n: a list of { name, v, s, x, y, ry, … } sorted from near to far. */
export function plan(n, info, seed) {
  const R = new Rng(hash32(seed + ':street:' + n)), s0 = n * BLOCK, scene = info.scene, heat = clamp(info.heat || 0), slack = heat * heat, out = [], season = seasonAt(n), base = ((n * 8) % 48 + 48) % 48;
  const put = (name, v, q, x, o = {}) => { out.push({ name, v, s: s0 + q, x, y: CURB_H, seed: R.next(), osc: base, ...o }); };
  const stand = { road: sd => -sd * HALF, wall: sd => sd * HALF, cam: sd => -sd * .32, rack: sd => sd > 0 ? Math.PI : 0 };   // how a thing faces, by side
  const turn = a => a + R.gauss() * slack * .22;                                                                                    // straight at first, less and less so
  const busy = [[], []], free = (sd, zone, a, b) => !busy[(sd + 1) / 2].some(z => z[0] === zone && a < z[2] && b > z[1]), take = (sd, zone, a, b) => busy[(sd + 1) / 2].push([zone, a, b]);

  // ---- the crossing
  const over = info.over;
  if (over !== 'viaduct') { put('signals', 0, 10.45, 0, { y: 0 }); [-1.25, 1.25].forEach((x, i) => put('signal', 0, 10.45, x, { y: 4.88, osc: (base + 11 + i * 17) % 48, a: 0, b: 1 })); }
  else { put('viaduct', 0, CROSS.mid, 0, { y: 0 }); put('train', 0, CROSS.mid, 0, { y: 0, a: R.chance(.5) ? 1 : 0 }); }
  for (const sd of [-1, 1]) {
    put('terrace', R.int(4), CROSS_W + .35, sd * 15.4, { sx: sd, y: CURB_H });
    const sideTree = R.int(3); put('linden', sideTree, 9.75, sd * R.range(11.2, 12.4), { seed: R.pick(LEAF_SEEDS[R.pick(LEAVES.summer)]) }); put('linden', (sideTree + 1) % 3, 9.75, sd * 20, { seed: R.pick(LEAF_SEEDS[R.pick(LEAVES.summer)]) });
  }
  const ride = R.next(), rs = R.sign(); if (over !== 'viaduct') { if (info.rails) put('tram', R.int(2), rs > 0 ? 6.85 : 4.15, rs * 9.6, { y: 0, ry: rs > 0 ? 0 : Math.PI, a: rs > 0 ? 1 : 0, b: 0 }); else if (ride < .62) put('sidecar', 0, rs > 0 ? 7.05 : 3.95, rs * 8.2, { y: 0, ry: rs > 0 ? 0 : Math.PI, a: rs > 0 ? 1 : 0, b: 0 }); }

  // ---- lamps: always at the same places, that is what makes a street
  for (let i = 0; i < LAMPS.n; i++) for (const sd of [-1, 1]) {
    const q = LAMPS.first + LAMPS.gap * i, osc = (base + i * 2 + (sd > 0 ? 1 : 0)) % 48, lean = R.gauss() * slack * .05;
    const kind = scene === 'zoo' && i === 1 && sd > 0 ? 'lampTree' : scene === 'parade' ? 'lampBanner' : (scene === 'market' || scene === 'quiet') && (i + (sd > 0)) % 2 ? 'lampFlowers' : 'lamp';
    put(kind, scene === 'parade' ? (i + (sd > 0)) % 3 : 0, q, sd * LAMPS.x, { ry: sd > 0 ? 0 : Math.PI, rz: lean, osc }); take(sd, 'kerb', q - .5, q + .5);
    if (scene === 'parade' && (i + (sd > 0)) % 2 === 0) put('balloons', R.int(3), q, sd * LAMPS.x, { y: 1.75 });
  }
  // ---- trees, half way between them
  const kinds = ['linden', 'plane', 'poplar'], main = kinds[Math.floor(frac(n * PHI + .1) * 3)];
  for (let i = 0; i < LAMPS.n; i++) for (const sd of [-1, 1]) {
    const q = LAMPS.first + LAMPS.gap * (i + .5) + R.gauss() * (.15 + slack); if (R.chance(scene === 'works' ? .5 : scene === 'parade' ? .35 : .10) || (n === 0 && i === 0 && sd > 0)) continue;
    const when = SEASONS[Math.floor(clamp(n + R.gauss() * 1.6, 0, 1e6) / 6.5) % 4]; let name = R.chance(.84) ? main : R.pick(kinds), v = R.int(3), sd0;
    if (when === 'winter') name = 'bare'; else if (when === 'spring' && name === 'linden' && R.chance(.55)) name = 'blossom'; else if (when === 'autumn' && name !== 'poplar' && R.chance(.3)) name = 'maple';
    if (scene === 'zoo' && i === 2 && sd < 0) name = 'lampshadeTree';
    sd0 = when === 'winter' ? R.next() : R.pick(LEAF_SEEDS[R.pick(LEAVES[when])]);
    put(name, name === 'lampshadeTree' ? 0 : v, q, sd * 3.98, { ry: R.range(-.6, .6) + (sd > 0 ? 0 : Math.PI), scale: R.range(.90, 1.12), seed: sd0, osc: (base + i * 5) % 48 }); take(sd, 'kerb', q - .9, q + .9);
  }

  // ---- by the kerb and by the houses. Golden-ratio steps: always even, never regular
  const group = {                                                                   // some entries are little arrangements
    meters: (q, sd, x) => [-1.2, 1.2].forEach(d => put('meter', 0, q + d, sd * 3.44, { ry: turn(sd * HALF), seed: .3 })),
    bollards: (q, sd) => [-1.65, -.55, .55, 1.65].forEach(d => put('bollard', 0, q + d + R.gauss() * slack * .2, sd * 3.40, { rz: R.gauss() * slack * .08 })),
    cones: (q, sd) => [[-.8, 0], [0, .35], [.7, -.05]].forEach(([d, e]) => put('cone', 0, q + d, sd * (3.55 + e), { ry: R.range(0, 6), rz: heat > .4 && R.chance(.2) ? 1.45 : 0 })),
    hurdles: (q, sd) => [-1.1, 1.1].forEach(d => put('hurdle', 0, q + d, sd * 3.36, { ry: turn(sd * HALF) })),
    chairs: (q, sd, x) => [-.8, -.25, .3, .85].forEach((d, i) => put('chair', 0, q + d, sd * 5.6, { ry: turn(-sd * HALF), seed: .15 + .2 * i })),
    benchWrong: (q, sd) => put('bench', 0, q, sd * 4.0, { ry: sd * HALF }),
    parasolWrong: (q, sd) => put('parasol', 0, q, sd * 5.2, { y: CURB_H + 2.66, rx: Math.PI, ry: .4 }),
    bikeLean: (q, sd, x, v) => put('bike', v, q, sd * 6.18, { ry: sd * HALF, rx: -.14, rz: 0 }),
    cafe: (q, sd, x, v) => put('cafe', v, q, sd * 5.32, { ry: turn(-sd * HALF + .25) }),
  };
  const place = (zone, table, x, density) => {
    const kinds = table[scene] || table.quiet, start = R.next(), count = Math.round(12 * density); let last = '';
    for (const sd of [-1, 1]) for (let i = 0; i < count; i++) {
      const q = CROSS_W + 1.4 + frac(start + (i + (sd > 0 ? 7 : 0)) * PHI) * (BLOCK - CROSS_W - 3), k = R.weighted(kinds, k => k[0] === last ? 0 : k[2]), room = k[3] / 2 + .35;
      if (!free(sd, zone, q - room, q + room)) continue; take(sd, zone, q - room, q + room); last = k[0]; const v = R.int(k[1]);
      if (group[k[0]]) group[k[0]](q, sd, x, v); else put(k[0], v, q, sd * (x + (k[4] === 'rack' ? .28 : 0)), { ry: turn(stand[k[4]](sd) + (k[4] === 'rack' ? R.range(-.25, .25) : 0)) });
    }
  };
  if (n === 0) { [14.2, 17.7, 21.4].forEach((q, i) => { put('cafe', 1, q, 5.05, { ry: -HALF + .3 - i * .25, seed: .02 + i * .28 }); take(1, 'wall', q - 1.9, q + 1.9); }); put('buckets', 0, 12.4, 5.9, { ry: -.5 }); take(1, 'wall', 11.4, 13.2); }   // the café's own tables
  place('kerb', BY_KERB, KERBSIDE, 1.0); place('wall', BY_WALL, WALLSIDE, scene === 'market' ? 1.2 : .62);
  if (R.chance(.5)) { const sd = R.sign(), q = R.range(20, 58); for (let i = 0; i < 4; i++) put('pigeon', 0, q + R.range(-.8, .8), sd * R.range(4.5, 5.2), { ry: R.range(0, 6.2), a: sd > 0 ? 1 : 0 }); }

  // ---- overhead
  const up = (name, v, q, o = {}) => put(name, v, q, 0, { y: 0, osc: (base + Math.round(q)) % 48, ...o });
  const birds = (q, v) => { up('wires', v, q); const tune = R.int(4); for (let i = 0; i < 9; i++) { if (R.chance(.25)) continue; const strand = [[0, 1, 2, 3, 4, 3, 2, 1, 0], [2, 2, 3, 1, 1, 2, 0, 0, 1], [4, 3, 3, 2, 2, 1, 1, 0, 0], [0, 2, 1, 3, 2, 4, 3, 2, 0]][tune][i], p = perch(v, strand, .16 + i * .085 + R.gauss() * .02 * heat); put('bird', 0, q - p[2], p[0], { y: p[1], ry: R.chance(.5) ? 0 : Math.PI, a: R.chance(.5) ? 1 : 0 }); } };
  if (scene === 'market') { for (let i = 0; i < LAMPS.n; i++) up('fairy', 0, LAMPS.first + LAMPS.gap * i); for (let i = 0; i < LAMPS.n - 1; i++) up(i % 2 ? 'lanterns' : 'fairy', i, LAMPS.first + LAMPS.gap * (i + .5)); }
  else if (scene === 'parade') for (let i = 0; i < 8; i++) up('bunting', i, 13.5 + i * 6.4 + R.gauss() * slack);
  else if (scene === 'rush') { for (let i = 0; i < LAMPS.n; i++) up('trolley', 0, LAMPS.first + LAMPS.gap * i); birds(33, R.int(2)); }
  else if (scene === 'zoo') { const q = R.range(16, 26); for (let i = 0; i < 9; i++) up('umbrellas', i, q + i * 2.1); }
  else if (scene === 'works') birds(R.range(20, 50), R.int(2));
  else { if (over !== 'footbridge') up('laundry', R.int(4), R.range(28, 34)); birds(over === 'footbridge' ? 24 : R.range(46, 54), R.int(2)); if (n > 0 && R.chance(.5)) up('laundry', R.int(4), R.range(17, 22)); }
  if (over === 'footbridge') up('footbridge', R.int(2), 41);

  return out.sort((a, b) => a.s - b.s);
}

/** What block n looks like as a whole; the ground needs to know as well. */
export function character(n, block, seed) {
  const R = new Rng(hash32(seed + ':ground:' + n)), scene = block.scene, season = seasonAt(n), lot = frac(n * PHI + hash32('over' + seed) % 97 / 97);
  const over = n >= 5 && lot < .075 ? 'viaduct' : n >= 2 && lot > .86 && (scene === 'quiet' || scene === 'works' || scene === 'rush') ? 'footbridge' : null;
  return {
    scene, heat: clamp(block.heat || 0), over, rails: over !== 'viaduct' && frac(n * PHI * 2 + .3) < .3, seed: R.next(), osc: ((n * 8) % 48 + 48) % 48,
    kerb: scene === 'parade' ? KERB.festive : scene === 'rush' ? KERB.noParking : scene === 'zoo' ? KERB.pastel : KERB.plain,
    litter: scene === 'parade' ? LITTER.confetti : season === 'spring' && n < 6 ? LITTER.petals : season === 'autumn' ? LITTER.leaves : LITTER.none,
  };
}

export class Dressing {
  constructor(uniforms) {
    const ink = streetInk(uniforms); this.group = new THREE.Group(); this.strips = Array.from({ length: 4 }, () => new Strip(ink)); this.strips.forEach(s => { s.block = -99; this.group.add(s.group); }); this.jobs = [];
  }
  reset() { this.jobs.length = 0; this.strips.forEach(s => { s.block = -99; s.begin(0); }); }
  /** Ask for block n to be dressed. It takes the strip that has fallen furthest behind. */
  lay(n, look, seed) {
    const s = this.strips.reduce((a, b) => (b.block < a.block ? b : a)); s.block = n; s.begin(n * BLOCK); this.jobs.push({ s, list: plan(n, look, seed), i: 0 });
  }
  /** Stamp up to `verts` vertices' worth of the waiting plans. */
  work(verts) {
    while (this.jobs.length && verts > 0) {
      const j = this.jobs[0]; for (; j.i < j.list.length && verts > 0; j.i++) { const p = j.list[j.i], m = stampOf(p.name, p.v); j.s.stamp(m, p); verts -= m.n; }
      if (j.i >= j.list.length) { j.s.finish(); this.jobs.shift(); }
    }
  }
  update(runS) { this.work(500); for (const s of this.strips) s.draw(runS, runS - NEAR, runS + VIEW + 6, runS + DARK); }
}
