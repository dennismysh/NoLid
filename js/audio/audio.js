// Sound, seen from the game: unlock, setMuted, setState, update, event. All of it is safe to call at any time, with no
// Web Audio, before the first tap, or when muted (in which case it hardly does anything at all).
import { Bench } from './bench.js';
import { Desk } from './desk.js';
import { Band } from './band.js';
import { Street } from './street.js';
import { FootClock, RestClock } from './clock.js';
import { Chord } from './theory.js';
import { clamp } from '../core/rng.js';

const AHEAD = .12;                                         // seconds of music handed over in advance
export class GameAudio {
  /** o.ctx, o.out: another context to play into (dev/audio.html measures with an OfflineAudioContext). */
  constructor(o = {}) {
    this.muted = false; this.state = 'boot'; this.ctx = null; this.dead = null; this.wanted = false; this.o = o; this.run = null; this.sleepAt = 0; this.restAt = 0; this.slowAt = 0;
    this.bench = new Bench(); this.band = new Band(this); this.foot = new FootClock(); this.rest = new RestClock(1.72);
    this.wake = () => { const c = this.ctx; if (!c || this.muted || this.o.ctx || document.hidden || c.state === 'running' || c.state === 'closed') return; try { c.resume()?.catch?.(() => {}); } catch {} };      // 'suspended', and iOS's own 'interrupted'
    this.look = () => { if (document.hidden) { if (this.ctx?.state === 'running') this.ctx.suspend().catch(() => {}); } else this.wake(); };
  }
  /** Call from inside a tap or a key press. */
  unlock() { this.wanted = true; if (!this.muted) this.open(); }
  open() {
    if (this.dead) return;
    try {
      if (!this.ctx) {
        const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!this.o.ctx && !AC) { this.dead = 'no Web Audio'; return; }
        const c = this.ctx = this.o.ctx || new AC({ latencyHint: 'interactive' }); this.desk = new Desk(c, this.bench, this.o.out); this.street = new Street(this.desk, this.band);
        if (!this.o.ctx) { const s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, c.sampleRate); s.connect(c.destination); s.start(0); for (const e of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, this.wake, { passive: true, capture: true }); document.addEventListener('visibilitychange', this.look); }
      }
      this.sleepAt = 0; this.wake(); this.fade();
    } catch (err) { this.dead = err; }
  }
  /** Fader: up, nearly down when paused, all the way down when muted. */
  fade() { if (!this.ctx) return; const g = this.desk.fader.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(this.muted ? 0 : this.state === 'paused' ? .035 : 1, t, this.muted ? .02 : this.state === 'paused' ? .09 : .06); }
  setMuted(m) {
    this.muted = !!m; if (!m) { if (this.wanted) this.open(); return; } if (!this.ctx) return;
    this.fade(); this.sleepAt = this.ctx.currentTime + .15; if (this.state === 'paused' && !this.o.ctx) this.ctx.suspend().catch(() => {});             // paused: nobody will call update() to do it for us
  }
  setState(s, run) { const was = this.state; this.state = s; if (run && run !== this.run) this.meet(run); if (this.ctx && !this.dead && (s === 'paused' || was === 'paused')) this.fade(); }
  /** A new run: a new song. */
  meet(run) { this.run = run; this.band.mode = 'off'; this.band.song = null; this.band.hush(); this.bench.rush(this.band.learn(run.seed)); this.foot.reset(); this.restAt = 0; if (this.ctx) { this.desk.clear(this.ctx.currentTime, .18); this.street.reset(run); } }

  update(run, dt) {
    if (this.dead) return;
    try {
      if (run !== this.run) this.meet(run); const c = this.ctx, on = c && !this.muted;
      if (!this.muted) this.bench.work(!this.band.song ? 6 : on && this.state === 'play' ? Math.max(1.6, dt * 100) : Math.max(4, dt * 240));     // on a slow machine frames are few, so take a bigger bite of each
      if (!on) { if (c && this.sleepAt && c.currentTime > this.sleepAt && !this.o.ctx) { this.sleepAt = 0; if (c.state === 'running') c.suspend().catch(() => {}); } return; }
      if (c.state !== 'running' && !this.o.ctx) return;
      const now = c.currentTime; if (run.over && !this.restAt) this.restAt = now + 1; const playing = run.started && !run.over && this.state === 'play', late = this.late = this.o.ctx ? 0 : Math.min(.1, (c.outputLatency || c.baseLatency || 0) + .006), B = this.band; let clock = this.foot; clock.follow(run, now);
      if (B.song) {
        if (playing) {
          if (B.mode !== 'run') { this.desk.clear(now, .3); B.start('run', clock.q < 1.3 ? 0 : Math.ceil(clock.q / 8) * 8); this.heartQ = 0; } else B.catchUp(clock.q);
        } else if (run.over ? this.restAt && now > this.restAt : this.state === 'title') { if (B.mode !== 'rest') { this.rest.start(now + .15); this.rest.t = now; this.rest.q = -.4; B.start('rest', 0); } clock = this.rest; clock.follow(run, now); if (clock.jumped) B.catchUp(clock.q); }
        else if (B.mode === 'rest') B.mode = 'off';
        this.now = now; B.update(clock, run, now + AHEAD + late);
      }
      if (playing) this.heart(run, now, this.foot, late);
      this.street.update(run, now, this.foot, late, playing);
      if (now > this.slowAt) { this.slowAt = now + .11; const D = this.desk, k = run.over ? .55 : clamp(run.coffee.level / .36), n = (1 - k) * .85, L = playing ? 1 - run.chaos.order : 0; D.tone.frequency.setTargetAtTime(1500 * 12.6 ** k, now, .35); D.wide.gain.setTargetAtTime(1 - n, now, .35); D.narrow.gain.setTargetAtTime(n, now, .35); D.wow.gain.setTargetAtTime(L * .0011, now, .5); }
    } catch (err) { this.dead = err; if (this.desk) this.desk.fader.gain.value = 0; }                                             // better silent than a frozen game
  }
  /** The band hands its notes over here. Late ones are dropped, except the very first. */
  note(who, what, t, secs, v, how, cents) { t -= this.late; if (t < this.now) { if (this.now - t > .07 && this.foot.q > 1.6) return; t = this.now + .002; } this.desk.note(who, what, t, secs, v, how, cents); }
  /** Little coffee left: something in the chest starts keeping time as well. */
  heart(run, now, clock, late) { if (clock.jumped || this.heartQ < clock.q - 1) this.heartQ = Math.ceil(clock.q / 2) * 2; if (!clock.reaches(this.heartQ + .62, now + AHEAD + late)) return; const q = this.heartQ, k = clamp((.30 - run.coffee.level) / .22); this.heartQ += 2; if (k <= 0) return; for (const [dq, v] of [[0, .62], [.62, .44]]) { const t = clock.at(q + dq) - late; if (t > now) this.desk.play('heart', this.desk.music, t, 1.9 * (v * (.45 + .55 * k)) ** 1.4); } }

  event(e, run) {
    if (this.dead || !this.ctx || this.muted || (this.ctx.state !== 'running' && !this.o.ctx)) return;
    try { const t = this.ctx.currentTime + .001; this.street.event(e, run, t, this.foot); if (e.type === 'empty') this.last(run, t); else if (e.type === 'served') this.handed(run, t); } catch (err) { this.dead = err; }
  }
  /** Delivered. The band walks up to the home chord together, for once, and the vibes have the last word. */
  handed(run, t) {
    const D = this.desk, B = this.band, k = B.key ?? 0, at = (dt, who, what, secs, v, how) => D.note(who, what, t + dt, secs, v, how); B.mode = 'off'; B.hush(); D.fall(D.solo.horn, t + .02); this.restAt = t + 4.2; if (!B.song) return;
    const pc = (n, lo) => lo + (((k + n - lo) % 12) + 12) % 12, five = new Chord(k + 7, 'dom'), home = new Chord(k, 'maj'), root = pc(0, 29), say = (c, dt, secs, v) => [c.near(c.guide, 58), c.near(c.good, 62, 1), c.near(c.good, 66, 1), c.near(c.good, 71, 1)].forEach((m, i) => at(dt + i * .015, 'keys', m, secs, v));
    say(five, .10, .22, .5); say(home, .62, 1.9, .55); at(.10, 'bass', pc(7, 29), .22, .7, ''); at(.36, 'bass', root + 11, .2, .6, ''); at(.62, 'bass', root, 1.6, .9, ''); at(.36, 'drums', 'tap1', 0, .45); at(.62, 'drums', 'chick0', 0, .4);
    [pc(4, 70), pc(7, 72), pc(9, 74), pc(0, 82)].forEach((m, i) => at(.90 + i * .17, 'vibes', m, i === 3 ? 1.4 : .5, .36 + i * .03));
  }
  /** No coffee, no gig. Everyone stops at their own convenience; the bass looks for the last note and, after a moment, finds it. */
  last(run, t) {
    const D = this.desk, B = this.band, k = B.key ?? 0, at = (dt, who, what, secs, v, how) => D.note(who, what, t + dt, secs, v, how); B.mode = 'off'; B.hush(); D.fall(D.solo.horn, t + .02); this.restAt = t + 5.6; if (!B.song) return;
    const pc = (n, lo) => lo + (((k + n - lo) % 12) + 12) % 12, sus = new Chord(k + 7, 'sus'), home = new Chord(k, 'maj'), root = pc(0, 29);
    for (const [dt, v] of [[.17, .5], [.50, .38], [1.02, .28]]) at(dt, 'drums', 'tap1', 0, v); at(1.3, 'drums', 'swirl1', 0, .34); at(1.95, 'drums', 'chick0', 0, .3);
    [sus.near(sus.guide, 57), sus.near(sus.good, 61, 1), sus.near(sus.good, 65, 1), sus.near(sus.good, 69, 1)].forEach((m, i) => at(.42 + i * .07, 'keys', m, 1.05, .42)); [pc(9, 76), pc(7, 74), pc(4, 70)].forEach((m, i) => at(.86 + i * .27 + i * i * .05, 'vibes', m, .8, .42 - i * .05));
    at(1.52, 'bass', root + 1 + 12 * (root < 33), .2, .5, ''); at(1.98, 'bass', root + 11, .24, .55, ''); at(2.58, 'bass', root, 1.75, .88, 'slide');                                       // no… no… ah
    [home.near(home.guide, 59), home.near(home.good, 62, 1), home.near(home.good, 66, 1), home.near(home.good, 73)].forEach((m, i) => at(2.72 + i * .10, 'keys', m, 2.2, .30));
  }
}
