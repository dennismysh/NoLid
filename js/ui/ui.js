// The interface: real HTML over the canvas. This file wires the screens to the game's states; each part lives beside it.
// #ui lets every touch through to the canvas; only buttons, the pause sign and the receipt take pointer events.
import { Wordmark } from './wordmark.js';
import { Print } from './print.js';
import { Hud } from './hud.js';
import { Teach } from './teach.js';
import { Receipt } from './receipt.js';
import { Lab } from './lab.js';
import { Board } from './board.js';
import { Chapters } from './chapters.js';
import { Keep } from './keep.js';
import { drawBox } from './pen.js';
import { count } from './words.js';
import { titleOf } from '../chapters/book.js';

const SOUND = `<svg viewBox="0 0 44 44" aria-hidden="true"><g class="i-ink"><path d="M10 18.5L16 18.2L23.5 12L23 32L16 26L10.3 26Z"/><path class="i-on" d="M28 17.5C30.6 20 30.6 24 28 26.6M32 13.8C36.6 18.4 36.6 25.6 32 30.2"/><path class="i-off" d="M28.5 18L36 26M36 18L28.5 26"/></g><g class="i-paint"><path class="solid" d="M10 18.5L16 18.2L23.5 12L23 32L16 26L10.3 26Z"/><path class="i-on" d="M28 17.5C30.6 20 30.6 24 28 26.6M32 13.8C36.6 18.4 36.6 25.6 32 30.2"/><path class="i-off" d="M28.5 18L36 26M36 18L28.5 26"/></g></svg>`;

export class UI {
  constructor(root, on) {
    this.root = root; this.on = on; this.state = ''; this.t0 = 0; this.t1 = 0;
    this.title = root.querySelector('.title');
    this.title.insertAdjacentHTML('beforeend', `
      <button type="button" class="icon sound" aria-pressed="true" aria-label="Sound">${SOUND}</button>
      <button type="button" class="who on-scene" aria-label="Your name and best runs"><span class="me"></span><small class="best"></small></button>
      <div class="go"><button type="button" class="main run">Run</button><div class="ways"><button type="button" class="quiet on-scene route"><span>Today’s route</span><small>One city for everyone</small></button><button type="button" class="quiet on-scene chaps"><span>Chapters</span><small></small></button><button type="button" class="quiet on-scene saver"><span>Save code</span><small></small></button></div></div>`);
    this.hud = new Hud(root, on); this.teach = new Teach(root);
    root.insertAdjacentHTML('beforeend', `<section class="pause" role="dialog" aria-modal="true" aria-labelledby="pause-h" hidden><div class="sign">
        <svg class="cord" viewBox="0 0 240 90" aria-hidden="true"><path d="M20 90L119 14L222 90"/><circle cx="119.5" cy="12" r="5"/></svg>
        <h2 id="pause-h">Back in a minute</h2>
        <button type="button" class="main resume">Keep running</button>
        <button type="button" class="item restart">Start over</button>
        <button type="button" class="item" role="switch" data-set="muted" aria-checked="true"><span>Sound</span><em></em></button>
        <button type="button" class="item" role="switch" data-set="calm" aria-checked="false"><span>Calmer motion</span><em></em></button>
        <button type="button" class="item" role="switch" data-set="lab" aria-checked="false"><span>Show the workings</span><em>off</em></button>
        <button type="button" class="item home">Home</button>
      </div></section>`);
    const q = s => root.querySelector(s); this.pause = q('.pause'); this.sign = q('.sign');
    root.insertAdjacentHTML('beforeend', '<p class="sr" role="status" aria-live="polite"></p><div class="lab"></div>'); this.live = q('.sr'); this.lab = new Lab(q('.lab'));
    this.receipt = new Receipt(root, on, text => this.say(text)); this.print = new Print(root); this.mark = new Wordmark(q('.mark'));

    this.board = new Board(root, on.regulars, () => this.who()); this.book = new Chapters(root, on.progress, n => on.start({ chapter: n })); this.keep = new Keep(root, on.saves, { changed: () => this.who(), loaded: () => on.loaded() }); this.who(); on.printed = () => { clearTimeout(this.soon); this.soon = setTimeout(() => { if (this.state === 'over' && this.book.el.hidden) this.remind(); }, 1600); }; on.chapters = () => this.book.open(this.keys ? root.querySelector('.over .list') : null, this.run?.chapter?.n);
    drawBox(q('.run'), { seed: 3 }); drawBox(q('.resume'), { seed: 8, slack: 1.4 }); drawBox(this.sign, { seed: 21, slack: 3, bow: 2.2 });
    const click = (s, f) => q(s).addEventListener('click', f);
    click('.run', () => on.start({ daily: false })); click('.route', () => on.start({ daily: true })); click('.chaps', () => this.book.open(this.keys ? q('.chaps') : null)); click('.saver', () => this.keep.open(this.keys ? q('.saver') : null)); click('.sound', () => on.mute()); click('.who', () => this.board.open(this.keys ? q('.who') : null));
    click('.resume', () => on.resume()); click('.home', () => on.home()); click('.restart', () => { const daily = this.run?.daily, chapter = this.run?.chapter?.n; on.home(); on.start({ daily, chapter }); });
    click('[data-set=muted]', () => on.mute()); click('[data-set=calm]', () => on.calm()); click('[data-set=lab]', () => this.toggleLab());
    this.keys = false; addEventListener('keydown', () => { this.keys = true; }, true); addEventListener('pointerdown', () => { this.keys = false; }, true);
    addEventListener('keydown', e => { if (e.key !== 'Tab') return; if (!this.keep.el.hidden) this.trap(e, this.keep.el); else if (!this.board.el.hidden) this.trap(e, this.board.el); else if (!this.book.el.hidden) this.trap(e, this.book.el); else if (this.state === 'paused') this.trap(e, this.pause); }, true);
  }

