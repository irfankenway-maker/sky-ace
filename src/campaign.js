// The story: jets, weapons, maps, missions and every line spoken on the radio.
// Every jet is worth flying: each is best at something and pays for it somewhere else. Price buys variety, not power. scripts/jets.mjs checks that they stay level.
// hull = damage it can take, msl = standard missiles carried, sp = special missiles carried, gun = gun damage, rails = missiles ready at once.
// These multiply the usual figure of 1: push = how hard it speeds up, bleed = speed lost in turns, climb = speed lost going up, slow = how well it turns and hangs on at low speed, gee = strength of a High-G turn,
// cruise = speed with the throttle left alone, lock = how fast it locks, wide = how far off the nose, range = from how far, extra = more targets for special missiles, air and ground = missile damage to each, size = how easy it is to hit, stealth = how often enemies fire at it.
const STOCK = { push: 1, bleed: 1, climb: 1, slow: 1, gee: 1, cruise: 1, lock: 1, wide: 1, range: 1, extra: 0, air: 1, ground: 1, size: 1, stealth: 1, rails: 2 };
export const JETS = {
  f16: { name: 'F-16C', nick: 'Fighting Falcon', cost: 0, about: 'The dogfighter. Light, eager, and still fast after the hardest turn.', pros: ['Keeps its speed in hard turns', 'Picks up speed the quickest', 'Small and hard to hit'], cons: ['Light hull', 'Few special weapons'], speed: 1.04, turn: 1.16, hull: 95, msl: 42, sp: 6, gun: 1.1, push: 1.35, bleed: .5, lock: 1.2, size: .7 },
  f18: { name: 'F/A-18E', nick: 'Super Hornet', cost: 1400, about: 'Slow down and it outturns almost anything.', pros: ['Turns very tightly at low speed', 'Hard to stall', 'Locks on well off the nose'], cons: ['Low top speed', 'Slow to pick up speed'], speed: .94, turn: 1.12, hull: 128, msl: 46, sp: 10, gun: 1.05, push: .8, slow: 2.4, wide: 1.35 },
  a10: { name: 'A-10C', nick: 'Thunderbolt', cost: 2200, about: 'A flying gun with armour around the pilot.', pros: ['The strongest hull', 'Huge gun', 'Hits ground targets harder'], cons: ['The slowest jet', 'Has to get close to lock on'], speed: .82, turn: .92, hull: 150, msl: 40, sp: 14, gun: 1.55, push: .85, ground: 1.35, range: .8 },
  f14: { name: 'F-14D', nick: 'Tomcat', cost: 3000, about: 'Strikes first, from across the map, and at speed.', pros: ['Locks on from the furthest away', 'Special missiles take one more target', 'High top speed'], cons: ['Loses speed in hard turns', 'Big and easy to hit'], speed: 1.16, turn: .98, hull: 132, msl: 46, sp: 10, gun: 1, push: 1.1, bleed: 1.3, range: 1.4, extra: 1, size: 1.2 },
  f15: { name: 'F-15C', nick: 'Eagle', cost: 3800, about: 'Built only to beat other aircraft.', pros: ['The fastest jet, even climbing', 'Missiles hit aircraft harder', 'Carries the most missiles'], cons: ['Weak against ground targets', 'Enemies spot it early'], speed: 1.2, turn: 1.06, hull: 128, msl: 60, sp: 8, gun: 1.2, push: 1.15, climb: .4, air: 1.3, ground: .8, stealth: 1.2 },
  su35: { name: 'Su-35S', nick: 'Flanker', cost: 4600, about: 'Heavy on missiles, and tight enough to use them.', pros: ['Three missiles ready at once', 'Tight turns'], cons: ['Loses speed in hard turns', 'Enemies spot it early'], speed: 1.06, turn: 1.18, hull: 118, msl: 52, sp: 9, gun: 1.15, bleed: 1.35, rails: 3, stealth: 1.25 },
  su37: { name: 'Su-37', nick: 'Terminator', cost: 6000, about: 'Canards and swivelling nozzles. It can point anywhere.', pros: ['Nothing turns tighter', 'Fierce High-G turns', 'Strong gun'], cons: ['Light hull', 'Loses speed in hard turns'], speed: 1.02, turn: 1.34, hull: 112, msl: 44, sp: 8, gun: 1.5, bleed: 1.2, gee: 1.6 },
  f35: { name: 'F-35A', nick: 'Lightning II', cost: 6800, about: 'Sees everything and is hardly ever seen.', pros: ['Enemies rarely get a shot off', 'Locks on far to either side', 'Carries many special weapons'], cons: ['Few standard missiles', 'Not quick'], speed: .96, turn: 1.03, hull: 118, msl: 36, sp: 14, gun: .9, wide: 1.6, lock: 1.25, stealth: .5 },
  f22: { name: 'F-22A', nick: 'Raptor', cost: 7500, about: 'Quiet, fast and agile, but it cannot stay long.', pros: ['Enemies rarely get a shot off', 'Cruises fast by itself', 'Agile at any speed'], cons: ['Few missiles of either kind', 'Costs the most'], speed: 1.14, turn: 1.2, hull: 120, msl: 34, sp: 5, gun: 1.15, cruise: 1.18, stealth: .6 },
};
for (const k in JETS) JETS[k] = { ...STOCK, ...JETS[k] };
// Special weapons. n = targets at once, on = what they can hit, view = how far off the nose they can see (default .62), kind = how they fly (default: a missile).
export const WEAPONS = {
  amraam: { name: 'AIM-120', nick: 'AMRAAM', cost: 0, about: 'Two missiles at two targets, from further away.', dmg: 90, n: 2, on: 'any', range: 1900, speed: 520, turn: 3.6, reload: 6, sp: 1 },
  aim9x: { name: 'AIM-9X', nick: 'Sidewinder', cost: 1200, about: 'Launch it at an aircraft beside you and it still turns in. Hard to dodge.', dmg: 125, n: 1, on: 'air', view: 1.65, range: 900, speed: 500, turn: 7, reload: 3.2, sp: 1.8, sure: .35 },
  hydra: { name: 'Hydra 70', nick: 'Rocket pods', cost: 1300, about: 'Fourteen rockets straight ahead. No lock needed, so aim with your nose.', kind: 'rocket', dmg: 42, n: 14, on: 'any', range: 1000, reload: 5, splash: 42, sp: 1.6 },
  maverick: { name: 'AGM-65', nick: 'Maverick', cost: 1500, about: 'Heavy warhead for ground targets and ships. Wide blast.', dmg: 260, n: 1, on: 'ground', range: 1800, speed: 430, turn: 3.2, reload: 4.5, splash: 110, sp: 1.2 },
  jdam: { name: 'GBU-31', nick: 'Guided bomb', cost: 1900, about: 'Fly close and drop it. The biggest blast you can carry.', kind: 'bomb', dmg: 460, n: 1, on: 'ground', view: .95, range: 950, speed: 270, turn: 2.6, reload: 5, splash: 210, sp: 1 },
  brimstone: { name: 'Brimstone', nick: 'Tank hunters', cost: 2400, about: 'Four small missiles at four ground targets.', dmg: 115, n: 4, on: 'ground', range: 1700, speed: 470, turn: 3.4, reload: 7.5, splash: 30, sp: 1 },
  phoenix: { name: 'AIM-54', nick: 'Phoenix', cost: 2600, about: 'Four long-range missiles at four aircraft.', dmg: 100, n: 4, on: 'air', range: 2800, speed: 620, turn: 3.2, reload: 9, sp: .7 },
  cluster: { name: 'CBU-105', nick: 'Cluster bomb', cost: 2900, about: 'Opens above the target and covers the ground with small bombs.', kind: 'bomb', dmg: 95, n: 1, on: 'ground', view: .95, range: 950, speed: 270, turn: 2.6, reload: 6.5, spread: 11, sp: .9 },
  harpoon: { name: 'AGM-84', nick: 'Harpoon', cost: 3200, about: 'Skims the waves and sinks a frigate in one hit.', dmg: 330, n: 1, on: 'ground', range: 2600, speed: 400, turn: 2.8, reload: 6, splash: 60, sea: 1.8, skim: true, sp: .9 },
  r37: { name: 'R-37M', nick: 'Long spear', cost: 3600, about: 'One huge, very fast missile for bombers and aces, from across the map.', dmg: 380, n: 1, on: 'air', view: .4, range: 3400, speed: 860, turn: 3, reload: 8, sp: .7, sure: .5 },
  laser: { name: 'Laser pod', nick: 'HEL-60', cost: 5200, about: 'A burning beam for two and a half seconds. Keep it on the target.', kind: 'laser', dmg: 190, n: 1, on: 'any', range: 1300, reload: 10, sp: .7 },
};
// How hard the enemy fights. react = seconds between enemy choices, hunt = how many come for you at once, evade = how often they shake off a missile, foes = enemy missiles in the air at once.
export const LEVELS = {
  // Free Play: weapons and boost never run out, there is no clock, and nothing can bring you down.
  free: { name: 'Free Play', about: 'Endless weapons, no clock, and nothing can bring you down.', free: true, hp: .5, hurt: .12, fire: .5, aim: .55, hunt: -1, evade: 0, foes: 1, seek: .75, extra: 0, wing: 1.2, heal: 6, lock: .35, time: 1, pay: 1 },
  easy: { name: 'Cadet', about: 'A gentle flight.', hp: 1, hurt: 1, fire: 1, aim: 1, hunt: 0, evade: 0, foes: 1, seek: 1.12, extra: 0, wing: 1, heal: 1, lock: 1, time: 1, pay: .8 },
  normal: { name: 'Fighter pilot', about: 'They dodge, hunt in packs and hit hard.', hp: 1.2, hurt: 1.2, fire: 1.2, aim: 1.4, hunt: 1, evade: .28, foes: 2, seek: 1.24, extra: 1, wing: .55, heal: .6, lock: 1.3, time: 1, pay: 1 },
  ace: { name: 'Ace', about: 'For pilots who never fly straight. Pays half as much again.', hp: 1.4, hurt: 1.35, fire: 1.35, aim: 1.7, hunt: 2, evade: .38, foes: 3, seek: 1.4, extra: 2, wing: .4, heal: .3, lock: 1.5, time: .9, pay: 1.5 },
};
// Permanent upgrades, bought once and kept in every mode. Five levels each.
export const SHOP = {
  hull: { name: 'Armour', about: 'More hull on every jet.', step: '+8% hull', base: 500 },
  dmg: { name: 'Warheads', about: 'Missiles hit harder.', step: '+7% missile damage', base: 600 },
  gun: { name: 'Gun barrels', about: 'Guns hit harder.', step: '+10% gun damage', base: 400 },
  wing: { name: 'Wingman training', about: 'Rook, Juno and Brick hit harder.', step: '+12% wingman damage', base: 500 },
  pay: { name: 'Better contract', about: 'Every flight pays more.', step: '+10% credits', base: 700 },
  start: { name: 'Head start', about: 'Pick upgrades before a run begins.', step: '+1 upgrade at the start of a run', base: 1500, max: 3 },
  life: { name: 'Second chance', about: 'Survive being shot down once in each run.', step: 'One extra life per run', base: 4000, max: 1 },
};
export const shopMax = (k) => SHOP[k].max || 5, shopCost = (k) => Math.round(SHOP[k].base * 1.7 ** (save.shop[k] || 0) / 50) * 50;
// Upgrades found during a run. Each can be taken up to `max` times. rare = shows up less often.
export const BOONS = {
  twin: { name: 'Twin rails', about: 'Each missile button press launches two missiles.', max: 1, rare: true },
  loader: { name: 'Fast loader', about: 'Missiles reload 25% faster.', max: 3 },
  warhead: { name: 'Heavy warheads', about: 'Missiles do 25% more damage.', max: 3 },
  frag: { name: 'Fragmentation', about: 'Missile hits also damage enemies close by.', max: 2 },
  chain: { name: 'Chain reaction', about: 'Destroyed enemies explode and hurt others near them.', max: 2, rare: true },
  barrel: { name: 'Hot barrels', about: 'Guns do 40% more damage.', max: 3 },
  reach: { name: 'Long barrels', about: 'Guns open fire from 35% further away.', max: 2 },
  lock: { name: 'Sharp seeker', about: 'Lock on twice as fast, and from wider angles.', max: 2 },
  range: { name: 'Long eyes', about: 'Missiles lock from 30% further away.', max: 2 },
  plate: { name: 'Extra plating', about: '25% more hull, and repairs it now.', max: 3 },
  medic: { name: 'Field repairs', about: 'Each kill repairs 4% of your hull.', max: 3 },
  flares: { name: 'Auto flares', about: 'Throws off one enemy missile every 18 seconds.', max: 2 },
  burner: { name: 'Big burner', about: 'The jet speeds up harder, and the boost meter lasts longer.', max: 2 },
  agile: { name: 'Thrust vectoring', about: 'Turn 15% tighter.', max: 2 },
  special: { name: 'Extra pylons', about: 'Carry 50% more special missiles, refilled now.', max: 2 },
  salvo: { name: 'Wide salvo', about: 'Special missiles hit two more targets.', max: 1, rare: true },
  pack: { name: 'Wolf pack', about: 'Your wingmen do 40% more damage.', max: 3 },
  foxes: { name: 'Fox two, fox two', about: 'Your wingmen launch missiles twice as often.', max: 1, rare: true },
  streak: { name: 'Killing streak', about: 'Each kill in a row adds 8% damage, up to 40%.', max: 1, rare: true },
  low: { name: 'Nap of the earth', about: 'Take 35% less damage while flying low.', max: 1 },
  bounty: { name: 'Bounty', about: 'Earn 30% more credits this run.', max: 2 },
};

