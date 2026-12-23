import * as THREE from '../../vendor/three.min.js';
import { skyMesh } from '../gfx/sky.js'; import { setHour } from '../gfx/palette.js'; import { smooth } from '../core/rng.js';
const PLAN = [['dawn', 0], ['day', 420], ['gold', 820], ['dusk', 1200], ['night', 1550]];
export class Sky { constructor(engine) { this.group = new THREE.Group(); this.group.add(skyMesh()); } reset(run) {} update(run, dt) { let i = 0; while (i < PLAN.length - 1 && run.s > PLAN[i + 1][1]) i++; const a = PLAN[i], b = PLAN[Math.min(i + 1, PLAN.length - 1)]; setHour(a[0], b[0], b === a ? 0 : smooth(b[1] - 180, b[1], run.s)); } event(e, run) {} }
