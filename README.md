# No Lid

The café has run out of lids. A customer has left without their coffee. Run after them through the city with a full, open mug, and get as far as you can before it is all on the street.

**[Play it in your browser](https://dennismysh.github.io/NoLid/)**, on a phone or a computer. It needs WebGL 2.

![The title screen, a slide under some laundry at sunset, a jump in the night rain, and a wet street at dusk](docs/screens.jpg)

## How to play

| | Phone | Keyboard |
|---|---|---|
| Change lane | swipe left or right | ← → or A D |
| Jump | swipe up, or tap | ↑, W or space |
| Slide | swipe down | ↓ or S |
| Pause | the pause button | Esc or P |
| Sound on or off | on the title or pause screen | M |
| Show the workings | on the pause screen | L |

Nothing ends the run except an empty mug. A crash spills a lot. Jerky or badly timed moves make the coffee slosh, and a wave that passes the rim is gone too.

- **Beans:** thirty of them earn a 35 ml top-up.
- **Coffee pot:** 80 ml, at once.
- **Lid:** nothing spills for nine seconds, or until you crash.
- **Donut:** for seven seconds your mug is a donut. Topologically, nothing has changed.

"Today's route" gives everyone the same city for the day.

### Chapters

A thousand streets with an end, in ten stages. Get to the customer with something left in the mug. Each has a title, a cast of obstacles, an hour of the day and now and then a twist, and plays the same every time. The next three you have not delivered are always open, so you can step over one you are stuck on. How much you hand over earns one to three cups. Add `?all` to the address to open them all.

### Your name and your runs

There is nothing to sign up for. The first visit draws you a name, such as Lukewarm Lemma or Oat Milk Euler. Tap it in the corner of the title screen to draw another, or to see your ten furthest runs, overall and on today's route. Both are kept in your browser and sent nowhere, so clearing its data clears them.

### Save codes

There is no account and no server, so **the save code is the only way to get lost progress back**. "Save code" on the title screen shows it: copy it, keep it somewhere safe, and load it on any other browser. It holds your name, your furthest run and your cups in every chapter, but not the other runs on your board. A code is a snapshot, so take a new one as you play on. The game asks after your first chapter or your first kilometre, and again every five chapters or every kilometre added to your best. Loading a code never takes anything away: whatever is better stays.

## What is going on underneath

One hidden dial turns the city from order to chaos as you run. The game never mentions it.

- **Busy and quiet spells** follow the logistic map, x → rx(1 − x). r creeps up from 2.8, through period doubling, into chaos. In the period-3 window the music becomes a waltz.
- **The city is in step, then it is not.** Pedestrians and traffic lights follow 48 Kuramoto oscillators whose coupling sinks through its critical value. Their order also decides how strictly obstacles land on the beat, and how well the car horns are in tune with the band.
- **The chapters** get harder along a straight line with pink noise on it: any twenty are harder than the twenty before, though about four in ten are easier than their neighbour. Each has a rule for lanes (Thue–Morse, digits of π, a palindrome …) and one for pauses, and most change to another somewhere past the middle. The street signs count something, usually correctly.
- **Difficulty is measured, not guessed.** The director counts the ways through the next few rows with a transfer matrix, and steers that number.
- **Lanes** come from a golden-ratio sequence, with more true randomness mixed in as order falls.
- **Obstacles** are drawn from a Boltzmann distribution whose temperature rises, so in the end everything turns up everywhere.
- **Speed** creeps up mostly while you are in the air, changing lane or recovering, so that you do not catch it happening.
- **The coffee** is a modal sloshing model with ω² = g·k·tanh(k·h). Its natural frequency falls as the mug empties, and the spacing of obstacles drifts towards it. A lane change timed against the wave calms it.
- **The street** starts dead straight. Its curvature drifts, and far into a run it bends, climbs and twists.

Open the workings to watch most of this live.

## Run it yourself

There is no build step and nothing to install. Serve the folder with any static server:

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000>. Opening `index.html` straight from disk will not work, because browsers do not load modules that way.

To host it on GitHub Pages, deploy from the `main` branch, root folder.

## Test players

`tools/bots.mjs` plays the real simulation in Node, with human reaction times, shaky timing and lapses of attention.

```sh
node tools/bots.mjs              # four skill levels, 60 runs each
node tools/bots.mjs perfect 200  # no human error: 10 km per city, reports every crash
node tools/coffee-test.mjs       # how much each move spills
node tools/chapters.mjs          # is the book of chapters in order, and does any period show in it?
node tools/chapters.mjs perfect  # play all 1000 without a crash; or: average 3, good 3, same
```

| Player | Median distance | Median time |
|---|---|---|
| Novice | 494 m | 42 s |
| Average | 1,225 m | 88 s |
| Good | 2,802 m | 169 s |
| Expert | 4,776 m | 258 s |

At the current tuning, the perfect player ran 10 km without touching anything in 200 of 200 cities. The skill levels are guesses about people, not measurements of them.

## Finding your way around

| | |
|---|---|
| `js/sim` | the game itself, with no graphics: movement, coffee, chaos, the director |
| `js/chapters` | the thousand chapters, one line each, and how a number becomes a street |
| `js/gfx` | the renderer. Ink lines are drawn wherever a line id changes between pixels, so windows and bricks need no geometry |
| `js/world` | street, buildings, crowd, sky, weather |
| `js/actors` | the 44 obstacles and the pickups |
| `js/hero` | the barista and the mug |
| `js/audio` | the band and the sound effects, all synthesised |
| `js/ui` | title, display, receipt, regulars' board, workings |
| `js/core` | input, seeded randomness, names, saved runs and save codes |
| `dev` | a test page for each part |
| `tools` | test players, screenshots, staging |

[DESIGN.md](DESIGN.md) has the art direction, the module contracts and the reasoning. After adding or removing a module, run `tools/stage.sh` to refresh the preload list in `index.html`.

## Licence

The game is under the [MIT licence](LICENSE). [three.js](https://threejs.org) is also MIT. The fonts are under the SIL Open Font License; see [`fonts/ui-LICENSE.txt`](fonts/ui-LICENSE.txt) and [`fonts/sign-LICENSE.txt`](fonts/sign-LICENSE.txt).
