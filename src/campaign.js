// The story: jets, weapons, maps, missions and every line spoken on the radio.
// Every jet is worth flying: each is best at something and pays for it somewhere else. Price buys variety, not power. scripts/jets.mjs checks that they stay level.
// hull = damage it can take, msl = standard missiles carried, sp = special missiles carried, gun = gun damage, rails = missiles ready at once.
// These multiply the usual figure of 1: push = how hard it speeds up, bleed = speed lost in turns, climb = speed lost going up, slow = how well it turns and hangs on at low speed, gee = strength of a High-G turn,
// cruise = speed with the throttle left alone, lock = how fast it locks, wide = how far off the nose, range = from how far, extra = more targets for special missiles, air and ground = missile damage to each, size = how easy it is to hit, stealth = how often enemies fire at it.
const STOCK = { push: 1, bleed: 1, climb: 1, slow: 1, gee: 1, cruise: 1, lock: 1, wide: 1, range: 1, extra: 0, air: 1, ground: 1, size: 1, stealth: 1, rails: 2 };
export const JETS = {
  f16: { name: 'F-16C', nick: 'Fighting Falcon', cost: 0, about: 'The dogfighter. Light, eager, and still fast after the hardest turn. Best at short and medium range.', pros: ['Keeps its speed in hard turns', 'Picks up speed the quickest', 'Small and hard to hit'], cons: ['Light hull', 'Few special weapons'], speed: 1.04, turn: 1.16, hull: 95, msl: 42, sp: 6, gun: 1.1, push: 1.35, bleed: .5, lock: 1.2, size: .7 },
  f18: { name: 'F/A-18E', nick: 'Super Hornet', cost: 1400, about: 'Slow down and it outturns almost anything. Best at short range.', pros: ['Turns very tightly at low speed', 'Hard to stall', 'Locks on well off the nose'], cons: ['Low top speed', 'Slow to pick up speed'], speed: .94, turn: 1.12, hull: 128, msl: 46, sp: 10, gun: 1.05, push: .8, slow: 2.4, wide: 1.35 },
  a10: { name: 'A-10C', nick: 'Thunderbolt', cost: 2200, about: 'A flying gun with armour around the pilot. Best up close, and low.', pros: ['The strongest hull', 'Huge gun', 'Hits ground targets harder'], cons: ['The slowest jet', 'Has to get close to lock on'], speed: .82, turn: .92, hull: 150, msl: 40, sp: 14, gun: 1.55, push: .85, ground: 1.35, range: .8 },
  f14: { name: 'F-14D', nick: 'Tomcat', cost: 3000, about: 'Strikes first, from across the map, and at speed. Best at long range.', pros: ['Locks on from the furthest away', 'Special missiles take one more target', 'High top speed'], cons: ['Loses speed in hard turns', 'Big and easy to hit'], speed: 1.16, turn: .98, hull: 132, msl: 46, sp: 10, gun: 1, push: 1.1, bleed: 1.3, range: 1.4, extra: 1, size: 1.2 },
  f15: { name: 'F-15C', nick: 'Eagle', cost: 3800, about: 'Built only to beat other aircraft. Best at medium and long range.', pros: ['The fastest jet, even climbing', 'Missiles hit aircraft harder', 'Carries the most missiles'], cons: ['Weak against ground targets', 'Enemies spot it early'], speed: 1.2, turn: 1.06, hull: 128, msl: 60, sp: 8, gun: 1.2, push: 1.15, climb: .4, air: 1.3, ground: .8, stealth: 1.2 },
  su35: { name: 'Su-35S', nick: 'Flanker', cost: 4600, about: 'Heavy on missiles, and tight enough to use them. Best at medium range.', pros: ['Three missiles ready at once', 'Tight turns'], cons: ['Loses speed in hard turns', 'Enemies spot it early'], speed: 1.06, turn: 1.18, hull: 118, msl: 52, sp: 9, gun: 1.15, bleed: 1.35, rails: 3, stealth: 1.25 },
  su37: { name: 'Su-37', nick: 'Terminator', cost: 6000, about: 'Canards and swivelling nozzles. It can point anywhere. Best at short range.', pros: ['Nothing turns tighter', 'Fierce High-G turns', 'Strong gun'], cons: ['Light hull', 'Loses speed in hard turns'], speed: 1.02, turn: 1.34, hull: 112, msl: 44, sp: 8, gun: 1.5, bleed: 1.2, gee: 1.6 },
  f35: { name: 'F-35A', nick: 'Lightning II', cost: 6800, about: 'Sees everything and is hardly ever seen. Best at medium and long range.', pros: ['Enemies rarely get a shot off', 'Locks on far to either side', 'Carries many special weapons'], cons: ['Few standard missiles', 'Not quick'], speed: .96, turn: 1.03, hull: 118, msl: 36, sp: 14, gun: .9, wide: 1.6, lock: 1.25, stealth: .5 },
  f22: { name: 'F-22A', nick: 'Raptor', cost: 7500, about: 'Quiet, fast and agile, but it cannot stay long. Good at every range.', pros: ['Enemies rarely get a shot off', 'Cruises fast by itself', 'Agile at any speed'], cons: ['Few missiles of either kind', 'Costs the most'], speed: 1.14, turn: 1.2, hull: 120, msl: 34, sp: 5, gun: 1.15, cruise: 1.18, stealth: .6 },
};
for (const k in JETS) JETS[k] = { ...STOCK, ...JETS[k] };
// Special weapons, each with the job its class has in the big jet games. name = the class, nick = the real weapon, full = the class in words.
// n = targets at once, slots = how many are ready at once (one shot uses one), reload = seconds to refill all of them, sp = how many you carry, times the jet's own figure, on = what it can hit, view = how far off the nose it can see (default .5),
// kind = how it flies (default: a missile), sure = how often it ignores flares (below 0: it falls for them), hold = you must keep the target this close to the nose until it hits, prox = goes off this close to the target, far = best range, in words.
// A distance of 100 is 0.3 km on the screen. The standard missile reaches 1300.
export const WEAPONS = {
  amraam: { name: 'XMAA', nick: 'AIM-120 AMRAAM', full: 'Advanced air-to-air missile', cost: 0, far: 'Medium range', about: 'Locks up to four aircraft and sends one missile to each.', dmg: 76, n: 4, on: 'air', range: 1700, speed: 560, turn: 3.4, reload: 12, sp: 2.2 },
  ugb: { name: 'UGB', nick: 'Mk 84', full: 'Unguided bomb', cost: 0, far: 'Close, from above', about: 'Falls free. The ring on the ground shows where it lands. Drop up to four in a row.', kind: 'free', dmg: 235, n: 1, slots: 4, on: 'ground', range: 900, reload: 11, splash: 120, sp: 2.4 },
  sparrow: { name: 'SAAM', nick: 'AIM-7 Sparrow', full: 'Semi-active missile', cost: 900, far: 'Long range', about: 'Hits hard from far away, but only while you keep the target inside the circle.', dmg: 215, n: 1, slots: 2, on: 'air', range: 2300, speed: 640, turn: 4.4, reload: 8, sp: 1.8, hold: .3, sure: .7 },
  aim9x: { name: 'QAAM', nick: 'AIM-9X Sidewinder', full: 'Quick manoeuvre missile', cost: 1200, far: 'Short range', about: 'Turns almost on the spot and keeps chasing. Very hard to dodge.', dmg: 150, n: 1, slots: 2, on: 'air', view: 1.2, range: 950, speed: 470, turn: 8, reload: 10, sp: 1.4, sure: .85, life: 9 },
  hydra: { name: 'RKT', nick: 'Hydra 70 pods', full: 'Rocket launcher', cost: 1300, far: 'Short range', about: 'Fourteen rockets straight ahead. No lock needed, so aim with your nose.', kind: 'rocket', dmg: 46, n: 14, slots: 1, on: 'any', range: 1000, reload: 5, splash: 42, sp: 1.6 },
  maverick: { name: 'LAGM', nick: 'AGM-65 Maverick', full: 'Long-range air-to-ground missile', cost: 1500, far: 'Long range', about: 'Clears a wide area from out of reach. Weaker against one tough target.', dmg: 135, n: 1, slots: 2, on: 'ground', range: 2400, speed: 460, turn: 3.2, reload: 9, splash: 165, sp: 1.8 },
  jdam: { name: 'GPB', nick: 'GBU-31', full: 'Guided bomb', cost: 1900, far: 'Medium range, from high up', about: 'Locks on and glides to its target. The higher you fly, the further it reaches.', kind: 'bomb', dmg: 250, n: 1, slots: 2, on: 'ground', view: .95, range: 1600, speed: 300, turn: 2.6, reload: 8, splash: 70, sp: 1.8 },
  sasm: { name: 'SASM', nick: 'R-40', full: 'Blast air-to-air missile', cost: 2100, far: 'Medium range', about: 'Bursts beside its target and catches everyone near it, even those who dodge.', dmg: 125, n: 1, slots: 2, on: 'air', range: 1700, speed: 560, turn: 3.2, reload: 9, sp: 1.8, splash: 210, prox: 48 },
  brimstone: { name: 'XAGM', nick: 'Brimstone', full: 'Advanced air-to-ground missile', cost: 2400, far: 'Medium range', about: 'Locks up to four ground targets, climbs, and dives on them from above.', dmg: 130, n: 4, on: 'ground', range: 1500, speed: 480, turn: 3.6, reload: 12, splash: 30, sp: 2.6, top: true },
  phoenix: { name: 'XLAA', nick: 'AIM-54 Phoenix', full: 'Long-range air-to-air missile', cost: 2600, far: 'Long range', about: 'Up to four aircraft at once, from far beyond their reach. Easier to dodge.', dmg: 125, n: 4, on: 'air', range: 2800, speed: 700, acc: 420, turn: 2.6, once: true, reload: 17, sp: 1.9, sure: -.6 },
  cluster: { name: 'SFFS', nick: 'CBU-105', full: 'Self-forging fragments', cost: 2900, far: 'Close, from high up', about: 'Opens on the way down, and every piece finds a target. Drop higher to cover more.', kind: 'free', dmg: 90, n: 1, slots: 2, on: 'ground', range: 900, reload: 14, spread: 10, splash: 34, sp: 1.2 },
  harpoon: { name: 'LASM', nick: 'AGM-84 Harpoon', full: 'Long-range anti-ship missile', cost: 3000, far: 'Long range', about: 'Skims the waves and sinks a frigate in one hit.', dmg: 230, n: 1, slots: 2, on: 'ground', range: 2700, speed: 430, turn: 2.8, reload: 10, splash: 60, sea: 2.2, skim: true, sp: 1.5 },
  faeb: { name: 'FAEB', nick: 'BLU-96', full: 'Fuel-air bomb', cost: 3300, far: 'Close, from above', about: 'Falls free, then sets the air itself on fire. The widest blast there is.', kind: 'free', dmg: 190, n: 1, slots: 1, on: 'ground', range: 900, reload: 10, splash: 270, even: true, sp: .9 },
  r37: { name: 'LAAM', nick: 'R-37M', full: 'Very long-range missile', cost: 3600, far: 'Very long range', about: 'One heavy, very fast missile from across the map. Too fast to turn well up close.', dmg: 330, n: 1, slots: 2, on: 'air', view: .4, range: 3400, speed: 900, acc: 800, turn: .9, once: true, reload: 14, sp: 1.2, sure: .4 },
  railgun: { name: 'EML', nick: 'Railgun', full: 'Electromagnetic launcher', cost: 4600, far: 'Any range', about: 'One slug that arrives at once and goes through everything in line. Aim it yourself.', kind: 'rail', dmg: 300, n: 1, slots: 1, on: 'any', range: 3000, reload: 5.5, sp: 1.5 },
  laser: { name: 'TLS', nick: 'Laser pod', full: 'Tactical laser', cost: 5200, far: 'Medium range', about: 'A burning beam for two and a half seconds. Keep it on the target.', kind: 'laser', dmg: 190, n: 1, slots: 1, on: 'any', range: 1500, reload: 10, sp: .7 },
};
for (const k in WEAPONS) WEAPONS[k] = { slots: WEAPONS[k].n, view: .5, sure: 0, ...WEAPONS[k] };
// How hard the enemy fights. react = seconds between enemy choices, hunt = how many come for you at once, evade = how often they shake off a missile, foes = enemy missiles in the air at once.
export const LEVELS = {
  // Free Play: weapons and boost never run out, there is no clock, and nothing can bring you down.
  free: { name: 'Free Play', about: 'Endless weapons, no clock, and nothing can bring you down.', free: true, hp: .5, hurt: .12, fire: .5, aim: .55, hunt: -1, evade: 0, foes: 1, seek: .75, extra: 0, wing: 1.2, heal: 6, lock: .35, time: 1, pay: 1, flare: 4 },
  easy: { name: 'Cadet', about: 'A gentle flight.', hp: 1, hurt: 1, fire: 1, aim: 1, hunt: 0, evade: 0, foes: 1, seek: 1.12, extra: 0, wing: 1, heal: 1, lock: 1, time: 1, pay: .8, flare: 13 },
  normal: { name: 'Fighter pilot', about: 'They dodge, hunt in packs and hit hard.', hp: 1.22, hurt: 1.22, fire: 1.37, aim: 1.4, hunt: 1, evade: .28, foes: 2, seek: 1.24, extra: 1, wing: .55, heal: .6, lock: 1.3, time: 1, pay: 1, flare: 22 },
  ace: { name: 'Ace', about: 'For pilots who never fly straight. Pays half as much again.', hp: 1.42, hurt: 1.38, fire: 1.52, aim: 1.7, hunt: 2, evade: .38, foes: 3, seek: 1.4, extra: 2, wing: .4, heal: .3, lock: 1.5, time: .9, pay: 1.5, flare: 25 },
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
// Upgrades found during a run. Six families; three upgrades from one family switch on its bonus.
export const FAMILIES = {
  miss: { name: 'Missiles', bonus: 'One more missile ready at a time' },
  guns: { name: 'Guns', bonus: 'Guns do 25% more damage' },
  fly: { name: 'Flying', bonus: 'Turn 8% tighter, speed up 20% quicker' },
  hull: { name: 'Hull', bonus: 'Take 15% less damage' },
  trick: { name: 'Decoys', bonus: 'Drop flares twice before they reload' },
  team: { name: 'Support', bonus: 'Wingmen and special weapons do 25% more damage' },
  deal: { name: 'Risky deal' },
};
export const SET = 3;
// Each can be taken up to `max` times. rare = shows up less often. con = what a risky deal costs you.
export const BOONS = {
  loader: { of: 'miss', name: 'Fast loader', about: 'Missiles reload 22% faster.', max: 3 },
  warhead: { of: 'miss', name: 'Heavy warheads', about: 'Missiles do 25% more damage.', max: 3 },
  frag: { of: 'miss', name: 'Fragmentation', about: 'Missile hits also damage enemies close by.', max: 2 },
  lock: { of: 'miss', name: 'Sharp seeker', about: 'Lock on 45% faster, and from wider angles.', max: 2 },
  range: { of: 'miss', name: 'Long eyes', about: 'Lock from 25% further away, and long shots are harder to dodge.', max: 2 },
  sure: { of: 'miss', name: 'Stubborn missiles', about: 'Enemy flares fool your missiles half as often.', max: 2 },
  motor: { of: 'miss', name: 'Fast motors', about: 'Missiles fly 25% faster, turn harder and are harder to dodge.', max: 2 },
  long: { of: 'miss', name: 'Long shot', about: 'Do 40% more damage to enemies further than 2.5 km away.', max: 2 },
  opener: { of: 'miss', name: 'First strike', about: 'Missiles do 40% more damage to an enemy nobody has hit yet.', max: 1, rare: true },
  follow: { of: 'miss', name: 'Follow-up shot', about: 'Every kill makes one missile ready at once.', max: 1, rare: true },
  chain: { of: 'miss', name: 'Chain reaction', about: 'Destroyed enemies explode and hurt others near them.', max: 2, rare: true },
  barrel: { of: 'guns', name: 'Hot barrels', about: 'Guns do 50% more damage.', max: 3 },
  reach: { of: 'guns', name: 'Long barrels', about: 'Guns open fire from 35% further away.', max: 2 },
  crack: { of: 'guns', name: 'Weak spots', about: 'Guns do twice the damage to the enemy you are locked on to.', max: 1 },
  ripper: { of: 'guns', name: 'Strafing run', about: 'Guns do 70% more damage to ground targets and ships.', max: 2 },
  close: { of: 'guns', name: 'Knife fight', about: 'Do 30% more damage to enemies closer than 1.2 km.', max: 2 },
  heat: { of: 'guns', name: 'Hand over', about: 'Gun hits speed up your missile reload.', max: 1, rare: true },
  streak: { of: 'guns', name: 'Killing streak', about: 'Each kill in a row adds 6% to all your damage, up to 30%.', max: 1, rare: true },
  agile: { of: 'fly', name: 'Thrust vectoring', about: 'Turn 15% tighter.', max: 2 },
  engine: { of: 'fly', name: 'Tuned engine', about: 'Speed up 30% quicker, with a higher top speed.', max: 2 },
  keep: { of: 'fly', name: 'Clean wings', about: 'Lose 35% less speed in turns.', max: 2 },
  gee: { of: 'fly', name: 'Hard to hit', about: 'Take 30% less damage while you brake or pull a High-G turn.', max: 1 },
  low: { of: 'fly', name: 'Nap of the earth', about: 'Take 35% less damage while you fly low.', max: 1 },
  fast: { of: 'fly', name: 'Need for speed', about: 'All your weapons do 25% more damage while you fly fast.', max: 1, rare: true },
  plate: { of: 'hull', name: 'Extra plating', about: '20% more hull, and repairs 30% now.', max: 3 },
  medic: { of: 'hull', name: 'Field repairs', about: 'Each kill repairs 3% of your hull.', max: 3 },
  mend: { of: 'hull', name: 'Damage control', about: 'The hull slowly repairs itself when nobody has hit you for 5 seconds.', max: 2 },
  stand: { of: 'hull', name: 'Last stand', about: 'Do 50% more damage while your hull is under half.', max: 1 },
  react: { of: 'hull', name: 'Reactive armour', about: 'Shrugs off one hit every 12 seconds.', max: 1, rare: true },
  flares: { of: 'trick', name: 'Quick flares', about: 'Flares are ready again 30% sooner.', max: 2 },
  screen: { of: 'trick', name: 'Smoke screen', about: 'After you drop flares, nobody can launch at you for 7 seconds.', max: 2 },
  dazzle: { of: 'trick', name: 'Dazzler', about: 'Your flares also make nearby fighters break off their attack.', max: 1 },
  cloak: { of: 'trick', name: 'Radar paint', about: 'Enemies launch missiles at you 25% less often.', max: 2 },
  cold: { of: 'trick', name: 'Payback', about: 'Dodge or fool a missile and all your own missiles are ready at once, and 5% of the hull is repaired.', max: 1, rare: true },
  special: { of: 'team', name: 'Extra pylons', about: 'Carry 60% more special weapons.', max: 2 },
  quick: { of: 'team', name: 'Quick pylons', about: 'Special weapons reload 28% faster.', max: 2 },
  pack: { of: 'team', name: 'Wolf pack', about: 'Your wingmen do 40% more damage.', max: 3 },
  escort: { of: 'team', name: 'Guardian', about: 'Your wingmen draw some missiles away from you, whatever their orders.', max: 1 },
  bounty: { of: 'team', name: 'Bounty', about: 'Earn 30% more credits this run.', max: 2 },
  salvo: { of: 'team', name: 'Wide salvo', about: 'Special weapons have one more ready and hit one more target, or last longer.', max: 1, rare: true },
  foxes: { of: 'team', name: 'Fox two, fox two', about: 'Your wingmen launch missiles twice as often.', max: 1, rare: true },
  resup: { of: 'team', name: 'Air drop', about: 'Every fourth kill gives you one special weapon back.', max: 1, rare: true },
  glass: { of: 'deal', name: 'Glass wings', about: 'Do 35% more damage with everything.', con: '25% less hull', max: 1 },
  tank: { of: 'deal', name: 'Flying tank', about: '35% more hull.', con: 'Turn 10% wider', max: 1 },
  hair: { of: 'deal', name: 'Hair trigger', about: 'Missiles reload 45% faster.', con: 'Missiles do 20% less damage', max: 1 },
  lone: { of: 'deal', name: 'Lone wolf', about: 'Do 30% more damage with everything.', con: 'Your wingmen do 60% less', max: 1 },
  wanted: { of: 'deal', name: 'Most wanted', about: 'Earn 80% more credits this run.', con: 'Enemies launch 35% more missiles', max: 1 },
};
export const owned = (boons, of) => Object.entries(boons || {}).reduce((n, [k, v]) => n + (BOONS[k]?.of === of ? v : 0), 0);

// Only control and the enemy ace speak. The three wingmen, Rook, Juno and Brick, fly without a word.
const O = 'Sable', M = 'Magpie', R = 'Rook', J = 'Juno', B = 'Brick', C = 'Orchard Control', L = 'Leviathan', P = 'Meridian Tower';
// Waves: { air:[types], sites:[types], tgt:[types that must go down], say:[[who, line], ...] }. A wave starts when the last one is cleared.
export const MISSIONS = [
  {
    id: 'm1', title: 'Red River', map: 'canyon', palette: 5, time: 240, brief: 'A private air force called Orchard has crossed the border at sunrise. Clear their MiGs out of the canyon, then stop the tanks on the river road.',
    open: [[O, 'Halcyon flight, Sable. Orchard fighters in the canyon. You\'re cleared to engage.'], [J, 'A private army with its own logo. Who does that?'], [R, 'People with money. Stay close to Comet.']],
    waves: [
      { air: ['mig21', 'mig21', 'mig21'] },
      { sites: ['tank', 'tank', 'tank', 'tank', 'flak'], air: ['mig21', 'mig21'], tgt: ['tank'], say: [[O, 'Tanks on the river road. Stop them before the bridge.'], [B, 'Finally, something that can\'t fly away.']] },
      { air: ['mig29', 'mig21', 'mig21', 'mig21'], say: [[O, 'More fighters. One of them\'s a Fulcrum, and it\'s carrying missiles.'], [B, 'Of course it is.']] },
    ],
    win: [[O, 'Halcyon, Orchard ships are moving along the coast. Come home and refuel.'], [J, 'That\'s it? That was the whole invasion?'], [R, 'No. That was the invitation.']],
  },
  {
    id: 'm2', title: 'Glass Water', map: 'islands', palette: 1, time: 270, brief: 'Orchard frigates are hiding between the islands, guided by radar stations on the shore. Sink the ships and knock out the radars.',
    open: [[O, 'Two radar stations and a group of frigates. Take them all out.'], [B, 'It\'s all water. Nobody said it was all water.'], [J, 'The mission is called Glass Water, Brick.']],
    waves: [
      { sites: ['radar', 'radar', 'ship', 'flak'], air: ['mig21', 'mig21'], tgt: ['radar', 'ship'] },
      { sites: ['ship', 'ship', 'flak'], air: ['mig29', 'mig21', 'mig21'], tgt: ['ship'], say: [[O, 'Radars are blind! Two more ships, further out.'], [C, 'All ships, turn away from the islands. Now!'], [R, 'Don\'t let them.']] },
    ],
    win: [[O, 'Strange. Their pilots fly like ours. Somebody trained them well.'], [R, 'I know that turn they do. I\'ve seen it before.'], [J, 'Where?'], [R, 'Later.']],
  },
  {
    id: 'n1', title: 'Harvest', map: 'farm', palette: 8, time: 250, brief: 'Orchard has hidden missile launchers among the fields and villages of the Green Belt. Find them before the sun goes down, and mind the wind turbines.',
    open: [[O, 'Missile sites are active! Take out the launchers!'], [B, 'They parked launchers in a wheat field? That\'s somebody\'s bread!'], [R, 'Then be careful where you aim.']],
    waves: [
      { sites: ['sam', 'radar', 'flak'], air: ['mig21', 'mig21'], tgt: ['sam', 'radar'] },
      { sites: ['sam', 'sam', 'tank', 'tank'], air: ['mig29', 'mig21'], tgt: ['sam'], say: [[O, 'Two more launchers, further out. The tanks are guarding them.'], [J, 'Who puts a missile next to a windmill?']] },
    ],
    win: [[O, 'Air defences are down. Nicely done.'], [B, 'The bread is safe. You\'re welcome, everyone.']],
  },
  {
    id: 'm3', title: 'White Teeth', map: 'ice', palette: 2, time: 240, brief: 'Bear bombers are crossing the frozen sea towards the mountains and Meridian City. Stop them before the clock runs out. Their escorts carry missiles: when you hear the warning, drop flares and turn hard.',
    open: [[O, 'Heavy bombers, heading for Meridian City. If they clear the mountains, we can\'t stop them.'], [J, 'Those are bombers? I thought those were mountains.'], [R, 'Head-on, then behind. Watch the tail guns.']],
    waves: [
      { air: ['tu95', 'tu95', 'mig29', 'mig21'], tgt: ['tu95'] },
      { air: ['tu95', 'tu95', 'tu95', 'su27', 'mig29'], tgt: ['tu95'], say: [[M, 'You climb too early, Comet. I taught you better than that.'], [J, 'Who is that?'], [R, 'Magpie. She taught Comet to fly.'], [B, 'And she flies for THEM?']] },
    ],
    win: [[O, 'Bombers down. The city\'s safe tonight.'], [R, 'She was my wingman, once.'], [O, 'I know, Rook. Come home.']],
  },
  {
    id: 'n2', title: 'Dust', map: 'desert', palette: 6, time: 250, brief: 'Orchard armour is crossing the desert at high noon to take the oil field. Stop the column between the dunes and the pyramids.',
    open: [[O, 'Armour on the ground. Break the column!'], [C, 'All tanks, keep moving. The oil field is one hour away.'], [B, 'It\'s a lot further than that now.']],
    waves: [
      { sites: ['tank', 'tank', 'tank', 'tank', 'flak'], air: ['mig29', 'mig21'], tgt: ['tank'] },
      { sites: ['tank', 'tank', 'tank', 'tank', 'sam'], air: ['mig29', 'mig29'], tgt: ['tank', 'sam'], say: [[O, 'Second column, with a missile launcher in the middle.'], [J, 'They brought a friend.'], [R, 'Launcher first.']] },
    ],
    win: [[O, 'The column is finished. The oil field is ours.'], [B, 'I have sand in my cockpit. How do I have sand in my cockpit?']],
  },
  {
    id: 'n3', title: 'Old Bridges', map: 'town', palette: 7, time: 250, brief: 'Bombers are using a thunderstorm to reach the old river city. Keep them away from the rooftops.',
    open: [[O, 'Bombers inbound! Don\'t let them through!'], [J, 'In this storm? Who flies in this storm?'], [R, 'We do. Apparently.']],
    waves: [
      { air: ['tu95', 'tu95', 'mig29', 'mig21'], tgt: ['tu95'] },
      { air: ['tu95', 'tu95', 'tu95', 'mig31', 'mig29'], tgt: ['tu95'], say: [[O, 'Three more, right behind the lightning.'], [C, 'Bombers, you are nearly there. Do not turn back.']] },
    ],
    win: [[O, 'All bombers down! The city thanks you.'], [B, 'There\'s a bakery by the third bridge. I could smell it.'], [J, 'You could not smell it.']],
  },
  {
    id: 'm4', title: 'Low Light', map: 'night', palette: 3, time: 270, brief: 'Missile launchers in the canyon are keeping our aircraft out of the sky. Go in at night, use the river as your road, and destroy them all.',
    open: [[O, 'Missile sites on the canyon floor. Stay low, and the rim will hide you.'], [J, 'At night. In a canyon. Low.'], [R, 'You can go first, if you like.'], [J, 'I love following Comet.']],
    waves: [
      { sites: ['sam', 'sam', 'tank', 'tank'], air: ['mig21', 'mig21'], tgt: ['sam'] },
      { sites: ['sam', 'sam', 'radar', 'flak'], air: ['mig29', 'mig21'], tgt: ['sam', 'radar'], say: [[M, 'Lower, Comet. The rock is your friend.'], [R, 'Get off this channel, Magpie.'], [M, 'Hello to you too, Rook.']] },
      { sites: ['sam', 'tank', 'tank', 'tank'], air: ['mig29', 'mig29'], tgt: ['sam', 'tank'] },
    ],
    win: [[O, 'All launchers destroyed! The way north is open.'], [M, 'Good. Now come up here... and show me.']],
  },
  {
    id: 'm5', title: 'The Teacher', map: 'islands', palette: 5, time: 260, brief: 'Magpie is waiting above the islands at sunrise with her best pilots. She knows how you fly, because she taught you. Shoot her down.',
    open: [[M, 'Halcyon flight. Same rules as always. Last one flying buys the coffee.'], [R, 'It doesn\'t have to be like this.'], [M, 'It\'s just business, Rook. It always was.']],
    waves: [
      { air: ['su27', 'mig29', 'mig29'] },
      { air: ['su27', 'su27', 'mig29'], say: [[M, 'Better. You\'ve stopped flying in straight lines.'], [J, 'Is she giving Comet marks?'], [B, 'I\'d like marks.']] },
      { air: ['su57'], say: [[M, 'My turn.'], [O, 'Comet, she\'s all yours. Everyone else, stay clear.'], [M, 'Show me everything.']] },
    ],
    win: [[M, 'There it is. That\'s the turn I could never teach.'], [R, 'Goodbye, Magpie.'], [O, 'Halcyon... something enormous just lifted out of the bay.']],
  },
  {
    id: 'm6', title: 'Leviathan', map: 'city', palette: 4, time: 300, brief: 'The Orchard mothership is over Meridian City. Break its four engines, then hit the core. This is their whole fleet, and this is the last flight.',
    open: [[O, 'All aircraft, Leviathan is over the bay! Break the four engines, and the core will open!'], [J, 'That\'s not a plane. That\'s a town with wings.'], [R, 'Four engines. Four of us.'], [L, 'All turrets, open fire. Leave nothing in the sky.']],
    waves: [
      { boss: true, air: ['mig29', 'mig29', 'su27'] },
    ],
    core: [[O, 'All four engines are gone! The core is open! Hit it now!'], [L, 'We are losing height! All power to the core!'], [B, 'Bring it down, Comet!']],
    win: [[O, 'Orchard aircraft are turning for home. It\'s over, Halcyon. It\'s over.'], [P, 'Halcyon, Meridian Tower. The whole city is on the rooftops. They\'re waving.'], [J, 'Is anyone else crying? I\'m not crying.'], [B, 'I\'m crying.'], [R, 'Take us home, Comet.']],
  },
];
// ---------------------------------------------------------------- the Long War: a run of random sorties
export const RUN_LEN = 7;
export const PLACE = { canyon: 'Canyon', islands: 'Islands', farm: 'Farmland', desert: 'Desert', lakes: 'Autumn lakes', ice: 'Frozen sea', night: 'Canyon', city: 'Meridian City', town: 'Old river city', gulf: 'Desert coast city' };
export const TIMES = ['sunset', 'clear day', 'cold morning', 'moonlight', 'dusk', 'sunrise', 'high noon', 'storm', 'golden hour', 'northern lights'];   // same order as SKIES in sky.js
const HOURS = { canyon: [0, 1, 3, 4, 8], islands: [0, 1, 3, 5, 7], farm: [1, 3, 5, 7, 8], desert: [0, 3, 5, 6, 8], lakes: [1, 2, 5, 7, 8, 9], ice: [1, 2, 7, 9], city: [1, 3, 4, 7, 8], town: [1, 3, 5, 7, 8], gulf: [0, 3, 4, 5, 6] };
const KINDS = {
  dogfight: { name: 'Dogfight', about: 'Shoot down every fighter.', maps: ['canyon', 'islands', 'farm', 'desert', 'lakes', 'ice', 'city', 'town', 'gulf'],
    waves: (l) => [{ air: fighters(3 + (l > 1), l) }, { air: fighters(3 + (l > 2) + (l > 4), l + 1) }] },
  armour: { name: 'Tank column', about: 'Destroy the tanks and their cover.', maps: ['canyon', 'farm', 'desert', 'lakes', 'ice'],
    waves: (l) => [{ sites: rep('tank', 4 + (l > 2)).concat(rep('flak', 1 + (l > 3))), air: fighters(1 + (l > 1), l), tgt: ['tank'] }, { sites: rep('tank', 4 + (l > 3)).concat(l > 1 ? ['sam'] : ['flak']), air: fighters(2, l), tgt: ['tank', 'sam'] }] },
  defences: { name: 'Air defences', about: 'Knock out missile sites and radars.', maps: ['canyon', 'farm', 'desert', 'islands', 'lakes', 'ice'],
    waves: (l) => [{ sites: ['sam', 'radar', 'flak'].concat(l > 3 ? ['sam'] : []), air: fighters(2, l), tgt: ['sam', 'radar'] }, { sites: ['sam', 'sam', 'flak'].concat(l > 2 ? ['radar'] : []), air: fighters(1 + (l > 2), l + 1), tgt: ['sam', 'radar'] }] },
  convoy: { name: 'Ship hunt', about: 'Sink the frigates.', maps: ['islands', 'city', 'gulf'],
    waves: (l) => [{ sites: rep('ship', 2), air: fighters(2, l), tgt: ['ship'] }, { sites: rep('ship', 2 + (l > 3)), air: fighters(2 + (l > 2), l), tgt: ['ship'] }] },
  bombers: { name: 'Bomber raid', about: 'Stop the bombers in time.', maps: ['town', 'gulf', 'city', 'farm', 'ice', 'lakes'],
    waves: (l) => [{ air: rep('tu95', 2).concat(fighters(1 + (l > 1), l)), tgt: ['tu95'] }, { air: rep('tu95', 2 + (l > 2)).concat(fighters(2, l)), tgt: ['tu95'] }] },
  ace: { name: 'Ace duel', about: 'An Orchard ace and escorts. Pays double.', maps: ['ice', 'desert', 'islands', 'lakes', 'canyon', 'town', 'gulf'], from: 3, pay: 2,
    waves: (l) => [{ air: fighters(3, l) }, { air: ['su57'].concat(fighters(l > 4 ? 2 : 1, l)), tgt: ['su57'] }] },
  // sorties with a goal of their own: src/goals.js flies them
  hold: { name: 'Hold the line', about: 'They keep coming. Last until time runs out.', maps: ['town', 'gulf', 'city', 'farm', 'ice', 'islands', 'desert', 'canyon'], start: 'Stay alive until the clock runs out', pay: .45,
    goal: (l) => ({ type: 'hold', time: 72 + l * 3, want: 2 + (l > 4), pool: fighters(8, l) }) },
  trucks: { name: 'Fuel run', about: 'Burn the fuel trucks before they get away.', maps: ['farm', 'desert', 'lakes', 'ice', 'gulf'], start: 'Stop every fuel truck', fail: ['They crossed the border', 'Hit the first truck in the line to win some time.'],
    goal: (l) => ({ type: 'convoy', time: 60, columns: 2, trucks: ['truck', 'truck', 'aaa', 'truck'].concat(l > 2 ? ['truck', 'aaa'] : ['truck']), want: 1 + (l > 2), pool: fighters(6, l) }) },
  escort: { name: 'Guard the transport', about: 'Keep the fighters off a cargo plane.', maps: ['town', 'farm', 'lakes', 'ice', 'islands', 'gulf', 'desert'], from: 1, start: 'Protect the transport', pay: .5, fail: ['The transport is down', 'Hit any fighter that chases the transport, and it will turn on you instead.'],
    goal: (l) => ({ type: 'escort', time: 90, need: 5, hp: 240, want: 2, pool: fighters(8, l) }) },
  intercept: { name: 'Missile attack', about: 'Shoot down cruise missiles before they hit.', maps: ['town', 'city', 'gulf', 'farm', 'islands'], from: 1, start: 'Stop the cruise missiles', pay: .7, fail: ['The town was hit', 'Fly out to meet each group, and use your guns when the missiles are close together.'],
    goal: (l) => ({ type: 'intercept', time: 150, salvos: l > 3 ? [4, 5, 5, 6] : l > 1 ? [4, 4, 5, 5] : [3, 4, 4], spare: l > 1 ? 3 : 2, want: 1 + (l > 1), pool: fighters(6, l) }) },
  raid: { name: 'Airfield raid', about: 'Hit the fighters before they take off.', maps: ['farm', 'desert', 'ice', 'lakes', 'gulf', 'islands'], from: 1, start: 'Hit them before they take off',
    goal: (l) => ({ type: 'raid', scramble: 38 - l * 2, pool: fighters(6, l) }), waves: (l) => [{ sites: rep('parked', 5).concat(['flak']), air: fighters(1 + (l > 2), l), tgt: ['parked'] }, { sites: rep('parked', 4 + (l > 2)).concat(['sam'], l > 3 ? ['flak'] : []), tgt: ['parked'] }] },
  chase: { name: 'Radar plane', about: 'Chase down a big radar plane in time.', maps: ['ice', 'lakes', 'farm', 'desert', 'gulf', 'islands', 'town'], from: 2, time: 105, start: 'Chase down the radar plane', fail: ['It got away', 'Fly at full speed, and save your missiles for the big plane.'],
    waves: (l) => [{ air: ['a50'].concat(fighters(2 + (l > 2), l)), tgt: ['a50'] }] },
};
// About one route in three has a twist, and pays for it with a better reward.
export const TWISTS = {
  alone: { text: 'No wingmen' }, vets: { text: 'Veteran pilots' }, light: { text: 'Half missiles', not: ['armour', 'convoy'] }, sams: { text: 'More SAM sites', not: ['defences', 'raid'] },
  hurry: { text: 'Less time', not: ['hold', 'escort', 'trucks', 'intercept', 'raid'] }, hunted: { text: 'Hunted by an ace', from: 2, not: ['ace', 'escort', 'hold'] },
};
export const PRIZES = { rare: '+ rare card', two: '+ 2 upgrades', fix: '+ full repair', rolls: '+ 2 swaps', cash: '+ 2x credits' };
function rep(t, n) { return Array(n).fill(t); }
function fighters(n, l) { return Array.from({ length: n }, () => { const r = Math.random() * 3 + l; return l > 1.5 && Math.random() < .16 ? 'mig31' : r > 5.4 ? 'su27' : r > 2.8 ? 'mig29' : 'mig21'; }); }
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
export function sortie(kind, map, step, hour, twist, prize) {
  const K = KINDS[kind], goal = K.goal?.(step); hour ??= HOURS[map][(Math.random() * HOURS[map].length) | 0]; const m = { id: 'run', kind, title: K.name, place: `${PLACE[map]}, ${TIMES[hour]}`, map, palette: hour, time: goal?.time || K.time || 230 + step * 8, brief: K.about, pay: (K.pay || 1) * (prize === 'cash' ? 2 : 1), level: step, waves: K.waves?.(step) || [], goal, start: K.start, fail: K.fail };
  if (twist) { m.twist = { id: twist, text: TWISTS[twist].text }; m.prize = prize; if (twist === 'vets') m.level += 2.5; if (twist === 'hurry') m.time = Math.round(m.time * .75); } return m;
}
export const kinds = () => Object.keys(KINDS);
export const finale = (step) => ({ ...MISSIONS.at(-1), id: 'run', place: 'Meridian City, dusk', level: step, pay: 3, brief: 'The Orchard mothership. Win this and you win the war.' });
export function routes(step, seen = [], done = []) {   // three different sorties over three different places at different times, away from the last few kinds and places flown
  if (step >= RUN_LEN - 1) return [finale(step)];
  const pool = shuffle(Object.keys(KINDS).filter((k) => step >= (KINDS[k].from || 0))), kinds = [...pool.filter((k) => !done.includes(k)), ...pool.filter((k) => done.includes(k))].slice(0, 3), prizes = shuffle(Object.keys(PRIZES)), twists = shuffle(Object.keys(TWISTS)), used = new Set(), times = new Set();
  return kinds.map((k) => { const maps = shuffle([...KINDS[k].maps]), m = maps.find((x) => !used.has(x) && !seen.includes(x)) || maps.find((x) => !used.has(x)) || maps[0]; used.add(m); const h = shuffle([...HOURS[m]]), hour = h.find((x) => !times.has(x)) ?? h[0]; times.add(hour); const tw = step && Math.random() < .36 ? twists.findIndex((x) => !TWISTS[x].not?.includes(k) && step >= (TWISTS[x].from || 0)) : -1; return tw < 0 ? sortie(k, m, step, hour) : sortie(k, m, step, hour, twists.splice(tw, 1)[0], prizes.pop()); });
}
// Three different upgrades that are not maxed out yet: never all from one family, at most one risky deal, and a little more often from families you have started.
export function draw(have, n = 3, not = [], rare = false) {
  const pool = Object.keys(BOONS).filter((k) => (have[k] || 0) < BOONS[k].max && !not.includes(k)), out = []; if (rare) { const l = pool.filter((k) => BOONS[k].rare), k = l[(Math.random() * l.length) | 0]; if (k) out.push(pool.splice(pool.indexOf(k), 1)[0]); }
  while (out.length < n && pool.length) {
    const w = pool.map((k) => { const x = BOONS[k], c = owned(have, x.of); return (x.rare ? .4 : x.of === 'deal' ? .55 : 1) * (x.of !== 'deal' && c && c < SET ? 1.4 : 1) * (out.some((o) => BOONS[o].of === x.of) ? (x.of === 'deal' || out.length > 1 && BOONS[out[0]].of === BOONS[out[1]].of ? 0 : .35) : 1); });
    let r = Math.random() * w.reduce((a, b) => a + b, 0), i = 0; while ((r -= w[i]) > 0 && i < pool.length - 1) i++; out.push(pool.splice(i, 1)[0]);
  }
  return out;
}
// Everything permanent and everything picked up in this run, turned into plain numbers for the game.
export function mods(run) {
  const s = (k) => save.shop[k] || 0, b = (k) => run?.boons[k] || 0, set = (f) => +(owned(run?.boons, f) >= SET), all = (1 + .35 * b('glass')) * (1 + .3 * b('lone'));
  return { hull: (1 + .08 * s('hull')) * (1 + .2 * b('plate')) * (1 - .25 * b('glass')) * (1 + .35 * b('tank')), dmg: (1 + .07 * s('dmg')) * (1 + .25 * b('warhead')) * (1 - .2 * b('hair')) * all, sdmg: (1 + .07 * s('dmg')) * (1 + .25 * set('team')) * all, gun: (1 + .1 * s('gun')) * (1 + .5 * b('barrel')) * (1 + .25 * set('guns')) * all, wing: (1 + .12 * s('wing')) * (1 + .4 * b('pack')) * (1 + .25 * set('team')) * (1 - .6 * b('lone')), pay: (1 + .1 * s('pay')) * (1 + .3 * b('bounty')) * (1 + .8 * b('wanted')),
    load: .78 ** b('loader') * (1 - .45 * b('hair')), rail: set('miss'), motor: 1 + .25 * b('motor'), long: 1 + .4 * b('long'), close: 1 + .3 * b('close'), frag: b('frag'), chain: b('chain'), sure: .5 ** b('sure'), opener: 1 + .4 * b('opener'), follow: b('follow'), lock: 1.45 ** b('lock'), wide: 1 + .18 * b('lock'), range: 1 + .25 * b('range'),
    reach: 1 + .35 * b('reach'), crack: 1 + b('crack'), ripper: 1 + .7 * b('ripper'), heat: b('heat') * .25, streak: b('streak'),
    turn: (1 + .15 * b('agile')) * (1 + .08 * set('fly')) * (1 - .1 * b('tank')), push: (1 + .3 * b('engine')) * (1 + .2 * set('fly')), top: 1 + .07 * b('engine'), keep: .65 ** b('keep'), gee: b('gee'), low: b('low'), fast: b('fast'),
    medic: .03 * b('medic'), mend: .009 * b('mend'), stand: b('stand'), react: b('react'), tough: 1 - .15 * set('hull'),
    flares: .7 ** b('flares'), drops: 1 + set('trick'), screen: 7 * b('screen'), dazzle: b('dazzle'), hide: 1.35 ** b('cloak') * (b('wanted') ? .74 : 1), cold: b('cold'),
    sp: 1 + .6 * b('special'), sload: .72 ** b('quick'), salvo: b('salvo'), foxes: b('foxes') ? .5 : 1, escort: b('escort'), resup: b('resup') };
}

// Orders you can give. id, button label.
export const ORDERS = [
  { id: 'attack', name: 'Attack my target' },
  { id: 'split', name: 'Pick your own targets' },
  { id: 'cover', name: 'Cover me' },
  { id: 'form', name: 'Form up on me' },
];

// ---------------------------------------------------------------- save game
// Free Play keeps its own save beside the pilot's, so nothing done in one ever touches the other.
const store = globalThis.localStorage, KEYS = { pilot: 'sky-ace-save', free: 'sky-ace-free' }, MODE = 'sky-ace-mode';
export const mode = { free: store?.getItem(MODE) === 'free' };
const OLD = { kestrel: 'f16', swift: 'f18', bastion: 'a10', nightjar: 'f22', dagger: 'amraam', swarm: 'phoenix', lance: 'maverick' }, up = (k) => OLD[k] || k;   // jets and missiles bought in version 2 become their nearest real aircraft
function read() {
  let x = {}; try { x = JSON.parse(store?.getItem(mode.free ? KEYS.free : KEYS.pilot) || '{}'); } catch {}
  const s = Object.assign({ credits: 0, jets: ['f16'], weapons: ['amraam', 'ugb'], jet: 'f16', weapon: 'amraam', stage: 0, best: {}, rank: {}, flown: false, shop: {}, run: null, wars: 0, far: 0, paint: {} }, x);
  if (s.run?.routes) { const old = (m) => m.kind && !KINDS[m.kind]; s.run.routes = s.run.routes.map((m, i, l) => (old(m) ? routes(s.run.step, l.map((x) => x.map), l.map((x) => x.kind))[i] : m)); }   // a kind of sortie that is no longer in the game
  if (mode.free) return Object.assign(s, { jets: Object.keys(JETS), weapons: Object.keys(WEAPONS), shop: Object.fromEntries(Object.keys(SHOP).map((k) => [k, shopMax(k)])), stage: MISSIONS.length, flown: true, lands: 1 });
  if (!s.lands) { s.stage = [0, 1, 3, 6, 7, 8, 9][s.stage] ?? s.stage; s.lands = 1; }   // three missions joined the story in 3.4: keep everything that was open
  if (s.run) { const now = (k) => ({ burner: 'screen', twin: 'follow' })[k] || k, B = {}; for (const [k, n] of Object.entries(s.run.boons || {})) if (BOONS[now(k)]) B[now(k)] = Math.min(BOONS[now(k)].max, n); s.run.boons = B; if (s.run.draft) { s.run.draft = [...new Set(s.run.draft.map(now))].filter((k) => BOONS[k]); if (!s.run.draft.length) s.run.draft = null; } s.run.rolls ??= 2; }   // runs begun before the new upgrades of 4.0
  s.jets = [...new Set(s.jets.map(up))]; s.weapons = [...new Set(['amraam', 'ugb', ...s.weapons.map(up)])]; s.jet = up(s.jet); s.weapon = up(s.weapon); return s;
}
export const save = read();
export const persist = () => store?.setItem(mode.free ? KEYS.free : KEYS.pilot, JSON.stringify(save));
// Starts the save you are in over again: the pilot's, or Free Play's. Settings, controls and paint jobs stay.
export function resetSave() { const paint = save.paint; store?.removeItem(mode.free ? KEYS.free : KEYS.pilot); for (const k of Object.keys(save)) delete save[k]; Object.assign(save, read(), { paint }); persist(); }
export function setFree(on) { persist(); mode.free = on; store?.setItem(MODE, on ? 'free' : 'pilot'); for (const k of Object.keys(save)) delete save[k]; Object.assign(save, read()); }
