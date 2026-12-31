# No Lid: design and contract

A browser endless runner. A café has run out of lids, a customer has left without their coffee, and the barista runs after them through the city with a full, open mug. **Run as far as you can. When all the coffee is spilled, the run is over.** Distance is the only score.

Plays on a phone (portrait, swipes) and a desktop (arrows, WASD, space). Three lanes. Swipe or press left, right, up (jump), down (slide). Nothing kills you outright; every mistake costs coffee.

Two ideas hold it together:

1. **The mug is real.** The coffee is a sloshing liquid with a natural frequency. Smooth running keeps it in; jerky or badly timed moves pump it until it goes over the rim. The mug in the barista's hand is the health bar.
2. **One hidden dial, order → chaos.** At the start the whole city is in step: obstacles land on the beat of the music, pedestrians walk in time, car horns are in tune, the street is dead straight and the ink sits exactly on the colour. As you run, one parameter drifts and every one of those things quietly comes apart, each by its own piece of real mathematics. No level names, no "speed up!" banners. The player should only notice looking back.

## The look: a moving ink-line comic

Look at `shots/ref_dawn.jpg`, `shots/ref_hours.jpg`, `shots/ref_landscape.jpg` first. Clear-line comics: even ink contours, flat paint, exactly two tones of light (warm lit, cool violet shade), crisp long shadows, a luminous sky at the end of the street. Printed on paper.

- **Silhouette first.** Big, simple, confident shapes with a characterful outline. A thing must be recognisable as a black shape at 60 px tall. Then two or three precise details, chosen by someone who loves cities. Never greebles.
- **Colour.** Walls are sun-bleached pastels; small things carry the saturated accents (coral, marigold, teal, plum). Use the swatch sheet so that copies vary and still harmonise. Never pure black or pure grey. No neon-cyberpunk.
- **Hazards are bold.** Anything the player can hit or collect, and the runner, uses `FLAG.BOLD` (heavy contour). Scenery never does. That is how the eye sorts them.
- **Humour is dry and kind.** Sight gags, not slapstick violence. Nobody gets hurt: people wobble, sit down, look affronted. No blood, no weapons.
- **Original only.** No real brands, logos, characters, songs or artworks, and nothing recognisable as one. Shop names are ours.

## How drawing works (read `js/gfx/*.js`, it is short)

