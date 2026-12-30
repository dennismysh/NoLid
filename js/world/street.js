// The street: ground, everything standing on the sidewalk, everything hung over the road, and the writing on it.
// It lays blocks ahead of the runner, takes them up behind, and keeps the clocks that lamps and lights go by.
import * as THREE from '../../vendor/three.min.js';
import { BLOCK, VIEW } from '../config.js';
import { Model } from './strip.js';
import { Pool, solo } from '../gfx/pool.js';
import { ink } from '../gfx/material.js';
import { streetUniforms } from './streetink.js';
import { Ground, CROSS } from './ground.js';
import { Dressing, character } from './dressing.js';
import { chalkPage, Names, CHALK } from './lettering.js';
import { C } from './props.js';

const PLATE = 1, SLATE = 2;                       // parts of a sign that are written on

export class Street {
  constructor(engine) {
    this.engine = engine; this.group = new THREE.Group(); this.uniforms = streetUniforms(); this.slip = new Float32Array(48); this.idle = 0; this.next = 0;
    this.ground = new Ground(this.uniforms.uOsc); this.dressing = new Dressing(this.uniforms); this.names = new Names();
    const page = { value: chalkPage() }, names = { value: this.names.texture };
    this.signInk = ink({
      name: 'signs', uniforms: { uNames: names, uChalk: page }, vdecl: 'flat out float vPart;', local: 'vPart = limb;', fdecl: 'flat in float vPart; uniform sampler2D uNames, uChalk;',
      surface: /* glsl */`
        if (vPart > .5 && vPart < 1.5) {                              // enamel: the name, and a thin border
          float t = texture(uNames, vec2(vUv.x, 1. - (vInst.z + 1. - vUv.y) / 5.)).r; vec2 b = abs(vUv - .5), w = vec2(.020, .085);
          float rim = step(.5 - w.x * 2., b.x) + step(.5 - w.y * 2., b.y) - step(.5 - w.x, b.x) - step(.5 - w.y, b.y);
          s.col = mix(vec3(.16, .36, .46), vec3(1., .97, .90), max(smoothstep(.30, .62, t), step(.5, rim) * step(b.x, .5 - w.x) * step(b.y, .5 - w.y))); s.emis = .30;
        } else if (vPart > 1.5) { float a = texture(uChalk, vec2(vUv.x * ${CHALK.board[2]}, vUv.y)).a; s.col = mix(vec3(.20, .20, .29), vec3(1., .97, .91), a * .96); s.emis = a * .4; }` });
    this.plates = new Pool(this._plates(), { max: 7, keep: 12, material: this.signInk }); this.group.add(this.ground.group, this.dressing.group, this.plates.group);
    this.board = solo(this._board(), { material: this.signInk, shadow: true }); this.group.add(this.board);
    this.marks = new Pool(this._mat(), { max: 4, keep: 8, material: ink({
      name: 'chalk', blended: true, uniforms: { uChalk: page }, fdecl: 'uniform sampler2D uChalk;', surface: /* glsl */`
        vec2 u = vUv; float a = 0.;
        if (vInst.z < .5) {                                            // the record: a line right across, and the words in front of it
          float y = u.y * 3.2; if (y > 2.86) { float g = vnoise(vec2(vWorld.x * 9., y * 40.)); a = step(abs(y - 3.03 - .03 * sin(vWorld.x * 1.9)), .075 + .02 * g) * (.55 + .6 * g); }
          else { vec2 q = vec2((u.x - .5) * 6. / 3.9 + .5, (y - .95) / 1.45); if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) a = texture(uChalk, vec2(${CHALK.best[0]}, ${CHALK.best[1]}) + q * vec2(${CHALK.best[2]}, ${CHALK.best[3]})).a; }
        } else {                                                       // the distance, digit by digit
          float n = vInst.z, d = n > 999.5 ? 4. : 3.; if (n > 9999.5) d = 5.; float w = d * .40, x = (vWorld.x - vInst.w) / w + .5, y = (u.y - .08) * 3.2 / 1.25;
          if (x > 0. && x < 1. && y > 0. && y < 1.) { float i = floor(x * d), k = mod(floor(n / pow(10., d - 1. - i) + .001), 10.); a = texture(uChalk, vec2(${CHALK.digits[0]} + (k + fract(x * d)) * ${CHALK.digits[2] / 10}, ${CHALK.digits[1]} + y * ${CHALK.digits[3]})).a; }
        }
        s.col = vec3(1., .97, .92); s.alpha = a * .9; s.fog = 1.;` }), order: 3 });
    this.marks.mesh.renderOrder = 3; this.group.add(this.marks.group);
  }
  /** Plates for one corner: a large one on the wire between the lights, a small one on each post. */
  _plates() {
    const k = new Model(), plate = (w, h, at) => { k.flex(0, 0).paint('#2a5b70').box([w, h, .05], { at, skip: 'pz' }).flex(0, PLATE).paint('#fff').card([w, h], { at: [at[0], at[1], at[2] + .026] }).flex(0, 0); };
    plate(1.95, .46, [0, 4.98, 0]); k.paint(C.dark); for (const x of [-.7, .7]) k.box([.04, .30, .04], { at: [x, 5.36, 0], one: true }); for (const sd of [-1, 1]) plate(1.22, .29, [sd * 4.12, 3.02, 0]);
    return k.build();
  }
  _board() {                                       // a folding chalkboard, 1.06 m high
    const k = new Model(); for (const sd of [1, -1]) k.group({ at: [0, 0, sd * .20], rot: [-sd * .19, 0, 0] }, () => {
      k.flex(0, 0).paint(C.wood); for (const x of [-.345, .345]) k.box([.07, 1.10, .045], { at: [x, .55, 0], one: true }); k.box([.62, .07, .04], { at: [0, 1.06, 0], one: true }).box([.62, .07, .04], { at: [0, .13, 0], one: true });
      if (sd > 0) k.flex(0, SLATE).paint('#fff').card([.625, .88], { at: [0, .595, .012] }); k.flex(0, 0).paint('#3a3448').box([.625, .88, .012], { at: [0, .595, 0], one: true, skip: sd > 0 ? 'pz' : 'nz' });
    }); return k.build();
  }
  _mat() { const k = new Model(); const V = [], T = []; for (let i = 0; i <= 2; i++) for (const x of [-3, 3]) V.push({ p: [x, 0, -i * 1.6], n: [0, 1, 0], uv: [x / 6 + .5, i / 2] }); for (let i = 0; i < 2; i++) { const a = i * 2; T.push(a, a + 1, a + 3, a, a + 3, a + 2); } k.add(V, T); return k.build(); }

