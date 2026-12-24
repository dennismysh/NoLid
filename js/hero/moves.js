// What the barista does, as numbers. Every move fills one pose P: where hips, chest, head, feet, free hand and mug should be
// at this moment. Moves know nothing about each other; barista.js carries the difference over when one follows another.
//
// All in the barista's own frame: x to their left, y up, z the way they face. Metres and radians.
// Turns: pitch + leans forward, yaw + turns to their left, roll + tips to their right.
import { clamp, lerp, smooth } from '../core/rng.js';

const NAMES = [
  'HX', 'HY', 'HZ', 'HP', 'HW', 'HR',             // hips: shift from standing, then pitch, yaw, roll
  'CP', 'CW', 'CR', 'NP', 'NW', 'NR',             // chest and head: pitch, yaw, roll (each measured from upright, not from the part below)
  'SL', 'SR',                                     // shoulders: lift, left and right
  'LX', 'LL', 'LZ', 'LP', 'LW', 'LK',             // left foot: across, lift of its lowest point above the ground, forward; pitch (toe down +), yaw; knee out
  'RX', 'RL', 'RZ', 'RP', 'RW', 'RK',             // right foot
  'AX', 'AY', 'AZ', 'EX', 'EY', 'EZ',             // free hand from its shoulder, and which way that elbow points
  'AP', 'AW', 'AR', 'CURL', 'CUP',                // free wrist: bend, twist, tilt; fingers 0 open … 1 fist; CUP 1: it holds the other side of the mug
  'MX', 'MY', 'MZ', 'MW', 'TIP', 'OX', 'OY', 'OZ',  // the fist with the mug: place, handle direction, how far the mug is tipped over; elbow
  'BROW', 'WORRY', 'SMILE', 'OPEN', 'SKEW', 'LIDS', 'EYEX', 'EYEY',   // face
];
export const N = NAMES.length;
export const [HX, HY, HZ, HP, HW, HR, CP, CW, CR, NP, NW, NR, SL, SR, LX, LL, LZ, LP, LW, LK, RX, RL, RZ, RP, RW, RK, AX, AY, AZ, EX, EY, EZ, AP, AW, AR, CURL, CUP, MX, MY, MZ, MW, TIP, OX, OY, OZ, BROW, WORRY, SMILE, OPEN, SKEW, LIDS, EYEX, EYEY] = NAMES.keys();
/** How quickly each number lets go of the last move: feet and mug at once, the trunk with some weight, the face slowly. */
export const HASTE = Float32Array.from(NAMES, (n, i) => i >= BROW ? 11 : i >= MX ? 17 : i >= AX ? 15 : i >= LX ? 24 : i >= NP ? 13 : 16);

const TAU = Math.PI * 2, frac = x => x - Math.floor(x), { sin, cos, max, min, abs } = Math;
const UPPER = .29, LOWER = .27;                    // arm lengths, as in rig.js

/** Acting by numbers: the value at time t through [time, value] pairs, eased in between. */
function act(t, keys) { let a = keys[0]; for (const b of keys) { if (t < b[0]) return lerp(a[1], b[1], smooth(a[0], b[0], t)); a = b; } return a[1]; }

/** Free arm by its joints: a swings it forward, b lifts it out to the side, c bends the elbow, d turns the forearm in across the body. */
function swing(P, a, b, c, d = 0) {
  const ux = sin(b) * cos(a), uy = -cos(b) * cos(a), uz = sin(a), y = -cos(a + c), x = -sin(d) * sin(a + c), z = cos(d) * sin(a + c);
  P[AX] = ux * UPPER + (x * cos(b) - y * sin(b)) * LOWER; P[AY] = uy * UPPER + (x * sin(b) + y * cos(b)) * LOWER; P[AZ] = uz * UPPER + z * LOWER; P[EX] = ux; P[EY] = uy; P[EZ] = uz;
}
function wrist(P, bend, twist, tilt, curl) { P[AP] = bend; P[AW] = twist; P[AR] = tilt; P[CURL] = curl; }
/** Where the mug is carried: out to the side, at head height, a little ahead of the shoulder. */
function carry(P, x = -.645, y = 1.475, z = .10, turn = .42) { P[MX] = x; P[MY] = y; P[MZ] = z; P[MW] = turn; P[TIP] = 0; P[OX] = -.35; P[OY] = -1; P[OZ] = -.30; P[CUP] = 0; }
function face(P, brow, worry, smile, open = 0, skew = 0) { P[BROW] = brow; P[WORRY] = worry; P[SMILE] = smile; P[OPEN] = open; P[SKEW] = skew; P[LIDS] = 1; P[EYEX] = 0; P[EYEY] = 0; }
function foot(P, i, x, lift, z, pitch, yaw, knee) { P[i] = x; P[i + 1] = lift; P[i + 2] = z; P[i + 3] = pitch; P[i + 4] = yaw; P[i + 5] = knee; }

