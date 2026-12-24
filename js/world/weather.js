// Wind, rain, thunder far away, and everything light enough to be carried: leaves, petals, dust, confetti, one newspaper.
import * as THREE from '../../vendor/three.min.js';
import { U, ink } from '../gfx/material.js';
import { NOW } from '../gfx/palette.js';
import { Kit } from '../gfx/kit.js';
import { Pool, solo } from '../gfx/pool.js';
import { AIR, LAP, MOTES, rainMesh, splashMesh, mistMesh, floatMesh, gustMesh, boltMesh } from '../gfx/weather.js';
import { Rng, clamp, damp, smooth, lerp } from '../core/rng.js';
import { hourAt } from './hours.js';
import { BLOCK, CURB_H, ROAD_HALF } from '../config.js';

const wrap = (x, n) => ((x % n) + n) % n, floor = x => Math.abs(x) > ROAD_HALF ? CURB_H + .02 : .02;
const FALL = 10, SWEEP = 3.6;                         // m/s: rain falling, and drifting in a full wind

export class Weather {
  constructor(engine) {
    this.engine = engine; this.group = new THREE.Group(); const R = this.rng = new Rng(77);
    this.rain = rainMesh(R); this.splash = splashMesh(R); this.mist = mistMesh(R); this.floats = floatMesh(R); this.strokes = gustMesh(R); this.bolt = boltMesh(R);
    this.leaves = new Leaves(R); this.paper = new Paper(R);
    this.group.add(this.rain, this.splash, this.mist, this.floats, this.strokes, this.bolt, this.leaves.pool.group, this.paper.group);
    this.gust = { age: 9, dir: 1, power: 0, x: 0, y: 1.3, s: 0 }; this.reset({ s: 0, v: 0, seed: 1 });
  }
  /** What the almanac says about this metre. (dev/sky.html pins it to one hour.) */
  hour(run) { return hourAt(run.s, run.seed); }
  reset(run) {
    this.fall = 0; this.drift = 0; this.party = 0; this.block = -1; this.parade = false; this.gust.age = 9; this.strike = 9; this.wait = 6; U.uFlash.value = 0;
    this.leaves.reset(run); this.paper.reset(run);
  }
  update(run, dt) {
    const h = this.hour(run), wind = run.chaos?.wind || 0, heat = run.chaos?.heat || 0; U.uWet.value = h.wet;
    // Deep in a run, near the end of a shower, the rain slows, hangs, and for a few seconds goes back up. Nobody mentions it.
    const up = heat > .7 && h.shower ? smooth(.60, .66, h.shower) * smooth(.80, .74, h.shower) : 0, speed = FALL * lerp(1, -.35, up);
    this.fall = wrap(this.fall + speed * dt, 14); this.drift = wrap(this.drift + wind * SWEEP * dt, 2100);
    AIR.uRun.value = wrap(run.s, LAP); AIR.uFall.value = this.fall; AIR.uDrift.value = this.drift; AIR.uHome.value = this.engine.camera.position.x; AIR.uPixel.value = 2 / (this.engine.h || 780);
    AIR.uVel.value.set(wind * SWEEP, -speed, run.v || 0);
    const count = (m, k) => { m.geometry.instanceCount = Math.round(m.total * k); m.visible = k > .01; };
    count(this.rain, h.rain); AIR.uRain.value = h.rain * (1 - smooth(.2, .6, up)); this.splash.visible = AIR.uRain.value > .03;
    AIR.uMist.value = NOW.mist; this.mist.visible = NOW.mist > .02;
    // dust in a low sun; paper in the air when there is a parade on this block
    const b = Math.floor(run.s / BLOCK); if (b !== this.block) { this.block = b; this.parade = run.director?.block(b).scene === 'parade'; }
    this.party = damp(this.party, this.parade ? 1 : 0, this.parade ? 1.1 : .6, dt); AIR.uMotes.value = NOW.motes * (1 - h.rain); AIR.uParty.value = this.party > .02 ? this.party : 0;
    this.floats.visible = AIR.uMotes.value > .02 || AIR.uParty.value > 0; this.floats.geometry.instanceCount = AIR.uParty.value > 0 ? this.floats.total : MOTES;
    this._thunder(h, dt);
    const g = this.gust; if (g.age < 1) { g.age += dt / 1.9; g.x = g.dir * (-8 + 17 * g.age); g.s += run.v * dt * .8; AIR.uGust.value.set(g.age, g.dir, g.power, g.s - run.s); } this.strokes.visible = g.age < 1;
    this.leaves.update(run, dt, wind, g, h); this.paper.update(run, dt, wind, h);
  }
  /** Far away and rare: two soft pulses, sometimes a thin line on the sky. Never in calm mode. */
  _thunder(h, dt) {
    if (h.rain > .3 && this.engine.look.wobble > 0) { this.wait -= dt; if (this.wait < 0) { const R = this.rng; this.wait = R.range(11, 26); this.strike = 0; this.force = R.range(.55, 1); AIR.uBolt.value.set(0, R.range(-4.5, 4.5) * Math.PI / 180, R.range(.24, .32), R.range(1, 90)); this.line = R.chance(.6); } }
    if (this.strike < 1.2) { this.strike += dt; const t = this.strike, pulse = (at, w) => Math.exp(-(((t - at) / w) ** 2)), f = .75 * pulse(.07, .05) + pulse(.27, .06) + .35 * smooth(.2, .3, t) * smooth(1.1, .3, t); U.uFlash.value = .42 * f * this.force; AIR.uBolt.value.x = this.line ? clamp(pulse(.07, .05) * .6 + pulse(.27, .09)) : 0; } else U.uFlash.value = AIR.uBolt.value.x = 0;
    this.bolt.visible = AIR.uBolt.value.x > .02;
  }
  event(e, run) {
    if (e.type !== 'gust') return; const g = this.gust; g.age = 0; g.dir = e.dir || 1; g.power = clamp(e.power ?? 1, .35, 1); g.x = -g.dir * 8; g.s = run.s + 8.5;
    this.leaves.gather(run, g); this.paper.launch(run, g);
  }
}