  reset(run) {
    this.ground.clear(); this.dressing.reset(); this.plates.clear(); this.marks.clear(); this.slip.fill(0); this.idle = 0; this.fell = 0;
    this.next = Math.floor((run.s - 14) / BLOCK); this._lay(run); this.dressing.work(1e9);
    if (run.best > 50 && run.best > run.s) this.marks.add({ s: run.best - 3.03, y: .007, a: 0 });
    this.mile = run.chapter ? Infinity : Math.ceil((run.s + 1) / 500) * 500; this._chalk(run); this._show(run, 0);
  }
  update(run, dt) { this._lay(run); this._chalk(run); this._show(run, dt); }

  /** Keep blocks laid as far as the eye can see. */
  _lay(run) {
    while (this.next * BLOCK < run.s + VIEW + 40) {
      const n = this.next++, b = run.director.block(n), look = character(n, b, run.seed);
      this.ground.lay(n, look); this.dressing.lay(n, look, run.seed);
      this.plates.add({ s: n * BLOCK + (look.over === 'viaduct' ? 2.9 : 10.40), y: look.over === 'viaduct' ? 1.2 : 0, a: this.names.put(n, String(b.name)) });
    }
  }
  _chalk(run) { while (this.mile < run.s + VIEW) { if (Math.abs(this.mile - (run.best || 0)) > 12) this.marks.add({ s: this.mile, y: .007, a: this.mile, b: 1.7 * (this.mile % 1000 ? 1 : -1) }); this.mile += 500; } }

  _show(run, dt) {
    // Forty-eight clocks, counted in beats. In order they all agree with the runner's feet; later each keeps its own time.
    this.idle = run.started ? Math.round(this.idle) : this.idle + dt * 1.7; const O = this.uniforms.uOsc.value, P = run.chaos.phases;
    for (let i = 0; i < 48; i++) { const d = P[i] / (2 * Math.PI) - run.beat - this.slip[i]; this.slip[i] += d - Math.round(d); O[i] = (((run.beat + this.idle + this.slip[i]) % 960) + 960) % 960; }
    const e = this.engine; if (e?.rt) this.uniforms.uHair.value = 1.5 * Math.tan(e.camera.fov * Math.PI / 360) / e.rt.height;          // half the width of a pen line, one metre away
    this.ground.update(run.s); this.dressing.update(run.s); this.plates.scroll(run.s); this.marks.scroll(run.s);
    // the chalkboard stands beside the barista; the draught of a barista leaving at speed is more than it can bear
    const b = this.board; b.visible = run.s < 14; if (b.visible) { if (run.s > 1.1 && this.fell < 1) this.fell = Math.min(1, this.fell + dt * 2.6); const f = this.fell; b.position.set(.98, 0, run.s - 1.55); b.rotation.set(-1.32 * f * f * (1 + .10 * Math.sin(f * 9) * (1 - f)), -.10 - .25 * f, 0, 'YXZ'); }
  }
}
