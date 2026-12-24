// The street view of dev/crowd.html: a real Run and the real chase camera, with the chaos and the scene under your thumb.
// ?order=1|.5|0 &heat= &pink= &scene=market &wet=.9 &hour= &s= &picks=1 (a row of beans, a pot, a lid, a donut at 5, 30, 60 m) &go=0 (title)
import { Rng } from '../js/core/rng.js';
import { U } from '../js/gfx/material.js';
import { pickup } from '../js/sim/run.js';
export async function play(st, q, { Set_, Crowd, Pickups, Run, Camera, Barista }) {
  const num = (k, d) => q.has(k) ? +q.get(k) : d, run = new Run({ seed: num('seed', 5) }), set = new Set_(), crowd = new Crowd(st.engine), picks = new Pickups(st.engine), cam = new Camera(st.engine), hero = new Barista(st.engine), R = new Rng(4), rate = Array.from({ length: 48 }, () => R.range(-1, 1)), lag = Array.from({ length: 48 }, () => R.range(-Math.PI, Math.PI));
  for (const m of [set, crowd, picks, hero]) st.scene.add(m.group);
  run.s = num('s', 0); run.director.next = 1e9;
  const D = run.director, block = D.block.bind(D); if (q.has('scene')) D.block = n => ({ ...block(n), scene: q.get('scene') });
  D.pathAt = s => { const k = s % 42; return { lane: Math.max(-1, Math.min(1, Math.sin(s / 23) * 1.6)), act: k > 10 && k < 13 ? 'jump' : k > 30 && k < 33 ? 'slide' : 'run' }; };
  const force = () => { const c = run.chaos, o = num('order', 1); c.order = o; c.heat = num('heat', c.heat); c.pink = num('pink', 0); for (let i = 0; i < 48; i++) c.phases[i] = run.beat * Math.PI * 2 + (1 - o) * (lag[i] + rate[i] * run.t * 2); }; force();
  crowd.reset(run); if (num('go', 1)) { run.start(); run.v = 9; cam.cut('chase'); } else cam.cut('title');
  if (q.get('picks')) for (const [d, l] of [[5, 0], [30, 0], [60, 0]]) { ['bean', 'bean', 'bean', 'bean', 'bean'].forEach((k, i) => run.pickups.push(pickup({ kind: k, s: run.s + d + i * 1.6, lane: -1 }))); run.pickups.push(pickup({ kind: 'pot', s: run.s + d + 4, lane: 0 }), pickup({ kind: 'lid', s: run.s + d + 4, lane: 1 }), pickup({ kind: 'donut', s: run.s + d + 11, lane: 1 })); }
  const listeners = [crowd, picks, hero]; window.run = run; window.crowd = crowd;
  st.onStep(dt => { const H = 1 / 120; if (!q.get('hold')) for (let i = 0; i < 2; i++) run.step(H); else run.t += dt; force(); U.uBeat.value = run.beat; if (window.fire) { run.events.push(window.fire); window.fire = null; } for (const e of run.drain()) for (const l of listeners) l.event(e, run); set.update(run); crowd.update(run, dt); picks.sync(run, dt); hero.update(run, dt, run.started ? 'chase' : 'title'); cam.update(run, dt); });
  window.count = () => { const r = st.engine.renderer, a = {}; r.info.autoReset = false; const was = [set.group.visible, hero.group.visible]; set.group.visible = hero.group.visible = false; const k = { crowd: crowd.group, picks: picks.group }; for (const n in k) { for (const m in k) k[m].visible = m === n; r.info.reset(); r.setRenderTarget(st.engine.rt); r.render(st.scene, st.camera); a[n] = [r.info.render.calls, r.info.render.triangles]; } for (const m in k) k[m].visible = true; set.group.visible = was[0]; hero.group.visible = was[1]; r.info.autoReset = true; return a; };
}
