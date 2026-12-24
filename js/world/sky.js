// Everything above the roofs: the hour of the day, sun and moon, clouds, and whatever happens to fly past.
import * as THREE from '../../vendor/three.min.js';
import { U } from '../gfx/material.js';
import { setHour, NOW, SKY } from '../gfx/palette.js';
import { skyMesh, starMesh, Clouds, CLOUD } from '../gfx/sky.js';
import { Rng, clamp, smooth, lerp, damp } from '../core/rng.js';
import { hourAt } from './hours.js';
export { hourAt };

const DEG = Math.PI / 180;
const h = (i, n, k) => { let x = Math.imul(i * 374761 + n * 668265 + k * 97531, 374761393); x = Math.imul(x ^ (x >>> 13), 1274126177); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };   // 0..1 from three integers

// Clouds sit in slots. A slot lives through one cloud after another; which one, and how far along it is, follows from the
// distance run and the time, so there is nothing to store and nothing ever repeats.
//            slots, metres of running per cloud, seconds per cloud
const HEAPS = { n: 6, metres: 620, secs: 130 }, FAR_HEAPS = { n: 7, metres: 1500, secs: 400 }, BANDS = { n: 9, metres: 900, secs: 260 }, PUFFS = { n: 4, metres: 700, secs: 150 };

