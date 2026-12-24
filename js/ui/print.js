// Prints the interface in the picture's own colours. A few times a second it reads the hour (ink, low sky, light, shade)
// from the renderer's live uniforms and sets CSS variables, only those that changed, so a still sky costs nothing.
import { U } from '../gfx/material.js';

const CREAM = [1, .98, .94], WHITE = [1, .995, .98], CORAL = [.92, .372, .285], STAMP = [.25, .34, .70];
const rgb = v => [v.x, v.y, v.z], mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t), times = (a, b) => a.map((x, i) => x * b[i]);
const hex = c => '#' + c.map(x => Math.round(Math.min(1, Math.max(0, x)) * 255).toString(16).padStart(2, '0')).join('');

export class Print {
  constructor(root) { this.root = root; this.since = 9; this.last = {}; }
  set(name, value) { if (this.last[name] !== value) { this.last[name] = value; this.root.style.setProperty(name, value); } }
  /** heat: how far the city has come apart. The colour slips off the line with it, here as in the picture. */
  update(dt, heat = 0) {
    this.since += dt; if (this.since < .22) return; this.since = 0;
    const ink = rgb(U.uInk.value), sky = rgb(U.uSkyLow.value), light = rgb(U.uLight.value), shade = rgb(U.uShade.value);
    const paper = mix(sky, CREAM, .76), slip = mix(paper, WHITE, .55);
    this.set('--ink', hex(ink)); this.set('--paper', hex(paper)); this.set('--side', hex(mix(paper, shade, .74)));
    this.set('--slip', hex(slip)); this.set('--slip-shade', hex(mix(slip, shade, .36)));
    this.set('--coral', hex(mix(CORAL, times(CORAL, light), .4))); this.set('--stamp', hex(mix(STAMP, ink, .12)));
    const slipOff = .9 + 2.3 * heat * heat; this.set('--ox', slipOff.toFixed(1) + 'px'); this.set('--oy', (slipOff * .62).toFixed(1) + 'px');
  }
}
