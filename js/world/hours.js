// The almanac: what the sky does at every metre of a run. Pure functions of (s, seed), so any distance can be asked
// about in any order and the answer never changes. The first day is the same for everyone and drawn by hand;
// every later day is dealt from a seed, runs mirrored (the sun climbs on the other side) and contains hours that do not exist.
import { Rng, clamp, smooth } from '../core/rng.js';
import { HOURS, vary } from '../gfx/palette.js';

// Azimuth counts one whole turn a day: 0 ahead, 90 right, 180 behind you, 270 left, 360 ahead again.
//   metre  hour      sun: turn, height    moon: turn, height
const FIRST_DAY = [
  [   0, 'dawn',      2,   8.5 ],
  [ 110, 'dawn',      4,  12.5 ],
  [ 245, 'early',    12,  27   ],
  [ 345, 'day',      62,  48   ],
  [ 430, 'noon',    112,  56   ],
  [ 505, 'noon',    234,  58   ],
  [ 595, 'late',    312,  39   ],
  [ 675, 'gold',    351,  17   ],
  [ 780, 'gold',    360,   8.8 ],
  [ 905, 'gold',    360,   5.2 ],
  [1035, 'sunset',  360,    .8 ],
  [1145, 'dusk',    360,  -6.5,   2.4,  6 ],
  [1245, 'after',   360, -14,     2,   12.5 ],
  [1335, 'night',   360, -24,     1.6, 15.5 ],
  [1425, 'night',   360, -30,     1.4, 17 ],
  [1500, 'rain',    360, -32,     1,   19 ],
  [1890, 'rain',    360, -30,    -4,   17 ],
  [2015, 'storm',   360, -20,    -7,    8 ],
  [2170, 'storm',   360, -10,    -9,   -6 ],
  [2310, 'lemon',   360,   2 ],
  [2430, 'lemon',   358,   9 ],
];
const FIRST_SHOWERS = [{ from: 1445, to: 1935, much: 1 }, { from: 1985, to: 2215, much: .45 }];

const ODD_DAYS = ['mint', 'paper', 'iris'], BELOW = -26;

/** One later day: rows as above, starting from first light, and its showers. */
function deal(start, R, odd) {
  const row = [], rain = [], L = R.range(.94, 1.08), at = m => start + m * L;
  const like = (name, most = 13) => vary(name, R.range(-most, most), R.range(.94, 1.12));
  const add = (m, hour, turn, el, moonAz, moonEl) => row.push([at(m), hour, turn, el, moonAz, moonEl]);
  const morning = like(R.pick(['early', 'dawn']), 9), fair = like(R.pick(['day', 'noon']), 9), gold = like('gold', 14), set = like('sunset', 14), night = like('night', 12);
  add(150, morning, 13, 27);
  // the hour that should not be there, or an honest noon; never the same two days running
  add(270, odd.day, 66, 48); add(370, odd.day, 112, 56); add(460, odd.day, 236, 58);
  add(590, R.chance(.5) ? fair : like('late'), 296, 49); add(700, like('late', 9), 338, 28);
  add(790, gold, 354, 15); add(900, gold, 360, 8.6);
  if (R.chance(.55)) rain.push({ from: at(800), to: at(960), much: .55 });       // rain with the sun in it
  add(1030, gold, 360, 5); add(1160, set, 360, .8);
  const mx = R.range(3, 5) * R.sign(); add(1270, like('dusk', 12), 360, -6.5, mx, 8); add(1370, 'after', 360, -14, mx, 14); add(1460, night, 360, BELOW, mx * .9, 17); add(1600, night, 360, BELOW, mx * .5, 20);
  // the second half of the night: red, wet, or simply long
  const wet = !rain.length || R.chance(.35), late = odd.night ? 'ember' : wet ? 'rain' : night; add(1700, late, 360, BELOW, 0, 21); add(1880, late, 360, BELOW, -mx * .6, 18);
  if (late === 'rain') rain.push({ from: at(1650), to: at(1930), much: 1 });
  const last = R.chance(.5) ? 'storm' : like('after', 10); add(2000, last, 360, -20, -mx, 9); add(2110, last, 360, -10, -mx, -6); if (last === 'storm') rain.push({ from: at(1990), to: at(2130), much: .4 });
  const first = like(R.pick(['lemon', 'dawn']), 10); add(2230, first, 360, 2); add(2330, first, 358, 9);
  return { row, rain, end: at(2330) };
}

