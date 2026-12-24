// Who walks the streets, and how they stand. Data for crowd.js: looks, colours and poses.
import { HAIR, HAT, BAG, HELD, CUFF, SLEEVE, CLOTH, PRINT } from './cast.js';

// ---- colours: [top, bottom, shoe, accent], columns of the swatch sheet. Put together by eye, so that any two people
// next to each other look good. Nobody in the city wears yellow: that belongs to the customer.
export const OUTFITS = [
  [0, 9, 0, 7], [3, 8, 3, 0], [8, 6, 0, 10], [7, 0, 2, 4], [10, 5, 1, 14], [12, 7, 0, 13], [9, 5, 2, 5], [5, 8, 1, 7],
  [13, 2, 0, 3], [12, 1, 2, 0], [15, 8, 3, 13], [6, 0, 0, 10], [11, 6, 2, 8], [4, 4, 0, 9], [7, 7, 3, 3], [3, 9, 0, 6],
];
export const OFFICE = [[8, 9, 1, 0], [4, 2, 1, 7], [5, 1, 3, 9], [15, 5, 3, 14], [8, 6, 3, 12], [13, 5, 1, 7]];

// ---- looks. size: [from, to]; girth; gait: length of the stride (1 = as long as the legs allow); tempo: steps to the beat
const H = HAIR, C = CLOTH, P = PRINT;
export const LOOKS = {
  clerk:   { size: [1.0, 1.07], girth: [.95, 1.08], gait: [.86, .98], hair: [H.SHORT, H.SHORT, H.BOB, H.CHIGNON], hat: [0, 0, 0, HAT.BOWLER], cloth: C.COAT, hem: [.70, .78], print: [P.SUIT], bag: [BAG.CASE, BAG.CASE, 0], held: [HELD.CUP, HELD.PHONE, 0], outfits: OFFICE },
  shopper: { size: [.93, 1.0], girth: [1.0, 1.22], gait: [.64, .78], hair: [H.CHIGNON, H.BOB, H.LONG], hat: [0, 0, HAT.BERET], cloth: C.COAT, hem: [.38, .52], print: [P.BUTTONS, P.PLAIN, P.CHECKS], held: [HELD.SHOPPING], scarf: .7 },
  student: { size: [.97, 1.06], girth: [.88, 1.0], gait: [.72, .9], hair: [H.CURLS, H.PONY, H.SHORT, H.BOB], hat: [0, 0, 0], print: [P.STRIPES, P.PLAIN, P.PLAIN], cuff: [CUFF.CROPPED, CUFF.LONG, CUFF.SHORTS], sleeve: [0, 0, SLEEVE.SHORT], bag: [BAG.BACKPACK], held: [HELD.PHONE, 0, HELD.CUP] },
  hood:    { size: [.98, 1.05], girth: [.95, 1.1], gait: [.7, .82], hair: [H.SHORT], hat: [HAT.BEANIE], print: [P.PLAIN, P.STRIPES], cuff: [CUFF.CROPPED, CUFF.LONG], bag: [BAG.BACKPACK, BAG.SATCHEL, 0], held: [0, HELD.CUP, HELD.PHONE], scarf: .2 },
  gent:    { size: [.92, .98], girth: [1.2, 1.42], gait: [.48, .6], hair: [H.SHORT], hat: [HAT.FEDORA, HAT.FEDORA, HAT.BOWLER], cloth: C.COAT, hem: [.50, .62], print: [P.BUTTONS, P.CHECKS], held: [0], behind: true, grey: true, scarf: .5 },
  stork:   { size: [1.1, 1.17], girth: [.82, .9], gait: [.82, .95], hair: [H.SHORT, H.LONG], hat: [0, HAT.BERET, HAT.FEDORA], cloth: C.COAT, hem: [.26, .36], print: [P.PLAIN, P.BUTTONS], bag: [BAG.SATCHEL, 0], held: [0, HELD.CUP], scarf: 1 },
  summer:  { size: [.98, 1.06], girth: [.92, 1.02], gait: [.7, .85], hair: [H.LONG, H.LONG, H.BOB], hat: [HAT.SUNHAT, HAT.SUNHAT, 0], cloth: C.COAT, cuff: [CUFF.BARE], sleeve: [SLEEVE.NONE, SLEEVE.SHORT], hem: [.28, .44], print: [P.DOTS, P.PLAIN], bag: [BAG.TOTE, 0], held: [0, HELD.PHONE] },
  skirt:   { size: [.95, 1.04], girth: [.95, 1.12], gait: [.66, .82], hair: [H.BUN, H.CURLS, H.PONY, H.BOB], hat: [0, 0, HAT.BERET], cloth: C.SKIRT, cuff: [CUFF.BARE], sleeve: [0, SLEEVE.HALF, SLEEVE.SHORT], hem: [.48, .66], print: [P.STRIPES, P.PLAIN, P.PLAIN], bag: [BAG.TOTE, BAG.SATCHEL, 0], held: [HELD.CUP, 0, HELD.PHONE] },
  painter: { size: [.96, 1.03], girth: [.95, 1.15], gait: [.66, .8], hair: [H.SHORT, H.BOB], hat: [HAT.BERET], print: [P.STRIPES], cuff: [CUFF.CROPPED], bag: [BAG.CASE], held: [0], scarf: 1 },
  granny:  { size: [.85, .91], girth: [1.12, 1.3], gait: [.42, .52], hair: [H.BUN, H.CHIGNON], cloth: C.COAT, cuff: [CUFF.BARE], hem: [.36, .46], print: [P.DOTS, P.CHECKS, P.BUTTONS], bag: [BAG.TOTE], held: [HELD.SHOPPING, 0], grey: true, scarf: .6 },
  porter:  { size: [.98, 1.05], girth: [1.0, 1.15], gait: [.6, .7], hair: [H.SHORT], hat: [HAT.CAP], print: [P.PLAIN], held: [HELD.BOXES] },
  courier: { size: [.98, 1.05], girth: [.95, 1.1], gait: [.8, .92], hair: [H.SHORT], hat: [HAT.CAP], cuff: [CUFF.SHORTS, CUFF.LONG], sleeve: [SLEEVE.SHORT, 0], bag: [BAG.SATCHEL, BAG.BACKPACK], held: [HELD.CUP, 0] },
  tourist: { size: [.97, 1.05], girth: [1.0, 1.25], gait: [.6, .74], hair: [H.SHORT, H.PONY], hat: [HAT.SUNHAT, HAT.CAP, 0], cuff: [CUFF.SHORTS], sleeve: [SLEEVE.SHORT], print: [P.STRIPES, P.DOTS, P.PLAIN], bag: [BAG.SUITCASE, BAG.BACKPACK], held: [0, HELD.PHONE] },
  cook:    { size: [.97, 1.06], girth: [1.1, 1.35], gait: [.6, .7], hair: [H.SHORT], hat: [HAT.TOQUE], cloth: C.APRON, hem: [.42, .52], print: [P.BIB], sleeve: [SLEEVE.HALF], held: [0], white: true },
  child:   { size: [.60, .70], girth: [1.0, 1.12], gait: [.42, .5], tempo: 2, head: 1.32, hair: [H.BUNCHES, H.SHORT, H.PONY, H.CURLS], hat: [0, HAT.CAP, HAT.BEANIE, 0], cloth: [C.COAT, 0], cuff: [CUFF.BARE, CUFF.SHORTS], sleeve: [0, SLEEVE.SHORT], hem: [.52, .6], print: [P.STRIPES, P.DOTS, P.PLAIN], bag: [0, BAG.RUCKSACK], held: [0] },
  jogger:  { size: [.98, 1.05], girth: [.9, 1.0], gait: [1.0, 1.08], tempo: 2, hair: [H.PONY, H.SHORT, H.CHIGNON], cuff: [CUFF.SHORTS], sleeve: [SLEEVE.NONE, SLEEVE.SHORT], print: [P.PLAIN], held: [0], run: true },
};

