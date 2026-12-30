// The barista. The simulation says what they do; moves.js says how it looks; this file makes one follow from the other
// without a seam, puts the bones in place, and lets everything loose (hair, bow, towel, apron) come along a little late.
//
// The mug is the point of it all. It hangs from a soft arm, like a chicken's head: when the body is thrown about, the fist
// stays where it was in the world and is only drawn after it.
//
// `group` stands at the runner's feet and never turns, so its axes are the street's. `mugAnchor` is the base of the mug.
import * as THREE from '../../vendor/three.min.js';
import { solo } from '../gfx/pool.js';
import { Rng, clamp, damp, lerp, smooth, noise1 } from '../core/rng.js';
import { Rig, Spring } from './rig.js';
import { buildBody, bodyInk, GRIP } from './body.js';
import * as M from './moves.js';

const V3 = THREE.Vector3, Quat = THREE.Quaternion, { sin, cos, max, min, abs, PI } = Math;
const EUL = new THREE.Euler(0, 0, 0, 'YXZ'), Y = new V3(0, 1, 0), Z = new V3(0, 0, 1), X = new V3(1, 0, 0);
const a = new V3(), b = new V3(), c = new V3(), q0 = new Quat(), q1 = new Quat(), q2 = new Quat();      // scratch
const turn = (q, pitch, yaw, roll) => q.setFromEuler(EUL.set(pitch, yaw, roll));
/** A hand closed on something that stands upright beside it: thumb up, fingers forward. */
const HOLD = new Quat().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V3(-1, 0, 0), new V3(0, 0, 1), new V3(0, 1, 0)));
const RIM = { r: .146, y: .30 };                    // of the mug, for the last drop

/** Something loose: three springs that remember how fast it was going. */
class Loose {
  constructor(w, z, k) { this.w = w; this.z = z; this.k = k; this.at = [new Spring(), new Spring(), new Spring()]; }
  jolt(dx, dy, dz) { const s = this.at; s[0].v -= dx * this.k; s[1].v -= dy * this.k; s[2].v -= dz * this.k; }
  step(dt) { for (const s of this.at) s.to(0, this.w, this.z, dt); }
  get x() { return this.at[0].x; } get y() { return this.at[1].x; } get z3() { return this.at[2].x; }
  clear() { for (const s of this.at) s.set(0); }
}
/** Cloth hanging from the body: a chain of directions, each following the wind a little later than the one above. */
class Tail { constructor(bones, weight, spread) { this.bones = bones; this.weight = weight; this.spread = spread; this.dir = bones.map(() => new V3(0, -1, 0)); } }

export class Barista {
  constructor(engine) {
    this.engine = engine; const rig = this.rig = new Rig(), kit = buildBody(); this.triangles = kit.triangles;
    this.ink = bodyInk(rig); this.u = this.ink.uniforms;
    this.group = solo(kit.build(), { material: this.ink, shadow: true }); this.group.name = 'barista';
    this.mugAnchor = new THREE.Object3D(); this.group.add(this.mugAnchor);
    // the pose: what the move asks for, what is shown, and what is still left over from the move before
    const nums = () => new Float32Array(M.N); this.want = nums(); this.last = nums(); this.show = nums(); this.speed = nums(); this.off = nums(); this.offV = nums(); this.old = nums(); this.pose = nums();
    // springs on top of the pose
    this.tilt = new Spring(); this.veer = new Spring(); this.crouch = new Spring(); this.shy = new Spring(); this.nod = new Spring();
    this.give = new Loose(15, .85, .62); this.hair = new Loose(21, .30, .30); this.hat = new Loose(26, .34, .22); this.bow = new Loose(24, .28, .34);
    this.tails = [new Tail([rig.tailAL, rig.tailBL, rig.tailCL], .105, 1), new Tail([rig.tailAR, rig.tailBR, rig.tailCR], .105, -1)]; this.towel = new Tail([rig.towelA, rig.towelB], .062, .45);
    this.flap = [0, 0, 0, 0]; this.fist = new V3(); this.was = new V3(); this.wasV = new V3(); this.held = new Quat(); this.feet = new Quat(); this.frame = new Quat(); this.rng = new Rng(4711); this.run = null;
  }