// ---- running ------------------------------------------------------------------------------------------------
// One foot through a whole stride. Turn 0 is the moment it lands, which is a half beat to the hair; it leaves the ground at PUSH.
const PUSH = .24;
const STRIDE = loop([  // turn, forward, lift, pitch, out
  [0,    .200, 0,    -.16, 0],    [.05,  .085, 0,    0,    0],     [.12, -.080, 0,    .05,  0],     [.18, -.235, 0,    .38, .004],
  [.24, -.385, .004, .86,  .008], [.32, -.510, .170, 1.46, .022],  [.41, -.480, .375, 1.76, .036],  [.51, -.285, .440, 1.60, .034],
  [.61, -.010, .385, 1.08, .020], [.71,  .235, .325, .46,  .006],  [.81,  .390, .250, .02, -.002],  [.91,  .370, .105, -.26, -.002],
]);
/** Smooth closed curve through rows [t, …values] with t in 0..1. */
function loop(rows) {
  const n = rows.length, at = i => { const k = ((i % n) + n) % n, turns = Math.floor(i / n); return [rows[k][0] + turns, rows[k]]; };
  const slope = rows.map((_, i) => { const [a, A] = at(i - 1), [b, B] = at(i + 1); return A.map((v, c) => c ? (B[c] - v) / (b - a) : 0); });
  return (t, out) => {
    let i = n - 1; while (rows[i][0] > t) i--; const a = rows[i], j = (i + 1) % n, b = rows[j], h = (j ? b[0] : 1) - a[0], u = (t - a[0]) / h, u2 = u * u, u3 = u2 * u;
    for (let c = 1; c < a.length; c++) out[c - 1] = (2 * u3 - 3 * u2 + 1) * a[c] + (u3 - 2 * u2 + u) * h * slope[i][c] + (3 * u2 - 2 * u3) * b[c] + (u3 - u2) * h * slope[j][c];
    return out;
  };
}
const step = [0, 0, 0, 0];
function stride(P, i, sd, turn, long, high, push) {
  const t = turn < push ? turn / push * PUSH : PUSH + (turn - push) / (1 - push) * (1 - PUSH); STRIDE(t, step);     // the faster, the shorter the foot stays down
  foot(P, i, sd * (.062 + step[3]), max(0, step[1]) * high, step[0] * long - .02, step[2] * lerp(.8, 1, high), sd * (.06 + step[3] * 3), sd * .10);
}
/** o: v metres a second, care 0..1 (how little coffee is left) */
export function run(P, beat, o) {
  const v = o.v, go = smooth(2, 12, v), fast = smooth(9, 20, v), care = o.care, b = beat * TAU, long = lerp(.62, 1.10, go) + .10 * fast - .12 * care, high = lerp(.55, 1.02, go) + .10 * fast - .16 * care, push = lerp(.30, .20, go);
  stride(P, LX, 1, frac(beat), long, high, push); stride(P, RX, -1, frac(beat + .5), long, high, push);
  // the weight drops onto each foot and floats between two: a sharp low, a long high
  const q = 2 * b - 1.07, fall = cos(q) + .25 * cos(2 * q), amp = lerp(.020, .044, go) * (1 - .35 * care);
  P[HX] = .017 * cos(b - .6); P[HY] = -.055 - .035 * care - amp * fall; P[HZ] = .015 + .03 * fast; P[HP] = lerp(.05, .14, go) + .05 * fast; P[HW] = -.16 * cos(b - .25) * go; P[HR] = .085 * cos(b - .75) * go;
  P[CP] = lerp(.06, .19, go) + .10 * fast + .05 * care + .030 * cos(q - .9); P[CW] = .21 * cos(b - .45) * go * (1 - .4 * care); P[CR] = -.045 * cos(b - .7) * go;
  P[NP] = .03 + .05 * fast; P[NW] = .04 * cos(b - .4); P[NR] = -.015 * cos(b - .7); P[SL] = .006 + .03 * care + .010 * cos(q - 1.2); P[SR] = .028 + .01 * care;
  // the free arm answers the right leg, the forearm a touch late
  const s = cos(b - Math.PI - .22), s2 = cos(b - Math.PI - .62), wide = lerp(.75, 1, go) * (1 - .35 * care);
  swing(P, -.16 + .80 * s * wide, .27 - .07 * s, 1.50 + .30 * s2, .45 + .25 * s2); wrist(P, -.05, 0, 0, .92);
  carry(P); face(P, .15, .15 + .9 * care, .35 - .8 * care);
}

