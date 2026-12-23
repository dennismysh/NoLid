// Plain boxes in the right place and size, for kinds nobody has modelled yet. Remove when every kind has art.
import { Kit } from '../gfx/kit.js'; import { Pool } from '../gfx/pool.js'; import { ink, FLAG } from '../gfx/material.js'; import { LANE } from '../config.js'; import * as THREE from '../../vendor/three.min.js';
export class StandIn {
  constructor(engine) { this.group = new THREE.Group(); const k = new Kit(); k.paint('#fff', { slot: 7 }).box([1, 1, 1], { at: [0, .5, 0] }); this.pool = new Pool(k.build(), { max: 80, shadow: true, material: ink({ name: 'standin', flags: FLAG.BOLD }) }); this.group.add(this.pool.group); this.map = new Map(); }
  handles() { return false; }
  sync(run, dt, list) { const seen = new Set(); for (const e of list) { seen.add(e); let h = this.map.get(e); const k = e.k; if (!h) { h = this.pool.add({ seed: e.seed }); this.map.set(e, h); } this.pool.set(h, { s: e.s, x: e.x, y: k.h[0], sx: k.span * LANE - .3, sy: k.h[1] - k.h[0], sz: k.depth, rz: e.hit ? .3 : 0 }); } for (const [e, h] of this.map) if (!seen.has(e)) { this.pool.remove(h); this.map.delete(e); } this.pool.scroll(run.s); }
  clear() { this.map.clear(); this.pool.clear(); }
}