const O = 'Sable', R = 'Rook', J = 'Juno', B = 'Brick', M = 'Magpie';
export const WHO = { [O]: 'Control', [R]: 'Halcyon 1', [J]: 'Halcyon 3', [B]: 'Halcyon 4', [M]: 'Orchard 1' };
// Waves: { air:[types], sites:[types], tgt:[types that must go down], say:[[who, line], ...] }. A wave starts when the last one is cleared.
export const MISSIONS = [
  {
    id: 'm1', title: 'Red River', map: 'canyon', palette: 5, time: 240, brief: 'A private air force called Orchard has crossed the border at sunrise. Clear their MiGs out of the canyon, then stop the tanks on the river road.',
    open: [[O, 'Halcyon flight, Sable. Orchard fighters in the canyon. You\'re cleared to engage.'], [R, 'Copy, Sable. Comet, you\'ve got the lead today. Give the orders, we\'ll follow.']],
    waves: [
      { air: ['mig21', 'mig21', 'mig21'], say: [[J, 'MiG twenty-ones, dead ahead! They\'re old, but they bite.']] },
      { sites: ['tank', 'tank', 'tank', 'tank', 'flak'], air: ['mig21', 'mig21'], tgt: ['tank'], say: [[B, 'Tanks on the river road. Leave some for me, will you?']] },
      { air: ['mig29', 'mig21', 'mig21', 'mig21'], say: [[O, 'More fighters. One of them\'s a Fulcrum, and it\'s carrying missiles.']] },
    ],
    win: [[R, 'Canyon\'s clear. Not bad. Not bad at all.'], [O, 'Halcyon, Orchard ships are moving along the coast. Come home and refuel.']],
  },
  {
    id: 'm2', title: 'Glass Water', map: 'islands', palette: 1, time: 270, brief: 'Orchard frigates are hiding between the islands, guided by radar stations on the shore. Sink the ships and knock out the radars.',
    open: [[O, 'Two radar stations and a group of frigates. Take them all out.'], [J, 'Pretty place. Shame about the guns.']],
    waves: [
      { sites: ['radar', 'radar', 'ship', 'flak'], air: ['mig21', 'mig21'], tgt: ['radar', 'ship'], say: [[B, 'I see a frigate. That\'s a lot of paint to scratch.']] },
      { sites: ['ship', 'ship', 'flak'], air: ['mig29', 'mig21', 'mig21'], tgt: ['ship'], say: [[O, 'Radars are blind! Two more ships, further out.']] },
    ],
    win: [[J, 'And they\'re swimming home! Beautiful shooting!'], [O, 'Strange. Their pilots fly like ours. Somebody trained them well.']],
  },
  {
    id: 'n1', title: 'Harvest', map: 'farm', palette: 8, time: 250, brief: 'Orchard has hidden missile launchers among the fields and villages of the Green Belt. Find them before the sun goes down, and mind the wind turbines.',
    open: [[O, 'Missile sites are active! Take out the launchers!']],
    waves: [
      { sites: ['sam', 'radar', 'flak'], air: ['mig21', 'mig21'], tgt: ['sam', 'radar'] },
      { sites: ['sam', 'sam', 'tank', 'tank'], air: ['mig29', 'mig21'], tgt: ['sam'] },
    ],
    win: [[O, 'Air defences are down. Nicely done.']],
  },
  {
    id: 'm3', title: 'White Teeth', map: 'ice', palette: 2, time: 240, brief: 'Bear bombers are crossing the frozen sea towards the mountains and Meridian City. Stop them before the clock runs out. Fulcrums and Flankers are flying escort.',
    open: [[O, 'Heavy bombers, heading for Meridian City. If they clear the mountains, we can\'t stop them.'], [R, 'The escorts carry missiles. When you hear that warning, turn hard, and don\'t stop turning.']],
    waves: [
      { air: ['tu95', 'tu95', 'mig29', 'mig21'], tgt: ['tu95'], say: [[J, 'Those propellers are louder than you, Brick!']] },
      { air: ['tu95', 'tu95', 'tu95', 'su27', 'mig29'], tgt: ['tu95'], say: [[M, 'You climb too early, Comet. I taught you better than that.'], [R, 'That voice... no. That\'s not possible.']] },
    ],
    win: [[O, 'Bombers down. The city\'s safe tonight.'], [J, 'Um... is nobody going to talk about the voice?'], [R, 'Magpie taught half of us to fly. She went missing nine years ago.']],
  },
  {
    id: 'n2', title: 'Dust', map: 'desert', palette: 6, time: 250, brief: 'Orchard armour is crossing the desert at high noon to take the oil field. Stop the column between the dunes and the pyramids.',
    open: [[O, 'Armour on the ground. Break the column!']],
    waves: [
      { sites: ['tank', 'tank', 'tank', 'tank', 'flak'], air: ['mig29', 'mig21'], tgt: ['tank'] },
      { sites: ['tank', 'tank', 'tank', 'tank', 'sam'], air: ['mig29', 'mig29'], tgt: ['tank', 'sam'] },
    ],
    win: [[B, 'Scrap metal. Lovely.']],
  },
  {
    id: 'n3', title: 'Old Bridges', map: 'town', palette: 7, time: 250, brief: 'Bombers are using a thunderstorm to reach the old river city. Keep them away from the rooftops.',
    open: [[O, 'Bombers inbound! Don\'t let them through!']],
    waves: [
      { air: ['tu95', 'tu95', 'mig29', 'mig21'], tgt: ['tu95'] },
      { air: ['tu95', 'tu95', 'tu95', 'su27', 'mig29'], tgt: ['tu95'] },
    ],
    win: [[O, 'All bombers down! The city thanks you.']],
  },
  {
    id: 'm4', title: 'Low Light', map: 'night', palette: 3, time: 270, brief: 'Missile launchers in the canyon are keeping our aircraft out of the sky. Go in at night, use the river as your road, and destroy them all.',
    open: [[O, 'Missile sites on the canyon floor. Stay low, and the rim will hide you.'], [R, 'Magpie wrote the book on night flying. She\'ll be expecting us.']],
    waves: [
      { sites: ['sam', 'sam', 'tank', 'tank'], air: ['mig21', 'mig21'], tgt: ['sam'], say: [[J, 'I can see the launch lights. Straight down the river.']] },
      { sites: ['sam', 'sam', 'radar', 'flak'], air: ['mig29', 'mig21'], tgt: ['sam', 'radar'], say: [[M, 'Lower, Comet. The rock is your friend.']] },
      { sites: ['sam', 'tank', 'tank', 'tank'], air: ['mig29', 'mig29'], tgt: ['sam', 'tank'], say: [[J, 'Did she just... give you advice?'], [R, 'Last group. Focus.']] },
    ],
    win: [[O, 'All launchers destroyed! The way north is open.'], [M, 'Good. Now come up here... and show me.']],
  },
  {
    id: 'm5', title: 'The Teacher', map: 'islands', palette: 5, time: 260, brief: 'Magpie is waiting above the islands at sunrise with her best pilots. She knows how you fly, because she taught you. Shoot her down.',
    open: [[M, 'Halcyon flight. Same rules as always. Last one flying buys the coffee.'], [R, 'She\'s not on our side any more, Comet. Remember that.']],
    waves: [
      { air: ['su27', 'mig29', 'mig29'], say: [[J, 'Three on us! The black one\'s... just watching.']] },
      { air: ['su27', 'su27', 'mig29'], say: [[M, 'Better. You\'ve stopped flying in straight lines.']] },
      { air: ['su57'], say: [[M, 'My turn.'], [R, 'She\'s all yours, Comet. Call us in if you need us.']] },
    ],
    win: [[M, 'There it is. That\'s the turn I could never teach.'], [R, 'I see a parachute! She made it out.'], [O, 'Halcyon... something enormous just lifted out of the bay.']],
  },
  {
    id: 'm6', title: 'Leviathan', map: 'city', palette: 4, time: 300, brief: 'The Orchard mothership is over Meridian City. Break its four engines, then hit the core. This is their whole fleet, and this is the last flight.',
    open: [[O, 'All aircraft, Leviathan is over the bay! Break the four engines, and the core will open!'], [J, 'It\'s the size of my home town...'], [R, 'Then you know your way around. Comet, lead us in!']],
    waves: [
      { boss: true, air: ['mig29', 'mig29', 'su27'], say: [[B, 'Engines first! Watch those turrets!']] },
    ],
    core: [[O, 'All four engines are gone! The core is open! Hit it now!'], [J, 'Go, Comet, go! Go!']],
    win: [[J, 'It\'s going down! It\'s going down in the bay!'], [O, 'Orchard aircraft are turning for home. It\'s over, Halcyon. It\'s over.'], [R, 'Comet, this is Rook. First coffee\'s on me.']],
  },
];
// ---------------------------------------------------------------- the Long War: a run of random sorties
export const RUN_LEN = 7;
export const PLACE = { canyon: 'Canyon', islands: 'Islands', farm: 'Farmland', desert: 'Desert', lakes: 'Autumn lakes', ice: 'Frozen sea', night: 'Canyon', city: 'Meridian City', town: 'Old river city', gulf: 'Desert coast city' };
export const TIMES = ['sunset', 'clear day', 'cold morning', 'moonlight', 'dusk', 'sunrise', 'high noon', 'storm', 'golden hour', 'northern lights'];   // same order as SKIES in sky.js
const HOURS = { canyon: [0, 1, 3, 4, 8], islands: [0, 1, 3, 5, 7], farm: [1, 3, 5, 7, 8], desert: [0, 3, 5, 6, 8], lakes: [1, 2, 5, 7, 8, 9], ice: [1, 2, 7, 9], city: [1, 3, 4, 7, 8], town: [1, 3, 5, 7, 8], gulf: [0, 3, 4, 5, 6] };
const KINDS = {
  dogfight: { name: 'Dogfight', about: 'Shoot down every fighter.', maps: ['canyon', 'islands', 'farm', 'desert', 'lakes', 'ice', 'city', 'town', 'gulf'], say: [[O, 'Enemy fighters in your area. Clear the sky.']], win: [[R, 'Sky\'s ours. Good work.']],
    waves: (l) => [{ air: fighters(3 + (l > 1), l) }, { air: fighters(3 + (l > 2) + (l > 4), l + 1) }] },
  armour: { name: 'Tank column', about: 'Destroy the tanks and their cover.', maps: ['canyon', 'farm', 'desert', 'lakes', 'ice'], say: [[O, 'Armour on the ground. Break the column!']], win: [[B, 'Scrap metal. Lovely.']],
    waves: (l) => [{ sites: rep('tank', 4 + (l > 2)).concat(rep('flak', 1 + (l > 3))), air: fighters(1 + (l > 1), l), tgt: ['tank'] }, { sites: rep('tank', 4 + (l > 3)).concat(l > 1 ? ['sam'] : ['flak']), air: fighters(2, l), tgt: ['tank', 'sam'] }] },
  defences: { name: 'Air defences', about: 'Knock out missile sites and radars.', maps: ['canyon', 'farm', 'desert', 'islands', 'lakes', 'ice'], say: [[O, 'Missile sites are active! Take out the launchers!']], win: [[O, 'Air defences are down. Nicely done.']],
    waves: (l) => [{ sites: ['sam', 'radar', 'flak'].concat(l > 3 ? ['sam'] : []), air: fighters(2, l), tgt: ['sam', 'radar'] }, { sites: ['sam', 'sam', 'flak'].concat(l > 2 ? ['radar'] : []), air: fighters(1 + (l > 2), l + 1), tgt: ['sam', 'radar'] }] },
  convoy: { name: 'Ship hunt', about: 'Sink the frigates.', maps: ['islands', 'city', 'gulf'], say: [[O, 'Frigates in the water. Sink them.']], win: [[J, 'Nothing left but bubbles!']],
    waves: (l) => [{ sites: rep('ship', 2), air: fighters(2, l), tgt: ['ship'] }, { sites: rep('ship', 2 + (l > 3)), air: fighters(2 + (l > 2), l), tgt: ['ship'] }] },
  bombers: { name: 'Bomber raid', about: 'Stop the bombers in time.', maps: ['town', 'gulf', 'city', 'farm', 'ice', 'lakes'], say: [[O, 'Bombers inbound! Don\'t let them through!']], win: [[O, 'All bombers down! The city thanks you.']],
    waves: (l) => [{ air: rep('tu95', 2).concat(fighters(1 + (l > 1), l)), tgt: ['tu95'] }, { air: rep('tu95', 2 + (l > 2)).concat(fighters(2, l)), tgt: ['tu95'] }] },
  ace: { name: 'Ace duel', about: 'An Orchard ace and escorts. Pays double.', maps: ['ice', 'desert', 'islands', 'lakes', 'canyon', 'town', 'gulf'], from: 3, pay: 2, say: [[O, 'Be careful. That one\'s got a lot of kills painted on the nose.']], win: [[R, 'You just beat an ace, Comet!']],
    waves: (l) => [{ air: fighters(3, l) }, { air: ['su57'].concat(fighters(l > 4 ? 2 : 1, l)), tgt: ['su57'] }] },
};
function rep(t, n) { return Array(n).fill(t); }
function fighters(n, l) { return Array.from({ length: n }, () => { const r = Math.random() * 3 + l; return r > 5.6 ? 'su27' : r > 2.8 ? 'mig29' : 'mig21'; }); }
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
export function sortie(kind, map, step, hour) {
  const K = KINDS[kind]; hour ??= HOURS[map][(Math.random() * HOURS[map].length) | 0]; return { id: 'run', title: K.name, place: `${PLACE[map]}, ${TIMES[hour]}`, map, palette: hour, time: 230 + step * 8, brief: K.about, pay: K.pay || 1, level: step, open: K.say, waves: K.waves(step), win: K.win };
}
export const finale = (step) => ({ ...MISSIONS.at(-1), id: 'run', place: 'Meridian City, dusk', level: step, pay: 3, brief: 'The Orchard mothership. Win this and you win the war.' });
export function routes(step, seen = []) {   // three sorties over three different places at different times, away from the last few places flown
  if (step >= RUN_LEN - 1) return [finale(step)];
  const kinds = shuffle(Object.keys(KINDS).filter((k) => step >= (KINDS[k].from || 0))).slice(0, 3), used = new Set(), times = new Set();
  return kinds.map((k) => { const maps = shuffle([...KINDS[k].maps]), m = maps.find((x) => !used.has(x) && !seen.includes(x)) || maps.find((x) => !used.has(x)) || maps[0]; used.add(m); const h = shuffle([...HOURS[m]]), hour = h.find((x) => !times.has(x)) ?? h[0]; times.add(hour); return sortie(k, m, step, hour); });
}
export function draw(have, n = 3) {   // three different upgrades that are not maxed out yet
  const pool = Object.keys(BOONS).filter((k) => (have[k] || 0) < BOONS[k].max), out = [];
  while (out.length < n && pool.length) { const w = pool.map((k) => (BOONS[k].rare ? .4 : 1)); let r = Math.random() * w.reduce((a, b) => a + b, 0), i = 0; while ((r -= w[i]) > 0 && i < pool.length - 1) i++; out.push(pool.splice(i, 1)[0]); } return out;
}
// Everything permanent and everything picked up in this run, turned into plain numbers for the game.
export function mods(run) {
  const s = (k) => save.shop[k] || 0, b = (k) => run?.boons[k] || 0;
  return { hull: (1 + .08 * s('hull')) * (1 + .25 * b('plate')), dmg: (1 + .07 * s('dmg')) * (1 + .25 * b('warhead')), gun: (1 + .1 * s('gun')) * (1 + .4 * b('barrel')), wing: (1 + .12 * s('wing')) * (1 + .4 * b('pack')), pay: (1 + .1 * s('pay')) * (1 + .3 * b('bounty')),
    twin: b('twin'), load: .75 ** b('loader'), frag: b('frag'), chain: b('chain'), reach: 1 + .35 * b('reach'), lock: 2 ** b('lock'), wide: 1 + .25 * b('lock'), range: 1 + .3 * b('range'), medic: .04 * b('medic'), flares: b('flares'), burner: 1 + .5 * b('burner'), turn: 1 + .15 * b('agile'), sp: 1 + .5 * b('special'), salvo: 2 * b('salvo'), foxes: b('foxes') ? .5 : 1, streak: b('streak'), low: b('low') };
}

