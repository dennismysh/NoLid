// How walls are painted. Nothing here is geometry: windows, sashes, sills, shutters, bricks and quoins are
// colours and line ids worked out per pixel from "how far along the wall, how far up".
//
// Everything asks first how many drawing pixels it would cover:
//   wide enough  → it gets its own line id, and the composite pass inks round it
//   a bit narrow → a soft pen line is mixed into the paint instead
//   too narrow   → only its colour is left, averaged over the pixel, so far walls go calm instead of black
//
// iArt: x arch (0 flat, 1 round, 2 shallow) · y surround (0 sill only, 1 frame, 2 lintel, 3 hood, 4 toothed stone)
//       z panes: across + 8 × down (+ 64: a transom at three quarters) · w ART flags
// iPal: wall, trim, accent (shutters, sashes of some), roof
import { cityInk, PART, DEPTH } from './mason.js';

export const ART = { SHUTTERS: 1, BOXES: 2, BELTS: 4, QUOINS: 8, BRICK: 16, PIERS: 32, NOBLE: 64, ENDWIN: 128, IVY: 256, DARKSASH: 512, ODD: 1024, BANDED: 2048, FEWWIN: 4096, SMALLTOP: 8192 };
/** Uniforms every city material shares. uS: metres run, so that patterns seen in the mirror of a window stay put. */
export const CITY = { uS: { value: 0 } };

export const TOOLS = /* glsl */`
uniform float uS;
vec3 rgb(float v){ return vec3(floor(v / 65536.), mod(floor(v / 256.), 256.), mod(v, 256.)) / 255.; }
float strip(float x, float h, float px){ return clamp((h - abs(x)) / px + .5, 0., min(1., 2. * h / px)); }   // how much of a pixel a stripe of half width h covers
float fill(float d, float px){ return clamp(.5 - d / px, 0., 1.); }                                            // the same for a shape, from its signed distance
float litBy(vec3 n){ return smoothstep(-.02, .10, dot(n, uKeyDir) - .02); }
vec3 raw(vec3 c, vec3 n){ return c / mix(uShade, uLight, litBy(n)); }                                          // paint that comes out as c in sun and in shade alike

// What a pane of glass shows by day: the sky, or low down the houses across the street.
vec3 mirrored(vec3 n, vec3 V, vec2 tilt){
  vec3 r = reflect(-V, n); r.xy += tilt; float across = 13. / max(abs(r.x), .05), hit = vWorld.y + r.y * across, at = uS - vWorld.z - r.z * across;
  vec3 sky = airColor(normalize(vec3(r.x, max(r.y, .02), r.z))); sky = mix(sky, uSkyTop, .30) * vec3(.80, .83, .90);
  float house = step(.5, abs(n.x)) * step(hit, 11. + 11. * h11(floor(at / 8.) + 3.));
  return mix(sky, mix(uShade * .60, uSkyTop * .55, .45), house * .72);
}
// Lamplight, never twice the same.
vec3 lamplight(float k){ vec3 c = mix(uLamp, vec3(1., .86, .62), fract(k * 7.3)); c = mix(c, vec3(1., .62, .36), step(.72, fract(k * 13.7)) * .55); return c * (.74 + .16 * fract(k * 5.1)); }
`;