// ---- who turns up where, and how many: walkers per metre of street (both sidewalks), standers per block
export const WALKERS = { quiet: .10, market: .26, works: .14, rush: .27, parade: .06, zoo: .17 };
export const STANDERS = {
  quiet:  { window: 1.4, reader: 1.2, cook: .4, dog: .8 },
  market: { window: 3.5, cook: 1.2, reader: .6, dog: .8 },
  works:  { watchers: 1.8, window: 1, reader: .6 },
  rush:   { window: 1.5, reader: .8, cook: .5 },
  parade: { filming: 1 },
  zoo:    { filming: 2, window: 1, reader: .8, dog: .6 },
};
export const WHO = {
  quiet:  ['gent', 'granny', 'summer', 'skirt', 'skirt', 'student', 'stork', 'shopper', 'painter', 'jogger', 'hood'],
  market: ['shopper', 'shopper', 'shopper', 'granny', 'granny', 'summer', 'skirt', 'student', 'gent', 'painter', 'porter', 'courier', 'stork', 'child'],
  works:  ['courier', 'hood', 'student', 'clerk', 'gent', 'gent', 'skirt', 'shopper'],
  rush:   ['clerk', 'clerk', 'clerk', 'clerk', 'stork', 'skirt', 'courier', 'student', 'porter', 'jogger', 'shopper'],
  parade: ['summer', 'skirt', 'gent', 'granny', 'student', 'painter', 'tourist', 'tourist', 'hood', 'shopper', 'stork'],
  zoo:    ['tourist', 'tourist', 'summer', 'student', 'skirt', 'gent', 'painter', 'hood', 'child', 'stork'],
};