// Orders you can give. id, button label, what the squadron answers.
export const ORDERS = [
  { id: 'attack', name: 'Attack my target', ack: [[R, 'Copy! Going for your target.'], [J, 'On it, Comet!'], [B, 'With you. Engaging!']] },
  { id: 'split', name: 'Pick your own targets', ack: [[R, 'Splitting up. Good hunting.'], [J, 'Finally! Mine, mine, mine!'], [B, 'I\'ll find something big.']] },
  { id: 'cover', name: 'Cover me', ack: [[R, 'I\'ve got your back.'], [J, 'Watching your tail, Comet!'], [B, 'Nobody gets past me.']] },
  { id: 'form', name: 'Form up on me', ack: [[R, 'Forming up on your wing.'], [J, 'Back in formation!'], [B, 'Tucked in, right behind you.']] },
];
// Short calls used in any mission. One of each list is picked at random.
export const CALLS = {
  kill: [[J, 'Nice kill!'], [R, 'Good hit! Next!'], [O, 'Target destroyed!'], [J, 'Ooh, that one felt it!'], [R, 'Clean shooting, Comet!'], [J, 'Splash one!'], [B, 'Boom! Lovely.']],
  streak: [[J, 'Hey! Leave some for the rest of us!'], [R, 'Now that\'s flying!'], [B, 'Somebody stop Comet! Actually... don\'t.']],
  fox: [[R, 'Fox two!'], [J, 'Fox two, fox two!'], [B, 'Missile away!']],
  wing: [[R, 'Splash one for Rook!'], [J, 'Got one! Did you see that?!'], [B, 'That\'s one less.']],
  missile: [[O, 'Missile! Break, break!'], [R, 'Missile on you, Comet! Turn! Turn!'], [J, 'Missile, missile! Get out of there!']],
  sam: [[O, 'Missile launch, from the ground!'], [B, 'Missile coming up from the ground!']],
  dodge: [[J, 'It missed! Oh... that was way too close!'], [R, 'Good break!']],
  saved: [[R, 'Flares out! You\'re clear.'], [J, 'That missile\'s mine! You\'re welcome!'], [B, 'Pulled it off you! Keep going!']],
  low: [[R, 'You\'re hit bad, Comet! Get clear!'], [O, 'Comet, your hull\'s failing! Pull back!']],
  stall: [[O, 'You\'re stalling! Nose down, full power!'], [R, 'Too slow, Comet! Nose down!']],
  time: [[O, 'Thirty seconds, Halcyon!']],
  again: [[R, 'Comet\'s still flying! How are you still flying?!']],
  down: [[R, 'Comet is down. I repeat... Comet is down.'], [J, 'No, no, no... Comet!']],
  late: [[O, 'They\'re through. We... we lost them.']],
};
export const lineKey = (who, text) => { let h = 5381; for (const c of who + text) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0; return who.toLowerCase() + '-' + h.toString(36); };
export function allLines() { const out = []; const add = (l) => l?.forEach((x) => out.push(x)); for (const m of MISSIONS) { add(m.open); m.waves.forEach((w) => add(w.say)); add(m.core); add(m.win); } for (const k of Object.values(KINDS)) { add(k.say); add(k.win); } ORDERS.forEach((o) => add(o.ack)); Object.values(CALLS).forEach(add); return out; }