// ---- leaves and petals ------------------------------------------------------------------------------------
const LEAF = { name: 'leaf', side: THREE.DoubleSide,
  local: `if (inst.z > .5) { p.x *= 1.25; p.y *= .55; }`,
  surface: `s.col = vInst.z > .5 ? mix(vec3(1.,.80,.85), vec3(1.,.93,.90), vInst.x) : mix(swatch(12., vInst.x), vec3(.93,.52,.27), vInst.w * (.55 + .45 * fract(vInst.x * 7.))); s.id = 200. + floor(vInst.x * 40.); s.flags = 0.;` };
/** A few dozen real little bodies: they fall, lie in the gutter, are lifted by wind, by gusts and by whoever runs past. */
class Leaves {
  constructor(rng) {
    const k = new Kit(), n = [0, 0, 1], v = (x, y, z) => ({ p: [x * .055, y * .085, z * .02], n: [x * .5, 0, 1] }); this.rng = rng;      // folded along the middle
    k.paint('#ffffff').add([v(0, -1, 0), v(.62, -.35, 1), v(.55, .35, 1), v(0, 1, 0), v(-.55, .35, 1), v(-.62, -.35, 1)], [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5], { one: true });
    this.max = 40; this.pool = new Pool(k.build(), { max: this.max, material: ink(LEAF), keep: 1e9 }); this.all = [];
    for (let i = 0; i < this.max; i++) this.all.push(this.pool.add({ s: -99, scale: 0, seed: rng.next(), vx: 0, vy: 0, vs: 0, spin: rng.range(-1, 1), turn: rng.range(2, 7), down: true, i }));
  }
  reset(run) { for (const h of this.all) this._drop(h, run, this.rng.range(-3, 24)); }
  /** Give a leaf a new life further down the street. */
  _drop(h, run, ahead) {
    const R = this.rng, falling = R.chance(.45), side = R.sign(); h.s = run.s + ahead; h.x = side * (falling ? R.range(1.5, 5) : R.chance(.6) ? R.range(2.5, 3.6) : R.range(.3, 6)); h.y = falling ? R.range(1.5, 5) : floor(h.x);
    h.vx = h.vy = h.vs = 0; h.down = !falling; h.rx = falling ? R.range(0, 6) : -1.5; h.ry = R.range(0, 6); h.rz = falling ? R.range(0, 6) : R.range(-.2, .2); h.size = R.range(.85, 1.3);
  }
  /** A gust brings its own: whatever nobody is looking at turns up on the windward side. */
  gather(run, g) { const R = this.rng; let n = 0; for (const h of this.all) { const d = h.s - run.s; if (n < 16 && (d < 0 || d > 14 || Math.abs(h.x) > 5)) { n++; h.x = -g.dir * R.range(5, 8.5); h.y = R.range(.2, 2.4); h.s = g.s + R.range(-2.5, 2.5); h.vx = g.dir * 4; h.vy = R.range(0, 2); h.vs = 0; h.down = false; } } }
  update(run, dt, wind, g, hour) {
    const R = this.rng, t = U.uTime.value, blossom = hour.day % 2 === 0 && run.s % 2430 < 620 ? 1 : 0, autumn = smooth(500, 1100, run.s) * .9, v = run.v || 0, on = g.age < 1, still = Math.exp(-dt * 3), soak = 1 - hour.wet * .7;
    for (const h of this.all) {
      const ahead = h.s - run.s; if (ahead < -4 || ahead > 34 || Math.abs(h.x) > 9.5) { this._drop(h, run, ahead < -4 ? R.range(20, 30) : R.range(4, 26)); h.a = blossom; h.b = autumn; }
      let u = wind * 2.8, up = 0, along = 0;
      if (on) { const dx = h.x - g.x, dy = h.y - g.y, ds = h.s - g.s, f = g.power * Math.exp(-(dx * dx + dy * dy + .3 * ds * ds) / 7); u += f * g.dir * (8 + dy * 5.5); up += f * (1.2 - g.dir * dx * 5.5); along += f * v * .7; }      // a wheel of air rolling across the street
      const px = h.x - run.x, py = h.y - (run.y || 0); if (v > 4 && ahead > -1.2 && ahead < .8 && Math.abs(px) < 1 && py < 1.2) { u += (px < 0 ? -2.2 : 2.2); up += 2.4; along += v * .3; }
      if (h.down) { if ((Math.abs(u) > 1.9 || up > .8) && R.next() < dt * 7 * soak) { h.down = false; h.vy = .5 + R.next(); } }
      if (!h.down) {
        const sink = h.a > .5 ? .55 : .95; h.vx = u + (h.vx - u) * still; h.vs = along + (h.vs - along) * still; h.vy = up - sink + (h.vy - up + sink) * still;
        h.x += (h.vx + Math.sin(t * 2.3 + h.i) * .5) * dt; h.y += h.vy * dt; h.s += h.vs * dt; const w = h.turn * (.5 + Math.min(2, Math.hypot(h.vx, h.vy) * .35)); h.rx += w * dt; h.rz += w * h.spin * dt; h.ry += h.spin * 1.3 * dt;
        const g0 = floor(h.x); if (h.y < g0) { h.y = g0; h.down = true; h.rx = -1.5; h.rz = h.spin * .3; }
      }
      h.sx = h.sy = h.sz = h.size * smooth(30, 20, h.s - run.s); this.pool.set(h);
    }
    this.pool.scroll(run.s);
  }
}

