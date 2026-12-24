// The ink of street hardware. One shader for everything solid, so all of it compiles once, at the start.
//
// Nothing is animated part by part from JavaScript. Every part of a model carries its hinge, a random number,
// three arguments and a MOVE; the vertex stage works out where it is from the clock and from the moment the
// thing was hit. So a crate bursting into thirty oranges is one number written and one draw call.
//
// Per copy (Pool handle):  seed   colour, variant, everything that is chosen once
//                          phase  how far the wheels have turned (turns), or where the traffic light is
//                          a      run.t when it was hit, negative if the runner was on its left. 0 = never
//                          b      1 = hazard lights on
import * as THREE from '../../vendor/three.min.js';
import { ink, FLAG } from '../gfx/material.js';
import { drawAtlas } from './hw-atlas.js';

/** What a part does. (a, b, c) are its three arguments, see PropKit.part(). */
export const MOVE = {
  STILL: 0,
  WHEEL: 1,     // turns about its axle with phase
  SWING: 2,     // hangs from its hinge: a radians wide, b radians per second
  SHEET: 3,     // banner cloth, looser where flex is higher. Tears off at one end when hit
  WASHING: 4,   // pegged to a line, looser where flex is higher. Is dragged along when hit
  LOOK: 5,      // turns to the runner: a = share sideways, b = share up and down; gets down by c when hit
  PUFF: 6,      // little clouds, over and over: a per second, b = how high, c = how big
  DROPS: 7,     // falling water, over and over: a = how wide, b = how high, c = 1 always, 0 only after a hit
  JET: 8,       // a leak, breathing: a = how much
  TIP: 9,       // a hat, raised by a as you fly over. When hit it leaves like FLY, well to one side
  FLY: 10,      // knocked off when hit: a sideways, b up (m/s), c = share of the runner's speed
  GUSH: 11,     // not there until hit, then a jet of water; the pressure is gone within a second
  SQUASH: 12,   // soft: flattens by a and comes back
  ROCK: 13,     // springs about its hinge when hit: a sideways, b forwards (radians), c times a second
  DUCK: 14,     // gets down by a when hit
  DISC: 15,     // a heavy lid of radius a: settles like a spinning coin
  SNAKE: 16,    // the fire hose: a wave runs out both ways from where you trod on it
  MUNCH: 17,    // lunch, on its way to the mouth: a radians; b when there is something to see
  LID: 18,      // an eyelid: opens by a as you get close
  CLING: 19,    // washing that wraps itself round the runner for a second, then lets go
  BOB: 20,      // a body on its springs, up and down by a as the wheels turn
};
/** How a part is painted. FLAT is its own colour. c is the third argument again. */
export const PAINT = {
  FLAT: 0, PRINT: 1 /* lettering from the sheet */, CUT: 2 /* cut out along the sheet's outline */, STRIPE: 3 /* diagonal, c = period in metres */,
  CHECK: 4 /* taxi squares */, LAMP: 5 /* c = LAMP */, GLASS: 6 /* c = 1: somebody left the light on */, WATER: 7, AWNING: 8 /* c stripes, scalloped below uv.y = 1 */,
  TYRE: 9 /* c = radius */, SLATS: 10 /* boards c metres wide */, FRUIT: 11, THIN: 12 /* ropes and posts: no bold contour, never thinner than a pen */,
};
export const LAMP = { HEAD: 0, TAIL: 1, HAZARD: 2, BEAT: 3, OFFBEAT: 4, RED: 5, AMBER: 6, GREEN: 7 };

export const atlas = drawAtlas();
export const uniforms = {
  uRun: { value: new THREE.Vector4() },      // run.t, run.x, run.y, run.v
  uShove: { value: 9 },                      // how fast the runner was going in the latest crash, m/s
  uAtlas: { value: atlas.tex },
};

/** Variant 0..n−1 of a copy, the same sum as in the shader below. */
export const variantOf = (seed, n) => Math.floor(((seed * 5.77 + .13) % 1) * n);

/** Moves that need all three arguments: the paint's own argument is then carried by flex, in eighths. */
export const OWN_C = ['LOOK', 'PUFF', 'DROPS', 'TIP', 'FLY', 'ROCK'];

const num = x => Number(x).toFixed(1);
const is = (what, table) => name => `${what} == ${table[name]}`;
const move = is('move', MOVE), paint = is('paint', PAINT), lamp = is('lamp', LAMP);

