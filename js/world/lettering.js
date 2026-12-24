// Writing on things: street-name plates, the café's chalkboard, and chalk marks on the road.
// The chalk hand is our own: each letter a few pen strokes, so it looks the same on every machine and needs no font.
import * as THREE from '../../vendor/three.min.js';
import { Rng } from '../core/rng.js';

// Units: baseline 0, small letters 1 high, tall ones 1.75. [advance, stroke, stroke, …]; a stroke is a flat list x, y, x, y …
const HAND = {
  S: [.98, [.80, 1.40, .56, 1.68, .20, 1.56, .13, 1.22, .42, .94, .74, .66, .67, .17, .34, 0, .03, .21]], o: [.86, [.42, .98, .14, .82, .05, .42, .27, .03, .62, .13, .73, .58, .52, .93, .34, .97]],
  r: [.60, [.10, .96, .12, .42, .10, 0], [.12, .52, .29, .88, .56, .93]], y: [.80, [.05, .96, .11, .52, .34, .32, .60, .56], [.66, .97, .61, .30, .46, -.40, .18, -.64, -.04, -.46]],
  ',': [.34, [.15, .07, .13, -.12, .02, -.30]], n: [.76, [.08, .96, .10, .45, .09, 0], [.10, .52, .29, .90, .54, .85, .60, .45, .61, 0]], l: [.36, [.13, 1.72, .10, .80, .12, .10, .26, .02]],
  i: [.32, [.12, .94, .10, .40, .13, 0], [.12, 1.36, .14, 1.38]], d: [.84, [.62, .80, .36, .97, .08, .66, .10, .17, .36, .02, .60, .30], [.67, 1.74, .64, .80, .69, .04]], s: [.64, [.55, .81, .33, .98, .10, .80, .28, .52, .53, .29, .36, .02, .03, .12]],
  t: [.54, [.25, 1.46, .22, .60, .28, .10, .48, .06], [.01, .99, .47, 1.02]], a: [.80, [.58, .80, .33, .97, .08, .68, .08, .20, .30, .02, .54, .32, .60, .90], [.60, .92, .58, .30, .71, .03]], u: [.80, [.08, .96, .07, .34, .26, .02, .50, .18, .60, .62], [.62, .96, .60, .38, .70, .03]],
  b: [.76, [.10, 1.74, .11, .80, .09, .04], [.10, .60, .34, .95, .63, .72, .61, .21, .34, .01, .10, .22]], e: [.70, [.09, .50, .40, .55, .60, .71, .45, .97, .17, .86, .06, .45, .23, .05, .58, .17]],
  0: [.86, [.44, 1.49, .12, 1.20, .05, .60, .28, .02, .60, .15, .73, .80, .57, 1.37, .34, 1.48]], 1: [.56, [.08, 1.14, .33, 1.49, .31, .70, .31, 0]], 2: [.84, [.08, 1.15, .32, 1.49, .63, 1.24, .46, .66, .05, .04], [.05, .04, .38, .07, .74, .03]], 3: [.80, [.07, 1.33, .36, 1.51, .61, 1.24, .27, .84], [.27, .84, .67, .64, .58, .13, .24, 0, .01, .19]],
  4: [.84, [.50, 1.49, .24, .96, .04, .49], [.04, .49, .40, .51, .76, .48], [.54, .98, .51, .40, .51, 0]], 5: [.78, [.62, 1.47, .38, 1.45, .15, 1.47], [.15, 1.47, .11, .86, .40, .95, .65, .62, .50, .09, .20, 0, .01, .17]], 6: [.76, [.53, 1.49, .16, 1.0, .05, .40, .30, .02, .61, .22, .54, .69, .26, .77, .08, .46]],
  7: [.74, [.05, 1.44, .36, 1.47, .68, 1.46], [.68, 1.46, .40, .80, .25, 0]], 8: [.78, [.55, 1.27, .30, 1.51, .09, 1.22, .34, .84, .63, .47, .46, .03, .13, .10, .10, .47, .42, .87, .57, 1.17, .50, 1.34]], 9: [.76, [.59, 1.16, .36, 1.49, .07, 1.22, .14, .82, .44, .82, .60, 1.16, .56, .50, .37, 0]],
  ' ': [.50],
};
const widthOf = text => [...text].reduce((w, c) => w + HAND[c][0], 0);
/** Draw a line of handwriting; (x, y) is the left end of the baseline, `size` the height of a small letter in pixels. */
function write(g, text, x, y, size, pen, rng) {
  g.lineWidth = pen; g.lineCap = g.lineJoin = 'round';
  for (const c of text) {
    const [adv, ...strokes] = HAND[c], dy = (rng.next() - .5) * size * .07, a = (rng.next() - .5) * .05;
    for (const s of strokes) {
      const P = []; for (let i = 0; i < s.length; i += 2) P.push([x + (s[i] + s[i + 1] * (a + .06)) * size, y - s[i + 1] * size + dy]);
      g.beginPath(); g.moveTo(...P[0]);
      for (let i = 0; i < P.length - 1; i++) { const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)]; g.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, ...p2); }
      g.stroke();
    }
    x += adv * size;
  }
}
/** Chalk skips over the grain of what it is written on. */
function crumble(g, x, y, w, h, rng, much) { g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; for (let i = 0; i < w * h * much; i++) { g.globalAlpha = .25 + .6 * rng.next(); const r = .5 + 1.5 * rng.next() ** 2; g.beginPath(); g.ellipse(x + rng.next() * w, y + rng.next() * h, r * 1.7, r * .8, -.5, 0, 7); g.fill(); } g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }

