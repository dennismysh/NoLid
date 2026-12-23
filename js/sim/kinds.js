// Everything that can get between a barista and a customer. Data only: no graphics here.
//
// act    how you get past it: 'dodge' (change lane), 'jump' (it is low), 'slide' (it is overhead)
// span   lanes covered (1, 2, 3)       depth  metres along the street
// h      [bottom, top] of the solid part, metres
// ml     coffee lost in a crash (of 350)
// soft   a splash or a flutter, not a crash: you keep your footing
// move   which motions it may use (see motion() in run.js): still, oncoming, away, cross, drift
// scene  weight in each scene; heat   chaos (0..1) at which it first makes sense
// tag    what it is made of, for sound and debris
export const SCENES = ['quiet', 'market', 'works', 'rush', 'parade', 'zoo'];

const K = (id, act, span, depth, h, ml, move, heat, scene, tag, o = {}) => ({ id, act, span, depth, h, ml, move, heat, scene, tag, ...o });
export const KINDS = Object.fromEntries([
  // --- street hardware and vehicles ---------------------------------------------------------------------
  K('hydrant',  'jump',  1, .5,  [0, .72], 42, ['still'],             0,   { quiet: 3, market: 1, works: 1, rush: 2 }, 'metal'),
  K('trash',    'jump',  1, .9,  [0, .62], 34, ['still'],             0,   { quiet: 3, market: 2, works: 1, rush: 1 }, 'soft'),
  K('cones',    'jump',  1, .5,  [0, .60], 30, ['still'],             0,   { quiet: 1, works: 5, rush: 1 }, 'plastic'),
  K('conerow',  'jump',  2, .5,  [0, .60], 30, ['still'],             .15, { works: 5 }, 'plastic'),
  K('sawhorse', 'jump',  2, .4,  [0, .78], 42, ['still'],             .1,  { works: 5, parade: 2, rush: 1 }, 'wood'),
  K('manhole',  'jump',  1, 1.1, [0, .55], 46, ['still'],             .2,  { works: 4, quiet: 1, rush: 1 }, 'metal'),
  K('hose',     'jump',  3, .4,  [0, .34], 32, ['still'],             .25, { works: 2, parade: 1, zoo: 1 }, 'soft'),
  K('puddle',   'jump',  1, 2.2, [0, .10], 14, ['still'],             0,   { quiet: 2, market: 1, works: 2, rush: 2 }, 'water', { soft: true }),
  K('puddle2',  'jump',  2, 2.6, [0, .10], 16, ['still'],             .2,  { quiet: 1, works: 2, rush: 2, zoo: 1 }, 'water', { soft: true }),
  K('cobbles',  'surface', 1, 11, [0, .02], 0, ['still'],             .08, { quiet: 2, market: 2, parade: 1 }, 'stone', { soft: true, surface: true }),
  K('car',      'dodge', 1, 4.0, [0, 1.5], 62, ['still'],             0,   { quiet: 3, rush: 4, market: 1 }, 'metal'),
  K('taxi',     'dodge', 1, 4.2, [0, 1.6], 70, ['oncoming', 'away', 'still'], .12, { rush: 6, quiet: 1 }, 'metal'),
  K('van',      'dodge', 1, 5.6, [0, 2.5], 68, ['still', 'away'],     .08, { rush: 3, market: 3, works: 1 }, 'metal'),
  K('bus',      'dodge', 1, 10,  [0, 3.1], 74, ['away', 'oncoming'],  .35, { rush: 3 }, 'metal'),
  K('barrier',  'dodge', 2, .6,  [0, 1.3], 54, ['still'],             .15, { works: 5, parade: 2 }, 'wood'),
  K('digger',   'dodge', 2, 3.4, [0, 2.6], 70, ['still'],             .35, { works: 3 }, 'metal'),
  K('scaffold', 'slide', 3, 1.6, [1.12, 4], 52, ['still'],            .2,  { works: 4, quiet: 1 }, 'metal'),
  K('banner',   'slide', 3, .3,  [1.10, 2.6], 26, ['still'],          .1,  { market: 3, parade: 5, quiet: 1 }, 'cloth'),
  K('laundry',  'slide', 3, .3,  [1.10, 2.2], 22, ['still'],          .05, { quiet: 3, market: 2 }, 'cloth'),
  K('signal',   'slide', 1, .5,  [1.15, 3.2], 50, ['still'],          .3,  { rush: 3, works: 2, zoo: 1 }, 'metal'),
  K('cart',     'dodge', 1, 1.9, [0, 2.4], 50, ['still'],             0,   { market: 5, quiet: 1, parade: 1 }, 'metal'),
  K('stall',    'dodge', 2, 2.2, [0, 2.6], 52, ['still'],             .1,  { market: 5 }, 'wood'),
  K('crates',   'jump',  1, .9,  [0, .66], 38, ['still'],             0,   { market: 5, quiet: 1 }, 'wood'),
  // --- people, animals, and things that have no business being here ---------------------------------------
  K('phone',    'dodge', 1, .6,  [0, 1.75], 40, ['drift'],            .1,  { quiet: 2, rush: 3, market: 2 }, 'person'),
  K('tourists', 'dodge', 2, 1.2, [0, 1.8], 44, ['still'],             .12, { market: 3, quiet: 1, parade: 3 }, 'person'),
  K('dogwalk',  'jump',  2, .5,  [0, .55], 36, ['still'],             .08, { quiet: 4, market: 2, zoo: 1 }, 'person'),
  K('courier',  'dodge', 1, 1.9, [0, 1.8], 52, ['oncoming', 'cross'], .15, { rush: 4, market: 2, quiet: 1 }, 'metal'),
  K('scooter',  'dodge', 1, 1.3, [0, 1.8], 46, ['cross', 'away'],     .2,  { rush: 3, market: 1, quiet: 1 }, 'metal'),
  K('sofa',     'slide', 3, .9,  [1.08, 2.0], 44, ['still'],          .15, { quiet: 3, market: 2, rush: 1 }, 'soft'),
  K('glass',    'slide', 3, .4,  [1.10, 2.5], 48, ['still'],          .3,  { quiet: 2, works: 2, rush: 2 }, 'glass'),
  K('ladder',   'slide', 2, .5,  [1.12, 1.7], 46, ['still', 'cross'], .2,  { works: 4, market: 1 }, 'wood'),
  K('piano',    'dodge', 2, 1.6, [0, 1.5], 58, ['still'],             .3,  { quiet: 1, rush: 1, parade: 1, zoo: 2 }, 'piano'),
  K('drone',    'slide', 1, .8,  [1.15, 2.0], 40, ['oncoming', 'still'], .3, { rush: 3, zoo: 2, market: 1 }, 'plastic'),
  K('pigeons',  'jump',  2, 1.8, [0, .35], 10, ['still'],             0,   { quiet: 3, market: 3, zoo: 3 }, 'feather', { soft: true }),
  K('suitcase', 'jump',  1, .5,  [0, .70], 36, ['cross'],             .2,  { rush: 3, quiet: 1, zoo: 1 }, 'plastic'),
  K('tuba',     'dodge', 1, .9,  [0, 2.3], 48, ['oncoming', 'still'], .35, { parade: 6 }, 'brass'),
  K('drum',     'dodge', 1, 1.0, [0, 1.8], 44, ['oncoming', 'still'], .35, { parade: 5 }, 'drum'),
  K('balloons', 'dodge', 1, .8,  [0, 3.0], 34, ['still', 'drift'],    .2,  { parade: 4, market: 3, zoo: 1 }, 'balloon'),
  K('duck',     'slide', 3, 4.0, [1.15, 7], 30, ['still', 'away'],    .45, { parade: 4, zoo: 3 }, 'balloon'),
  K('goose',    'jump',  1, .7,  [0, .80], 40, ['oncoming', 'drift'], .3,  { zoo: 6, quiet: 1 }, 'goose'),
  K('geese',    'dodge', 2, 1.4, [0, 1.0], 48, ['oncoming'],          .55, { zoo: 5 }, 'goose'),
  K('mime',     'dodge', 1, .6,  [0, 1.8], 38, ['still'],             .3,  { parade: 3, market: 2, zoo: 1 }, 'person'),
  K('trolley',  'dodge', 1, 1.1, [0, 1.1], 44, ['cross', 'oncoming'], .35, { market: 3, rush: 1, zoo: 3 }, 'metal'),
  K('donutwheel', 'dodge', 1, 1.4, [0, 2.6], 60, ['oncoming', 'cross'], .5, { zoo: 5, market: 1 }, 'soft'),
].map(k => [k.id, k]));

/** Things worth picking up. */
export const PICKUPS = {
  bean:  { ml: 0,  r: .75 },     // thirty of them make a top-up
  pot:   { ml: 80, r: .85 },     // a proper refill
  lid:   { ml: 0,  r: .85, secs: 9 },      // nothing spills until you crash or it runs out
  donut: { ml: 0,  r: .85, secs: 7 },      // your mug is a donut now, topologically nothing has changed
};
export const BEANS_PER_TOPUP = 30, TOPUP_ML = 35, FULL_ML = 350;