/** Slopes of a smooth curve through (x, y) that never overshoots a key (Fritsch and Carlson). */
function slopes(x, y) {
  const n = x.length, d = [], m = new Array(n).fill(0); for (let i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / (x[i + 1] - x[i]));
  for (let i = 1; i < n - 1; i++) if (d[i - 1] * d[i] > 0) { const a = x[i] - x[i - 1], b = x[i + 1] - x[i], w1 = 2 * b + a, w2 = b + 2 * a; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); }
  return m;
}
const curve = (x, y, m, i, s) => { const h = x[i + 1] - x[i], t = clamp((s - x[i]) / h), u = 1 - t; return y[i] * (1 + 2 * t) * u * u + m[i] * h * t * u * u + y[i + 1] * t * t * (3 - 2 * t) - m[i + 1] * h * t * t * u; };

export class Almanac {
  constructor(seed = 1) {
    this.seed = seed >>> 0; this.rows = []; this.rain = []; this.end = 0; this.day = 0; this.i = 0;
    const R = this.R = new Rng(this.seed).fork('almanac'); this.odd = ODD_DAYS.slice(); for (let i = 2; i > 0; i--) { const j = R.int(i + 1); [this.odd[i], this.odd[j]] = [this.odd[j], this.odd[i]]; }
    this.now = { a: HOURS.dawn, b: HOURS.dawn, t: 0, name: 'dawn', sunAz: 0, sunEl: 0, moonAz: 0, moonEl: 0, side: 1, day: 0, rain: 0, wet: 0, shower: 0 };
    this._take({ row: FIRST_DAY, rain: FIRST_SHOWERS, end: 2430 });
  }
  _take(d) {
    const odd = this.day % 2;                         // every other day the sun goes round the other way, and lights the other houses first
    for (const [s, hour, turn, el, moonAz = this.rows.at(-1)?.moonAz ?? 4, moonEl = BELOW] of d.row) this.rows.push({ s, hour: typeof hour === 'string' ? HOURS[hour] : hour, turn: odd ? 360 - turn : turn, side: (turn < 160) === !odd ? 1 : -1, el, moonAz, moonEl, day: this.day });
    this.rain.push(...d.rain); this.end = d.end; this.day++;
    const x = this.x = this.rows.map(r => r.s), over = k => { const y = this.rows.map(r => r[k]); return { y, m: slopes(x, y) }; }; this.sun = [over('turn'), over('el')]; this.moon = [over('moonAz'), over('moonEl')];
  }
  /** The sky at s metres. Returns one object that is reused: copy what you want to keep. */
  at(s) {
    s = Math.max(0, s); while (s > this.end - 300) this._take(deal(this.end, this.R, { day: this.odd[(this.day - 1) % 3], night: this.day % 2 === 0 }));
    const x = this.x, n = this.now; let i = this.i; if (s < x[i]) i = 0; while (i < x.length - 2 && s >= x[i + 1]) i++; this.i = i;
    const A = this.rows[i], B = this.rows[i + 1], get = c => curve(x, c.y, c.m, i, s);
    n.a = A.hour; n.b = B.hour; n.t = smooth(A.s, B.s, s); n.name = (n.t < .5 ? A : B).hour.name; n.day = A.day;
    n.sunAz = get(this.sun[0]); n.sunEl = get(this.sun[1]); n.moonAz = get(this.moon[0]); n.moonEl = get(this.moon[1]);
    n.side = A.side + (B.side - A.side) * n.t;
    n.rain = n.wet = n.shower = 0;
    for (const r of this.rain) {
      if (s > r.from && s < r.to) n.shower = (s - r.from) / (r.to - r.from);
      n.rain = Math.max(n.rain, r.much * smooth(r.from, r.from + 55, s) * (1 - smooth(r.to - 60, r.to, s))); n.wet = Math.max(n.wet, (.55 + .45 * r.much) * smooth(r.from - 60, r.from + 70, s) * (1 - smooth(r.to - 20, r.to + 330, s))); }
    return n;
  }
}