const WALL = /* glsl */`
bool has(int b){ return (int(vArt.w + .5) & b) != 0; }

// Signed distance to a window opening (x) and how much of it one drawing pixel spans (y).
vec2 opening(vec2 q, float hw, float y0, float y1, int arch, vec2 px){
  vec2 r = vec2(abs(q.x) - hw, px.x);
  if (arch > 0) { float R = arch == 1 ? hw : hw * 1.4, yc = y1 - R; if (q.y > yc) { vec2 v = vec2(q.x, q.y - yc); float l = length(v), c = l - R; if (arch == 1 || c > r.x) r = vec2(c, dot(abs(v) / max(l, .001), px)); } }
  else if (q.y - y1 > r.x) r = vec2(q.y - y1, px.y);
  if (y0 - q.y > r.x) r = vec2(y0 - q.y, px.y);
  return r;
}

// One window. q: metres from its centre line and from the floor of its storey. cell: which window. sun: which side the light comes from.
void window(inout Surf s, vec2 q, float hw, float y0, float y1, float bayW, vec2 px, vec2 cell, float B, float sun, vec3 V){
  int arch = int(vArt.x + .5), sur = int(vArt.y + .5), panes = int(vArt.z + .5);
  float key = h12(cell + vInst.x * 91.), kit = h12(cell * 1.7 + vInst.x * 37. + 5.);
  vec3 trim = rgb(vPal.y), acc = rgb(vPal.z);
  float wide = 2. * hw / px.x, lined = step(9., wide), fine = step(18., wide), blur = smoothstep(.30, .60, px.x / bayW);
  vec2 o = opening(q, hw, y0, y1, arch, px);
  float ax = abs(q.x);

  if (has(1) && arch == 0) {                                                              // shutters
    float sw = min(hw * .82, bayW * .5 - hw - .06), sx = ax - hw - .05 - sw * .5, m = strip(sx, sw * .5, px.x) * strip(q.y - (y0 + y1) * .5, (y1 - y0) * .5 + .04, px.y);
    float slat = strip(fract(q.y / .13) * .13 - .065, .02, px.y) * step(abs(sx), sw * .5 - .07) * (1. - smoothstep(.03, .07, px.y));
    s.col = mix(s.col, acc * (1. - .22 * slat), m * (1. - blur)); if (m > .5 && lined > .5) s.id = B + 12.;
  }
  // what frames it
  float m = strip(q.y - y0 + .07, .07, px.y) * strip(q.x, hw + .13, px.x);
  if (sur == 1) m = max(m, fill(o.x - .15, o.y));
  else if (sur == 4) m = max(m, fill(o.x - mix(.12, .27, step(.5, fract(q.y / .66))), o.y));
  else if (sur >= 2) {
    if (arch > 0) m = max(m, fill(o.x - .2, o.y) * step(y1 - hw * (arch == 1 ? 1. : .7), q.y));
    else m = max(m, strip(q.y - y1 - .13, .13, px.y) * strip(q.x, hw + .15, px.x));
    if (sur == 3 && arch == 0) m = max(m, strip(q.y - y1 - .33, .07, px.y) * strip(q.x, hw + .27, px.x));
  }
  m *= 1. - blur; s.col = mix(s.col, trim, m); if (m > .5 && fine > .5) s.id = B + 4.;

  float in_ = mix(fill(o.x, o.y), 2. * hw / bayW * fill(max(y0 - q.y, q.y - y1), px.y), blur);
  if (in_ > .003) {
    float t = clamp((q.y - y0) / (y1 - y0), 0., 1.), close = 1. - blur;
    vec3 c = raw(mirrored(s.n, V, vec2(0., (key - .5) * .10)), s.n);
    // cloth behind the glass
    vec3 cloth = mix(vec3(1., .95, .86), mix(acc, vec3(1., .8, .7), .5), step(.62, kit) * .55); float cv = 0.;
    if (key < .36) cv = smoothstep(-.5, .5, (ax - hw * (.34 + .22 * kit + .16 * (1. - t) * (1. - t))) / px.x);
    else if (key < .60) cv = smoothstep(-.5, .5, (t - (.35 + .5 * kit)) * (y1 - y0) / px.y);
    else if (key < .655) cv = 1.;
    // after dark some of them are at home
    float share = .37 * smoothstep(.10, .85, uNight), g = px.x * 2.6 > bayW ? (px.x * 1.3 > bayW ? 4. : 2.) : 1.;
    float who = g > 1. ? h12(vec2(floor(cell.x / g) + 31. * g, cell.y) + vInst.x * 37.) : kit, on = step(who, share);
    float tv = step(.9, fract(who * 53.)) * step(.3, uNight);
    vec3 lamp = mix(lamplight(who * 3.1 + key), vec3(.50, .68, 1.) * (.62 + .38 * vnoise(vec2(uTime * 7., key * 99.))), tv);
    lamp *= mix(.80, 1.06, smoothstep(0., 1., t)); lamp = mix(lamp, lamp * mix(vec3(1.), cloth, .8) * .86, cv * close);
    if (on > .5 && fine > .5 && key > .655 && key < .80) {                                 // somebody looking out
      vec2 f = q - vec2((kit * 40. - 7.) * hw * .05, y0); float body = min(length(f - vec2(0., .92)) - .135, max(length((f - vec2(0., .34)) * vec2(1., .62)) - .27, -f.y));
      lamp = mix(lamp, vec3(.30, .16, .24), fill(body, px.x));
    }
    c = mix(c, cloth * .93, cv * close * .82 * (1. - on));
    // the reveal throws its shade on the glass, from the side the light comes from
    float sh = 1. - fill(opening(q + vec2(sun * .10, .17), hw, y0 - .3, y1, arch, px).x, o.y); c *= 1. - .34 * sh * close; lamp *= 1. - .22 * sh * close;
    c = mix(c, lamp, on);
    // glazing bars
    vec3 bars = has(512) ? mix(acc, vec3(.25, .2, .32), .35) : mix(trim, vec3(1.), .25); int across = panes & 7, down = (panes >> 3) & 7; float L = 1. - fill(o.x + .075, o.y);
    if (across > 1) { float x = (q.x / hw * .5 + .5) * float(across); L = max(L, strip((fract(x + .5) - .5) * 2. * hw / float(across), .032, px.x)); }
    if (down > 1) { float y = t * float(down); L = max(L, strip((fract(y + .5) - .5) * (y1 - y0) / float(down), down == 2 ? .05 : .03, px.y)); }
    if ((panes & 64) != 0) L = max(L, strip(q.y - mix(y0, y1, .72), .05, px.y));
    L *= close; c = mix(c, bars * (1. - .22 * sh), L);
    s.col = mix(s.col, c, in_); s.emis = on * in_ * (1. - .75 * L) * .92;
    if (in_ > .5 && lined > .5) s.id = B + 8.;
  }
  // too narrow for a real line: a soft one
  float pen = strip(o.x, o.y * .55, o.y) * (1. - lined) * smoothstep(3.5, 8., wide) * .5; s.col = mix(s.col, uInk, pen);

  if (has(2) && kit > .66 && fine + lined > .5) {                                          // a flower box
    float w = hw + .10, tub = max(ax - w, abs(q.y - y0 + .06) - .13), bush = q.y - y0 - .06 - .17 * vnoise(vec2(q.x * 7. + key * 50., 1.)) - .08 * vnoise(vec2(q.x * 19., key * 9.)); bush = max(max(bush, y0 + .05 - q.y), ax - w - .03);
    if (bush < 0.) { vec2 g = floor(q * 13.); s.col = swatch(12., key * 3.1) * (.82 + .2 * h12(g)); if (h12(g + key) > .70) s.col = swatch(15., key * 5. + .1 * h12(g + 3.)); s.emis = 0.; s.id = B + 14.; }
    if (tub < 0.) { s.col = acc * .92; s.emis = 0.; s.id = B + 13.; }
  }
}

// A hint of brickwork, the way a pen gives it: a few bricks here and there, near the reader only.
vec3 bricks(vec3 c, vec2 q, vec2 px, float seed){
  float near = (1. - smoothstep(.028, .06, px.y)) * (1. - smoothstep(.07, .16, px.x)); if (near < .02) return c;
  float patch_ = vnoise(q * vec2(.40, .46) + seed * 61.); if (patch_ < .60) return c;
  vec2 b = q / vec2(.44, .165); float row = floor(b.y); b.x += .5 * mod(row, 2.); vec2 f = fract(b); float key = h12(vec2(floor(b.x), row) + seed * 17.);
  float e = max(strip((f.x - .5) * .44 - .22 * sign(f.x - .5), .022, px.x), strip((f.y - .5) * .165 - .0825 * sign(f.y - .5), .014, px.y));
  c *= 1. + (key - .5) * .10 * near * step(.63, patch_);
  return mix(c, c * vec3(.70, .62, .70), e * near * step(.34, key) * smoothstep(.60, .66, patch_));
}

// Ivy that has been left to it.
bool ivy(inout Surf s, vec2 q, float H, vec2 px, float seed, float B){
  float reach = vnoise(q * vec2(.32, .16) + seed * 40.) * .75 + vnoise(q * vec2(1.1, .8) + seed * 9.) * .3 + .10 * vnoise(q * 4.) + .75 * (1. - smoothstep(0., H * .95, q.y));
  if (reach < .86) return false;
  vec2 g = floor(q * vec2(5., 6.) + vec2(.5 * mod(floor(q.y * 6.), 2.), 0.)); float k = h12(g), near = 1. - smoothstep(.02, .06, px.y);
  s.col = swatch(12., seed * 3.7 + .13 * floor(k * 1.6)) * mix(.90, .78 + .30 * k, near); s.id = B + 20. + floor(k * 3.) * step(.72, k) * near; return true;
}

// A stretch of wall: U metres along it, y up. mode 0 street front, 1 end wall, 2 a panel one window wide.
void masonry(inout Surf s, float U, float W, float nb, vec2 px, int mode, vec3 V){
  float G = vFit.y, F = vFit.z, N = vFit.w, H = G + N * F, y = vLocal.y, seed = vInst.x, B = 1. + floor(seed * 197.), hw = vWin.y, bw = W / nb;
  vec3 wall = rgb(vPal.x), trim = rgb(vPal.y);
  float sun = mode == 1 ? 1. : sign(vNrm.x + .001);                                        // the light comes from ahead: that is this way along the wall
  s.id = B; s.col = wall * mix(.95, 1.03, clamp(y / H, 0., 1.));
  if (has(16)) s.col = bricks(s.col, vec2(U, y), px, seed);
  if (mode == 1 && has(256) && ivy(s, vec2(U, y), H, px, seed, B)) return;
  float eaves = floor(vInst.w / 10.) * .1;                                                 // shade under the cornice
  if (y > H - eaves * .8 && mode != 1) { s.shade = 1.; s.col *= .93; }
  if (y < G) { if (has(2048)) { float r = fract(y / .52); s.col = mix(trim, wall, .35); s.col *= 1. - .25 * strip((r - .5) * .52 - .26 * sign(r - .5), .03, px.y); s.id = B + 1.; } return; }

  float f = floor((y - G) / F), v = y - G - f * F, cu = U / bw, c = floor(cu), x = (fract(cu) - .5) * bw;
  if (has(8) && mode != 2) {                                                               // corner stones
    float e = min(U, W - U), tall = step(.5, fract(y / .96)), w = mix(.36, .60, tall); if (e < w && mode == 0 || U < w && mode == 1) { s.col = trim; if (px.x < .10) s.id = B + 2. + tall; }
  }
  if (has(32) && mode == 0) {                                                              // piers between the bays
    float p = bw * .5 - hw - .10, m = strip(bw * .5 - abs(x), p, px.x) * (1. - smoothstep(.35, .7, px.x / bw)); s.col = mix(s.col, trim, m); if (m > .5 && px.x < .12) s.id = B + 5.;
    float cap = strip(v - (vWin.w - hw * step(.5, vArt.x) * .9), .10, px.y) * m; s.col = mix(s.col, trim * .88, cap);
  }
  if (has(4) && f > 0.) { float m = fill(v - .24, px.y); s.col = mix(s.col, trim, m); if (m > .5) s.id = B + 3.; float u = strip(v + .0, .05, px.y); s.col = mix(s.col, trim * .7, u * .6); }
  if (mode == 2) hw = min(hw * 1.15, bw * .5 - .17);
  float y0 = vWin.z, y1 = vWin.w; if (has(64) && f < .5) { y1 += .22; y0 -= .20; } if (has(8192) && f > N - 1.5) { y0 += .25; y1 -= .15; }
  if (mode == 1 && !has(128)) { if (!has(4096) || h12(vec2(c, f) + seed * 71.) > .24) return; hw = .40; y0 = 1.1; y1 = 2.2; }
  window(s, vec2(x, v), hw, y0, y1, bw, px, vec2(c + 20. * float(mode), f), B, sun, V);
}
`;

