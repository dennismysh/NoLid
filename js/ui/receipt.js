// Game over: the till prints what happened. A strip of paper comes up out of the bottom edge, a line at a time.
import { makeBill, label, resultText, barcode } from './bill.js';
import { lastLine, chapterLine, count, esc, nth } from './words.js';
import { slipPath, drawBox } from './pen.js';
import { COUNT } from '../chapters/book.js';

const row = (a, b, cls = '') => `<li class="${cls}"><span>${esc(a)}</span><i></i><span>${esc(b)}</span></li>`;
const LOGO = '<svg class="logo" viewBox="-16 -230 716 262" aria-hidden="true"><use href="#nl-letters"/><use class="lh" href="#nl-handle"/><circle class="lr" cx="236" cy="-70" r="72"/><circle cx="236" cy="-70" r="50"/><path d="M5-33C13-17 23-8 22 5C21 17 11 24 0 24C-12 24-22 16-22 4C-22-9-7-15 5-33Z" transform="translate(513 -178) rotate(12)"/></svg>';
const FEED = 1080;                                           // ms from the first line to the last

export class Receipt {
  constructor(root, on, say) {
    this.root = root; this.on = on; this.say = say;
    root.insertAdjacentHTML('beforeend', `<section class="over" aria-label="Receipt" hidden>
      <div class="slip"><svg class="sheet" aria-hidden="true"><path class="sh-cast"/><path class="sh-fill"/><path class="sh-curl"/><path class="sh-line"/></svg><div class="print"></div></div>
      <div class="acts"><button type="button" class="main again">Run again</button><button type="button" class="quiet other"></button><button type="button" class="quiet list">Chapters</button><button type="button" class="quiet copy"><span>Copy result</span></button><textarea class="manual" readonly rows="3" aria-label="Your result, ready to copy" hidden></textarea></div>
    </section>`);
    const q = s => this.el.querySelector(s); this.el = root.querySelector('.over'); this.slip = q('.slip'); this.print = q('.print'); this.acts = q('.acts'); this.again = q('.again'); this.other = q('.other'); this.list = q('.list'); this.copyB = q('.copy'); this.manual = q('.manual');
    drawBox(this.again, { seed: 12 });
    this.again.addEventListener('click', () => on.start(this.chapter ? { chapter: this.won ? Math.min(COUNT, this.chapter.n + 1) : this.chapter.n } : { daily: this.daily }));
    this.other.addEventListener('click', () => on.start(this.chapter ? (this.won ? { chapter: this.chapter.n } : {}) : { daily: !this.daily })); this.list.addEventListener('click', () => on.chapters());
    this.copyB.addEventListener('click', () => this.copy());
    // its own size, not the window's event: inside a viewer the page can change size without one
    new ResizeObserver(() => { if (!this.el.hidden && this.room !== innerWidth + 'x' + innerHeight) this.fit(); }).observe(this.el);
    document.fonts?.load?.('19px "Nolid Till"').catch(() => {});      // or the first bill would be measured in some other type
  }

  open(data, { secs, still, keys }) {
    this.data = data; this.secs = secs; this.daily = !!data.daily; const c = this.chapter = data.chapter || null; this.won = !!data.won; this.list.hidden = !c; this.el.classList.toggle('for-chapter', !!c);
    this.again.lastChild.textContent = !c ? 'Run again' : !this.won ? 'Try again' : c.n < COUNT ? 'Next chapter' : 'Once more'; this.other.textContent = c ? (this.won ? 'Same again' : 'Endless run') : this.daily ? 'A different route' : 'Today’s route';
    this.el.hidden = false; this.manual.hidden = true; this.copyB.firstChild.textContent = 'Copy result'; this.fit();
    const b = this.bill; this.say(c && this.won ? `Chapter ${c.n} delivered with ${b.left} millilitres left. ${data.cups} of 3 cups.` : `${data.record ? 'Your furthest yet. ' : ''}The mug is empty after ${count(b.m)} metres. ${b.top ? `Biggest spill: ${label(b.top)}, ${b.top.ml} millilitres.` : ''}`);
    const ready = () => { this.el.classList.remove('printing'); this.el.classList.add('printed'); this.on.printed?.(); if (keys && !this.el.hidden) this.again.focus({ preventScroll: true }); };
    this.el.classList.remove('printed'); this.el.classList.add('printing');
    if (still || !this.slip.animate) return ready();
    this.feed().then(ready, () => {});
  }
  close() { this.moves?.forEach(a => a.cancel()); this.moves = null; this.el.hidden = true; this.el.classList.remove('printing', 'printed'); }

