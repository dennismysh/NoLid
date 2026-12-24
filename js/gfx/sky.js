// What the sky is drawn with. Everything here is placed by direction, not by position: it is infinitely far away,
// ignores the bend of the street and sits behind every roof. js/world/sky.js decides what is up there and when.
import * as THREE from '../../vendor/three.min.js';
import { U } from './material.js';
import { SKY } from './palette.js';
import { COMMON } from './glsl.js';

const OUT = /* glsl */`layout(location = 0) out vec4 oCol; layout(location = 1) out vec4 oGeo;
uniform vec3 uDisc, uCloud, uUnder, uSunAt, uMoonAt; uniform float uMoonUp, uStars, uNear;
// line data for the composite: pretend to be this many metres away, which sets how strong the ink contour is (0 = no contour)
vec4 line(float id, float metres){ float z = metres > 0. ? clamp(uNear / metres, 0., .9999) * 255. : 0.; return vec4(id / 255., 0., floor(z) / 255., fract(z)); }
`;
// a direction from (azimuth, height) in radians, and the two directions along the dome there
const DOME = /* glsl */`
vec3 dome(float az, float el){ return vec3(sin(az) * cos(el), sin(el), -cos(az) * cos(el)); }
vec4 far(vec3 d){ vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * d, 1.); p.z = p.w * .99995; return p; }
`;

