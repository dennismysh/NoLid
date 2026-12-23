// The workings (key L, or "Show the workings" on the pause slip): the mathematics that is running the city,
// drawn live. Nothing here changes the run; it only reads it. Everything is off until someone looks.
import { U } from '../gfx/material.js';
import { speedAt } from '../sim/pace.js';

const TAU = Math.PI * 2, clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const css = v => `rgb(${v.x * 255 | 0},${v.y * 255 | 0},${v.z * 255 | 0})`;
const R0 = 2.72, R1 = 4;

/** Logistic map x → r·x·(1−x): every r on one axis, everywhere x ends up on the other. Drawn once, reused. */
function bifurcation(w, h, ink) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = ink;
  for (let i = 0; i < w; i++) {
    const r = R0 + (R1 - R0) * i / (w - 1); let x = .4; for (let k = 0; k < 260; k++) x = r * x * (1 - x);
    g.globalAlpha = r < 3.45 ? .28 : .09; for (let k = 0; k < 90; k++) { x = r * x * (1 - x); g.fillRect(i, (1 - x) * (h - 1), 1, 1); }
  }
  return c;
}

/** What the map is doing at this r, in words. */
function regime(r) {
  if (r < 3) return 'steady'; if (r < 3.4495) return 'two by two'; if (r < 3.5441) return 'in fours'; if (r < 3.56995) return 'doubling';
  if (r > 3.8284 && r < 3.8495) return 'in threes'; return 'chaos';
}

