// The rest of the city, beyond the end of the street: three pale layers of it, in one draw call.
// It is drawn in angles, not in metres. Every silhouette creeps outward from the vanishing point at a rate that is
// proportional to how far out it already is, and grows with it: that is exactly how things look when you approach
// them, and because it is exponential it can go on for ever. You are always getting closer. You never arrive.
import * as THREE from '../../../vendor/three.min.js';
import { Rng } from '../../core/rng.js';
import { Kit } from '../../gfx/kit.js';
import { ink } from '../../gfx/material.js';
import { CITY, TOOLS } from './facade.js';

const NEAR = .030, FAR = .30;                                    // radians from the middle where a silhouette is born, and where it is let go
const LAYERS = [{ r: 300, haze: .70, metres: 2700, n: 11 }, { r: 370, haze: .79, metres: 4300, n: 15 }, { r: 450, haze: .87, metres: 7000, n: 21 }];

export class Skyline {
  constructor() {
    const R = new Rng(20), k = new Kit(), sky = []; let at = null;
    const put = fn => { const n = k.pos.length / 3; fn(); for (let i = n; i < k.pos.length / 3; i++) sky.push(...at); };
    const poly = pts => k.slab(pts, 0), box = (x, y0, w, y1) => poly([[x - w / 2, y0], [x + w / 2, y0], [x + w / 2, y1], [x - w / 2, y1]]), LOW = -3;
    const shapes = [
      (w, h) => box(0, LOW, w, h),
      (w, h) => { box(0, LOW, w, h * .8); box(0, h * .8, w * .66, h * .92); box(0, h * .92, w * .34, h * 1.04); box(0, h, w * .06, h * 1.3); },
      (w, h) => poly([[-w / 2, LOW], [w / 2, LOW], [w / 2, h * .82], [-w / 2, h]]),
      (w, h) => poly([[-w / 2, LOW], [w / 2, LOW], [w / 2, h * .86], [0, h], [-w / 2, h * .86]]),
      (w, h) => { box(0, LOW, w * .8, h * .74); poly([[-w * .4, h * .74], [w * .4, h * .74], [0, h]]); },
      (w, h) => { box(0, LOW, w, h * .9); box(w * .18, h * .9, w * .3, h); },
    ];
    LAYERS.forEach((L, li) => { for (const side of [-1, 1]) for (let i = 0; i < L.n; i++) { at = [(i + R.range(.1, .9)) / L.n, side, li, R.next()]; const w = R.range(.09, .24) * (1 - li * .12), h = R.range(.30, .74) * (R.chance(.16) ? 1.25 : 1); put(() => R.pick(shapes)(w, h)); } });
    // landmarks: the bridge we are always about to cross, a dome, a clock tower
    const arcs = (x0, y0, x1, y1, sag, w) => { const n = 10; for (let i = 0; i < n; i++) { const f = t => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - sag * 4 * t * (1 - t)], a = f(i / n), b = f((i + 1) / n), [p, q] = a[0] < b[0] ? [a, b] : [b, a]; poly([[p[0], p[1] - w], [q[0], q[1] - w], [q[0], q[1] + w], [p[0], p[1] + w]]); } };
    for (const side of [-1, 1]) { at = [.30, side, 1, .4]; put(() => { for (const x of [-.045, .045]) poly([[x - .017, LOW], [x + .017, LOW], [x * .8 + .012, 1.02], [x * .8 - .012, 1.02]]); for (const y of [.30, .58, .84]) box(0, y, .09, y + .045); box(0, 1.0, .11, 1.05); box(0, .08, 2.4, .115); arcs(-1, .17, 0, 1.0, .16, .008); arcs(0, 1.0, 1.1, .15, .16, .008); for (let i = 1; i < 9; i++) { const t = i / 9; box(-1 + t, .1, .006, .17 + .83 * t - .16 * 4 * t * (1 - t)); } }); }
    at = [.02, -1, 0, .7]; put(() => { box(0, LOW, .42, .36); box(0, .36, .30, .46); const p = []; for (let i = 0; i <= 12; i++) { const a = Math.PI * i / 12; p.push([.155 * Math.cos(a), .46 + .24 * Math.sin(a)]); } poly(p); box(0, .68, .05, .78); poly([[-.03, .78], [.03, .78], [0, .92]]); box(-.17, .3, .04, .5); box(.17, .3, .04, .5); });
    at = [.72, 1, 0, .55]; put(() => { box(0, LOW, .13, .82); box(0, .82, .16, .86); box(0, .86, .12, .98); poly([[-.07, .98], [.07, .98], [0, 1.24]]); }); at = [.72, 1, 0, 1.55]; put(() => { const p = []; for (let i = 0; i < 14; i++) p.push([.047 * Math.cos(i * Math.PI / 7), .72 + .047 * Math.sin(i * Math.PI / 7)]); k.slab(p, 0, { at: [0, 0, 1] }); });
    const g = k.build(); g.setAttribute('aSky', new THREE.Float32BufferAttribute(sky, 4)); this.uRun = { value: 0 };
    const pick = (f, v) => `(${v} < .5 ? ${f(LAYERS[0])} : ${v} < 1.5 ? ${f(LAYERS[1])} : ${f(LAYERS[2])})`, num = x => Number.isInteger(x) ? x + '.' : String(x);
    this.mesh = new THREE.Mesh(g, ink({
      name: 'skyline', uniforms: { ...CITY, uRun: this.uRun }, side: THREE.DoubleSide, vdecl: 'in vec4 aSky; uniform float uRun; flat out vec4 vSky; out vec2 vAt;', local: 'vSky = aSky; vAt = position.xy;',
      world: /* glsl */`
        float t = fract(aSky.x + uRun / ${pick(l => num(l.metres), 'aSky.z')}), out_ = ${NEAR} * pow(${num(FAR / NEAR)}, t), R = ${pick(l => num(l.r), 'aSky.z')} - position.z;
        vec2 want = vec2(R * (aSky.y * out_ + position.x * out_ * aSky.y), cameraPosition.y + R * max(position.y * out_, -.12));
        // it does not bend with the street: take away beforehand what bend() is about to do
        float q = (R - 4.) * (R - 4.), a = uTwist * q; want -= vec2(uBend.x * q, -uBend.y * q); w.xyz = vec3(mat2(cos(a), -sin(a), sin(a), cos(a)) * want, -R);`,
      fdecl: 'flat in vec4 vSky; in vec2 vAt;' + TOOLS, surface: /* glsl */`
        float haze = ${pick(l => num(l.haze), 'vSky.z')}; bool face = vSky.w > 1.; s.id = 2. + vSky.z * 9. + floor(fract(vSky.w) * 60.); s.n = vec3(0., 0., 1.); s.col = raw(mix(vec3(.50, .44, .66), vec3(.62, .50, .62), fract(vSky.w * 5.)) * mix(1., .52, uNight), s.n); s.fog = haze - .06 * uNight;
        vec2 cell = vec2(.022, .036), c = floor(vAt / cell), f = fract(vAt / cell); float px = fwidth(vAt.x) / cell.x, lit = step(h12(c + floor(vSky.w * 90.)), .17 * smoothstep(.25, .8, uNight)) * step(.25, f.x) * step(.3, f.y) * step(.04, vAt.y) * (1. - smoothstep(.5, 1.1, px));
        if (face) { s.col = raw(vec3(1., .93, .74), s.n); s.fog = .35; s.emis = .8; } else if (lit > .5) { s.col = lamplight(h12(c)) * .95; s.emis = .55 - .12 * vSky.z; }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = -1;
  }
  update(run) { this.uRun.value = run.s; }
}
