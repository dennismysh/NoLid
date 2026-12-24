// The ground: road, kerbs, crossings and sidewalks. One block (64 m) is modelled once, kerb stones and rounded corners
// included, and drawn four times in one call. Everything flat on it is painted in the shader, in block coordinates:
//   x = metres right of the middle of the street,  q = metres into the block (0..64; the first 11 are the cross street)
import * as THREE from '../../vendor/three.min.js';
import { Kit } from '../gfx/kit.js';
import { Pool } from '../gfx/pool.js';
import { ink, FLAG } from '../gfx/material.js';
import { ROAD_HALF, CURB_H, BLOCK, CROSS_W } from '../config.js';

export const CROSS = { near: 2.6, far: 8.4, mid: 5.5, reach: 46 };     // the cross street's own roadway, and how far it runs to each side
export const LAMPS = { first: 14.5, gap: 13, n: 4, x: 3.42, reach: .92 };   // street lamps stand at the same places in every block: q = first + gap * i
export const KERB = { plain: 0, festive: 1, noParking: 2, pastel: 3 }, LITTER = { none: 0, petals: 1, leaves: 2, confetti: 3, snow: 4 };

const PART = { ROAD: 1, TOP: 2, FACE: 3, SLAB: 4 };
const STONE = .19, CORNER = 1.5;                  // kerb stone width, corner radius

