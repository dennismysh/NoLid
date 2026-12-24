// What lies flat in the road: puddles and cobbles. A puddle is a small mirror. It knows the sky (airColor) and
// roughly where the houses stand, which is enough to make it look like the picture upside down.
import { Kit } from '../gfx/kit.js';
import { ink, FLAG } from '../gfx/material.js';
import { uniforms } from './hw-ink.js';

const PUDDLE = 1, COBBLES = 2, SPLASH = 3;

const LOCAL = /* glsl */`
  vKind = slot; slot = 0.; float age = inst.z == 0. ? -1. : max(uRun.x - abs(inst.z), 0.); vAge = age; vec3 at = M[3].xyz;
  if (vKind == ${PUDDLE}.) {                 // uv = (angle, how far out): every puddle gets its own outline
    float a = uv.x * 6.2831853, k = inst.x * 40.; p.xz *= .82 + .10 * sin(2. * a + k) + .05 * sin(3. * a + k * 2.3) + .03 * sin(5. * a + k * 4.1);
  } else if (vKind == ${SPLASH}.) {          // a crown of drops where the foot came down; aCol.r is the near edge, flex a random number
    if (age < 0. || age > .75) p = vec3(0., -9., 0.);
    else { float a = uv.x * 6.2831853, up = 2.6 + 2.2 * flex; p = p * (1.15 - age) + vec3(uRun.y - at.x + cos(a) * (.6 + 2.2 * flex) * age, max(.03, .05 + up * age - 8.5 * age * age), aCol.r + sin(a) * 1.3 * age - uShove * .55 * age); }
  }`;

const SURFACE = /* glsl */`
  const vec3 PALE = vec3(1., .953, .863); vec2 foot = vWorld.xz - vec2(uRun.y, 0.); float near = length(foot);
  if (vKind == ${PUDDLE}.) {
    float t = uTime, n = floor(t * .45 + vInst.x * 7.), q = fract(t * .45 + vInst.x * 7.);
    float splash = vAge < 0. ? 0. : exp(-1.9 * vAge) * sin(near * 15. - vAge * 24.) * smoothstep(vAge * 5. + .7, vAge * 5., near);
    vec3 up = normalize(vec3(.012 * sin(vWorld.x * 9. + t * 1.3) + splash * .22 * foot.x / max(near, .05), 1., .018 * sin(vWorld.z * 6. - t * 1.7) + splash * .22 * foot.y / max(near, .05)));
    vec3 r = reflect(-V, up); r.y = abs(r.y); float wall = r.y * (6.5 - sign(r.x) * vWorld.x) / max(abs(r.x), .001), roof = 8. + 7. * h11(floor(vWorld.z / 9. + vInst.x * 9.) + 3.);
    s.col = airColor(r) * 1.04 + .03; s.emis = 1.45;               // it hands on the light of the sky, so it takes no shade of its own
    if (wall < roof) { s.col = mix(uShade * vec3(.92, .74, .78), airColor(r), .22); s.id += 3.; vec2 w = vec2(vWorld.z * .5, wall / 3.1); if (uNight > .4 && h12(floor(w) + 7.) < .5 && fract(w.y) > .35 && fract(w.x) > .3) s.col = mix(s.col, uLamp, .8); }
    vec2 c = (vec2(h11(n * 1.7 + 1.), h11(n * 2.9 + 5.)) - .5) * vec2(.7, 1.1); float ripple = abs(length(vLocal.xz - c) - q * .42);   // now and then a drop falls from somewhere
    float stroke = step(.80, vnoise(vec2(vLocal.x * 2.6 + vInst.x * 90., vLocal.z * 11. + t * .35)));
    s.col = mix(s.col, PALE, max(.55 * stroke, step(ripple, .012 + .5 * fwidth(vLocal.x)) * (1. - q) * .9)); s.col = mix(s.col, PALE, .7 * step(.25, splash));
    float late = smoothstep(.84, .98, uNight) * uWet; s.col = mix(s.col, uSkyLow * 1.2 + .10, .60 * late); if (vUv.y > .84) s.col = mix(s.col, PALE, .55 * late);     // the one calm bright patch in a restless road
    float w = max(fwidth(vUv.y), 1e-4), rim = (1. - vUv.y) / w, pen = 1.8 * smoothstep(.22, .06, w);        // far away it is only a gleam: no room for a contour
    if (rim < pen) { s.col = uInk; s.emis = 0.; } else if (vUv.y > .92 && rim < 5.) s.col = mix(s.col, PALE, .6); s.flags = w > .10 ? 0. : 128.;      // never WET: on a wet road the mirror in the street would swallow it
  } else if (vKind == ${SPLASH}.) { s.col = vec3(.91, .97, .99); s.flags = 128.; s.emis = .3; }
  else {                                     // setts: laid by hand, domed, every one a slightly different grey that is not grey
    s.flags = 0.; vec2 c = vec2(vLocal.x / .205, vLocal.z / .165); float row = floor(c.y), odd = mod(row, 2.) * .5; c.x += odd; vec2 cell = floor(c), f = fract(c) - .5; float px = max(fwidth(c.x), fwidth(c.y));
    if (px < .5 ? abs(cell.x + .5 - odd) * .205 > .635 + .05 * h11(row + 9.) : abs(vLocal.x) > .66) discard;   // a ragged edge, one stone at a time
    float r = h12(cell + floor(vInst.x * 97.)), stone = step(length(max(abs(f) - .27, 0.)), .15), fine = 1. - smoothstep(.22, .75, px);
    vec3 dome = mix(mix(vec3(.80, .70, .74), vec3(.93, .82, .74), r), vec3(.66, .62, .76), step(.8, r));
    s.col = mix(vec3(.72, .64, .70) * (.93 + .14 * step(.5, fract(vLocal.z * .5))), mix(vec3(.40, .33, .48), dome, stone), fine);
    s.n = normalize(vec3(f.x * 1.7, 1., f.y * 1.9) * mix(vec3(0., 1., 0.), vec3(1.), fine)); s.id = 40.; if (px < .30) s.id += stone * (5. + mod(cell.x * 7. + cell.y * 13., 90.));
    if (near < .5 && uRun.z < .05) s.col *= 1. - .22 * stone * step(.4, fract(r * 7. + uRun.x * 6.));         // they rock a little as you go over
  }`;