/** The backdrop: air, sun, moon. One triangle over the whole screen, drawn last so that only visible sky costs anything. */
export function skyMesh() {
  const own = { uInv: { value: new THREE.Matrix4() }, uMoonPhase: { value: .35 }, uTwin: { value: new THREE.Vector3(0, -1, 0) }, uTwinUp: { value: 0 }, uLid: { value: new THREE.Vector2() } };
  const m = new THREE.ShaderMaterial({
    name: 'sky', glslVersion: THREE.GLSL3, uniforms: { ...U, ...SKY, ...own }, depthWrite: false, depthFunc: THREE.LessEqualDepth,
    vertexShader: `out vec3 vDir; uniform mat4 uInv; void main(){ vec4 a = uInv * vec4(position.xy, 1., 1.); vDir = a.xyz / a.w; gl_Position = vec4(position.xy, .99999, 1.); }`,
    fragmentShader: `${COMMON}${OUT} in vec3 vDir; uniform vec3 uTwin; uniform float uMoonPhase, uTwinUp; uniform vec2 uLid;
    // The underside of a rain ceiling: solid above a row of bellies, one to a cell. Distance to its edge, in cells, negative inside.
    float bellies(vec2 p, float sd){ float i = floor(p.x), e = 9.; for (float k = -1.; k < 1.5; k++) { float n = i + k + sd; vec2 c = vec2(i + k + .5 + (h11(n) - .5) * .4, .62 - .5 * h11(n * 1.7 + 5.)); e = min(e, length(p - c) - .54 - .26 * h11(n * 2.3 + 9.)); } return min(e, .52 - p.y); }
    // One sheet of it: xy = colour weight and rim weight. The rim is the same edge moved up, catching what light is left at the end of the street.
    vec2 sheet(vec2 p, float sd){ float e = bellies(p, sd), w = fwidth(p.y) * 1.2; return vec2(smoothstep(w, -w, e), smoothstep(-w, w, bellies(p - vec2(.06, .15), sd))); }
    // Two flat tones, three flat seas, and around it the ring a mug leaves on a table.
    vec4 moon(vec3 d, vec3 at, float phase, vec3 air){
      vec3 e = normalize(cross(at, vec3(0., 1., 0.))); vec2 q = vec2(dot(d, e), dot(d, cross(e, at))) / .036; float r = length(q); if (r > 3.6 || dot(d, at) < 0.) return vec4(0.);
      float w = fwidth(r) * 1.2, disc = smoothstep(1. + w, 1. - w, r); vec2 t = mat2(.88, .47, -.47, .88) * q;
      float lit = smoothstep(-w, w, t.x + phase * sqrt(max(1. - t.y * t.y, 0.)));
      float sea = min(min(length(q - vec2(.28, .34)) - .26, length((q - vec2(.52, -.22)) * vec2(1., 1.3)) - .2), length(q - vec2(.02, -.5)) - .13);
      vec3 c = mix(mix(air, uDisc, .16), mix(uDisc, mix(uSkyMid, uDisc, .55), smoothstep(w, -w, sea) * .55), lit);
      float an = atan(q.y, q.x), wob = vnoise(vec2(an * 1.6 + 9., 2.)) - .5, ring = abs(r - 2.15 - wob * .10) - (.045 + .06 * vnoise(vec2(an * 2.2 + 3., 7.)));
      float halo = smoothstep(w, -w, ring) * .22 * smoothstep(.15, .4, vnoise(vec2(an * .9 + 4., 5.))) + .05 * smoothstep(2.15, 2.1, r);
      return vec4(mix(uDisc, c, disc), max(disc, halo));
    }
    void main(){
      vec3 d = normalize(vDir), c = airColor(d); float glow = 0., id = 1.;
      float a = acos(clamp(dot(d, uSunAt), -1., 1.)) / uSunSize, w = fwidth(a) * 1.2;
      if (a < 4. && uSunAt.y > -.35) {
        // the light round the sun is two flat steps, like two pulls of the same thin ink, so the sky keeps its colour right up to the disc
        c = mix(c, uSunCol, smoothstep(2.5 + w * 2., 2.5 - w * 2., a) * .13); c = mix(c, uSunCol, smoothstep(1.62 + w, 1.62 - w, a) * .28);
        float disc = smoothstep(1. + w, 1. - w, a); vec3 face = mix(uDisc, uSunCol, smoothstep(.3, -.9, (d.y - uSunAt.y) / uSunSize) * smoothstep(.2, .0, uSunAt.y) * .8);
        c = mix(c, face, disc); glow = disc * .16; id += disc * 40.;
      }
      if (uMoonUp > .01) { vec4 q = moon(d, uMoonAt, uMoonPhase, c); c = mix(c, q.rgb, q.a * uMoonUp * mix(.45, 1., uNight)); glow = max(glow, step(.9, q.a) * .10 * uNight * uMoonUp); }
      if (uTwinUp > .01) { vec4 q = moon(d, uTwin, -uMoonPhase, c); c = mix(c, q.rgb, q.a * uTwinUp); }
      float metres = 0.;
      if (uLid.x > .01) {                      // two sheets, the far one lower and paler; they slide down from overhead as rain comes
        vec2 q = vec2(atan(d.x, -d.z), asin(d.y)) * 57.29578, back = sheet(vec2(q.x + uLid.y * .5, q.y - mix(42., 12.5, smoothstep(0., .8, uLid.x))) / 4.6, 40.), front = sheet(vec2(q.x + uLid.y, q.y - mix(52., 19.5, smoothstep(.2, 1., uLid.x))) / 7.6, 7.);
        c = mix(c, mix(mix(uUnder, uCloud, back.y), c, .3), back.x); c = mix(c, mix(uUnder * .94, uCloud, front.y), front.x); if (front.x > .5) { id = 90.; metres = 105.; glow = 0.; }
      }
      c += uFlash * .55 * smoothstep(.5, -.05, d.y) * mix(vec3(1.), uSkyLow, .4);
      oCol = vec4(c, glow); oGeo = line(floor(id), metres);
    }`,
  });
  const q = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), m);
  q.frustumCulled = false; q.renderOrder = 1; const v = new THREE.Matrix4();
  q.onBeforeRender = (r, s, cam) => { m.uniforms.uInv.value.copy(v.copy(cam.matrixWorld).setPosition(0, 0, 0)).multiply(cam.projectionMatrixInverse); };
  return q;
}

