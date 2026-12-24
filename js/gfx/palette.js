// Colour. Two parts: the swatch sheet (what things are painted with) and the hours (how the light falls on them).
import * as THREE from '../../vendor/three.min.js';
import { U } from './material.js';

// ---- swatch sheet: one row per SLOT in kit.js, 16 colours each (short rows repeat) ------------------------
export const SWATCH = [
  ['#ffffff'],
  /* SKIN     */ ['#f7d5bb', '#efc3a2', '#dfa67f', '#c98b64', '#aa6d49', '#885237', '#6b3e2b', '#f9dfcb'],
  /* TOP      */ ['#e8604c', '#f2a541', '#f7d774', '#5fa8a0', '#2f6f8f', '#7a6bb0', '#e58fa6', '#fff3dc', '#3d4a7a', '#b8d8c8', '#d94f70', '#f3f0e6', '#8ec3d8', '#c7553f', '#ffcf9c', '#6b8f5e'],
  /* BOTTOM   */ ['#3b3f68', '#59507a', '#2f4858', '#7a5c58', '#a7896f', '#4b4453', '#6d7fa3', '#8a4f58', '#d9c7a8', '#2d2f45'],
  /* HAIR     */ ['#2b2030', '#3d2a2a', '#5b3a2e', '#7c4f35', '#a5673f', '#d2a05a', '#e8c98c', '#b4b0b8', '#e6e2e0', '#7d3b3b', '#1f2438'],
  /* SHOE     */ ['#fff6e6', '#2d2a3f', '#d9543f', '#8a5a3c', '#f0b23c', '#3f6f9a'],
  /* BAG      */ ['#c9774a', '#3f5f73', '#e3b04b', '#8e4a5a', '#5b7f62', '#f1e3c4'],
  /* CAR      */ ['#e8604c', '#5fa8a0', '#f4efe2', '#3d5a8a', '#8ec3d8', '#dc8fa3', '#8aa07a', '#f0a24a', '#a392c8', '#c9ccd6'],
  /* AWNING   */ ['#e25a48', '#2f8f86', '#f2a541', '#d8577d', '#3f6fb0', '#7b5ea7', '#4f9d69', '#c84a3a'],
  /* WALL     */ ['#f2c6a8', '#e79f8b', '#f4deb0', '#b7d2c4', '#c6b6de', '#93b8cc', '#d98d70', '#fbeed6', '#e8b7c0', '#a8c0a0', '#d7a6b8', '#f0b487', '#9aa9d0', '#eccf9e', '#c98f84', '#dfe3d2'],
  /* TRIM     */ ['#fff6e4', '#f7e0c0', '#e9eef0', '#f3d5cf', '#dfe8d8', '#d8d2ec'],
  /* DOOR     */ ['#2f6f73', '#a83f4b', '#3d4a7a', '#d98b34', '#5c7a4e', '#6d4a7c'],
  /* LEAF     */ ['#7fae72', '#5f9a7a', '#a3bf6a', '#88b59a', '#c9c266', '#6fa58a', '#e0a24c', '#94b86c'],
  /* UMBRELLA */ ['#e8604c', '#f2c14e', '#2f8f86', '#3f6fb0', '#d8577d', '#fff3dc'],
  /* SIGN     */ ['#fff3dc', '#e8604c', '#2f6f73', '#f2c14e', '#3d4a7a', '#f0b8c0'],
  /* PARTY    */ ['#ff6b5e', '#ffc94d', '#4fc3b0', '#5a8fe0', '#e879b0', '#a58be8', '#fff3dc'],
];
export function makeSwatchTexture() {
  const px = new Uint8Array(16 * 16 * 4), c = new THREE.Color();
  for (let r = 0; r < 16; r++) for (let i = 0; i < 16; i++) { const row = SWATCH[r] || ['#ffffff']; c.set(row[i % row.length]); const k = (r * 16 + i) * 4; px[k] = c.r * 255; px[k + 1] = c.g * 255; px[k + 2] = c.b * 255; px[k + 3] = 255; }
  const t = new THREE.DataTexture(px, 16, 16, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
}

// ---- hours ------------------------------------------------------------------------------------------------
// An hour is one dominant colour, one support and one accent. What the names mean:
//   top mid low    the sky: overhead, at a third of the way up, at the end of the street. Fog uses them too.
//   light shade    multiply paint in the sun and out of it (gain brightens light)
//   disc sunCol    the sun or moon itself, and the colour it lends to the air and to rims
//   cloud under    the two flat tones of a cloud: turned to the light, turned away
//   sun moon       [azimuth°, height°]. Azimuth 0 is the end of the street, 90 right, 180 behind you, 270 left
//   heaps bands puffs lid   how much of each kind of cloud, 0..1; lid: a closed ceiling of rain cloud
//   shadow stars mist motes   strength 0..1 of cast shadows, stars, ground mist, dust in the light
const DOWN = [0, -40];
export const HOURS = {
  // rose sky, periwinkle shade, lemon sun
  dawn:   { top: '#6b83d6', mid: '#f2a3b6', low: '#ffd6a0', light: '#fff0d8', gain: 1.05, shade: '#ad98d8', ink: '#3a2148', lamp: '#ffd48f', disc: '#fffbd6', sunCol: '#ffdca0', cloud: '#ffd9cf', under: '#c78fc4', sun: [2, 8.5], moon: DOWN, night: .22, fog: .0105, rim: .75, glow: .36, size: .058, stars: .12, heaps: .15, bands: .8, puffs: .3, mist: .35, motes: .3 },
  // peach cream, powder blue, primrose
  early:  { top: '#4a98ea', mid: '#dcefe6', low: '#ffdcae', light: '#fff4d4', gain: 1.07, shade: '#a8a8e8', ink: '#33305f', lamp: '#ffe6b0', disc: '#fffdea', sunCol: '#ffedb0', cloud: '#fffaf0', under: '#c9cdec', sun: [12, 27], moon: DOWN, night: .04, fog: .0095, rim: .5, glow: .3, size: .05, heaps: .45, bands: .45, puffs: .6, motes: .2 },
  // sea green, cream, coral things
  day:    { top: '#2b97d2', mid: '#8fdde0', low: '#fff3c8', light: '#fffaf0', gain: 1.07, shade: '#9db4ea', ink: '#1f2b55', lamp: '#fff0c0', disc: '#fffff2', sunCol: '#fff4cc', cloud: '#fffdf4', under: '#b4dcec', sun: [58, 47], moon: DOWN, night: 0, fog: .0085, rim: .35, glow: .3, size: .045, heaps: .7, bands: .1, puffs: .5 },
  // cobalt, white, short shadows
  noon:   { top: '#1163c6', mid: '#52b1f0', low: '#d4f1f7', light: '#fffef6', gain: 1.1, shade: '#97b0f2', ink: '#18245a', lamp: '#fff6d8', disc: '#ffffff', sunCol: '#fffbe6', cloud: '#ffffff', under: '#b7d3f6', sun: [120, 57], moon: DOWN, night: 0, fog: .007, rim: .25, glow: .15, size: .04, heaps: 1, bands: 0, puffs: .25 },
  // peach and lilac: blue on its way to orange without going through grey
  late:   { top: '#a874cc', mid: '#fbb98c', low: '#ffe28e', light: '#ffecc0', gain: 1.08, shade: '#a890da', ink: '#40295c', lamp: '#ffe09a', disc: '#fffbdc', sunCol: '#ffe2a0', cloud: '#fff0cf', under: '#d98fb4', sun: [318, 38], moon: DOWN, night: .02, fog: .009, rim: .6, glow: .32, size: .052, heaps: .5, bands: .45, puffs: .5, motes: .5 },
  // amber, plum, a pale gold sun at the very end of the street
  gold:   { top: '#e2645c', mid: '#ff9f50', low: '#ffd06a', light: '#ffdfa8', gain: 1.09, shade: '#9e669c', ink: '#4a1634', lamp: '#ffd27a', disc: '#fffad0', sunCol: '#ffd07a', cloud: '#ffd98c', under: '#e67a62', sun: [360, 7], moon: DOWN, night: .1, fog: .0112, rim: .95, glow: .42, size: .053, heaps: .25, bands: .8, puffs: .5, motes: 1 },
  // vermilion, violet, the sun touching the street
  sunset: { top: '#6a3796', mid: '#ea4f66', low: '#ff9a48', light: '#ffc49e', gain: 1.04, shade: '#8058b2', ink: '#33103f', lamp: '#ffcb70', disc: '#ffee9c', sunCol: '#ffa650', cloud: '#ffae72', under: '#b23f7c', sun: [360, 1], moon: DOWN, night: .42, fog: .011, rim: .95, glow: .42, size: .056, stars: .05, heaps: .25, bands: .9, puffs: .35, motes: .5 },
  // orchid, indigo, the first lamps
  dusk:   { top: '#2c2977', mid: '#ae4390', low: '#ff8b7c', light: '#ecb6ca', gain: 1, shade: '#7660c0', ink: '#1a103c', lamp: '#ffc76b', disc: '#ffd9a0', sunCol: '#ff9a80', cloud: '#f4839a', under: '#67389a', sun: [360, -6], moon: [2, 10], night: .82, fog: .0105, rim: .7, glow: .5, size: .056, stars: .35, heaps: .2, bands: .75, puffs: .3 },
  // blue hour: ultramarine with one orchid line left at the bottom
  after:  { top: '#161c5a', mid: '#4945a6', low: '#d883c2', light: '#b9b4f3', gain: .97, shade: '#5d59b8', ink: '#0f0c34', lamp: '#ffc466', disc: '#fff0d8', sunCol: '#e6a6e0', cloud: '#9a68c2', under: '#33327e', sun: [360, -14], moon: [2, 14], night: .95, fog: .01, rim: .5, glow: .4, size: .05, stars: .8, heaps: .15, bands: .5, puffs: .3 },
  // Prussian blue, silver, marigold windows
  night:  { top: '#0a1340', mid: '#1e3f8e', low: '#5c99cc', light: '#a9bdf5', gain: .92, shade: '#5a5fae', ink: '#0a0d2c', lamp: '#ffc15a', disc: '#fff4d4', sunCol: '#dfeaff', cloud: '#6b90d6', under: '#2b4994', sun: DOWN, moon: [1.5, 16], night: 1, fog: .0095, rim: .4, glow: .3, size: .04, shadow: 1.5, stars: 1, heaps: .3, bands: .4, puffs: .3 },
  // petrol, slate blue, and all the colour lying on the road
  rain:   { top: '#0c2039', mid: '#1b4f64', low: '#72b0a2', light: '#a8cfd2', gain: .92, shade: '#4c5e9e', ink: '#08152c', lamp: '#ffb950', disc: '#e8fff0', sunCol: '#9fd6c8', cloud: '#2f6274', under: '#17354c', sun: DOWN, moon: [2, 24], night: 1, fog: .0125, rim: .3, glow: .15, size: .04, shadow: .4, heaps: .6, bands: .7, puffs: 0, mist: .5, lid: .85 },
  // verdigris and lead, one strip of sulphur light
  storm:  { top: '#33454f', mid: '#68877a', low: '#eae09a', light: '#d6e0c6', gain: .98, shade: '#7380a2', ink: '#17262e', lamp: '#ffd07a', disc: '#fff7c0', sunCol: '#e6e6a0', cloud: '#90a692', under: '#48605f', sun: [360, -10], moon: DOWN, night: .55, fog: .012, rim: .3, glow: .35, size: .06, shadow: .3, heaps: .8, bands: .8, puffs: 0, mist: 1, lid: 1 },
  // washed: lemon, celadon, pink under the clouds
  lemon:  { top: '#469db8', mid: '#c0e4b4', low: '#fff08c', light: '#fdf8ca', gain: 1.06, shade: '#9a9ce0', ink: '#24325c', lamp: '#ffe9a0', disc: '#fffee0', sunCol: '#fff0a0', cloud: '#fffce4', under: '#f2b2c4', sun: [360, 6], moon: DOWN, night: .12, fog: .0095, rim: .7, glow: .3, size: .056, heaps: .5, bands: .6, puffs: .4, mist: .7, motes: .3 },
  // ---- hours that do not exist
  // mint sky, coral shadows
  mint:   { top: '#2dab92', mid: '#96efcc', low: '#f3ffda', light: '#ecfff2', gain: 1.04, shade: '#ef948c', ink: '#0e4a4c', lamp: '#fff3c0', disc: '#ff7d72', sunCol: '#fff2cc', cloud: '#ffffff', under: '#ffb0a2', sun: [60, 47], moon: DOWN, night: 0, fog: .009, rim: .4, glow: .2, size: .05, heaps: .9, bands: .2, puffs: .4 },
  // the page before anyone coloured it in: blue pencil, one red stamp of a sun
  paper:  { top: '#efdfc2', mid: '#f7ebd4', low: '#fffaee', light: '#fffdf4', gain: 1.04, shade: '#9cb3ea', ink: '#24357a', lamp: '#ffd98a', disc: '#f0543f', sunCol: '#fff4dc', cloud: '#ffffff', under: '#ccd8f0', sun: [60, 40], moon: DOWN, night: 0, fog: .0095, rim: .2, glow: .1, size: .055, heaps: .7, bands: 0, puffs: .3 },
  // ultraviolet, teal shade, butter
  iris:   { top: '#5638c2', mid: '#be8aee', low: '#ffe2ea', light: '#fff0f8', gain: 1.03, shade: '#58a0be', ink: '#2a1458', lamp: '#fff0a0', disc: '#fff27a', sunCol: '#ffeeb0', cloud: '#fff2fb', under: '#8fd0d8', sun: [320, 40], moon: DOWN, night: .08, fog: .0095, rim: .5, glow: .25, size: .06, stars: .25, heaps: .6, bands: .4, puffs: .5 },
  // a red night with blue shadows and a white moon
  ember:  { top: '#a01c40', mid: '#ee4a3e', low: '#ffa862', light: '#ffd6b6', gain: .98, shade: '#5257b4', ink: '#160f42', lamp: '#fff0b0', disc: '#fffaf0', sunCol: '#ffd9b0', cloud: '#ff8a5c', under: '#9a2350', sun: DOWN, moon: [1.5, 16], night: .75, fog: .0105, rim: .6, glow: .4, size: .05, shadow: 2, stars: .7, heaps: .3, bands: .7, puffs: .3 },
};
for (const name in HOURS) HOURS[name].name = name;

// Colours are mixed in OKLab, and most of the chroma that a straight mix loses is put back: no mud between two hours.
const COLOUR = ['top', 'mid', 'low', 'light', 'shade', 'ink', 'lamp', 'disc', 'sunCol', 'cloud', 'under'];
const NUMBER = { gain: 1, night: 0, fog: .01, rim: .5, glow: .3, size: .05, shadow: 1, stars: 0, heaps: .3, bands: .3, puffs: .3, lid: 0, mist: 0, motes: 0 };
const clamp = x => x < 0 ? 0 : x > 1 ? 1 : x;
const lin = c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4, gam = c => c <= .0031308 ? 12.92 * c : 1.055 * Math.max(c, 0) ** (1 / 2.4) - .055;
function toLab(hex) { const n = parseInt(hex.slice(1), 16), r = lin((n >> 16) / 255), g = lin((n >> 8 & 255) / 255), b = lin((n & 255) / 255); const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b); return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s]; }
function fromLab(L, a, b, out) { const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3; return out.set(gam(4.0767416621 * l - 3.3077115913 * m + .2309699292 * s), gam(-1.2684380046 * l + 2.6097574011 * m - .3413193965 * s), gam(-.0041960863 * l - .7034186147 * m + 1.707614701 * s)); }

