// The mug in the wordmark. Its coffee is a lightly damped spring in two directions, the same physics as the one you will
// have to carry: push the page about and it leans, tap it and it slops, tilt a phone and it tries to stay level.
import { Rng, clamp } from '../core/rng.js';
import { svg } from './pen.js';

const W = 9.6, DAMP = .085;                 // rad/s and damping ratio: about one and a half slops a second, dying slowly
const DROP = 'M1-9C3-4 7-2 7 2C7 6 3 8 0 8C-4 8-7 6-7 2C-7-3-2-4 1-9Z';

export class Wordmark {
  constructor(mark) {
    const q = s => mark.querySelector(s); this.cof = q('.cof'); this.deep = q('.deep'); this.shine = q('.shine'); this.dot = q('.dot'); this.home = this.dot.getAttribute('transform');
    this.on = false; this.x = this.y = this.vx = this.vy = 0; this.lean = [0, 0]; this.level = null; this.hop = 0; this.vhop = 0; this.at = null; this.idle = 0; this.rng = new Rng(350);
    this.flecks = Array.from({ length: 4 }, () => { const e = svg('path', { d: DROP, opacity: 0 }); q('.flecks').append(e); return { e, t: 9, x: 0, y: 0, vx: 0, vy: 0 }; });
    // a pointer crossing the page is a hand knocking the counter: only changes of speed count
    addEventListener('pointermove', e => { if (!this.on) return; const p = this.at; this.at = { x: e.clientX, y: e.clientY, t: e.timeStamp }; if (!p || e.timeStamp - p.t > 80) return; this.push((e.clientX - p.x) * -.035, (e.clientY - p.y) * -.03); }, { passive: true });
    q('.cup').addEventListener('pointerdown', e => { const b = q('.cup').getBoundingClientRect(), dx = (e.clientX - b.left) / b.width - .4, dy = (e.clientY - b.top) / b.height - .5; this.push(-dx * 22 + (dx < 0 ? 3 : -3), -dy * 18 - 3); this.fling(3); });
    addEventListener('deviceorientation', e => { if (!this.on || e.gamma == null) return; const now = [e.gamma, e.beta]; this.level = this.level || now; this.level = this.level.map((v, i) => v + (now[i] - v) * .02); this.lean = now.map((v, i) => clamp((v - this.level[i]) / 26, -.8, .8)); });
  }
  push(ax, ay) { this.vx = clamp(this.vx + ax, -11, 11); this.vy = clamp(this.vy + ay, -11, 11); this.idle = 0; }
  /** A few drops over the rim, on the side the coffee is heading for. */
  fling(k) { const a = Math.atan2(this.vy, this.vx); for (const f of this.flecks) { if (f.t < .9 || k-- <= 0) continue; const b = a + this.rng.range(-.55, .55), v = this.rng.range(130, 220); f.t = 0; f.x = 236 + Math.cos(b) * 66; f.y = -70 + Math.sin(b) * 60; f.vx = Math.cos(b) * v; f.vy = Math.sin(b) * v - 210; } this.vhop -= 95; }
  update(dt) {
    dt = Math.min(dt, .05); this.idle += dt; if (this.idle > 5.5) { this.push(1.9, -1.2); }                       // someone walks past the counter now and then
    const step = dt / 2; for (let i = 0; i < 2; i++) for (const [p, v, k] of [['x', 'vx', 0], ['y', 'vy', 1]]) { this[v] += (-W * W * (this[p] - this.lean[k]) - 2 * DAMP * W * this[v]) * step; this[p] = clamp(this[p] + this[v] * step, -1.2, 1.2); }
    const { x, y } = this, t = (e, a, b, r = 0) => e.setAttribute('transform', `translate(${a.toFixed(2)} ${b.toFixed(2)})` + (r ? ` rotate(${r.toFixed(1)})` : ''));
    t(this.cof, 2 + x * 8, 6 + y * 7); t(this.deep, 1 + x * 4.5, 1 + y * 4); t(this.shine, -x * 7, -y * 5, x * 9);
    // the dot of the i is only a drop: it jumps with the rest
    this.vhop += (-420 * this.hop - 13 * this.vhop) * dt; this.hop += this.vhop * dt; if (Math.abs(this.hop) + Math.abs(this.vhop) > .05) this.dot.setAttribute('transform', `translate(0 ${this.hop.toFixed(2)}) ${this.home}`);
    for (const f of this.flecks) { if (f.t > .9) continue; f.t += dt; f.vy += 900 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.e.setAttribute('opacity', f.t > .9 ? 0 : 1); f.e.setAttribute('transform', `translate(${f.x.toFixed(1)} ${f.y.toFixed(1)}) rotate(${(Math.atan2(f.vx, -f.vy) * 57 + 180).toFixed(0)}) scale(${(1 - f.t * .35).toFixed(2)})`); }
  }
}