// Roofs, trims and metal: the plainer parts of a model.
export const PARTS_PLAIN = (extra = '') => /* glsl */`
bool plainPart(inout Surf s, int part, vec3 dl, vec2 du, vec3 V){
  float seed = vInst.x; vec3 paint = vCol; float B = 1. + floor(seed * 197.) + vFid * 7.;
  if (part == ${PART.ROOF}) { s.col = mix(rgb(vPal.w), vec3(.62, .56, .68), .5); return true; }
  if (part == ${PART.WALL}) { s.col = rgb(vPal.x) * paint; s.id = B; return true; }
  if (part == ${PART.TRIM}) { s.col = rgb(vPal.y) * paint; s.id = B; return true; }
  if (part == ${PART.ACCENT}) { s.col = rgb(vPal.z) * paint; s.id = B; return true; }
  if (part == ${PART.ROOFING}) { s.col = rgb(vPal.w) * paint; s.id = B; return true; }
  if (part == ${PART.IRON}) { s.col = vec3(.27, .24, .38); s.id = B; return true; }
  if (part == ${PART.CORNICE}) {                                                            // a frieze with brackets: x runs along the building
    s.col = rgb(vPal.y) * paint; s.id = B; bool front = abs(vNrm.x) > .5; float u = front ? vLocal.x : vLocal.z, pu = front ? dl.x : dl.z, m = strip(fract(u / .62) * .62 - .31, .10, pu) * (1. - smoothstep(.10, .22, pu));
    s.col *= 1. - .20 * m; if (m > .5 && pu < .05) s.id = B + 3.; return true;
  }
  if (part == ${PART.TILES}) {                                                              // slates and tiles, in courses
    vec3 c = rgb(vPal.w); float row = floor(vUv.y / .34), near = 1. - smoothstep(.05, .11, max(du.y, dl.y)); vec2 f = vec2(fract(vUv.x / .42 + .5 * mod(row, 2.)), fract(vUv.y / .34));
    float key = h12(vec2(floor(vUv.x / .42 + .5 * mod(row, 2.)), row) + seed * 9.); c *= 1. + (key - .5) * .13 * near;
    c *= 1. - .30 * near * strip(f.y * .34 - .02, .03, du.y); s.col = c; s.id = B; return true;
  }
  if (part == ${PART.RAILING}) {                                                            // bars with the wall showing between them
    bool front = abs(vNrm.x) > .5; float u = front ? vLocal.x : vLocal.z, pu = front ? dl.x : dl.z, bar = strip(fract(u / .17) * .17 - .085, .02, pu), y = vUv.y;
    bar = max(bar, max(strip(y - .97, .05, du.y), strip(y - .1, .03, du.y))); s.col = mix(rgb(vPal.x) * .80, vec3(.27, .24, .38), max(bar, .12)); s.id = B; return true;
  }
  if (part == ${PART.WOOD}) {                                                               // staves and hoops
    float k = strip((fract(vUv.x * 18.) - .5) / 18. * 7.5, .03, du.x * 7.5); s.col = paint * (1. - .25 * (1. - k) * 0. ) * (1. - .28 * strip((fract(vUv.x * 18.) - .5) / 18. * 7.5 - .2, .03, du.x * 7.5)); if (vNrm.y < .5 && abs(fract(vUv.y * 3.) - .5) < .09) { s.col = vec3(.36, .30, .44); } s.id = B; return true;
  }
  ${extra}
  return false;
}
`;

