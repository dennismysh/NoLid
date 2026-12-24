// Things worth picking up: beans, a pot of coffee, a lid and a donut. They float, they turn and they shine, which is how
// you tell them from everything that wants to hit you. Turning and bobbing happens in the vertex stage; this file only
// moves the few that are on their way into the mug.
import * as THREE from '../../vendor/three.min.js';
import { Kit } from '../gfx/kit.js';
import { Pool } from '../gfx/pool.js';
import { ink, FLAG } from '../gfx/material.js';
import { LANE } from '../config.js';
import { clamp, lerp, smooth } from '../core/rng.js';

const FLIGHT = .2, TAU = Math.PI * 2;                        // seconds from hand to mug
const MARK = { bean: 0, pot: 1, lid: 2, donut: 3 };           // what lies on the ground under it

const DECL = 'out vec3 vRest; flat out float vPart;', FDECL = 'in vec3 vRest; flat in float vPart;';
// `wave` is one clock for the whole street, a little later the further away: so a wave runs down every row of beans.
const LOCAL = /* glsl */`
  vRest = p; vPart = limb; float wave = uBeat * 3.14159 - inst.y, away = smoothstep(16., 75., -(M * vec4(0., 0., 0., 1.)).z);
  #define SPIN(a) { p.xz = rot2(a) * p.xz; n.xz = rot2(a) * n.xz; }
`;
const FLOAT = 'p *= 1. + .5 * away; p.y += .07 * sin(wave * 2.);';     // far ones are drawn a little larger, or nobody would see them
const GLINT = 'float glint = dot(s.n, normalize(V * .7 + vec3(-.42, .85, .1)));';

