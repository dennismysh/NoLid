// The street's walls: houses, shops, signs and the skyline. This file only streams them: it keeps the blocks near
// the runner drawn up and hands every copy to its Stock (one draw call each), nearest first.
//   buildings/mason.js   models that stretch to fit, and their instances
//   buildings/houses.js  the house types         buildings/facade.js  how walls are painted
//   buildings/plan.js    what stands where       buildings/dress.js   scaffolds, flags, lanterns, oddities
//   buildings/skyline.js the city beyond         signs.js             shops, signs and lettering
import * as THREE from '../../vendor/three.min.js';
import { BLOCK, VIEW } from '../config.js';
import { Stock } from './buildings/mason.js';
import { MODELS, INK, model } from './buildings/houses.js';
import { masonryInk, modernInk, showInk, CITY } from './buildings/facade.js';
import { planBlock } from './buildings/plan.js';
import { Dress } from './buildings/dress.js';
import { Skyline } from './buildings/skyline.js';
import { Signs } from './signs.js';

const BACK = 12, AHEAD = VIEW + 14, STEP = 16;               // metres kept behind and ahead; metres between two re-layings
const MANY = { cafe: 1, cinema: 4, hall: 4, tower: 12, gable: 40, brownstone: 36 };

export class Buildings {
  constructor(engine) {
    this.group = new THREE.Group(); this.blocks = new Map(); this.mark = null; this.base = 0;
    const inks = { masonry: masonryInk(), modern: modernInk(), show: showInk() };
    this.stocks = {}; for (const type in MODELS) this.stocks[type] = new Stock(model(type), inks[INK[type] || 'masonry'], MANY[type] || 20);
    this.signs = new Signs(engine); this.dress = new Dress(); for (const k of [...Object.values(this.stocks), ...this.signs.stocks, ...this.dress.list]) this.group.add(k.mesh);
    this.skyline = new Skyline(); this.group.add(this.skyline.mesh);
  }
  reset(run) { this.signs.reset(run.seed); this.blocks.clear(); this.mark = null; this.update(run, 0); }
  update(run, dt) {
    const mark = Math.floor(run.s / STEP); if (mark !== this.mark) { this.mark = mark; this._lay(run); }
    this.group.position.z = run.s - this.base; CITY.uS.value = run.s % 8192; this.skyline.update(run);
  }
  _block(run, n) { let b = this.blocks.get(n); if (!b) { this.blocks.set(n, b = planBlock(n, run.director.block(n), run.seed)); this.signs.dress(b, run.seed); this.dress.dress(b, run.seed); } return b; }
  /** Write out every copy in sight. */
  _lay(run) {
    const from = run.s - BACK, to = run.s + AHEAD + STEP, n0 = Math.max(0, Math.floor(from / BLOCK)), n1 = Math.floor(to / BLOCK);
    for (const n of this.blocks.keys()) if (n < n0 - 1 || n > n1 + 2) this.blocks.delete(n);
    this.base = n0 * BLOCK; for (const k in this.stocks) this.stocks[k].begin(this.base); this.signs.begin(this.base); this.dress.begin(this.base);
    for (let n = n0; n <= n1; n++) { const b = this._block(run, n); for (const h of b.all) { if (h.b < from || h.a > to) continue; this.stocks[h.type].put(h); this.signs.put(h); this.dress.put(h); } }
    for (const k in this.stocks) this.stocks[k].end(); this.signs.end(); this.dress.end();
  }
}