const ATTIC = /* glsl */`
  if (part == ${PART.DORMER}) { s.col = rgb(vPal.y); s.id = B; window(s, vUv, .34, .22, 1.42, 1.3, du, vec2(floor(vLocal.x * 2.) + 50., 9.), B, sign(vNrm.x + .001), V); return true; }
  if (part == ${PART.GABLE}) {                                                              // the wall goes on into the gable, with an attic window
    float B1 = 1. + floor(seed * 197.), h = vLocal.y - vFit.y - vFit.z * vFit.w; s.col = rgb(vPal.x) * 1.03; s.id = B1; if (has(16)) s.col = bricks(s.col, vec2(vLocal.x, vLocal.y), dl.xy, seed);
    float w = min(.44, vFit.x * .11); window(s, vec2(vLocal.x, h), w, .35, 1.75, 2.2, dl.xy, vec2(77., 3.), B1, sign(vNrm.x + .001), V); return true;
  }`;

/** Houses of brick, stone and plaster. */
export const masonryInk = () => cityInk({
  name: 'masonry', uniforms: CITY, fdecl: TOOLS + WALL + PARTS_PLAIN(ATTIC), surface: /* glsl */`
  int part = int(vPart + .5); vec3 dl = fwidth(vLocal) + 1e-4; vec2 du = fwidth(vUv) + 1e-4;
  if (part == ${PART.FRONT}) { float q = vUv.x, W = vFit.x - 2. * q; masonry(s, vLocal.x + W * .5, W, q > .1 ? max(1., floor(W / vFit.x * vWin.x + .3)) : vWin.x, dl.xy, 0, V); }
  else if (part == ${PART.END}) { float D = ${DEPTH.toFixed(1)}, bw = vFit.x / vWin.x; masonry(s, -vLocal.z, D, max(1., floor(D / bw + .5)), dl.zy, 1, V); }
  else if (part == ${PART.PANEL}) masonry(s, vUv.x, vUv.y, max(1., floor(vUv.y / 2.1 + .35)), vec2(du.x, dl.y), 2, V);
  else plainPart(s, part, dl, du, V);
` });