/** One block of ground. z = −q. */
function blockGeometry() {
  const k = new Kit(), H = CURB_H, { near, far, mid, reach } = CROSS, up = [0, 1, 0], v = (x, y, q, n = up, u = 0) => ({ p: [x, y, -q], n, uv: [u, 0] });
  const rows = [CROSS_W]; for (let i = 1; i <= 20; i++) rows.push(CROSS_W + (BLOCK - CROSS_W) * i / 20);      // short enough to follow the bend
  const part = code => k.flex(0, code);
  const flat = (pts, y) => { const c = pts.map(p => new THREE.Vector2(...p)); if (THREE.ShapeUtils.area(c) < 0) { c.reverse(); } const T = []; THREE.ShapeUtils.triangulateShape(c, []).forEach(t => T.push(...t)); k.add(c.map(p => v(p.x, y, p.y)), T); };
  const grid = (xs, qs, y) => { const V = [], T = []; for (const q of qs) for (const x of xs) V.push(v(x, y, q)); const W = xs.length; for (let j = 0; j < qs.length - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1; T.push(a, b, d, a, d, c); } k.add(V, T); };
  part(PART.ROAD); grid([-ROAD_HALF, 0, ROAD_HALF], [0, near - CORNER, near, mid, far, far + CORNER, ...rows], 0);
  const arc = (cx, cq, a0, a1) => { const p = []; for (let i = 0; i <= 7; i++) { const a = a0 + (a1 - a0) * i / 7; p.push([cx + CORNER * Math.cos(a), cq + CORNER * Math.sin(a)]); } return p; };
  k.mirror(() => {
    const X = ROAD_HALF, R = CORNER;
    const lineA = [[X, 0], ...arc(X + R, near - R, Math.PI, Math.PI / 2), [reach, near]];             // kerb before the cross street …
    const lineB = [[reach, far], ...arc(X + R, far + R, -Math.PI / 2, -Math.PI), ...rows.map(q => [X, q])];   // … and after it
    part(PART.ROAD); flat([...lineA.slice(1), ...lineB.slice(0, 9), [X, far], [X, mid], [X, near]], 0);
    for (const L of [lineA, lineB]) {                                                               // the sidewalk is always on the right of the line
      const N = L.map((_, i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
      const inner = L.map((p, i) => [p[0] - N[i][0] * STONE, p[1] - N[i][1] * STONE]), V = [], F = [], T = []; let u = 0;
      L.forEach((p, i) => { if (i) u += Math.hypot(p[0] - L[i - 1][0], p[1] - L[i - 1][1]); V.push(v(p[0], H, p[1], up, u), v(inner[i][0], H, inner[i][1], up, u)); const n = [N[i][0], 0, -N[i][1]]; F.push(v(p[0], 0, p[1], n, u), v(p[0], H, p[1], n, u)); if (i) { const a = 2 * i - 2; T.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } });
      part(PART.TOP); k.add(V, T.map((_, i) => T[i - i % 3 + [0, 2, 1][i % 3]])); part(PART.FACE); k.add(F, T);
      part(PART.SLAB); if (L === lineA) flat([...inner, [reach, 0]], H); else { flat([...inner.slice(0, 9), [X + STONE, CROSS_W], [reach, CROSS_W]], H); grid([X + STONE, 7], rows, H); }
    }
  });
  return k.build();
}

const SURFACE = /* glsl */`
  float x = vLocal.x, ax = abs(x), q = -vLocal.z, sd = vInst.x, part = vPart;
  float px = fwidth(x), pq = fwidth(q), near = 1. - smoothstep(16., 46., dist);
  bool cross_ = q < ${CROSS_W}.;
  vec3 c; float id = 1.;

  // light on the ground: warm where the low sun comes through the side street, pools under the lamps after dark
  float low = 1. - smoothstep(.12, .5, uSunDir.y), slant = sign(uKeyDir.x) * .42;
  float e = q + slant * (x + 1.5), shaft = low * step(1.3, e) * step(e, 9.7) * step(q, 11.) * (1. - uNight);
  float lampQ = ${LAMPS.first} + ${LAMPS.gap}. * clamp(floor((q - ${(LAMPS.first - LAMPS.gap / 2).toFixed(2)}) / ${LAMPS.gap}.), 0., 3.);
  vec2 lp = vec2(ax - ${LAMPS.x - LAMPS.reach}, q - lampQ) / vec2(2.75, 3.7); float lr = dot(lp, lp);
  float pool = 0.; if (uNight > .02 && lr < 1.) { float o = uOsc[int(mod(floor(vInst.w) + (lampQ - ${LAMPS.first}) / ${LAMPS.gap}. * 2. + step(0., x), 48.))]; pool = uNight * (.34 * smoothstep(1., .86, lr) + .4 * smoothstep(.5, .36, lr)) * lampGlow(o); }

  if (part < 1.5) {                                       // ---- asphalt
    float heat = fract(vInst.w), n = vnoise(vec2(x * .8 + sd * 91., q * .19 + sd * 17.));
    c = vec3(.605, .562, .678) * (.97 + .045 * step(.52, n) + .02 * step(.74, n));        // flat, uneven tints, like a wash that dried twice
    float lane = abs(abs(ax - .85) - .85); c *= 1. + .022 * smoothstep(.62, .30, abs(lane - .42)) ;   // tyres polish two tracks in every lane
    c *= 1. - .10 * smoothstep(.42, .0, 3. - ax) * step(11., q);
    if (!cross_) {
      vec2 cell = vec2(floor(q / 13.25), floor(sd * 97.)), h = h22(cell + 3.7), g = h22(cell + 91.3);
      vec2 r = vec2(x - (h.x - .5) * 4.2, mod(q, 13.25) - 3.2 - h.y * 6.); vec2 hs = vec2(.45 + g.x * .8, .7 + g.y * 1.8);   // a repaired rectangle
      if (g.x > .42 && abs(r.x) < hs.x && abs(r.y) < hs.y) { c *= g.y > .5 ? .915 : 1.06; id = 2. + step(.5, near); }
      float sn = (g.y - .5) * 4.6 + sin(q * .83 + h.x * 40.) * .34 + sin(q * 2.1 + h.y * 9.) * .11 + sin(q * 5.3) * .03;           // a crack, sealed with tar
      if (h.y > .38 && abs(x - sn) < max(.034, px * .8) * step(px, .06)) { c *= .80; }
      float drift = heat * heat * (vnoise(vec2(q * .16, sd * 50.)) - .5) * .34;                                                  // the line painter gets tired later on
      float solid = step(53., q), dash = max(solid, step(fract((q - 1.1) / 4. + drift * .5), .44));
      if (abs(abs(x - drift) - .85) < .058 && dash > .5) { c = PAINT; id = 5.; }
      if (abs(ax - 2.76) < .045) { c = PAINT; id = 6.; }
      if (abs(q - 62.55) < .21 && ax < 2.7) { c = PAINT; id = 7.; }                                                              // stop line
    } else {
      float zq = min(abs(q - 1.55), abs(q - 9.45)), k = x / .78 + .5;                                                             // zebra, both sides
      if (zq < 1.18 && ax < 2.72 && fract(k) < .56 && ax < 2.7) { c = PAINT; id = 20. + mod(floor(k) + 12., 12.); }
      if (ax > 5.4 && abs(q - 5.5) < .06 && fract(x / 2.4) < .55) { c = PAINT; id = 8.; }
      if (abs(ax - 5.35) < .16 && (x > 0. ? q > 5.7 : q < 5.3)) { c = PAINT; id = 9.; }
      if (vInst.y > 9.5) { float t = min(abs(abs(q - 4.15) - .52), abs(abs(q - 6.85) - .52)); if (t < max(.045, pq * .7)) { c = vec3(.80, .78, .86); id = 10.; } else if (t < max(.09, pq * 1.4)) { c *= .72; } }   // tram rails
    }
    if (id > 4.5 && near > .3) { float chip = vnoise(vec2(x, q) * 11.); if (chip > .79) c = mix(c, vec3(.62, .58, .69), .55 * near); }                // paint wears off
  } else if (part < 3.5) {                                // ---- kerb stones
    float u = vUv.x, j = floor(u / 1.06), style = vInst.z; c = vec3(.90, .84, .83) * (.97 + .06 * h11(j + sd * 77.));
    if (style > .5 && !cross_) { if (style < 1.5) c = mod(j, 2.) < .5 ? vec3(.93, .47, .40) : vec3(1., .95, .86); else if (style < 2.5) c = vec3(.97, .76, .36); else c = mix(vec3(1.), swatch(15., j * .1875 + .03), .55); }
    id = 60. + mod(j, 3.) * 3. * step(fwidth(u), .22) + (part > 2.5 ? 1. : 0.); if (part > 2.5) s.shade = .12;
  } else {                                                // ---- sidewalk
    float w = ax - ${(ROAD_HALF + STONE).toFixed(2)}, style = floor(fract(sd * 13.7) * 3.); vec2 t, g; c = vec3(.945, .868, .826);
    if (cross_ && ax > 6.5) { t = vec2(x / 1.16, q / .65); }
    else if (w < .46 || cross_) { t = vec2(floor(w / .46) + 7., q / 1.06); c *= .965; }                                          // a border course along the kerb
    else if (w > 2.86) { t = vec2(9.5, q / .53); c *= .955; }                                                                    // and one along the houses
    else if (style < .5) { t = vec2((w - .46) / .8, q / 1.06); }                                                                  // big squares
    else if (style < 1.5) { float r = floor((w - .46) / .6); t = vec2((w - .46) / .6, q / 1.06 + mod(r, 2.) * .5); }              // running bond
    else { vec2 d = vec2(w - .46, q) / .757; t = vec2(d.x + d.y, d.x - d.y) * .70711; }                                           // laid on the diagonal
    g = floor(t); float tone = h12(g + sd * 57.); c *= .975 + .05 * tone; if (tone > .955) c *= .93;
    float lod = step(max(fwidth(t.y), fwidth(t.x)), .30); id = 70. + (mod(g.x * 2. + mod(g.y, 5.) * 3., 7.) + mod(g.x, 2.) * 9.) * lod * step(dist, 60.);
    if (style > .5 && style < 1.5 && tone > .82) c *= vec3(1.0, .965, .96);
  }

  // what the season and the party left lying about
  float kind = mod(vInst.y, 10.);
  if (kind > .5 && kind < 3.5 && dist < 30.) {
    vec2 u = vec2(x, q) / .46, i = floor(u), h = h22(i + sd * 211.), f = u - i - .22 - h * .56; float keep = kind > 2.5 ? .30 : .34 * smoothstep(1.3, .1, abs(ax - 3.25)) + .10 * step(3., ax);
    float a = h.x * 40.; f = mat2(cos(a), sin(a), -sin(a), cos(a)) * f; float sz = kind < 1.5 ? .10 : .15;
    if (h12(i + sd * 87.) < keep && abs(f.x) < sz && abs(f.y) < sz * (kind > 2.5 ? .55 : .5) * (kind > 2.5 ? 1. : (1. - f.x * f.x / (sz * sz) + .15))) {
      c = kind < 1.5 ? mix(vec3(.98, .74, .80), vec3(1., .9, .9), h.y) : kind < 2.5 ? mix(vec3(.90, .52, .26), vec3(.95, .76, .36), h.y) : swatch(15., h.y); id = 100. + floor(h.x * 90.) * step(dist, 17.);
    }
  }

  c *= mix(vec3(1.), vec3(1.15, 1.06, .88), shaft * .85);
  c *= 1. - .24 * uWet;                                    // wet stone is darker
  if (pool > 0.) { c = mix(c, (c * .55 + .5) * uLamp * 1.05, pool); s.emis = pool * .62; }
  s.col = c; s.id = id;
`;

export class Ground {
  constructor(uOsc) {
    this.pool = new Pool(blockGeometry(), {
      max: 6, keep: BLOCK + 14, material: ink({
        name: 'ground', flags: FLAG.WET, uniforms: { uOsc }, vdecl: 'flat out float vPart;', local: 'vPart = limb;',
        fdecl: `flat in float vPart; uniform float uOsc[48]; const vec3 PAINT = vec3(1., .955, .85); ${LAMP_GLOW}`, surface: SURFACE,
      }),
    });
    this.group = this.pool.group;
  }
  clear() { this.pool.clear(); }
  /** Lay block n. look: { seed, litter, rails, kerb, osc (first oscillator of its lamps), heat } */
  lay(n, look) { this.pool.add({ s: n * BLOCK, seed: look.seed, phase: look.litter + (look.rails ? 10 : 0), a: look.kerb, b: look.osc + Math.min(.99, look.heat) }); }
  update(runS) { this.pool.scroll(runS); }
}

/** How brightly a lamp burns, given the clock of its oscillator (in beats). In step they all breathe together, very
 *  slightly, on the beat; the further the city is from order, the more a few of them stutter. Shared by lamp and pool. */
export const LAMP_GLOW = /* glsl */`
float lampGlow(float o){ float b = fract(o), t = 1. - .07 * exp(-b * 7.); float bad = step(.86, fract(floor(o / 7.) * .618 + o * 0.)) * uChaos; return t * (1. - .55 * bad * step(.5, fract(o * 3.) ) * step(b, .5)); }
`;
