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
// sun: [azimuth°, height°]; 0° azimuth is the end of the street, positive is right. light and shade multiply paint.
export const HOURS = {
  dawn:  { top: '#6d86d8', mid: '#f4a8b7', low: '#ffe2a6', sunCol: '#fff3cc', sun: [2, 9],   light: '#fff4dd', gain: 1.05, shade: '#b19ad8', ink: '#3a2148', lamp: '#ffd48f', night: .22, fog: .0105, rim: .75, glow: 1.0, size: .075 },
  day:   { top: '#2b9ad3', mid: '#8fdde0', low: '#fff3c8', sunCol: '#fffdf0', sun: [38, 46], light: '#fffaf0', gain: 1.07, shade: '#9db4ea', ink: '#1f2b55', lamp: '#fff0c0', night: 0,   fog: .0085, rim: .35, glow: .55, size: .045 },
  gold:  { top: '#ee7a68', mid: '#ffb163', low: '#ffeb9f', sunCol: '#fffbdc', sun: [0, 7],   light: '#ffe8bd', gain: 1.09, shade: '#a26c9d', ink: '#4a1634', lamp: '#ffd27a', night: .1,  fog: .0115, rim: .95, glow: 1.25, size: .1 },
  dusk:  { top: '#342f7d', mid: '#bb4b92', low: '#ff9a6e', sunCol: '#ffc79a', sun: [-6, 2],  light: '#f3bcc4', gain: 1.0,  shade: '#7c67c0', ink: '#1a103c', lamp: '#ffc76b', night: .8,  fog: .0105, rim: .7, glow: .9, size: .085 },
  night: { top: '#0e1646', mid: '#23408a', low: '#5b8fc0', sunCol: '#dfeaff', sun: [24, 40], light: '#a9bdf5', gain: .92,  shade: '#5a5fae', ink: '#0a0d2c', lamp: '#ffc15a', night: 1,   fog: .0095, rim: .4, glow: .25, size: .04 },
};
// OKLab mixing keeps in-between skies clean instead of muddy
const lin = c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4, gam = c => c <= .0031308 ? 12.92 * c : 1.055 * Math.max(c, 0) ** (1 / 2.4) - .055;
const toLab = h => { const c = new THREE.Color(h), r = lin(c.r), g = lin(c.g), b = lin(c.b); const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b); return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s]; };
const fromLab = ([L, a, b]) => { const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3; return [gam(4.0767416621 * l - 3.3077115913 * m + .2309699292 * s), gam(-1.2684380046 * l + 2.6097574011 * m - .3413193965 * s), gam(-.0041960863 * l - .7034186147 * m + 1.707614701 * s)]; };
const mixHex = (a, b, t) => { const A = toLab(a), B = toLab(b); return fromLab(A.map((x, i) => x + (B[i] - x) * t)); };
const num = (a, b, t) => a + (b - a) * t;

/** Set the light to a blend of two hours. */
export function setHour(a, b = a, t = 0) {
  const A = typeof a === 'string' ? HOURS[a] : a, B = typeof b === 'string' ? HOURS[b] : b, set = (u, c, g = 1) => u.value.set(c[0] * g, c[1] * g, c[2] * g);
  set(U.uSkyTop, mixHex(A.top, B.top, t)); set(U.uSkyMid, mixHex(A.mid, B.mid, t)); set(U.uSkyLow, mixHex(A.low, B.low, t));
  set(U.uSunCol, mixHex(A.sunCol, B.sunCol, t)); set(U.uLight, mixHex(A.light, B.light, t), num(A.gain, B.gain, t)); set(U.uShade, mixHex(A.shade, B.shade, t));
  set(U.uInk, mixHex(A.ink, B.ink, t)); set(U.uLamp, mixHex(A.lamp, B.lamp, t));
  U.uNight.value = num(A.night, B.night, t); U.uFogDen.value = num(A.fog, B.fog, t); U.uRim.value = num(A.rim, B.rim, t); U.uSunGlow.value = num(A.glow, B.glow, t); U.uSunSize.value = num(A.size, B.size, t);
  const az = num(A.sun[0], B.sun[0], t) * Math.PI / 180, el = num(A.sun[1], B.sun[1], t) * Math.PI / 180;
  U.uSunDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  // the light on walls comes from further to the side than the sun you see, so that one side of the street is always lit
  const kaz = (Math.abs(az) < .02 ? 1 : Math.sign(az)) * Math.max(Math.abs(az), .62), kel = Math.max(el, .42); U.uKeyDir.value.set(Math.sin(kaz) * Math.cos(kel), Math.sin(kel), -Math.cos(kaz) * Math.cos(kel));
  // planar shadows run away from the sun; a low sun gives long ones, capped so they stay readable
  const d = U.uSunDir.value, L = Math.min(2.6, Math.hypot(d.x, d.z) / Math.max(d.y, .05)), h = Math.hypot(d.x, d.z) || 1; U.uSunFlat.value.set(-d.x / h * L, -d.z / h * L);
}
