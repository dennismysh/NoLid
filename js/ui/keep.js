// The save code, and the warning that there is no other copy. Opened from the title, or by itself when there is
// something to lose. Leaving without the code takes a second, deliberate step.
import { count } from './words.js';
import { drawBox } from './pen.js';

const LOST = 'Not by you, and not by us: there is no account and no other copy.';
export class Keep {
  /** on: { changed() after anything here changed, loaded() after a code was brought back } */
  constructor(root, saves, on) {
    this.saves = saves; this.on = on;
    root.insertAdjacentHTML('beforeend', `<section class="keep" role="dialog" aria-modal="true" aria-labelledby="keep-h" aria-describedby="keep-p" hidden><div class="sign">
        <h2 id="keep-h"></h2><p class="why" id="keep-p"></p>
        <textarea class="code" rows="3" spellcheck="false" autocomplete="off" autocapitalize="characters"></textarea>
        <p class="tell" role="status"></p>
        <button type="button" class="main do"><span></span></button>
        <div class="also"><button type="button" class="quiet a"></button><button type="button" class="quiet b"></button></div>
      </div></section>`);
    const el = this.el = root.querySelector('.keep'), q = s => el.querySelector(s); this.head = q('h2'); this.why = q('.why'); this.code = q('.code'); this.tell = q('.tell'); this.main = q('.do'); this.a = q('.a'); this.b = q('.b');
    drawBox(q('.sign'), { seed: 55, slack: 3, bow: 2.2 }); drawBox(this.main, { seed: 19, slack: 1.4 });
    for (const b of [this.main, this.a, this.b]) b.addEventListener('click', () => b.act());
    this.code.addEventListener('focus', () => { if (this.code.readOnly) this.code.select(); });
    this.code.addEventListener('copy', () => { if (this.code.readOnly && this.code.selectionEnd - this.code.selectionStart >= this.code.value.length) this.kept(); });      // copied by hand
    // while this is up, no key may reach the game behind it
    addEventListener('keydown', e => { if (el.hidden) return; e.stopPropagation(); if (e.key === 'Escape') this.esc(); else if (e.key === 'Enter' && e.target === this.code) { e.preventDefault(); this.main.act(); } }, true);
  }
  /** then: what to do once it is closed. */
  open(from, then) { this.from = from; this.then = then; this.el.hidden = false; if (this.saves.any) { this.saves.asked(); this.save(); } else this.load(); this.main.focus({ preventScroll: true }); }
  close() { this.el.hidden = true; this.on.changed(); this.from ? this.from.focus({ preventScroll: true }) : document.activeElement?.blur?.(); const f = this.then; this.then = null; f?.(); }

  /** One face of the sign. Each button is [what it says, what it does]. */
  face(name, { head, why, code, tell = '', main, a, b, esc = b[1] }) {
    this.el.dataset.face = name; this.head.textContent = head; this.why.textContent = why; this.tell.textContent = tell; this.esc = esc;
    this.code.hidden = code === undefined; this.code.value = code || ''; this.code.readOnly = !!code; this.code.setAttribute('aria-label', code ? 'Your save code' : 'Type or paste a save code'); this.code.rows = code && code.length < 24 ? 1 : 3; this.code.scrollTop = 0;
    for (const [el, x] of [[this.main, main], [this.a, a], [this.b, b]]) { el.hidden = !x; if (x) { (el === this.main ? el.lastElementChild : el).textContent = x[0]; el.act = x[1]; } }
  }
  save() {
    const S = this.saves, safe = S.safe;
    this.face('save', { head: 'Keep this code!', why: 'It is the only way to get your progress back. Your game lives in this browser alone. Browsers can clear it, some after a week away. Then, or on a new phone, everything is gone for good.', code: S.code(),
      tell: safe ? 'You have saved this one. Play on, and you will need a new one.' : `${this.sum(S.chapters, S.best)}. Not saved yet.`,
      main: ['Copy code', () => this.copy()], a: ['Load a code', () => this.load()], b: safe ? ['Done', () => this.close()] : ['Not now', () => this.warn()] });
  }
  warn() {
    this.face('warn', { head: 'Leave without saving?', why: `Without this code, lost progress cannot be recovered. ${LOST}`, code: this.saves.code(), tell: `At risk: ${this.sum(this.saves.chapters, this.saves.best)}.`,
      main: ['Copy code', () => this.copy()], a: ['I wrote it down', () => { this.saves.keep(); this.close(); }], b: ['Leave unsaved', () => this.close()], esc: () => this.save() });
    this.main.focus({ preventScroll: true });
  }
  load() {
    const back = this.saves.any;
    this.face('load', { head: 'Load a code', why: 'Paste or type your save code. Anything better in this browser stays.', code: '', main: ['Load', () => this.take()], a: back && ['My code', () => this.save()], b: ['Close', () => this.close()] });
  }
  take() {
    if (!this.code.value.trim()) { this.tell.textContent = 'Put your code in the box first.'; this.code.focus({ preventScroll: true }); return; }
    const got = this.saves.load(this.code.value); if (!got) { this.tell.textContent = 'That code does not work. Check that all of it is there.'; return; }
    this.then = null; this.on.loaded();
    this.face('done', { head: 'Welcome back', why: `${got.name ? `${got.name}: ` : ''}${this.sum(got.chapters, got.best)}.`, tell: 'Your code holds progress up to the day you made it. Get a new one as you play on.', main: ['Carry on', () => this.close()], esc: () => this.close() });
    this.main.focus({ preventScroll: true });
  }
  sum(chapters, best) { return [chapters ? `${count(chapters)} chapter${chapters > 1 ? 's' : ''} delivered` : '', best ? `best run ${count(best)} m` : ''].filter(Boolean).join(', ') || 'a fresh start'; }

  async copy() {
    let ok = false; try { await navigator.clipboard.writeText(this.code.value); ok = true; } catch { this.code.focus({ preventScroll: true }); this.code.select(); try { ok = document.execCommand('copy'); } catch { /* no clipboard at all */ } }
    if (this.el.hidden) return; if (ok) this.kept(); else this.tell.textContent = 'Copying is blocked here. Copy the code in the box, or write it down.';
  }
  kept() {
    this.saves.keep(); this.save(); this.head.textContent = 'Now paste it somewhere'; this.tell.textContent = 'Copied. Put it in your notes, or send it to yourself, before you copy anything else.';
    this.main.lastElementChild.textContent = 'Done'; this.main.act = () => this.close(); this.b.textContent = 'Copy again'; this.b.act = () => this.copy(); this.esc = () => this.close(); this.on.changed();
  }
}