// ---- yesterday's paper ------------------------------------------------------------------------------------
const SHEET = { name: 'paper', side: THREE.DoubleSide,
  local: `float fold = abs(p.x) * 3.2; p.z += fold * .10 * (1. + sin(uTime * 7.)) + sin(uTime * 11. + p.y * 7. + p.x * 3.) * .05 * inst.z;`,
  surface: `vec2 q = vUv; s.col = vec3(.95,.92,.84); s.id = 180.; float near = step(dist, 13.);
    if (abs(q.x - .5) < .015) s.col *= .86;
    vec2 c = vec2(fract(q.x * 2.), q.y); float page = step(.5, q.x);
    if (page > .5 && c.y > .80 && c.y < .90 && c.x > .1 && c.x < .9) s.col = vec3(.33,.28,.40);
    else if (page > .5 && c.y > .46 && c.y < .74 && c.x > .1 && c.x < .52) { s.col = vec3(.72,.66,.74); s.id += 3. * near; }
    else if (c.x > .1 && c.x < .9 && c.y > .08 && c.y < .74 && fract(c.y * 13.) < .5 && fract(c.x * 2.5) > .12) s.col = mix(s.col, vec3(.55,.50,.60), .75 * near);` };
/** It rests on the pavement and turns over now and then; a gust picks it up and takes it across the street, over your head. */
class Paper {
  constructor(rng) {
    const k = new Kit(), V = [], T = []; this.rng = rng; for (let j = 0; j <= 3; j++) for (let i = 0; i <= 6; i++) V.push({ p: [(i / 6 - .5) * .78, (j / 3 - .5) * .54, 0], n: [0, 0, 1], uv: [i / 6, j / 3] });
    for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) { const a = j * 7 + i; T.push(a, a + 1, a + 8, a, a + 8, a + 7); }
    k.paint('#ffffff').add(V, T, { one: true }); this.group = solo(k.build(), { material: ink(SHEET) }); this.group.rotation.order = 'YXZ'; this.dat = this.group.mesh.material.uniforms.uDat.value; this.x = 5; this.y = 0; this.s = 0; this.vx = this.vy = this.vs = 0; this.air = 0;
  }
  reset(run) { this.s = run.s + 60; this.x = 4.8 * this.rng.sign(); this.y = 0; this.vx = this.vy = this.vs = this.air = 0; this.a = 0; }
  launch(run, g) { if (this.s - run.s > 3 && this.s - run.s < 26 && this.air > .5) return; const R = this.rng; this.s = run.s + R.range(9, 15); this.x = -g.dir * 6.2; this.y = .7; this.vx = g.dir * R.range(7, 9) * g.power; this.vy = R.range(5.2, 6.4); this.vs = run.v * .55; this.air = 1; }
  update(run, dt, wind, hour) {
    const R = this.rng, g = this.group; if (this.s < run.s - 5) { this.s = run.s + R.range(150, 420); this.x = R.sign() * R.range(4, 5.8); this.y = floor(this.x); this.air = 0; this.vx = this.vy = this.vs = 0; }
    g.visible = this.s < run.s + 45; if (!g.visible) return;
    if (this.air > 0) {
      this.vx = damp(this.vx, wind * 3, .55, dt); this.vy = damp(this.vy, -1.3, 1.5, dt); this.vs = damp(this.vs, 0, .8, dt); this.x += this.vx * dt; this.y += this.vy * dt; this.s += this.vs * dt; this.a += dt * (3 + Math.abs(this.vx));
      if (Math.abs(this.x) > 6.1) { this.x = Math.sign(this.x) * 6.1; this.vx *= -.2; } if (this.y < floor(this.x) + .02 && this.vy < 0) { this.y = floor(this.x) + .02; this.air = Math.abs(this.x) < 3.4 ? .5 : 0; if (this.air) { this.vy = 1.6; this.vx = (this.vx < 0 ? -1 : 1) * 3; } }      // it will not settle in the road
    } else if (hour.wet < .4 && R.next() < dt * .5 * Math.abs(wind)) { this.air = .5; this.vy = 1.4; this.vx = 0; this.vs = 0; }
    g.position.set(this.x, this.y + (this.air ? .1 : 0), run.s - this.s); const flat = this.air ? 0 : 1; g.rotation.set(flat ? -1.52 : this.a * .8, this.s, flat ? .3 : Math.sin(this.a * .5) * 1.2); this.dat.set(.5, 0, this.air ? 1 : .12, 0);
  }
}
