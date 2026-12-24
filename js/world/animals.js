// The city's animals: dogs on leads and one tied outside a shop, pigeons, and a cat. It is always the same cat, there is
// never more than one of her, and she is always looking at you. How wide her pupils are is how far the city is gone.
// Also the two things people lean on: a low wall and a pram.
import * as THREE from '../../vendor/three.min.js';
import { Kit, SLOT } from '../gfx/kit.js';
import { Pool, solo } from '../gfx/pool.js';
import { ink } from '../gfx/material.js';
import { CURB_H } from '../config.js';
import { clamp, damp } from '../core/rng.js';

const TAU = Math.PI * 2, HALF = Math.PI / 2, wrap = a => a - TAU * Math.round(a / TAU);
const VDECL = `out vec3 vRest; flat out float vPart; uniform float uLong;
  vec3 yawBy(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x); }
  vec3 nodBy(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(p.x, c * p.y - s * p.z, c * p.z + s * p.y); }`, FDECL = 'in vec3 vRest; flat in float vPart;';
const uLong = { value: 0 };

// ---- dogs ---------------------------------------------------------------------------------------------------------------
export const DOGS = { SAUSAGE: 0, TERRIER: 1, CLOUD: 2, RACER: 3, HOUND: 4 }; const DOG_SIZE = [.95, .9, 1.05, 1.15, 1.05];
function dogs() {
  const k = new Kit(), fur = { slot: SLOT.HAIR }, two = fn => { for (const sd of [1, -1]) fn(sd); };
  [[1, 1, 1], [2, -1, 1], [3, 1, -1], [4, -1, -1]].forEach(([code, sd]) => { k.flex(0, code); k.paint('#fff', fur).pill([.03, .04], .25, { at: [sd * .072, .155, 0], seg: 5, rings: 1 }); });
  k.flex(0, 0).paint('#fff', fur).ball([.115, .125, .29], { seg: 10, rings: 7 });
  k.flex(0, 5).paint('#fff', fur).pill([.075, .06], .13, { at: [0, -.075, -.06], rot: [.55, 0, 0], seg: 7, rings: 1 }).ball([.085, .085, .10], { seg: 9, rings: 6 }).ball([.045, .042, .085], { at: [0, -.022, .11], seg: 7, rings: 4 });
  k.paint('#2a2036').ball(.021, { at: [0, -.005, .19], seg: 6, rings: 3 }); two(sd => k.ball(.0125, { at: [sd * .042, .028, .083], seg: 5, rings: 3 })); k.flex(1, 5); two(sd => k.paint('#e2d6e6', fur).ball([.024, .075, .046], { at: [sd * .082, .0, -.012], rot: [0, 0, sd * .16], seg: 6, rings: 4 }));
  k.flex(0, 5).paint('#e5453c').torus(.072, .017, { at: [0, -.085, -.065], rot: [.55, 0, 0], seg: 8, tube: 4 });
  k.flex(0, 6).paint('#fff', fur).pill([.024, .012], .19, { at: [0, .10, 0], seg: 5, rings: 1 });
  k.flex(0, 7).paint('#c23a38'); k.lathe([0, .2, .4, .6, .8, 1].map(t => [.0085, t]), { seg: 3 });
  return new Pool(k.build(), { max: 10, shadow: true, material: ink({
    name: 'dogs', vdecl: VDECL + 'const vec4 BREED[5] = vec4[5](vec4(1.30, .42, .84, 1.30), vec4(.78, .82, 1.06, .55), vec4(.74, .55, 1.75, .35), vec4(1.12, 1.40, .72, .70), vec4(1., 1., 1., 1.20));   /* length, leg, girth, ears */', fdecl: FDECL, uniforms: { uLong },
    // inst.x: breed + seed, y: gait, z: stride (below 0: sitting), w: turn of the head
    local: `int kind = int(inst.x); vec4 B = BREED[kind]; if (kind == 0) B.x += uLong; float amp = max(inst.z, 0.), ph = inst.y * 6.2831853, by = .29 * B.y + .085; bool sit = inst.z < 0.; vRest = p; vPart = limb;
      vec3 hip = vec3(0., .09, -.17 * B.x), head = vec3(0., by + .185, .27 * B.x + .075), tail = vec3(0., by + .05, -.26 * B.x); if (sit) { head = hip + nodBy(head - hip, -.72); head.y += .02; tail = vec3(0., .06, -.24 * B.x); }
      if (limb > 6.5) { float t = p.y; vec3 from = head + vec3(0., -.10, -.06), to = sit ? vec3(0., .72, -.60) : vec3(.18, .97, -.70); p = mix(from, to, t) + vec3(p.x, -.42 * t * (1. - t), p.z); }
      else if (limb > 5.5) { p = nodBy(p, sit ? -1.25 : -.75); p = yawBy(p, sin(ph * 2.) * .75); p += tail; }
      else if (limb > 4.5) { p.y -= flex * (B.w - 1.) * .055; p.xy *= flex > .5 ? vec2(1., B.w) : vec2(1.); if (kind == 2) { p.xy *= 1.12; } p = head + yawBy(nodBy(p, sit ? -.10 : .06 + sin(ph * 2.) * .05 * amp), inst.w); n = yawBy(n, inst.w); }
      else if (limb > .5) { float fr = limb < 2.5 ? 1. : -1., lr = mod(limb, 2.) > .5 ? 1. : -1., an = -sin(ph + (fr * lr > 0. ? 0. : 3.14159)) * amp * .62; p.y *= B.y; vec2 q = rot2(an) * vec2(p.y - .29 * B.y, p.z); p = vec3(p.x * mix(1., B.z, .6), q.x + .29 * B.y, q.y + fr * .20 * B.x); if (sit) { if (fr > 0.) { p.y *= 1.30; p.z = p.z - .13 * B.x; } else { p = vec3(p.x * 1.35, p.y * .30, p.z + .13); } } }
      else { p *= vec3(B.z, B.z, B.x); if (kind == 2) p *= 1. + .05 * sin(p.x * 60.) * sin(p.z * 55.) * sin(p.y * 58.); p.y += .02 * smoothstep(-.1, .25, p.z); p.y += by; if (sit) { p = hip + nodBy(p - hip, -.72); n = nodBy(n, -.72); } }
      p.y += abs(sin(ph)) * .02 * amp;`,
    surface: `int kind = int(vInst.x); if (vSlot > 3.5) { vec3 c = kind == 0 ? vec3(.62, .33, .20) : kind == 1 ? vec3(.93, .87, .80) : kind == 2 ? vec3(1., .97, .93) : kind == 3 ? vec3(.55, .52, .66) : vec3(.95, .86, .74); s.col = c * vCol;
      if (kind == 4 && vPart < .5 && vnoise(vRest.xz * 9. + vInst.x * 7.) > .55) { s.col = vec3(.56, .33, .24); s.id += 5.; } if (kind == 1 && vPart < 5.5 && vPart > 4.5 && vRest.x > .0) s.col = vec3(.60, .36, .26); if (kind == 3 && vPart < .5) { s.col = vec3(.85, .33, .30); s.id += 5.; } }`,       // the racer wears a coat
  }) });
}