// ---- clouds -----------------------------------------------------------------------------------------------
// A cloud is a union of discs and bars, worked out in the vertex stage from one random number, so no two are alike
// and none costs memory. It is painted in two coats: all parts in the shaded tone, then the same parts smaller and pushed
// toward the light in the lit tone. Near clouds have one line id and a depth of their own, so only the outer edge is inked.
export const CLOUD = { HEAP: 0, BAND: 1, PUFFS: 2, DONUT: 3 };
const PARTS = 14;
const CLOUD_VERT = /* glsl */`
in vec2 aPart;                 // part number, 0 = shaded coat or 1 = lit coat
in vec4 iPos;                  // azimuth, height, half width (radians), kind
in vec4 iLook;                 // seed, contour distance (0 = none), haze 0..1, stretch
out vec2 vP; flat out vec2 vBar; flat out float vTone; out vec3 vDir; flat out vec4 vLook;
${DOME}
void main(){
  float k = aPart.x, lit = aPart.y, sd = iLook.x * 97., kind = iPos.w; float a = h11(sd + k * 1.7), b = h11(sd + k * 3.1 + 40.), c = h11(sd + k * 5.3 + 80.);
  vec3 d = dome(iPos.x, iPos.y), ex = normalize(cross(d, vec3(0., 1., 0.))), ey = cross(ex, d);
  // where the light comes from, as seen in the picture; when it is behind us it simply comes from above
  vec2 sun = vec2(dot(uSunDir, ex), dot(uSunDir, ey)); if (dot(uSunDir, d) < 0.) sun = vec2(sign(sun.x + .001) * .7, .8); sun += vec2(0., .06); sun /= max(length(sun), .02);
  vec2 at = vec2(0.); float r = 0., bar = 0., base = -9., coat = .76;      // centre, radius, half length between the round ends; in half widths
  if (kind < .5) {             // heap: a core, two bars for a stepped base, and puffs in a dome, big and small taking turns
    base = 0.; float crown = (h11(sd + 7.) - .5) * .6, under = smoothstep(.45, -.35, sun.y);        // the base only catches a light from below
    if (k < 1.) { r = .21; bar = .34; at = vec2(crown * .5, .2); }
    else if (k < 2.) { r = .085; bar = .44 + .12 * a; at = vec2(-.2 + .1 * b, r); coat *= under; } else if (k < 3.) { r = .07; bar = .32 + .12 * a; at = vec2(.36 - .16 * b, .07 + r); coat *= under; }
    else { float n = ${PARTS}. - 3., u = (k - 3. + .5) / n * 2. - 1.; at.x = u * .68 + (a - .5) * .09; float e = max(1. - pow(abs(at.x - crown) / (1. + .5 * sign(at.x - crown) * crown), 2.), 0.); r = (.085 + .19 * e) * (mod(k, 2.) < .5 ? 1. : .74) * (.82 + .36 * b); at.y = .10 + .44 * pow(e, 1.4) * (.62 + .5 * c); }
  } else if (kind < 1.5) {     // band: long bars laid on one another, like mist in a print
    if (k < 5.) { r = .040 + .022 * a; bar = (.95 - k * .17) * (.7 + .3 * b); at = vec2((c - .5) * (1.1 - bar) * 1.5, (k - 1.5) * .082); }
  } else if (kind < 2.5) {     // puffs: a slanting shoal
    float row = floor(k / 5.), col = mod(k, 5.); at = vec2((col - 2.) * .38 + row * .16 + (a - .5) * .2, (row - 1.) * .26 + (b - .5) * .12 + col * .03); r = .045 + .06 * c * (1. - abs(col - 2.) * .25); bar = r * (1.2 + a);
  } else {                     // the other thing
    float t = k / ${PARTS}. * 6.2831853; at = vec2(cos(t) * .64, sin(t) * .40 + .46); r = .25 + .05 * b;
  }
  if (lit > .5) { at += sun * r * (1. - coat); r *= coat; if (r < .02) r = 0.; }
  vP = position.xy * vec2(1. + bar / max(r, 1e-4), 1.); vBar = vec2(bar / max(r, 1e-4), base < -1. ? -9. : (base - at.y) / max(r, 1e-4)); vTone = lit; vLook = iLook;
  vec2 q = (at + vP * r) * vec2(1., iLook.w) * iPos.z; vDir = d + ex * q.x + ey * q.y; gl_Position = far(normalize(vDir)); if (r <= 0.) gl_Position = vec4(2., 2., 2., 1.);
  #if INKED > 0
  gl_Position.z = gl_Position.w * (.9999 - float(gl_InstanceID) * 8e-6 - lit * 3e-6);
  #endif
}`;
const CLOUD_FRAG = /* glsl */`
in vec2 vP; flat in vec2 vBar; flat in float vTone; in vec3 vDir; flat in vec4 vLook;
void main(){
  if (vP.y < vBar.y) discard; float r = length(vec2(max(abs(vP.x) - vBar.x, 0.), vP.y));
  vec3 c = mix(mix(uUnder, uCloud, vTone), airColor(normalize(vDir)), vLook.z) + uFlash * .35 * (1. - vTone * .5);
  #if INKED == 1
  if (r > 1.) discard; oCol = vec4(c, 0.); oGeo = line(60. + floor(vLook.x * 90.), vLook.y);
  #else
  float w = fwidth(r) * 1.1, cover = smoothstep(1. + w * .5, 1. - w * .5, r); if (cover < .01) discard; oCol = vec4(c, cover); oGeo = vec4(0.);
  #endif
}`;
/** A batch of clouds. inked: near ones, with a contour, drawn in two calls; otherwise far ones, soft-edged, in one. */
export class Clouds {
  constructor(max, inked) {
    const pos = [], part = [], idx = [[], []], t = Math.tan(Math.PI / 8);      // each part is an octagon: little waste around a disc
    for (let lit = 0; lit < 2; lit++) for (let k = 0; k < PARTS; k++) { const b = pos.length / 3; for (const [x, y] of [[-1, -t], [-t, -1], [t, -1], [1, -t], [1, t], [t, 1], [-t, 1], [-1, t]]) { pos.push(x * 1.02, y * 1.02, 0); part.push(k, lit); } for (let i = 1; i < 7; i++) idx[lit].push(b, b + i, b + i + 1); }
    const buf = n => new THREE.InstancedBufferAttribute(new Float32Array(max * n), n).setUsage(THREE.DynamicDrawUsage), p = new THREE.Float32BufferAttribute(pos, 3), a = new THREE.Float32BufferAttribute(part, 2);
    this.pos = buf(4); this.look = buf(4); this.max = max; this.n = 0; this.group = new THREE.Group();
    const coat = (index, kind, order) => {
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', p); g.setAttribute('aPart', a); g.setAttribute('iPos', this.pos); g.setAttribute('iLook', this.look); g.setIndex(index); g.instanceCount = 0;
      const m = new THREE.ShaderMaterial({ name: 'cloud' + kind, glslVersion: THREE.GLSL3, uniforms: { ...U, ...SKY }, defines: { INKED: kind }, transparent: true, depthWrite: kind === 1, vertexShader: COMMON + CLOUD_VERT, fragmentShader: COMMON + OUT + CLOUD_FRAG,
        blending: kind === 1 ? THREE.NoBlending : THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
      const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = order; this.group.add(mesh);      // orders below zero: before anything else that is see-through
    };
    if (inked) { coat(idx[0], 1, -8); coat(idx[1], 2, -7); } else coat(idx[0].concat(idx[1]), 0, -9);
  }
  begin() { this.n = 0; }
  put(az, el, size, kind, seed, contour, haze, stretch = 1) { if (this.n >= this.max || size <= 0 || haze > .98) return; const p = this.pos.array, l = this.look.array, i = this.n++ * 4; p[i] = az; p[i + 1] = el; p[i + 2] = size; p[i + 3] = kind; l[i] = seed; l[i + 1] = contour; l[i + 2] = haze; l[i + 3] = stretch; }
  end() { for (const m of this.group.children) m.geometry.instanceCount = this.n; this.group.visible = this.n > 0; this.pos.needsUpdate = this.look.needsUpdate = true; }
}

// ---- stars ------------------------------------------------------------------------------------------------
// A handful of dots and four-pointed sparks. Ten of them make a mug, with a handle, and a breath of steam.
const MUG = { stars: [[-.76, .62], [.55, .58], [.40, -.72], [-.60, -.70], [-.70, -.04], [.98, .36], [1.14, -.06], [.84, -.44], [-.22, 1.16], [.10, 1.56]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [1, 5], [5, 6], [6, 7], [7, 2]] };
export function starMesh(rng, count = 70) {
  const inst = [], DEG = Math.PI / 180, add = (az, el, len, r, angle, light, mug = 0) => inst.push(az, el, len, r, angle, light, mug, rng.next());
  for (let i = 0; i < count; i++) { const big = rng.chance(.16); add(rng.range(-34, 34) * DEG, (3 + 46 * Math.pow(rng.next(), .8)) * DEG, 0, big ? .0052 : rng.range(.0011, .0019), 0, big ? .9 : rng.range(.45, .9)); }
  const S = 3.1 * DEG; for (const [x, y] of MUG.stars) add(x * S, y * S, 0, .0050, 0, 1, 1);
  for (const [i, j] of MUG.lines) { const [a, b] = MUG.stars[i], [c, d] = MUG.stars[j], L = Math.hypot(c - a, d - b); add((a + c) / 2 * S, (b + d) / 2 * S, L / 2 * S - .010, .0008, Math.atan2(d - b, c - a), .24, 1); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(inst), 8); g.setAttribute('iA', new THREE.InterleavedBufferAttribute(buf, 4, 0)); g.setAttribute('iB', new THREE.InterleavedBufferAttribute(buf, 4, 4)); g.instanceCount = inst.length / 8;
  const m = new THREE.ShaderMaterial({ name: 'stars', glslVersion: THREE.GLSL3, uniforms: { ...U, ...SKY, uMugAt: { value: new THREE.Vector3(-.05, .42, 1) }, uYaw: { value: 0 } }, transparent: true, depthWrite: false,
    vertexShader: `${COMMON} in vec4 iA, iB; uniform vec3 uMugAt; uniform float uYaw; out vec2 vP; flat out vec3 vS; ${DOME} void main(){
      vec2 at = iA.xy; if (iB.z > .5) at = uMugAt.xy + at * uMugAt.z; vec3 d = dome(at.x + uYaw, at.y), ex = normalize(cross(d, vec3(0., 1., 0.))), ey = cross(ex, d);
      vec2 q = position.xy * vec2(iA.z + iA.w, iA.w); float c = cos(iB.x), s = sin(iB.x); q = vec2(c * q.x - s * q.y, s * q.x + c * q.y); vP = position.xy; vS = vec3(iA.w, iB.y, iB.w); gl_Position = far(normalize(d + ex * q.x + ey * q.y)); }`,
    fragmentShader: `${COMMON}${OUT} in vec2 vP; flat in vec3 vS; void main(){
      float spark = pow(pow(abs(vP.x), .55) + pow(abs(vP.y), .55), 1.8), r = vS.x > .004 ? spark : vS.y < .35 ? abs(vP.y) : length(vP), a = smoothstep(1., .55, r) * vS.y * uStars * (.82 + .18 * sin(uTime * (1. + vS.z) + vS.z * 40.));
      if (a < .01) discard; vec3 c = dot(uSkyTop, vec3(.333)) > .7 ? uInk : mix(uDisc, vec3(1.), .4); oCol = vec4(c, a); oGeo = vec4(0.); }`,
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = -10; return mesh;
}
