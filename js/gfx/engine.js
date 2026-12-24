// Engine: scene → two buffers (paint, line data) → glow → composite (ink, print offset, reflections, grain) → canvas.
import * as THREE from '../../vendor/three.min.js';
import { U } from './material.js';
import { makeSwatchTexture, setHour } from './palette.js';

const QUAD_VERT = /* glsl */`out vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;
const pass = (frag, uniforms) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: QUAD_VERT, fragmentShader: 'precision highp float; in vec2 vUv; out vec4 o;\n' + frag, uniforms, depthTest: false, depthWrite: false });

export class Engine {
  constructor(canvas, o = {}) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, depth: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!o.preserve });
    // Per-triangle ids are the same at all three corners, so either corner may provide them. Apple's Metal prefers the first; asking
    // for it saves the driver from rebuilding every index buffer.
    const pv = this.renderer.getContext().getExtension('WEBGL_provoking_vertex'); if (pv) pv.provokingVertexWEBGL(pv.FIRST_VERTEX_CONVENTION_WEBGL);
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; this.renderer.autoClear = false; this.renderer.sortObjects = true;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(60, 1, .3, 700); this.U = U;
    U.uSwatch.value = makeSwatchTexture(); setHour('dawn');
    this.quality = o.quality ?? 2;                    // drawing pixels per CSS pixel (adaptive in main.js)
    this.look = { line: 1, wobble: .35, offset: .8, grain: 1, vignette: 1, bloom: 1, horizon: .5, desat: 0, aberr: 0 };
    this._quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))); this._quad.frustumCulled = false;
    this._qs = new THREE.Scene(); this._qs.add(this._quad); this._qc = new THREE.Camera();
    const t = () => ({ value: null }), n = x => ({ value: x }), v2 = () => ({ value: new THREE.Vector2() });
    this.mDown = pass(`uniform sampler2D tCol; uniform vec2 uPx; void main(){ vec3 s = vec3(0.); for(int y=0;y<2;y++) for(int x=0;x<2;x++){ vec4 c = texture(tCol, vUv + (vec2(x,y)*2.-1.)*uPx); s += c.rgb * c.a; } o = vec4(s*.25, 1.); }`, { tCol: t(), uPx: v2() });
    this.mBlur = pass(`uniform sampler2D tCol; uniform vec2 uDir; void main(){ vec3 s = texture(tCol, vUv).rgb * .227; s += (texture(tCol, vUv+uDir*1.385).rgb + texture(tCol, vUv-uDir*1.385).rgb) * .316; s += (texture(tCol, vUv+uDir*3.23).rgb + texture(tCol, vUv-uDir*3.23).rgb) * .0703; o = vec4(s, 1.); }`, { tCol: t(), uDir: v2() });
    this.mFinal = pass(FINAL, { tCol: t(), tGeo: t(), tGlow: t(), uPx: v2(), uRes: v2(), uLine: n(1), uWobble: n(.35), uOffset: { value: new THREE.Vector2(.8, .5) }, uGrainA: n(1), uVig: n(1), uBloom: n(1), uHorizon: n(.5), uDesat: n(0), uNear: U.uNear, uTime: U.uTime, uInk: U.uInk, uSkyLow: U.uSkyLow, uNight: U.uNight, uWet: U.uWet, uFogNear: U.uFogNear, uFogDen: U.uFogDen, uFade: n(0), uFadeCol: { value: new THREE.Vector3(1, .95, .85) }, uIris: n(2), uIrisAt: { value: new THREE.Vector2(.5, .45) } });
    this.resize();
  }
  /** Fit to the canvas's CSS size. Call on window resize or after changing .quality. */
  resize(w = this.canvas.clientWidth || innerWidth || 390, h = this.canvas.clientHeight || innerHeight || 780) {
    this.w = w; this.h = h; const q = this.quality, W = Math.max(2, Math.round(w * q)), H = Math.max(2, Math.round(h * q));
    this.renderer.setPixelRatio(1); this.renderer.setSize(W, H, false);
    this.rt?.dispose(); this.g0?.dispose(); this.g1?.dispose();
    this.rt = new THREE.WebGLRenderTarget(W, H, { count: 2, depthBuffer: true, stencilBuffer: true, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    this.rt.textures[1].minFilter = this.rt.textures[1].magFilter = THREE.NearestFilter;
    const gw = Math.max(2, W >> 2), gh = Math.max(2, H >> 2), go = { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.g0 = new THREE.WebGLRenderTarget(gw, gh, go); this.g1 = new THREE.WebGLRenderTarget(gw, gh, go);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }
  get portrait() { return this.w / this.h < 1; }
  _draw(mat, target) { this._quad.material = mat; this.renderer.setRenderTarget(target); this.renderer.render(this._qs, this._qc); }
  render() {
    const r = this.renderer, L = this.look, F = this.mFinal.uniforms, W = this.rt.width, H = this.rt.height;
    r.setRenderTarget(this.rt); r.setClearColor(0x000000, 0); r.clear(true, true, true); r.render(this.scene, this.camera);
    this.cost = r.info.render.calls * 1e7 + r.info.render.triangles;                // for the test tools
    if (L.bloom > .01) {
      this.mDown.uniforms.tCol.value = this.rt.textures[0]; this.mDown.uniforms.uPx.value.set(1 / W, 1 / H); this._draw(this.mDown, this.g0);
      for (let i = 0; i < 2; i++) { const k = i ? 2.4 : 1; this.mBlur.uniforms.tCol.value = this.g0.texture; this.mBlur.uniforms.uDir.value.set(k / this.g0.width, 0); this._draw(this.mBlur, this.g1); this.mBlur.uniforms.tCol.value = this.g1.texture; this.mBlur.uniforms.uDir.value.set(0, k / this.g0.height); this._draw(this.mBlur, this.g0); }
    }
    F.tCol.value = this.rt.textures[0]; F.tGeo.value = this.rt.textures[1]; F.tGlow.value = this.g0.texture;
    F.uPx.value.set(1 / W, 1 / H); F.uRes.value.set(W, H); const px = Math.max(1, Math.min(W, H) / 780 * 1.25);
    F.uLine.value = L.line * px; F.uWobble.value = L.wobble * px; F.uOffset.value.set(L.offset * px, L.offset * px * .6); F.uGrainA.value = L.grain; F.uVig.value = L.vignette; F.uBloom.value = L.bloom; F.uDesat.value = L.desat;
    // where the street's vanishing line sits on screen (for wet reflections)
    const v = new THREE.Vector3(this.camera.position.x, this.camera.position.y, this.camera.position.z - 400).project(this.camera); F.uHorizon.value = v.y * .5 + .5;
    this._draw(this.mFinal, null);
  }
}

const FINAL = /* glsl */`
uniform sampler2D tCol, tGeo, tGlow;
uniform vec2 uPx, uRes, uOffset, uIrisAt;
uniform float uLine, uWobble, uGrainA, uVig, uBloom, uHorizon, uDesat, uNear, uTime, uNight, uWet, uFogNear, uFogDen, uFade, uIris;
uniform vec3 uInk, uSkyLow, uFadeCol;
float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h12(i), h12(i+vec2(1,0)), f.x), mix(h12(i+vec2(0,1)), h12(i+vec2(1,1)), f.x), f.y); }
float iz(vec4 g){ return (g.b * 255. + g.a) / 255.; }
bool bit(float f, float b){ return mod(floor(f * 255. / b + .01), 2.) > .5; }

