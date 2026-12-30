// What you see while running: the distance, a coaster with the ring your mug has left on it, and a pause button.
// The ring is the coffee: as much of it is left as there is in the mug. Thirty dots around the rim fill with beans.
import { Rng, clamp } from '../core/rng.js';
import { BEANS_PER_TOPUP, FULL_ML, PICKUPS } from '../sim/kinds.js';
import { strokePath } from './pen.js';
import { count } from './words.js';

const n = x => +x.toFixed(2), R = 23.5;                                                      // radius of the stain, in an 80 × 80 drawing
/** A wobbly closed ring outline of mean radius r. */
function blob(r, wob, rng, k = 26) {
  const a = Array.from({ length: k }, () => r + rng.range(-wob, wob)), at = i => { const t = i / k * Math.PI * 2, q = (a[(i + k) % k] + a[(i + 1) % k] * .5 + a[(i + k - 1) % k] * .5) / 2; return [Math.cos(t) * q, Math.sin(t) * q]; };
  let d = ''; for (let i = 0; i <= k; i++) { const p = at(i), m = at(i + .5); d += i ? `Q${n(p[0])} ${n(p[1])} ${n((p[0] + at(i + 1)[0]) / 2)} ${n((p[1] + at(i + 1)[1]) / 2)}` : `M${n((p[0] + at(1)[0]) / 2)} ${n((p[1] + at(1)[1]) / 2)}`; void m; }
  return d + 'Z';
}

function coaster() {
  const r = new Rng(41), outer = blob(R + 4.4, .8, r), inner = blob(R - 3.9, .9, r), rim = blob(R + 3, .5, r), well = blob(R - 2.6, .6, r);
  const dots = Array.from({ length: BEANS_PER_TOPUP }, (_, i) => { const t = (i + .5) / BEANS_PER_TOPUP * Math.PI * 2 - Math.PI / 2; return `<circle cx="${n(Math.cos(t) * 33.6)}" cy="${n(Math.sin(t) * 33.6)}" r="1.45"/>`; }).join('');
  const sprinkles = Array.from({ length: 9 }, (_, i) => { const t = i / 9 * Math.PI * 2 + r.range(-.2, .2), q = r.range(8.6, 11.6); return `<path d="M-1.2 0H1.2" transform="translate(${n(Math.cos(t) * q)} ${n(Math.sin(t) * q)}) rotate(${Math.round(r.range(0, 180))})" class="spr s${i % 3}"/>`; }).join('');
  return `<svg viewBox="-40 -40 80 80" aria-hidden="true" focusable="false">
    <defs><mask id="hud-left"><circle class="arc" r="${R}" pathLength="100" fill="none" stroke="#fff" stroke-width="13" transform="rotate(-90)"/></mask>
    <mask id="hud-bites"><rect x="-20" y="-20" width="40" height="40" fill="#fff"/><g class="bites"></g></mask></defs>
    <circle class="mat" r="37.6"/><circle class="mat-line" r="37.6"/>
    <g class="dots">${dots}</g>
    <path class="dry" d="${outer}${inner}" fill-rule="evenodd"/>
    <g mask="url(#hud-left)"><path class="wet" d="${outer}${inner}" fill-rule="evenodd"/><path class="wet-rim" d="${rim}"/><path class="wet-rim in" d="${well}"/></g>
    <g class="lid"><circle class="lid-a" r="15.5"/><circle class="lid-b" r="11.4"/><rect class="lid-c" x="-3.4" y="-9.4" width="6.8" height="3.4" rx="1.7"/><circle class="lid-d" cx="0" cy="4.4" r="1"/><circle class="lid-t" r="15.5" pathLength="100" transform="rotate(-90)"/></g>
    <g class="donut" ><g mask="url(#hud-bites)"><circle class="don-a" r="15.6"/><path class="don-b" d="${blob(13.4, 1.3, r, 14)}"/>${sprinkles}<circle class="don-c" r="4.6"/></g></g>
  </svg>`;
}

