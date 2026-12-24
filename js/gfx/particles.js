// Everything that flies about for a moment: spilled coffee, dust, debris, impact stars, speed lines.
// Drawn like a good comic: few, big, brief. Two draw calls: `solid` shapes get an ink outline, `light` strokes do not.
//
// A particle is one square with a small drawing on it (a distance field in SHAPES, below), so a new effect is a
// line in this file and never a texture. Positions are in the runner's frame (z = 0 is the runner, + toward the
// camera); `vs` is a particle's own speed along the street, so whatever stops is left behind as the run goes on.
import * as THREE from '../../vendor/three.min.js';
import { Kit } from './kit.js';
import { ink, U } from './material.js';
import { Rng, clamp } from '../core/rng.js';
import { LANE, ROAD_HALF, CURB_H } from '../config.js';

const S = { DROP: 1, SPLAT: 2, PUFF: 3, STAR: 4, NUT: 5, HOOP: 6, SPLINTER: 7, FEATHER: 8, SCRAP: 9, TWINKLE: 10, NOTE: 11, CONFETTI: 12, CROWN: 13, SQUIGGLE: 14, GUSH: 15, SPARKS: 16, RIPPLE: 17, POUR: 18, DASH: 19, SWIRL: 20 };
const FACE = 0, FLAT = 1, FLY = 2, ALONG = 3;                    // turned to the camera; lying on the road; pointing where it flies; a streak along the street
const SPLASH = 1, BOUNCE = 2, VANISH = 3;                        // what it does when it reaches the ground
const WET = .35;                                                 // how wet the street must be for splashes instead of dust
const COFFEE = 0x7b4023, WATER = 0xa8dbe8, SPRAY = 0xc9e6ee, DUST = 0xfff1dc, WHITE = 0xfffaf0, GOLD = 0xffce55, ORANGE = 0xf27b3a;
const PARTY = [0xff6b5e, 0xffc94d, 0x4fc3b0, 0x5a8fe0, 0xe879b0, 0xa58be8, 0xfff3dc];

