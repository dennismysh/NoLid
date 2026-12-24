// Shops: who trades on this street, the lettering for all of them on one sheet, the shop fronts and the signs.
//
// The sheet is a 2048 × 1024 canvas used as three separate plates, like a colour print: red, green and blue each
// hold a mask, and the paint is mixed in the shader. So the same drawing can hang in any colours, and edges are
// sharpened when it is seen from close by.
//   rows 0–320      name strips, 512 × 64, one per plate (60 of them)
//   rows 320–600    eight wall paintings, 256 × 280: red letters, green ornament, blue ground
//   rows 600–1024   42 hanging signs, 136 × 141, plates as above (blue is the shape of the board)
//                   and nine upright ones, 45 × 424, one per plate
import * as THREE from '../../vendor/three.min.js';
import { Rng, hash32 } from '../core/rng.js';
import { Mason, Stock, cityInk, pack, GROUND, TOP } from './buildings/mason.js';
import { TOOLS, CITY } from './buildings/facade.js';

const W = 2048, H = 1024, SW = 512, SH = 64, AW = 256, AH = 280, AY = 320, BW = 136, BH = 141, BY = 600, TW = 45, TX = BW * 14 + 4;
const FACES = { C: ['sign-caprasimo', 'Georgia, serif', 'bold'], G: ['sign-league-gothic', '"Arial Narrow", "Roboto Condensed", Impact, sans-serif', 'bold'], L: ['sign-limelight', 'Georgia, serif', 'bold'], S: ['sign-galada', '"Snell Roundhand", "Brush Script MT", Georgia, cursive', 'italic'] };

// ---- who trades here ----------------------------------------------------------------------------------------
const I = { cream: '#fff3dc', coral: '#dd5f4b', brick: '#a8443f', teal: '#2f7f7a', deep: '#255d66', navy: '#39477c', plum: '#6d4a7c', gold: '#f2b134', mustard: '#c98a2c', rose: '#e59aab', mint: '#a9d6c2', sky: '#8fc3dc', forest: '#4c7351', brown: '#7a4c3e', ink: '#33264a', stone: '#8a8ba6' };
// name · small print · face · picture · word on the hanging sign (tall: letters one above the other) · board, letters, ornament · what is in the window
const G = { BOOKS: 0, BOTTLES: 1, ROUND: 2, CLOTHES: 3, BOXES: 4, DISCS: 5, WASHERS: 6, PLANTS: 7, TABLES: 8, HATS: 9, SHUT: 10, MIXED: 11, NOTHING: 12 };
export const SHOPS = [
  ['No Lid', 'coffee, as it comes', 'C', 'cup', 'No Lid', 'coral cream gold', G.TABLES],
  ['Lids', 'closed until further notice', 'C', 'lid', 'Lids', 'stone cream mint', G.SHUT],
  ['Klein Bottle Shop', 'no inside, no outside', 'C', 'klein', 'Klein', 'teal cream mint', G.BOTTLES],
  ['Möbius Tailors', 'one side only', 'L', 'mobius', 'Tailors', 'plum cream rose', G.CLOTHES],
  ['Hilbert Hotel', 'always one more room', 'L', null, 'HOTEL', 'navy cream gold', G.TABLES],
  ['Zorn’s Lemonade', 'partially ordered', 'S', 'lemon', 'Zorn’s', 'forest cream gold', G.BOTTLES],
  ['Pigeonhole Parcels', 'somebody will have to share', 'G', 'parcel', 'PARCELS', 'mustard cream brown', G.BOXES],
  ['Fermat Books', 'narrow margins', 'C', null, 'BOOKS', 'forest cream gold', G.BOOKS],
  ['Euler Bridges & Loans', 'each bridge once', 'G', null, 'LOANS', 'navy cream sky', G.BOOKS],
  ['Cantor Dust Cleaners', 'we take out the middle third', 'G', 'cantor', 'CLEANERS', 'sky ink navy', G.CLOTHES],
  ['Noether & Daughters', 'preserves', 'S', 'jar', 'Preserves', 'brick cream rose', G.BOTTLES],
  ['Markov Laundry', 'we forget your past', 'G', 'washer', 'LAUNDRY', 'sky ink cream', G.WASHERS],
  ['Hausdorff Storage', 'kept apart at all times', 'G', 'apart', 'STORAGE', 'gold ink brown', G.BOXES],
  ['Poincaré Records', 'it all comes round again', 'L', null, 'RECORDS', 'coral cream ink', G.DISCS],
  ['Lorenz Fans', 'small flaps, large results', 'G', 'butterfly', 'FANS', 'mint ink coral', G.DISCS],
  ['Banach & Tarski', 'two for one', 'C', 'twoballs', '2 for 1', 'forest cream coral', G.ROUND],
  ['Bayes Prior Goods', 'second hand, opinions revised', 'S', 'curves', 'Prior Goods', 'plum cream gold', G.MIXED],
  ['Gödel Repairs', 'incomplete', 'G', 'spanner', 'REPAIRS', 'coral cream ink', G.DISCS],
  ['Torus Donuts', 'see also: mugs', 'C', 'donut', 'Torus', 'rose ink brown', G.ROUND],
  ['Penrose Floors', 'no two rooms repeat', 'G', 'kites', 'FLOORS', 'deep cream gold', G.MIXED],
  ['Abel Commuters', 'there and back, either order', 'G', 'swap', 'COMMUTERS', 'navy cream coral', G.BOOKS],
  ['Nash Diner', 'nobody gains by leaving', 'L', null, 'DINER', 'coral cream gold', G.TABLES],
  ['Zeno Deliveries', 'nearly there', 'S', 'halves', 'Zeno', 'gold ink coral', G.BOXES],
  ['Four Colour Maps', 'a fifth was never needed', 'L', 'map', 'Maps', 'teal cream gold', G.BOOKS],
  ['Collatz Stairlifts', 'up, down, eventually home', 'G', 'stairs', 'STAIRLIFTS', 'plum cream mint', G.MIXED],
  ['Dedekind Cuts', 'cheese without holes', 'C', 'cheese', 'Cheese', 'brick cream gold', G.ROUND],
  ['Fibonacci Rabbits', 'sold in pairs', 'S', 'rabbit', 'Rabbits', 'mint ink cream', G.PLANTS],
  ['Venn & Venn, Opticians', 'for what we have in common', 'G', 'venn', 'OPTICIANS', 'teal cream sky', G.DISCS],
  ['Random Walk Shoes', 'we’ll see where you end up', 'C', null, 'SHOES', 'brick cream gold', G.HATS],
  ['Percolation Plumbing', 'it gets through', 'G', 'tap', 'PLUMBING', 'deep cream sky', G.BOTTLES],
  ['Kuramoto Clocks', 'they come round to each other', 'L', null, 'CLOCKS', 'forest cream gold', G.DISCS],
  ['Feigenbaum Cutlery', 'mostly forks', 'L', 'forks', 'Cutlery', 'plum cream sky', G.BOTTLES],
  ['Lévy Flights', 'mostly short hops', 'S', 'hops', 'Flights', 'sky ink coral', G.BOOKS],
  ['Sierpinski Gaskets', 'mostly holes', 'G', 'gasket', 'GASKETS', 'mustard cream ink', G.DISCS],
  ['Weierstrass Sandpaper', 'rough at every scale', 'G', 'rough', 'SANDPAPER', 'brown cream gold', G.MIXED],
  ['Ramsey Parties', 'six guests minimum', 'C', 'six', 'Parties', 'rose ink coral', G.ROUND],
  ['Pascal Umbrellas', 'just in case', 'L', 'umbrella', 'Umbrellas', 'navy cream coral', G.HATS],
  ['Period Three Antiques', 'implies chaos', 'L', 'three', 'Antiques', 'brick cream gold', G.MIXED],
  ['The Null Hypothesis', 'gifts, nothing special', 'S', 'empty', 'Null', 'mint ink teal', G.NOTHING],
  ['Boltzmann Heating', 'lukewarm in the end', 'G', 'flame', 'HEATING', 'coral cream gold', G.MIXED],
  ['Buffon Needles', 'dropped daily', 'S', 'needles', 'Needles', 'rose ink brick', G.CLOTHES],
  ['Occam Barbers', 'nothing extra', 'G', null, 'BARBER', 'navy cream coral', G.BOTTLES],
  ['Archimedes Baths', 'mind the level', 'C', 'bath', 'Baths', 'teal cream sky', G.BOTTLES],
  ['Riemann Sums', 'accountants, near enough in the limit', 'G', 'bars', 'SUMS', 'forest cream gold', G.BOOKS],
  ['Ergodic Tours', 'everywhere, eventually', 'S', 'globe', 'Tours', 'coral cream sky', G.BOOKS],
  ['Gauss Hats', 'normal sizes', 'L', 'gauss', 'Hats', 'plum cream gold', G.HATS],
  ['Monty Doors', 'would you like to change your mind?', 'C', 'doors', 'Doors', 'gold ink coral', G.MIXED],
  ['Spill & Sons Carpets', 'we have seen worse', 'S', 'spill', 'Carpets', 'brick cream brown', G.CLOTHES],
  ['Low Discrepancy Seeds', 'evenly scattered', 'G', 'seeds', 'SEEDS', 'forest cream gold', G.PLANTS],
  ['Brouwer Tea Room', 'stir all you like', 'L', 'pot', 'Tea', 'mint ink teal', G.TABLES],
].map(([name, sub, face, pic, word, inks, goods]) => ({ name, sub, face, pic, word, inks: inks.split(' ').map(c => I[c]), goods }));
const EXTRA = [['ASYMPTOTE', '', 'L'], ['Proof by Exhaustion', '', 'G'], ['5 hrs 40 · no interval', '', 'G'], ['Open Cover Market', 'finitely many stalls', 'L'], ['Left as an Exercise', '', 'G'], ['ends abruptly', '', 'G']];
const ADS = ['nolid', 'lids', 'tea', 'phi', 'sleep', 'steady', 'geese', 'nothing'];