// ---- pigeons: a = 0 on the ground … 1 on the wing, b = pecking ------------------------------------------------------------
function pigeons() {
  const k = new Kit(); k.flex(0, 0).paint('#fff').ball([.068, .070, .118], { at: [0, .10, 0], rot: [-.22, 0, 0], seg: 8, rings: 5 }).box([.06, .012, .13], { at: [0, .105, -.145], rot: [.18, 0, 0], one: true });
  k.flex(1, 5).paint('#fff').ball([.036, .042, .04], { at: [0, .185, .085], seg: 6, rings: 4 }); k.paint('#f0a24a').cyl(.012, 0, .045, { at: [0, .18, .135], rot: [HALF, 0, 0], seg: 3 }); k.paint('#e8604c').box([.05, .05, .008], { at: [0, .022, .0], one: true });
  for (const sd of [1, -1]) { k.flex(1, sd > 0 ? 1 : 2).paint('#fff'); k.add([[0, 0, .08], [0, 0, -.11], [.15, 0, .085], [.15, 0, -.10], [.27, 0, -.045]].map(p => ({ p: [p[0] * sd, .13, p[2]], n: [0, 1, 0] })), sd > 0 ? [0, 2, 1, 1, 2, 3, 2, 4, 3] : [0, 1, 2, 1, 3, 2, 2, 3, 4], { one: true }); }
  return new Pool(k.build(), { max: 26, shadow: true, material: ink({
    name: 'pigeons', side: THREE.DoubleSide, vdecl: VDECL, fdecl: FDECL, uniforms: { uLong },
    local: `vRest = p; vPart = limb; if (limb > .5 && limb < 2.5) { float sd = limb < 1.5 ? 1. : -1., x = abs(p.x), a = sin(uTime * 46. + inst.x * 40.) * 1.05 * inst.z + .15; float w = x * inst.z; p.x = sd * (.045 + w * cos(a)); p.y += w * sin(a) * (1. + x) - .03 * (1. - inst.z); p.z -= (1. - inst.z) * x * .35; }
      if (limb > 4.5) { p.y -= inst.w * .13; p.z += inst.w * .05; } if (limb < .5 && p.y < .06) p.y += inst.z * .04;`,
    surface: `if (vCol.b > .95) { float k = fract(vInst.x * 13.7); s.col = k < .16 ? vec3(.97, .94, .93) : k < .3 ? vec3(.70, .55, .56) : vec3(.60, .60, .76); if (vPart < .5 && vRest.z > .055 && k >= .16) { s.col = vec3(.42, .66, .62); } if (vPart > .5 && vPart < 2.5 && abs(vRest.z + .03) < .016) s.col = vec3(.32, .30, .46); }`,
  }) });
}