  /** A new run begins (or the title). Nothing carries over from the last one. */
  _fresh(run, mode) {
    this.run = run; this.move = ''; this.age = 0; this.clock = this.rng.range(0, 1.5); this.ahead = mode === 'chase'; this.since = 9; this.landed = 9; this.lead = 1; this.pushed = 1; this.flail = 0; this.care = 0; this.rattle = 0;
    this.blink = 0; this.nextBlink = 1.5; this.look = 0; this.lookFor = 0; this.nextLook = 3; this.wristUp = .6; this.vx = run.vx; this.vy = run.vy; this.first = true;
    for (const s of [this.tilt, this.veer, this.crouch, this.shy, this.nod]) s.set(0); for (const l of [this.give, this.hair, this.hat, this.bow]) l.clear(); this.off.fill(0); this.offV.fill(0); this.speed.fill(0);
  }

  event(e, run) {
    if (run !== this.run) return; const back = -1;        // while running they face away: the world's right is their right, which is −x to them
    if (e.type === 'start') this.since = 0;
    else if (e.type === 'jump') { this.lead = (run.beat % 1) < .5 ? -1 : 1; this.crouch.kick(-1.2); }
    else if (e.type === 'land') { this.landed = 0; this.crouch.kick(e.hard ? 9.5 : 5.2); this.nod.kick(e.hard ? 5 : 2.6); }
    else if (e.type === 'lane') { this.crouch.kick(1.5); this.tilt.kick(e.dir * 1.2); }
    else if (e.type === 'edge') { this.tilt.kick(e.dir * 2.6); this.shy.kick(e.dir * 2); }
    else if (e.type === 'near') { this.shy.kick(-e.side * 5.5); this.tilt.kick(-e.side * 1.6); this.nod.kick(e.how === 'slide' ? 2.5 : 1.2); }
    else if (e.type === 'gust') this.tilt.kick(e.dir * (e.power || 1) * 1.5);
    else if (e.type === 'hit') {
      this.pushed = e.dir * back; this.tilt.kick(e.dir * (e.soft ? .8 : 4)); this.nod.kick(e.soft ? 2 : 5); if (!e.soft) this.flail = 1;
      this.look = 1; this.lookFor = e.soft ? .4 : .9;
    } else if (e.type === 'spill' && e.ml > 1.5) { this.look = 1; this.lookFor = max(this.lookFor, .45); }
    else if (e.type === 'topup') this.crouch.kick(-2.4);
  }

  update(run, dt, mode) {
    if (run !== this.run) this._fresh(run, mode); dt = min(dt, .05); this.clock += dt; this.since += dt; this.landed += dt; this.flail = max(0, this.flail - dt * 1.5);
    this.group.position.set(run.x, run.y, 0); this.care = damp(this.care, run.started && !run.over ? smooth(.52, .12, run.coffee.level) : 0, 1.5, dt);
    const away = run.over ? 1 - smooth(...M.LAST.turn, run.overT) : !run.started ? 0 : this.ahead ? 1 : smooth(0, .5, this.since), facing = PI * away;
    this._pose(run, dt, facing, away); this._bodyLanguage(run, dt); this._place(run, dt, facing); this._loose(run, dt, facing); this._face(run, dt);
    this.u.uPx.value = 2 * Math.tan(this.engine.camera.fov * PI / 360) / this.engine.rt.height; this.rig.send();
  }

