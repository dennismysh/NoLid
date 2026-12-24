// Everything on the street that is drawn rather than modelled: lettering, signs, the washing.
// One small canvas for all of it. The channels are masks, not colours, so one drawing serves many paints:
//   red = second colour (letters, stripes)   green = ink lines   alpha = cut-out (outside the washing)
// The letters come from a pen of our own: they look the same on every device and never wait for a font.
import * as THREE from '../../vendor/three.min.js';

const SIZE = 1024, PAD = 4;

// ---- the alphabet: pen strokes as SVG paths, ten units tall, [advance width, path] --------------------------
const O = 'M3.3 0C-1.1 0-1.1 10 3.3 10C7.7 10 7.7 0 3.3 0Z';
const GLYPH = {
  A: [6.4, 'M.2 10L3.2 0L6.2 10M1.3 6.8H5.1'], B: [5.6, 'M0 0V10H3C6.4 10 6.4 4.8 3 4.8H0M0 0H2.8C5.8 0 5.8 4.8 2.8 4.8'],
  C: [5.8, 'M5.8 1.8C4.2-.9 0-.6 0 5C0 10.6 4.2 10.9 5.8 8.2'], D: [6, 'M0 0V10H2.2C7.4 10 7.4 0 2.2 0Z'],
  E: [4.8, 'M4.8 0H0V10H4.8M0 4.9H4.1'], F: [4.6, 'M4.7 0H0V10M0 5H3.9'], G: [6.1, 'M5.9 1.8C4.3-.9 0-.6 0 5C0 10.6 6.1 11 6.1 5.6H3.5'],
  H: [6, 'M0 0V10M6 0V10M0 5H6'], I: [0, 'M0 0V10'], J: [4.4, 'M4.4 0V7C4.4 11 .3 10.8 0 7.6'], K: [5.7, 'M0 0V10M5.5 0L0 6M2.1 4L5.7 10'],
  L: [4.5, 'M0 0V10H4.6'], M: [7.4, 'M0 10V0L3.7 6.2L7.4 0V10'], N: [6.1, 'M0 10V0L6.1 10V0'], O: [6.6, O], P: [5.4, 'M0 10V0H2.8C6.4 0 6.4 5.6 2.8 5.6H0'],
  Q: [6.7, O + 'M4 7.2L6.7 10.6'], R: [5.7, 'M0 10V0H2.9C6.3 0 6.3 5.2 2.9 5.2H0M2.9 5.2L5.7 10'], S: [5.3, 'M5.1 1.6C4.2-.6 .2-.6 .2 2.5C.2 5.6 5.3 4.2 5.3 7.4C5.3 10.8 .8 10.6 0 8.2'],
  T: [5.8, 'M0 0H5.8M2.9 0V10'], U: [6, 'M0 0V6.4C0 11.2 6 11.2 6 6.4V0'], V: [6.2, 'M0 0L3.1 10L6.2 0'], W: [8.6, 'M0 0L2.2 10L4.3 2.4L6.4 10L8.6 0'],
  X: [5.8, 'M0 0L5.8 10M5.8 0L0 10'], Y: [6, 'M0 0L3 5.2V10M6 0L3 5.2'], Z: [5.6, 'M0 0H5.6L0 10H5.6'],
  0: [5.6, 'M2.8 0C-.9 0-.9 10 2.8 10C6.5 10 6.5 0 2.8 0Z'], 1: [2.4, 'M0 2.2L2.4 0V10'], 2: [5.4, 'M.1 2.4C.4-.9 5.3-.8 5.2 2.6C5.1 5 1.4 6.8 0 10H5.4'],
  3: [5.4, 'M.2 1.6C1.2-.7 5-.5 5 2.4C5 4.6 3 4.8 1.9 4.8C3.4 4.8 5.4 5.2 5.4 7.5C5.4 10.9 .8 10.7 0 8.3'], 4: [5.9, 'M4.3 10V0L0 7H5.9'],
  5: [5.4, 'M4.9 0H.7L.3 4.6C2 3.4 5.4 3.6 5.4 6.8C5.4 10.8 .8 10.7 0 8.4'], 6: [5.6, 'M4.9 1.2C3.2-.8 0 0 0 6C0 11.3 5.6 11.3 5.6 6.9C5.6 2.9 .8 3.1 0 6.6'],
  7: [5.3, 'M0 0H5.3L1.8 10'], 8: [5.6, 'M2.8 4.7C-.6 4.7-.4 0 2.8 0C6 0 6.2 4.7 2.8 4.7C-1 4.7-1 10 2.8 10C6.6 10 6.6 4.7 2.8 4.7Z'],
  9: [5.6, 'M.7 8.8C2.4 10.8 5.6 10 5.6 4C5.6-1.3 0-1.3 0 3.1C0 7.1 4.8 6.9 5.6 3.4'],
  '&': [6.4, 'M6.3 10L1.6 3.4C.2 1 1.4 0 2.6 0C4.8 0 4.7 2.9 2.6 4.1C-1 6.2-.4 10 2.4 10C4.8 10 6 8 6 5.6'], '(': [1.8, 'M1.8-.6C-.6 2.6-.6 7.6 1.8 10.8'], ')': [1.8, 'M0-.6C2.4 2.6 2.4 7.6 0 10.8'],
  ',': [.6, 'M.6 9.4L0 11.8'], '.': [.2, 'M0 9.7V9.9'], "'": [.2, 'M.2 0V2.4'], '-': [3, 'M0 5.4H3'], '+': [4.6, 'M0 5.4H4.6M2.3 3.1V7.7'], '!': [.2, 'M0 0V6.6M0 9.7V9.9'],
  '³': [2.8, 'M.1 .3C.7-.8 2.6-.7 2.6 .7C2.6 1.7 1.6 1.9 1 1.9C1.8 1.9 2.8 2.1 2.8 3.2C2.8 4.8 .5 4.7 0 3.6'],
  '∞': [11, 'M5.5 5C3.7 2.1 0 1.7 0 5C0 8.3 3.7 7.9 5.5 5C7.3 2.1 11 1.7 11 5C11 8.3 7.3 7.9 5.5 5Z'], 'π': [6.8, 'M0 3.4C.4 2.4 1 2.2 2 2.2H6.8M2.2 2.4C2.2 6 1.9 8.4 .8 10M4.8 2.4V8C4.8 9.8 5.8 10.2 6.8 9.4'],
  '√': [4.6, 'M0 6.2L1.1 5.4L2.6 10L4.6-1.2'], '↑': [5, 'M2.5 10V0M0 3L2.5 0L5 3'], ' ': [2.6, ''],
};
const GAP = 2.6;                                         // between letters, in the same units
const widthOf = s => [...s].reduce((w, c) => w + (GLYPH[c] || GLYPH[' '])[0] + GAP, -GAP);