void main(){
  vec2 uv = vUv;
  // a pen is never quite steady: nudge where the lines are read, redrawn eight times a second
  float boil = floor(uTime * 8.);
  vec2 wob = (vec2(vn(uv * uRes / uLine * .035 + boil * 7.1), vn(uv * uRes / uLine * .035 + 31.7 + boil * 3.7)) - .5) * 2. * uWobble;
  vec2 lv = uv + wob * uPx;
  vec4 g = texture(tGeo, lv); float z0 = iz(g), id0 = g.r; bool bold0 = bit(g.g, 128.), quiet0 = bit(g.g, 32.);

  float thin = 0., sil = 0., bold = 0., near = z0; bool quiet = quiet0;
  vec2 r = uPx * uLine * .62; vec4 a, b; float za, zb;
  a = texture(tGeo, lv + vec2(r.x, 0.)); b = texture(tGeo, lv - vec2(r.x, 0.)); za = iz(a); zb = iz(b);
  thin = max(thin, max(step(.002, abs(a.r - id0)), step(.002, abs(b.r - id0)))); sil = max(sil, abs(za + zb - 2. * z0) / max(z0, 1e-4)); near = max(near, max(za, zb)); quiet = quiet && bit(a.g, 32.) && bit(b.g, 32.);
  a = texture(tGeo, lv + vec2(0., r.y)); b = texture(tGeo, lv - vec2(0., r.y)); za = iz(a); zb = iz(b);
  thin = max(thin, max(step(.002, abs(a.r - id0)), step(.002, abs(b.r - id0)))); sil = max(sil, abs(za + zb - 2. * z0) / max(z0, 1e-4)); near = max(near, max(za, zb)); quiet = quiet && bit(a.g, 32.) && bit(b.g, 32.);
  // heavier contour around things that matter (runner, obstacles, pickups)
  vec2 R = uPx * uLine * 1.75;
  for (int i = 0; i < 4; i++) {
    vec2 d = i == 0 ? vec2(.7,.7) : i == 1 ? vec2(-.7,.7) : i == 2 ? vec2(.7,-.7) : vec2(-.7,-.7);
    vec4 c = texture(tGeo, lv + d * R); float zc = iz(c); bool bc = bit(c.g, 128.);
    if (bc != bold0) { bool front = bc ? zc > z0 : z0 > zc; if (front) { bold = 1.; near = max(near, zc); } }
  }
  float dist = uNear / max(near, 1e-4);
  float fine = thin * (1. - smoothstep(14., 58., dist)) * .8;
  float edge = smoothstep(.10, .22, sil) * (1. - smoothstep(40., 170., dist) * .75);
  float line = clamp(max(max(fine, edge), bold * (1. - smoothstep(70., 150., dist) * .5)), 0., 1.);
  if (quiet) line = 0.;

  // colour is printed slightly off the lines
  vec3 col = texture(tCol, uv + uOffset * uPx).rgb;
  // wet street: mirror the picture about the vanishing line
  if (uWet > .01 && bit(g.g, 64.)) {
    float dy = uHorizon - uv.y; vec2 rp = vec2(uv.x, uHorizon + dy * 1.06);
    rp.x += (vn(vec2(uv.x * 60., dy * 260. / (dy + .12) + uTime * 1.5)) - .5) * .018 * (1. + dy * 5.); rp.y = min(rp.y + (vn(uv * vec2(24., 90.) + uTime) - .5) * .02, .995);
    vec3 m = texture(tCol, rp).rgb + texture(tGlow, rp).rgb * 1.3; float fres = mix(.75, .22, smoothstep(0., .42, dy));
    col = mix(col, m, uWet * fres);
  }
  vec3 glow = texture(tGlow, uv).rgb;
  col += glow * uBloom * (.35 + .9 * uNight);
  float air = 1. - exp(-pow(max(dist - uFogNear, 0.) * uFogDen, 1.35));
  vec3 ink = mix(uInk, col * .55, clamp(air * .9, 0., 1.));
  col = mix(col, ink, line * mix(.94, .5, clamp(air, 0., 1.)));

  // paper
  float gr = h12(floor(uv * uRes / max(1., uLine * .8)) + 3.1), fib = vn(uv * uRes / uLine * vec2(.5, .09)) - .5;
  col *= 1. + ((gr - .5) * .055 + fib * .022) * uGrainA;
  vec2 q = uv - .5; q.x *= min(uRes.x / uRes.y, 1.); col *= 1. - dot(q, q) * .42 * uVig;
  col = mix(vec3(dot(col, vec3(.3, .59, .11))), col, 1. - uDesat);
  float asp = uRes.x / uRes.y; float ir = length((uv - uIrisAt) * vec2(asp, 1.)); col = mix(uFadeCol, col, smoothstep(uIris, uIris - .004, ir));
  col = mix(col, uFadeCol, uFade);
  o = vec4(clamp(col, 0., 1.), 1.);
}`;
