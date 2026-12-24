// Shoes, coffee, collisions and the city. Everything the run reports becomes a sound here. Whatever has a pitch asks the
// band which chord it is on first: while the city is in step, every horn, bell and bean is a note the pianist would have
// chosen. As it falls out of step they go their own way.
import { Rng, clamp, damp } from '../core/rng.js';
import { dB } from './dsp.js';
import { U } from '../gfx/material.js';
import { mod12 } from './theory.js';
import { mean, lag } from './band.js';

const BIG = 55, VOICE = { phone: 'oh1', tourists: 'oh2', dogwalk: 'oh3', courier: 'oh0', scooter: 'oh3' };
const HORNS = new Set(['taxi', 'bus', 'van']), BELLS = new Set(['courier', 'scooter']);
export class Street {
  constructor(desk, band) { this.d = desk; this.band = band; this.rng = new Rng(20407); this.beds = null; this.reset(); }
  reset(run) { this.stepQ = 0; this.beatQ = 0; this.heartQ = 0; this.tilt = 0; this.dir = 0; this.lapAt = 0; this.tickAt = 0; this.near = 0; this.ml = 0; this.ang = 0; this.pourAt = 0; this.bean = 0; this.beanAt = -9; this.bedAt = 0; this.block = -1; this.scene = 'quiet'; this.calls = 0; }
  fx(name, t, db, rate = 1, pan = 0, to = this.d.street) { return this.d.play(name, to, t, dB(db), rate, pan); }
  any(name, n) { return name + this.rng.int(n); }