function bean() {
  const k = new Kit(); k.paint('#b0622f', { emis: .5 }).ball([.175, .265, .14], { seg: 13, rings: 8 });
  return [k.build(), {
    local: `if (p.z > 0.) p.z *= .62; p.xy = rot2(.45) * p.xy; n.xy = rot2(.45) * n.xy; SPIN(wave) ${FLOAT}`,
    surface: `${GLINT} vec3 r = vRest; float bow = 1. - r.y * r.y / .0702, crease = abs(r.x - .05 * sin(r.y * 11.5));       // the S
      if (r.z > 0. && crease < .012 + .022 * bow) { s.col = vec3(.30, .13, .09); s.id += 3. * step(dist, 34.); s.emis = 0.; }
      else if (glint > .93) { s.col = vec3(1., .90, .74); s.emis = 1.3; } else if (glint > .72) s.col *= 1.16;`,
  }];
}
function pot() {
  const k = new Kit(), red = '#ee5a44', cream = '#fff3da', dark = '#3a2b52', e = { emis: .5 }; k.flex(0, 1);
  k.paint(red, e).lathe([[.19, 0], [.215, .03], [.205, .15]], { seg: 14 }).lathe([[.196, .24], [.165, .40], [.16, .43]], { seg: 14 }); k.paint(cream, e).lathe([[.207, .15], [.197, .24]], { seg: 14 });
  k.paint(red, e).lathe([[.175, .43], [.16, .475], [.08, .52], [.001, .53]], { seg: 14 }); k.paint(dark).ball(.036, { at: [0, .555, 0], seg: 8 });
  k.paint(red, e).tube([[.15, .12, 0], [.27, .20, 0], [.31, .36, 0], [.40, .43, 0]], t => .055 - .028 * t, { seg: 7, sides: 7 }); k.paint(dark).tube([[-.15, .39, 0], [-.31, .42, 0], [-.35, .25, 0], [-.19, .08, 0]], .027, { seg: 9, sides: 5 });
  k.paint('#fffaf0', { emis: 1.3 }); for (let i = 0; i < 3; i++) { k.flex(i / 3, 2); k.ball(.085, { seg: 8, rings: 5 }); }                     // three puffs of steam, forever
  return [k.build(), { local: `if (limb > 1.5) { float t = fract(uTime * .55 + flex), z = sin(t * 3.14159); p = p * (.35 + z) + vec3(.10 * sin(t * 7. + flex * 9.), .60 + t * .55, 0.); } else SPIN(wave * .5) p.y -= .30; p *= 1.3; ${FLOAT}`, surface: `${GLINT} if (vPart < 1.5 && glint > .955) { s.col = vec3(1., .95, .88); s.emis = 1.2; }` }];
}
function lid() {
  const k = new Kit(), white = { emis: .75 }; k.flex(0, 1);
  k.paint('#ffffff', white).lathe([[.25, -.065], [.268, -.05], [.268, -.015], [.236, -.005]], { seg: 20 }).lathe([[.228, -.005], [.212, .07], [.19, .085], [.15, .13], [.001, .145]], { seg: 20 });
  k.paint('#ffffff', white).box([.13, .03, .07], { at: [0, .115, .125], rot: [.35, 0, 0], one: true }); k.paint('#4a3a66').box([.075, .012, .024], { at: [0, .134, .132], rot: [.35, 0, 0], one: true });
  k.flex(0, 2); k.paint('#ffcf4a', { emis: 1.6 }).torus(.20, .024, { at: [0, .40, -.03], seg: 20, tube: 6 });                            // a halo, as is proper for a relic
  return [k.build(), { local: `if (limb < 1.5) { SPIN(wave * .5) p.yz = rot2(.62) * p.yz; n.yz = rot2(.62) * n.yz; } else { p.yz = rot2(.34) * p.yz; p.y += .03 * cos(uBeat * 6.28318) - .05; } p *= 1.2; ${FLOAT}`, surface: `${GLINT} if (vPart < 1.5 && glint > .96) s.emis = 1.6;` }];
}
function donut() {
  const k = new Kit(); k.paint('#ffffff', { emis: .5 }).torus(.25, .13, { seg: 22, tube: 10 });
  return [k.build(), {
    local: `p.yz = rot2(1.5708) * p.yz; n.yz = rot2(1.5708) * n.yz; SPIN(sin(wave * .5) * .95) p *= 1.12; ${FLOAT}`,
    surface: `${GLINT} float u = vUv.x, v = vUv.y, top = vRest.y + .018 * sin(u * 44.) + .012 * sin(u * 101.);                            // the icing ran a little before it set
      s.col = vec3(.93, .66, .36); if (top > -.012) { s.col = vec3(1., .55, .68); s.id += 4.;
        vec2 g = vec2(u * 24., v * 11.), c = floor(g); vec2 h = h22(c + 5.), f = fract(g) - .5 - (h - .5) * .3; float a = h.x * 6.283; f = vec2(cos(a) * f.x + sin(a) * f.y, cos(a) * f.y - sin(a) * f.x);
        if (h.y > .30 && abs(f.x) < .34 && abs(f.y) < .12 && dist < 32.) { s.col = swatch(15., h.x * 3.7); s.id += 9. + floor(h.y * 30.) * step(dist, 15.); s.emis = .8; } else if (glint > .93) { s.col = vec3(1., .93, .94); s.emis = 1.2; } }`,
  }];
}
/** A soft mark on the ground so you can see which lane it is in, and for the lid a shaft of light. */
function marks() {
  const k = new Kit(); k.flex(0, 1); k.paint('#ffffff').mat([1.9, 1.9], { at: [0, .025, 0] }); k.flex(0, 2).cyl(.52, .20, 4.2, { at: [0, 2.1, 0], seg: 12, open: true }).flex(0, 3).card([2.3, 2.3], { at: [0, 1.0, -.25] });     // ground, shaft, glory
  return [k.build(), {
    blended: true, side: THREE.DoubleSide, vdecl: DECL, fdecl: FDECL, local: 'vRest = p; vPart = limb; if (limb > 1.5 && abs(inst.y - 2.) > .5) p = vec3(0.);',
    surface: `float r = length(vRest.xz) / .95, kind = vInst.y, beat = .5 + .5 * cos(uBeat * 6.28318); s.emis = 2.; s.fog = .5; vec2 g = (vRest.xy - vec2(0., 1.)) / 1.15; float gr = length(g);
      if (vPart > 2.5) { float a = atan(g.y, g.x) + uTime * .3, ray = smoothstep(.0, .22, sin(a * 7.) - .25 * sin(a * 3. + 1.)); s.col = vec3(1., .88, .52); s.alpha = (.62 * ray + .20) * smoothstep(1., .28, gr); }
      else       if (vPart > 1.5) { s.col = mix(uLamp, vec3(1., .98, .88), .6); s.alpha = .34 * smoothstep(4.2, .4, vRest.y) * pow(abs(dot(s.n, V)), .8); }
      else if (kind < .5) { s.emis = 0.; s.col = uShade * .55; s.alpha = .42 * smoothstep(.36, .10, r); }
      else { float ring = smoothstep(.09, .0, abs(r - .62 - .06 * beat)); s.col = kind < 1.5 ? vec3(1., .82, .55) : kind < 2.5 ? vec3(1., .96, .78) : vec3(1., .72, .80); s.alpha = .62 * ring + .26 * smoothstep(.62, .0, r); }`,
  }];
}

