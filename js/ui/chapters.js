// The book of chapters, opened from the title or from the receipt: ten stages, a hundred streets in each.
import { STAGES, COUNT, titleOf, chapter } from '../chapters/book.js';
import { esc, count } from './words.js';
import { drawBox } from './pen.js';

const CUP = '<svg viewBox="0 0 22 18" aria-hidden="true"><path d="M3 3H15L14 15H4Z"/><path class="ear" d="M15 5.5C20 4.5 20 11.5 14.6 11"/></svg>';
export class Chapters {
  constructor(root, progress, play) {
    this.progress = progress; this.play = play; this.stage = 1;
    root.insertAdjacentHTML('beforeend', `<section class="board book" role="dialog" aria-modal="true" aria-labelledby="book-h" hidden><div class="sign">
        <div class="turn"><button type="button" class="page back" aria-label="Stage before"><svg viewBox="0 0 30 30" aria-hidden="true"><path d="M19 5C15 9 11 12 9 15C12 18 15 21 19.5 25"/></svg></button>
          <div aria-live="polite"><p class="who-is"></p><h2 id="book-h"></h2></div>
          <button type="button" class="page on" aria-label="Next stage"><svg viewBox="0 0 30 30" aria-hidden="true"><path d="M11 5C15 9 19 12 21 15C18 18 15 21 10.5 25"/></svg></button></div>
        <ol class="streets"></ol>
        <div class="feet"><button type="button" class="quiet shut">Back</button><button type="button" class="main next"></button></div>
      </div></section>`);
    const el = this.el = root.querySelector('.book'), q = s => el.querySelector(s); this.head = q('h2'); this.sub = q('.who-is'); this.list = q('.streets'); this.before = q('.back'); this.after = q('.on'); this.go = q('.next'); this.label = document.createElement('span'); this.go.append(this.label);
    drawBox(q('.sign'), { seed: 55, slack: 3, bow: 2.2 }); drawBox(this.go, { seed: 18, slack: 1.4 });
    this.before.addEventListener('click', () => this.turn(-1)); this.after.addEventListener('click', () => this.turn(1)); q('.shut').addEventListener('click', () => this.close());
    this.go.addEventListener('click', () => this.start(this.progress.next)); this.list.addEventListener('click', e => { const b = e.target.closest('button'); if (b && !b.disabled) this.start(+b.dataset.n); });
    el.addEventListener('click', e => { if (e.target === el) this.close(); });
    // while the book is open, no key may reach the game behind it
    addEventListener('keydown', e => { if (el.hidden) return; e.stopPropagation(); if (e.key === 'Escape') this.close(); else if (e.key === 'ArrowLeft') this.turn(-1); else if (e.key === 'ArrowRight') this.turn(1); }, true);
  }
  /** at: a chapter to have in view; otherwise the next one to do. */
  open(from, at = this.progress.next) { this.from = from; this.el.hidden = false; this.stage = chapter(at).stage; this.fill(at); this.go.focus({ preventScroll: true }); }
  close() { if (this.el.hidden) return; this.el.hidden = true; this.from ? this.from.focus({ preventScroll: true }) : document.activeElement?.blur?.(); }
  start(n) { this.el.hidden = true; this.play(n); }
  turn(d) { const s = this.stage + d; if (s < 1 || s > STAGES.length) return; this.stage = s; this.fill(); }
  fill(at) {
    const S = STAGES[this.stage - 1], P = this.progress, open = P.open, next = P.next; let html = '';
    for (let n = S.from; n <= S.to; n++) {
      const ok = n <= open, cups = ok ? P.cups(n) : 0;
      html += ok ? `<li><button type="button" data-n="${n}" class="${n === next ? 'now' : ''}"><span class="no">${n}</span><span class="what"><b>${esc(titleOf(n))}</b><small>${esc(chapter(n).line)}</small></span><span class="cups" ${cups ? `role="img" aria-label="Delivered, ${cups} of 3 cups"` : ''}>${cups ? [1, 2, 3].map(i => CUP.replace('<svg', `<svg class="${i <= cups ? 'full' : ''}"`)).join('') : ''}</span></button></li>`
        : `<li class="shutters"><span class="no">${n}</span><span class="what">Not open yet</span></li>`;
    }
    this.list.innerHTML = html; this.sub.textContent = `Stage ${S.n} of ${STAGES.length}, ${P.inStage(S.n)} of 100 delivered`; this.head.textContent = S.name;
    this.before.disabled = S.n === 1; this.after.disabled = S.n === STAGES.length; this.label.textContent = P.ml(COUNT) && next === COUNT ? `Run ${count(next)} again` : `Run ${count(next)}`;
    const li = at && this.list.children[at - S.from]; this.list.scrollTop = li ? Math.max(0, li.offsetTop - this.list.offsetTop - 60) : 0;
  }
}