const MODERN = /* glsl */`
// Offices and towers. iArt.x: 0 ribbon windows, 1 glass curtain, 2 deep square boxes.
void modern(inout Surf s, float U, float W, vec2 px, bool front, vec3 V){
  float G = vFit.y, F = vFit.z, N = vFit.w, H = G + N * F, y = vLocal.y, seed = vInst.x, B = 1. + floor(seed * 197.); int kind = int(vArt.x + .5);
  vec3 wall = rgb(vPal.x), trim = rgb(vPal.y), acc = rgb(vPal.z), second = rgb(vPal.w); float side = front ? 0. : 40.;
  s.id = B; s.col = wall; if (y < G) return;
  float f = floor((y - G) / F), v = y - G - f * F, bw = W / max(1., floor(W / vWin.x + .5)), cu = U / bw, c = floor(cu), x = (fract(cu) - .5) * bw, blur = smoothstep(.3, .6, px.x / bw);
  float key = h12(vec2(c + side, f) + seed * 83.), row = h12(vec2(f, seed * 60.)), share = .30 * smoothstep(.10, .85, uNight), g = px.x * 2.4 > bw ? 3. : 1., who = h12(vec2(floor(c / g) + side, f) * 1.3 + seed * 29.);
  float on = step(mix(who, row, .5), share + .08 * uNight); vec3 lamp = mix(vec3(1., .90, .70), lamplight(who), .45) * (.84 + .16 * row);
  if (kind == 1) {                                                                           // panes, each hung a hair out of true, so each has its own piece of sky
    float half_ = F * .5, r = floor((y - G) / half_), pane = h12(vec2(c + side, r) + seed * 31.); vec2 t = (h22(vec2(c + side, r) + seed * 7.) - .5) * vec2(.05, .16) * (1. - blur);
    vec3 glass = mix(mirrored(s.n, V, t), second, .20) * (.94 + .10 * pane); float low = 1. - step(.42, v / F);
    glass = mix(glass, glass * .84, low); vec3 col = raw(glass, s.n);
    float lit = on * (1. - low); col = mix(col, lamp, lit * .9); s.emis = lit * .85;
    float L = max(strip(bw * .5 - abs(x), .045, px.x) * (1. - blur * .5), strip(min(v, F - v), .10, px.y)); L = max(L, .7 * strip(v - F * .42, .04, px.y));
    s.col = mix(col, trim, L * .85); s.emis *= 1. - L; if (min(v, F - v) < .10 && px.y < .06) s.id = B + 3.;
    if (lit > .5 && px.x < .09) s.id = B + 7.;
  } else if (kind == 2) {                                                                    // concrete boxes with a coloured back
    vec2 h = vec2(bw * .5 - .16, F * .5 - .18), q = vec2(x, v - F * .5), sunk = q + vec2(sign(vNrm.x + .001) * (front ? 1. : 0.) * .28, .34); float in_ = strip(q.x, h.x, px.x) * strip(q.y, h.y, px.y) * (1. - blur * .3);
    float deep = 1. - step(abs(sunk.x), h.x) * step(sunk.y, h.y); vec3 back = mix(mix(wall, acc, .75), second, step(.6, key)); float win = strip(q.x + .0, h.x - .10, px.x) * strip(q.y - .30, h.y - .42, px.y);
    vec3 glass = raw(mirrored(s.n, V, vec2(0., (key - .5) * .1)), s.n), blind_ = vec3(1., .95, .85); float bl = step(key, .45) * step(h.y * (.1 + key), q.y); glass = mix(glass, blind_ * .9, bl * .8); glass = mix(glass, lamp, on);
    vec3 col = mix(back, glass, win); col *= 1. - .30 * deep; col = mix(col, trim * .95, strip(q.x, .035, px.x) * win); s.col = mix(wall, col, in_); s.emis = on * win * in_ * .9;
    if (in_ > .5 && px.x < .13) s.id = B + 5. + step(.5, win) * step(px.x, .07);
  } else {                                                                                   // ribbons
    float lo = vWin.z, hi = vWin.w, band = strip(v - (lo + hi) * .5, (hi - lo) * .5, px.y), t = (v - lo) / (hi - lo);
    vec3 panel = mix(wall, mix(acc, second, step(.5, h12(vec2(c * 1.7 + side, f) + seed))), step(.62, h12(vec2(c + side, f * 3.1) + seed * 5.)) * .85); panel = mix(panel, wall, blur);
    s.col = mix(wall, panel, strip(v - lo * .5, lo * .5 - .06, px.y) * strip(x, bw * .5 - .05, px.x));
    vec3 glass = raw(mirrored(s.n, V, vec2(0., (key - .5) * .05)), s.n); float bl = step(1. - .75 * fract(key * 7.) * step(.35, key), t); glass = mix(glass, vec3(1., .95, .86) * .92, bl * .85 * (1. - blur)); glass = mix(glass, lamp * mix(1., .9, bl), on);
    float under = step(hi - .22, v); glass *= 1. - .25 * under; glass = mix(glass, trim, strip(bw * .5 - abs(x), .04, px.x) * (1. - blur));
    s.col = mix(s.col, glass, band); s.emis = on * band * .9; if (band > .5 && px.y < .09) s.id = B + 6.;
  }
}
`;
const SHOW = /* glsl */`
// A picture house. The ground floor is all doors and posters.
void cinema(inout Surf s, float x, float y, vec2 px, vec3 V){
  float G = vFit.y, H = G + vFit.z * vFit.w, W = vFit.x, seed = vInst.x, B = 1. + floor(seed * 197.), ax = abs(x); vec3 wall = rgb(vPal.x), trim = rgb(vPal.y), acc = rgb(vPal.z);
  s.id = B; s.col = wall * mix(.96, 1.03, y / H);
  if (y < G) {
    s.col = acc * .82; s.id = B + 1.;
    if (ax < 3.2 && y < 2.5) { float c = floor(x / .8), d = (fract(x / .8) - .5) * .8; s.col = mix(vec3(1., .86, .58), vec3(.98, .70, .42), .3 + .3 * step(y, 1.1)); s.emis = 1.18; s.id = B + 2. + mod(c, 2.);
      if (abs(d) > .34 || y < .22 || y > 2.35) { s.col = trim * .92; s.emis = 0.; s.id = B + 5.; } if (abs(abs(d) - .22) < .025 && abs(y - 1.15) < .22) { s.col = vec3(.85, .62, .28); } }
    else if (ax > 3.55 && ax < 5.35 && y > .7 && y < 3.0) {                                   // two posters: a moon and some hills, a figure and a door
      vec2 q = vec2(ax - 4.45, y - 1.85); float k = step(0., x); s.id = B + 7.; s.emis = 1.05; if (max(abs(q.x) - .74, abs(q.y) - .99) > 0.) { s.col = trim; s.emis = 0.; }
      else { s.col = mix(vec3(.20, .28, .46), vec3(.93, .42, .33), k); float moon = length(q - vec2(.15, .35)) - .30; s.col = mix(s.col, vec3(1., .90, .66), fill(moon, px.x)); if (q.y < -.30 + .16 * sin(q.x * 5. + k * 2.)) s.col = mix(vec3(.10, .16, .32), vec3(.45, .14, .28), k); if (q.y < -.72) s.col = vec3(1., .94, .82); if (q.y < -.80 && q.y > -.88 && abs(q.x) < .5) s.col = vec3(.3, .2, .35); }
    }
    return;
  }
  // flutes up the middle, three stripes round the sides, and a line of light that comes on with the evening
  if (ax < W * .30) { float u = strip(fract(x / .62) * .62 - .31, .07, px.x) * (1. - smoothstep(.12, .25, px.x)); s.col *= 1. - .13 * u; s.id = B; }
  else { float t = (y - H + 1.7) / .42; if (t > 0. && t < 3. && fract(t) < .5) { s.col = acc; if (px.y < .06) s.id = B + 3.; } vec2 q = vec2(ax - W * .40, y - G - 2.4); float port = length(q) - .62; if (port < .16) { s.col = trim; if (px.x < .09) s.id = B + 6.; } if (port < 0.) { s.col = raw(mirrored(s.n, V, vec2(0.)), s.n); float on = step(.4, uNight); s.col = mix(s.col, vec3(1., .72, .45), on); s.emis = on * .9; if (px.x < .12) s.id = B + 8.; } }
  float neon = strip(ax - W * .30, .05, px.x); s.col = mix(s.col, mix(trim, vec3(1., .52, .48), smoothstep(.2, .6, uNight)), neon); s.emis = max(s.emis, neon * uNight);
}
// The market hall: brick in two colours, iron arches, and glass up to the roof. G is the height of the springing line.
void market(inout Surf s, float x, float y, float W, vec2 px, vec3 V, bool front){
  float H = vFit.y + vFit.z * vFit.w, seed = vInst.x, B = 1. + floor(seed * 197.); vec3 wall = rgb(vPal.x), trim = rgb(vPal.y), acc = rgb(vPal.z);
  s.id = B; s.col = wall; float stripe = step(.62, fract(y / 1.05)); s.col = mix(wall, trim, stripe * .85); if (px.y < .06) s.id = B + stripe;
  float n = front ? 3. : 4., bw = W / n, c = floor(x / bw), q = (fract(x / bw) - .5) * bw, big = front && c == 1. ? 1. : 0., hw = min(bw * .5 - .55, 1.75) + big * .12, spring = 3.6 + big * .5, d = y > spring ? length(vec2(q, y - spring)) - hw : abs(q) - hw, fw = y > spring ? dot(abs(vec2(q, y - spring)) / max(length(vec2(q, y - spring)), .01), px) : px.x;
  if (d < .46 && y > spring) { float a = atan(q, y - spring), k = step(.5, fract(a * 2.2 + .25)); s.col = mix(trim, acc, k * .8); if (px.x < .09) s.id = B + 3. + k; }        // voussoirs
  else if (d < .22) { s.col = trim; if (px.x < .09) s.id = B + 5.; }
  if (d < .5 && y < .9 && d > 0.) { s.col = trim * .92; }
  float in_ = fill(d, fw);
  if (in_ > .01) {                                                                              // fan light above, stalls below
    vec3 inside = mix(vec3(.42, .32, .46), vec3(.62, .46, .50), smoothstep(0., 5., y)); float glow = smoothstep(.15, .7, uNight); vec3 c2 = inside;
    if (y > 2.6) { c2 = raw(mirrored(s.n, V, vec2(0.)), s.n); c2 = mix(c2, vec3(1., .80, .50), glow * .85); float a = atan(q, y - spring), r = length(vec2(q, y - spring)); float bar = y > spring ? max(strip((fract(a * 2.23) - .5) / 2.23 * r, .035, fw), strip(r - hw * .5, .035, fw)) : strip((fract(q / (hw * .667) + .5) - .5) * hw * .667, .035, px.x); bar = max(bar, strip(y - 2.66, .08, px.y)); c2 = mix(c2, mix(acc, vec3(.2, .2, .3), .4), bar); s.emis = glow * .8 * (1. - bar); s.id = B + 8.; }
    else { float cc = floor(q / .55 + c * 9.), k = h11(cc + seed * 40.); c2 = mix(inside, vec3(1., .78, .48), .35 + .5 * glow); s.emis = glow * .75; float top = .75 + .5 * k; if (y < top) { c2 = swatch(15., k); if (y < .62) c2 = vec3(.66, .46, .40); s.emis *= .3; } if (y > 1.9 && y < 2.45 && px.x < .2) { c2 = mix(swatch(8., floor(q / .4 + 20.) * .37), vec3(1., .95, .86), step(.5, fract(q / .4))); s.emis *= .5; } s.id = B + 9.; }
    float sh = step(-.16, d); c2 *= 1. - .3 * sh; s.col = mix(s.col, c2, in_);
  }
  if (abs(y - H + .5) < .16) { s.col = trim; if (px.y < .06) s.id = B + 11.; }
}
bool bulbs(inout Surf s, vec2 uv, vec2 px, float B){                                             // chasers round a sign: one in three, a step on every half beat
  s.col = rgb(vPal.z); s.id = B; float i = floor(uv.x / .30), r = length(vec2(fract(uv.x / .30) * .30 - .15, uv.y - .11)), on = step(mod(i - floor(uBeat * 2.), 3.), .5), near = 1. - smoothstep(.05, .12, px.x), b = mix(.35, fill(r - .075, px.x), near); on = mix(.4, on, near);
  s.col = mix(s.col, mix(vec3(1., .84, .58), vec3(1., .97, .82), on), b); s.emis = b * mix(1.12, 1.85, on); return true;
}
`;