const cooked = new WeakMap();                        // hour → numbers ready to mix, worked out once
function cook(hour) {
  const h = typeof hour === 'string' ? HOURS[hour] : hour; let c = cooked.get(h);
  if (!c) cooked.set(h, c = { hour: h, lab: Float32Array.from(COLOUR.flatMap(k => toLab(h[k]))), num: Object.fromEntries(Object.entries(NUMBER).map(([k, d]) => [k, h[k] ?? d])) });
  return c;
}
/** The same hour on another day: its colours turned a little around the wheel (degrees), more or less saturated. */
export function vary(hour, turn, chroma = 1) {
  const h = { ...(typeof hour === 'string' ? HOURS[hour] : hour) }, v = new THREE.Vector3(), c = Math.cos(turn * Math.PI / 180) * chroma, s = Math.sin(turn * Math.PI / 180) * chroma;
  for (const k of ['top', 'mid', 'low', 'light', 'shade', 'cloud', 'under']) { const [L, a, b] = toLab(h[k]); h[k] = '#' + fromLab(L, a * c - b * s, a * s + b * c, v).toArray().map(x => Math.round(clamp(x) * 255).toString(16).padStart(2, '0')).join(''); }
  return h;
}

const vec = () => ({ value: new THREE.Vector3() });
/** Uniforms only the sky and the weather need. Everything drawn with ink() gets its light from U. */
export const SKY = { uDisc: vec(), uCloud: vec(), uUnder: vec(), uSunAt: vec(), uMoonAt: vec(), uMoonUp: { value: 0 }, uStars: { value: 0 } };
/** The numbers of the present moment: heaps, bands, mist, … already mixed. Read only. */
export const NOW = { ...NUMBER };
const TARGET = [U.uSkyTop, U.uSkyMid, U.uSkyLow, U.uLight, U.uShade, U.uInk, U.uLamp, SKY.uDisc, U.uSunCol, SKY.uCloud, SKY.uUnder];
const ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Set the light to a blend of two hours (names or HOURS-like objects).
 *  sky, if given, says where sun and moon are and from which side a low sun lights the houses: { sunAz, sunEl, moonAz, moonEl, side }. */