// ---- the cat, and the places she likes --------------------------------------------------------------------------------------
function cat() {
  const k = new Kit(), fur = '#4a3a68', cream = '#fff0dc'; k.flex(0, 0).paint(fur).lathe([[.001, 0], [.13, .004], [.158, .07], [.148, .16], [.112, .27], [.078, .36], [.001, .41]], { seg: 13, scale: [1, 1, 1.12], at: [0, 0, -.02] });
  k.mirror(() => { k.paint(fur).pill([.03, .038], .20, { at: [.05, .145, .112], seg: 6, rings: 2 }); k.paint(cream).ball([.038, .028, .052], { at: [.05, .027, .145], seg: 7, rings: 4 }); });
  k.flex(0, 5).paint(fur).ball([.122, .104, .104], { seg: 12, rings: 8 }); k.mirror(() => k.cyl(.05, .004, .115, { at: [.074, .098, -.005], rot: [0, 0, -.24], seg: 4 })); k.paint(cream).ball([.052, .036, .036], { at: [0, -.038, .083], seg: 8, rings: 4 }); k.paint('#e58fa6').ball([.014, .010, .010], { at: [0, -.017, .117], seg: 5, rings: 3 });
  k.flex(0, 7).paint('#e9f27a', { emis: 1.55 }); k.mirror(() => k.ball([.034, .038, .016], { at: [.050, .014, .090], seg: 8, rings: 4 }));
  k.flex((x, y, z) => clamp((.02 - y) * 3), 6).paint(fur).tube([[0, .05, -.14], [.13, .035, -.17], [.235, .01, -.08], [.26, -.13, -.02], [.24, -.27, .0], [.29, -.36, .05]], t => .03 - .008 * t, { seg: 12, sides: 6 });
  return solo(k.build(), { material: ink({
    name: 'cat', vdecl: VDECL, fdecl: FDECL, uniforms: { uLong },                                          // uDat: seed, turn, nod, pupils
    local: `vRest = p; vPart = limb; if (limb == 5. || limb == 7.) { p = vec3(0., .475, .04) + yawBy(nodBy(p, inst.z), inst.y); n = yawBy(nodBy(n, inst.z), inst.y); } if (limb == 6.) { p.z += sin(uBeat * 3.14159) * flex * .11; p.x += (.5 - .5 * cos(uBeat * 3.14159)) * flex * .05; }`,
    surface: `if (vPart < .5 && vRest.z > .05 && abs(vRest.x) < .062 * smoothstep(.10, .26, vRest.y) + .006 && vRest.y > .13) { s.col = vec3(1., .94, .86); s.id += 3.; } if (vPart == 6. && vRest.y < -.29) { s.col = vec3(1., .94, .86); s.id += 3.; }
      if (vPart == 7.) { vec2 e = vec2(abs(vRest.x) - .050, vRest.y - .014); if (length(e / vec2(mix(.0055, .026, vInst.w), .032)) < 1.) { s.col = vec3(.13, .08, .2); s.emis = 0.; s.id += 2.; } }`,
  }) });
}
function perches() {
  const make = fn => { const k = new Kit(); fn(k); return k.build(); }, stone = '#efe2d2';                 // built for the right-hand side, houses at +x
  return [
    { at: 6.30, y: 1.16, sun: false, geo: make(k => { k.paint(stone).box([.40, .08, 1.15], { at: [0, -.04, 0] }).mirror(() => {}); for (const z of [-.42, .42]) k.box([.30, .16, .09], { at: [.05, -.16, z], taper: [1, 1] }); k.paint('#d9694f').cyl(.085, .115, .17, { at: [.02, .085, .40], seg: 9 }); k.paint('#6fa36a').ball([.14, .13, .14], { at: [.02, .24, .40], seg: 8, rings: 5 }); k.paint('#ff8fa0'); for (const [x, y, z] of [[-.10, .28, .36], [-.03, .35, .46], [-.08, .22, .50]]) k.ball(.04, { at: [x, y, z], seg: 6, rings: 3 }); }) },
    { at: 3.66, y: .98, sun: true, geo: make(k => { k.paint('#5d8f86').cyl(.21, .25, .74, { at: [0, -.52, 0], seg: 12 }).paint('#fff1d6').cyl(.254, .254, .05, { at: [0, -.26, 0], seg: 12, open: true }); k.paint('#3f6b69').lathe([[.275, -.15], [.275, -.11], [.23, -.05], [.12, -.012], [.001, 0]], { seg: 12 }); }) },
    { at: 5.92, y: 2.86, sun: false, geo: make(k => { k.paint('#4a3f5c').box([1.15, .05, .05], { at: [.12, -.025, 0], one: true }).tube([[.66, -.5, 0], [.45, -.22, 0], [.1, -.06, 0]], .018, { seg: 6, sides: 4 }); k.paint('#e8604c').box([.72, .50, .06], { at: [-.02, -.36, 0] }); k.paint('#fff1d6').box([.60, .38, .075], { at: [-.02, -.36, 0], one: true }).paint('#3f6f8f').box([.26, .16, .09], { at: [-.05, -.38, 0], one: true }).torus(.06, .016, { at: [.10, -.37, .035], rot: [HALF, 0, 0], seg: 8, tube: 4 }); }) },
    { at: 6.02, y: .90, sun: true, geo: make(k => { for (const [y, r, c] of [[-.70, .06, '#d8ac78'], [-.34, -.10, '#e0b888']]) { k.paint(c); for (let i = 0; i < 3; i++) k.box([.56, .10, .46], { at: [0, y + i * .115, 0], rot: [0, r, 0], one: true }); } k.paint('#e58a3c'); for (const [x, z] of [[.17, .12], [.18, -.10]]) k.ball(.065, { at: [x, .02, z], seg: 7, rings: 4 }); }) },
    { at: 3.70, y: 1.30, sun: true, geo: make(k => { k.paint('#e2503f').cyl(.24, .24, 1.0, { at: [0, -.66, 0], seg: 14 }).cyl(.28, .28, .10, { at: [0, -1.10, 0], seg: 14 }); k.lathe([[.29, -.17], [.30, -.12], [.26, -.05], [.14, -.01], [.001, 0]], { seg: 14 }); k.paint('#3a2b52').box([.05, .035, .22], { at: [-.225, -.30, 0], one: true }); k.paint('#fff1d6').box([.03, .17, .15], { at: [-.235, -.52, 0], one: true }); }) },
  ];
}