// where things are on the sheet: [u0, top, u1, bottom], and which plate a one-plate drawing is on (1 red, 2 green, 3 blue)
const rect = (x, y, w, h, m = 1) => [(x + m) / W, (y + m) / H, (x + w - m) / W, (y + h - m) / H];
const strip = i => { const c = Math.floor(i / 20), k = i % 20; return { at: rect(k % 4 * SW, Math.floor(k / 4) * SH, SW, SH), plate: c + 1, x: k % 4 * SW, y: Math.floor(k / 4) * SH }; };
{ let b = 0, t = 0; SHOPS.forEach((s, i) => { s.strip = strip(i); if (s.pic) { const x = b % 14 * BW, y = BY + Math.floor(b / 14) * BH; s.board = { at: rect(x, y, BW, BH), x, y }; b++; } else { const x = TX + t % 3 * TW, c = Math.floor(t / 3); s.tall = { at: rect(x, BY, TW, H - BY), plate: c + 1, x, y: BY }; t++; } }); EXTRA.tall = { at: rect(TX + 2 * TW, BY, TW, H - BY), plate: 3, x: TX + 2 * TW, y: BY }; }
const extra = i => strip(SHOPS.length + i);

// ---- drawing the sheet --------------------------------------------------------------------------------------
// Small pictures, drawn in a 100 × 100 box. a: ornament plate, b: letters plate, o: back to bare board.
const PICS = (() => {
  const T = Math.PI * 2; let g; const plate = { a: '#00ffff', b: '#ff00ff', o: '#0000ff' };
  const disc = (x, y, r, k = 'a', sy = 1) => { g.fillStyle = plate[k]; g.beginPath(); g.ellipse(x, y, r, r * sy, 0, 0, T); g.fill(); }, box = (x, y, w, h, k = 'a') => { g.fillStyle = plate[k]; g.fillRect(x, y, w, h); }, poly = (p, k = 'a') => { g.fillStyle = plate[k]; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); };
  const line = (p, w = 6, k = 'b') => { g.strokeStyle = plate[k]; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }, path = (d, w, k = 'b') => { const p = new Path2D(d); if (w) { g.strokeStyle = plate[k]; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(p); } else { g.fillStyle = plate[k]; g.fill(p); } };
  const P = {
    cup() { path('M22 42H70L64 86Q63 92 56 92H36Q29 92 28 86Z'); path('M69 52Q88 50 84 64Q81 76 66 74', 6); disc(46, 42, 24, 'a', .22); path('M36 28Q28 18 37 8M50 28Q42 18 51 8', 5, 'a'); },
    lid() { path('M12 66Q14 58 22 56L28 38Q30 32 38 32H62Q70 32 72 38L78 56Q86 58 88 66Z', 0, 'b'); box(10, 66, 80, 9, 'a'); disc(60, 40, 5, 'o', .5); },
    klein() { path('M40 92Q18 90 22 66Q26 48 44 40Q58 32 56 18Q54 6 42 8Q30 12 36 30Q42 48 58 56Q80 66 76 82Q72 94 40 92Z', 7); path('M38 84Q30 80 33 68', 5, 'a'); disc(56, 74, 10, 'a'); },
    mobius() { path('M50 50C30 14 4 30 10 52C16 74 38 72 50 50C62 28 84 26 90 48C96 70 70 86 50 50Z', 13); path('M18 46Q22 34 33 38', 4, 'a'); path('M82 54Q78 66 67 62', 4, 'a'); },
    lemon() { path('M12 52Q22 18 52 20Q78 22 88 48Q78 84 48 82Q24 80 12 52Z', 0, 'a'); path('M30 46Q36 32 50 32', 5); path('M60 20Q66 6 84 8Q80 22 60 20Z', 0, 'b'); },
    parcel() { box(16, 26, 68, 58, 'a'); box(45, 26, 10, 58, 'b'); box(16, 48, 68, 9, 'b'); path('M50 26Q30 4 28 18Q30 26 50 26Q70 26 72 18Q70 4 50 26Z', 5); },
    cantor() { for (let k = 0; k < 4; k++) for (let i = 0; i < 2 ** k; i++) { let x = 0, w = 84 / 3 ** k; for (let b = 0, s = 84; b < k; b++) { s /= 3; if (i >> (k - 1 - b) & 1) x += 2 * s; } box(8 + x, 18 + k * 18, Math.max(w, 3), 11, k % 2 ? 'a' : 'b'); } },
    jar() { path('M28 34H72Q78 36 78 46V80Q78 90 68 90H32Q22 90 22 80V46Q22 36 28 34Z', 0, 'a'); box(28, 20, 44, 13, 'b'); box(30, 50, 40, 22, 'b'); disc(50, 61, 7, 'a'); },
    washer() { box(18, 12, 64, 76, 'a'); disc(50, 54, 25, 'b'); disc(50, 54, 17, 'o'); path('M36 56Q43 48 50 56T64 56', 5, 'b'); disc(28, 22, 4, 'b'); disc(40, 22, 4, 'b'); },
    apart() { box(8, 40, 32, 38, 'a'); box(60, 40, 32, 38, 'a'); line([[50, 18], [50, 30]], 5); line([[50, 42], [50, 54]], 5); line([[50, 66], [50, 78]], 5); box(8, 52, 32, 6, 'b'); box(60, 52, 32, 6, 'b'); },
    butterfly() { path('M50 52C40 14 6 12 12 38C14 52 34 54 50 52C34 56 20 66 28 80C38 90 48 70 50 52Z', 0, 'a'); path('M50 52C60 14 94 12 88 38C86 52 66 54 50 52C66 56 80 66 72 80C62 90 52 70 50 52Z', 0, 'a'); line([[50, 36], [50, 78]], 7); path('M50 36Q46 22 38 20M50 36Q54 22 62 20', 3); },
    twoballs() { disc(29, 52, 22, 'a'); disc(73, 52, 22, 'a'); path('M22 44Q26 38 32 38', 5, 'o'); path('M66 44Q70 38 76 38', 5, 'o'); line([[46, 52], [56, 52]], 6); line([[46, 60], [56, 60]], 6); },
    curves() { path('M6 80C26 80 28 26 40 26S54 80 74 80', 6, 'a'); path('M26 80C48 80 50 14 62 14S76 80 94 80', 7); line([[6, 84], [94, 84]], 5); },
    spanner() { path('M24 14L36 26L34 38L22 38L10 26C4 46 18 56 34 52L66 84C76 94 92 80 82 70L50 38C54 20 42 8 24 14Z', 0, 'b'); disc(74, 77, 5, 'o'); },
    donut() { disc(50, 50, 40, 'a'); path('M50 14C74 14 88 34 85 52C78 60 74 52 68 60C62 72 54 62 46 68C36 74 34 62 26 64C16 62 12 56 14 44C18 24 34 14 50 14Z', 0, 'b'); disc(50, 48, 13, 'o'); for (const [x, y] of [[30, 34], [62, 28], [72, 46], [34, 54], [54, 72]]) disc(x, y, 3, 'o'); },
    kites() { for (let i = 0; i < 5; i++) { const t = i * T / 5 - Math.PI / 2, q = (r, a) => [50 + r * Math.cos(t + a), 50 + r * Math.sin(t + a)]; poly([[50, 50], q(26, .628), q(43, 0), q(26, -.628)], i % 2 ? 'a' : 'b'); } for (let i = 0; i < 5; i++) { const t = i * T / 5 - Math.PI / 2; line([[50, 50], [50 + 26 * Math.cos(t + .628), 50 + 26 * Math.sin(t + .628)]], 3, 'o'); } },
    swap() { line([[14, 36], [80, 36]], 8); line([[64, 20], [82, 36], [64, 52]], 8); line([[86, 66], [20, 66]], 8, 'a'); line([[36, 50], [18, 66], [36, 82]], 8, 'a'); },
    halves() { let x = 8, w = 42; for (let i = 0; i < 6; i++) { box(x, 38, w - 3, 26, i % 2 ? 'b' : 'a'); x += w; w /= 2; } line([[93, 22], [93, 80]], 5); path('M8 78H88', 4); },
    map() { box(10, 18, 80, 64, 'a'); path('M10 18H44L38 48L10 58Z', 0, 'b'); path('M60 82L54 54L72 40L90 46V82Z', 0, 'b'); line([[44, 18], [38, 48], [10, 58]], 4, 'o'); line([[38, 48], [54, 54], [60, 82]], 4, 'o'); line([[54, 54], [72, 40], [90, 46]], 4, 'o'); line([[72, 40], [66, 18]], 4, 'o'); },
    stairs() { path('M8 86V70H26V54H44V38H62V22H92V86Z', 0, 'a'); path('M14 56L70 8', 5); box(60, 6, 7, 22, 'b'); box(60, 20, 22, 7, 'b'); },
    cheese() { path('M8 66L78 26Q92 40 92 60V82H8Z', 0, 'a'); path('M8 66H92', 5); line([[50, 8], [50, 92]], 5); },
    rabbit() { for (const [x, k] of [[-13, 'b'], [15, 'a']]) { disc(48 + x, 72, 20, k, .85); disc(36 + x, 48, 12, k); disc(33 + x, 26, 5, k, 3); disc(43 + x, 26, 5, k, 3); disc(66 + x, 74, 6, 'o'); } },
    venn() { g.lineWidth = 7; g.strokeStyle = plate.b; g.beginPath(); g.arc(34, 50, 25, 0, T); g.moveTo(91, 50); g.arc(66, 50, 25, 0, T); g.stroke(); g.fillStyle = plate.a; g.beginPath(); g.arc(34, 50, 21, -.88, .88); g.arc(66, 50, 21, Math.PI - .88, Math.PI + .88); g.fill(); line([[9, 46], [2, 40]], 5); line([[91, 46], [98, 40]], 5); },
    tap() { path('M12 34H52Q76 34 76 58V64H60V58Q60 50 50 50H12Z', 0, 'b'); box(30, 16, 8, 20, 'b'); box(18, 10, 32, 8, 'b'); path('M68 70Q78 84 68 90Q58 84 68 70Z', 0, 'a'); },
    forks() { for (const [x, y, s] of [[50, 90, 1]]) { const f = (x, y, l, w, d) => { line([[x, y], [x, y - l * .55]], 3 + d * 1.6, d % 2 ? 'b' : 'a'); if (d) for (const e of [-1, 1]) { line([[x, y - l * .55], [x + e * w, y - l * .8], [x + e * w, y - l]], 3 + d * 1.2, d % 2 ? 'b' : 'a'); f(x + e * w, y - l, l * .62, w * .5, d - 1); } }; f(x, y, 36 * s, 22, 3); } },
    hops() { path('M6 78Q14 62 22 78Q28 66 34 78Q38 70 42 78Q60 8 84 34', 5, 'a'); path('M70 30L94 28L80 48L79 37Z', 0, 'b'); },
    gasket() { const f = (x, y, s, d) => { if (!d) return poly([[x, y], [x + s, y], [x + s / 2, y - s * .866]], 'b'); f(x, y, s / 2, d - 1); f(x + s / 2, y, s / 2, d - 1); f(x + s / 4, y - s * .433, s / 2, d - 1); }; f(6, 88, 88, 3); },
    rough() { const p = []; for (let i = 0; i <= 64; i++) { let y = 0; for (let k = 0; k < 6; k++) y += .62 ** k * Math.cos(3 ** k * Math.PI * i / 64); p.push([6 + 88 * i / 64, 48 - y * 14]); } line(p, 5); box(6, 84, 88, 6, 'a'); },
    six() { const p = []; for (let i = 0; i < 6; i++) p.push([50 + 38 * Math.cos(i * T / 6), 50 + 38 * Math.sin(i * T / 6)]); for (let i = 0; i < 6; i++) for (let j = 0; j < i; j++) line([p[i], p[j]], 3.4, (i * j + i) % 3 ? 'a' : 'b'); p.forEach(q => disc(...q, 8, 'b')); },
    umbrella() { path('M8 50Q12 14 50 12Q88 14 92 50Q82 40 71 50Q60 40 50 50Q40 40 29 50Q18 40 8 50Z', 0, 'a'); path('M50 6V80Q50 92 40 92Q30 92 30 82', 6); },
    three() { path('M30 12H70V46H64V22H36V46H30Z', 0, 'b'); box(26, 46, 48, 12, 'a'); for (const x of [28, 48, 68]) line([[x + 2, 58], [x + (x - 48) * .2 + 2, 90]], 6); },
    empty() { g.lineWidth = 9; g.strokeStyle = plate.b; g.beginPath(); g.arc(50, 50, 28, 0, T); g.stroke(); line([[22, 82], [78, 18]], 7); },
    flame() { path('M50 6C58 26 80 38 76 64C74 84 62 92 50 92C36 92 24 82 24 64C24 50 34 46 36 32C44 38 46 44 46 50C54 40 54 22 50 6Z', 0, 'a'); path('M50 56C58 66 62 72 58 82C54 90 44 90 41 82C38 72 48 68 50 56Z', 0, 'b'); },
    needles() { for (const y of [22, 50, 78]) line([[6, y], [94, y]], 3, 'a'); for (const [x, y, a] of [[24, 30, .5], [50, 44, -1.1], [76, 28, 1.3], [32, 68, 2.4], [66, 70, .2]]) { const c = 13 * Math.cos(a), s = 13 * Math.sin(a); line([[x - c, y - s], [x + c, y + s]], 5); } },
    bath() { path('M8 50H92Q90 82 66 82H34Q10 82 8 50Z', 0, 'b'); line([[28, 84], [24, 92]], 6); line([[72, 84], [76, 92]], 6); path('M8 46Q20 36 32 46T56 46T80 46', 6, 'a'); path('M14 48V22Q14 12 24 14', 5); disc(66, 30, 5, 'a'); disc(76, 20, 3.5, 'a'); },
    bars() { for (let i = 0; i < 7; i++) { const h = 14 + 58 * Math.sin((i + .6) / 7 * 2.4); box(9 + i * 12, 86 - h, 10, h, i % 2 ? 'a' : 'b'); } path('M8 72Q36 -4 92 50', 4); },
    globe() { disc(50, 48, 38, 'a'); path('M50 10V86M12 48H88M50 10Q18 48 50 86M50 10Q82 48 50 86', 4, 'o'); path('M14 64Q30 26 44 58T66 30T86 60', 5); },
    gauss() { path('M6 76C30 74 32 14 50 14S70 74 94 76Q50 94 6 76Z', 0, 'b'); path('M29 62Q50 72 71 62L68 52Q50 60 32 52Z', 0, 'a'); },
    doors() { for (let i = 0; i < 3; i++) { box(8 + i * 30, 16, 24, 68, i === 1 ? 'a' : 'b'); disc(27 + i * 30, 52, 3, 'o'); } },
    spill() { path('M10 30H90V84H10Z', 0, 'b'); path('M36 56C22 44 36 34 48 42C56 30 74 42 66 54C78 62 64 78 52 70C42 80 26 70 36 56Z', 0, 'a'); for (let x = 14; x < 90; x += 9) { line([[x, 24], [x, 28]], 3); line([[x, 86], [x, 90]], 3); } },
    seeds() { for (let i = 0; i < 21; i++) { const r = 7.6 * Math.sqrt(i + .4), t = i * 2.39996; disc(50 + r * Math.cos(t), 48 + r * Math.sin(t), 4.6, i % 3 ? 'a' : 'b'); } },
    pot() { path('M26 40H70Q78 62 66 84H30Q18 62 26 40Z', 0, 'b'); path('M72 50Q92 46 86 62Q82 74 71 74', 6); path('M26 52Q8 50 8 36', 8); path('M30 38Q48 26 66 38Z', 0, 'a'); disc(48, 26, 5, 'a'); path('M36 62Q48 54 60 62', 4, 'a'); },
    ear() {},
  };
  return (ctx, name) => { g = ctx; P[name]?.(); };
})();

