// The regulars' board, opened from the name in the corner of the title: who you are, and your ten furthest runs.
import { count, esc } from './words.js';
import { drawBox } from './pen.js';

export class Board {
  constructor(root, regulars, changed) {
    this.regulars = regulars; this.changed = changed; this.daily = false;
    root.insertAdjacentHTML('beforeend', `<section class="board" role="dialog" aria-modal="true" aria-labelledby="board-h" hidden><div class="sign">
        <p class="who-is">You are running as</p><h2 id="board-h" aria-live="polite"></h2>
        <button type="button" class="quiet rename">Another name</button>
        <div class="tabs"><button type="button" class="tab" aria-pressed="true">All runs</button><button type="button" class="tab" aria-pressed="false">Today’s route</button></div>
        <ol class="runs"></ol><p class="none"></p><p class="where">Kept in this browser only</p>
        <button type="button" class="main shut">Back</button>
      </div></section>`);
    const el = this.el = root.querySelector('.board'), q = s => el.querySelector(s); this.name = q('h2'); this.list = q('.runs'); this.none = q('.none'); this.tabs = [...el.querySelectorAll('.tab')];
    drawBox(q('.sign'), { seed: 34, slack: 3, bow: 2.2 }); drawBox(q('.shut'), { seed: 15, slack: 1.4 });
    q('.rename').addEventListener('click', () => { regulars.rename(); this.fill(); changed(); });
    this.tabs.forEach((t, i) => t.addEventListener('click', () => { this.daily = i === 1; this.fill(); }));
    q('.shut').addEventListener('click', () => this.close()); el.addEventListener('click', e => { if (e.target === el) this.close(); });
    // while the board is up, no key may reach the game behind it
    addEventListener('keydown', e => { if (el.hidden) return; e.stopPropagation(); if (e.key === 'Escape') this.close(); }, true);
  }
  open(from) { this.from = from; this.fill(); this.el.hidden = false; this.el.querySelector('.shut').focus({ preventScroll: true }); }
  close() { if (this.el.hidden) return; this.el.hidden = true; this.from ? this.from.focus({ preventScroll: true }) : document.activeElement?.blur?.(); }
  fill() {
    const runs = this.regulars.top(this.daily), loc = /^en/i.test(navigator.language || '') ? navigator.language : 'en-GB';
    this.name.textContent = this.regulars.me.name; this.tabs.forEach((t, i) => t.setAttribute('aria-pressed', String(this.daily === (i === 1))));
    this.list.innerHTML = runs.map((r, i) => `<li><span>${i + 1}</span><b>${count(r.m)} m</b><span class="by">${esc(r.name)}</span><span>${r.at ? esc(new Date(r.at).toLocaleDateString(loc, { day: 'numeric', month: 'short' })) : ''}</span></li>`).join('');
    this.none.hidden = runs.length > 0; this.none.textContent = this.daily ? 'You have not run today’s route yet.' : 'Finish a run and it goes up here.';
  }
}