  // ---- the pose -------------------------------------------------------------------------------------------------
  /** Ask the current move for its pose. When the move changes, the difference is kept and fades: position and speed both run on. */
  _pose(run, dt, facing, away) {
    const P = this.want, { off, offV, show, speed, last, old } = this, move = run.won ? (run.v > 2.4 ? 'run' : 'title') : run.over ? 'empty' : !run.started ? 'title' : run.pose === 'idle' ? 'run' : run.pose;
    if (move === 'title') M.title(P, this.clock, this._watcher(facing));
    else if (move === 'jump') { const g = run.g || 26; M.jump(P, run.poseT, (run.vy + Math.sqrt(max(0, run.vy * run.vy + 2 * g * run.y))) / g, this.lead, smooth(0, .4, this.flail)); }
    else if (move === 'slide') M.slide(P, run.poseT);
    else if (move === 'hit') M.hit(P, run.poseT, this.pushed);
    else if (move === 'empty') M.empty(P, run.overT, run.beat, run.v, this._watcher(facing));
    else { M.run(P, run.beat, { v: run.v, care: this.care }); M.touchdown(P, this.landed, 1 - smooth(.07, .20, this.landed)); if (away < 1) M.depart(P, away); }

    if (this.first) { this.first = false; show.set(P); last.set(P); this.move = move; }
    if (move !== this.move) { this.move = move; this.age = 0; for (let i = 0; i < M.N; i++) { old[i] = speed[i]; off[i] = show[i] + speed[i] * dt - P[i]; offV[i] = 0; } }
    else if (++this.age === 1 && dt > 0) for (let i = 0; i < M.N; i++) offV[i] = clamp(old[i] - (P[i] - last[i]) / dt, -9, 9);
    for (let i = 0; i < M.N; i++) {
      const w = M.HASTE[i], e = Math.exp(-w * dt), k = offV[i] + w * off[i]; off[i] = (off[i] + k * dt) * e; offV[i] = (offV[i] - w * k * dt) * e;      // critically damped, exactly
      const v = P[i] + off[i]; if (dt > 0) speed[i] = (v - show[i]) / dt; show[i] = v; last[i] = P[i];
    }
  }
  /** Which way to look to meet the eyes of whoever is watching. */
  _watcher(facing) { const w = this.watch ||= { yaw: 0, pitch: 0 }, h = this.rig.head.p; a.copy(this.engine.camera.position).sub(this.group.position).sub(h); a.y -= .17; w.yaw = clamp(Math.atan2(a.x, a.z) - facing, -.6, .6); w.pitch = clamp(-Math.atan2(a.y, Math.hypot(a.x, a.z)), -.35, .35); return w; }

  /** What the body adds by itself: leaning into a lane, giving way on landing, shying from a near miss, glancing at the mug. */
  _bodyLanguage(run, dt) {
    const P = this.pose, live = run.started && !run.over; P.set(this.show);
    const push = clamp(run.ax / 150, -1, 1), go = clamp(run.vx / 9, -1.3, 1.3), wind = live ? run.chaos.wind : 0;
    this.tilt.to(go * .17 + push * .15 - wind * .05, 19, .55, dt); this.veer.to(-go * .30, 17, .7, dt); this.crouch.to(0, 17, .62, dt); this.shy.to(0, 13, .7, dt); this.nod.to(0, 16, .6, dt);
    const d = clamp(this.crouch.x, -.05, .26), s = clamp(this.shy.x, -.5, .5), n = this.nod.x; this.lean = this.tilt.x;
    P[M.HY] -= d; P[M.CP] += d * 1.5 + abs(s) * .25; P[M.HP] += d * .7; P[M.NP] += n * .9 - d * .3; P[M.AY] += d * .5; P[M.EY] += d; P[M.HZ] -= d * .25;
    P[M.CR] += -s * .55; P[M.CW] += s * .5; P[M.NR] += -s * .2; P[M.SL] += abs(s) * .09; P[M.SR] += abs(s) * .05; P[M.AX] -= max(0, s) * .15;
    // cobbles
    this.rattle = damp(this.rattle, run.rattle && live && !run.airborne ? 1 : 0, 14, dt);
    if (this.rattle > .01) { const k = this.rattle, t = this.clock * 27, r = i => (noise1(77 + i, t) * 2 - 1) * k; P[M.HY] += r(1) * .016; P[M.HX] += r(2) * .012; P[M.CR] += r(3) * .06; P[M.CP] += r(4) * .04; P[M.NR] += r(5) * .07; P[M.NP] += r(6) * .05; P[M.SL] += r(7) * .015; P[M.AY] += r(8) * .04; }
    // eyes on the mug: after a spill, and more and more often as it empties
    if (live) {
      this.nextLook -= dt * (.35 + 1.5 * this.care); if (this.nextLook < 0 && !run.airborne && !run.sliding) { this.nextLook = this.rng.range(1.6, 4.2); this.lookFor = this.rng.range(.35, .6); }
      this.lookFor = max(0, this.lookFor - dt);
    } else this.lookFor = 0;
    this.look = damp(this.look, this.lookFor > 0 ? 1 : 0, 13, dt); const g = this.look; P[M.NW] -= g * .85; P[M.NP] -= g * .02; P[M.CW] -= g * .10; P[M.EYEX] -= g; P[M.WORRY] += g * .5; P[M.NR] += g * .08;
  }