  /** Ask for the code to be kept, if it is time. then: what the player was about to do, done once the popup is gone. */
  remind(then) { if (!this.keep.el.hidden || !this.on.saves.due) return false; this.keep.open(this.keys ? document.activeElement : null, then); return true; }
  /** The game has changed state: 'title' | 'play' | 'paused' | 'over'. */
  show(state, data) {
    const was = this.state; this.state = state; this.run = data.run; this.root.dataset.state = state;
    if (state !== 'over') this.receipt.close();
    this.title.inert = state !== 'title'; this.mark.on = state === 'title'; this.pause.hidden = state !== 'paused';
    this.hud.el.hidden = state === 'title' || state === 'over'; this.hud.el.inert = state !== 'play';
    if (state === 'title') { this.bestM = Math.floor(data.best); this.who(); this.teach.hide(); } else { this.board.close(); this.book.close(); }
    if (state === 'play' && was !== 'paused') { this.hud.reset({ best: data.best, chapter: data.chapter }); document.activeElement?.blur?.(); }
    if (state === 'paused' && this.keys) this.pause.querySelector('.resume').focus({ preventScroll: true });
    if (state === 'over') { this.teach.hide(); this.receipt.open(data, { secs: this.t1 - this.t0, still: this.still, keys: this.keys }); }
  }
  /** The corner of the title: your name, and how far you have got. */
  who() { const m = this.bestM, w = this.title.querySelector('.who'), name = this.on.regulars.me.name; w.querySelector('.me').textContent = name; w.querySelector('.best').textContent = m > 0 ? `Your best is ${count(m)} m` : 'Your runs'; w.setAttribute('aria-label', `${name}. ${m > 0 ? `Your best is ${count(m)} metres. ` : ''}Change your name or see your runs`);
    const P = this.on.progress; this.title.querySelector('.chaps small').textContent = P.started ? `Next: ${P.next}, ${titleOf(P.next)}` : 'A thousand streets';
    const S = this.on.saves, b = this.title.querySelector('.saver'); b.querySelector('small').textContent = !S.any ? 'Load one' : S.safe ? 'Saved' : 'Not saved'; }
  /** Called every frame while the clock runs (not while paused). */
  update(run, dt, state) {
    this.print.update(dt, run.chaos.heat);
    if (state === 'title') this.mark.update(dt); else if (state === 'play') { this.hud.update(run, dt); this.teach.update(run); }
    this.lab.update(run, dt);
  }
  event(e, run) {
    if (e.type === 'start') this.t0 = e.t; else if (e.type === 'empty' || e.type === 'served') this.t1 = e.t;
    this.hud.event(e, run); this.teach.event(e, run);
  }
  settings(s) {
    this.still = s.calm || matchMedia('(prefers-reduced-motion: reduce)').matches; this.root.classList.toggle('still', this.still);
    const b = this.title.querySelector('.sound'); b.setAttribute('aria-pressed', String(!s.muted)); b.classList.toggle('off', s.muted);
    this.flip('muted', !s.muted); this.flip('calm', s.calm);
  }
  flip(key, on) { const i = this.root.querySelector(`[data-set=${key}]`); i.setAttribute('aria-checked', String(!!on)); i.querySelector('em').textContent = on ? 'on' : 'off'; }
  /** Key L, or the switch on the pause sign. The panel itself is js/ui/lab.js; it lives in <div class="lab">. */
  toggleLab() { const on = this.lab.toggle(); this.root.classList.toggle('lab-open', on); this.flip('lab', on); if (on && this.state === 'paused') this.lab.update(this.run, 1); }

  /** Tell a screen reader, politely. */
  say(text) { this.live.textContent = ''; setTimeout(() => { this.live.textContent = text; }, 60); }
  /** Keep Tab inside a sign while it hangs there. */
  trap(e, box) { const all = [...box.querySelectorAll('button:not(:disabled), textarea')].filter(x => x.offsetParent), a = document.activeElement, first = all[0], last = all[all.length - 1]; if (!box.contains(a)) { e.preventDefault(); first.focus(); } else if (e.shiftKey && a === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); } }
}