// ---- in the air -----------------------------------------------------------------------------------------------
/** t since take-off; land: seconds until the ground; lead: +1 if the left knee goes first; flail 0..1 */
export function jump(P, t, land, lead, flail) {
  const tuck = smooth(0, .15, t) * smooth(.045, .20, land), reach = 1 - smooth(.05, .24, land), a = lead > 0 ? LX : RX, z = lead > 0 ? RX : LX, open = smooth(0, .12, t);
  foot(P, a, lead * lerp(.075, .10, tuck), lerp(0, .400, tuck), lerp(.13, .30, tuck), lerp(-.05, .12, tuck), lead * .08, lead * .22);
  foot(P, z, -lead * lerp(.07, .13, tuck), lerp(0, .365, tuck), lerp(lerp(-.40, -.02, smooth(.08, .3, t)), -.20, tuck), lerp(lerp(1.0, .15, smooth(.08, .3, t)), 1.30, tuck), -lead * .22, -lead * .34);
  P[HX] = 0; P[HY] = lerp(.0, .02, tuck) - .03 * reach; P[HZ] = .02; P[HP] = lerp(.05, .20, tuck); P[HW] = lead * -.12 * tuck; P[HR] = 0;
  P[CP] = lerp(-.04, .30, tuck) + .10 * reach; P[CW] = lead * .10; P[CR] = -.06 * open; P[NP] = lerp(-.12, .10, smooth(.05, .4, t)); P[NW] = 0; P[NR] = .03; P[SL] = .035 * open; P[SR] = .04;
  swing(P, lerp(.2, -.12, open), lerp(.3, 1.50, open) - .55 * reach, lerp(1.2, .38, open), .1); wrist(P, .1, .5 * open, .30 * open, lerp(.9, .06, open)); if (flail > .01) windmill(P, t, flail);
  carry(P, -.65, 1.50, .11); face(P, .7, .1, .3, .35);
}
function windmill(P, t, k) { const a = P[AX], b = P[AY], c = P[AZ], e = P[EX], f = P[EY], g = P[EZ]; swing(P, -t * 13, .62, .35, 0); P[AX] = lerp(a, P[AX], k); P[AY] = lerp(b, P[AY], k); P[AZ] = lerp(c, P[AZ], k); P[EX] = lerp(e, P[EX], k); P[EY] = lerp(f, P[EY], k); P[EZ] = lerp(g, P[EZ], k); P[CURL] = lerp(P[CURL], .05, k); }

/** Both feet down for a moment after landing, sliding back with the street. k: 1 … 0 as the run takes over again. */
export function touchdown(P, t, k) {
  if (k <= 0) return; const z = -4.4 * t;
  for (const [i, sd, z0] of [[LX, 1, .21], [RX, -1, .06]]) { P[i] = lerp(P[i], sd * .10, k); P[i + 1] = lerp(P[i + 1], 0, k); P[i + 2] = lerp(P[i + 2], z0 + z, k); P[i + 3] = lerp(P[i + 3], max(0, -(z0 + z) - .05) * 1.9, k); }
}

