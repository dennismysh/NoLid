// The one material all folk are drawn with (plus its see-through sister for window panes and propellers).
// Vertex stage: soft movement in the rest pose, then the joint this vertex hangs on (see folk-rig.js).
// Fragment stage: prints, i.e. patterns too fine or too many to be worth triangles. A print that changes s.id gets ink
// round it, so each one stops doing that before its details fall under a few pixels.
import { ink, FLAG } from '../gfx/material.js';
import { HEAD } from './folk-rig.js';

/** Soft movements, set with Rig.soft(warp, weight). */
export const WARP = { WIRE: 1, CLOTH: 2, PANE: 3, SWAY: 4, FLAP: 5 };
/** Patterns, set with Rig.print(code). */
export const PRINT = { GLOSS: 1, STRIPES: 2, KEYS: 3, MAP: 4, SCREEN: 5, ICING: 6, DRUM: 7, BASKET: 8, TAPE: 9, SPOTS: 10, LIT: 11, SPOKES: 12, WEAVE: 13, PIGEON: 14, SKY: 15 };

const VDECL = /* glsl */`
uniform highp sampler2D uJoints;
uniform float uPx;                               // metres one ink pixel covers at a distance of one metre
out vec3 vRest;
flat out float vCode;
flat out vec4 vNum;
`;
const LOCAL = /* glsl */`
  vRest = p;
  float who = floor(slot / 16.); slot -= who * 16.; vInst.x = fract(inst.x + who * .381966);
  float tag = floor(uv.x * .25 + .001), warp = floor(tag / 16. + .001); vCode = tag - warp * 16.; vUv.x = uv.x - tag * 4.;
  int row = int(inst.w + .5), at = ${HEAD} + 3 * int(limb + .5);
  vec4 num = texelFetch(uJoints, ivec2(0, row), 0); vNum = texelFetch(uJoints, ivec2(1, row), 0);
  if (warp > .5) {
    if (warp < 1.5) {                            // WIRE: a line stays a line however far away it is; plucked, it swings
      float need = flex * 4. * uPx * distance(cameraPosition, (M * vec4(0., 1., 0., 1.)).xyz); p.xz *= max(1., need / max(length(p.xz), 1e-4)); p.z += num.y * sin(p.y * 3.1416) + num.z * sin(p.y * 6.2832);
    } else if (warp < 2.5) {                     // CLOTH: flies behind when num.z is 1, hangs down when it is 0
      float t = uTime * 9. + inst.x * 40., f = flex * flex; p.y += sin(flex * 6. - t) * flex * .17 * num.z; p.x += sin(flex * 4.6 - t * .73 + 1.) * flex * .20 * num.z;
      p.z += f * (1. - num.z) * .8; p.y -= f * (1. - num.z) * .9;
    } else if (warp < 3.5) {                     // PANE: five metres of glass, ringing
      p.z += num.x * (cos(p.x * .628) + .45 * cos(p.x * 1.885)) * (.35 + .65 * flex);
    } else if (warp < 4.5) {                     // SWAY: the higher, the more
      float t = uTime * 1.9 + inst.x * 30.; p.x += flex * (num.x + .035 * sin(t + p.x * 5. + p.z * 3.)); p.z += flex * (num.y + .03 * sin(t * .8 + p.x * 4.)); p.y += flex * .035 * sin(t * 1.2 + p.x * 6. - p.z * 5.);
    } else {                                     // FLAP: a small bird's wings; phase = where in the beat, a = how open
      float sd = sign(p.x), r = max(abs(p.x) - .045, 0.), an = inst.z * (sin(inst.y * 6.2832) * 1.15 + .15) - (1. - inst.z) * 1.1; vec2 d = vec2(cos(an), sin(an));
      p.x = sd * (min(abs(p.x), .045) + r * d.x * mix(.30, 1., inst.z)); p.y += r * d.y * mix(.42, 1., inst.z); n = normalize(vec3(-sd * d.y, d.x, .15)) * (n.y < 0. ? -1. : 1.);
    }
  }
  if (limb > .5) {
    vec4 A = texelFetch(uJoints, ivec2(at, row), 0), B = texelFetch(uJoints, ivec2(at + 1, row), 0), C = texelFetch(uJoints, ivec2(at + 2, row), 0), q = vec4(p, 1.);
    p = vec3(dot(A, q), dot(B, q), dot(C, q)); n = vec3(dot(A.xyz, n), dot(B.xyz, n), dot(C.xyz, n)) + vec3(0., 1e-6, 0.);
  }
`;
const FDECL = /* glsl */`
in vec3 vRest;
flat in float vCode;
flat in vec4 vNum;
uniform float uMe;                                // where the runner is, across the street
// What is carried over your head (vNum.z = 1) opens along your lane once you are through, so that you see what comes next.
bool overhead(){ return vNum.z > .5 && vWorld.z > .25 && vWorld.y > 1.02 && abs(vWorld.x - uMe) < .88 * smoothstep(.25, .85, vWorld.z); }
float seg2(vec2 p, vec2 a, vec2 b){ p -= a; b -= a; return length(p - b * clamp(dot(p, b) / dot(b, b), 0., 1.)); }
`;
const SURFACE = /* glsl */`
  #ifndef SHADOW
  // something as big as a house must not stand between you and the street: a round window (vNum.w metres wide) opens in it as you arrive
  if (vNum.w > .01 && (vWorld.y > 2.02 ? length((vRest.xy - vec2(0., 3.9)) * vec2(1., .8)) < vNum.w : vWorld.z > .9 && abs(vWorld.x) < 2.5)) discard;
  if (overhead()) discard;
  if (vNum.y > .5 && dist > 13.) s.flags = 0.;   // a flock far off would be all outline
  s.emis = max(s.emis, .13 + .16 * smoothstep(.84, .98, uNight));      // after dark the lamps pick out whoever is in your way
  if (vSlot > 2.5 && vSlot < 3.5) s.col = mix(s.col, vec3(.66, .62, .78), .20);        // trousers, a shade lighter than the crowd's: these legs must be seen moving
  int code = int(vCode + .5); vec3 R = vRest;
  if (code == 1) {                               // GLOSS: one crisp highlight
    float g = dot(s.n, normalize(uKeyDir + V * .9)); s.col = mix(s.col, vec3(1., .99, .95), .85 * smoothstep(.962, .972, g)); s.emis = max(s.emis, .8 * smoothstep(.962, .972, g));
  } else if (code == 2) {                        // STRIPES
    float y = R.y / .088, w = fwidth(y), b = step(.5, fract(y)), on = 1. - smoothstep(.25, .5, w); s.col = mix(s.col, vec3(.22, .24, .42), mix(.4, 1. - b, on)); s.id += w < .16 ? b * 9. : 0.;
  } else if (code == 3) {                        // KEYS
    float k = R.x / .082, w = fwidth(k), i = mod(floor(k + .5), 7.), blk = step(abs(fract(k + .5) - .5), .29) * step(.42, vUv.y) * step(.5, abs(i)) * step(.5, abs(i - 3.)), on = step(w, .4);
    s.col = mix(vec3(1., .97, .89), vec3(.17, .13, .24), on > .5 ? blk : .28 * step(.42, vUv.y)); s.id += on * (blk > .5 ? 60. : mod(floor(k), 2.) * 5.);
  } else if (code == 4) {                        // MAP: a city, a river, a red line that goes round in circles
    vec2 u = vUv * vec2(9., 6.), c = floor(u), f = abs(fract(u) - .5); vec3 paper = mix(vec3(1., .97, .86), vec3(.80, .92, .78), step(.74, h12(c + 3.))); float rd = step(.40, max(f.x, f.y)); s.col = mix(paper, vec3(1.), rd * .8);
    float rv = abs(vUv.y - .32 - .12 * sin(vUv.x * 6.) - .1 * vUv.x); s.col = mix(s.col, vec3(.55, .80, .93), step(rv, .055));
    vec2 q = vUv * vec2(1.5, 1.); float rt = min(min(seg2(q, vec2(.25, .8), vec2(.25, .5)), seg2(q, vec2(.25, .5), vec2(.9, .5))), abs(length(q - vec2(1.07, .5)) - .17)); s.col = mix(s.col, vec3(.90, .28, .25), step(rt, .022));
    s.shade = max(s.shade, .35 * step(.5, fract(vUv.x * 2.)));
  } else if (code == 5) {                        // SCREEN: endless, and never enough
    float r = vUv.y * 5. - uTime * .9 + sin(uTime * 1.7) * .5, blk = step(.18, fract(r)) * step(.12, vUv.x) * step(vUv.x, .3 + .58 * h11(floor(r) + 5.)); s.col = mix(vec3(.80, .97, 1.), vec3(.42, .74, .95), blk * step(fwidth(r), .5)); s.emis = 1.75;
  } else if (code == 6) {                        // ICING on a wheel of dough whose axle lies along x. Chocolate: the pink ones are for picking up
    vec2 h = vec2(R.y - 1.3, R.z); float an = atan(h.y, h.x), rad = length(h), tube = atan(rad - .82, R.x), ice = R.x - .02 + .075 * sin(an * 9.) + .04 * sin(an * 17. + 1.7), pix = fwidth(R.x) + fwidth(rad);
    if (ice > 0. && vUv.y > -.5) {
      s.col = vec3(.47, .25, .22); s.id += 77.; vec2 q = vec2(an * 5.4, tube * 2.9), c = floor(q); vec2 j = h22(c + 7.) - .5; vec2 l = fract(q) - .5 - j * .42; float a = h12(c) * 6.3; l = mat2(cos(a), sin(a), -sin(a), cos(a)) * l;
      if (length(vec2(max(abs(l.x) - .17, 0.), l.y)) < .075 + pix * .5 && pix < .10) { s.col = swatch(15., h12(c + 31.)); s.id += pix < .035 ? 11. + 7. * h12(c + 2.) : 0.; }
    }
  } else if (code == 7) {                        // DRUM: the band is called after what keeps it going
    vec2 q = R.xy - vec2(0., .98); float r = length(q), px = fwidth(r); s.col = vec3(1., .96, .86);
    if (abs(r - .43) < .025) { s.col = vec3(.91, .38, .30); s.id += px < .02 ? 13. : 0.; }
    vec2 c = q + vec2(.03, .06); float cup = max(abs(c.x) - .17 + .05 * smoothstep(.02, -.17, c.y), abs(c.y) - .15), ear = abs(length(c - vec2(.20, .02)) - .075) - .022;
    float st = min(abs(c.x + .07 + .025 * sin(c.y * 30.)), abs(c.x - .07 + .025 * sin(c.y * 30.))) - .013; st = max(st, max(.19 - c.y, c.y - .33));
    if (min(min(cup, ear * step(.14, c.x) + step(c.x, .14)), st) < 0.) { s.col = vec3(.24, .28, .50); s.id += px < .02 ? 29. : 0.; }
  } else if (code == 8) {                        // BASKET: wire you can almost see through
    vec2 g = vUv * vec2(8., 5.), w = fwidth(g), f = abs(fract(g + .5) - .5); float wire = step(min(f.x - w.x * .5, f.y - w.y * .5), .10), on = step(max(w.x, w.y), .34); s.col = mix(s.col * .62, s.col, on > .5 ? wire : .45); s.id += on * step(max(w.x, w.y), .2) * (1. - wire) * 9.;
  } else if (code == 9) {                        // TAPE
    float d = (R.x + R.y) / .30, on = step(fwidth(d), .5), b = step(.5, fract(d)); s.col = mix(vec3(.98, .80, .28), vec3(.90, .33, .28), on > .5 ? b : .5); s.id += on * b * 9.;
  } else if (code == 10) {                       // SPOTS
    float v = vnoise(R.xy * 8. + R.z * 5. + vInst.x * 50.), px = fwidth(v), b = smoothstep(.60, .60 + px, v); s.col = mix(s.col, vec3(.42, .29, .27), b); s.id += px < .25 ? step(.5, b) * 21. : 0.;
  } else if (code == 11) {                       // LIT: a face with a telephone in front of it
    float up = smoothstep(.2, 1., s.n.z + .3) * vNum.x; s.col = mix(s.col, vec3(.74, .96, 1.), .36 * up); s.emis = max(s.emis, .68 * up);
  } else if (code == 12) {                       // SPOKES
    float a = atan(vUv.y - .5, vUv.x - .5) * 1.273, r = length(vUv - .5), w = fwidth(a), on = step(r, .44) * step(.06, r); float sp = step(abs(fract(a) - .5), .09 / max(r * 3., .2)); s.col = mix(s.col, s.col * .72, sp * on); s.id += on * sp * step(r > .1 ? w : 1., .3) * 5.;
  } else if (code == 13) {                       // WEAVE: upholstery with opinions
    vec2 g = vec2(R.x + R.z * .5, R.y + R.z * .8) / .24; vec2 f = fract(g + vec2(.5 * mod(floor(g.y), 2.), 0.)) - .5; float d = length(f), px = fwidth(g.x); s.col = mix(s.col, mix(s.col, vec3(1., .96, .86), .72), (1. - smoothstep(.16, .16 + px + .01, d)) * (1. - smoothstep(.3, .7, px)));
  } else if (code == 14) {                       // PIGEON: grey, mostly; every flock has a white one
    float k = fract(vInst.x * 7.77); vec3 c = k > .88 ? vec3(1., .97, .94) : k > .74 ? vec3(.88, .68, .58) : mix(vec3(.80, .84, .97), vec3(.94, .95, 1.), fract(k * 9.)); s.col *= c;
  }
  #endif
`;