export const MOTION_DECL = /* glsl */`
in vec4 aHinge, aArg;                       // hinge + random number; three arguments + which variant
uniform vec4 uRun; uniform float uShove;
flat out float vPaint, vPart, vArg, vAge; out vec3 vRest;
float ring(float t, float f, float d){ return t < 0. ? 0. : exp(-d * t) * sin(6.2831853 * f * t); }           // a struck spring
vec3 spun(vec3 v, vec3 ax, float a){ float c = cos(a), s = sin(a); return v * c + cross(ax, v) * s + ax * dot(ax, v) * (1. - c); }
// Height above the floor t seconds after leaving height h at speed v, with bounces. Gravity is a little stronger
// than life, so that things land before you are past them.
float hop(float h, float v, float t){
  const float G = 17.;
  for (int i = 0; i < 4; i++) { float e = sqrt(v * v + 2. * G * h), T = (v + e) / G; if (t < T) return h + t * (v - .5 * G * t); t -= T; v = e * .42; h = 0.; }
  return 0.;
}
float billow(vec2 c, float t){ return sin(c.x * 2.1 + t * 2.3) * .5 + sin(c.x * 4.6 - t * 3.4 + c.y * 2.7) * .3 + sin(c.x * .9 + t * 1.1 - c.y * 1.8) * .4; }
// Push cloth by how loose it is (w) and lean the normal with it, so that the folds catch the light.
void flutter(inout vec3 p, inout vec3 n, vec2 c, float t, float w){
  const float e = .05; float z = billow(c, t);
  n = normalize(vec3(-w * (billow(c + vec2(e, 0.), t) - z) / e, -w * (billow(c + vec2(0., e), t) - z) / e, 1.)); p.z += w * z;
}`;