export function setHour(a, b = a, t = 0, sky = null) {
  const A = cook(a), B = cook(b);
  for (let i = 0; i < COLOUR.length; i++) {
    const k = i * 3, la = A.lab, lb = B.lab, L = la[k] + (lb[k] - la[k]) * t, x = la[k + 1] + (lb[k + 1] - la[k + 1]) * t, y = la[k + 2] + (lb[k + 2] - la[k + 2]) * t;
    const have = Math.hypot(x, y), want = Math.hypot(la[k + 1], la[k + 2]) * (1 - t) + Math.hypot(lb[k + 1], lb[k + 2]) * t, f = have > 1e-4 ? Math.min(1.9, (want / have) ** .7) : 1;
    fromLab(L, x * f, y * f, TARGET[i].value);
  }
  for (const k in NUMBER) NOW[k] = A.num[k] + (B.num[k] - A.num[k]) * t;
  U.uLight.value.multiplyScalar(NOW.gain); U.uNight.value = NOW.night; U.uFogDen.value = NOW.fog; U.uSunSize.value = NOW.size; SKY.uStars.value = NOW.stars;
  if (sky) heavens(sky.sunAz, sky.sunEl, sky.moonAz, sky.moonEl, sky.side);
  else { const s = A.hour.sun, m = A.hour.moon; heavens(s[0], s[1], m[0], m[1], s[0] > 180 ? -1 : 1); }
}

