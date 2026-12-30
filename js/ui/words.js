// Everything the till has to say: what things are called on a bill, and the line at the bottom of the receipt.
// Dry and kind. The café is always on the barista's side.
import { hash32 } from '../core/rng.js';

/** What to call each kind (js/sim/kinds.js) on the bill. They follow a count, so singular: "2 × Taxi". */
export const NAMES = {
  hydrant: 'Fire hydrant', trash: 'Trash bags', cones: 'Traffic cones', conerow: 'Long row of cones', sawhorse: 'Sawhorse', manhole: 'Open manhole', hose: 'Fire hose',
  puddle: 'Puddle', puddle2: 'Wide puddle', cobbles: 'Cobbles', car: 'Parked car', taxi: 'Taxi', van: 'Delivery van', bus: 'Bus', barrier: 'Road barrier', digger: 'Digger',
  scaffold: 'Scaffolding', banner: 'Street banner', laundry: 'Clothesline', signal: 'Low traffic light', cart: 'Food cart', stall: 'Market stall', crates: 'Fruit crates',
  phone: 'Person on phone', tourists: 'Tour group', dogwalk: 'Dog walker', courier: 'Bike courier', scooter: 'Scooter', sofa: 'Sofa, in transit', glass: 'Pane of glass',
  ladder: 'Ladder', piano: 'Piano', drone: 'Delivery drone', pigeons: 'Pigeons', suitcase: 'Loose suitcase', tuba: 'Tuba', drum: 'Bass drum', balloons: 'Balloon seller',
  duck: 'Inflatable duck', goose: 'Goose', geese: 'Several geese', mime: 'Mime', trolley: 'Shopping cart', donutwheel: 'Very large donut',
};

/** Causes that are not a crash with one particular thing. */
export const CAUSES = { slosh: 'Sloshing', splash: 'Splashes', land: 'Hard landings', gust: 'Wind', wind: 'Wind', drip: 'Drips', rattle: 'Cobbles' };

/** A kind nobody has named yet still gets a decent line on the bill. */
export const nameOf = id => NAMES[id] || CAUSES[id] || id.charAt(0).toUpperCase() + id.slice(1).replace(/[-_]/g, ' ').replace(/\d+$/, '');

/** Said when one thing cost the most. */
const BLAME = {
  slosh: ['Nobody pushed you. That was all wrist.', 'Most of it left quietly, a little at a time.', 'You and the coffee kept disagreeing about when to turn.', 'The mug has a rhythm of its own. You found it, unfortunately.', 'No one thing to blame. We did look.'],
  puddle: ['The puddle got a flat white. You got wet socks.', 'It is mostly coffee now, that puddle.'],
  pigeons: ['Pigeons don’t usually get table service.', 'The pigeons have asked when you’re next on shift.'],
  hydrant: ['That hydrant has been there since 1962. It was not going to move.', 'One of you was full of water and ready for anything.'],
  trash: ['Trash day is Thursday. You were early.', 'The bags have been through worse this week.'],
  cones: ['In fairness, the cones were orange.', 'The cones did everything a cone can do.'],
  conerow: ['There was a gap in the cones. It was at the other end.'],
  sawhorse: ['The sawhorse stood its ground. That’s the whole job.'],
  manhole: ['Someone down the manhole has asked for sugar.', 'Somebody underground is having a better morning than you.'],
  hose: ['You found the only hose on the street with both feet.'],
  car: ['The car was parked. It would like that noted.', 'The car has been there since Tuesday. Today it has company.'],
  taxi: ['The taxi wasn’t even free.', 'That taxi would have got you there in four minutes.'],
  van: ['The van was only stopping for a minute.', 'The van says it was there first, and it was.'],
  bus: ['That was the number 12. There’s another in eight minutes.', 'The bus does stop for people. Not usually like that.'],
  barrier: ['The barrier did the one thing it’s for.'],
  digger: ['The digger was on its lunch break.', 'The hole is for a new café. They’re planning on lids.'],
  scaffold: ['The scaffolding has been temporary for six years.', 'Low bridge, as they say. Scaffolding, as it turned out.'],
  banner: ['The banner said welcome. You took it at its word.'],
  laundry: ['Somebody’s good shirt smells of breakfast now.', 'The washing was nearly dry.'],
  signal: ['The light was green. It was also at head height.'],
  cart: ['The food cart did offer you a napkin.', 'You were third in line there, for a moment.'],
  stall: ['You appear to have bought four mangoes.', 'The stall says you break it, you try it.'],
  crates: ['The oranges are still rolling.', 'Two of your five a day, at least.'],
  phone: ['They never looked up. They’ll read about it later.', 'They typed sorry, to somebody else.'],
  tourists: ['You’re in eleven strangers’ photos, looking determined.', 'The guide has added you to the tour.'],
  dogwalk: ['The dogs thought it was the best thing that has ever happened.', 'One of the dogs is very awake now.'],
  courier: ['The courier was on time. It had to be one of you.'],
  scooter: ['The scooter did ring its bell. In hindsight, at you.'],
  sofa: ['They had just carried that sofa down five floors.', 'The sofa was cream this morning.'],
  glass: ['The glass is fine. Everyone checked the glass.'],
  ladder: ['Under the ladder was bad luck. Into it was worse.'],
  piano: ['That was a C sharp, if you were wondering.', 'The piano was in tune before you arrived.'],
  drone: ['The drone has logged you as delivered.'],
  suitcase: ['The suitcase is off to Lisbon. Some of your coffee is going with it.'],
  tuba: ['The tuba never missed a note. There is coffee in the tuba.'],
  drum: ['You came in right on the beat.'],
  balloons: ['One balloon got away. It can see the customer from up there.'],
  duck: ['The duck is three floors tall. These things still happen.'],
  goose: ['The goose would do it again.', 'Nobody has won an argument with that goose yet.'],
  geese: ['First there was one goose. Then there was a policy of geese.', 'You held out longer than the park did.'],
  mime: ['The mime has been telling everyone about it.', 'The mime’s reaction was excellent.'],
  trolley: ['That cart always did pull to the left.'],
  donutwheel: ['Knocked over by a donut. At least it goes with coffee.'],
};

