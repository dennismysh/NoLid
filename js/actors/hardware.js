import * as THREE from '../../vendor/three.min.js';
export class Hardware { constructor(engine) { this.group = new THREE.Group(); } handles(kind) { return false; } sync(run, dt, list) {} clear() {} event(e, run) {} }