const FIGS = [
  { title: 'Busy spells', aspect: 1.9,
    note: r => `r ${r.chaos.r.toFixed(3)}, ${regime(r.chaos.r)}`,
    draw(g, w, h, run, L) {
      const key = `${w | 0}x${h | 0}`; if (L.bifKey !== key + L.ink) { L.bif = bifurcation(Math.max(40, w * L.dpr | 0), Math.max(30, h * L.dpr | 0), L.ink); L.bifKey = key + L.ink; }
      g.drawImage(L.bif, 0, 0, w, h); const X = r => (r - R0) / (R1 - R0) * w, x = X(clamp(run.chaos.r, R0, R1));
      g.strokeStyle = L.hot; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke();
      const past = L.xs; g.fillStyle = L.hot; for (let i = 0; i < past.length; i++) { g.globalAlpha = .15 + .85 * (i + 1) / past.length; g.beginPath(); g.arc(X(past[i][0]), (1 - past[i][1]) * h, i === past.length - 1 ? 3.6 : 2, 0, TAU); g.fill(); } g.globalAlpha = 1;
    } },
  { title: 'In step', aspect: 1,
    note: r => `order ${r.chaos.order.toFixed(2)}, pull ${(r.chaos.K / (r.chaos.Kc || 1)).toFixed(2)}`,
    draw(g, w, h, run, L) {
      const cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 4, P = run.chaos.phases, b = run.beat * TAU; g.strokeStyle = L.soft; g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke();
      let sx = 0, sy = 0; g.fillStyle = L.ink; for (let i = 0; i < P.length; i++) { const a = P[i] - b - Math.PI / 2, c = Math.cos(a), s = Math.sin(a); sx += c; sy += s; g.beginPath(); g.arc(cx + c * R, cy + s * R, 2.1, 0, TAU); g.fill(); }
      sx /= P.length; sy /= P.length; g.strokeStyle = L.hot; g.lineWidth = 2.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + sx * R, cy + sy * R); g.stroke(); g.fillStyle = L.hot; g.beginPath(); g.arc(cx + sx * R, cy + sy * R, 3.2, 0, TAU); g.fill();
    } },
  { title: 'The mug', aspect: 1,
    note: r => `slosh ${r.coffee.freq.toFixed(2)} Hz, feet ${(r.started && !r.over ? r.cadence : 0).toFixed(2)}`,
    draw(g, w, h, run, L) {
      const cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 4, lim = run.coffee.limit || 1, k = R * .72 / lim, T = L.orbit; g.setLineDash([3, 3]); g.strokeStyle = L.hot; g.lineWidth = 1.4; g.beginPath(); g.arc(cx, cy, lim * k, 0, TAU); g.stroke(); g.setLineDash([]);
      g.strokeStyle = L.soft; g.lineWidth = 1; g.beginPath(); g.moveTo(cx - R, cy); g.lineTo(cx + R, cy); g.moveTo(cx, cy - R); g.lineTo(cx, cy + R); g.stroke();
      g.strokeStyle = L.ink; g.lineWidth = 1.6; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i < T.length; i++) { const x = cx + clamp(T[i][0] * k, -R, R), y = cy - clamp(T[i][1] * k, -R, R); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
      if (T.length) { const t = T[T.length - 1]; g.fillStyle = L.ink; g.beginPath(); g.arc(cx + clamp(t[0] * k, -R, R), cy - clamp(t[1] * k, -R, R), 3.2, 0, TAU); g.fill(); }
    } },
  { title: 'Ways through', aspect: 1.9,
    note: r => { const i = r.director.info; return i && i.paths > -1e8 ? `about ${Math.round(2 ** clamp(i.paths, 0, 40)).toLocaleString('en')} for the next few rows` : 'counting'; },
    draw(g, w, h, run, L) {
      const P = L.ways; if (P.length < 2) return; let top = 4; for (const p of P) top = Math.max(top, p[0], p[1]); const X = i => i / (P.length - 1) * (w - 6), Y = v => h - 3 - clamp(v / top, 0, 1) * (h - 8);
      g.strokeStyle = L.soft; g.setLineDash([4, 3]); g.lineWidth = 1.4; g.beginPath(); P.forEach((p, i) => i ? g.lineTo(X(i), Y(p[1])) : g.moveTo(X(i), Y(p[1]))); g.stroke(); g.setLineDash([]);
      g.strokeStyle = L.ink; g.lineWidth = 1.8; g.lineJoin = 'round'; g.beginPath(); P.forEach((p, i) => i ? g.lineTo(X(i), Y(p[0])) : g.moveTo(X(i), Y(p[0]))); g.stroke(); g.fillStyle = L.hot; g.beginPath(); g.arc(X(P.length - 1), Y(P[P.length - 1][0]), 3.2, 0, TAU); g.fill();
    } },
  { title: 'Speed, and what you were told', aspect: 1.9, wide: true,
    note: r => `${r.v.toFixed(1)} m/s, owed ${Math.max(0, (speedAt(r.s) / r.vBase - 1) * 100).toFixed(1)}%`,
    draw(g, w, h, run, L) {
      const P = L.pace; if (P.length < 2) return; let a = 1e9, b = -1e9; for (const p of P) { a = Math.min(a, p[0], p[1]); b = Math.max(b, p[0], p[1]); } b = Math.max(b, a + .3); const X = i => i / (P.length - 1) * (w - 6), Y = v => h - 4 - (v - a) / (b - a) * (h - 9);
      g.strokeStyle = L.soft; g.setLineDash([4, 3]); g.lineWidth = 1.4; g.beginPath(); P.forEach((p, i) => i ? g.lineTo(X(i), Y(p[0])) : g.moveTo(X(i), Y(p[0]))); g.stroke(); g.setLineDash([]);
      g.strokeStyle = L.ink; g.lineWidth = 1.8; g.beginPath(); P.forEach((p, i) => i ? g.lineTo(X(i), Y(p[1])) : g.moveTo(X(i), Y(p[1]))); g.stroke();
    } },
];