export class Sky {
  constructor(engine) {
    this.engine = engine; this.group = new THREE.Group(); this.back = skyMesh(); this.stars = starMesh(new Rng(20)); this.far = new Clouds(24, false); this.near = new Clouds(8, true);
    this.group.add(this.back, this.stars, this.far.group, this.near.group); this.t = 0; this.yaw = 0; this.seed = 1;
  }
  /** What the almanac says about this metre. (dev/sky.html pins it to one hour.) */
  hour(run) { return hourAt(run.s, run.seed); }
  reset(run) { this.seed = run.seed % 65536; }
  update(run, dt) {
    this.t += dt; const n = this.now = this.hour(run), cam = this.engine.camera;
    // The street curls; the end of it slides sideways. The whole sky turns with it, so the sun always sits where the street ends.
    this.yaw = Math.atan(U.uBend.value.x * 90); const yaw = this.yaw / DEG;
    // how high the picture reaches: a wide screen sees less sky, so whatever must be seen comes down to fit
    const top = cam.fov / 2 - 5, fit = clamp(top / 32, .6, 1);
    AT.sunAz = n.sunAz + yaw; AT.sunEl = n.sunEl; AT.moonAz = n.moonAz * fit + yaw; AT.moonEl = n.moonEl > 0 ? n.moonEl * fit : n.moonEl; AT.side = n.side; setHour(n.a, n.b, n.t, AT);
    this.stars.visible = NOW.stars > .02; this.stars.material.uniforms.uYaw.value = this.yaw; this.stars.material.uniforms.uMugAt.value.set(-3.4 * fit * DEG, 25 * fit * DEG, fit);
    SKY.uMoonUp.value *= 1 - smooth(.15, .7, NOW.lid); this.back.material.uniforms.uLid.value.set(NOW.lid, this.t * .5 + run.s * .03);
    this._clouds(run);
  }
  _clouds(run) {
    const s = run.s, t = this.t, sd = this.seed, near = this.near, far = this.far, R = NOW.size, sunAz = turned(AT.sunAz) * DEG, sunEl = AT.sunEl * DEG; near.begin(); far.begin();
    // a slot is in use when its number falls under the hour's share; clouds swell and shrink as that share changes
    const share = (i, n, cover) => smooth(0, .16, cover * 1.16 - h(i, n, sd)), clear = k => 1 - smooth(.15, .7, k);
    // bands: long, low, slow. They part around the sun, all but one in four
    for (let i = 0; i < BANDS.n; i++) {
      const p = s / BANDS.metres + t / BANDS.secs + i / BANDS.n + h(i, 1, sd), n = Math.floor(p), f = p - n, k = share(i, n, NOW.bands); if (k <= 0) continue;
      let el = (1.5 + 15 * h(i, n, 3) ** 1.3) * DEG; const az = (h(i, n, 4) - .5) * 44 * DEG + (f - .5) * (h(i, n, 5) - .3) * 24 * DEG, off = (el - sunEl) / R; if (i % 4 && Math.abs(off) < 1.5) el = sunEl + (off < 0 ? -1 : 1) * R * (1.1 + Math.abs(off) * .27);
      far.put(az + this.yaw, el, (5 + 9 * h(i, n, 6)) * DEG * (.5 + .5 * k), CLOUD.BAND, h(i, n, 7), 0, 1 - k * smooth(0, .15, f) * smooth(1, .85, f) * (.9 - .35 * smooth(9 * DEG, 0, el)), .75 + .4 * h(i, n, 8));
    }
    // heaps sitting on the horizon
    for (let i = 0; i < FAR_HEAPS.n; i++) {
      const p = s / FAR_HEAPS.metres + t / FAR_HEAPS.secs + i / FAR_HEAPS.n + h(i, 2, sd), n = Math.floor(p), f = p - n, k = share(i + 20, n, NOW.heaps); if (k <= 0) continue;
      const el = (-.5 + 6 * h(i, n, 13) + f * 2) * DEG, size = (1.8 + 2.6 * h(i, n, 16)) * DEG * (.4 + .6 * k), az = aside((h(i, n, 14) - .5) * 30 * DEG + (f - .5) * 6 * DEG, el, size, sunAz, sunEl, R);
      far.put(az + this.yaw, el, size, CLOUD.HEAP, h(i, n, 17), 0, Math.max(clear(k), 1 - smooth(0, .2, f) * smooth(1, .8, f) * .62), .9);
    }
    // puffs: a shoal, high up
    for (let i = 0; i < PUFFS.n; i++) {
      const p = s / PUFFS.metres + t / PUFFS.secs + i / PUFFS.n + h(i, 3, sd), n = Math.floor(p), f = p - n, k = share(i + 40, n, NOW.puffs); if (k <= 0) continue;
      const el = (13 + 18 * h(i, n, 23)) * DEG, az = (h(i, n, 24) - .5) * 34 * DEG + (f - .5) * 16 * DEG;
      far.put(az + this.yaw, el, (4 + 4 * h(i, n, 26)) * DEG, CLOUD.PUFFS, h(i, n, 27), 0, 1 - k * smooth(0, .2, f) * smooth(1, .8, f) * .7, .8);
    }
    // near heaps ride on a ceiling: they come up over the end of the street, grow, and pass overhead
    for (let i = 0; i < HEAPS.n; i++) {
      const p = s / HEAPS.metres + t / HEAPS.secs + i / HEAPS.n, n = Math.floor(p), f = p - n, k = share(i + 60, n, NOW.heaps); if (k <= 0) continue;
      const away = lerp(9, 1.4, f), el = Math.atan(1 / away), size = Math.atan((.26 + .2 * h(i, n, 36)) / away) * (.4 + .6 * k), az = aside(Math.atan((h(i, n, 34) - .5) * 1.5 / away), el, size, sunAz, sunEl, R), haze = Math.max(clear(k), 1 - smooth(.02, .3, f) * .92);
      near.put(az + this.yaw, el, size, CLOUD.HEAP, h(i, n, 37), haze < .7 ? lerp(150, 78, smooth(6 * DEG, 22 * DEG, el)) : 0, haze, .85 + .3 * h(i, n, 38));
    }
    near.end(); far.end();
  }
  event(e, run) {}
}
const turned = az => ((az + 180) % 360 + 360) % 360 - 180;
/** Keep a cloud from sitting on the sun: slide it sideways until the disc is clear. */
const aside = (az, el, size, sunAz, sunEl, R) => { const w = smooth(1.5, .8, Math.abs(el + size * .3 - sunEl) / (R + size * .5)), x = az - sunAz; return sunAz + (x < 0 ? -1 : 1) * Math.max(Math.abs(x), w * (R + size * .75)); };
const AT = { sunAz: 0, sunEl: 0, moonAz: 0, moonEl: 0, side: 1 };
