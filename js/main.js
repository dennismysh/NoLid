// No Lid. Boot, game states, the loop, and the wiring between the simulation and everything that shows it.
import * as THREE from '../vendor/three.min.js';
import { Engine } from './gfx/engine.js';
import { U } from './gfx/material.js';
import { setHour } from './gfx/palette.js';
import { Run } from './sim/run.js';
import { speedAt } from './sim/pace.js';
import { Rng, hash32, damp, clamp, lerp, noise1 } from './core/rng.js';
import { listen } from './core/input.js';
import { Regulars, today } from './core/regulars.js';
import { Progress } from './core/progress.js';
import { Saves } from './core/saves.js';
import { chapter, cupsFor, COUNT } from './chapters/book.js';
import { Camera } from './camera.js';
import { Buildings } from './world/buildings.js';
import { Street } from './world/street.js';
import { Sky } from './world/sky.js';
import { Weather } from './world/weather.js';
import { Crowd } from './world/crowd.js';
import { Hardware } from './actors/hardware.js';
import { Folk } from './actors/folk.js';
import { Pickups } from './actors/pickups.js';
import { StandIn } from './actors/stand-in.js';
import { Barista } from './hero/barista.js';
import { Mug } from './hero/mug.js';
import { Particles } from './gfx/particles.js';
import { GameAudio } from './audio/audio.js';
import { UI } from './ui/ui.js';