/** Write a line centred on (x, y), at most `size` tall and never wider than `room`. */
function write(g, str, x, y, size, room = 1e9, weight = 2) {
  const k = Math.min(size / 10, room / (widthOf(str) + weight)); let at = x - widthOf(str) * k / 2;
  g.save(); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#f00';
  [...str].forEach((c, i) => {
    const [w, path] = GLYPH[c] || GLYPH[' '], tilt = Math.sin(i * 2.4 + str.length) * .022, dip = Math.sin(i * 1.7 + 1) * .16;   // signwriters are only human
    g.save(); g.translate(at + w * k / 2, y + dip * k); g.rotate(tilt); g.scale(k, k); g.translate(-w / 2, -5); g.lineWidth = weight; g.stroke(new Path2D(path)); g.restore(); at += (w + GAP) * k;
  }); g.restore();
}
const lines = (...rows) => (g, w, h) => { const H = h / (rows.length + .35); rows.forEach((r, i) => write(g, r, w / 2, H * (i + .675), H * .66, w * .94)); };
const blob = (g, path, fill = '#000') => { g.fillStyle = fill; g.fill(new Path2D(path)); };
const pen = (g, path, w = 4, c = '#0f0') => { g.save(); g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = c; g.stroke(new Path2D(path)); g.restore(); };