const page = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const texture = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t; };

/** Where things are on the chalk page, as [left, bottom, width, height] in texture units. */
export const CHALK = { board: [0, 0, 320 / 1024, 1], best: [336 / 1024, 1 - 200 / 512, 688 / 1024, 200 / 512], digits: [336 / 1024, 1 - 360 / 512, 680 / 1024, 140 / 512] };
/** The chalk page: alpha = chalk. Drawn once. */
export function chalkPage() {
  const c = page(1024, 512), g = c.getContext('2d'), R = new Rng(2112); g.strokeStyle = g.fillStyle = '#fff';
  const centred = (t, cx, y, size, pen) => write(g, t, cx - widthOf(t) * size / 2, y, size, pen, R);
  // the board: "Sorry, no lids today", and a mug steaming cheerfully all the same
  centred('Sorry,', 162, 84, 43, 8); centred('no lids', 158, 204, 51, 9.5); centred('today', 160, 306, 43, 8);
  g.lineWidth = 6.5; const line = p => { g.beginPath(); p.forEach((q, i) => i ? g.quadraticCurveTo(...q) : g.moveTo(...q)); g.stroke(); };
  g.beginPath(); g.moveTo(108, 408); g.lineTo(115, 476); g.quadraticCurveTo(117, 487, 130, 488); g.lineTo(174, 488); g.quadraticCurveTo(187, 487, 189, 476); g.lineTo(196, 408); g.stroke();
  g.beginPath(); g.ellipse(152, 408, 44, 8, 0, 0, 7); g.stroke(); g.beginPath(); g.ellipse(200, 440, 19, 17, .1, -1.75, 1.75); g.stroke();
  for (const x of [132, 152, 172]) line([[x, 390], [x - 10, 381, x, 371], [x + 9, 361, x + 1, 352]]);
  g.beginPath(); g.moveTo(66, 221); g.quadraticCurveTo(150, 231, 250, 219); g.lineWidth = 5; g.stroke();
  // on the road
  write(g, 'your best', 336 + 30, 134, 74, 16, R);
  for (let i = 0; i < 10; i++) { const cw = 68, w = widthOf(String(i)) * 66; write(g, String(i), 336 + i * cw + (cw - w) / 2, 218 + 122, 66, 13, R); }
  crumble(g, 0, 0, 320, 512, R, .012); crumble(g, 330, 0, 694, 380, R, .055);
  return texture(c);
}

/** Street names. Five lines used in turn: only the few plates in view need to exist. */
export class Names {
  constructor() { this.n = 5; this.c = page(512, 480); this.g = this.c.getContext('2d'); this.held = new Array(this.n).fill(null); this.texture = texture(this.c); this.clear(); }
  clear() { this.held.fill(null); this.g.fillStyle = '#000'; this.g.fillRect(0, 0, 512, 480); }
  /** Put a name on its line and return which line that is. */
  put(block, name) {
    const i = ((block % this.n) + this.n) % this.n, g = this.g; if (this.held[i] === name) return i; this.held[i] = name;
    g.fillStyle = '#000'; g.fillRect(0, i * 96, 512, 96); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let size = 70; const font = () => { g.font = `600 ${size}px "Avenir Next", Futura, "Century Gothic", "Trebuchet MS", "Segoe UI", system-ui, sans-serif`; }; font(); while (g.measureText(name).width > 440 && size > 24) { size -= 3; font(); }
    g.fillText(name, 256, i * 96 + 51); this.texture.needsUpdate = true; return i;
  }
}