/** Offices and glass towers. */
export const modernInk = () => cityInk({
  name: 'modern', uniforms: CITY, fdecl: TOOLS + MODERN + PARTS_PLAIN(), surface: /* glsl */`
  int part = int(vPart + .5); vec3 dl = fwidth(vLocal) + 1e-4; vec2 du = fwidth(vUv) + 1e-4;
  if (part == ${PART.FRONT}) { float W = vFit.x - 2. * vUv.x; modern(s, vLocal.x + W * .5, W, dl.xy, true, V); }
  else if (part == ${PART.END}) modern(s, -vLocal.z, ${DEPTH.toFixed(1)}, dl.zy, false, V);
  else if (part == ${PART.GLASS}) { s.col = raw(mix(mirrored(s.n, V, vec2(0.)), rgb(vPal.w), .2), s.n); s.id = 1. + floor(vInst.x * 197.) + vFid * 7.; }
  else plainPart(s, part, dl, du, V);
` });
/** The two showpieces: picture house and market hall (iArt.x 0 and 1). */
export const showInk = () => cityInk({
  name: 'show', uniforms: CITY, fdecl: TOOLS + SHOW + PARTS_PLAIN(), surface: /* glsl */`
  int part = int(vPart + .5); vec3 dl = fwidth(vLocal) + 1e-4; vec2 du = fwidth(vUv) + 1e-4; bool hall = vArt.x > .5;
  if (part == ${PART.FRONT}) { if (hall) market(s, vLocal.x + vFit.x * .5, vLocal.y, vFit.x, dl.xy, V, true); else cinema(s, vLocal.x, vLocal.y, dl.xy, V); }
  else if (part == ${PART.END}) { if (hall) market(s, -vLocal.z, vLocal.y, ${DEPTH.toFixed(1)}, dl.zy, V, false); else { s.col = rgb(vPal.x) * .97; s.id = 1. + floor(vInst.x * 197.); } }
  else if (part == ${PART.BULBS}) bulbs(s, vUv, du, 1. + floor(vInst.x * 197.) + vFid);
  else plainPart(s, part, dl, du, V);
` });