export const MOTION = /* glsl */`
  int move = int(limb); vPaint = floor(slot / 16.); slot = mod(slot, 16.); vPart = aHinge.w; vRest = p;
  vArg = ${OWN_C.map(m => move(m)).join(' || ')} ? flex * 8. : aArg.z;                          // some moves use c themselves; the paint's then travels as flex
  vec3 hinge = aHinge.xyz, q = p - hinge, at = M[3].xyz; float rnd = aHinge.w; mat3 turn = mat3(M);
  float age = inst.z == 0. ? -1. : max(uRun.x - abs(inst.z), 0.), side = inst.z < 0. ? -1. : 1.; vAge = age;
  bool gone = aArg.w > 0. && floor(fract(inst.x * 5.77 + .13) * floor(aArg.w)) != floor(fract(aArg.w) * 16. + .5);
  if (${move('TIP')} && age > 0.) move = ${MOVE.FLY};

  if (${move('WHEEL')}) { mat2 r = rot2(inst.y * 6.2831853); vRest = q; q.yz = r * q.yz; n.yz = r * n.yz; p = hinge + q; }
  else if (${move('SWING')}) {
    float a = aArg.x * (sin(uTime * aArg.y + inst.x * 37.) + uWind) + side * aArg.x * 5. * ring(age, aArg.y * .17, 1.6);
    float b = aArg.x * .6 * sin(uTime * aArg.y * .81 + inst.x * 17.) + aArg.x * 14. * ring(age, aArg.y * .2, 1.4);
    mat2 r = rot2(a); q.xy = r * q.xy; n.xy = r * n.xy; r = rot2(b); q.yz = r * q.yz; n.yz = r * n.yz; p = hinge + q;
  }
  else if (${move('SHEET')}) {
    float loose = flex * (1. + 2.5 * smoothstep(0., .1, age));
    flutter(p, n, p.xy + inst.x * 9., uTime * (1.2 + abs(uWind)), loose * .11); p.z += uWind * .14 * flex;
    if (age > 0.) {                          // it holds at the corner away from you and falls from there
      vec2 c = vec2(-side * 2.35, 2.55); float a = -side * (.95 * (1. - exp(-5. * age)) + .25 * ring(age, 1.3, 1.5));
      p.xy = c + rot2(a) * (p.xy - c); n.xy = rot2(a) * n.xy; p.z -= .5 * flex * (1. - exp(-6. * age));
    }
  }
  else if (${move('WASHING')} || ${move('CLING')}) {
    float draught = 1. + 1.6 * smoothstep(2.2, .2, abs(at.z));                                  // somebody just ran past
    flutter(p, n, vec2(p.x * 1.3, p.y) + rnd * 9., uTime * (1.5 + abs(uWind)) + rnd * 6., flex * .10 * draught); p.z += uWind * .16 * flex; q = p - hinge;
    if (age > 0. && ${move('WASHING')}) {    // carried forward by whoever ran into it, then swinging back
      float d = p.x - (uRun.y - at.x), a = 1.5 * exp(-d * d * .9 - 2.2 * age) * cos(6.5 * age) * smoothstep(0., .07, age);
      q.yz = rot2(a) * q.yz; n.yz = rot2(a) * n.yz; p = hinge + q;
    }
    if (age > 0. && ${move('CLING')}) {      // a cape, briefly
      float off = max(age - .8, 0.), k = smoothstep(0., .13, age), len = -q.y;
      vec3 cape = vec3(uRun.y - at.x + q.x * .8, uRun.z + 1.42 - len * .30 + .10 * sin(len * 7. - age * 26.) * flex, .24 - at.z + len * .80);
      cape += vec3(.3 * sin(off * 9.), -min(4. * off * off, 1.3), uRun.w * off);                 // and then it is somebody else's washing
      p = mix(p, cape, k); n = normalize(mix(n, vec3(0., .9, .35 + .5 * cos(len * 7. - age * 26.)), k));
    }
  }
  else if (${move('LOOK')}) {
    vec3 d = (vec3(uRun.y, uRun.z + 1.4, .3) - (M * vec4(hinge, 1.)).xyz) * turn;               // to the runner's face, as seen from here
    float yaw = clamp(atan(d.x, max(d.z, .05)), -1.2, 1.2) * aArg.x, up = clamp(atan(d.y, length(d.xz)), -.4, 1.1) * aArg.y;
    q = spun(spun(q, vec3(1., 0., 0.), -up), vec3(0., 1., 0.), yaw); n = spun(spun(n, vec3(1., 0., 0.), -up), vec3(0., 1., 0.), yaw);
    p = hinge + q; if (age > 0.) p.y -= aArg.z * (1. - exp(-16. * age));
  }
  else if (${move('PUFF')}) { float a = fract(uTime * aArg.x + rnd); q *= (.4 + aArg.z * a) * smoothstep(1., .65, a) * smoothstep(0., .12, a); p = hinge + q + vec3(.13 * a * sin(a * 7. + rnd * 20.) + uWind * .25 * a, aArg.y * a, 0.); }
  else if (${move('DROPS')}) {
    float t = aArg.z > .5 ? uTime : age, a = fract(t * 1.3 + rnd), r = aArg.x * a * (.55 + .45 * h11(rnd * 77.)), f = rnd * 44.; gone = gone || t < 0. || (aArg.z < .5 && (t < rnd * .3 || t > .92));
    p = hinge + q * (1. - .4 * a) + vec3(cos(f) * r, aArg.y * a * (2.3 - 4.2 * a), sin(f) * r); p.y = max(p.y, .02);
  }
  else if (${move('JET')}) { q *= 1. + aArg.x * flex * sin(uTime * 17. + rnd * 20.); p = hinge + q; }
  else if (${move('TIP')}) { float k = smoothstep(.1, .7, uRun.z) * smoothstep(8., 3.5, -at.z); q = spun(q, vec3(1., 0., 0.), .55 * k); n = spun(n, vec3(1., 0., 0.), .55 * k); p = hinge + q + vec3(0., aArg.x * k, 0.); }
  else if (${move('FLY')}) {
    if (age > 0.) {
      float r = min(hinge.y, .12), a = (4. + 9. * h11(rnd * 91. + 4.)) * (1. - exp(-1.5 * age)) / 1.5;
      vec3 ax = normalize(vec3(h11(rnd * 71. + 1.), h11(rnd * 37. + 2.) * .4, h11(rnd * 53. + 3.)) - vec3(.501, .2, .502));
      q = spun(q, ax, a); n = spun(n, ax, a);
      p = vec3(hinge.x + aArg.x * (int(limb) == ${MOVE.TIP} ? 14. : 1.) * (1. - exp(-1.6 * age)) / 1.6, r + hop(hinge.y - r, aArg.y, age), hinge.z) + q + vec3(0., 0., -uShove * aArg.z * (1. - exp(-1.8 * age)) / 1.8) * turn;
    }
  }
  else if (${move('GUSH')}) { float g = age < 0. ? 0. : (1. - exp(-13. * age)) * smoothstep(.92, .5, age); gone = gone || g < .02; q *= g * (1. + .05 * sin(age * 33.)); p = hinge + q; }
  else if (${move('SQUASH')}) { if (age > 0.) { float k = aArg.x * exp(-5. * age) * cos(15. * age); q *= vec3(1. + .5 * k, 1. - k, 1. + .5 * k); p = hinge + q; } }
  else if (${move('ROCK')}) { float k = ring(age, aArg.z, 3.2); mat2 r = rot2(aArg.x * k); q.xy = r * q.xy; n.xy = r * n.xy; r = rot2(-aArg.y * k); q.yz = r * q.yz; n.yz = r * n.yz; p = hinge + q; }
  else if (${move('DUCK')}) { p.y += .012 * sin(uTime * 1.7 + inst.x * 9.); if (age > 0.) p.y -= aArg.x * (1. - exp(-16. * age)); }
  else if (${move('DISC')}) {                // Euler's disc: the flatter it lies, the faster it runs round, until it stops all at once
    if (age > 0.) { float r = max(1. - age / 1.2, 0.), tilt = .8 * pow(r, .34), a = 22. * (1. - pow(r, .8333)); vec3 ax = vec3(cos(a), 0., sin(a)); q = spun(q, ax, tilt); n = spun(n, ax, tilt); p = hinge + q + vec3(0., aArg.x * sin(tilt), 0.); }
  }
  else if (${move('SNAKE')}) {
    p.z += .035 * sin(p.x * 2.3 + uTime * .6);
    if (age > 0.) { float d = abs(p.x - (uRun.y - at.x)) - age * 6., w = exp(-d * d * 5. - 1.4 * age); p.y += .5 * w; p.z -= .35 * w * sin(p.x * 5.); }
  }
  else if (${move('MUNCH')}) { float a = mix(aArg.x * smoothstep(.1, .9, sin(uTime * .9 + inst.x * 9.) * .5 + .5), aArg.y, smoothstep(0., .12, age)); q.xy = rot2(a) * q.xy; n.xy = rot2(a) * n.xy; p = hinge + q; }
  else if (${move('BOB')}) p.y += aArg.x * sin(inst.y * 3.1);
  else if (${move('LID')}) { float a = -aArg.x * max(smoothstep(26., 7., -at.z), step(0., age)); q.yz = rot2(a) * q.yz; n.yz = rot2(a) * n.yz; p = hinge + q; }

  if (int(vPaint) == ${PAINT.THIN}) p += n * max(0., .0010 * (length(at) + 5.) - .014);                      // far ropes stay a pen line wide
  if (gone) p = vec3(0., -9., 0.);
`;