// ---- what is on the sheet. [name, width, height, one drawing per alternative, cut-out?] -----------------------
const DRAWINGS = [
  ['banner', 512, 128, [lines('GRAND REOPENING', 'OF THE GRAND OPENING'), lines('WELCOME BACK', 'WHOEVER YOU ARE'), lines('THE ANNUAL', 'ANNUAL FAIR'), lines('TODAY ONLY', '(AND TOMORROW)')]],
  ['van', 256, 128, [lines('SOON & SONS', 'DELIVERIES, MOSTLY'), lines('MAYBE', 'TODAY'), lines('NEARLY', 'THERE LTD')]],
  ['shirt', 176, 208, [(g, w, h) => {                       // a striped shirt, pegged at the shoulders: its hem is the edge you slide under
    const body = `M${w * .36} 6C${w * .42} ${h * .12} ${w * .58} ${h * .12} ${w * .64} 6L${w * .79} ${h * .05}L${w * .99} ${h * .27}L${w * .85} ${h * .38}L${w * .75} ${h * .29}V${h * .985}H${w * .25}V${h * .29}L${w * .15} ${h * .38}L${w * .01} ${h * .27}L${w * .21} ${h * .05}Z`;
    blob(g, body); g.save(); g.clip(new Path2D(body)); g.fillStyle = '#f00'; for (let y = 26; y < h; y += 36) g.fillRect(0, y, w, 16); g.restore();
    pen(g, `M${w * .79} ${h * .05}L${w * .75} ${h * .29}M${w * .21} ${h * .05}L${w * .25} ${h * .29}`, 4);
  }], true],
  ['johns', 152, 256, [(g, w, h) => {                       // long johns: buttons down the front, and somewhere to sit
    blob(g, `M${w * .24} 4H${w * .76}L${w * .8} ${h * .2}L${w * .99} ${h * .44}L${w * .84} ${h * .52}L${w * .72} ${h * .4}L${w * .76} ${h * .62}L${w * .84} ${h * .985}H${w * .59}L${w * .5} ${h * .66}L${w * .41} ${h * .985}H${w * .16}L${w * .24} ${h * .62}L${w * .28} ${h * .4}L${w * .16} ${h * .52}L${w * .01} ${h * .44}L${w * .2} ${h * .2}Z`);
    pen(g, `M${w * .5} 8V${h * .56}M${w * .3} ${h * .43}H${w * .7}M${w * .17} ${h * .945}H${w * .4}M${w * .6} ${h * .945}H${w * .83}`, 3.5);
    for (let i = 0; i < 4; i++) pen(g, `M${w * .44} ${h * (.09 + i * .1)}v.1`, 9, '#f00');
  }], true],
  ['sock', 80, 128, [(g, w, h) => {
    const s = `M${w * .22} 3H${w * .72}V${h * .5}C${w * .72} ${h * .6} ${w * .99} ${h * .7} ${w * .97} ${h * .84}C${w * .95} ${h * .99} ${w * .7} ${h * .985} ${w * .55} ${h * .96}C${w * .3} ${h * .92} ${w * .2} ${h * .8} ${w * .22} ${h * .6}Z`;
    blob(g, s); g.save(); g.clip(new Path2D(s)); g.fillStyle = '#f00'; for (let y = 14; y < h * .55; y += 22) g.fillRect(0, y, w, 10); g.restore();
  }], true],
  ['duck', 192, 96, [(g, w, h) => {                         // the oldest joke on any building site
    write(g, 'DUCK', w * .3, h * .5, h * .44, w * .52, 2.2);
    blob(g, 'M121 52C117 60 122 76 143 77C166 78 177 66 176 51C170 57 160 56 154 51C160 45 161 36 157 30C152 21 137 22 134 32C133 36 133 38 134 40L122 42C120 45 122 48 126 48L135 49C130 50 124 48 121 52Z', '#f00'); pen(g, 'M146 34v.1', 5, '#000');
  }]],
  ['detour', 144, 144, [(g, w) => {                         // follow the arrow and you will be here all day
    pen(g, 'M72 72C52 38 16 40 16 72C16 104 52 106 72 72C92 38 128 40 128 72C128 90 116 102 100 98', 14, '#f00'); blob(g, 'M106 82L80 92L104 114Z', '#f00');
  }]],
  ['bus', 256, 48, [(g, w, h) => write(g, '∞', w / 2, h / 2, h * .95, w, 1.7), lines('NOT IN SERVICE'), (g, w, h) => write(g, 'ROUTE √2', w / 2, h / 2, h * .62, w * .9)]],
  ['ad', 256, 96, [lines('YOU ARE', 'BEHIND')]],
  ['plate', 128, 40, [lines('NO LID'), lines('OAT 1'), lines('DECAF'), lines('2 SOON')]],
  ['cube', 128, 40, [lines('9³+10³')]], ['cube2', 128, 40, [lines('1³+12³')]],
  ['1729', 160, 64, [lines('1729')]], ['taxi', 128, 48, [lines('TAXI')]],
  ['nocoffee', 160, 112, [lines('NO COFFEE', 'SORRY')]],
  ['price', 128, 96, [(g, w, h) => { write(g, 'π', w * .22, h * .5, h * .42); pen(g, `M${w * .4} ${h * .84}L${w * .52} ${h * .14}`, 8, '#f00'); write(g, '√18', w * .74, h * .53, h * .38); pen(g, `M${w * .7} ${h * .28}H${w * .95}`, 7, '#f00'); }]],
  ['mind', 208, 80, [lines('MIND THIS', 'SIGN')]],
  ['hole', 224, 56, [lines('HOLESALE')]],
  ['fragile', 128, 64, [lines('↑ THIS WAY')]],
  ['grille', 128, 56, [(g, w, h) => { for (let i = 0; i < 9; i++) pen(g, `M${10 + i * 13.5} 8V${h - 8}`, 6, '#f00'); }]],
  ['pizza', 96, 96, [(g, w) => { pen(g, 'M48 14C2 14 2 82 48 82C94 82 94 14 48 14Z', 7, '#f00'); [[34, 36], [58, 32], [64, 56], [40, 60]].forEach(([x, y]) => pen(g, `M${x} ${y}v.1`, 13, '#f00')); }]],
];