const FDECL = /* glsl */`
float aa(float d){ float w = max(fwidth(d), 1e-5); return clamp(.5 - d / w, 0., 1.); }
float smin(float a, float b, float k){ float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float seg(vec2 p, vec2 a, vec2 b){ vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)); }
mat2 turn(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
vec3 hue(float v){ return vec3(floor(v / 65536.), mod(floor(v / 256.), 256.), mod(v, 256.)) / 255.; }
vec3 litN(vec3 V){ float c = dot(V, uKeyDir); return uKeyDir * .22 + normalize(V - uKeyDir * c) * .9755; }      // always the lit tone
float stroke(float off, float at, float lo, float hi, float w){ return at < lo || at > hi ? 1. : off - w * smoothstep(lo, lo + .3, at) * (1. - smoothstep(hi - .15, hi, at)); }
`;
// p runs from −1 to 1 across the square; k is age / life; sd a seed; x a spare number. Each shape sets d (inside < 0) and s.col.
const SHAPES = /* glsl */`
  int kind = int(floor(vInst.y)); float k = fract(vInst.y) * 1.002, sd = vInst.x, x = vInst.w, d = 1., b = 0.; vec2 p = vUv * 2. - 1.;
  vec3 c = hue(vInst.z), dark = c * vec3(.70, .62, .72), pale = mix(c, vec3(1.), .45), line = mix(uInk, vec3(1., .95, .86), uNight); float r = length(p), a = atan(p.y, p.x); s.col = c; s.n = litN(V); s.emis = .32;
  if (kind == ${S.DROP}) {                                       // flies toward +y
    float t = clamp((p.y + .96) / 1.36, 0., 1.); d = min(length(p - vec2(0., .40)) - .47, max(abs(p.x) - .47 * pow(t, .75), abs(p.y + .28) - .68));
    s.col = mix(c, dark, aa(.18 + p.x * .9 + p.y * .1)); s.col = mix(s.col, vec3(1., .95, .86), aa(length((p - vec2(-.15, .50)) * vec2(1., .7)) - .11));
  } else if (kind == ${S.SPLAT}) {                               // darker in the middle, drying lighter
    float R = .56 + .10 * sin(a * 3. + sd * 40.) + .07 * sin(a * 5. + sd * 91.) + .045 * sin(a * 9. + sd * 57.), dry = smoothstep(.10, 1., k); d = r - R;
    for (int i = 0; i < 4; i++) { float f = float(i), t = f * 1.7 + sd * 37.; d = min(d, length(p - vec2(cos(t), sin(t)) * (.80 + .10 * sin(f * 9. + sd * 20.))) - (.055 + .05 * fract(sd * 13. + f * .37))); }
    s.col = mix(mix(c, vec3(.80, .66, .56), dry * .75), mix(dark * .8, vec3(.70, .53, .43), dry * .8), aa(r - R * .60 + .05 * sin(a * 4. + sd * 9.)));
    s.col = mix(s.col, vec3(1., .93, .84), aa(abs(r - R * .74) - .035) * step(abs(a - 2.1), .55) * (1. - smoothstep(.05, .20, k))); s.flags = 64.; s.emis = .12;
  } else if (kind == ${S.PUFF}) {                                // a cloud that swells, then breaks into balls and is gone
    float g = 1. - pow(1. - k, 2.5), best = 9., ra = 1.; vec2 at = vec2(0.);
    for (int i = 0; i < 6; i++) { float f = float(i), t = f * 1.257 + sd * 17.; vec2 q = i == 5 ? vec2(0.) : vec2(cos(t), sin(t) * .8) * (.26 + .36 * g); float ro = (i == 5 ? .44 : .33 + .13 * fract(sd * 31. + f * .618)) * (1. - pow(k, 2.6)) * (.55 + .45 * min(k * 6., 1.)), e = length(p - q) - ro; if (e < best) { best = e; at = q; ra = ro; } }
    d = best; s.col = mix(vec3(.84, .77, .85) * c, c, aa(length(p - at - vec2(.16, .24) * ra) - ra * .92));
  } else if (kind == ${S.STAR}) {
    float m = (a / 6.28318 + .5) * 10., i = floor(m + .5), f = 1. - abs(m - i) * 2., R = mix(.50, .74 + .24 * h11(mod(i, 10.) + sd * 50.), f); d = r - R; s.col = mix(c, vec3(1., .98, .90), aa(r - R * .66)); s.emis = 1.3;
  } else if (kind == ${S.NUT}) {
    p.y /= max(.28, abs(cos(x))); vec2 q = abs(p); d = max(max(q.x * .866 + q.y * .5, q.y) - .78, .40 - length(p)); s.col = mix(c, pale, aa(p.y * .8 - p.x * .5 - .05));
  } else if (kind == ${S.HOOP}) {
    p.x /= max(.22, abs(cos(x))); r = length(p); d = max(r - .92, .64 - r); s.col = mix(c, pale, aa(-p.y * .9 + p.x * .3 + .1));
  } else if (kind == ${S.SPLINTER}) {
    float w = .62 * (1. - .75 * (p.y * .5 + .5)); d = max(abs(p.x + .20 * p.y) - w, abs(p.y + .10 * sin(p.x * 9.)) - .90); s.col = mix(c, dark, step(p.x + .2 * p.y, -.05));
  } else if (kind == ${S.FEATHER}) {
    p.x += .30 * p.y * p.y - .12; d = abs(p.x) - .72 * sqrt(max(1. - p.y * p.y, 0.)) * (1. - .30 * p.y); d = max(d, min(abs(p.x) - .16, .06 - abs(p.y - .1 - abs(p.x) * .4))); if (p.y < -.5) d = min(d, max(abs(p.x) - .09, abs(p.y) - .98)); s.col = mix(c, pale, step(0., p.x)); if (abs(p.x) < .06) b = 1.;
  } else if (kind == ${S.SCRAP}) {
    vec2 q = turn(sd * 6.) * p; q.y /= max(.35, abs(cos(x))); d = max(max(q.x + q.y * .25 * sd - .66, -q.x + q.y * .2 - .60), max(q.y - q.x * .3 - .52, -q.y - .22 * q.x - .60)); s.col = mix(c, dark, step(q.x * .7 + q.y, -.10));
  } else if (kind == ${S.TWINKLE}) {
    d = pow(abs(p.x), .55) + pow(abs(p.y), .55) - .95 * (1. - pow(abs(k * 2. - 1.), 3.)); s.col = mix(c, vec3(1.), aa(r - .3)); s.emis = 1.4;
  } else if (kind == ${S.NOTE}) {                                // one quaver, or a pair with a beam
    mat2 m = turn(-.4); d = length(m * (p - vec2(-.38, -.62)) * vec2(1., 1.45)) - .33; d = min(d, seg(p, vec2(-.10, -.58), vec2(-.10, .74)) - .085);
    if (sd > .5) { d = min(d, length(m * (p - vec2(.42, -.50)) * vec2(1., 1.45)) - .33); d = min(d, seg(p, vec2(.70, -.46), vec2(.70, .84)) - .085); d = min(d, seg(p, vec2(-.10, .68), vec2(.70, .80)) - .15); }
    else d = min(d, max(seg(p, vec2(-.08, .72), vec2(.42, .22)) - .13, -(p.x + .16)));
  } else if (kind == ${S.CONFETTI}) {
    p.y /= max(.16, abs(cos(x))); d = max(abs(p.x) - .80, abs(p.y) - .82); s.col = cos(x) > 0. ? c : dark;
  } else if (kind == ${S.CROWN}) {                               // a crown of water, thrown outward from the middle
    float up = 1. - pow(2. * k - .75, 2.) * .62, y = (p.y + .78) / 1.6, w = p.x / (.52 + .50 * max(y, 0.)), i = floor(w * 2.5 + .5), f = abs(w * 2.5 - i) * 2., top = up * (.22 + .72 * pow(1. - f, 1.6) * (.72 + .28 * cos(i * 2.1 + sd * 9.)));
    d = max(max(abs(w) - 1., y - top), .16 * (1. - sqrt(max(1. - p.x * p.x * 1.7, 0.))) - p.y - .78); s.col = mix(c, pale, aa(.10 - y + .05 * sin(p.x * 14.))); s.col = mix(s.col, vec3(1.), aa(abs(y - top * .72) - .035) * .8);
  } else if (kind == ${S.SQUIGGLE}) {                            // somebody's composure
    float boil = floor(uTime * 9.); vec2 q = p * vec2(1., 1.15); r = length(q); a = atan(q.y, q.x); for (int i = 0; i < 4; i++) { float t = a + 6.28318 * float(i); d = min(d, abs(r - .50 - .24 * sin(t * 1.25 + sd * 9. + boil) - .13 * sin(t * 2.75 + boil * 2.3)) - .05); } s.col = line;
  } else if (kind == ${S.GUSH}) {                                // a tongue of coffee leaving the mug toward +y
    d = smin(seg(p, vec2(0., -.95 + k * 1.5), vec2(.06 * sin(sd * 40. + p.y * 5.), .15)) - mix(.30, .16, k), length(p - vec2(-.44, .38 + .22 * k)) - .21, .34); d = smin(d, length(p - vec2(.02, .64 + .12 * k)) - .23, .30); d = smin(d, length(p - vec2(.47, .30 + .26 * k)) - .18, .34); d = max(d, .21 * smoothstep(.25, .8, k) - length(p - vec2(.20 - sd * .4, -.05)));
    s.col = mix(c, dark, aa(.12 + p.x * .8 + p.y * .15)); s.col = mix(s.col, vec3(1., .90, .72), aa(seg(p, vec2(-.20, -.15 + k * .6), vec2(-.42, .40 + .2 * k)) - .05));
  } else if (kind == ${S.SPARKS}) {                              // a ring of small stars, opening
    float i = floor((a / 6.28318 + .5) * 8.), t = (i + .5) / 8. * 6.28318 - 3.14159, z = (1. - k * k) * (mod(i, 2.) > .5 ? .27 : .18); vec2 q = turn(-t) * p - vec2(.34 + .42 * (1. - pow(1. - k, 2.)), 0.); d = pow(abs(q.x) / z, .7) + pow(abs(q.y) / (z * .7), .7) - 1.; s.col = mix(c, vec3(1., .98, .9), aa(length(q) - z * .22)); s.emis = 1.35;
  } else if (kind == ${S.RIPPLE}) {
    for (int i = 0; i < 3; i++) d = min(d, abs(r - .26 - .28 * float(i) - .14 * k) - .045 * (1. - k)); d = max(d, abs(p.y) - abs(p.x) * .8); s.col = line;
  } else if (kind == ${S.POUR}) {                                // coffee from above, into the mug at the bottom edge
    float head = max(1. - 2.2 * smoothstep(0., .22, k), -1.), tail = 1. - 2. * smoothstep(.62, 1., k), w = .34 + .10 * sin(p.y * 7. + uTime * 26.) * (1. - k) + .12 * p.y; p.x -= .10 * sin(p.y * 4. + uTime * 18.); d = max(abs(p.x) - w, max(p.y - tail, head - p.y)); s.col = mix(c, dark, aa(.05 + p.x)); s.col = mix(s.col, vec3(1., .88, .68), aa(abs(p.x + .12) - .06));
  } else if (kind == ${S.DASH}) {                                // a pen stroke, drawn from +y down
    float t = .5 - p.y * .5; d = stroke(abs(p.x + x * (p.y * p.y - .5)), t, 1.15 * smoothstep(.40, 1., k) - .15, 1.05 * smoothstep(0., .50, k), .85); s.emis = .9;
  } else if (kind == ${S.SWIRL}) {                               // a line of wind that ends in a curl, drawn from left to right
    float lo = 1.25 * smoothstep(.40, 1., k) - .25, hi = 1.05 * smoothstep(0., .60, k); if (p.x < .30) d = stroke(abs(p.y + .42 - .12 * (1. - cos(2.6 * (p.x - .30)))), (p.x + 1.) * .377, lo, hi, .055);
    vec2 q = p - vec2(.30, -.02); float an = atan(q.x, -q.y); if (an < 0.) an += 6.28318; if (an < 4.7) d = min(d, stroke(abs(length(q) - .40 + .045 * an), .49 + an * .1085, lo, hi, .055)); s.emis = .9;
  }
`;