export class Hud {
  constructor(root, on) {
    root.insertAdjacentHTML('beforeend', `<section class="hud" hidden>
      <div class="far on-scene" aria-hidden="true"><span class="digits"></span><span class="unit">m</span><svg class="under" viewBox="0 0 120 10" preserveAspectRatio="none"><path class="u-ink" d="${strokePath(116, 5)}" pathLength="100"/><path class="u-paint" d="${strokePath(116, 5)}" pathLength="100"/></svg></div>
      <p class="past on-scene" aria-hidden="true">Past your best</p>
      <div class="chap on-scene"><p></p><b></b><p></p></div>
      <button type="button" class="halt" aria-label="Pause"><svg viewBox="0 0 44 44" aria-hidden="true"><path class="i-ink" d="M17 14.5C17.6 19 17.2 25 16.8 30M27 14C26.6 19.5 27.2 25 27.4 29.8"/><path class="i-paint" d="M17 14.5C17.6 19 17.2 25 16.8 30M27 14C26.6 19.5 27.2 25 27.4 29.8"/></svg></button>
      <div class="ring">${coaster()}<p class="ml" aria-hidden="true"><b></b><i>ml</i></p></div>
      <p class="lost on-scene" aria-hidden="true"></p><p class="lost on-scene" aria-hidden="true"></p>
    </section>`);
    const q = s => this.el.querySelector(s); this.el = root.querySelector('.hud'); this.digits = q('.digits'); this.unit = q('.unit'); this.chap = q('.chap'); this.arc = q('.arc'); this.ml = q('.ml b'); this.ring = q('.ring'); this.lidT = q('.lid-t'); this.bites = q('.bites'); this.dots = [...this.el.querySelectorAll('.dots circle')]; this.lost = [...this.el.querySelectorAll('.lost')];
    q('.halt').addEventListener('click', () => on.pause()); this.reset({});
  }
  reset({ best = 0, chapter = null }) {
    this.unit.textContent = chapter ? 'm to go' : 'm'; this.chap.classList.remove('go'); if (chapter) { const [no, name, line] = this.chap.children; no.textContent = `Chapter ${chapter.n}`; name.textContent = chapter.title; line.textContent = chapter.line; void this.chap.offsetWidth; this.chap.classList.add('go'); }
    this.best = best; this.was = {}; this.spill = { ml: 0, t: 0, quiet: 0 }; this.turn = 0; this.el.classList.remove('past-best', 'low', 'has-lid', 'has-donut'); for (const l of this.lost) l.classList.remove('go');
  }
  /** Run f only when the value has changed since last time. */
  if(key, value, f) { if (this.was[key] !== value) { const old = this.was[key]; this.was[key] = value; f(value, old); } }
  update(run, dt) {
    const c = run.coffee, far = run.chapter ? Math.ceil(run.left) : Math.floor(run.far);
    this.if('m', far, m => this.figures(count(m)));
    this.if('arc', Math.round(clamp(c.shown / FULL_ML) * 400) / 4, a => { this.arc.setAttribute('stroke-dasharray', `${a} 200`); this.arc.setAttribute('opacity', a > .2 ? 1 : 0); });
    this.if('ml', Math.max(0, Math.round(c.shown)), ml => { this.ml.textContent = ml; });
    this.if('beans', run.beans, b => this.dots.forEach((d, i) => d.classList.toggle('on', i < b)));
    this.if('low', c.shown < FULL_ML * .22 && run.started && !run.over, on => this.el.classList.toggle('low', on));
    this.if('lid', Math.ceil(run.lid / PICKUPS.lid.secs * 36), (k, old) => { if (!k !== !old) this.el.classList.toggle('has-lid', k > 0); this.lidT.setAttribute('stroke-dasharray', `${k / .36} 200`); });
    this.if('donut', Math.ceil(run.donut / PICKUPS.donut.secs * 8), (k, old) => { if (!k !== !old) this.el.classList.toggle('has-donut', k > 0); this.bite(8 - k); });
    if (!run.chapter && this.best > 40 && far > this.best) this.if('past', true, () => this.el.classList.add('past-best'));
    // a burst of spilling is reported once, when it is over: "–42 ml"
    const s = this.spill; if (s.ml) { s.t += dt; s.quiet += dt; if (s.quiet > .12 || s.t > .4) { if (s.ml >= 9.5) this.lift(Math.round(s.ml)); s.ml = 0; } }
  }
  /** Each figure has its own fixed cell, so a running number does not shiver. */
  figures(text) {
    const cells = this.digits.children; while (cells.length < text.length) this.digits.append(document.createElement('span')); while (cells.length > text.length) this.digits.lastChild.remove();
    for (let i = 0; i < text.length; i++) if (cells[i].textContent !== text[i]) { cells[i].textContent = text[i]; cells[i].className = text[i] === ',' ? 'comma' : ''; }
  }
  bite(k) { this.bites.innerHTML = Array.from({ length: Math.min(8, k) }, (_, i) => { const t = (i + .5) / 8 * Math.PI * 2 - Math.PI / 2; return `<g fill="#000"><circle cx="${n(Math.cos(t) * 13)}" cy="${n(Math.sin(t) * 13)}" r="6.6"/><circle cx="${n(Math.cos(t + .3) * 8)}" cy="${n(Math.sin(t + .3) * 8)}" r="3.6"/><circle cx="${n(Math.cos(t - .3) * 8)}" cy="${n(Math.sin(t - .3) * 8)}" r="3.6"/></g>`; }).join(''); }
  lift(ml) { const e = this.lost[this.turn ^= 1]; e.textContent = `–${ml} ml`; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }
  event(e) { if (e.type === 'spill') { const s = this.spill; if (!s.ml) s.t = 0; s.ml += e.ml; s.quiet = 0; } }
}