// ---- a wall to sit on, a pram to push ---------------------------------------------------------------------------------------
function props() {
  const k = new Kit(); k.flex(0, 1).paint('#fff', { slot: SLOT.TRIM }).box([.40, .33, 1.9], { at: [0, .165, 0] }).paint('#e9d9c6').box([.50, .07, 2.0], { at: [0, .365, 0] });
  k.flex(0, 2).paint('#fff', { slot: SLOT.DOOR }).ball([.235, .27, .42], { at: [0, .70, .05], rot: [Math.PI, 0, 0], cut: .5, seg: 11, rings: 5 }).ball([.245, .33, .30], { at: [0, .68, -.13], rot: [-.42, 0, 0], cut: .5, seg: 11, rings: 5 }); k.paint('#fff1d6').ball([.20, .07, .33], { at: [0, .70, .10], seg: 9, rings: 4 }).ball(.085, { at: [0, .79, .0], seg: 8, rings: 5 });
  k.paint('#4a3f5c').box([.38, .03, .56], { at: [0, .405, .03], one: true }).box([.05, .16, .05], { at: [0, .44, .03], one: true }); for (const x of [-.20, .20]) { k.box([.02, .20, .03], { at: [x, .31, -.22], one: true }).box([.02, .24, .03], { at: [x, .29, .27], one: true }); k.tube([[x, .72, -.20], [x, .90, -.40], [x * .85, 1.0, -.50]], .016, { seg: 4, sides: 4 }); for (const [z, r] of [[-.22, .19], [.27, .15]]) k.torus(r, .022, { at: [x, r + .02, z], rot: [0, 0, HALF], seg: 12, tube: 4 }).box([.02, .03, r * 1.8], { at: [x, r + .02, z], one: true }).box([.02, r * 1.8, .03], { at: [x, r + .02, z], one: true }); } k.box([.36, .035, .035], { at: [0, 1.0, -.50], one: true });
  return new Pool(k.build(), { max: 12, shadow: true, material: ink({ name: 'walls-and-prams', local: 'if (abs(limb - inst.z) > .5) p = vec3(0.);' }) });
}