export function folkInk(sheet) {
  const uniforms = { uJoints: { value: sheet.texture }, uPx: { value: .001 }, uMe: { value: 0 } }, o = { uniforms, vdecl: VDECL, local: LOCAL, fdecl: FDECL };
  return {
    uniforms,
    solid: ink({ ...o, name: 'folk', flags: FLAG.BOLD, surface: SURFACE }),
    clear: ink({ ...o, name: 'folk-clear', blended: true, side: 2, surface: /* glsl */`
      #ifndef SHADOW
      if (overhead()) discard;
      #endif
      if (int(vCode + .5) == ${PRINT.SKY}) {       // window pane: a piece of sky with a few strokes of light on it
        vec3 r = reflect(-V, vec3(0., 0., 1.)); s.col = airColor(normalize(vec3(r.x, abs(r.y) + .25, -abs(r.z)))); s.emis = 2.; s.alpha = .30;
        float d = (vRest.x * .8 + vRest.y) + vWorld.z * .10 + vNum.x, g = max(step(abs(fract(d / 1.9) - .5), .045), max(step(abs(fract(d / 1.9) - .60), .012), step(abs(fract(d / 1.9) - .64), .006))); s.alpha = mix(s.alpha, .82, g); s.col = mix(s.col, vec3(1.), g * .8);
      } else { float r = length(vUv - .5) * 2., a = atan(vUv.y - .5, vUv.x - .5); s.alpha = (.30 + .35 * smoothstep(.55, 1., sin(a * 2. + uTime * 43.)) + .35 * smoothstep(.84, .9, r)) * step(r, 1.); s.emis = .35; }` }),
  };
}