  // ---- bones -------------------------------------------------------------------------------------------------------
  _place(run, dt, facing) {
    const P = this.pose, R = this.rig, F = this.frame, G = this.feet, heading = facing + this.veer.x;
    G.setFromAxisAngle(Y, heading); F.setFromAxisAngle(Z, -this.lean).multiply(G);
    // trunk. The head keeps half of the lean to itself.
    R.hips.p.set(P[M.HX], R.hips.j.y + P[M.HY], P[M.HZ]).applyQuaternion(F); R.hips.q.copy(F).multiply(turn(q0, P[M.HP], P[M.HW], P[M.HR]));
    R.chest.q.copy(F).multiply(turn(q0, P[M.CP], P[M.CW], P[M.CR])); R.hang(R.chest, R.hips);
    q1.setFromAxisAngle(Z, -this.lean * .4).multiply(q2.setFromAxisAngle(Y, facing + this.veer.x * 1.3)); R.head.q.copy(q1).multiply(turn(q0, P[M.NP], P[M.NW], P[M.NR])); R.hang(R.head, R.chest);
    this._leg(P, M.LX, R.thighL, R.shinL, R.footL, R.toeL); this._leg(P, M.RX, R.thighR, R.shinR, R.footR, R.toeR);

    // the mug arm. Where the fist wants to be, in the street's own axes, plus what it still owes to its own inertia
    const give = this.give; give.jolt(run.vx - this.vx, run.vy - this.vy, 0); this.vx = run.vx; this.vy = run.vy; give.step(dt);
    const away = facing / PI, room = lerp(.20, .10, away), f = this.fist.set(P[M.MX], P[M.MY], P[M.MZ]).applyQuaternion(q1.setFromAxisAngle(Y, facing));
    f.x += clamp(give.x, -room, .16); f.y += clamp(give.y, -.17, .15); f.z -= max(0, -give.x) * .5;
    const tip = this.held.setFromAxisAngle(a.copy(Z).applyQuaternion(q1), -P[M.TIP] - this.lean * .12); tip.multiply(q2.setFromAxisAngle(Y, facing + PI + P[M.MW]));
    R.hang(R.armR, R.chest, -.016 * away, P[M.SR], .01 * away);
    // the wrist turns as far as a wrist will toward the elbow
    a.subVectors(R.foreR.p, R.handR.p).applyQuaternion(q2.copy(tip).invert()); this.wristUp = damp(this.wristUp, clamp(Math.atan2(-a.y, a.z), -.5, 1.15), 18, dt);
    const hand = R.handR.q.copy(tip).multiply(HOLD).multiply(q2.setFromAxisAngle(X, -this.wristUp)); b.set(GRIP.x, GRIP.y, 0).applyQuaternion(hand); a.copy(f).sub(b); c.copy(a);
    R.reach(R.armR, R.foreR, R.handR, a, c.set(P[M.OX], P[M.OY], P[M.OZ]).applyQuaternion(q1), -1); f.copy(a).add(b);
    this.mugAnchor.quaternion.copy(tip); this.mugAnchor.position.copy(this._grip(c)).applyQuaternion(tip).negate().add(f);

    // the free arm: from the shoulder, or on the far side of the mug
    R.hang(R.armL, R.chest, 0, P[M.SL], 0); a.set(P[M.AX], P[M.AY], P[M.AZ]).applyQuaternion(F).add(R.armL.p); const cup = clamp(P[M.CUP]);
    if (cup > 0) { q2.copy(tip).multiply(HOLD).multiply(turn(q0, -.25, 0, 0)); b.set(-.158, .088, .055).applyQuaternion(tip).add(this.mugAnchor.position); b.add(c.set(0, .045, 0).applyQuaternion(q2)); a.lerp(b, cup); }
    R.reach(R.armL, R.foreL, R.handL, a, c.set(P[M.EX], P[M.EY], P[M.EZ]).applyQuaternion(F), -1);
    R.handL.q.copy(R.foreL.q).multiply(turn(q0, P[M.AP], P[M.AW], P[M.AR])); if (cup > 0) R.handL.q.slerp(q2, cup);
    const curl = clamp(P[M.CURL]); R.finger(R.fingerL, R.handL, -curl * 1.42); R.finger(R.tipL, R.fingerL, -curl * 1.55 - .08);
    this._drop(run);
  }
  /** Where the hand closes on the mug, in the mug's own space. The mug knows; if it does not say, the middle of its handle. */
  _grip(out) { const g = this.mug?.grip; return g ? out.copy(g) : out.set(.236, .155, 0); }
  _leg(P, i, thigh, shin, foot, toe) {
    const R = this.rig, lift = max(0, P[i + 1]), p = P[i + 3], yaw = P[i + 4]; R.hang(thigh, R.hips);
    a.set(P[i], lift + max(.052, .085 * cos(p) + .098 * abs(sin(p))), P[i + 2]).applyQuaternion(this.feet);      // never through the street: heel or ball touches it
    R.reach(thigh, shin, foot, a, b.set(P[i + 5], 0, 1).applyQuaternion(this.feet), 1);
    foot.q.copy(this.feet).multiply(turn(q0, p, yaw, 0)); R.hang(toe, foot); toe.q.copy(this.feet).multiply(turn(q0, p > 0 && p < 1.6 ? p * smooth(0, .09, lift) + .0 : p, yaw, 0));
  }
  /** The last drop: it gathers at the rim, thinks about it, and falls past the waiting hand. */
  _drop(run) {
    const D = this.rig.drop, t = run.over && !run.won ? run.overT : 0, L = M.LAST; D.size = .001; if (t < L.drip || t > L.fall + .5) return;
    if (t < L.fall) { const q = this.mugAnchor.quaternion; a.set(0, 1, 0).applyQuaternion(q); b.set(0, -1, 0).addScaledVector(a, a.y).normalize(); D.p.copy(this.mugAnchor.position).addScaledVector(a, RIM.y).addScaledVector(b, RIM.r); D.p.y -= .016; this.dropY = D.p.y; D.size = smooth(L.drip, L.fall, t); return; }
    D.p.y = this.dropY - 4.9 * (t - L.fall) ** 2; D.size = D.p.y > .01 ? 1 : .001;
  }

