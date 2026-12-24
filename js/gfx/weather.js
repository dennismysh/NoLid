// What the weather is drawn with. Drops, rings, dust and confetti are placed in the vertex stage from a few random numbers,
// the distance run and the time. They live in boxes of street that repeat under the runner: a drop is fixed to the city, not
// to the camera, and nothing has to be moved or recycled by hand. js/world/weather.js decides how much of what.
import * as THREE from '../../vendor/three.min.js';
import { U } from './material.js';
import { SKY } from './palette.js';
import { COMMON, BEND } from './glsl.js';

const n = x => ({ value: x });
/** Metres that every box length below divides evenly: distances are passed modulo this, which keeps the floats small. */
export const LAP = 672;
export const AIR = {
  uRun: n(0), uFall: n(0), uDrift: n(0), uHome: n(0),            // distance run, metres fallen, metres blown sideways, where the camera stands
  uVel: { value: new THREE.Vector3(0, -10, 0) },                  // how a drop moves past the camera
  uPixel: n(2 / 780),                                             // one CSS pixel in clip space
  uRain: n(0), uMist: n(0), uMotes: n(0), uParty: n(0),           // 0..1 each
  uGust: { value: new THREE.Vector4(9, 1, 0, 0) },                // age (0..1), direction, power, metres ahead
  uBolt: { value: new THREE.Vector4(0, 0, 0, 0) },                // brightness, azimuth, height, seed
};
const HEAD = `${COMMON}${BEND} uniform float uRun, uFall, uDrift, uHome, uPixel, uRain, uMist, uMotes, uParty; uniform vec3 uVel; uniform vec4 uGust, uBolt;
vec4 clip(vec3 w){ return projectionMatrix * viewMatrix * vec4(bend(w), 1.); }
float aspect(){ return projectionMatrix[1][1] / projectionMatrix[0][0]; }
float ground(float x){ return abs(x) > 3.02 ? .155 : .018; }
// a stroke from a to b, px CSS pixels wide at a and tapering to t at b; side is −1 or 1, end 0 (a) or 1 (b)
vec4 stroke(vec3 a, vec3 b, float side, float end, float px, float t){ vec4 p = clip(a), q = clip(b); if (p.w < .5 || q.w < .5) return vec4(2., 2., 2., 1.); vec2 k = vec2(aspect(), 1.), d = normalize((q.xy / q.w - p.xy / p.w) * k + 1e-6); vec4 e = end < .5 ? p : q; e.xy += vec2(-d.y, d.x) / k * side * px * mix(1., t, end) * uPixel * e.w; return e; }
`;
const FRAG = `${COMMON} layout(location = 0) out vec4 oCol; layout(location = 1) out vec4 oGeo; uniform float uRain, uMist, uMotes, uParty; uniform vec4 uGust, uBolt; uniform vec3 uDisc;
`;