class Sheet {
  constructor(anisotropy = 4) {
    this.canvas = document.createElement('canvas'); this.canvas.width = W; this.canvas.height = H; this.ctx = this.canvas.getContext('2d', { alpha: false }); this.ctx.roundRect ||= function (x, y, w, h) { this.rect(x, y, w, h); };
    this.texture = new THREE.CanvasTexture(this.canvas); this.texture.flipY = false; this.texture.anisotropy = anisotropy; this.texture.generateMipmaps = true; this.texture.minFilter = THREE.LinearMipmapLinearFilter; this.draw();
    if (typeof FontFace !== 'undefined') Promise.all(Object.values(FACES).map(([name]) => new FontFace(name, `url(${new URL(`../../fonts/${name}.woff2`, import.meta.url)})`).load().then(f => document.fonts.add(f)))).then(() => { this.draw(); this.texture.needsUpdate = true; }).catch(() => {});   // without them the fallback faces stay
  }
  /** Text fitted into a box: as big as goes in. */
  text(str, face, x, y, w, h, { align = 'center', track = 0 } = {}) {
    const c = this.ctx, [name, rest, style] = FACES[face]; let px = h * 1.28; const set = () => { c.font = `${document.fonts?.check?.(`20px ${name}`) ? '' : style + ' '}${px}px ${name}, ${rest}`; }; set(); if ('letterSpacing' in c) c.letterSpacing = `${track}px`;
    let m = c.measureText(str), tall = (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) || px; const k = Math.min(1.6, w / Math.max(1, m.width), h / tall); px *= k; set(); m = c.measureText(str);
    c.textAlign = align; c.textBaseline = 'alphabetic'; c.fillText(str, align === 'center' ? x + w / 2 : x, y + h / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); if ('letterSpacing' in c) c.letterSpacing = '0px'; return m.width;
  }
  draw() {
    const c = this.ctx; c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.fillRect(0, 0, W, H); const plate = ['#f00', '#0f0', '#00f'];
    c.globalCompositeOperation = 'lighter';
    const name = (s, i) => { const at = strip(i); c.fillStyle = plate[at.plate - 1]; if (s[1]) { this.text(s[0], s[2], at.x + 10, at.y + 4, SW - 20, 37); this.text(s[1].toUpperCase(), 'G', at.x + 20, at.y + 46, SW - 40, 12, { track: 2 }); } else this.text(s[0], s[2], at.x + 8, at.y + 6, SW - 16, 52); };
    SHOPS.forEach((s, i) => name([s.name, s.sub, s.face], i)); EXTRA.forEach((s, i) => name(s, SHOPS.length + i));
    const tower = (word, face, t) => { c.fillStyle = plate[t.plate - 1]; const n = word.length, h = Math.min(66, (H - BY - 26) / n), y0 = t.y + ((H - BY) - n * h) / 2; [...word].forEach((l, i) => this.text(l, face, t.x + 5, y0 + i * h + 3, TW - 10, h - 6)); };
    SHOPS.forEach(s => { if (s.tall) tower(s.word, 'G', s.tall); }); tower('ASYMPTOTE', 'L', EXTRA.tall);
    c.globalCompositeOperation = 'source-over';
    SHOPS.forEach((s, i) => { if (!s.board) return; const { x, y } = s.board, w = BW, h = BH, r = i % 4; c.save(); c.translate(x, y); c.beginPath(); c.rect(1, 1, w - 2, h - 2); c.clip();
      const shape = q => { c.beginPath(); if (r === 1) c.ellipse(w / 2, h / 2, w / 2 - 3 - q, h / 2 - 3 - q, 0, 0, 7); else if (r === 2) { c.moveTo(3 + q, h - 3 - q); c.lineTo(3 + q, h * .42); c.arc(w / 2, h * .42 + 5, w / 2 - 3 - q, Math.PI, 0); c.lineTo(w - 3 - q, h - 3 - q); c.closePath(); } else c.roundRect(3 + q, 3 + q, w - 6 - 2 * q, h - 6 - 2 * q, r === 3 ? 26 : 9); };
      shape(0); c.fillStyle = '#0000ff'; c.fill(); shape(6); c.strokeStyle = '#00ffff'; c.lineWidth = 2.5; c.stroke();
      const top = r === 1 ? 15 : r === 2 ? 15 : 11, size = r === 1 ? 70 : 76; c.save(); c.translate(w / 2 - size / 2, top); c.scale(size / 100, size / 100); PICS(c, s.pic); c.restore();
      c.fillStyle = '#ff00ff'; const tw = r === 1 ? w * .66 : w * .80; this.text(s.word, s.face, (w - tw) / 2, r === 1 ? 86 : 91, tw, r === 1 ? 26 : 34); c.restore(); });
    ADS.forEach((a, i) => { c.save(); c.translate(i * AW, AY); c.beginPath(); c.rect(2, 2, AW - 4, AH - 4); c.clip(); this[a](c); c.restore(); });
  }
  _pic(c, name, x, y, s) { c.save(); c.translate(x, y); c.scale(s / 100, s / 100); PICS(c, name); c.restore(); }
  _ground(c, r = 0) { c.fillStyle = '#0000ff'; c.beginPath(); c.roundRect(4, 4, AW - 8, AH - 8, r); c.fill(); }
  _say(c, str, face, y, h, m = 18, plate = '#ff00ff') { c.fillStyle = plate; this.text(str, face, m, y, AW - 2 * m, h); }
  nolid(c) { this._ground(c, 14); this._pic(c, 'cup', 58, 16, 140); this._say(c, 'No Lid', 'C', 160, 74, 14); this._say(c, 'COFFEE, AS IT COMES', 'G', 246, 19, 28, '#00ffff'); }
  lids(c) { this._ground(c); this._say(c, 'LIDS.', 'C', 18, 82); this._pic(c, 'lid', 48, 88, 160); this._say(c, 'You’ll miss them.', 'S', 224, 36); }
  tea(c) { this._ground(c, 128); this._pic(c, 'pot', 68, 22, 120); this._say(c, 'TEA', 'L', 138, 50, 60); this._say(c, 'a perfectly good', 'S', 196, 24, 46, '#00ffff'); this._say(c, 'second choice', 'S', 224, 24, 62, '#00ffff'); }
  phi(c) { this._ground(c); let x = 24, y = 62, w = 208, h = 208 / 1.618; c.fillStyle = '#00ffff'; c.fillRect(x, y, w, h); c.strokeStyle = '#ff00ff'; c.lineWidth = 5; for (let i = 0; i < 7; i++) { const s = Math.min(w, h), k = i % 4; c.strokeStyle = '#0000ff'; c.lineWidth = 2.5; c.strokeRect(x, y, w, h); c.strokeStyle = '#ff00ff'; c.lineWidth = 5; c.beginPath(); if (k === 0) { c.arc(x + s, y + s, s, Math.PI, 1.5 * Math.PI); x += s; w -= s; } else if (k === 1) { c.arc(x, y + s, s, -Math.PI / 2, 0); y += s; h -= s; } else if (k === 2) { c.arc(x + w - s, y, s, 0, Math.PI / 2); w -= s; } else { c.arc(x + s, y + h - s, s, Math.PI / 2, Math.PI); h -= s; } c.stroke(); } this._say(c, 'PHI BISCUITS', 'G', 14, 40); this._say(c, 'in exactly the right', 'S', 200, 26, 30); this._say(c, 'proportions', 'S', 230, 30, 60); }
  sleep(c) { this._ground(c, 14); c.fillStyle = '#00ffff'; c.beginPath(); c.arc(128, 92, 66, 0, 7); c.fill(); c.fillStyle = '#0000ff'; c.beginPath(); c.arc(156, 74, 56, 0, 7); c.fill(); for (const [x, y, r] of [[170, 60, 5], [200, 96, 4], [186, 26, 3.5], [50, 34, 4], [222, 50, 3]]) { c.fillStyle = '#ff00ff'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } this._say(c, 'SLEEP', 'L', 170, 52); this._say(c, 'ask for it by name', 'S', 232, 26, 40); }
  steady(c) { this._ground(c); this._say(c, 'STEADY HANDS', 'G', 14, 52); this._pic(c, 'cup', 80, 66, 96); c.fillStyle = '#ff00ff'; c.beginPath(); c.roundRect(52, 160, 152, 9, 4); c.fill(); this._say(c, 'evening classes', 'S', 182, 38, 26, '#00ffff'); this._say(c, 'BRING A TRAY', 'G', 232, 24, 60); }
  geese(c) { this._ground(c); this._say(c, 'GEESE', 'C', 12, 58); const p = new Path2D('M60 226Q50 176 104 170Q150 172 158 146V104Q158 84 176 84Q194 84 194 100L216 108L194 114V152Q196 208 140 226Z'); c.fillStyle = '#ff00ff'; c.fill(p); c.fillStyle = '#0000ff'; c.beginPath(); c.arc(180, 98, 3.5, 0, 7); c.fill(); c.fillStyle = '#00ffff'; c.fill(new Path2D('M194 100L218 108L194 114Z')); c.fill(new Path2D('M92 190Q120 180 146 194Q124 212 92 206Z')); this._say(c, 'avoid eye contact', 'G', 238, 26, 26); }
  nothing(c) { this._ground(c, 14); this._say(c, 'NOTHING', 'G', 30, 84, 16); this._say(c, 'now with', 'S', 128, 34, 70, '#00ffff'); this._say(c, '20% more', 'C', 172, 56, 20); this._say(c, 'WHERE NOTHING IS SOLD', 'G', 244, 18, 30, '#00ffff'); }
}

