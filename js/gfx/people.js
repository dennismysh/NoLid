// People: one body plan for everyone in the city, so the crowd, the obstacles and the customer look related.
// A person is about 1.75 m, stands on y = 0 and faces +z (toward the runner). Joints sit at fixed heights:
//   knee .46   hip .86   elbow 1.10   shoulder 1.36   neck 1.45   head centre 1.60
// Limb codes for vertex animation (kit.flex(1, code)): 1 left leg, 2 right leg, 3 left arm, 4 right arm, 5 head, 6 loose cloth.
import { ink } from './material.js';
import { SLOT } from './kit.js';

/** Vertex hook: walking. Instance data: seed, phase = where in the step they are (turns, 0..1), a = stride 0..1, b = free. */
export const WALK = /* glsl */`
  float ph = inst.y * 6.2831853, amp = inst.z;
  if (limb > .5 && limb < 2.5) {
    float sg = limb < 1.5 ? 1. : -1., sw = sin(ph) * sg, kn = max(0., cos(ph) * sg) * .95 * amp + .06;
    if (p.y < .48) { float k = smoothstep(.50, .42, p.y); vec2 q = rot2(kn * k) * vec2(p.y - .46, p.z); p.y = q.x + .46; p.z = q.y; n.yz = rot2(kn * k) * n.yz; }
    float an = -sw * .62 * amp; vec2 q = rot2(an) * vec2(p.y - .86, p.z); p.y = q.x + .86; p.z = q.y; n.yz = rot2(an) * n.yz;
  } else if (limb > 2.5 && limb < 4.5) {
    float sg = limb < 3.5 ? -1. : 1., sw = sin(ph) * sg, el = (.35 + .45 * max(0., sw)) * amp;
    if (p.y < 1.12) { float k = smoothstep(1.14, 1.05, p.y); vec2 q = rot2(-el * k) * vec2(p.y - 1.10, p.z); p.y = q.x + 1.10; p.z = q.y; }
    float an = -sw * .55 * amp; vec2 q = rot2(an) * vec2(p.y - 1.36, p.z); p.y = q.x + 1.36; p.z = q.y; n.yz = rot2(an) * n.yz;
  } else if (limb > 4.5 && limb < 5.5) { p.z += sin(ph * 2.) * .012 * amp; }
  else if (limb > 5.5 && limb < 6.5) { p.z += sin(ph) * flex * .16 * amp; p.x += cos(ph * 2.) * flex * .03 * amp; }
  p.y += (abs(cos(ph)) - .5) * .055 * amp;
`;
export const walkInk = (o = {}) => ink({ name: 'walk', ...o, local: WALK + (o.local || '') });

/** Build a person into a kit. Options (all optional):
 *  skin, top, bottom, hair: hex, or omit to vary per instance from the swatch sheet
 *  sleeves: 'long' | 'short'   legs: 'trousers' | 'shorts' | 'skirt' | 'dress' | 'coat'
 *  hairdo: 'short' | 'bob' | 'bun' | 'long' | 'curly' | 'bald' | 'pony'   hat: 'cap' | 'beanie' | 'brim' | 'hard' | null
 *  arms: 'swing' (animated) | 'none' (add your own)   bag: 'tote' | 'backpack' | null   face: true draws eyes and mouth
 *  build: [width, height] scale, e.g. [1.15, .95]                                                                    */