let last = null;
/** What hour is it at s metres of the run with this seed? { a, b, t, name, sunAz, sunEl, moonAz, moonEl, side, day, rain, wet, shower (how far through one, 0..1) }.
 *  The object is reused by the next call. */
export function hourAt(s, seed = 1) { if (!last || last.seed !== seed >>> 0) last = new Almanac(seed); return last.at(s); }

// ---- the sky of a chapter: one hour, a colour of its own, and time enough for the light to move a little ------------
const NEXT = { dawn: 'early', early: 'day', day: 'noon', noon: 'day', late: 'gold', gold: 'sunset', sunset: 'dusk', dusk: 'after', after: 'night', night: 'night', rain: 'rain', storm: 'storm', lemon: 'early', mint: 'mint', paper: 'paper', iris: 'iris', ember: 'ember' };
const WET = { rain: 1, storm: .7 }, DAMP = { lemon: .55 };
class Stay {
  constructor(c) {
    const R = this.R = new Rng(c.seed).fork('almanac'), dress = name => vary(name, R.range(-11, 11), R.range(.93, 1.12)), a = HOURS[c.hour], b = HOURS[NEXT[c.hour]], flip = R.chance(.5);
    const az = h => { const x = ((h.sun[0] + 180) % 360 + 360) % 360 - 180; return flip ? -x : x; }; this.c = c; this.far = R.range(.15, .6);      // how much of the way to the next hour
    const turn = R.range(-4, 4), side = (az(a) + turn || .1) > 0 ? 1 : -1, up = R.range(-1.5, 3);
    this.sun = [az(a) + turn, a.sun[1] + (a.sun[1] > 3 ? up : 0), a.sun[1] > 0 && b.sun[1] > -20 && Math.abs(az(a) - az(b)) < 70 ? az(b) : az(a) + turn, b === a ? a.sun[1] : b.sun[1]]; this.moon = [a.moon[0] * (flip ? -1 : 1), a.moon[1], b.moon[1] > 0 ? b.moon[1] : a.moon[1]];
    const wet = WET[c.hour] ? WET[c.hour] * R.range(.75, 1) : 0; this.now = { a: dress(c.hour), b: dress(NEXT[c.hour]), t: 0, name: c.hour, sunAz: 0, sunEl: 0, moonAz: 0, moonEl: 0, side, day: R.int(2), rain: wet, wet: wet || DAMP[c.hour] || 0, shower: 0 };
  }
  at(s) {
    const n = this.now, c = this.c, k = clamp((s - c.from) / c.long), t = n.t = this.far * smooth(0, 1, k), mix = (a, b) => a + (b - a) * t;
    n.sunAz = mix(this.sun[0], this.sun[2]); n.sunEl = mix(this.sun[1], this.sun[3]); n.moonAz = this.moon[0]; n.moonEl = mix(this.moon[1], this.moon[2]); n.shower = n.rain ? k : 0; return n;
  }
}
let stay = null;
/** What hour is it where this run is now? */
export function hourOf(run) { if (!run.chapter) return hourAt(run.s, run.seed); if (stay?.c !== run.chapter) stay = new Stay(run.chapter); return stay.at(run.s); }