/** Draw the sheet. Returns the texture and where everything is: at[name] = { u, v, w, h, step, n }, v being the bottom
 *  of the first of n alternatives; the others lie below it, one step apart. */
export function drawAtlas() {
  const cv = document.createElement('canvas'); cv.width = cv.height = SIZE;
  const g = cv.getContext('2d'), at = {}, CELL = 4, sky = new Array(SIZE / CELL).fill(0);        // sky: how far down each column is taken
  const size = ([, w, h, d]) => [w + PAD, (h + PAD) * d.length];
  for (const row of [...DRAWINGS].sort((a, b) => size(b)[1] - size(a)[1])) {                    // tallest first, each where it sits highest
    const [name, w, h, drawings, cut] = row, [W, H] = size(row), n = Math.ceil(W / CELL); let x = 0, y = 1e9;
    for (let i = 0; i + n <= sky.length; i++) { const top = Math.max(...sky.slice(i, i + n)); if (top < y) { y = top; x = i * CELL; } }
    sky.fill(y + H, x / CELL, x / CELL + n);
    drawings.forEach((draw, i) => {
      g.save(); g.translate(x, y + i * (h + PAD)); g.beginPath(); g.rect(0, 0, w, h); g.clip();
      if (!cut) { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); } draw(g, w, h); g.restore();
    });
    at[name] = { u: x / SIZE, v: 1 - (y + h) / SIZE, w: w / SIZE, h: h / SIZE, step: (h + PAD) / SIZE, n: drawings.length };
  }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 4;
  return { tex, at, canvas: cv, used: Math.max(...sky) / SIZE };
}
