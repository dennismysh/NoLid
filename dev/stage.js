// A small lit stage for looking at one thing at a time. Use it for every module test page:
//   await Stage(async st => { st.scene.add(…); st.look([x,y,z],[tx,ty,tz],fov); st.onStep(dt => …); }, { hour: 'dawn' });
// URL options: ?hour=day|gold|dusk|night  &wet=.8  &q=2 (pixels per CSS px)  &live=1 (animate)
// From the screenshot tool: __step(seconds) advances the clock in 1/60 s steps and draws once. __draw() just draws.
import * as THREE from '../vendor/three.min.js';
import { Engine } from '../js/gfx/engine.js';
import { ink, U, FLAG } from '../js/gfx/material.js';
import { setHour } from '../js/gfx/palette.js';
import { skyMesh } from '../js/gfx/sky.js';
export async function Stage(fn, o = {}) {
  const q = new URLSearchParams(location.search);
  try {
    const e = window.e = new Engine(document.querySelector('canvas'), { quality: +(q.get('q') || 2), preserve: true }), steps = [];
    setHour(q.get('hour') || o.hour || 'dawn'); if (q.get('wet')) U.uWet.value = +q.get('wet');
    if (o.sky !== false) e.scene.add(skyMesh());
    if (o.ground !== false) { const g = new THREE.PlaneGeometry(60, 240, 1, 60); g.rotateX(-Math.PI / 2); g.translate(0, 0, -100); const n = g.attributes.position.count; g.setAttribute('aCol', new THREE.BufferAttribute(new Float32Array(n * 4).fill(1).map((v, i) => i % 4 === 3 ? 0 : 1), 4)); g.setAttribute('aDat', new THREE.BufferAttribute(new Uint8Array(n * 4), 4)); const m = new THREE.Mesh(g, ink({ name: 'stage', flags: FLAG.WET, surface: `s.col = vec3(.63,.58,.70); s.id = 3.;` })); m.frustumCulled = false; e.scene.add(m); }
    const st = { engine: e, scene: e.scene, camera: e.camera, U, THREE, params: q, t: 0, onStep: f => steps.push(f), look(p, t, fov = 45) { e.camera.position.set(...p); e.camera.fov = fov; e.camera.updateProjectionMatrix(); e.camera.lookAt(...t); } };
    st.look([0, 1.6, 5], [0, 1, 0]);
    await fn(st);
    const tick = dt => { st.t += dt; U.uTime.value += dt; steps.forEach(f => f(dt, st)); };
    window.__step = s => { const n = Math.max(1, Math.round(s * 60)); for (let i = 0; i < n; i++) tick(1 / 60); e.render(); return st.t; };
    window.__draw = () => e.render(); window.st = st;
    tick(1 / 60); e.render(); console.log('calls/tris', e.renderer.info.render.calls, e.renderer.info.render.triangles);
    if (q.get('live')) { let last = performance.now(); const loop = t => { tick(Math.min(.05, (t - last) / 1000)); last = t; e.render(); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
    window.__ready = true;
  } catch (err) { window.__failed = err.stack || String(err); console.error(err); }
}