export class Animals {
  constructor(engine) {
    this.group = new THREE.Group(); this.dogPool = dogs(); this.birdPool = pigeons(); this.props = props(); this.pools = [this.dogPool, this.birdPool, this.props]; this.group.add(...this.pools.map(p => p.group));
    this.perches = perches(); this.cat = cat(); this.cat.mesh.scale.setScalar(1.22); this.dat = this.cat.mesh.material.uniforms.uDat.value; this.perch = solo(this.perches[0].geo, { shadow: true, material: ink({ name: 'perch' }) }); this.group.add(this.cat, this.perch); this.dogs = []; this.birds = []; this.prams = []; this.spots = [];
  }
  reset(run) { for (const p of this.pools) p.clear(); this.dogs.length = this.birds.length = this.prams.length = this.spots.length = 0; this.spot = null; this.cat.visible = this.perch.visible = false; this.lastPerch = -1; }

  // ---- called by the crowd while it fills a block
  block(n, s0, scene, R, free) {
    if (R.chance(.9) && n >= 0) {                                                                           // where she will be in this block
      let k = R.int(this.perches.length); if (k === this.lastPerch) k = (k + 1) % this.perches.length; this.lastPerch = k; const P = this.perches[k], side = R.sign(); let s = 0; for (let i = 0; i < 8 && !s; i++) { const q = s0 + 14.5 + 13 * R.int(4) + R.range(3, 4.2); if (free(q, side * P.at)) s = q; } if (s) this.spots.push({ s, k, side });
    }
    const flocks = scene === 'quiet' || scene === 'zoo' ? 1 + R.int(2) : scene === 'market' ? 1 : R.int(2);
    for (let f = 0; f < flocks; f++) { const side = R.sign(), s = s0 + R.range(14, 60), x = side * R.range(3.75, 4.4), m = 3 + R.int(4); for (let i = 0; i < m && this.birds.length < 24; i++) { const h = this.birdPool.add({ s: s + R.gauss() * .8, x: side * Math.max(3.45, Math.abs(x) + R.gauss() * .3), y: CURB_H, ry: R.range(0, TAU), seed: R.next(), scale: R.range(1.1, 1.3) }); this.birds.push({ h, side, at: R.range(4.5, 12), up: R.range(3.1, 4.6), on: R.range(.72, 1.06), over: R.range(-.6, 2.4), t: -1, tick: R.range(0, 9) }); } }
  }
  walk(p, R) { if (this.dogs.length < 9) this.dogs.push(this._dog(R, p, 0)); }
  tie(s, side, R) { if (this.dogs.length < 9) { const d = this._dog(R, null, side); d.h.s = s; d.h.x = side * 5.84; d.h.y = CURB_H; d.h.ry = d.face = -side * (HALF - .35); d.h.a = -1; this.dogs.push(d); } }
  _dog(R, p, side) { const k = R.int(5); return { h: this.dogPool.add({ s: 0, y: -9, seed: k + R.range(.05, .9), scale: DOG_SIZE[k] * R.range(.94, 1.06) }), p, side, face: 0, osc: R.int(48), sniff: R.next() }; }
  pram(p) { if (this.prams.length < 5) this.prams.push({ h: this.props.add({ s: p.s, y: -9, a: 2, seed: p.seed }), p }); }
  wall(s, x, side) { this.props.add({ s, x, y: CURB_H, a: 1, seed: .3 + s % 1 }); }