- `engine.js` renders the scene once into two buffers: paint, and line data (`id`, flags, inverse depth). The composite pass draws **ink wherever the line id changes** or depth jumps. So you rarely model detail: in a `surface` hook you *paint a different id* and an ink line appears around it (windows, bricks, lane marks, stripes, a dog's spots).
- **Level of detail matters.** When a painted detail gets smaller than about 3 drawing pixels, stop changing the id (compare its size with `fwidth(coord)`, or fade by `dist`), or it turns into black noise. Same for thin geometry far away.
- `ink({ local, world, surface, vdecl, fdecl, uniforms, flags, blended, add })` makes the material; hooks are GLSL. `surface` edits `s` (struct `Surf`: `col, emis, id, flags, n, shade, alpha, fog`). In scope: `vLocal, vWorld, vUv, vInst, vNrm, dist, V`, uniforms like `uNight, uWet, uBeat, uChaos, uLamp`, helpers `swatch(row, seed), h11/h12/h13, vnoise, fbm, airColor(dir)`.
- `Kit` (`kit.js`) builds one merged painted geometry from solids (`box rbox cyl lathe ball pill torus tube slab card mat`), with `group`, `mirror`, `paint(hex, {slot, emis, fade})` and `flex(weight, limb)` for vertex animation. `{ one: true }` = outline only.
- `Pool` (`pool.js`) draws many copies in one call, placed by distance `s`. `solo()` for single things. `shadow: true` adds the crisp planar shadow (use it on anything standing on the ground within 60 m or so).
- `people.js`: `person(kit, look)` + `walkInk()` give everyone the same body plan and walk cycle.
- `emis`: 0..1 glows after dark, above 1 glows always. Emissive things bloom.
- Colours are plain sRGB numbers, no tone mapping: what you type is what you see, times light or shade.

### Space
Metres. The runner is always at **z = 0**; ahead is **−z**; x right, y up. A thing at street distance `s` sits at `z = run.s − s`. Lanes are −1, 0, 1 at `x = lane * 1.7`. Asphalt `|x| < 3`, kerb, sidewalk from 3.0 to 6.5 at height .14, façades at `|x| = 6.5`. Models face **+z** (toward the camera) at `ry = 0`.
Blocks are 64 m. Block n is `s ∈ [64n, 64n+64)`; its first 11 m are a cross street (no buildings, no sidewalk furniture), the rest is buildings. The run starts at `s = 0`, on a corner.
The vertex stage bends the world (the street curls and falls away), so keep long flat things subdivided about every 2–3 m along z.

### Budgets (a mid-range phone must hold 60 fps)
Whole frame: under 170 draw calls and 380k triangles, shadows included. Your share is in your brief. No lights, no shadow maps, no per-frame geometry building, no per-frame garbage in hot loops (reuse vectors and arrays), textures at most 2048². Things behind the runner get recycled.

## The simulation (`js/sim`, pure JS, no DOM, no three.js)

`run.js` is the truth; everything else watches it. Read it. Useful fields:
`run.t` seconds, `run.s` metres, `run.v` m/s, `run.beat` (float; +1 per two footfalls; integer = a footfall on the beat), `run.x, run.y, run.vx, run.ax, run.lean (−1..1)`, `run.pose` ('idle' 'run' 'jump' 'slide' 'hit' 'empty') and `run.poseT`, `run.airborne`, `run.sliding`, `run.stun`, `run.grace`, `run.lid`, `run.donut` (seconds left), `run.beans`, `run.started`, `run.over`, `run.overT`, `run.stats`, `run.encounters`, `run.pickups`, `run.coffee`, `run.chaos`, `run.director`.

Events (also in `run.js`): `start, step{foot}, beat{n}, lane{dir}, edge{dir}, jump, land{hard,vy}, slide, hit{kind,e,soft,dir,shield,ml}, near{kind,e,how,side}, clear{kind,e,how,gap}, spill{ml,ang,power,cause}, pickup{kind,p}, topup{ml,pot}, lid{on,knocked}, donut{on}, gust{dir,power}, empty`.

An **encounter** `e` has `kind`, `k` (its row in `kinds.js`: `act, span, depth, h, ml, tag…`), live `x, s, face, u` (metres until you meet), `seed`, `hit` (0, or `run.t` when it was hit), `done`. Its motion is a function of the gap `u`, never of the clock, so every meeting happens exactly as the director proved it could be passed. **Art must fit the box in `kinds.js`**: width `span * 1.7 − 0.3`, length `depth`, solid part between `h[0]` and `h[1]`. Slide-under things need clear air below `h[0]`.

`run.director.block(n)` → `{ n, scene, name, heat }` for any n, so the city can dress a block in advance. `scene` is one of `quiet market works rush parade zoo`. `run.director.pathAt(s)` → `{ lane (float), act }`: the proven safe line at distance s.
`run.chaos`: `heat` 0..1 (the dial), `order` 0..1 (how in step the city is), `r`, `x` (logistic map), `K`, `phases[48]` radians, `wind` −1..1, `pink` −1..1, `waltz` (bool), `print`.
`run.coffee`: `ml`, `level` 0..1, `shown` (eased, for display), `tiltX`, `tiltZ`, `ring`, `freq` Hz, `amp`, `limit`.

## The mathematics (owner: chaos/director)

| What you notice | What does it |
|---|---|
| Hard and easy stretches take turns, then stop taking turns | Logistic map x→rx(1−x). r creeps from 2.8 (steady) through 3.0 (two-beat breathing), 3.449, 3.544 to chaos past 3.5699. |
| Deep in the chaos it suddenly feels regular, in threes | The period-3 window at r ∈ (3.8284, 3.8415). r lingers there; the music becomes a waltz. |
| The city is in step, then it is not | Kuramoto oscillators (48, Lorentzian frequencies). Coupling K sinks through the critical K_c = 2γ; order R fluctuates most right at the transition, so the city briefly finds its feet again. R sets how strictly obstacles land on the beat. |
| It is always passable, but there are fewer and fewer ways through | The director counts surviving input sequences with a transfer matrix over (lane, action, timing slack) and steers log₂(paths) per second down a slow curve that never reaches zero. |
| Lanes feel random but never streaky or unfair | Golden-ratio low-discrepancy sequence, with true randomness mixed in as order falls. |
| Construction zones have cones; later, everything has everything | Kinds drawn from a Boltzmann distribution whose temperature rises. |
| You never catch it speeding up | Speed is paid out only while you are in the air, changing lane or recovering (change blindness), under one just-noticeable difference at a time. |
| The mug gets harder to hold at some speeds | Real sloshing: ω² = g·k·tanh(k·h), k = 1.841/R. Your footfalls and the obstacle spacing drift toward the resonance of *the coffee you have left*. |
| Gusts, dawdlers, busy spells | Ornstein–Uhlenbeck wind, Lévy flights for distracted pedestrians, 1/f noise for density. |

None of this is announced in the game. (A hidden panel, key L, will show it live.)

## Chapters

The endless run is untouched: same seed, same street. A chapter is a `Run({ chapter })` that begins somewhere in the endless city (`chapter.from`, so speed, beat and heat are those of that place) and ends at `chapter.goal` with the event `served{ml}` and `run.won`. `run.far` counts from its start, `run.left` to its end.

- **Themes** are hand-written in `js/chapters/stage-NN.js`: `title | line | cast | hour | twist`. Order matters; several run in little sequences that break their own rule. After editing, run `node tools/chapters.mjs`.
- **Everything else** follows from the number, in `js/chapters/book.js`. Changing the dealing there changes every chapter, and the records people have on them.
- **Rules** (`js/sim/laws.js`) only propose lanes and pauses. The director still measures every draft, so the proof that the street is never closed covers chapters too. It neither adapts nor shows mercy in one: a chapter is the same for everybody.

## Save codes

`js/core/savecode.js` turns progress into text and back; its header has the layout. `js/core/saves.js` decides when to ask, `js/ui/keep.js` is the popup. People hold codes from every past version, so: names are only ever added at the end of the lists in `regulars.js`, chapters keep their numbers, and any change to the layout gets a new version number while the old one still loads.

## Files and owners. Edit only your own.

| Files | Owner |
|---|---|
| `js/config.js js/main.js js/camera.js js/gfx/{engine,material,glsl,kit,pool,people}.js js/core/* js/sim/{run,kinds,pace}.js js/actors/stand-in.js tools/* dev/stage.js` | lead (ask, do not edit) |
| `js/world/buildings.js js/world/signs.js` | buildings |
| `js/world/street.js js/world/dressing.js` | street |
| `js/world/sky.js js/world/weather.js js/gfx/sky.js js/gfx/palette.js` (HOURS part) | sky |
| `js/hero/barista.js` | barista |
| `js/sim/coffee.js js/hero/mug.js js/gfx/particles.js` | coffee |
| `js/sim/chaos.js js/sim/director.js tools/bots.mjs` | chaos |
| `js/actors/hardware.js` | hardware |
| `js/actors/folk.js` | folk |
| `js/world/crowd.js js/actors/pickups.js` | crowd |
| `js/audio/*` | audio |
| `js/ui/* css/* fonts/* index.html` | ui |

Every module currently exists as a small stand-in with the right shape. Keep the exported class name, constructor and method signatures; replace the inside. You may add files beside yours. If you need something from a shared file, do it locally and say so in your report.

## Working here

- `node tools/shot.mjs <page> --out shots/<you>-x.jpg --w 390 --h 780 --dpr 2` takes a screenshot (one shared browser with a queue; it starts by itself). `--steps '[{"eval":"return __step(1.5)"},{"shot":"shots/a.jpg"}]'` runs JS and shoots several times. It prints page errors: read them. Then look at the picture with the Read tool. `python3 tools/sheet.py out.jpg <cols> <height> a.jpg b.jpg …` makes a contact sheet.
- Make a page `dev/<you>.html` with `Stage` from `dev/stage.js` (see `dev/people.html`) to look at your thing alone, at several hours (`?hour=dawn|day|gold|dusk|night&wet=.8`).
- The whole game: `index.html?dev&seed=5&s=900` (dev stops the clock; `s` starts further along). `__play()` starts, `__step(seconds)` advances and draws.
- Two CPU cores are shared by a dozen agents. Do not start browsers or servers of your own, do not run brute-force loops over a minute, keep pictures small, leave nothing running. Do not start further agents.
- Plain ES modules, no build step, no dependencies beyond `vendor/three.min.js`, no network at run time. Someone will read this code: clear names, short comments that say why. No console output in the shipped code. No `Math.random()` in anything that touches the run: use the `Rng` you are given (cosmetics may use their own `new Rng(…)`).
- Judge your own pictures hard: would this frame hang on a wall? Iterate until yes. Three rounds of look-and-fix is normal.
- Finish with a report under 250 words: what is in place, anything that differs from this contract, what you could not do, what you would do next. No file listings.
