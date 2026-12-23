// The one material everything is drawn with ("ink"). It writes two buffers:
//   oCol = colour + glow mask (alpha)
//   oGeo = line id (r), flags (g), inverse depth in 16 bits (b, a)
// The ink lines are not geometry. composite.js draws a line wherever the line id changes, so painting
// a different id in a surface hook draws ink: windows, bricks and lane marks need no triangles.
import * as THREE from '../../vendor/three.min.js';
import { COMMON, BEND } from './glsl.js';

export const FLAG = { BOLD: 128, WET: 64, NOLINE: 32, SOFT: 16 };   // bits of oGeo.g

const v3 = (x, y, z) => ({ value: new THREE.Vector3(x, y, z) });
const f = x => ({ value: x });
export const U = {
  uTime: f(0), uBeat: f(0), uChaos: f(0), uNight: f(0), uWet: f(0), uWind: f(0), uGrain: f(1), uFlash: f(0),
  uSunDir: v3(0, .3, -1), uKeyDir: v3(.5, .4, -.7), uSunCol: v3(1, .95, .8), uLight: v3(1, 1, 1), uShade: v3(.6, .6, .8),
  uSkyTop: v3(.4, .5, .8), uSkyMid: v3(.9, .7, .7), uSkyLow: v3(1, .9, .7), uInk: v3(.2, .1, .25), uLamp: v3(1, .8, .5),
  uFogNear: f(12), uFogDen: f(.012), uRim: f(.5), uSunSize: f(.05), uSunGlow: f(1),
  uBend: { value: new THREE.Vector2(0, .0009) }, uTwist: f(0),
  uSunFlat: { value: new THREE.Vector2(.4, 2.2) }, uSwatch: { value: null }, uNear: f(.3), uShadowA: f(.42),
};

const VERT = (hookLocal, hookWorld, decl) => /* glsl */`
${COMMON}
in vec4 aCol;                 // rgb + emissive
in vec4 aDat;                 // face id, swatch slot, flex weight, limb code (0..255 each)
#ifdef USE_INSTANCING
in vec4 iDat;                 // seed, phase, a, b
#else
uniform vec4 uDat;
#endif
out vec3 vCol, vNrm, vWorld, vLocal;
out vec2 vUv;
out float vEmis, vViewZ;
flat out float vFid, vSlot;
flat out vec4 vInst;
${BEND}
mat2 rot2(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
${decl}
void main(){
  #ifdef USE_INSTANCING
  vec4 inst = iDat; mat4 M = modelMatrix * instanceMatrix;
  #else
  vec4 inst = uDat; mat4 M = modelMatrix;
  #endif
  vec3 p = position, n = normal;
  float fid = floor(aDat.x + .5), slot = floor(aDat.y + .5), flex = aDat.z / 255., limb = floor(aDat.w + .5);
  vCol = aCol.rgb; vEmis = aCol.a; vUv = uv; vInst = inst;
  { ${hookLocal} }
  vFid = fid; vSlot = slot;
  vLocal = p;
  vec4 w = M * vec4(p, 1.);
  vNrm = normalize(mat3(M) * n);
  { ${hookWorld} }
  vWorld = w.xyz;
  #ifdef SHADOW
  float base = (abs(w.x + uSunFlat.x * w.y) > 3.02 && abs(w.x) > 2.6) ? .152 : .012;
  float hgt = max(w.y - base, 0.);
  w.xz += uSunFlat * hgt; w.y = base;
  vWorld = w.xyz;
  #endif
  vec4 v = viewMatrix * vec4(bend(w.xyz), 1.);
  vViewZ = -v.z;
  gl_Position = projectionMatrix * v;
}`;