export class Lab {
  /** mount: an empty element the panel may fill. */
  constructor(mount) {
    this.mount = mount; this.on = false; this.t = 0; this.run = null; this.xs = []; this.orbit = []; this.ways = []; this.pace = []; this.lastBar = -1; this.dpr = 1; this.figs = [];
    mount.classList.add('lab'); mount.hidden = true; mount.setAttribute('aria-hidden', 'true');
    this.style = document.createElement('style'); this.style.textContent = `
      .lab{position:absolute;z-index:2;left:max(12px,env(safe-area-inset-left));right:max(12px,env(safe-area-inset-right));top:calc(92px + env(safe-area-inset-top));display:grid;grid-template-columns:1.5fr 1fr;gap:10px 14px;padding:10px 12px 12px;pointer-events:none;color:var(--lab-ink);background:color-mix(in srgb,var(--lab-paper) 86%,transparent);border:2px solid var(--lab-ink);border-radius:3px 10px 4px 9px/9px 4px 10px 3px}
      .lab[hidden]{display:none}.lab figure{margin:0;min-width:0}.lab figcaption{font:600 13px/1.25 var(--lab-font,system-ui,sans-serif);display:flex;flex-direction:column;margin-bottom:4px}.lab figcaption span{font-weight:400;font-size:12px;opacity:.85;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
      .lab canvas{display:block;width:100%;height:62px}.lab .wide{display:none}
      @media (min-aspect-ratio:1/1){.lab{right:auto;width:250px;grid-template-columns:1fr;top:calc(84px + env(safe-area-inset-top));gap:8px}.lab canvas{height:clamp(38px,9.5vh,84px)}}
      @media (min-aspect-ratio:1/1) and (min-height:700px){.lab .wide{display:block}}`;
    document.head.append(this.style);
    for (const f of FIGS) { const el = document.createElement('figure'), cap = document.createElement('figcaption'), b = document.createElement('b'), n = document.createElement('span'), c = document.createElement('canvas'); b.textContent = f.title; cap.append(b, n); el.append(cap, c); if (f.wide) el.className = 'wide'; mount.append(el); this.figs.push({ f, n, c, g: c.getContext('2d') }); }
  }
  toggle(on = !this.on) { this.on = on; this.mount.hidden = !on; if (on) this.t = 0; return on; }
  reset(run) { this.run = run; this.xs.length = this.orbit.length = this.ways.length = this.pace.length = 0; this.lastBar = -1; }
  /** Call every frame. Cheap when closed: it only remembers a little history. */
  update(run, dt) {
    if (run !== this.run) this.reset(run);
    const bar = Math.floor(run.beat / 4); if (bar !== this.lastBar) { this.lastBar = bar; this.xs.push([run.chaos.r, run.chaos.x]); if (this.xs.length > 18) this.xs.shift(); }
    if (!this.on) return;
    const C = run.coffee; this.orbit.push([C.tiltX, C.velX]);   // scaled so that a free wave draws a circle
    if (this.orbit.length > 70) this.orbit.shift();
    this.t += dt; if (this.t < .05) return; this.t = 0;
    const I = run.director.info || {}; this.ways.push([I.paths ?? 0, I.target ?? 0]); if (this.ways.length > 240) this.ways.shift(); this.pace.push([speedAt(run.s), run.vBase]); if (this.pace.length > 240) this.pace.shift();
    this.ink = css(U.uInk.value); this.paper = css(U.uSkyLow.value); this.hot = '#e2503c'; this.soft = 'color-mix(in srgb, ' + this.ink + ' 45%, transparent)'; this.mount.style.setProperty('--lab-ink', this.ink); this.mount.style.setProperty('--lab-paper', '#fff8ea');
    this.dpr = Math.min(2, devicePixelRatio || 1);
    for (const { f, n, c, g } of this.figs) {
      const w = c.clientWidth, h = c.clientHeight; if (!w || !h) continue; const W = w * this.dpr | 0, H = h * this.dpr | 0; if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
      g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.clearRect(0, 0, w, h); f.draw(g, w, h, run, this); const t = f.note(run); if (n.textContent !== t) n.textContent = t;
    }
  }
}
