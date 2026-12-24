// The only tutorial. The first time something has to be jumped, dodged or slid under, a small drawing shows the move.
// Do the move once, at any time, and its drawing never comes back.
import { svg } from './pen.js';

const KEY = 'nolid.moves', FAR = 26, NEAR = 5;             // metres before the meeting at which a drawing may be up
const SAY = {
  touch: { jump: 'Swipe up to jump', slide: 'Swipe down to slide', left: 'Swipe left to dodge', right: 'Swipe right to dodge' },
  keys: { jump: 'Up to jump', slide: 'Down to slide', left: 'Left to dodge', right: 'Right to dodge' },
};
const HAND = `<g class="t-hand"><path class="t-skin" d="M19 47L18.5 11C18.5 2.5 30.5 2.5 30.5 11L31 33C32 27.5 42 28 42.5 34.5C44.5 30 53 31.5 53.5 37.5C56 34.5 63 36.5 63 43L62.5 58C62.5 70 57 76 53 82L25 82C21 74 10 66 4.5 56.5C1 50.5 7.5 45 12.5 49.5L19 55Z"/><path class="t-crease" d="M31 33L31.3 46M42.5 35L42.7 47M53.5 38.5L53.4 48.5"/><path class="t-cuff" d="M21 80.5Q39 85 57 80L59 96Q39 101 19 96.5Z"/></g>`;
const KEYCAP = `<g class="t-key"><path class="t-side" d="M9 22Q38 18 67 21.5L69 77Q39 82 7 78Z"/><g class="t-cap"><path class="t-top" d="M10 12Q38 8.5 66 11.5Q68 38 66.5 64Q38 68 9.5 65Q7.5 38 10 12Z"/><path class="t-arrow" d="M38 53C37.4 44 37.6 34 38.2 24M26.5 35C31 32 35 28 38.2 23.4C41.5 28 45.5 32 50 34.6"/></g></g>`;

export class Teach {
  constructor(root) {
    root.insertAdjacentHTML('beforeend', `<div class="teach" aria-hidden="true"><div class="t-turn"><svg class="t-trail" viewBox="0 0 40 150"><path class="t-under" d="M20 142C17 106 23 70 19.5 20M7 36C12 31 16.5 25 19.6 17C23.5 25 28 31 33.5 35.5"/><path class="t-over" d="M20 142C17 106 23 70 19.5 20M7 36C12 31 16.5 25 19.6 17C23.5 25 28 31 33.5 35.5"/></svg></div><div class="t-act"></div><p class="t-say on-scene"></p></div>`);
    this.el = root.querySelector('.teach'); this.act = this.el.querySelector('.t-act'); this.say = this.el.querySelector('.t-say'); this.done = {}; this.showing = null;
    try { this.done = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* private mode: teach again next time */ }
    this.how = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys';
    addEventListener('keydown', () => { this.how = 'keys'; }, { passive: true, capture: true });
    addEventListener('pointerdown', e => { if (e.pointerType === 'touch') this.how = 'touch'; }, { passive: true, capture: true });
  }
  learn(what) { if (this.done[what]) return; this.done[what] = 1; try { localStorage.setItem(KEY, JSON.stringify(this.done)); } catch { /* as above */ } }
  event(e) { if (e.type === 'jump') this.learn('jump'); else if (e.type === 'slide') this.learn('slide'); else if (e.type === 'lane') this.learn('dodge'); }
  update(run) {
    if (this.done.jump && this.done.slide && this.done.dodge) return this.hide();
    let next = null; for (const e of run.encounters) if (e.u > NEAR && e.u < FAR && !e.hit && !e.done && e.k.act !== 'surface' && (!next || e.u < next.u)) next = e;
    if (!next || run.over || !blocks(next, run.lane) || this.done[next.k.act]) return this.hide();
    this.show(next.k.act === 'dodge' ? way(next, run) : next.k.act);
  }
  show(move) {
    const key = move + this.how; if (this.showing === key) return; this.showing = key;
    this.act.innerHTML = `<svg viewBox="0 0 76 100">${this.how === 'touch' ? HAND : KEYCAP}</svg>`; this.say.textContent = SAY[this.how][move];
    this.el.className = `teach up is-${move} by-${this.how}`;
  }
  hide() { if (!this.showing) return; this.showing = null; this.el.classList.remove('up'); }
}

/** Is this thing in the way of a runner in that lane? */
const blocks = (e, lane) => Math.abs(lane - e.lane) < e.k.span / 2 + .1;
/** Which way round it: the side that is free, or the one the director had in mind. */
function way(e, run) {
  const l = run.lane, left = l > -1 && !blocks(e, l - 1), right = l < 1 && !blocks(e, l + 1);
  if (left && right) return (run.director.pathAt?.(e.at)?.lane ?? 0) < l ? 'left' : 'right';
  return left ? 'left' : 'right';
}
void svg;