  /** Fill in as much of the bill as this screen has room for. The sums are right whatever is folded away. */
  fit() {
    this.room = innerWidth + 'x' + innerHeight;
    const tries = [[8, ''], [7, ''], [6, ''], [6, 'snug'], [5, 'snug'], [4, 'snug'], [4, 'snug tight'], [3, 'snug tight'], [2, 'snug tight']];
    for (const [room, size] of tries) { this.el.dataset.size = size; this.fill(room); if (this.slip.offsetHeight <= innerHeight - 14) break; }
    const w = this.slip.offsetWidth, h = this.slip.offsetHeight + 60, { edge, sheet } = slipPath(w, h, this.bill.seed), q = s => this.slip.querySelector(s);
    q('.sh-fill').setAttribute('d', sheet); q('.sh-cast').setAttribute('d', sheet); q('.sh-line').setAttribute('d', sheet); q('.sh-curl').setAttribute('d', `${edge}L${w} 21C${w * .7} 9 ${w * .3} 8 0 15Z`);
  }
  fill(room) {
    const { run } = this.data, b = this.bill = makeBill(run, room, this.secs), now = new Date(), loc = /^en/i.test(navigator.language || '') ? navigator.language : 'en-GB';
    const when = b.daily ? 'Today’s route' : now.toLocaleString(loc, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }), code = barcode(this.chapter ? `CH${this.chapter.n}` : String(b.seed));
    const c = this.chapter, line = c ? chapterLine({ n: c.n, won: this.won, left: c.long - b.m, cups: this.data.cups, seed: b.seed, top: b.top, total: b.total, m: b.m }) : lastLine({ m: b.m, seed: b.seed, top: b.top, total: b.total, record: this.data.record, near: b.near, beans: b.beans, crashes: b.crashes });
    this.print.innerHTML = `${LOGO}<p class="motto">More lids on Thursday</p>
      <ul class="head">${row(c ? `Chapter ${c.n}` : `Order ${b.seed}`, when, 'plain')}${row('For', this.data.name, 'plain')}</ul>
      ${c ? `<p class="street">${esc(c.title)}</p>` : ''}<p class="ran">${this.won ? `<b>${b.left}</b> ml` : `<b>${count(b.m)}</b> m${c ? ` of ${count(c.long)}` : ''}`}</p>${this.won ? `<p class="stamp"><span>${['', 'Delivered', 'Nicely carried', 'Barely a drop'][this.data.cups]}</span></p>` : this.data.record ? '<p class="stamp"><span>Furthest yet</span></p>' : ''}
      <ul class="bill">${row('Coffee, full mug', `${b.poured} ml`)}${b.topped ? row('Topped up on the way', `${b.topped} ml`) : ''}</ul>
      <ul class="bill cut">${b.rows.map(r => row(label(r), `${r.ml} ml`)).join('')}</ul>
      <ul class="bill cut sum">${row('Spilled', `${b.total} ml`)}${row('Left for the customer', `${b.left} ml`)}</ul>
      <ul class="bill cut counts">${row('Close calls', b.near)}${row('Beans', b.beans)}${row('Time', b.time)}${this.place()}</ul>
      <p class="last">${esc(line)}</p>
      <svg class="bars" viewBox="0 0 ${code.width} 1" preserveAspectRatio="none" role="img" aria-label="Barcode"><path d="${code.path}"/></svg>`;
  }

  /** Where this run stands on the regulars' board, if it is on it at all. On today's route, that board is the one that counts. */
  place() { const p = this.data.place || {}, n = this.daily ? p.today : p.all; return n ? row(this.daily ? 'Today’s route, your runs' : 'Among your runs', nth(n)) : ''; }

  /** The feed: the paper jumps up by one line, waits for the head to print the next, and so on. */
  feed() {
    const H = this.slip.offsetHeight + 12, stops = [0]; for (const e of this.print.querySelectorAll('.logo, .motto, li, .ran, .last, .bars')) { let y = e.offsetHeight || e.getBoundingClientRect().height, p = e; while (p && p !== this.slip) { y += p.offsetTop || 0; p = p.offsetParent; } stops.push(y); }
    stops.push(H - (H - Math.max(...stops)) * .5, H); stops.sort((a, b) => a - b);
    const cost = stops.map((y, i) => i ? 1 + (y - stops[i - 1]) * .035 : 0), sum = cost.reduce((s, c) => s + c, 0), frames = [{ transform: `translateY(${H}px)`, offset: 0 }]; let t = 0;
    for (let i = 1; i < stops.length; i++) { const t1 = t + cost[i] / sum, y = `translateY(${(H - stops[i]).toFixed(1)}px)`; frames.push({ transform: y, offset: t + (t1 - t) * .5 }, { transform: y, offset: Math.min(1, t1) }); t = t1; }
    frames[frames.length - 1].offset = 1; const beside = getComputedStyle(this.acts).position === 'fixed';
    this.moves = [this.slip.animate(frames, { duration: FEED, easing: 'linear' }), beside ? this.acts.animate([{ opacity: 0 }, { opacity: 0, offset: .8 }, { opacity: 1 }], FEED) : this.acts.animate(frames, { duration: FEED, easing: 'linear' })];
    return Promise.all(this.moves.map(m => m.finished));
  }

  /** Clipboard, inside the click. If the browser will not, show the text so it can be copied by hand. */
  async copy() {
    const text = resultText(this.bill, this.data.name); let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch {
      const t = this.manual; t.hidden = false; t.value = text; t.focus({ preventScroll: true }); t.select(); try { ok = document.execCommand('copy'); } catch { /* no clipboard at all */ } if (ok) { t.hidden = true; this.copyB.focus({ preventScroll: true }); }
    }
    const s = this.copyB.firstChild; s.textContent = ok ? 'Copied' : 'Select and copy'; this.copyB.classList.toggle('done', ok); this.say(ok ? 'Result copied' : 'Copying is blocked here. The text is selected for you to copy.');
    clearTimeout(this.back); if (ok) this.back = setTimeout(() => { s.textContent = 'Copy result'; this.copyB.classList.remove('done'); }, 2200);
  }
}