  event(e, run) { if (e.type === 'hit' && !e.soft) for (const b of this.birds) if (b.t < 0 && b.h.s - run.s < 30) b.at = 99; }

  update(run, dt, pulse) {
    uLong.value = 1.9 * run.chaos.heat ** 2;                                                               // the dachshund. Nobody has ever remarked on it
    for (let i = this.dogs.length - 1; i >= 0; i--) {
      const d = this.dogs[i], h = d.h, p = d.p; if (h._i < 0 || (p && p.gone)) { this.dogPool.remove(h); this.dogs[i] = this.dogs[this.dogs.length - 1]; this.dogs.pop(); continue; }
      let osc = d.osc; if (p) { const c = Math.cos(p.ry), s = Math.sin(p.ry), lx = -.42 * p.size, lz = .95 * p.size; osc = p.osc; h.x = p.x + c * lx + s * lz; h.s = p.s - (c * lz - s * lx); h.y = p.y; h.ry = p.ry; h.a = Math.min(1, p.stride * 1.1); d.face = p.ry; }
      const u = h.s - run.s, yaw = wrap(Math.atan2(run.x - h.x, u) - h.ry), near = run.started && u > -2 && u < 24; h.phase = (pulse.turn[osc] / TAU + .25) % 1; h.b = damp(h.b, near ? clamp(yaw, -1.2, 1.2) : Math.sin(run.t * .5 + d.sniff * 40) * .5, 6, dt); this.dogPool.set(h);
    }
    for (let i = this.prams.length - 1; i >= 0; i--) { const { h, p } = this.prams[i]; if (h._i < 0 || p.gone) { this.props.remove(h); this.prams[i] = this.prams[this.prams.length - 1]; this.prams.pop(); continue; } const c = Math.cos(p.ry), z = .95 * p.size; h.x = p.x + Math.sin(p.ry) * z; h.s = p.s - c * z; h.y = p.y; h.ry = p.ry; h.sx = h.sy = h.sz = p.size; this.props.set(h); }
    for (let i = this.birds.length - 1; i >= 0; i--) {
      const b = this.birds[i], h = b.h; if (h._i < 0 || h.y > 15) { this.birdPool.remove(h); this.birds[i] = this.birds[this.birds.length - 1]; this.birds.pop(); continue; }
      if (b.t < 0) { b.tick += dt; const k = b.tick % 1.5; h.b = k < .5 ? Math.abs(Math.sin(k * TAU)) : 0; if (h.s - run.s < b.at && run.v > 3 && h.s > run.s - 2) { b.t = 0; b.v = run.v * b.on; } }
      else { b.t += dt; const k = Math.min(1, b.t * 5); h.a = k; h.b = 0; h.y += b.up * k * dt * (.6 + b.t); h.s += b.v * k * dt; h.x -= b.side * b.over * k * dt; h.ry = Math.PI + b.side * .25 * b.over; h.rx = -.25; }
      this.birdPool.set(h);
    }
    this._cat(run, dt); for (const p of this.pools) { p.scroll(run.s); p.group.visible = p.live.length > 0; }
  }
  /** She turns up at the next place only when the last one is behind you. Nobody has ever seen her walk there. */
  _cat(run, dt) {
    const S = this.spots, g = this.cat; if (this.spot && this.spot.s < run.s - 5) this.spot = null; while (S.length && S[0].s < run.s + (run.started ? 26 : 9)) S.shift();
    if (!this.spot && S.length) { const c = this.spot = S.shift(), P = this.perches[c.k]; this.x = c.side * P.at; g.rotation.y = this.face = -c.side * .95; this.perch.mesh.geometry = this.perch.shade.geometry = P.geo; this.perch.shade.visible = P.sun; this.perch.rotation.y = c.side > 0 ? 0 : Math.PI; g.position.set(this.x, P.y + CURB_H, 0); this.perch.position.copy(g.position); this.yaw = 0; }
    g.visible = this.perch.visible = !!this.spot && this.spot.s < run.s + 135; if (!g.visible) return;
    const u = this.spot.s - run.s; g.position.z = this.perch.position.z = -u; this.yaw = damp(this.yaw, clamp(wrap(Math.atan2(run.x - this.x, u + 1.5) - this.face), -1.7, 1.7), 9, dt); this.dat.set(.62, this.yaw, clamp((g.position.y - 1.1) / Math.max(3, Math.abs(u)), -.4, .5), clamp(run.chaos.heat * 1.1));
  }
}
