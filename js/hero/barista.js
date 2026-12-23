import * as THREE from '../../vendor/three.min.js'; import { Kit } from '../gfx/kit.js'; import { solo } from '../gfx/pool.js'; import { FLAG } from '../gfx/material.js'; import { person, walkInk } from '../gfx/people.js';
export class Barista {
  constructor(engine) { const k = new Kit(); person(k, { top: '#fff4dc', bottom: '#2f4a63', hat: 'beanie', hatColor: '#f2b33d', skin: '#efc3a2', hair: '#3d2a2a', shoe: '#e8604c' }); this.group = solo(k.build(), { material: walkInk({ flags: FLAG.BOLD }), shadow: true }); this.group.rotation.order = 'YXZ'; this.mugAnchor = new THREE.Object3D(); this.mugAnchor.position.set(-.48, 1.42, .1); this.group.add(this.mugAnchor); }
  update(run, dt, mode) { const g = this.group; g.position.set(run.x, run.y, 0); g.rotation.set(run.sliding ? .9 : 0, mode === 'chase' ? Math.PI : 0, -run.lean * .3); const u = g.mesh.material.uniforms.uDat.value; u.set(.5, run.beat % 1, run.started && !run.over && !run.airborne ? 1 : .0, 0); }
  event(e, run) {}
}