/** Said about how far it was. [up to this many metres, lines] */
const DISTANCE = [
  [60, ['The customer was still holding the door.', 'The sidewalk outside the café has never been so awake.', 'For the record, it did leave the café full.']],
  [200, ['The customer was still looking for their keys.', 'You can still smell the café from here, so it counts as indoors.', 'One block. The customer heard something and kept walking.']],
  [500, ['The customer stopped to tie a shoelace. You were that close.', 'That’s further than most people would carry an open mug.', 'Somebody back there is still clapping.']],
  [1000, ['You ran past three other cafés. All of them had lids.', 'The customer has ordered a tea somewhere. We won’t bring it up.', 'Somebody saw you go by and has taken up jogging.']],
  [1800, ['The city gets a little loose out here. You may have noticed.', 'The mug has never been this far from home.', 'The customer has started telling people about you.']],
  [3000, ['It was dark by the time you stopped. We left a light on.', 'Nobody at the café believes the number above. Keep this receipt.', 'By then it was an iced coffee anyway.']],
  [1e9, ['We called the customer. They’d like to meet you.', 'You ran out of coffee before the city ran out of streets.', 'The café across town has offered you a job. In deliveries.']],
];

/** The line at the bottom of the receipt. o: { m, seed, top: {id, ml}, total, record, near, beans, crashes } */
export function lastLine(o) {
  const pick = (list, salt) => list[hash32(`${o.seed}:${Math.floor(o.m)}:${salt}`) % list.length], roll = salt => (hash32(`${salt}:${o.seed}:${Math.floor(o.m)}`) % 1000) / 1000;
  if (o.record && o.m > 150 && roll('r') < .4) return pick(['We’ve put this one up by the register, where the lids would go.', 'Your best yet. The mug would like to sit down.', 'New café record. The old one was also you.'], 'rec');
  if (!o.crashes && o.m > 120) return pick(['You didn’t hit a single thing. The coffee left anyway.', 'Not one crash. The coffee simply had other plans.'], 'clean');
  if (o.beans >= 90 && roll('b') < .3) return `${o.beans} beans. You could open your own place. With lids.`;
  if (o.near >= 20 && roll('n') < .3) return `You missed ${o.near} things by very little. We counted.`;
  const blame = BLAME[o.top?.id], weight = o.top ? o.top.ml / Math.max(1, o.total) : 0;
  if (blame && roll('w') < .25 + weight) return pick(blame, 'blame');
  return pick(DISTANCE.find(([m]) => o.m < m)[1], 'far');
}

/** The same for a chapter. o: { n, won, cups, left (metres short), m, seed, top, total } */
const HANDED = [[],
  ['They said thank you, and then, is this all of it?', 'Technically a delivery. We have rung it up as one.', 'There was enough left to prove it was coffee.', 'They have asked whether it comes in large.'],
  ['They took a sip, and looked at the mug, and looked at you.', 'Still hot. Nobody can explain it.', 'They were on the phone. They waved with the other hand.', 'Good carry. The customer has already forgotten it. We have not.'],
  ['You could have put a saucer under it.', 'They asked where the lid was. There was no need for one.', 'It arrived fuller than some that never left the counter.', 'The mug has asked for you by name.']];
const SHORT_OF = ['They looked round, just after. They were sure they had heard something.', 'The customer walked on. The street is still there. So are you.', 'We have made another one. It is on the counter.', 'That one got away. They always take the same street.'];
export function chapterLine(o) {
  const pick = list => list[hash32(`${o.seed}:${Math.floor(o.m)}:${Math.round(o.total)}`) % list.length]; if (o.won) return o.n === 1000 ? 'A thousand cups. They finally asked your name.' : pick(HANDED[o.cups]);
  if (o.left < 40) return `${Math.max(1, Math.ceil(o.left))} m short. You could see the buttons on the coat.`; const blame = BLAME[o.top?.id]; return blame && hash32(`b${o.m}`) % 3 ? pick(blame) : pick(SHORT_OF);
}

/** 1284 → "1,284" */
export const count = n => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ',');
/** 92.4 → "1 min 32 s" */
export function clock(secs) { const s = Math.max(0, Math.round(secs)), m = Math.floor(s / 60); return m ? `${m} min ${s % 60} s` : `${s} s`; }

export const LINES = { BLAME, DISTANCE };

/** Text that is about to become markup. */
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/** 1st, 2nd, 3rd … as far as the board goes. */
export const nth = n => n + (['', 'st', 'nd', 'rd'][n] || 'th');