  // --- what the run says ----------------------------------------------------------------------------------------
  event(e, run, t, clock) {
    const R = this.rng, r = R.range(.94, 1.07);
    switch (e.type) {
      case 'lane': return this.fx(this.any('whoosh', 2), t, -9, r, e.dir * .5);
      case 'edge': return this.fx(this.any('landS', 2), t, -13, 1.15 * r, e.dir * .6);
      case 'jump': return this.fx('jump', t, -9, r);
      case 'land': return e.hard ? this.fx(this.any('landH', 2), t, -5, r) : this.fx(this.any('landS', 2), t, -8, r);
      case 'slide': return this.fx('slide', t, -9, r);
      case 'near': this.fx(this.any('pass', 2), t, e.how === 'dodge' ? -7 : -13, r * (e.e.k.ml > BIG ? .86 : 1.05), e.side * (e.how === 'dodge' ? .85 : .3)); if (e.how === 'dodge') { if (HORNS.has(e.kind) && R.chance(.4)) this.horn(run, clock, t + .05, e.side * .7, -13, e.kind === 'bus'); if (BELLS.has(e.kind) && R.chance(.6)) this.bell(run, clock, t + .04, e.side * .7, -14); } return;
      case 'pickup': if (e.kind === 'bean') this.beans(t, clock); return;
      case 'topup': return this.fx(e.pot ? 'pourLong' : 'pourShort', t + .02, e.pot ? -5 : -8);
      case 'lid': return this.fx(e.on ? 'lidOn' : e.knocked ? 'lidKnock' : 'lidOff', t, e.knocked ? -8 : -5);
      case 'donut': { const c = this.band.chordAt(clock.q), m = c ? c.near(c.tones, 55) : 55; return e.on ? this.fx('boing', t, -5, 2 ** ((m - 55) / 12)) : this.fx('unboing', t, -9); }
      case 'gust': return this.fx('gust', t, -13 + 6 * clamp(Math.abs(e.power ?? .5)), r, (e.dir || 1) * -.45);
      case 'spill': this.ml += e.ml; this.ang = e.ang || 0; if (e.ml > 6) this.pour(t, e.ml); return;
      case 'hit': return this.crash(e, run, t, clock);
      case 'empty': this.fx('drop', t + .03, -3); this.ml = 0; return;
    }
  }
  crash(e, run, t, clock) {
    const R = this.rng, k = e.e.k, big = k.ml >= BIG, r = clamp(1.28 - k.ml / 190, .82, 1.2) * R.range(.95, 1.05), pan = -e.dir * .35, q = e.shield ? -5 : 0, c = this.band.chordAt(clock.q), tune = (set, m, ref) => 2 ** (((c ? c.near(c[set], m) : m) - ref + this.off(run, 23) * 1.2) / 12);
    if (!e.soft) this.d.jog(t, e.shield === 'donut' ? .35 : 1); if (e.shield === 'donut') this.fx('boing', t, -7, 1.3);
    if (!e.soft && this.d.solo.horn) this.d.fall(this.d.solo.horn, t);                                                                       // the horn player jumps too
    switch (k.tag) {
      case 'metal': this.fx(big ? 'metalL' : 'metalS', t, q - 1, r, pan); if (big && R.chance(.6)) this.fx('hubcap', t + .28, q - 11, 1, -pan); break;
      case 'plastic': this.fx(this.any('plastic', 2), t, q - 3, r, pan); break;
      case 'wood': this.fx(this.any('wood', 2), t, q - 2, r, pan); break;
      case 'water': this.fx(this.any('splash', 2), t, q - 6, r, pan); break;
      case 'stone': this.fx('stone0', t, q - 3, r, pan); break;
      case 'cloth': this.fx('cloth0', t, q - 4, r, pan); break;
      case 'glass': this.fx('pane', t, q - 3, tune('tones', 84, 84), pan); break;
      case 'feather': this.fx('flutter0', t, q - 6, r, pan); this.fx('coo', t + .5, q - 13, R.range(.95, 1.1), -pan); break;
      case 'goose': this.fx(this.any('honk', 2), t, q - 6, r, pan); if (e.kind === 'geese') this.fx('honk0', t + .19, q - 9, r * 1.12, -pan); break;
      case 'balloon': this.fx(this.any('squeak', 2), t, q - 7, e.kind === 'duck' ? .55 : r, pan); break;
      case 'brass': this.fx('blat', t, q - 3, tune('tones', 34, 34), pan); break;
      case 'drum': this.fx('boom', t, q - 1, r, pan); break;
      case 'piano': this.fx('slam', t, q - 1, 2 ** ((mod12((c ? c.root : 0) + 6) - 6) / 12), pan); break;
      case 'person': this.fx('soft0', t, q - 9, 1.25, pan); if (e.kind !== 'mime') this.fx(VOICE[e.kind] || this.any('oh', 4), t + .02, q - 4, R.range(.92, 1.1), pan); break;    // the mime says nothing. The mime never does
      default: this.fx('soft0', t, q - 2, r, pan);
    }
    if (BELLS.has(e.kind)) this.bell(run, clock, t + .12, -pan, -13);
  }
  /** One bean, one step up the scale of whatever chord is playing; a pause and the climb starts over. */
  beans(t, clock) {
    const c = this.band.chordAt(clock.q); if (t - this.beanAt > 1.1 || !this.bean) this.bean = c ? c.near(c.tones, 73) : 73; else { const up = c ? c.near(c.warm, this.bean, 1) : this.bean + 2; this.bean = up > 98 ? (c ? c.near(c.tones, 84) : 86) : up; }
    this.beanAt = t; const z = this.bean < 80 ? 76 : this.bean < 88 ? 84 : 92; this.fx('bean' + z, t, -9, 2 ** ((this.bean - z) / 12), this.rng.range(-.15, .15));
  }
  pour(t, ml) { const p = Math.cos(this.ang) * .5, r = this.rng.range(.92, 1.12); if (ml > 6) this.fx(ml > 34 ? 'splat2' : ml > 13 ? 'splat1' : 'splat0', t, -10 + 7 * clamp(ml / 45), r, p); else this.fx(this.any('glug', 3), t, -17 + 8 * clamp(ml / 5) ** .5, r, p); this.ml = 0; this.pourAt = t + .12; }