// ---- on the knees ----------------------------------------------------------------------------------------------
export function slide(P, t) {
  const hum = sin(t * 61) * .006, k = smooth(0, .16, t);
  foot(P, LX, .150, .02, -.20, 2.55, .30, .55); foot(P, RX, -.130, .02, -.13, 2.55, -.25, -.45);
  P[HX] = 0; P[HY] = -.585 + hum; P[HZ] = -.06; P[HP] = -.42 * k; P[HW] = -.16; P[HR] = .04; P[CP] = -.66 * k; P[CW] = -.30; P[CR] = .05 + hum * 2; P[NP] = -.16; P[NW] = -.08; P[NR] = -.08; P[SL] = .02; P[SR] = .045;
  swing(P, -.95 + hum * 4, .95, .42, 0); wrist(P, .1, .4, .2, .05); carry(P, -.53, .885, .06, .30); P[OX] = -.7; P[OY] = -.8; P[OZ] = -.4; face(P, .9, 0, .9, .5);
}

// ---- hit ---------------------------------------------------------------------------------------------------------
const FOLD = [[0, .16], [.09, .62], [.26, -.16], [.5, .16]], REEL = [[0, 0], [.08, 1], [.24, -.45], [.42, .2], [.5, 0]];
/** dir: which way they were pushed, + = to their left */
export function hit(P, t, dir) {
  const turn = t * 2.9, reel = act(t, REEL) * dir;
  for (const [i, sd, ph] of [[LX, 1, 0], [RX, -1, .5]]) { STRIDE(frac(turn + ph), step); foot(P, i, sd * .16 - reel * .10, max(0, step[1]) * .55, step[0] * .62 + .06, step[2] * .6, sd * .35, sd * .5); }
  P[HX] = reel * .05; P[HY] = -.12 + .03 * cos(turn * 2 * TAU); P[HZ] = -.03; P[HP] = act(t, FOLD) * .5; P[HW] = reel * .3; P[HR] = -reel * .16;
  P[CP] = act(t, FOLD); P[CW] = reel * .45; P[CR] = -reel * .38; P[NP] = .12 + .3 * abs(reel); P[NW] = -.45 + reel * .3; P[NR] = reel * .30; P[SL] = .05; P[SR] = .055;
  swing(P, 0, .6, .4, 0); windmill(P, t, 1); wrist(P, 0, .4, 0, .05); carry(P, -.62 + .02 * sin(t * 47), 1.56 + .015 * sin(t * 39), .12); face(P, 1, 1, -.8, 1);
}

// ---- waiting to begin ----------------------------------------------------------------------------------------------
// A loop of about sixteen seconds. US: looking at you. MUG: down at the coffee. STREET: over the shoulder, after the customer.
const LOOP = 16;
const T_MUG = [[0, 0], [3.0, 0], [3.5, 1], [4.9, 1], [5.4, 0], [8.7, 0], [9.0, 1], [9.7, 1], [10.1, 0], [LOOP, 0]];
const T_STREET = [[0, 0], [5.0, 0], [5.7, 1], [8.3, 1], [8.9, 0], [LOOP, 0]], T_TOES = [[0, 0], [6.1, 0], [6.6, 1], [7.7, 1], [8.1, 0], [LOOP, 0]];
const T_SIDE = [[0, 0], [12.9, 0], [13.2, 1], [14.3, 1], [14.6, 0], [LOOP, 0]], T_WELL = [[0, .2], [1.2, 0], [10.2, 0], [10.7, 1], [12.3, 1], [13, .3], [LOOP, .2]], T_LEG = [[0, 1], [4.9, 1], [5.8, 0], [10.0, 0], [10.9, 1], [LOOP, 1]];
/** o: yaw and pitch from the head to whoever is watching */
export function title(P, clock, o) {
  const t = clock % LOOP, mug = act(t, T_MUG), street = act(t, T_STREET), toes = act(t, T_TOES), side = act(t, T_SIDE), well = act(t, T_WELL), w = act(t, T_LEG) * 2 - 1, us = (1 - mug) * (1 - street), breath = sin(clock * 1.75), sway = sin(clock * .83) * .006;
  // weight on one leg, the other at ease; both heels up to see further
  foot(P, LX, .115 - .010 * w, 0, .035 + .055 * max(0, w), .10 * max(0, w) + toes * .55, .30 + .10 * max(0, w), .30 + .15 * max(0, w));
  foot(P, RX, -.110 - .010 * w, 0, -.005 + .060 * max(0, -w), .10 * max(0, -w) + toes * .55, -.26 - .12 * max(0, -w), -.24 - .15 * max(0, -w));
  P[HX] = -.030 * w + sway; P[HY] = -.014 - .004 * abs(w) + toes * .052; P[HZ] = 0; P[HP] = .02; P[HW] = .05 * w + street * .40; P[HR] = .055 * w;
  P[CP] = .015 + .010 * breath + .07 * mug - .05 * toes; P[CW] = -.03 * w + street * .82; P[CR] = -.045 * w - street * .05; P[SL] = .004 * breath + .022 * well + .012 * street; P[SR] = .004 * breath + .022 * well + .008;
  P[NP] = us * (o.pitch + .02 * breath) + mug * .50 + street * -.10 + us * well * -.03; P[NW] = us * o.yaw + mug * -.05 + street * 1.95 - side * .10; P[NR] = us * (.05 * w + well * .09) + street * -.10;
  // both hands on the mug, close to the chest
  P[MX] = -.225 - .010 * w + street * .10; P[MY] = 1.170 + .004 * breath - mug * .012; P[MZ] = .300 - .02 * street; P[MW] = .30 + street * .55; P[TIP] = 0; P[OX] = -.75; P[OY] = -.75; P[OZ] = -.35;
  swing(P, .3, .3, 1.6, .3); P[EX] = .75; P[EY] = -.70; P[EZ] = -.30; wrist(P, 0, 0, 0, .30); P[CUP] = 1;
  face(P, .25 + .75 * well + .5 * street, .15 + .75 * mug + .25 * street, .75 * us - .35 * mug + .1 * street, .22 * toes, .35 * well); P[EYEX] = side * .95 + street * .35; P[EYEY] = -.75 * mug;
}
/** The first half second: a push off the left foot, head first, then shoulders, then hips. k: 0..1 through the turn. */
export function depart(P, k) { const lead = sin(clamp(k * 1.25) * Math.PI); P[CW] += lead * .42; P[NW] += lead * .75; P[HR] += lead * .10; P[CR] += lead * .12; P[HY] -= lead * .035; }

