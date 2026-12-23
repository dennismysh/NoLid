import * as THREE from '../../vendor/three.min.js';
import { ink, FLAG } from '../gfx/material.js';
export class Street {
  constructor(engine) {
    this.group = new THREE.Group(); const g = new THREE.PlaneGeometry(14, 300, 14, 150); g.rotateX(-Math.PI / 2); g.translate(0, 0, -135); const n = g.attributes.position.count;
    g.setAttribute('aCol', new THREE.BufferAttribute(new Float32Array(n * 4).fill(1).map((v, i) => i % 4 === 3 ? 0 : 1), 4)); g.setAttribute('aDat', new THREE.BufferAttribute(new Uint8Array(n * 4), 4));
    this.uS = { value: 0 }; const m = ink({ name: 'road0', flags: FLAG.WET, uniforms: { uS: this.uS }, fdecl: 'uniform float uS;', surface: `float z = uS - vWorld.z, ax = abs(vWorld.x); s.col = vec3(.60,.56,.68); s.id = 1.; if (abs(ax - .85) < .055 && fract(z / 4.) < .45) { s.col = vec3(1.,.95,.84); s.id = 9.; } if (ax > 3.) { s.col = vec3(.93,.84,.80); s.id = 30.; }` });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; this.group.add(mesh);
  }
  reset(run) {} update(run, dt) { this.uS.value = run.s % 4096; }
}