  // --- what the run is ------------------------------------------------------------------------------------------
  update(run, now, clock, late, playing) {
    const R = this.rng, d = this.d, co = run.coffee, wet = U.uWet.value;
    if (playing) {
      // footsteps come from the same clock as the band, not from the event, or every step would trail its beat by a frame
      if (clock.jumped || this.stepQ < clock.q - .5) this.stepQ = Math.ceil(clock.q - .05); while (clock.reaches(this.stepQ, now + .05 + late)) { if (!run.airborne && !run.sliding) { const f = this.stepQ & 1; this.fx(this.any(run.rattle ? 'cobble' : wet > .35 ? 'wet' : 'step', 4), Math.max(now, clock.at(this.stepQ) - late), run.rattle ? -9 : -12.5 + R.range(-1.2, 1), R.range(.94, 1.06), f ? .13 : -.13); } this.stepQ++; }
      // the coffee: a lap at the turn of every wave, in the ear it leans to
      const v = co.tiltX - this.tilt, turn = v * this.dir < 0, full = co.limit || 1, a = co.amp || 0; if (turn && now > this.lapAt && !run.donut) { const k = clamp(a / full), side = Math.sign(this.tilt); this.fx(this.any('lap', 5), now, (run.lid ? -9 : 0) - 27 + 18 * k ** .7, R.range(.9, 1.1) * (.84 + .26 * co.level) * (run.lid ? .8 : 1), side * (.15 + .5 * k)); this.lapAt = now + .15; }
      this.tilt = co.tiltX; if (v) this.dir = v;
      const rim = a / full; if (rim > .86 && this.near <= .86 && now > this.tickAt && !co.sealed) { const c = this.band.chordAt(clock.q), m = c ? c.near(c.good, 95) : 96; this.fx('tink', now, -14, 2 ** ((m - 96) / 12), Math.sign(co.tiltX) * .3); this.tickAt = now + .4; } this.near = rim;
      if (this.ml > .7 && now > this.pourAt) this.pour(now, this.ml);
      this.town(run, now, clock, late);
    }
    if (now < this.bedAt) return; this.bedAt = now + .12;
    if (!this.beds) { this.beds = {}; }
    const level = (name, g, rate) => { let b = this.beds[name]; if (!b) { if (g < .0008) return; b = d.play(name, d.bed, now, .0007, 1, 0, 0, .05, 0, true); if (!b) return; this.beds[name] = b; b.at = 0; } if (Math.abs(b.at - g) > .03 * g + .0002) { b.g.gain.setTargetAtTime(g, now, .4); b.at = g; } if (rate) b.src.playbackRate.setTargetAtTime(rate, now, .5); if (g < .0008 && b.at < .0008) { d.end(b, now, 1); delete this.beds[name]; } };
    const rush = this.scene === 'rush' ? 2 : 0; level('traffic', dB(-25 + rush + 4 * run.chaos.heat)); level('rain', wet > .04 ? dB(-34 + 13 * clamp(wet)) : 0); level('wind', playing ? .11 * clamp((run.v - 6) / 15) ** 1.6 : 0, .8 + run.v / 34);
  }
  /** How far a thing of ours has drifted from the common pulse, in semitones. Nought while the city is in step. */
  off(run, osc) { return lag(run.chaos.phases, osc, mean(run.chaos.phases)) * (1 - run.chaos.order) * 1.3; }