export function person(k, o = {}) {
  const paint = (hexOr, slot, more) => k.paint(hexOr || '#ffffff', { slot: hexOr ? 0 : slot, ...(more || {}) }), [bw, bh] = o.build || [1, 1];
  k.group({ at: o.at || [0, 0, 0], rot: o.rot || [0, 0, 0], scale: [bw, bh, bw] }, () => {
    const legs = o.legs || 'trousers', S = SLOT, x = .092;
    // legs and shoes
    for (const sd of [1, -1]) {
      const code = sd > 0 ? 1 : 2; k.flex(1, code);
      const bare = legs === 'shorts' || legs === 'skirt' || legs === 'dress';
      if (bare) { paint(o.skin, S.SKIN).pill([.052, .068], .30, { at: [sd * x, .27, 0], seg: 8 }); if (legs === 'shorts') paint(o.bottom, S.BOTTOM).pill([.098, .10], .26, { at: [sd * x, .66, 0], seg: 9 }); else paint(o.skin, S.SKIN).pill([.068, .08], .3, { at: [sd * x, .62, 0], seg: 8 }); }
      else paint(o.bottom, S.BOTTOM, { fade: [.86, 1.02] }).lathe([[.001, .06], [.068, .07], [.076, .28], [.085, .48], [.10, .74], [.095, .92], [.001, .96]], { at: [sd * x, 0, 0], seg: 9 });
      paint(o.shoe, S.SHOE).rbox([.115, .095, .25], .045, { at: [sd * x, .05, .035] });
    }
    k.flex(0, 0);
    // body
    if (legs === 'skirt' || legs === 'dress') { k.flex((_, y) => Math.max(0, (.95 - y) * 1.6), 6); paint(legs === 'dress' ? o.top : o.bottom, legs === 'dress' ? S.TOP : S.BOTTOM).lathe([[.24, .52], [.21, .7], [.145, .97]], { seg: 14, scale: [1, 1, .82] }); k.flex(0, 0); }
    if (legs === 'coat') { k.flex((_, y) => Math.max(0, (.9 - y) * 1.4), 6); paint(o.top, S.TOP, { fade: [.9, 1.03] }).lathe([[.225, .50], [.205, .72], [.175, .98], [.185, 1.2], [.15, 1.38], [.06, 1.45]], { seg: 14, scale: [1, 1, .78] }); k.flex(0, 0); }
    else paint(o.top, S.TOP, { fade: [.92, 1.03] }).lathe([[.02, .84], [.14, .86], [.15, 1.0], [.178, 1.22], [.155, 1.36], [.07, 1.45], [.02, 1.46]], { seg: 14, scale: [1.06, 1, .76] });
    paint(o.skin, S.SKIN).cyl(.055, .05, .12, { at: [0, 1.46, 0], seg: 8 });
    // arms
    if (o.arms !== 'none') for (const sd of [1, -1]) {
      k.flex(1, sd > 0 ? 3 : 4); const sx = sd * .215;
      if (o.sleeves === 'short') { paint(o.top, S.TOP).pill([.062, .066], .13, { at: [sx, 1.28, 0], seg: 8 }); paint(o.skin, S.SKIN).pill([.038, .048], .36, { at: [sx * 1.02, 1.02, 0], seg: 8 }); }
      else paint(o.top, S.TOP).pill([.05, .066], .42, { at: [sx, 1.12, 0], seg: 8 });
      paint(o.skin, S.SKIN).ball(.05, { at: [sx * 1.03, .83, .005], seg: 8 });
    }
    // head
    k.flex(1, 5); const hy = 1.61; paint(o.skin, S.SKIN).ball([.142, .165, .15], { at: [0, hy, 0], seg: 14 }).ball(.026, { at: [0, hy - .015, .15], seg: 7 });
    if (o.face !== false) { k.paint('#2a2036').mirror(() => k.ball([.016, .022, .008], { at: [.052, hy + .02, .137], seg: 7, one: true })); }
    const hd = o.hairdo || 'short', H = () => paint(o.hair, S.HAIR);
    if (hd !== 'bald' && !(o.hat && o.hat !== 'brim' && hd === 'short')) {
      H().ball([.156, .172, .165], { at: [0, hy + .022, -.014], cut: .47, rot: [-.32, 0, 0], seg: 14 });
      if (hd === 'bob') H().ball([.165, .15, .145], { at: [0, hy - .04, -.045], seg: 14 });
      if (hd === 'long') H().rbox([.29, .42, .13], .06, { at: [0, hy - .16, -.075] });
      if (hd === 'bun') H().ball(.075, { at: [0, hy + .17, -.06], seg: 10 });
      if (hd === 'pony') { k.flex(1, 6); H().pill([.03, .055], .24, { at: [0, hy - .08, -.19], rot: [.25, 0, 0], seg: 8 }); k.flex(1, 5); }
      if (hd === 'curly') for (const [a, b, c, r] of [[0, .14, -.02, .1], [.11, .09, -.02, .09], [-.11, .09, -.02, .09], [.13, 0, -.05, .08], [-.13, 0, -.05, .08], [0, .06, -.12, .1], [.08, -.05, -.1, .08], [-.08, -.05, -.1, .08]]) H().ball(r, { at: [a, hy + b, c], seg: 8 });
    } else if (hd !== 'bald') H().ball([.15, .1, .13], { at: [0, hy - .01, -.045], seg: 12 });
    const hatC = (c, slot) => paint(o.hatColor || c, slot);
    if (o.hat === 'cap') { hatC(null, S.TOP).ball([.158, .13, .165], { at: [0, hy + .055, 0], cut: .5, seg: 14 }).cyl(.11, .11, .018, { at: [0, hy + .06, .16], seg: 12, scale: [1, 1, .9] }); }
    if (o.hat === 'beanie') { hatC(null, S.TOP).ball([.162, .165, .168], { at: [0, hy + .05, -.005], cut: .52, seg: 14 }).torus(.15, .032, { at: [0, hy + .05, -.005], seg: 16, tube: 6 }); }
    if (o.hat === 'brim') { hatC('#e9cf9a').cyl(.27, .27, .02, { at: [0, hy + .09, 0], seg: 18 }).cyl(.155, .135, .13, { at: [0, hy + .16, 0], seg: 14 }); }
    if (o.hat === 'hard') { hatC('#f7c33b').ball([.168, .15, .18], { at: [0, hy + .06, 0], cut: .5, seg: 14 }).cyl(.19, .19, .02, { at: [0, hy + .062, .02], seg: 16 }); }
    k.flex(0, 0);
    if (o.bag === 'backpack') paint(o.bagColor, S.BAG).rbox([.28, .36, .15], .06, { at: [0, 1.16, -.2] });
    if (o.bag === 'tote') paint(o.bagColor, S.BAG).rbox([.09, .3, .3], .03, { at: [.29, .82, 0] }).tube([[.29, .96, .1], [.23, 1.36, .04], [.23, 1.36, -.04], [.29, .96, -.1]], .012, { seg: 12, sides: 5 });
  });
  return k;
}