export class Particles {
  constructor(engine) {
    this.engine = engine; this.group = new THREE.Group(); this.rng = new Rng(77); this.lastS = null; this.trailT = 0; this.gustT = 0; this._at = new THREE.Vector3();
    const card = new Kit().paint('#fff').card([1, 1]).build();
    this.solid = this._layer(card, 150, ink({ name: 'sprite', surface: SHAPES + 'if (d > 0.) discard; s.id = 1. + mod(floor(sd * 977.) + b * 41., 250.);', fdecl: FDECL, side: THREE.DoubleSide }));
    this.light = this._layer(card, 40, ink({ name: 'stroke', surface: SHAPES + 's.alpha = .88 * aa(d); if (s.alpha < .01) discard;', fdecl: FDECL, side: THREE.DoubleSide, blended: true })); this.light.mesh.renderOrder = 22;
  }
  _layer(card, max, mat) {
    const geo = card.clone(), dat = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); dat.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('iDat', dat);
    const mesh = new THREE.InstancedMesh(geo, mat, max); mesh.frustumCulled = false; mesh.count = 0; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(mesh);
    return { mesh, dat, max, n: 0, all: Array.from({ length: max }, () => ({ shape: 0, mode: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vs: 0, w: 1, h: 1, thin: 1, roll: 0, spin: 0, g: 0, drag: 0, age: 0, life: 1, seed: 0, tint: 0, x0: 0, dx: 0, pop: 0, lands: 0, hold: null, stretch: 0, sway: 0, wait: 0 })) };
  }
  reset(run) { this.solid.n = this.light.n = this.solid.mesh.count = this.light.mesh.count = 0; this.lastS = run ? run.s : null; this.trailT = this.gustT = 0; }
  count() { return this.solid.n + this.light.n; }

  /** A new particle; the oldest gives way when the layer is full. What `o` does not name starts at zero. */
  add(L, shape, x, y, z, w, h, life, o) {
    if (L.n >= L.max) this._drop(L, 0);
    const p = L.all[L.n++]; p.shape = shape; p.x = x; p.y = y; p.z = z; p.w = w; p.h = h; p.life = life; p.age = 0; p.seed = this.rng.next();
    p.mode = FACE; p.vx = p.vy = p.vs = p.roll = p.spin = p.g = p.drag = p.x0 = p.dx = p.pop = p.lands = p.stretch = p.sway = p.wait = 0; p.hold = null; p.tint = WHITE; if (o) for (const k in o) p[k] = o[k]; return p;
  }
  _drop(L, i) { const last = --L.n, a = L.all, p = a[i]; for (let j = i; j < last; j++) a[j] = a[j + 1]; a[last] = p; }          // keeps the order, so 0 is always the oldest

  // ---- effects --------------------------------------------------------------------------------------------
  event(e, run, barista, mug) {
    const x = run.x, v = run.v, at = this._at;
    switch (e.type) {
      case 'spill': this._spill(run, mug, e.ml, e.ang, e.power); break;
      case 'step': { const d = e.foot ? .11 : -.11; this._dust(run, x + d, .07, .22, .20 + clamp((v - 9) / 11) * .07, .24, d * 2, .1); break; }
      case 'start': for (const d of [-1, 1]) this._dust(run, x + d * .2, .10, .25, .38, .4, d * .7, 0); break;
      case 'jump': for (const d of [-1, 1]) this._dust(run, x + d * .16, .09, .18, .32, .32, d * 1.1, .12); break;
      case 'land': { const big = e.hard ? 1.5 : 1; if (U.uWet.value > WET) { this._crown(run, x, .1, .85 * big, SPRAY); break; } for (const d of [-1, 1]) this._dust(run, x + d * .26, .12 * big, .16, .40 * big, .40, d * 2.2 * big, .35); if (e.hard) this._dust(run, x, .12, .42, .52, .42, 0, .2); break; }
      case 'slide': for (const d of [-1, 1]) this._dust(run, x + d * .2, .11, .3, .34, .34, d * 1.3, .3); this.trailT = 0; break;
      case 'edge': this._dust(run, x + e.dir * .34, .12, .05, .30, .3, e.dir * 1.2, .5); break;
      case 'hit': this._hit(e, run); break;
      case 'near': {                                             // two lines drawn past you, on the side it went by
        const h = e.how, y = h === 'jump' ? .18 : h === 'slide' ? 1.12 : .95;
        for (let i = 0; i < 2; i++) this.add(this.light, S.DASH, x + (h === 'dodge' ? e.side * (.52 + i * .10) : i ? .30 : -.30), y + (h === 'dodge' ? i * .28 : 0), -.10 + i * .25, .066, 2.7 - i * .7, .34, { mode: ALONG, wait: i * .035, vs: v * .90, x0: .12 * e.side }); break;
      }
      case 'pickup': { const big = e.kind !== 'bean', w = big ? 1.5 : .72; this.add(this.solid, S.SPARKS, (e.p.lane * LANE + x) / 2, run.y + (big ? 1 : .9), .3, w, w, big ? .45 : .28, { vs: v * .97, tint: big ? GOLD : 0xffdf9a, roll: this.rng.next() }); break; }
      case 'topup': this.add(this.solid, S.POUR, 0, .40, 0, .19, .92, .55, { hold: mug, tint: COFFEE }); break;
      case 'donut': mug.mouth(at); at.y -= .14; if (e.on) { this.add(this.solid, S.SPARKS, at.x, at.y, .25, 1.15, 1.15, .42, { vs: v, tint: GOLD }); this._fling(run, S.CONFETTI, 8, at, .10, .8, PARTY, { thin: .42, dx: 0 }); } else this._puff(run, at.x, at.y, .2, .5, .3, 0, 1); break;
      case 'lid': if (e.on) { mug.mouth(at); for (const d of [-1, 1]) this.add(this.light, S.DASH, at.x + d * .32, at.y + .10, .1, .05, .22, .24, { wait: .14, roll: Math.PI - d * .9, vs: v }); } break;
      case 'gust': this._gust(run, e.dir); break;
    }
  }
  /** Coffee over the rim at the crest. ml decides how much of it there is to see. It keeps the runner's speed, so it
   *  lands beside the feet: the camera sees only two metres of road behind them. */
  _spill(run, mug, ml, ang, power) {
    const R = this.rng, at = mug.rim(ang, this._at), c = Math.cos(ang), s = Math.sin(ang), v = run.v;
    if (ml > 5) { const big = clamp(.30 + ml * .011, .3, .72); this.add(this.solid, S.GUSH, at.x + c * big * .30, at.y + big * .22, at.z + s * big * .3, big * 1.05, big * 1.25, .26 + big * .14, { roll: -Math.atan2(c * .9, .75), tint: COFFEE, pop: 1, vx: c * 1.6, vy: .9, vs: v, g: 8 }); }
    for (let i = 0, n = Math.round(clamp(1.7 + ml * .20, 2, 9)); i < n; i++) {
      const a = ang + R.range(-.55, .55), out = (.7 + power * 1.5) * R.range(.55, 1.15), d = clamp(.080 + ml * .0022, .08, .132) * (i ? R.range(.6, 1.1) : 1.35);
      this.add(this.solid, S.DROP, at.x, at.y + R.range(-.01, .05), at.z, d, d, 3, { mode: FLY, stretch: .11, vx: Math.cos(a) * out + run.vx * .5, vy: R.range(.5, 1.5) + power * .6, vs: v + 1.3 - Math.sin(a) * out, g: 20, drag: .15, tint: COFFEE, lands: SPLASH });
    }
  }
  _puff(run, x, y, z, size, life, dir, keep) { this.add(this.solid, S.PUFF, x, y, z, size, size, life, { vx: dir, vy: size * .9, vs: run.v * keep, drag: 2.5, tint: DUST, roll: this.rng.range(-.4, .4) }); }
  /** Dust from under the feet; on a wet street, spray. */
  _dust(run, x, y, z, size, life, dir, keep) { if (U.uWet.value > WET) this._crown(run, x, z, size, SPRAY); else this._puff(run, x, y, z, size, life, dir, keep); }
  _crown(run, x, z, size, tint) { this.add(this.solid, S.CROWN, x, size * .36, z, size, size * .82, .30 + size * .08, { vs: run.v * .72, tint, pop: 1 }); }
  _gust(run, dir) { const R = this.rng; this.gustT = 4; for (let i = 0; i < 4; i++) { const w = R.range(1.7, 2.7); this.add(this.light, S.SWIRL, run.x - dir * R.range(.2, 1.4), .75 + i * .42 + R.range(-.1, .1), R.range(-1.2, 1.4), w * dir, w * .55, .75, { vx: dir * R.range(2.5, 4), vs: run.v * .96, wait: i * .06 }); } }
  _hit(e, run) {
    const q = e.e, k = q.k, R = this.rng, v = run.v * .85, at = this._at.set(run.x + clamp((q.x - run.x) * .45, -.45, .45), clamp((Math.max(k.h[0], .1) + Math.min(k.h[1], 1.5)) / 2 + run.y * .5, .4, 1.35), -.38);
    if (!e.soft) {                                               // the star opens behind the runner, so the figure stays readable
      this.add(this.solid, S.STAR, at.x, at.y, at.z, 1.45, 1.45, .24, { vs: v, tint: GOLD, pop: 2, roll: R.range(0, 6) });
      for (let i = 0; i < 7; i++) { const a = (i + R.range(.15, .85)) / 7 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); this.add(this.light, S.DASH, at.x + c * .92, at.y + s * .92, at.z + .02, .075, .42, .26, { roll: a + Math.PI / 2, vx: c * 1.6, vy: s * 1.6, vs: v }); }
    }
    this._debris(run, k.tag, k.id, at, q);
  }
  /** n pieces thrown up and out in a fan. */
  _fling(run, shape, n, at, size, life, tints, o) {
    const R = this.rng; for (let i = 0; i < n; i++) { const a = (i + R.range(.2, .8)) / n * Math.PI, r = size * R.range(.75, 1.25); this.add(this.solid, shape, at.x + Math.cos(a) * .2, at.y + R.range(-.1, .25), at.z + R.range(-.1, .2), r * (o.thin || 1), r, life * R.range(.8, 1.15), { vx: Math.cos(a) * R.range(1.6, 3.6), vy: Math.sin(a) * R.range(1.4, 3.4) + 1.2, vs: run.v * R.range(.35, .8), g: 13, drag: .6, roll: R.range(0, 6.3), spin: R.range(-11, 11), x0: R.range(0, 6.3), dx: R.range(-13, 13), lands: BOUNCE, tint: tints[R.int(tints.length)], ...o }); }
  }
  /** What comes off a thing depends on what it is made of. */
  _debris(run, tag, kind, at, e) {
    const R = this.rng, L = this.solid, v = run.v, float = { g: 2.2, drag: 2.6, sway: 1.4, lands: 0, spin: 0 };
    switch (tag) {
      case 'metal': { const d = R.sign(); this._fling(run, S.NUT, 4, at, .15, .9, [0x9a9cc0, 0xc9c6d8, 0xf0b24a], {}); this.add(L, S.HOOP, at.x + d * .3, .23, at.z, .46, .46, 1.1, { vx: d * 2.6, vs: v * .62, spin: -d * 9, dx: 2.2, tint: 0xc9c6d8 }); break; }
      case 'wood': this._fling(run, S.SPLINTER, 7, at, .36, .85, [0xd9a066, 0xc4834a, 0xf0c48c], { thin: .30, dx: 0 }); break;
      case 'feather': this._fling(run, S.FEATHER, 6, at, .27, 1.2, [0xb9b4d6, 0x8f8bb5, 0xe9e4f4], { thin: .42, ...float }); break;
      case 'goose': this._fling(run, S.FEATHER, 8, at, .33, 1.3, [0xfffaf0, 0xf3ead8], { thin: .42, ...float }); break;
      case 'water': this._crown(run, run.x, .05, 1.15, WATER); for (let i = 0; i < 7; i++) { const d = R.range(-1, 1), w = R.range(.10, .18); this.add(L, S.DROP, run.x + d * .3, .15, .1, w, w, 2, { mode: FLY, stretch: .10, vx: d * 3, vy: R.range(2.4, 4), vs: v * R.range(.4, .8), g: 15, tint: WATER, lands: VANISH }); } break;
      case 'glass': for (let i = 0; i < 5; i++) this.add(L, S.TWINKLE, at.x + R.range(-.75, .75), at.y + R.range(-.35, .75), at.z + R.range(-.1, .3), .34, .40, R.range(.30, .5), { vs: v * .75, tint: 0xc4eef0, wait: i * .05, roll: R.range(-.3, .3) }); this._fling(run, S.SCRAP, 4, at, .17, .7, [0xd9f3f2, 0xb7e0e6], {}); break;
      case 'person': this.add(L, S.SQUIGGLE, e.x, (e.k.h[1] || 1.7) + .30, at.z, .62, .46, 1, { hold: e, pop: 1 }); break;
      case 'balloon': this._fling(run, S.CONFETTI, 13, at, .13, 1.15, PARTY, { thin: .7, g: 5, drag: 2.2, sway: .8, lands: 0 }); break;
      case 'piano': case 'brass': this._fling(run, S.NOTE, 5, at, .32, 1.15, PARTY, { g: -1.2, drag: 2, sway: .6, lands: 0, spin: 0, dx: 0, roll: R.range(-.25, .25) }); break;
      case 'drum': for (let i = 0; i < 2; i++) this.add(L, S.RIPPLE, at.x, at.y + .15, .15, 1.5 + i * .4, 1.5 + i * .4, .34, { vs: v * .9, pop: 1, wait: i * .13 }); break;
      case 'cloth': this._fling(run, S.SCRAP, 5, at, .30, 1, [0xf2a541, 0xd8577d, 0x5fa8a0, 0xfff3dc], { ...float, g: 4 }); break;
      case 'stone': break;
      default: this._fling(run, S.SCRAP, 6, at, .20, 1, kind === 'cones' || kind === 'conerow' ? [ORANGE, 0xfff3dc, ORANGE] : [0xfff3dc, 0xe3d2c0, 0xb9d3c4], {});
    }
  }

  // ---- every frame ----------------------------------------------------------------------------------------
  update(run, dt) {
    const ds = this.lastS == null ? 0 : clamp(run.s - this.lastS, 0, 3); this.lastS = run.s; if (dt <= 0) return;
    if (run.sliding && run.started && (this.trailT -= dt) <= 0) { this.trailT = .075; const x = run.x + this.rng.range(-.18, .18); this._dust(run, x, .09, .5, .28, .30, (x - run.x) * 4, .15); }
    this.gustT -= dt; const wind = run.chaos.wind; if (run.started && Math.abs(wind) > .6 && this.gustT <= 0) this._gust(run, Math.sign(wind));      // wind you can feel in the mug is wind you can see
    const cam = this.engine.camera.matrixWorld.elements; this._move(this.solid, run, ds, dt, cam); this._move(this.light, run, ds, dt, cam);
  }
  _move(L, run, ds, dt, cam) {
    const M = L.mesh.instanceMatrix.array, D = L.dat.array; let out = 0;
    for (let i = 0; i < L.n; i++) {
      const p = L.all[i]; if (p.wait > 0) { p.wait -= dt; continue; }
      const slow = 1 / (1 + p.drag * dt); p.age += dt; p.vy -= p.g * dt; p.vx *= slow; if (p.g < 9) p.vy *= slow; p.vs *= slow; p.x += p.vx * dt; p.y += p.vy * dt; p.z += ds - p.vs * dt; p.roll += p.spin * dt; p.x0 += p.dx * dt;
      const near = p.mode === FLAT ? 1 : clamp((4 - p.z) / 1.6);                                          // nothing swells up in front of the lens
      if (p.age >= p.life || near <= 0 || p.z > 7) { this._drop(L, i--); continue; }
      const floor = .03 + (p.lands === BOUNCE ? p.w * .3 : 0);
      if (p.lands && p.y < floor && p.vy < 0) {
        if (p.lands === BOUNCE) { p.y = floor; p.vy *= -.38; p.vx *= .6; p.spin *= .5; p.dx *= .5; }
        else { const { x, z, w, tint, lands } = p, r = w * this.rng.range(3.6, 5.4); this._drop(L, i--); if (lands === SPLASH && Math.abs(x) < 6.4) this.add(L, S.SPLAT, x, (Math.abs(x) > ROAD_HALF ? CURB_H : 0) + .008, z, r, r * .92, 9, { mode: FLAT, tint, roll: this.rng.range(0, 6.3), pop: 1 }); continue; }
      }
      const k = p.age / p.life; let w = p.w * near, h = p.h * near, { x, y, z, roll } = p;
      if (p.sway) { const t = p.age * 5 + p.seed * 9; x += Math.sin(t) * .10 * p.sway; roll += Math.sin(t + .8) * .55 * p.sway; }
      if (p.hold) { if (p.hold.mouth) { const m = p.hold.mouth(this._at); x = m.x; y = m.y + p.y; z = m.z; } else { x = p.hold.x; z = run.s - p.hold.s + .1; } }      // follows the mug, or whoever it belongs to
      if (p.pop) { const q = Math.min(p.age / .07, 1) - 1, a = (1 + 1.6 * q * q * q + .9 * q * q) * (p.pop === 2 && k > .7 ? 1 - (k - .7) * 1.8 : 1); w *= a; h *= a; }
      // the square's two directions in the world
      let c = Math.cos(roll), s = Math.sin(roll), ax, ay, az, bx, by, bz;
      if (p.mode === FLAT) { ax = c; ay = 0; az = -s; bx = -s; by = 0; bz = -c; }
      else if (p.mode === ALONG) { const tx = x - cam[12], ty = y - cam[13], l = Math.hypot(tx, ty) || 1; ax = -ty / l; ay = tx / l; az = 0; bx = 0; by = 0; bz = -1; }
      else {
        if (p.mode === FLY) { const vz = ds / dt - p.vs, u = p.vx * cam[0] + p.vy * cam[1] + vz * cam[2], v = p.vx * cam[4] + p.vy * cam[5] + vz * cam[6], sp = Math.hypot(u, v) || 1; c = v / sp; s = -u / sp; h *= 1 + Math.min(1.5, sp * p.stretch); w *= 1 - Math.min(.25, sp * .03); }
        ax = cam[0] * c + cam[4] * s; ay = cam[1] * c + cam[5] * s; az = cam[2] * c + cam[6] * s; bx = cam[4] * c - cam[0] * s; by = cam[5] * c - cam[1] * s; bz = cam[6] * c - cam[2] * s;
      }
      const m = out * 16, d = out++ * 4;
      M[m] = ax * w; M[m + 1] = ay * w; M[m + 2] = az * w; M[m + 4] = bx * h; M[m + 5] = by * h; M[m + 6] = bz * h; M[m + 8] = ay * bz - az * by; M[m + 9] = az * bx - ax * bz; M[m + 10] = ax * by - ay * bx; M[m + 12] = x; M[m + 13] = y; M[m + 14] = z; M[m + 15] = 1; M[m + 3] = M[m + 7] = M[m + 11] = 0;
      D[d] = p.seed; D[d + 1] = p.shape + Math.min(k, .998); D[d + 2] = p.tint; D[d + 3] = p.x0;
    }
    L.mesh.count = out; if (out) { L.mesh.instanceMatrix.needsUpdate = true; L.dat.needsUpdate = true; }
  }
}
