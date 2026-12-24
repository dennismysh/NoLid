// The one material of the street: how the things in props.js move and what is painted on them.
// Every vertex carries what it is made of (IS.*, in the limb code), its own seed and the oscillator it follows.
import * as THREE from '../../vendor/three.min.js';
import { ink } from '../gfx/material.js';
import { IS } from './props.js';

/** Shared uniforms. uOsc: 48 clocks, in beats; in step while the city is in order, each on its own later (see street.js). */
export const streetUniforms = () => ({ uOsc: { value: new Float32Array(48) }, uHair: { value: .0008 } });

/** Brightness of a lamp, given its clock. In step they breathe together, very slightly, on the beat; as order falls a
 *  few of them begin to stutter. Used by the lamp and by the pool of light under it, so they always agree. */
export const LAMP_GLOW = /* glsl */`
float lampGlow(float o, float who){
  float b = fract(o), breath = 1. - .08 * exp(-b * 6.);
  float bad = step(1. - .30 * uChaos, fract(who * .61803)) * step(.35, uChaos);
  return breath * (1. - .75 * bad * step(.42, fract(o * 2.7)) * step(fract(o * .37), .45));
}`;

const is = name => `(vPart > ${IS[name] - .5} && vPart < ${IS[name] + .5})`, isV = name => `(limb == ${IS[name]}.)`;

const MOVE = /* glsl */`
  vInst = inst = vec4(aInst.x, floor(aInst.y * 255. + .5), aInst.zw); vPart = limb; vRest = position; vFlex = flex; vEmis = aCol.a * 2.;
  float t = uTime, sd = inst.x * 57., o = uOsc[int(mod(inst.y, 48.))];
  float junction = 5.5 - modelMatrix[3].z;                                  // metres from the runner to the middle of this block's cross street
  if (${isV('LEAF')}) { p.x += flex * (uWind * .17 + .032 * sin(t * 2.1 + sd + p.y * 1.4)); p.z += flex * .035 * sin(t * 1.7 + sd * 1.7 + p.x * 1.9); p.y += flex * .018 * sin(t * 2.7 + sd + p.x * 3.); }
  else if (${isV('CLOTH')}) { float w = .5 + abs(uWind); p.z += flex * w * .30 * sin(t * 4.6 + sd + p.x * 3.1 - p.y * 2.6); p.x += flex * uWind * .25; p.y += flex * w * .05 * sin(t * 3.9 + sd + p.x * 4.); }
  else if (${isV('HANG')}) { p.x += flex * (uWind * .30 + .05 * sin(t * 1.3 + sd)); p.z += flex * .06 * sin(t * 1.1 + sd * 1.7); }
  else if (${isV('WIRE')}) { p += n * max(0., distance((modelMatrix * vec4(p, 1.)).xyz, cameraPosition) * uHair - .010); p.y += flex * .03 * sin(t * 1.2 + sd); }   // never thinner than a pen line
  else if (${isV('LAMP')}) { vEmis = lampGlow(o, inst.y); }
  else if (${isV('BULB')}) { float k = floor(flex * 255. + .5), b = uOsc[int(mod(inst.y + k * 5., 48.))] * .5 + mod(k, 2.) * .5; vEmis *= .60 + .55 * smoothstep(.55, .35, fract(b)); p.x += uWind * .05; }
  else if (${isV('RED')} || ${isV('AMBER')} || ${isV('GREEN')}) {                     // sixteen beats: seven of green, one of amber, eight of red; the side street has the other half
    float c = mod(o + inst.z * 8., 16.), on = ${isV('RED')} ? step(8., c) : ${isV('AMBER')} ? step(7., c) * step(c, 7.999) : step(c, 6.999); vCol = mix(vCol * .42, min(vCol * 1.1, 1.), on); vEmis = on * 1.7; p.x += uWind * .10 * inst.w; }
  else if (${isV('BIRD')}) { float g = clamp((13. + mod(sd, 5.) - (-(modelMatrix * vec4(p, 1.)).z)) / 12., 0., 1.), dir = inst.z > .5 ? 1. : -1.;   // up and away as the runner comes near
    p.y += g * (2.2 + 7. * g) + flex * g * .10 * sin(t * 26. + sd); p.x += dir * g * g * 8. + n.x * flex * step(.01, g) * .16; p.z -= g * g * 9.; }
  else if (${isV('BALLOON')}) { p.x += flex * (uWind * .34 + .07 * sin(t * .9 + sd)); p.z += flex * .07 * sin(t * .7 + sd * 2.); p.y += flex * .035 * sin(t * 1.3 + sd * 3.); }
  else if (${isV('RIDE')}) { p.x += (inst.z > .5 ? 1. : -1.) * max(0., junction - 4. - 14. * inst.w) * .55; }            // rolls up to the crossing as you do, and waits
  else if (${isV('TRAIN')}) { p.x += (inst.z > .5 ? 1. : -1.) * (junction - 1.) * 1.15; }                                  // always overhead when you are under it
  else if (${isV('WARN')}) { vEmis = 1.9 * step(fract(o * .5 + inst.z * .5), .42); vCol *= .55 + .45 * step(1., vEmis); }
  else if (${isV('SPIN')}) { float a = t * (1.5 + 3. * abs(uWind)) + sd; vec2 c = vec2(inst.z, 1.9); }
`;