/** One draw call of many small see-through shapes. geo: { pos, idx } of one shape; data: 4 random numbers per copy. */
function swarm(name, geo, data, vert, frag, o = {}) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(geo.pos, 3)); g.setIndex(geo.idx); g.setAttribute('iR', new THREE.InstancedBufferAttribute(new Float32Array(data), 4)); g.instanceCount = data.length / 4;
  const m = new THREE.ShaderMaterial({ name, glslVersion: THREE.GLSL3, uniforms: { ...U, ...SKY, ...AIR }, vertexShader: HEAD + 'in vec4 iR;\n' + vert, fragmentShader: FRAG + frag, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = o.order ?? 12; mesh.total = data.length / 4; mesh.visible = false; return mesh;
}
const QUAD = { pos: [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], idx: [0, 1, 2, 0, 2, 3] };
const random = (rng, count, w) => { const d = []; for (let i = 0; i < count; i++) d.push(rng.next(), rng.next(), rng.next(), w ? w(i) : rng.next()); return d; };

/** Rain: one thin pointed triangle to a drop. A few big ones close by, many small ones down the street. */
export const rainMesh = rng => swarm('rain', { pos: [-1, 0, 0, 1, 0, 0, 0, 1, 0], idx: [0, 1, 2] }, random(rng, 520, i => i % 7 ? 1 : 0), `out float vA;
  void main(){ float far = iR.w; vec3 box = far > .5 ? vec3(30., 14., 48.) : vec3(10., 7., 12.);
    vec3 f = fract(vec3(iR.x + (uDrift - uHome) / box.x, iR.y - uFall / box.y, iR.z + uRun / box.z)), p = vec3(uHome + (f.x - .5) * box.x, f.y * box.y, (far > .5 ? -4. : 4.) - box.z * (1. - f.z));
    gl_Position = stroke(p, p - uVel * (far > .5 ? .075 : .05), position.x, position.y, far > .5 ? .85 : 1.3, 0.); vA = (far > .5 ? .42 * smoothstep(0., .25, f.z) : .5 * smoothstep(1., .8, f.z)) * smoothstep(0., .5, uRain + .1); }`,
  `in float vA; void main(){ oCol = vec4(mix(uSkyLow, vec3(1.), .5) + uFlash * .4, vA); oGeo = vec4(0.); }`);

/** Where a drop lands: a ring that spreads, and for a moment a small crown of three spikes. */
export const splashMesh = rng => {
  const pos = [...QUAD.pos], idx = [...QUAD.idx]; for (let k = 0; k < 3; k++) { const b = pos.length / 3; pos.push(-1, 0, k + 1, 1, 0, k + 1, 0, 1, k + 1); idx.push(b, b + 1, b + 2); }
  return swarm('splash', { pos, idx }, random(rng, 110), `out vec2 vP; out float vA; flat out float vRing;
  void main(){ float T = .5 + .35 * iR.w, ph = uTime / T + iR.x * 9., life = fract(ph), turn = floor(ph), box = 32.; vec2 h = h22(vec2(turn * 1.7, iR.y * 311.));
    float x = (h.x - .5) * 12.6, z = 4. - box * (1. - fract(h.y + uRun / box)); vec3 c = vec3(x, ground(x), z); float away = smoothstep(-28., -12., z), size = .07 + .30 * sqrt(life); vRing = position.z < .5 ? size : 0.; vP = position.xy;
    if (vRing > 0.) { gl_Position = clip(c + vec3(position.x, 0., position.y) * (size + .03)); vP *= (size + .03) / size; vA = (1. - life) * .75 * away; }
    else { float a = (position.z - 2.) * .75 + (iR.z - .5), up = min(life * 5., 1.); vec3 o = vec3(sin(a), 0., -.4 * cos(a)); gl_Position = stroke(c + o * (.03 + life * .16), c + o * (.05 + life * .3) + vec3(0., (.05 + .09 * iR.z) * sin(min(life * 3.4, 1.) * PI), 0.), position.x, position.y, 1.2, .2); vA = step(life, .3) * .85 * smoothstep(-20., -9., z); }
    if (iR.w > uRain * 1.05) gl_Position = vec4(2., 2., 2., 1.); }`,
  `in vec2 vP; in float vA; flat in float vRing; void main(){ float a = vA; if (vRing > 0.) { float r = length(vP), w = max(fwidth(r), .012 / vRing); a *= smoothstep(w * 1.5, w * .5, abs(r - 1.)); } if (a < .01) discard; oCol = vec4(mix(uSkyLow, vec3(1.), .55) + uFlash * .3, a); oGeo = vec4(0.); }`, { order: 6 });
};

/** Ground mist: long flat strips lying across the street, never closer than a few strides. */
export const mistMesh = rng => swarm('mist', QUAD, random(rng, 9, i => i), `out vec2 vP; out float vA; flat out float vL; out vec3 vDir;
  void main(){ float box = 84., f = fract((iR.w + iR.z * .6) / 9. + uRun / box), z = -9. - box * (1. - f), tall = .32 + .3 * iR.y, wide = 4. + 4. * iR.x; vec3 w = vec3((iR.x - .5) * 7. + sin(uTime * .11 + iR.y * 6.) * 1.2 + position.x * wide, .10 + tall * (1. + position.y), z);
    gl_Position = clip(w); vL = wide / tall; vP = position.xy * vec2(vL, 1.); vA = uMist * .5 * smoothstep(0., .3, f) * smoothstep(1., .82, f); vDir = w - cameraPosition; }`,
  `in vec2 vP; in float vA; flat in float vL; in vec3 vDir; void main(){ float r = length(vec2(max(abs(vP.x) - vL + 1., 0.), vP.y)), a = vA * smoothstep(1., .55, r); if (a < .01) discard; oCol = vec4(mix(airColor(normalize(vDir)), vec3(1.), .18) + uFlash * .3, a); oGeo = vec4(0.); }`, { order: 7 });

/** Dust in a low sun, then confetti. The first MOTES copies are dust. */
export const MOTES = 46;
export const floatMesh = rng => swarm('floats', QUAD, random(rng, MOTES + 130, i => i < MOTES ? 0 : 1), `out vec2 vP; out float vA; flat out float vPaper; out vec3 vC;
  void main(){ vP = position.xy; vPaper = iR.w; float t = uTime;
    if (iR.w < .5) { vec3 box = vec3(10., 5., 16.), f = fract(vec3(iR.x + (uDrift * .3 - uHome) / box.x, iR.y + t * .012 + .03 * sin(t * .4 + iR.z * 20.), iR.z + uRun / box.z)), p = vec3(uHome + (f.x - .5) * box.x, .2 + f.y * box.y, 2.5 - box.z * (1. - f.z));
      vec4 c = clip(p); float to = max(dot(normalize(p - cameraPosition), uSunDir), 0.); vA = uMotes * (.35 + .65 * to * to) * pow(.5 + .5 * sin(t * (.6 + iR.x) + iR.y * 40.), 2.) * smoothstep(1., .85, f.z) * smoothstep(0., .1, f.z); c.xy += position.xy * vec2(1. / aspect(), 1.) * (1.2 + 1.6 * iR.y * iR.y) * uPixel * c.w; gl_Position = c.w < 1. ? vec4(2., 2., 2., 1.) : c; vC = mix(uSunCol, vec3(1.), .5); }
    else { vec3 box = vec3(14., 9., 42.), f = fract(vec3(iR.x + (uDrift * .5 + sin(t * .9 + iR.y * 30.) * .5) / box.x, iR.y - t * (.07 + .05 * iR.x), iR.z + uRun / box.z)), p = vec3((f.x - .5) * box.x, ground(6.) + f.y * box.y, 3. - box.z * (1. - f.z));
      float a = t * (2. + 4. * iR.x) + iR.z * 50., b = iR.y * 6.28; vec3 u = vec3(cos(b), 0., sin(b)), v = vec3(-sin(b) * sin(a), cos(a), cos(b) * sin(a)); vec3 w = p + (u * position.x * .055 + v * position.y * .035) * uParty; gl_Position = clip(w); vA = min(1., uParty * 1.5);
      vC = swatch(15., iR.x * 7. + iR.y) * mix(uShade, uLight, step(0., sin(a + b))); vC = mix(vC, airColor(normalize(p - cameraPosition)), smoothstep(14., 60., length(p - cameraPosition)) * .6); }
  }`,
  `in vec2 vP; in float vA; flat in float vPaper; in vec3 vC; void main(){ float a = vA; if (vPaper < .5) a *= smoothstep(1., .5, length(vP)); if (a < .02) discard; oCol = vec4(vC, a); oGeo = vec4(0.); }`, { order: 13 });

/** A gust, drawn the way a pen draws it: a few long strokes, one of them with a curl. */
export const gustMesh = rng => {
  const N = 40, pos = [], idx = []; for (let i = 0; i <= N; i++) pos.push(-1, i / N, 0, 1, i / N, 0); for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  return swarm('gust', { pos, idx }, random(rng, 5, i => i), `out float vA;
  vec3 path(float u){ float dir = uGust.y, big = step(iR.w, 1.5), r = (.5 + .35 * iR.x) * big, turn = 6.2832 * smoothstep(.0, 1., (u - .52) / .22), off = iR.w * 1.1; return vec3(dir * (-9. + 18. * u + r * 1.35 * sin(turn)), 1.0 + iR.w * .62 + .3 * sin(u * 7. + iR.y * 6.) + r * (1. - cos(turn)), -uGust.w - off + 1.5 * sin(u * 3. + iR.z * 6.)); }
  void main(){ float u = position.y, head = uGust.x * 1.75 - iR.w * .09, e = .012; gl_Position = stroke(path(u), path(u + e), position.x, 0., 1.5 * sin(PI * clamp(u, .02, .98)), 1.); vA = smoothstep(head - .62, head - .28, u) * smoothstep(head, head - .03, u) * uGust.z; }`,
  `in float vA; void main(){ if (vA < .01) discard; oCol = vec4(mix(uSkyLow, vec3(1.), .6), vA * mix(.60, .30, uNight)); oGeo = vec4(0.); }`, { order: 14 });
};

/** Lightning, a long way off: a jagged line on the sky with one fork. */
export const boltMesh = rng => {
  const N = 18, pos = [], idx = []; for (let f = 0; f < 2; f++) { const b = pos.length / 3; for (let i = 0; i <= N; i++) pos.push(-1, i / N, f, 1, i / N, f); for (let i = 0; i < N; i++) { const a = b + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  return swarm('bolt', { pos, idx }, random(rng, 1), `
  vec2 way(float i, float f){ float k = i / ${N}., fork = f * step(.35, k); float x = (vnoise(vec2(i * .55, uBolt.w)) - .5) * .075 + (h11(i + uBolt.w * 7.) - .5) * .022; x += fork * (k - .35) * .13 * (h11(uBolt.w) > .5 ? 1. : -1.) + fork * (h11(i * 3. + uBolt.w) - .5) * .02; return vec2(uBolt.y + x, uBolt.z * (1. - k * mix(1., .8, f)) - .05 * k); }
  vec4 far(vec2 a){ vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * vec3(sin(a.x) * cos(a.y), sin(a.y), -cos(a.x) * cos(a.y)), 1.); p.z = p.w * .9998; return p; }
  void main(){ float i = position.y * ${N}., f = position.z; vec4 p = far(way(i, f)), q = far(way(i + 1., f)); vec2 k = vec2(aspect(), 1.), d = normalize((q.xy / q.w - p.xy / p.w) * k); p.xy += vec2(-d.y, d.x) / k * position.x * mix(1.7, .5, position.y) * (1. - .45 * f) * uPixel * p.w; gl_Position = p; }`,
  `void main(){ oCol = vec4(1., .99, .90, min(1., uBolt.x * 1.6)); oGeo = vec4(0.); }`, { order: -6 });
};