  /** Once per footfall: does anybody in the city have something to say? If so, on which part of the beat? */
  town(run, now, clock, late) {
    if (clock.jumped || this.beatQ < clock.q - .5) this.beatQ = Math.ceil(clock.q); if (!clock.reaches(this.beatQ, now + .16 + late)) return; const q = this.beatQ++, R = this.rng, heat = run.chaos.heat, loose = 1 - run.chaos.order, n = Math.floor(run.s / 64); if (n !== this.block) { this.block = n; this.scene = run.director.block(n).scene; }
    const when = osc => clock.at(q + .64) - late + this.off(run, osc) * .11, side = R.range(-.8, .8), S = this.scene;
    for (const e of run.encounters) if (e.u > 14 && e.u < 32 && !e.said && (HORNS.has(e.kind) ? e.m === 'oncoming' : BELLS.has(e.kind)) && e.k.depth) { e.said = true; if (R.chance(.7)) return HORNS.has(e.kind) ? this.horn(run, clock, when(7), clamp(e.x / 3, -1, 1), -16, e.kind === 'bus', q) : this.bell(run, clock, when(9), clamp(e.x / 3, -1, 1), -17, q); }
    if (--this.calls > 0) return; const p = R.next(), horns = (S === 'rush' ? .10 : S === 'quiet' ? .022 : .04) * (1 + 1.4 * heat);
    if (p < horns) { this.horn(run, clock, when(7 + R.int(4)), side, -20 - 4 * R.next(), R.chance(.25), q); this.calls = 5; }
    else if (p < horns + .018) { this.bell(run, clock, when(13), side, -23, q); this.calls = 5; }
    else if (p < horns + .018 + (S === 'quiet' ? .012 : .004)) { this.tower(run, clock, clock.at(q) - late + loose * .1, side * .5); this.calls = 14; }
    else if (S === 'works' && (q & 1) && R.chance(.4)) this.fx('metalS', when(17) - (clock.at(q + .64) - clock.at(q)), -26, 1.5 + this.off(run, 17) * .1, side * .5, this.d.city);
    else if (S === 'parade' && !(q & 1) && R.chance(.5)) this.fx('boom', clock.at(q) - late + this.off(run, 27) * .1, -21, 1.25, .5, this.d.city);
    else if (S === 'zoo' && R.chance(.05)) this.fx('honk1', when(31), -25, R.range(.9, 1.1), side, this.d.city);
  }
  /** Two reeds on the third and the seventh, the two notes that say which chord it is. A horn that would outlast its chord stops in time. */
  horn(run, clock, t, pan, db, big, q = clock.q) {
    const c = this.band.chordAt(q + .64); if (!c) return; const R = this.rng, twice = R.chance(.4), secs = twice ? .10 : R.pick([.16, .24, .42]), stay = this.band.chordAt(q + .64 + secs * clock.rate) === c, ref = big ? 57 : 69, a = c.near(c.guide, big ? 53 : 64), b = c.near(c.guide, a + 1, 1), bend = this.off(run, 7 + R.int(12)), sour = this.off(run, 33) * .5;
    for (let i = 0; i < (twice ? 2 : 1); i++) for (const [m, x] of [[a, bend], [b, bend + sour]]) { const v = this.d.play('klaxon' + ref, this.d.city, Math.max(this.d.ctx.currentTime, t + i * .19), dB(db - 3), 2 ** ((m - ref + x) / 12), pan, stay ? secs : Math.min(secs, .14), .06); if (v) v.pitch = [m + x, c.name]; if (this.log) this.log.push({ t: t + i * .19, midi: m + x, chord: c, order: run.chaos.order }); }
  }
  bell(run, clock, t, pan, db, q = clock.q) { const c = this.band.chordAt(q + .64); if (!c) return; const m = c.near(c.tones, 95 + this.rng.int(5)) + this.off(run, 13); this.d.play('tring', this.d.city, Math.max(this.d.ctx.currentTime, t), dB(db), 2 ** ((m - 96) / 12), pan); if (this.log) this.log.push({ t, midi: m, chord: c, order: run.chaos.order }); }
  /** A bell's own voice holds a minor third and a fifth. Find the chord note where all three of them belong. */
  tower(run, clock, t, pan) { const c = this.band.chordAt(clock.q + .5); if (!c) return; let best = 72, top = -1; for (let m = 66; m < 78; m++) if (c.has(c.good, m)) { const s = (c.has(c.good, m + 3) ? 2 : c.has(c.warm, m + 3) ? 1 : 0) + (c.has(c.good, m + 7) ? 1 : 0) - Math.abs(m - 72) * .02; if (s > top) { top = s; best = m; } } const m = best + this.off(run, 37); this.d.play('chime', this.d.city, Math.max(this.d.ctx.currentTime, t), dB(-20), 2 ** ((m - 72) / 12), pan); if (this.log) this.log.push({ t, midi: m, chord: c, order: run.chaos.order }); }
}