let mat = null;
/** The one material of everything flat. */
export const groundInk = () => mat ||= ink({ name: 'hardware-flat', flags: FLAG.BOLD | FLAG.WET, uniforms, vdecl: 'uniform vec4 uRun; uniform float uShove; flat out float vKind, vAge;', local: LOCAL, fdecl: 'uniform vec4 uRun; flat in float vKind, vAge;', surface: SURFACE });

/** w × d metres, seen as an oval that the shader bends out of shape. */
function puddleShape(w, d) {
  const k = new Kit(), N = 40, rings = [.0, .45, .8, .92, 1], V = [], T = [], n = [0, 1, 0]; k.paint('#ffffff', { slot: PUDDLE });
  rings.forEach((r, j) => { for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2; V.push({ p: [Math.cos(a) * w / 2 * r, .018, Math.sin(a) * d / 2 * r], n, uv: [i / N, r] }); if (j && i < N) { const b = (j - 1) * (N + 1) + i, c = j * (N + 1) + i; T.push(b, b + 1, c + 1, b, c + 1, c); } } }); k.add(V, T);
  k.rgb = [d / 2 - .35, 1, 1]; k.slot = SPLASH; for (let i = 0; i < 18; i++) { const from = k.uv.length; k.flex((i * .618) % 1).ball([.045, .07, .045], { seg: 5, rings: 4 }); for (let j = from; j < k.uv.length; j += 2) { k.uv[j] = i / 18; k.uv[j + 1] = 0; } }
  return k;
}
export const puddle = () => puddleShape(1.62, 2.4), puddle2 = () => puddleShape(3.5, 2.9);   // the outline takes back what is over
export function cobbles() {
  const k = new Kit(), V = [], T = [], L = 11, N = 11; k.paint('#ffffff', { slot: COBBLES });
  for (let j = 0; j <= N; j++) for (const x of [-.7, .7]) V.push({ p: [x, .022, L / 2 - j / N * L], n: [0, 1, 0], uv: [x + .5, j / N] }); for (let j = 0; j < N; j++) { const a = j * 2; T.push(a, a + 1, a + 3, a, a + 3, a + 2); } k.add(V, T); return k;
}