// Foliage is a smooth lump of triangles. Two tricks turn it into leaves: its rim is cut into scallops, and the edge
// between light and shade is made to follow the same scallops.
const CLUMPS = /* glsl */`
vec3 clumps(vec2 p){                                                       // distance to the nearest of a scatter of points, and that point's lot
  vec2 i = floor(p - .5); vec3 best = vec3(9., 0., 0.);
  for (int k = 0; k < 4; k++) { vec2 c = i + vec2(k & 1, k >> 1), h = h22(c + 11.); float d = distance(p, c + .25 + .5 * h); if (d < best.x) best = vec3(d, h); }
  return best;
}`;
const FOLIAGE = /* glsl */`
  #ifndef SHADOW
  float size = vPart > .5 && vPart < 1.5 ? 3.3 : 6., keen = 1. - smoothstep(30., 70., dist);
  vec3 k = clumps(vec2(vRest.x + vRest.z * .55, vRest.y - vRest.z * .3) * size + vInst.x * 31.);
  float bump = smoothstep(.10, .70, k.x), facing = abs(dot(s.n, V));
  if (facing < mix(.16, .08 + .40 * bump, keen)) discard;
  s.col *= 1.12 * (1.03 - .07 * step(.5, k.y));
  if (gl_FrontFacing) s.n = normalize(s.n + uKeyDir * (.42 - bump * 1.05) * keen);
  else { s.shade = 1.; s.col *= .84; }                                      // through a gap you see the dark inside
  #endif
`;
const PAINT = /* glsl */`
  float near = 1. - smoothstep(12., 44., dist);
  if (${is('STRIPE')}) { float k = fract(vUv.x * 8.); if (k > .5) { s.col = vec3(1., .96, .88); s.id += 9.; } }
  else if (${is('SLATS')}) { float k = fract(vUv.x * 14.), w = fwidth(vUv.x * 14.); if (k > .84 && w < .5) { s.col *= .62; s.id += 5.; } }
  else if (${is('WINDOWS')}) {                                             // houses down the side street: rows of sashes, a shop floor
    float floors = floor(vFlex * 255. + .5); vec2 g = vec2(vUv.x * 4., vUv.y * floors), i = floor(g), f = fract(g) - .5; float px = max(fwidth(g.x), fwidth(g.y));
    if (abs(vNrm.z) > .5 && px < .22) { float r = h12(i + vInst.x * 77. + floor(vWorld.x * .13)); bool shop = i.y < .5; vec2 h = shop ? vec2(.40, .30) : vec2(.20, .32); vec2 d = abs(f + (shop ? vec2(0., .02) : vec2(0.))) - h;
      if (max(d.x, d.y) < .05 && !shop) { s.col = vec3(1., .96, .88); s.id += 3.; }
      if (max(d.x, d.y) < 0.) { float lit = step(r, .15 + .55 * uNight); s.col = mix(mix(uSkyMid, uSkyTop, .5) * .7 + .1, uLamp, lit * uNight); s.emis = lit * .8; s.id += 5. + mod(i.x + i.y * 2., 3.); if (abs(f.x) < .02) { s.col = vec3(.95, .90, .84); s.id += 20.; s.emis = 0.; } } }
  }
  else if (vPart > ${IS.FLAT - .5}) {
    s.flags = 64.; s.shade = 0.; vec2 u = vUv - .5; float w = max(fwidth(vUv.x), fwidth(vUv.y));
    if (${is('PIT')}) { float r = max(abs(u.x), abs(u.y)); if (r > .43) { s.col = vec3(.80, .74, .74); s.id += 4.; } else { float g = fract(length(u) * 15.); if (g > .52 && w < .05 && length(u) > .13) { s.col = vec3(.55, .52, .62); s.id += 8.; } } }
  }
  #ifdef SHADOW
  s.alpha = mix(1., .42, smoothstep(3.6, 5.4, vRest.y));                     // what hangs high throws a soft shadow: a dark blot on the road must not look like a hole in it
  #endif
`;
const FAR = `if (dist > 52.) s.id = 1. + floor(vInst.x * 199.);`;              // far away a thing is one shape

/** { solid, leaf }: the two materials of a strip. */
export function streetInk(uniforms) {
  const make = (name, surface, decl = '', side = THREE.FrontSide) => ink({
    name, uniforms, side, surface: surface + FAR, local: MOVE, fdecl: 'flat in float vPart, vFlex; in vec3 vRest;' + decl,
    vdecl: `in vec4 aInst; uniform float uOsc[48]; uniform float uHair; flat out float vPart, vFlex; out vec3 vRest; ${LAMP_GLOW}`,
  });
  return { solid: make('street', PAINT), leaf: make('foliage', FOLIAGE, CLUMPS, THREE.DoubleSide) };
}