const Q = new URLSearchParams(location.search), DEV = Q.has('dev');
const store = { get(k, d) { try { const v = localStorage.getItem('nolid.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem('nolid.' + k, JSON.stringify(v)); } catch {} } };

class Game {
  constructor() {
    this.canvas = document.getElementById('view');
    this.engine = new Engine(this.canvas, { quality: +(Q.get('q') || Math.min(2, Math.max(1.5, devicePixelRatio || 1))), preserve: DEV });
    const e = this.engine, add = m => { e.scene.add(m.group); return m; };
    this.sky = add(new Sky(e)); this.street = add(new Street(e)); this.buildings = add(new Buildings(e)); this.weather = add(new Weather(e)); this.crowd = add(new Crowd(e));
    this.actors = [new Hardware(e), new Folk(e)].map(add); this.standin = add(new StandIn(e)); this.pickups = add(new Pickups(e));
    this.barista = add(new Barista(e)); this.mug = new Mug(e); this.barista.mugAnchor.add(this.mug.group); this.particles = add(new Particles(e));
    this.worlds = [this.sky, this.street, this.buildings, this.weather, this.crowd, this.particles];
    this.listeners = [this.sky, this.weather, this.crowd, ...this.actors, this.pickups, this.barista, this.mug];
    this.camera = new Camera(e); this.audio = new GameAudio();
    this.settings = { muted: false, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, ...store.get('settings', {}) };
    this.best = store.get('best', 0); this.regulars = new Regulars(store); this.progress = new Progress(store, Q.has('all')); this.saves = new Saves(store, this.regulars, this.progress); this.state = 'boot'; this.time = 1; this.slow = 0; this.ease = 0; this.bend = { x: 0, y: .00055 };
    this.ui = new UI(document.getElementById('ui'), { regulars: this.regulars, progress: this.progress, saves: this.saves, loaded: () => { this.best = store.get('best', 0); this.title(); }, start: d => this.start(d), pause: () => this.pause(), resume: () => this.resume(), home: () => this.title(), mute: () => this.set('muted', !this.settings.muted), calm: () => this.set('calm', !this.settings.calm), get: () => ({ ...this.settings, best: this.best }) });
    this.set('muted', this.settings.muted, false); this.set('calm', this.settings.calm, false);
    listen(this.canvas, (a, how) => this.input(a, how));
    // follow the canvas itself, not the window: inside a viewer the page can start at zero size and grow without a resize event
    new ResizeObserver(() => { const w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (w > 0 && h > 0 && (w !== e.w || h !== e.h)) { e.resize(); this.camera.update(this.run, 0); this.draw(); } }).observe(this.canvas);
    this.canvas.addEventListener('webglcontextrestored', () => this.draw());   // a phone may take the picture away while we are in the background, and paused
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.pause(); });
    addEventListener('blur', () => { if (this.lastInput === 'key') this.pause(); });   // keys go nowhere without focus
    this.title();
  }
  set(k, v, keep = true) { this.settings[k] = v; if (keep) store.set('settings', { ...store.get('settings', {}), [k]: v }); if (k === 'muted') this.audio.setMuted(v); if (k === 'calm') { this.camera.calm = v; this.engine.look.wobble = v ? 0 : .35; } this.ui.settings?.(this.settings); }
  fresh(seed, daily, n = 0) {
    this.run = new Run(n ? { chapter: chapter(n) } : { seed, daily }); this.run.best = n ? 0 : this.best; const jump = n ? 0 : +(Q.get('s') || 0); if (jump) { this.run.s = jump; this.run.vBase = speedAt(jump); this.run.director.jump?.(jump, this.run); }
    for (const w of this.worlds) w.reset(this.run); for (const a of [...this.actors, this.standin, this.pickups]) a.clear(); this.slow = 0; this.time = 1; this.bend.x = 0; this.bend.y = .00055; this.engine.look.desat = 0;
  }
  seed() { return +(Q.get('seed') || 0) || (hash32(String(Math.random()) + Date.now()) % 90000 + 10000); }
  title() { this.fresh(this.seed(), false); this.go('title'); this.camera.cut('title'); }
  start(o = {}) {
    if (this.state === 'play') return; this.audio.unlock(); if (this.state === 'over' && this.ui.remind(() => this.start(o))) return;
    if (this.state === 'over' || o.daily || o.chapter) this.fresh(o.daily ? today() : this.seed(), !!o.daily, o.chapter);
    const quick = this.state === 'over'; this.go('play'); this.run.start(); if (quick) this.camera.cut('chase'); else this.camera.to('chase', 1.7);
  }
  pause() { if (this.state === 'play') this.go('paused'); }
  resume() { if (this.state === 'paused') { this.time = .02; this.ease = 1; this.go('play'); } }   // ease back in, nobody likes a cold start
  go(s) { this.state = s; this.audio.setState(s, this.run); this.ui.show(s, this.report()); }
  report() { const r = this.run; if (r.chapter) return { s: r.far, seed: r.seed, best: 0, record: false, chapter: r.chapter, won: r.won, ml: r.coffee.ml, stats: r.stats, t: r.t, run: r }; return { s: r.far, seed: r.seed, daily: r.daily, best: this.best, record: Math.floor(r.far) > this.best, stats: r.stats, t: r.t, run: r }; }
  input(a, how) {
    this.lastInput = how;
    if (a === 'lab') return this.ui.toggleLab(); if (a === 'mute') return this.set('muted', !this.settings.muted); if (a === 'pause') return this.state === 'paused' ? this.resume() : this.pause();
    if (this.state === 'title' || (this.state === 'over' && this.run.overT > this.read)) return this.start(this.state === 'over' ? this.again() : {});
    if (this.state === 'paused') return this.resume();
    if (this.state === 'play' && this.run.over) { if (this.run.overT > .9) this.receipt(); return; }     // impatient? straight to the bill
    if (this.state === 'play') this.run.press(a === 'tap' || a === 'any' ? 'jump' : a);
  }
  /** What comes after this run: the next chapter, the same one once more, or another endless run of the same sort. */
  again() { const c = this.run.chapter; return c ? { chapter: this.run.won ? Math.min(COUNT, c.n + 1) : c.n } : { daily: this.run.daily }; }
  /** Advance the world by dt real seconds. */
  tick(dt) {
    const r = this.run, H = 1 / 120; if (this.state === 'paused') return;
    this.slow = Math.max(0, this.slow - dt); this.ease = Math.max(0, this.ease - dt); this.time = damp(this.time, r.over ? .45 : this.slow > 0 ? .32 : 1, this.slow > 0 ? 26 : this.ease > 0 ? 2.6 : 7, dt); if (r.over && r.overT > 1.2) this.time = 1;
    const sdt = dt * this.time, n = Math.max(1, Math.ceil(sdt / H - .01)); if (sdt > 0) for (let i = 0; i < n; i++) r.step(sdt / n);   // whole frames, cut fine: no judder at 90 or 144 Hz
    for (const e of r.drain()) this.event(e);
    this.show(sdt, dt);
    if (r.over && this.state === 'play' && (this.wait -= dt) <= 0) this.receipt();   // counted here, not by a timer: a pause or a hidden tab must not swallow the bill
  }
  event(e) {
    const r = this.run, c = this.camera;
    if (e.type === 'hit') { c.hit(e.soft ? .18 : .75); if (!e.soft && e.shield !== 'donut') this.slow = .11; if (navigator.vibrate) try { navigator.vibrate(e.soft ? 12 : [35, 30, 45]); } catch {} }
    if (e.type === 'land') c.bob(e.hard ? -.22 : -.10);
    if (e.type === 'empty' || e.type === 'served') { this.audio.event(e, r); this.camera.to('over', 2.1); const rep = this.report(); rep.name = this.regulars.me.name; if (r.won) { rep.cups = cupsFor(r.chapter, r.coffee.ml); rep.record = this.progress.add(r.chapter.n, r.coffee.ml); } rep.place = Q.has('s') || r.chapter ? null : this.regulars.add({ m: Math.floor(r.far), daily: r.daily, seed: r.seed }); if (rep.record && !r.chapter) { this.best = Math.floor(r.far); store.set('best', this.best); } this.wait = DEV ? 0 : r.won ? 3.2 : 2.3; this.receipt = () => { this.state = 'over'; this.read = r.overT + 1; this.audio.setState('over', r); this.ui.show('over', rep); }; }   // read: a moment in which taps still meant for the run do not throw the bill away
    for (const l of this.listeners) l.event(e, r); this.particles.event(e, r, this.barista, this.mug); if (e.type !== 'empty' && e.type !== 'served') this.audio.event(e, r); this.ui.event(e, r);
  }
  /** Bring everything you see and hear in line with the simulation. */
  show(sdt, dt) {
    const r = this.run, h = r.chaos.heat, L = this.engine.look; U.uTime.value += sdt; U.uBeat.value = r.beat; U.uChaos.value = h; U.uWind.value = r.chaos.wind;
    // The street starts dead straight and flat. Its curvature drifts, and the drift grows: a little like h, mostly like h³, so
    // nobody sees it begin. Late on the far end wags, twists like a ribbon, and now and then curls up instead of down.
    const calm = this.settings.calm ? .3 : 1, h3 = h * h * h, drift = (id, len) => noise1((r.seed + id * 977) % 9973, r.s / len) * 2 - 1;
    this.bend.x = damp(this.bend.x, drift(1, 170) * (.0010 * h + .0052 * h3) * calm, .8, sdt); this.bend.y = damp(this.bend.y, .00055 + (drift(2, 230) - .15) * .0021 * h3 * calm, .8, sdt);
    U.uBend.value.set(this.bend.x, this.bend.y); U.uTwist.value = drift(3, 260) * .000085 * h3 * calm;
    L.offset = .8 + h * h * 3.2 * calm; if (!this.settings.calm) L.wobble = .35 + h * h * 1.1; L.desat = damp(L.desat, r.over && !r.won ? .35 : 0, 2, dt);
    for (const w of this.worlds) w.update(r, sdt);
    const lists = this.lists ||= [...this.actors, this.standin].map(() => []); for (const l of lists) l.length = 0;
    for (const e of r.encounters) { if (e.own === undefined) { const i = this.actors.findIndex(a => a.handles(e.kind)); e.own = i < 0 ? this.actors.length : i; } lists[e.own].push(e); }
    this.actors.forEach((a, i) => a.sync(r, sdt, lists[i])); this.standin.sync(r, sdt, lists[this.actors.length]); this.pickups.sync(r, sdt);
    const mode = r.started && !(r.over && r.overT > .25) ? 'chase' : r.over ? 'over' : 'title'; this.barista.update(r, sdt, mode); this.mug.update(r, sdt); this.camera.update(r, sdt); this.audio.update(r, dt); this.ui.update(r, dt, this.state);
  }
  draw() { this.engine.render(); }
  /** Keep it smooth: trade sharpness for frame rate, a step at a time, only while playing. A step that does not help (a phone
   *  in low-power mode runs at 30 whatever we draw) is taken back, and that is the end of it. Returns true after a change. */
  adapt(ms, waited) {
    const e = this.engine, A = this.quality ||= { before: 0, from: 0, settled: false }; if (A.settled || waited < 2.5) return false;
    if (A.from && ms > A.before * .93) { e.quality = A.from; A.settled = true; e.resize(); return true; }
    A.from = 0; if (ms < 21.5 || e.quality <= .9) return false;
    A.before = ms; A.from = e.quality; e.quality = Math.max(.9, e.quality * .8); e.resize(); return true;
  }
  loop() {
    // Clocks tremble: a browser may round time to a millisecond, or call a little late. Steady frames are smoothed towards
    // their own average and the difference is paid back slowly, so the street rolls evenly; a real hitch passes straight through.
    let last = performance.now(), avg = 16.7, since = 0, even = 1 / 60, owed = 0; const f = () => {
      requestAnimationFrame(f); const now = performance.now(), raw = Math.max(0, now - last), s = Math.min(raw, 50) / 1000; last = now;   // own clock: some hosts call back without a time
      let dt = s; if (Math.abs(s - even) < .005) { even += (s - even) * .08; owed += s - even; const back = clamp(owed * .1, -.0008, .0008); owed -= back; dt = even + back; } else { even = s; owed = 0; }
      if (this.state !== 'paused' || this.dirty) { this.tick(dt); this.draw(); }
      if (raw < 1000) avg += (Math.min(raw, 120) - avg) * .04; since += s; if (this.state === 'play' && !Q.has('q')) this.adapt(avg, since) && (since = 0);
    }; requestAnimationFrame(f);
  }
}

try {
  const g = window.game = new Game();
  // developer hooks: ?dev stops the clock; __step(seconds) advances it and draws once; __auto() lets the solver play
  window.__step = (s, fps = 60) => { const n = Math.max(1, Math.round(s * fps)); for (let i = 0; i < n; i++) { window.__pilot?.(g.run); g.tick(1 / fps); } g.draw(); return { s: +g.run.s.toFixed(1), v: +g.run.v.toFixed(1), ml: +g.run.coffee.ml.toFixed(1), state: g.state, pose: g.run.pose }; };
  window.__play = () => { g.start(); return 1; };
  window.__auto = (on = true) => { window.__pilot = on ? run => pilot(run) : null; return on; };
  const pilot = run => { if (!run.started || run.over || run.airborne) return; const d = run.director.pathAt(run.s + run.v * .42), want = Math.round(d.lane); if (want !== run.lane && !run.path) run.press(want < run.lane ? 'left' : 'right');
    for (const e of run.encounters) { const u = e.at - run.s; if (e.hit || e.done || u < 0 || u > run.v * .30 + e.k.depth / 2 || Math.abs(e.lane - run.lane) > e.k.span / 2) continue; if (e.k.act === 'jump') run.press('jump'); else if (e.k.act === 'slide' && !run.sliding) run.press('slide'); } };
  g.tick(1 / 60); g.draw(); if (!DEV) g.loop();
  window.__ready = true; document.documentElement.classList.add('ready');
} catch (err) { window.__failed = err.stack || String(err); console.error(err); }