const RAD = Math.PI / 180, turn = az => ((az + 180) % 360 + 360) % 360 - 180;      // −180..180, 0 = end of the street
const aim = (v, az, el) => v.set(Math.sin(az * RAD) * Math.cos(el * RAD), Math.sin(el * RAD), -Math.cos(az * RAD) * Math.cos(el * RAD));
// Light on walls comes from further to the side than a low sun you see, so that one side of the street is always lit.
const keyAz = (az, side) => az + side * 35.5 * (1 - ease(0, 60, Math.abs(az)));
/** Place sun and moon; the light, the glow in the air and the planar shadows follow. The moon takes over while the sun is
 *  well under the street and every sun-made thing has faded to nothing, so the change of hands is never seen. */
function heavens(sunAz, sunEl, moonAz, moonEl, side) {
  sunAz = turn(sunAz); moonAz = turn(moonAz); aim(SKY.uSunAt.value, sunAz, sunEl); aim(SKY.uMoonAt.value, moonAz, moonEl);
  const bySun = sunEl > -12, sun = ease(-12, -3, sunEl), moon = ease(-2, 8, moonEl) * ease(-12, -17, sunEl), power = bySun ? sun : moon, el = bySun ? sunEl : moonEl;
  SKY.uMoonUp.value = ease(-3, 4, moonEl); U.uSunDir.value.copy(bySun ? SKY.uSunAt.value : SKY.uMoonAt.value);
  U.uSunGlow.value = NOW.glow * power; U.uRim.value = NOW.rim * power; U.uShadowA.value = .42 * NOW.shadow * (bySun ? ease(-6, 2, sunEl) : moon);
  const k = ease(-3, -12, sunEl), az = keyAz(sunAz, side) * (1 - k) + keyAz(moonAz, side) * k, up = Math.max(sunEl, 24) * (1 - k) + Math.max(moonEl, 24) * k; aim(U.uKeyDir.value, az, up);
  // planar shadows run away from the light: long when it is low, but never so long that they stop being a shape
  const d = U.uSunDir.value, flat = Math.hypot(d.x, d.z) || 1, cot = flat / Math.max(Math.sin(el * RAD), .04), len = cot / Math.hypot(1, cot / 2.6); U.uSunFlat.value.set(-d.x / flat * len, -d.z / flat * len);
}