// ---- poses: where the hands are, in metres in the body's own frame (x to its left, y up, z forward). The last number
// says how far the elbow sticks out. Shoulders are at (±.215, 1.36, 0) and an arm reaches .53.
export const POSE = {
  hang:    { L: [.255, .845, .03, .1],  R: [-.255, .845, .03, .1],  swing: 1 },
  bags:    { L: [.29, .84, .0, .2],     R: [-.29, .84, .0, .2],     swing: .25 },
  cup:     { L: [.255, .845, .03, .1],  R: [-.19, 1.13, .30, .35],  swing: .9 },
  sip:     { L: [.255, .845, .03, .1],  R: [-.05, 1.44, .20, .75],  swing: .9 },
  call:    { L: [.255, .845, .03, .1],  R: [-.165, 1.60, .05, 1],   swing: .9 },
  text:    { L: [.10, 1.17, .30, .4],   R: [-.05, 1.20, .33, .4],   swing: 0 },
  film:    { L: [.06, 1.60, .37, .5],   R: [-.06, 1.60, .37, .5],   swing: 0 },
  shield:  { L: [.255, .845, .03, .1],  R: [-.20, 1.16, .23, .5],   swing: .8 },       // holding an umbrella
  roof:    { L: [.14, 1.83, .06, .8],   R: [-.14, 1.83, .06, .8],   swing: 0 },       // a newspaper over the head
  lower:   { L: [.17, .98, .30, .7],    R: [-.17, .98, .30, .7],    swing: 0 },
  clap:    { L: [.05, 1.22, .32, .5],   R: [-.05, 1.22, .32, .5],   swing: 0 },
  read:    { L: [.15, 1.19, .34, .7],   R: [-.15, 1.19, .34, .7],   swing: 0 },
  carry:   { L: [.20, .98, .27, .3],    R: [-.20, .98, .27, .3],    swing: 0 },
  behind:  { L: [.05, .93, -.21, .9],   R: [-.05, .93, -.21, .9],   swing: 0 },
  akimbo:  { L: [.20, .99, .05, 1],     R: [-.20, .99, .05, 1],     swing: 0 },
  fold:    { L: [-.10, 1.17, .21, .6],  R: [.10, 1.13, .22, .6],    swing: 0 },
  push:    { L: [.17, 1.00, .44, .2],   R: [-.17, 1.00, .44, .2],   swing: 0 },
  wave:    { L: [.255, .845, .03, .1],  R: [-.33, 1.82, .10, .6],   swing: 0 },
  flag:    { L: [.21, 1.02, .16, .3],   R: [-.27, 1.76, .16, .5],   swing: 0 },
  balloon: { L: [.255, .845, .03, .1],  R: [-.21, 1.18, .28, .3],   swing: .9 },
  lead:    { L: [.255, .845, .03, .1],  R: [-.24, .96, .26, .2],    swing: .9 },
  gasp:    { L: [.21, 1.03, .20, .5],   R: [-.02, 1.52, .175, .6],  swing: 0 },
  cheeks:  { L: [.15, 1.57, .10, .9],   R: [-.15, 1.57, .10, .9],   swing: 0 },
  point:   { L: [.255, .845, .03, .1],  R: [-.20, 1.40, .52, .3],   swing: 0 },
  up:      { L: [.33, 1.80, .10, .6],   R: [-.33, 1.80, .10, .6],   swing: 0 },
  ride:    { L: [.10, 1.00, .28, .3],   R: [-.10, 1.00, .28, .3],   swing: 0 },
  parent:  { L: [.36, .90, .02, .2],    R: [-.255, .845, .03, .1],  swing: .5 },
  held:    { L: [.255, .845, .03, .1],  R: [-.36, 1.80, .0, .3],    swing: .5 },
};