const FRAG = (surface, decl) => /* glsl */`
${COMMON}
layout(location = 0) out vec4 oCol;
layout(location = 1) out vec4 oGeo;
uniform float uNear, uShadowA, uAlpha;
uniform int uFlags;
in vec3 vCol, vNrm, vWorld, vLocal;
in vec2 vUv;
in float vEmis, vViewZ;
flat in float vFid, vSlot;
flat in vec4 vInst;

struct Surf {
  vec3 col;      // flat paint colour
  float emis;    // 0 = lit by the sun, 1 = shines by itself (after dark, unless always > 1)
  float id;      // line id: any change between neighbouring pixels draws ink
  float flags;   // FLAG bits
  vec3 n;        // world normal
  float shade;   // extra darkness 0..1 (painted shade)
  float alpha;
  float fog;     // 1 = normal fog, 0 = none
};
${decl}

vec4 packGeo(float id, float flags, float viewZ){
  float iz = clamp(uNear / max(viewZ, uNear), 0., .99999) * 255.;
  return vec4(mod(id, 256.) / 255., flags / 255., floor(iz) / 255., fract(iz));
}

vec3 inkShade(Surf s, vec3 V, float grain){
  float ndl = dot(s.n, uKeyDir);
  float lit = smoothstep(-.02, .10, ndl - .02 + (grain - .5) * .10 * uGrain) * (1. - s.shade);
  vec3 L = mix(uShade, uLight, lit);
  L += (uSkyMid - .5) * .10 * max(s.n.y, 0.);                       // sky on top faces
  L *= mix(.90, 1.02, smoothstep(0., 7., vWorld.y));                // the canyon is darker low down
  vec3 c = s.col * L;
  float back = smoothstep(.1, .9, dot(-V, uSunDir));                // looking toward the sun: rim light
  float rim = pow(1. - max(dot(s.n, V), 0.), 3.) * back;
  c = mix(c, uSunCol, clamp(rim * uRim, 0., .85));
  return c;
}

void main(){
  Surf s;
  s.col = vSlot > .5 ? swatch(vSlot, vInst.x * 7.31 + vSlot * .371) * vCol : vCol;
  s.emis = vEmis; s.n = normalize(vNrm); s.shade = 0.; s.alpha = 1.; s.fog = 1.;
  s.id = vFid * 7. + 1. + floor(vInst.x * 199.); s.flags = float(uFlags);
  vec3 toCam = cameraPosition - vWorld; float dist = length(toCam); vec3 V = toCam / dist;
  if (!gl_FrontFacing) s.n = -s.n;
  { ${surface} }
  #ifdef SHADOW
  float fade = exp(-max(vViewZ - 10., 0.) * .02);
  oCol = vec4(uShade * .62, uShadowA * s.alpha * fade * (1. - uNight * .75)); oGeo = vec4(0.); return;
  #endif
  float grain = h12(gl_FragCoord.xy + floor(uTime * 8.) * 0.);
  vec3 c = inkShade(s, V, grain);
  float glow = s.emis > 1. ? s.emis - 1. : s.emis * uNight;
  c = mix(c, s.col * mix(1., 1.25, uNight), clamp(glow * 1.2, 0., 1.));
  float air = 1. - exp(-pow(max(dist - uFogNear, 0.) * uFogDen, 1.35));
  c = mix(c, airColor(-V), clamp(air, 0., 1.) * s.fog * (1. - glow * .45));
  c += uFlash * .5 * (.4 + .6 * max(s.n.z, 0.));
  #ifdef BLENDED
  oCol = vec4(c, s.alpha * uAlpha); oGeo = vec4(0.);
  #else
  oCol = vec4(c, clamp(glow * .9, 0., 1.)); oGeo = packGeo(max(s.id, 1.), s.flags, vViewZ);
  #endif
}`;

let uid = 0;
/** Make an ink material.
 *  local:   GLSL run in the vertex stage on `p`, `n` (object space). Has fid, slot, flex, limb, inst (seed, phase, a, b).
 *  world:   GLSL run in the vertex stage on `w` (vec4 world position).
 *  surface: GLSL run in the fragment stage on `s` (struct Surf). Has vLocal, vWorld, vUv, vInst, dist, V.
 *  vdecl / fdecl: extra declarations (varyings, uniforms, functions) for each stage.
 *  blended: true draws with alpha and leaves the ink under it alone. add: additive light.          */
export function ink(o = {}) {
  const m = new THREE.ShaderMaterial({
    name: o.name || 'ink' + (++uid), glslVersion: THREE.GLSL3,
    uniforms: { ...U, uDat: { value: new THREE.Vector4(.5, 0, 0, 0) }, uAlpha: { value: 1 }, uFlags: { value: o.flags || 0 }, ...(o.uniforms || {}) },
    defines: { ...(o.blended || o.add ? { BLENDED: 1 } : {}), ...(o.defines || {}) },
    vertexShader: VERT(o.local || '', o.world || '', o.vdecl || ''),
    fragmentShader: FRAG(o.surface || '', o.fdecl || ''),
    side: o.side ?? THREE.FrontSide, depthWrite: o.depthWrite ?? !(o.blended || o.add), depthTest: o.depthTest ?? true,
  });
  if (o.blended || o.add) {
    m.transparent = true; m.blending = THREE.CustomBlending;
    m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = o.add ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor;
    m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor;
  }
  m.userData.opts = o;
  return m;
}

const shadowCache = new WeakMap();
/** The planar-shadow twin of an ink material (same vertex hooks, so the shadow moves with the thing). */
export function shadowOf(mat) {
  if (shadowCache.has(mat)) return shadowCache.get(mat);
  const o = mat.userData.opts, m = ink({ ...o, name: mat.name + '-shadow', blended: true, side: THREE.DoubleSide, defines: { ...(o.defines || {}), SHADOW: 1 } });
  m.uniforms = { ...mat.uniforms, uFlags: { value: 0 } };
  m.stencilWrite = true; m.stencilFunc = THREE.EqualStencilFunc; m.stencilRef = 0;      // darken each pixel once
  m.stencilZPass = THREE.IncrementStencilOp; m.stencilFail = m.stencilZFail = THREE.KeepStencilOp;
  m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -2;
  shadowCache.set(mat, m);
  return m;
}