// ---- the last drop -----------------------------------------------------------------------------------------------------
// overT, seconds: brake, turn round, look into the mug, tip it, wait, sag, a rueful shrug. Then a quiet loop.
export const LAST = { turn: [.28, .92], drip: 3.05, fall: 3.42, end: 7.4, loop: 11 };
const E_PEER = [[0, 0], [.75, 0], [1.15, 1], [1.75, 1], [2.1, 0]], E_TIP = [[0, 0], [1.75, 0], [2.02, -.10], [2.5, 1], [4.35, 1], [4.8, 0]], E_SHAKE = [[2.65, 0], [2.7, 1], [2.95, 1], [3.0, 0]];
const E_PALM = [[0, 0], [1.9, 0], [2.4, 1], [4.0, 1], [4.6, 0]], E_WATCH = [[0, 0], [2.1, 0], [2.5, 1], [4.1, 1], [4.5, 0]], E_DOWN = [[3.42, 0], [3.66, 1], [4.4, 1], [4.8, 0]];
const E_SAG = [[0, 0], [3.9, 0], [4.35, 1], [5.2, 1], [5.6, .45], [6.6, .45], [7.2, .75]], E_US = [[0, 0], [5.1, 0], [5.55, 1]], E_SHRUG = [[0, 0], [5.45, 0], [5.8, 1], [6.55, 1], [7.05, 0]];
const L_MUG = [[0, 0], [2.6, 0], [3.1, 1], [4.6, 1], [5.1, 0], [11, 0]], L_STREET = [[0, 0], [6.4, 0], [7.0, 1], [8.6, 1], [9.2, 0], [11, 0]], L_SIGH = [[0, 0], [4.5, 0], [5.1, 1], [6.3, 0], [11, 0]];
export function empty(P, t, beat, v, o) {
  const l = t > LAST.end ? (t - LAST.end) % LAST.loop : 0, peek = act(l, L_MUG), street = act(l, L_STREET), sigh = act(l, L_SIGH), breath = sin(t * 1.5);
  const peer = max(act(t, E_PEER), peek), tip = act(t, E_TIP) + .05 * act(t, E_SHAKE) * sin(t * 42), palm = act(t, E_PALM), watch = act(t, E_WATCH), down = act(t, E_DOWN), sag = min(1, act(t, E_SAG) + sigh * .35), us = act(t, E_US) * (1 - peek) * (1 - street), shrug = act(t, E_SHRUG);
  // the last few steps, then feet planted a little pigeon-toed
  const still = smooth(3.6, .7, v) * smooth(.25, .75, t); stride(P, LX, 1, frac(beat), .75, .6, .3); stride(P, RX, -1, frac(beat + .5), .75, .6, .3);
  const plant = (i, sd, z) => { P[i] = lerp(P[i], sd * .105, still); P[i + 1] = lerp(P[i + 1], 0, still); P[i + 2] = lerp(P[i + 2], z, still); P[i + 3] = lerp(P[i + 3], 0, still); P[i + 4] = lerp(P[i + 4], sd * -.05, still); P[i + 5] = lerp(P[i + 5], sd * -.02, still); }; plant(LX, 1, .02); plant(RX, -1, -.02);
  const brake = smooth(0, .12, t) * smooth(.75, .3, t);
  P[HX] = -.012; P[HY] = -.018 - .05 * brake - .030 * sag; P[HZ] = -.10 * brake - .01 * sag; P[HP] = -.10 * brake - .03 * sag; P[HW] = 0; P[HR] = .02; 
  P[CP] = -.26 * brake + .06 * peer + .20 * sag - .05 * shrug + .008 * breath; P[CW] = street * .55 - .06 * watch; P[CR] = -.03 * shrug - .03; P[SL] = -.030 * sag + .070 * shrug + .003 * breath; P[SR] = -.026 * sag + .066 * shrug + .003 * breath + .02 * watch;
  P[NP] = .48 * peer + .26 * watch + .24 * down + .38 * sag * (1 - us) + us * o.pitch; P[NW] = -.10 * peer - .30 * watch * (1 - down) - .14 * down + us * o.yaw + street * 1.45; P[NR] = .16 * shrug - .06 * sag + .05 * us;
  // the mug: up to be looked into, over it goes, and at last it just hangs from its handle
  const hang = act(t, [[4.3, 0], [5.0, 1]]) * (1 - peek * .96); P[MX] = lerp(lerp(-.30, -.235, peer), -.40, max(tip, 0)); P[MY] = lerp(lerp(1.16, 1.155, peer), 1.335, max(tip, 0)); P[MZ] = lerp(lerp(.24, .29, peer), .315, max(tip, 0));
  P[MX] = lerp(P[MX], -.275, hang); P[MY] = lerp(P[MY], .80 + .05 * shrug, hang); P[MZ] = lerp(P[MZ], .06, hang); P[MW] = lerp(lerp(.25, -.10, max(tip, 0)), .9, hang); P[TIP] = tip * 2.75 + hang * (.55 + .03 * breath);
  P[OX] = lerp(-.7, -.8, tip); P[OY] = lerp(-.8, .25, clamp(tip)); P[OZ] = -.45;
  // the free hand: under the mug, just in case; later palm up at us
  swing(P, lerp(.02, .10, shrug), .13 + .10 * shrug, lerp(.22, 1.62, shrug), -.75 * shrug); wrist(P, 0, 1.35 * shrug, -.15 * shrug, lerp(.45, .02, shrug));
  if (palm > .001) { const a = P[AX], b = P[AY], c = P[AZ]; P[AX] = lerp(a, -.300, palm); P[AY] = lerp(b, -.375, palm); P[AZ] = lerp(c, .270, palm); P[EX] = lerp(P[EX], .7, palm); P[EY] = lerp(P[EY], -.7, palm); P[EZ] = lerp(P[EZ], -.2, palm); wrist(P, .25 * palm, 1.45 * palm, 0, lerp(.45, .12, palm)); }
  P[CUP] = max(smooth(.7, 1.05, t) * smooth(2.1, 1.75, t), 0);
  face(P, .4 * peer + .55 * watch + .85 * shrug + .2 * us, clamp(.55 + .45 * watch + .45 * sag - .35 * shrug), -.35 - .15 * watch - .55 * sag * (1 - us) + 1.15 * us * (.45 + .55 * shrug), .30 * down * smooth(3.95, 3.6, t), us * .95);
  P[LIDS] = 1 - .38 * sag * (1 - us) - .5 * sigh; P[EYEY] = -.7 * peer - .55 * watch - .7 * down; P[EYEX] = -.45 * watch * (1 - down) + street * .5;
}