export const PAINT_DECL = /* glsl */`
flat in float vPaint, vPart, vArg, vAge; in vec3 vRest;
uniform sampler2D uAtlas; uniform vec4 uRun;
// 0..1 wave with the period of x, sharp when near, soft when far
float band(float x, float duty){ float w = clamp(fwidth(x) * 1.2, .01, .5); return smoothstep(duty - w, duty + w, abs(fract(x) - .5) * 2.); }
vec4 sheet(vec2 uv){                         // letters stay crisp up close: the mask is read as a distance
  vec4 t = texture(uAtlas, uv); float w = clamp(length(fwidth(uv)) * ${num(atlas.canvas.width)} * .5, .06, .5); return vec4(smoothstep(vec3(.5 - w), vec3(.5 + w), t.rgb), t.a);
}
float luma(vec3 c){ return dot(c, vec3(.3, .59, .11)); }`;

export const PAINTING = /* glsl */`
  #ifndef SHADOW
  // what hung over you must not hang between you and the street a moment later: it opens along your lane as soon as you are through
  if (vWorld.z > .25 && vWorld.y > 1.02 && abs(vWorld.x - uRun.y) < .88 * smoothstep(.25, .85, vWorld.z)) discard;
  #endif
  float late = smoothstep(.84, .98, uNight);
  int paint = int(vPaint + .5); const vec3 PALE = vec3(1., .953, .863), DARK = vec3(.23, .17, .32);
  if (vSlot > .5 && vPart > 0.) s.col = swatch(vSlot, vInst.x * 7.31 + vSlot * .371 + vPart) * vCol;       // parts that need not match
  if (${paint('PRINT')}) {
    vec2 uv = vUv; if (vArg > 1.5) uv.y -= floor(fract(vInst.x * 3.7 + .21) * floor(vArg)) * fract(vArg);    // one of several texts
    s.col = mix(s.col, luma(s.col) > .5 ? DARK : PALE, sheet(uv).r);
  } else if (${paint('CUT')}) { vec4 t = sheet(vUv); if (t.a < .5) discard; s.col = mix(mix(s.col, PALE, t.r), uInk, t.g * .8); }
  else if (${paint('STRIPE')}) { float x = (vRest.x + vRest.y) / (vArg > 2. ? vArg / 8. : vArg), b = band(x, .5); s.col = mix(s.col, PALE, b); s.emis = max(s.emis, .60 * b * late); if (fwidth(x) < .18) s.id += 41. * step(.5, b); }      // the pale stripes are reflective tape
  else if (${paint('CHECK')}) {
    vec2 c = vec2(abs(vNrm.x) > .6 ? vRest.z : vRest.x, vRest.y) / .11; float f = max(fwidth(c.x), fwidth(c.y)), k = mod(floor(c.x) + floor(c.y), 2.); s.col = mix(mix(DARK, PALE, k), mix(DARK, PALE, .5), smoothstep(.3, .8, f)); if (f < .25) s.id += 29. * k;
  } else if (${paint('LAMP')}) {
    int lamp = int(vArg + .5); float beat = uBeat + (vInst.x - .5) * uChaos * 3., panic = vAge >= 0. ? step(.5, fract(vAge * 5.)) : 0., on = 0.;   // on the beat, as long as the city is
    if (${lamp('HEAD')} || ${lamp('TAIL')}) { s.emis = panic > .5 ? 1.9 : ${lamp('HEAD')} ? 1. : .75; s.col *= mix(${lamp('HEAD')} ? 1. : .82, 1., max(uNight, panic)); }
    else {
      if (${lamp('HAZARD')}) on = vAge >= 0. ? panic : step(fract(beat), .5) * vInst.w; if (${lamp('BEAT')}) on = step(fract(beat), .5); if (${lamp('OFFBEAT')}) on = step(.5, fract(beat));
      float p = vInst.y == 0. ? fract(beat * .5) : fract(vInst.y); if (${lamp('GREEN')}) on = step(p, .45); if (${lamp('AMBER')}) on = step(.45, p) * step(p, .58); if (${lamp('RED')}) on = step(.58, p); if (vAge >= 0. && lamp >= ${LAMP.RED}) on = panic;
      s.emis = on * 1.85; s.col *= mix(.55, 1.1, on);
    }
  } else if (${paint('GLASS')}) {
    float g = fract((vRest.x * .7 + vRest.y + vRest.z * .45) * .8 + vInst.x), lit = step(.5, vArg) * uNight; s.col = mix(mix(vec3(.30, .38, .60), uSkyMid * .8, .35), PALE, .28 * step(.62, g) * step(g, .80) + .28 * step(.86, g) * step(g, .91));
    s.col = mix(s.col, uLamp, lit); s.emis = lit * .8;
  } else if (${paint('WATER')}) { float x = vUv.x * 7. + vPart * 5., y = vUv.y * 2.2 - uTime * 4.5, k = step(.58, vnoise(vec2(floor(x) * 3.7, y + floor(x) * 1.3))); s.col = mix(s.col, vec3(.60, .82, .92), k * .8); if (fwidth(x) < .4) s.id += 17. * k; s.emis = .25; s.flags = 0.; }
  else if (${paint('AWNING')}) {
    float x = vUv.x * vArg, c = fract(x) * 2. - 1., b = mod(floor(x), 2.); if (vUv.y < 1. - sqrt(1. - c * c)) discard;
    s.col = mix(s.col, PALE, b); if (fwidth(x) < .3) s.id += 11. * floor(x);
  } else if (${paint('TYRE')}) {
    float r = length(vRest.yz) / vArg, a = fract(atan(vRest.z, vRest.y) / 6.2831853 * 5.);
    if (abs(vNrm.y) < 2. && r < .62) { s.col = vec3(.93, .89, .93); s.id += 5.; if (fwidth(r) < .12 && r > .2 && r < .5 && a < .45) { s.col = vec3(.52, .49, .64); s.id += 9.; } }
  } else if (${paint('SLATS')}) { float y = vRest.y / vArg, f = fract(y), px = fwidth(y); s.col *= .96 + .08 * h11(floor(y) + vInst.x * 50.); if (px < .5) { float k = step(f, .16); s.col = mix(s.col, s.col * vec3(.50, .40, .48), k); if (px < .12) s.id += 23. * floor(y) + 3. * k; } }
  else if (${paint('FRUIT')}) { s.col = mix(s.col, s.col * vec3(1.02, 1.16, 1.25), vPart); s.col = mix(s.col, PALE, .75 * smoothstep(.94, .97, dot(s.n, normalize(vec3(.35, .75, .55))))); }
  else if (${paint('THIN')}) s.flags = 0.;
  s.emis = max(s.emis, .27 * late);                                  // after dark every hazard has a lamp of its own, or it would take the colour of the street
  s.col *= 1. + .24 * max(s.n.z, 0.) * (1. - .5 * uNight);           // the road throws some light back at whatever faces you: you mostly see these against the sun
`;

let solid = null;
/** The one material of everything solid. */
export const solidInk = () => solid ||= ink({ name: 'hardware', flags: FLAG.BOLD, side: THREE.DoubleSide, uniforms, vdecl: MOTION_DECL, local: MOTION, fdecl: PAINT_DECL, surface: PAINTING });