// ---------------------------------------------------------------- save game
// Free Play keeps its own save beside the pilot's, so nothing done in one ever touches the other.
const store = globalThis.localStorage, KEYS = { pilot: 'sky-ace-save', free: 'sky-ace-free' }, MODE = 'sky-ace-mode';
export const mode = { free: store?.getItem(MODE) === 'free' };
const OLD = { kestrel: 'f16', swift: 'f18', bastion: 'a10', nightjar: 'f22', dagger: 'amraam', swarm: 'phoenix', lance: 'maverick' }, up = (k) => OLD[k] || k;   // jets and missiles bought in version 2 become their nearest real aircraft
function read() {
  let x = {}; try { x = JSON.parse(store?.getItem(mode.free ? KEYS.free : KEYS.pilot) || '{}'); } catch {}
  const s = Object.assign({ credits: 0, jets: ['f16'], weapons: ['amraam'], jet: 'f16', weapon: 'amraam', stage: 0, best: {}, rank: {}, flown: false, shop: {}, run: null, wars: 0, far: 0, paint: {} }, x);
  if (mode.free) return Object.assign(s, { jets: Object.keys(JETS), weapons: Object.keys(WEAPONS), shop: Object.fromEntries(Object.keys(SHOP).map((k) => [k, shopMax(k)])), stage: MISSIONS.length, flown: true, lands: 1 });
  if (!s.lands) { s.stage = [0, 1, 3, 6, 7, 8, 9][s.stage] ?? s.stage; s.lands = 1; }   // three missions joined the story in 3.4: keep everything that was open
  s.jets = [...new Set(s.jets.map(up))]; s.weapons = [...new Set(s.weapons.map(up))]; s.jet = up(s.jet); s.weapon = up(s.weapon); return s;
}
export const save = read();
export const persist = () => store?.setItem(mode.free ? KEYS.free : KEYS.pilot, JSON.stringify(save));
export function setFree(on) { persist(); mode.free = on; store?.setItem(MODE, on ? 'free' : 'pilot'); for (const k of Object.keys(save)) delete save[k]; Object.assign(save, read()); }
