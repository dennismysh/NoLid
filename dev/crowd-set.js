// A plain street to judge the crowd on: road, raised sidewalks, shop fronts, lamps and trees. Only for dev/crowd.html.
import * as THREE from '../vendor/three.min.js';
import { ink, FLAG } from '../js/gfx/material.js';
import { Kit, SLOT } from '../js/gfx/kit.js';
import { Pool } from '../js/gfx/pool.js';
import { Rng } from '../js/core/rng.js';

const flat = (g, m) => { const n = g.attributes.position.count; g.setAttribute('aCol', new THREE.BufferAttribute(new Float32Array(n * 4).fill(1).map((v, i) => i % 4 === 3 ? 0 : 1), 4)); g.setAttribute('aDat', new THREE.BufferAttribute(new Uint8Array(n * 4).fill(1), 4)); const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o; };

export class Set_ {
  constructor() {
    this.group = new THREE.Group(); this.uS = { value: 0 };
    const surface = `
      float z = uS - vWorld.z, x = vWorld.x, ax = abs(x), q = mod(z, 64.); s.col = vec3(.60,.56,.68) * (1. + (vnoise(vec2(x*1.3, z*.35)) - .5) * .10); s.id = 1.;
      if (vWorld.y < .1) { if (abs(ax - .85) < .055 && fract(z / 4.) < .45 && q > 11.) { s.col = vec3(1.,.95,.84); s.id = 9.; } if (abs(ax - 2.78) < .05 && q > 11.) { s.col = vec3(1.,.95,.84); s.id = 12.; }
        if (min(abs(q - 1.55), abs(q - 9.45)) < 1.18 && ax < 2.6 && fract(x / .78 + .25) < .55) { s.col = vec3(1.,.96,.88); s.id = 20. + floor(x/.78+.25); } if (abs(vNrm.x) > .5) { s.col = vec3(.93,.84,.80); s.id = 33.; } }
      else { s.col = vec3(.93,.84,.80); vec2 t = vec2(x, z) / 1.16; s.id = 40. + mod(floor(t.x) + 3.*floor(t.y), 5.) * step(dist, 26.); s.col *= 1. + (h12(floor(t)) - .5) * .06; }`;
    const mat = ink({ name: 'set-ground', flags: FLAG.WET, uniforms: { uS: this.uS }, fdecl: 'uniform float uS;', surface });
    const road = new THREE.PlaneGeometry(60, 300, 1, 150); road.rotateX(-Math.PI / 2); road.translate(0, 0, -130); this.group.add(flat(road, mat));
    const k = new Kit(); for (const sd of [-1, 1]) for (let q = 8.4; q < 66; q += 2.905) k.box([3.5, .14, 2.905], { at: [sd * 4.75, .07, -(q + 1.45)], one: true, skip: 'nypznz' });
    this.walk = new Pool(k.build(), { max: 5, keep: 80, material: ink({ name: 'set-walk', flags: FLAG.WET, uniforms: { uS: this.uS }, fdecl: 'uniform float uS;', surface }) }); this.group.add(this.walk.group);
    const wall = ink({ name: 'set-wall', surface: `
      float seed = vInst.x, W = vInst.z, H = vInst.w, y = vLocal.y * H, u = vLocal.z * W; vec3 wall = swatch(9., seed * 5.7), trim = swatch(10., seed * 3.3); s.col = wall; s.id = 60. + floor(seed * 97.);
      if (y > 3.6) { float fy = (y - 3.6) / 3.2, vy = fract(fy) * 3.2, cx = u / 1.9, vx = (fract(cx) - .5) * 1.9; if (abs(vx) < .5 && vy > .7 && vy < 2.6 && max(fwidth(u), fwidth(y)) < .2) { s.col = mix(uSkyMid, uSkyTop, .5) * .72 + .08; float r = h12(floor(vec2(cx, fy)) + seed * 13.), lit = step(r, .5) * smoothstep(.12, .6, uNight); s.col = mix(s.col, uLamp, lit); s.emis = lit; s.id += 7. + floor(r * 20.); if (abs(vx) < .035 || abs(vy - 1.6) < .035) { s.col = trim; s.id += 31.; s.emis = 0.; } } }
      else { float cx = u / 3., vx = (fract(cx) - .5) * 3.; vec3 shop = swatch(11., h11(floor(cx) + seed * 17.)); s.col = shop; s.id += 40.; if (abs(vx) < 1.2 && y > .55 && y < 2.55) { s.col = mix(uLamp * 1.02, vec3(1.,.9,.7), .3) * .96; s.emis = .9; s.id += 9. + mod(floor(cx), 7.); if (abs(abs(vx) - .4) < .03) { s.id += 5.; s.col = shop * .8; s.emis = 0.; } } if (y > 2.8 && y < 3.35) { s.col = trim; s.id += 20.; } }` });
    const b = new Kit(); b.box([1, 1, 1], { at: [0, .5, 0] }); this.houses = new Pool(b.build(), { max: 90, keep: 20, material: wall }); this.group.add(this.houses.group);
    const lk = new Kit(); lk.paint('#3d4a5c').cyl(.09, .06, 4.2, { at: [0, 2.1, 0], seg: 8 }).cyl(.16, .12, .5, { at: [0, .25, 0], seg: 8 }).tube([[0, 4.1, 0], [-.3, 4.5, 0], [-.9, 4.55, 0]], .04); lk.paint('#ffe2a0', { emis: 1 }).ball([.24, .2, .24], { at: [-1, 4.42, 0], seg: 10 }); lk.paint('#3d4a5c').cyl(.3, .08, .16, { at: [-1, 4.6, 0], seg: 10 });
    this.lamps = new Pool(lk.build(), { max: 40, shadow: true }); this.group.add(this.lamps.group);
    const tk = new Kit(); tk.paint('#7a5a52').cyl(.13, .09, 1.9, { at: [0, .95, 0], seg: 7 }); tk.paint('#fff', { slot: SLOT.LEAF, fade: [.8, 1.05] }).ball([.95, 1.0, .95], { at: [0, 2.9, 0], seg: 12, one: true }).ball([.6, .6, .6], { at: [.5, 2.4, .3], seg: 10 }).ball([.62, .55, .62], { at: [-.45, 3.4, -.1], seg: 10 });
    this.trees = new Pool(tk.build(), { max: 40, shadow: true }); this.group.add(this.trees.group);
  }
  update(run) {
    this.uS.value = run.s; const n0 = Math.floor((run.s - 20) / 64);
    if (n0 !== this.n0) {
      this.n0 = n0; for (const p of [this.walk, this.houses, this.lamps, this.trees]) p.clear();
      for (let n = n0; n < n0 + 4; n++) {
        const R = new Rng(n * 77 + 5); this.walk.add({ s: n * 64 });
        for (const sd of [-1, 1]) { for (let q = 11; q < 63;) { const w = Math.min(R.range(7, 11), 64 - q), h = R.range(9, 24) + (R.chance(.2) ? 16 : 0), seed = R.next(); this.houses.add({ s: n * 64 + q + w / 2, x: sd * 11, sx: 9, sy: h, sz: w, seed, a: w, b: h }); q += Math.max(w, 2); }
          for (let i = 0; i < 4; i++) { this.lamps.add({ s: n * 64 + 14.5 + i * 13, x: sd * 3.42, y: .14, ry: sd > 0 ? 0 : Math.PI, seed: R.next() }); if (i < 3) this.trees.add({ s: n * 64 + 21 + i * 13, x: sd * 3.8, y: .14, ry: R.range(0, 6), scale: R.range(.85, 1.1), seed: R.next() }); } }
      }
    }
    for (const p of [this.walk, this.houses, this.lamps, this.trees]) p.scroll(run.s);
  }
}