const at = new THREE.Vector3();
export class Pickups {
  constructor(engine) {
    this.engine = engine; this.group = new THREE.Group(); this.live = []; this.spare = []; this.last = -1; this.mug = null;
    const pool = ([geo, o], max, name) => { const p = new Pool(geo, { max, material: ink(name === 'mark' ? { name: 'pick-mark', ...o } : { name: 'pick-' + name, flags: FLAG.BOLD, vdecl: DECL, fdecl: FDECL, ...o, local: LOCAL + o.local }) }); this.group.add(p.group); return p; };
    this.pools = { bean: pool(bean(), 96, 'bean'), pot: pool(pot(), 6, 'pot'), lid: pool(lid(), 6, 'lid'), donut: pool(donut(), 6, 'donut') }; this.marks = pool(marks(), 110, 'mark'); this.marks.mesh.renderOrder = 6; this.all = [...Object.values(this.pools), this.marks];
  }
  clear() { for (const p of this.all) { p.clear(); p.group.visible = false; } this.spare.push(...this.live); this.live.length = 0; this.last = -1; }
  event(e, run) {}

  _add(p) {
    const o = this.spare.pop() || {}, x = p.lane * LANE; o.p = p; o.x = x; o.y = p.y; o.s = p.s; o.pool = this.pools[p.kind] || this.pools.bean;
    o.h = o.pool.add({ s: p.s, x, y: p.y, seed: p.seed, phase: p.s * .62 % TAU }); o.m = this.marks.add({ s: p.s, x, seed: p.seed, phase: MARK[p.kind] || 0 }); this.live.push(o);
  }
  _drop(i) { const o = this.live[i]; o.pool.remove(o.h); this.marks.remove(o.m); this.live[i] = this.live[this.live.length - 1]; this.live.pop(); this.spare.push(o); }

  sync(run, dt) {
    let last = this.last; for (let i = 0; i < run.pickups.length; i++) { const p = run.pickups[i]; if (p.id > this.last && !p.taken) { this._add(p); if (p.id > last) last = p.id; } } this.last = last;
    // where the mug is right now; until there is one, about where a right hand would be
    this.mug ||= this.engine.scene.getObjectByName('mug') || null; if (this.mug) this.mug.getWorldPosition(at); else at.set(run.x + .45, run.y + 1.5, -.1); at.y += .22;

    for (let i = this.live.length - 1; i >= 0; i--) {
      const o = this.live[i], p = o.p, h = o.h, ahead = p.s - run.s;
      if (p.taken) {
        const t = (run.t - p.taken) / FLIGHT; if (t >= 1 || t < 0) { this._drop(i); continue; }
        if (o.m._i >= 0) this.marks.remove(o.m);
        const k = t * t * (3 - 2 * t), up = Math.max(o.y, at.y) + .75, a = (1 - k) * (1 - k), b = 2 * k * (1 - k), c = k * k;              // up and over, like a coin into a well
        h.x = a * o.x + b * (o.x + at.x) / 2 + c * at.x; h.y = a * o.y + b * up + c * at.y; h.s = a * (o.s - o.s0) + c * -at.z + run.s; h.sx = h.sy = h.sz = 1 - .72 * k; o.pool.set(h); continue;
      }
      if (ahead < -5) { this._drop(i); continue; }
      const x0 = p.lane * LANE; let w = 0;                                                       // with the donut in hand, beans nearby cannot help themselves
      if (run.donut > 0 && p.kind === 'bean' && ahead < 13 && Math.abs(x0 - run.x) < 2.65) { w = smooth(13, 1.2, ahead); w *= w; }
      if (w > 0 || o.w > 0) { o.w = w; o.x = lerp(x0, run.x, w); o.y = lerp(p.y, run.y + 1.15, w) + Math.sin(w * Math.PI) * .35; o.s = p.s - w * 1.2; h.x = o.x; h.y = o.y; h.s = o.s; h.sx = h.sy = h.sz = 1 - .25 * w; o.pool.set(h); o.m.x = o.x; o.m.sx = o.m.sz = 1 - .6 * w; if (o.m._i >= 0) this.marks.set(o.m); }
      o.s0 = run.s;
    }
    for (const p of this.all) { p.scroll(run.s); p.group.visible = p.live.length > 0; }
  }
}