// ---- shop fronts ----------------------------------------------------------------------------------------------
const FRONT = { GLASS: 1, PAINT: 2, FASCIA: 3, CLOTH: 4, SKIRT: 5, CHEEK: 6 };
function frontModel() {
  const k = new Mason(), span = [-.5, .5]; k.paint('#fff');
  k.as(FRONT.GLASS).sheet([[0, 0, .07, -.5, GROUND], [0, 0, .07, .5, GROUND], [0, -.66, .07, .5, TOP], [0, -.66, .07, -.5, TOP]], [0, 0, 1]);
  for (const s of [-1, 1]) k.as(FRONT.PAINT).pin(s * .5, [GROUND, TOP]).add([[-.13, .28], [.13, .28]].flatMap(([x, z]) => [[-.001, GROUND], [-.68, TOP]].map(([y, f]) => ({ p: [-s * .13 + x, y, z], n: [0, 0, 1], fit: [s * .5, f], g: 0 }))), [0, 2, 3, 0, 3, 1]).add([[-.13, -1], [.13, 1]].flatMap(([x, e]) => [[.0, e], [.28, e]].flatMap(([z]) => [[-.001, GROUND], [-.68, TOP]].map(([y, f]) => ({ p: [-s * .13 + x, y, z], n: [e, 0, 0], fit: [s * .5, f], g: e })))), [0, 2, 3, 0, 3, 1, 4, 7, 6, 4, 5, 7]);
  k.as(FRONT.FASCIA).pin(span, TOP).box([-.02, .58, .34], { at: [0, -.39, .17], skip: 'nz py' }).as(FRONT.PAINT).paint('#efe6ea').box([.14, .11, .50], { at: [0, -.055, .25], skip: 'nz' }).paint('#fff');
  // awnings: bit 1 a slope with a skirt, bit 2 a round hood
  const slope = (pts, bit) => { k.only(bit); for (let i = 0; i < pts.length - 1; i++) { const [z0, y0] = pts[i], [z1, y1] = pts[i + 1], L = Math.hypot(z1 - z0, y1 - y0), n = [0, (z1 - z0) / L, (y0 - y1) / L]; k.as(FRONT.CLOTH).sheet([[.16, y1, z1, -.5, TOP], [-.16, y1, z1, .5, TOP], [-.16, y0, z0, .5, TOP], [.16, y0, z0, -.5, TOP]], n, [[0, 1], [1, 1], [1, 0], [0, 0]]); }
    const [ze, ye] = pts[pts.length - 1]; k.as(FRONT.SKIRT).sheet([[.16, ye - .3, ze, -.5, TOP], [-.16, ye - .3, ze, .5, TOP], [-.16, ye, ze, .5, TOP], [.16, ye, ze, -.5, TOP]], [0, 0, 1], [[0, 0], [0, 0], [0, 1], [0, 1]]);
    for (const s of [-1, 1]) k.as(FRONT.CHEEK).add([[pts[0][0], ye - .02], ...pts].map(([z, y]) => ({ p: [-s * .16, y, z], n: [s, 0, 0], fit: [s * .5, TOP], uv: [z, y] })), pts.slice(1).flatMap((_, i) => s > 0 ? [0, i + 2, i + 1] : [0, i + 1, i + 2]), {}); k.only(0); };
  slope([[.30, -.72], [1.5, -1.36]], 1); slope([[.30, -.70], [.78, -.76], [1.18, -.98], [1.40, -1.36]], 2);
  return k.build();
}
const FRONT_INK = /* glsl */`
uniform sampler2D uSheet;
// One plate of the sheet, sharpened when it is magnified. r: rectangle, uv from the bottom left.
vec3 plates(vec4 r, vec2 uv){ vec2 at = mix(vec2(r.x, r.w), vec2(r.z, r.y), uv), w = fwidth(at * vec2(2048., 1024.)); vec3 m = texture(uSheet, at).rgb; return clamp((m - .5) / clamp(max(w.x, w.y), .25, 1.) + .5, 0., 1.); }
float one(vec3 m, float plate){ return plate < 1.5 ? m.r : plate < 2.5 ? m.g : m.b; }
`;
const GOODS = /* glsl */`
// What stands on the shelves. q: metres along and up from the display floor. Colour, and how much of the pixel it covers.
vec4 goods(vec2 q, int kind, float seed, vec2 px){
  float rowH = kind == ${G.CLOTHES} || kind == ${G.TABLES} ? 9. : kind == ${G.WASHERS} ? .9 : .66, w = kind == ${G.BOOKS} ? .085 : kind == ${G.BOTTLES} ? .24 : kind == ${G.WASHERS} ? .8 : kind == ${G.CLOTHES} ? .46 : kind == ${G.TABLES} ? 1.5 : .46;
  if (kind == ${G.NOTHING}) return vec4(0.);
  float row = floor(q.y / rowH), y = q.y - row * rowH, c = floor(q.x / w), x = (fract(q.x / w) - .5) * w, k = h12(vec2(c, row) + seed * 57.), k2 = fract(k * 17.3), d = 1.; vec3 col = swatch(k2 > .5 ? 15. : 2., k * 5.7);
  if (kind == ${G.MIXED}) { int m = int(fract(k * 23.7) * 5.); kind = m == 0 ? ${G.BOTTLES} : m == 1 ? ${G.ROUND} : m == 2 ? ${G.DISCS} : m == 3 ? ${G.HATS} : ${G.BOXES}; }
  if (kind == ${G.BOOKS}) d = max(abs(x) - .038, abs(y - .20 - .05 * k) - .17 - .06 * k) + step(.93, k2);
  else if (kind == ${G.BOTTLES}) { d = min(max(abs(x) - .075, abs(y - .16) - .13), max(abs(x) - .028, abs(y - .33) - .09)); if (y > .10 && y < .20 && abs(x) < .07) col = vec3(1., .95, .84); }
  else if (kind == ${G.ROUND}) { d = length(vec2(x, y - .20)) - .15; if (k2 > .5) d = max(d, .05 - length(vec2(x, y - .20))); }
  else if (kind == ${G.CLOTHES}) { float t = 1.78 - q.y; d = max(abs(x) - .09 - .10 * clamp(t * .8, 0., 1.) - .05 * step(abs(t - .16), .12), abs(t - .50) - .46 - .10 * k); }
  else if (kind == ${G.BOXES}) { d = max(abs(x) - .12 - .08 * k, abs(y - .15 - .08 * k2) - .13 - .08 * k2); if (abs(x) < .022) col = vec3(1., .95, .84); }
  else if (kind == ${G.DISCS}) { float r = length(vec2(x, y - .24)); d = r - .18; if (r < .05) col = vec3(1., .95, .84); else if (k2 > .55) col = mix(vec3(.25, .2, .34), vec3(1., .96, .88), step(.5, k)); }
  else if (kind == ${G.WASHERS}) { d = max(abs(x) - .36, abs(y - .42) - .42); float r = length(vec2(x, y - .42)); col = vec3(.96, .95, .93); if (r < .27) col = vec3(.55, .60, .72); if (r < .20) { float a = atan(x, y - .42) + uTime * (2. + k); col = mix(vec3(.45, .62, .78), swatch(15., k * 3.), step(.25, sin(a * 2. + r * 9.))); } }
  else if (kind == ${G.PLANTS}) { d = max(abs(x) - .10 + (y < .2 ? (.2 - y) * .2 : 9.), -y); float leaf = length(vec2(x * 1.1, y - .38)) - .17 - .05 * sin(atan(x, y - .38) * 7. + k * 6.); if (y < .2) col = vec3(.85, .48, .36); else col = swatch(12., k * 3.); d = min(d, leaf); }
  else if (kind == ${G.HATS}) { d = min(max(length(vec2(x, (y - .22) * 1.2)) - .13, .22 - y), max(abs(x) - .20, abs(y - .22) - .025)); if (abs(x) < .012 && y < .2) { d = -1.; col = vec3(.4, .3, .4); } }
  else {                                                                                       // people at little tables, under lamps
    float sit = step(.25, k), hx = x + .36 * (k2 > .5 ? 1. : -1.); d = min(length(vec2(hx, y - 1.02)) - .12, max(abs(hx) - .17 + max(y - .7, 0.) * .3, abs(y - .45) - .45)) + (1. - sit) * 9.; col = swatch(2., k * 7.); if (y > .9) col = mix(vec3(.35, .24, .26), vec3(.75, .50, .36), step(.5, fract(k * 31.)));
    float tab = min(max(abs(x) - .30, abs(y - .62) - .025), max(abs(x) - .03, y - .6)); if (tab < d) { d = tab; col = vec3(.36, .25, .30); } float lamp = max(length(vec2(x, (y - 1.72) * 1.3)) - .17, 1.70 - y); if (lamp < d) { d = lamp; col = vec3(.93, .42, .32); } }
  return vec4(col, fill(d, max(px.x, px.y)));
}`;
const frontInk = sheet => cityInk({
  name: 'fronts', side: THREE.DoubleSide, uniforms: { ...CITY, uSheet: { value: sheet } }, fdecl: TOOLS + FRONT_INK + GOODS, surface: /* glsl */`
  // iArt: door side, goods, plate, trade (0 shut, 1 open, 2 always glowing) · iPal: paint, letters, awning, awning's other stripe
  int part = int(vPart + .5); vec2 px = fwidth(vLocal.xy) + 1e-4; float W = vFit.x, top = vFit.y - .66, u = vLocal.x + W * .5, y = vLocal.y, B = 3. + floor(vInst.x * 190.); vec3 paint = rgb(vPal.x), ivory = vec3(1., .95, .86); float bits = vInst.z;
  bool facing = abs(vLocal.z - .07) < .01;
  if (part == ${FRONT.PAINT}) { s.col = paint * vCol; s.id = B + vFid * 3.; }
  else if (part == ${FRONT.FASCIA}) {
    s.col = paint * .97; s.id = B + 1.; float w = min(W - .5, 4.3), h = w / 8.; vec2 q = vec2(vLocal.x / w + .5, (y - vFit.y + .39) / h + .5); float t = one(plates(vWin, clamp(q, 0., 1.)), vArt.z) * step(abs(q.x - .5), .5) * step(abs(q.y - .5), .5) * step(.33, vLocal.z);
    s.col = mix(s.col, rgb(vPal.y), t); s.emis = t * .8 * step(.5, vArt.w);
  }
  else if (part >= ${FRONT.CLOTH}) {                                                            // canvas, in stripes
    float c = floor(vLocal.x / .34 + 60.), odd = mod(c, 2.), blur = smoothstep(.14, .34, px.x); s.col = mix(mix(rgb(vPal.z), rgb(vPal.w), odd), mix(rgb(vPal.z), rgb(vPal.w), .5), blur); s.id = B + 30. + odd * step(px.x, .09); s.n = part == ${FRONT.CHEEK} ? s.n : s.n;
    if (part == ${FRONT.CHEEK}) { s.col = rgb(vPal.z) * .94; s.id = B + 33.; }
    if (part == ${FRONT.SKIRT}) { float f = (fract(vLocal.x / .34 + 60.) - .5) * 2.; if (px.x < .12 && vUv.y < .42 * f * f) discard; s.id = B + 34. + odd * step(px.x, .09); s.col *= .97; }
    s.emis = .16 * step(.5, vArt.w);
  }
  else {
    float side = vArt.x, e = .26, ud = side < 0. ? u - e : W - e - u, night = smoothstep(.12, .7, uNight); int kind = int(vArt.y + .5); bool open = vArt.w > .5; s.id = B + 2.;
    s.col = paint * .9; float dw = 1.08; bool door = ud < dw;
    float uw = side < 0. ? u - e - dw - .1 : u - e, ww = W - 2. * e - dw - .1, sill = .46, head = top - .10;
    vec3 warm = mix(vec3(.64, .47, .47), lamplight(vInst.x * 3.) * 1.02, open ? .30 + .62 * max(night, vArt.w > 1.5 ? .9 : 0.) : 0.); warm *= mix(1., .80, night);
    if (kind == ${G.SHUT}) {                                                                    // shutters down, and a note
      float slat = strip(fract(y / .15) * .15 - .075, .018, px.y) * (1. - smoothstep(.05, .1, px.y)); s.col = vec3(.66, .65, .74) * (1. - .16 * slat); if (y < .1) s.col *= .8;
      vec2 n = vec2(vLocal.x - .3, y - 1.55); if (max(abs(n.x) - .34, abs(n.y) - .24) < 0.) { s.col = ivory; s.id = B + 5.; if (abs(fract(n.y / .11) - .5) < .16 && abs(n.x) < .24 && px.x < .06) s.col = vec3(.45, .38, .5); }
    } else if (door) {
      float dx = ud - dw * .5; s.col = paint * .72; s.id = B + 4.; if (abs(dx) < dw * .5 - .10 && y < 2.32) { s.col = mix(paint, ivory, .12); s.id = B + 6.; if (abs(dx) < dw * .5 - .24 && y > .95 && y < 2.15) { s.col = warm; s.emis = open ? .6 : 0.; s.id = B + 7.; vec2 n = vec2(dx, y - 1.72); if (max(abs(n.x) - .17, abs(n.y) - .09) < 0.) { s.col = ivory; s.emis = .3; s.id = B + 8.; } } if (length(vec2(dx - .36, y - 1.05)) < .04) s.col = vec3(.95, .76, .35); }
      if (y > 2.46 && y < head && abs(dx) < dw * .5 - .10) { s.col = warm; s.emis = open ? .6 : 0.; s.id = B + 9.; }
    } else if (uw > 0. && uw < ww && y > sill && y < head) {
      float n = max(1., floor(ww / 1.45 + .4)), pw = ww / n, xx = (fract(uw / pw) - .5) * pw, bar = max(strip(pw * .5 - abs(xx), .035, px.x), max(strip(y - head + .52, .03, px.y), max(1. - smoothstep(0., 1., (y - sill) / .07), smoothstep(0., 1., (y - head + .06) / .05))));
      vec2 q = vec2(uw, y - sill - .12); float near = 1. - smoothstep(.10, .20, px.x); vec3 back = warm * mix(.86, 1.06, smoothstep(0., 2.2, q.y)); vec4 g = goods(q, kind, vInst.x, px);
      float shelf = kind == ${G.CLOTHES} || kind == ${G.TABLES} || kind == ${G.WASHERS} ? 0. : strip(q.y - floor(q.y / .66 + .5) * .66 + .02, .022, px.y); back = mix(back, back * .70, shelf);
      vec3 c = mix(back, mix(g.rgb * mix(.80, .72, night), back, .12), g.a * near * step(q.y, head - sill - .62)); if (near < 1. ) c = mix(c, mix(back, swatch(15., floor(uw / .9) * .37 + vInst.x), .22 * step(q.y, 1.2)), 1. - near);
      vec3 sky = raw(mirrored(s.n, V, vec2(0.)), s.n); float glint = step(abs(fract((uw + q.y * .62) / 2.7 + vInst.x) - .5), .055) + step(abs(fract((uw + q.y * .62) / 2.7 + vInst.x) - .62), .02); c = mix(c, sky, (.16 + .22 * glint) * (1. - night) * (vArt.w > 1.5 ? .5 : 1.));
      if (bits > .5 && y > top - .75) c *= .80;                                                  // the awning's shade
      s.col = mix(c, paint, bar); s.emis = (open ? .62 - .30 * g.a * near * step(q.y, head - sill - .62) : 0.) * (1. - bar); if (vArt.w > 1.5) s.emis = (1. - bar) * 1.55; s.id = B + 10.; if (px.x < .06 && bar > .5) s.id = B + 11.;
    } else if (y < sill) { float n = max(1., floor(ww / 1.45 + .4)), pw = ww / n, xx = (fract(uw / pw) - .5) * pw; if (uw > 0. && uw < ww && abs(xx) < pw * .5 - .14 && y > .12 && y < sill - .1) { s.col = paint * 1.03; if (px.x < .06) s.id = B + 12.; } }
  }` });