  // ---- loose things ----------------------------------------------------------------------------------------------------
  _loose(run, dt, facing) {
    const R = this.rig, F = this.frame; a.copy(R.chest.p).add(this.group.position);
    if (dt > 0) { b.subVectors(a, this.was).divideScalar(dt); this.was.copy(a); if (b.length() < 30) { c.subVectors(b, this.wasV); for (const l of [this.hair, this.hat, this.bow]) l.jolt(c.x, c.y, c.z); } this.wasV.copy(b); }
    for (const l of [this.hair, this.hat, this.bow]) l.step(dt);
    const loose = (bone, parent, l, reach) => { R.hang(bone, parent); a.set(clamp(l.x, -reach, reach), clamp(l.y, -reach, reach), clamp(l.z3, -reach, reach)); bone.p.add(a); bone.q.copy(parent.q); };
    loose(R.hair, R.head, this.hair, .035); loose(R.hat, R.head, this.hat, .022);
    q1.copy(R.hips.q).slerp(R.chest.q, .3); R.hang(R.bow, R.hips); a.copy(R.bow.j).sub(R.chest.j).applyQuaternion(R.chest.q).add(R.chest.p); R.bow.p.lerp(a, .3); R.bow.q.copy(q1).multiply(turn(q0, clamp(this.bow.y * 5, -.4, .4), 0, clamp(this.bow.x * 5, -.4, .4))); R.bow.size = 1 + clamp(this.bow.y * 1.4, -.1, .1);

    // the wind of running, in the barista's own axes: nothing may be blown through the body
    const v = run.started ? run.v : 0, wind = run.chaos.wind, back = q2.copy(this.feet).invert(); a.set(wind * 2.5 - run.vx * .55, -run.vy * .55, v).applyQuaternion(back); if (a.z > -.6) a.z = -.6; const air = c.copy(a), t = this.clock, flap = smooth(0, 9, v), rate = 7 + v * .75;
    for (const T of [...this.tails, this.towel]) {
      let up = T === this.towel ? R.hips : R.bow; const S = T.spread, calm = T === this.towel ? .45 : 1;
      T.bones.forEach((bone, j) => {
        const ph = t * rate - j * 1.25 + S * 1.7, w = calm * (.10 + .20 * j) * (.12 + flap); b.set(air.x * T.weight + S * calm * (.16 + .12 * j + .20 * flap) + sin(ph * .73 + S) * w, -1 + air.y * T.weight + sin(ph) * w * .8 - this.bow.y * 6 * calm, air.z * T.weight * (1 + .15 * j) - cos(ph) * w * .5).normalize();
        const d = T.dir[j].lerp(b, 1 - Math.exp(-dt * (22 - j * 5))).normalize(); R.hang(bone, up); if (j === 0 && T !== this.towel) bone.p.copy(a.copy(bone.j).sub(R.bow.j).applyQuaternion(R.bow.q).add(R.bow.p));
        a.copy(d).applyQuaternion(F); R.aim(bone.q, a.negate(), b.set(1, 0, sin(ph * .9) * .35 * w * 3).applyQuaternion(F)); up = bone;
      });
    }
    // the apron lies on the thighs, and is slower to fall than they are
    q2.copy(R.hips.q).invert(); [[R.thighR, R.shinR], [R.thighL, R.shinL]].forEach(([h, k], i) => {
      a.subVectors(k.p, h.p).applyQuaternion(q2); const swing = Math.atan2(a.z, max(.001, -a.y)), front = max(swing * 1.02 + .02, -.04), rear = min(swing * .92, .02);
      this.flap[i] = max(front, damp(this.flap[i], front, 13, dt)); this.flap[i + 2] = min(rear, damp(this.flap[i + 2], rear, 11, dt));
    });
    this.u.uFlap.value.fromArray(this.flap); this.u.uFlow.value.set(.05 + .28 * flap, clamp(air.x * .05, -.5, .5), t);
  }

  // ---- the face -------------------------------------------------------------------------------------------------------------
  _face(run, dt) {
    const P = this.pose, u = this.u; this.nextBlink -= dt; if (this.nextBlink < 0) { this.blink = 1; this.nextBlink = this.rng.chance(.2) ? .22 : this.rng.range(1.8, 4.8); } this.blink = max(0, this.blink - dt * 7.5);
    const lids = P[M.LIDS] * (1 - sin(PI * clamp(this.blink))); u.uEyes.value.set(clamp(P[M.EYEX], -1.2, 1.2), clamp(P[M.EYEY], -1, 1), lids, lids);
    u.uBrow.value.set(P[M.BROW] + max(0, P[M.SKEW]) * .5, P[M.BROW] - max(0, P[M.SKEW]) * .3, P[M.WORRY], P[M.WORRY]); u.uMouth.value.set(P[M.SMILE], P[M.OPEN], 1, P[M.SKEW]);
  }
}