// ---- signs ----------------------------------------------------------------------------------------------------
/** A card that faces whoever comes down the street. Bits 1, 2: hung from an arm, wall on the right, left. Bits 3, 4: held by two struts. */
function signModel() {
  const k = new Mason(); k.paint('#fff').as(1).sheet([[0, 0, 0, -.5, GROUND], [0, 0, 0, .5, GROUND], [0, 0, 0, .5, TOP], [0, 0, 0, -.5, TOP]], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  k.iron().as(2); for (const [b, s] of [[1, 1], [2, -1]]) { k.only(b).pin(s > 0 ? [-.5, .5] : [-.5, .5], TOP).add([[-1, .11], [1, .11], [1, .16], [-1, .16]].map(([e, y]) => ({ p: [e === s ? s * .3 : -s * -.04, y, .02], n: [0, 0, 1], fit: [e * .5, TOP] })), [0, 1, 2, 0, 2, 3], { one: true }).pin(s * .5, TOP).box([.04, .5, .04], { at: [s * .28, -.1, .02], one: true }); for (const e of [-.32, .32]) k.pin(e, TOP).box([.03, .16, .03], { at: [0, .06, .01], one: true }); }
  for (const [b, s] of [[3, 1], [4, -1]]) for (const [f, y] of [[TOP, -.7], [GROUND, .7]]) k.only(b).pin(s * .5, f).box([.34, .06, .05], { at: [s * .16, y, 0], one: true });
  return k.build();
}
const signInk = sheet => cityInk({
  name: 'signs', uniforms: { ...CITY, uSheet: { value: sheet } }, fdecl: TOOLS + FRONT_INK,
  local: `if (inst.z > .5 && inst.z < 3.5 && aFit.w < 1.5) { float a = (sin(uTime * 1.7 + inst.y * 40.) * .03 + uWind * .07) , h = iFit.y - p.y; p.z += sin(a) * h; }`,
  surface: /* glsl */`
  // iArt: plate (0 all three), glow of the letters, glow of the board, 1 painted on brick · iPal: board, letters, ornament
  int part = int(vPart + .5); vec2 q = vUv; vec3 m = plates(vWin, q); float B = 5. + floor(vInst.x * 190.); s.id = B;
  if (part == 2) { s.col = vec3(.27, .24, .38); s.id = B + 9.; }
  else {
    float ink_ = vArt.x < .5 ? m.r : one(m, vArt.x), a = vArt.x < .5 ? m.b : 1., orn = vArt.x < .5 ? m.g : 0.; if (a < .5) discard;
    if (vArt.x > .5 && vArt.w < -.5) { vec2 e = min(q, 1. - q) * vFit.xy; float r = abs(min(e.x, e.y) - .085), pxx = fwidth(e.x) + fwidth(e.y); orn = strip(r, .022, pxx * .7); }
    s.col = mix(mix(rgb(vPal.x), rgb(vPal.z), orn * (1. - ink_)), rgb(vPal.y), ink_); s.emis = mix(mix(vArt.z, vArt.y * .8, orn), vArt.y, ink_);
    if (vArt.w > .5) {                                                                           // years of weather, and the brick showing through
      vec2 w = q * vFit.xy; float px = max(fwidth(w.x), fwidth(w.y)), near = 1. - smoothstep(.03, .07, px); float row = floor(w.y / .165), jx = w.x / .44 + .5 * mod(row, 2.), line = max(strip((fract(w.y / .165) - .5) * .165 - .0825 * sign(fract(w.y / .165) - .5), .012, px), strip((fract(jx) - .5) * .44 - .22 * sign(fract(jx) - .5), .014, px)); if (vArt.w < 1.5 && vnoise(w * .8 + vInst.x * 50.) + .35 * h12(vec2(floor(jx), row)) > 1.02) discard; s.col *= 1. - .12 * line * near; s.col = mix(s.col, vec3(.86, .78, .80), .10); }
    else s.emis = max(s.emis, 1.10 * step(.001, s.emis));
  }` });

// ---- who gets which shop ----------------------------------------------------------------------------------------
const AWN = ['coral', 'teal', 'gold', 'rose', 'navy', 'forest', 'plum'].map(c => I[c]), PER_BLOCK = 19;
export class Signs {
  constructor(engine) { this.sheet = new Sheet(Math.min(8, engine.renderer.capabilities.getMaxAnisotropy())); this.fronts = new Stock(frontModel(), frontInk(this.sheet.texture), 96); this.signs = new Stock(signModel(), signInk(this.sheet.texture), 110); this.stocks = [this.fronts, this.signs]; }
  reset(seed) { const R = new Rng(hash32(seed + ':shops')); this.deck = SHOPS.map((_, i) => i).slice(2); for (let i = this.deck.length - 1; i > 0; i--) { const j = R.int(i + 1); [this.deck[i], this.deck[j]] = [this.deck[j], this.deck[i]]; } }
  /** Give every house on a block its shops and signs: h.fronts and h.signs, ready for the stocks. */
  dress(block, seed) {
    const R = new Rng(hash32(seed + ':trade:' + block.n)); let turn = block.n * PER_BLOCK; const next = () => SHOPS[this.deck[turn++ % this.deck.length]], market = block.info.scene === 'market';
    for (const h of block.all) {
      h.fronts = []; h.signs = []; const sd = h.side, dir = sd > 0 ? 1 : -1, G0 = h.fit[1];
      const front = (shop, w, s, x, ry, o = {}) => h.fronts.push({ s, x, ry, y: 0, dat: [R.next(), h.dat[1], o.awning ?? (shop.goods === G.SHUT ? 0 : R.chance(market ? .95 : .7) ? (R.chance(.8) ? 1 : 2) : 0), 0], fit: [w, G0 - .06, 0, 0], win: shop.strip.at, art: [o.door ?? R.sign(), shop.goods, shop.strip.plate, shop.goods === G.SHUT ? 0 : o.glow || 1], pal: [pack(shop.inks[0]), pack(shop.inks[1]), pack(o.cloth || R.pick(AWN)), pack('#fff4e0')], extra: o });
      const sign = (at, w, tall, s, x, y, ry, o) => h.signs.push({ s, x, ry, y, dat: [R.next(), h.dat[1], o.bits || 0, 0], fit: [w, tall, 0, 0], win: at, art: [o.plate || 0, o.glow ?? .85, o.back ?? .35, o.brick || 0], pal: o.inks.map(c => typeof c === 'number' ? c : pack(c)).concat(0) });
      const blade = (shop, s, up = 0) => { if (shop.tall) { const w = .78, t = w * (H - BY) / TW * .86; sign(shop.tall.at, w, t, s, sd * (6.5 - .34 - w / 2), G0 + .5 + up, 0, { plate: shop.tall.plate, bits: sd > 0 ? 4 : 8, inks: shop.inks, glow: 1, back: .2, brick: -1 }); } else { const w = 1.55; sign(shop.board.at, w, w * BH / BW, s, sd * (6.5 - .32 - w / 2), G0 + .12 + up, 0, { bits: sd > 0 ? 1 : 2, inks: shop.inks, glow: .8, back: .45 }); } };
      const trade = shop => ({ cloth: shop.inks[0] === I.stone ? undefined : R.chance(.6) ? shop.inks[0] : undefined });
      if (h.shops) {
        const cafe = h.type === 'cafe', n = h.w < 7.3 ? 1 : 2, w = (h.w - .3) / n; let first = null;
        for (let i = 0; i < n; i++) {
          const shop = cafe ? SHOPS[0] : block.n === 0 && sd > 0 && h.after && !block.lids ? (block.lids = true, SHOPS[1]) : next(), s = h.a + .15 + w * (i + .5); first ||= shop;
          front(shop, w - .08, s, sd * 6.5, h.ry, { ...trade(shop), ...(cafe ? { awning: 1, cloth: I.coral, glow: 2, door: i ? 1 : -1 } : {}) });
          if (!cafe && (i === 0 || R.chance(.75))) blade(shop, h.a + .5 + w * i + R.range(0, .8), R.range(0, .35));
        }
        if (cafe) { blade(SHOPS[0], h.a + 1.2); blade(SHOPS[0], h.a + 7.4, .1); }      // the second one clear of Lids, next door
        if (h.corner) front(first, 4.6, h.a, sd * (6.5 + .35 + 2.3), 0, { ...trade(first), ...(cafe ? { awning: 1, cloth: I.coral, glow: 2 } : {}), door: -sd });
      }
      if (h.end === 'advert') {
        const k = h.type === 'cafe' ? 0 : 1 + R.int(7), y = h.corner ? G0 + .55 : Math.max(h.after + .9, G0 + .6), room = h.high - y - .7, tall = Math.min(5.6, room), w = tall * AW / AH; if (tall > 2.6) { const inks = k ? R.pick([['#f6e3c4', I.ink, I.coral], ['#2f6f73', I.cream, I.gold], ['#dd6a52', I.cream, I.ink], ['#e9b84c', I.ink, I.brick], ['#4a5588', I.cream, I.rose]]) : [I.cream, I.brick, I.coral]; sign(rect(k * AW, AY, AW, AH, 3), w, tall, h.a - .03, sd * (6.5 + .55 + w / 2), y, 0, { inks, glow: k ? 0 : .5, back: k ? 0 : .5, brick: k ? 1 : 2 }); }
      }
      if (h.type === 'cinema') {
        const mid = h.s, film = R.chance(.5) ? [1, 2] : [4, 5], paper = '#fff4dc'; sign(EXTRA.tall.at, .84, 8.0, mid - .22, sd * (6.5 - 1.3), G0 + 1.25, 0, { plate: 3, inks: [h.pal[2], I.cream, I.gold], glow: 1.2, back: 0 });
        film.forEach((f, i) => { const e = extra(f), w = 2.5 - i * .5; sign(e.at, w, w / 8, mid - 3.57, sd * (6.5 - 1.17), G0 - 1.15 - i * .36, -sd * .515, { plate: e.plate, inks: [paper, I.ink, I.ink], glow: 0, back: .2 }); });
      }
      if (h.type === 'hall') { const e = extra(3); sign(e.at, 7.2, .9, h.s, sd * (6.5 - .06), h.high - 1.0, h.ry, { plate: e.plate, inks: [h.pal[1], h.pal[2], I.ink], glow: 0, back: 0 }); }
    }
  }
  begin(base) { for (const k of this.stocks) k.begin(base); }
  put(h) { for (let i = 0; i < h.fronts.length; i++) this.fronts.put(h.fronts[i]); for (let i = 0; i < h.signs.length; i++) this.signs.put(h.signs[i]); }
  end() { for (const k of this.stocks) k.end(); }
}
