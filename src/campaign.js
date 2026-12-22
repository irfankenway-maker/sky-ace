// The story: jets, weapons, maps, missions and every line spoken on the radio.
export const JETS = {
  kestrel: { name: 'Kestrel', cost: 0, about: 'Balanced and honest. The squadron flies these.', speed: 1, turn: 1, roll: 1, hull: 100, ammo: 4 },
  swift: { name: 'Swift', cost: 1400, about: 'Turns inside anything. Folds if you let it get hit.', speed: 1.08, turn: 1.22, roll: 1.3, hull: 75, ammo: 4 },
  bastion: { name: 'Bastion', cost: 2600, about: 'Slow to roll, hard to kill, loaded with missiles.', speed: .93, turn: .92, roll: .74, hull: 170, ammo: 7 },
  nightjar: { name: 'Nightjar', cost: 5200, about: 'A prototype nobody signed for. Fast at everything.', speed: 1.16, turn: 1.2, roll: 1.2, hull: 120, ammo: 5 },
};
export const WEAPONS = {
  dagger: { name: 'Dagger', cost: 0, about: 'One missile, one target. Reloads quickly.', dmg: 80, n: 1, reload: 5, lock: .8, range: 1150, speed: 430, turn: 3.4, ammo: 1 },
  swarm: { name: 'Swarm', cost: 1800, about: 'Four small missiles that split between nearby targets.', dmg: 42, n: 4, reload: 8, lock: .7, range: 950, speed: 380, turn: 4.2, ammo: .75 },
  lance: { name: 'Lance', cost: 3000, about: 'Long range and a heavy warhead. Takes longer to lock.', dmg: 210, n: 1, reload: 10, lock: 1.25, range: 2000, speed: 620, turn: 2.8, ammo: .5 },
};

const O = 'Sable', R = 'Rook', J = 'Juno', M = 'Magpie';
export const WHO = { [O]: 'Control', [R]: 'Halcyon 1', [J]: 'Halcyon 3', [M]: 'Unknown' };
// Waves: { air:[types], sites:[types], say:[[who, line], ...] }. A wave starts when the last one is cleared.
export const MISSIONS = [
  {
    id: 'm1', title: 'Red River', map: 'canyon', time: 200, brief: 'The Orchard drone fleet stopped answering at dawn. One flight has gone down into the canyon. Follow it in and clear it out.',
    open: [[O, 'Halcyon flight, this is Sable. Eleven drones in the canyon and none of them are listening to us.'], [R, 'Copy, Sable. Comet, you have the lead today. Do not make me regret it.']],
    waves: [
      { air: ['dart', 'dart', 'dart'], say: [[J, 'Darts, dead ahead. Quick little things.']] },
      { air: ['dart', 'dart', 'dart', 'mantis'], say: [[O, 'Heavier contact joining. That is a Mantis gunship.']] },
      { air: ['mantis', 'dart', 'dart', 'dart'], say: [[R, 'Last of them. Finish it, Comet.']] },
    ],
    win: [[R, 'Canyon is clear. Not bad at all.'], [O, 'Halcyon, more drones are launching from the coast. Come home and refuel.']],
  },
  {
    id: 'm2', title: 'Glass Water', map: 'islands', time: 230, brief: 'Five relay towers on the islands are giving the drones their orders. Knock the towers down. Flak guns are watching the sky around them.',
    open: [[O, 'Five relay towers, spread across the islands. Take them all down.'], [J, 'Pretty place. Shame about the guns.']],
    waves: [
      { sites: ['tower', 'tower', 'flak', 'flak'], air: ['dart', 'dart'], say: [[R, 'Flak on the beaches. Stay fast and keep turning.']] },
      { sites: ['tower', 'tower', 'tower', 'flak'], air: ['dart', 'dart', 'mantis'], say: [[O, 'Two towers down. Three left, further out.']] },
    ],
    win: [[J, 'And the lights go out. Beautiful shooting.'], [O, 'Strange. The drones are still talking to each other. Somebody else is leading them.']],
  },
  {
    id: 'm3', title: 'White Teeth', map: 'ice', time: 210, brief: 'Mantis gunships are crossing the ice range towards the city. Stop them before the clock runs out. Vipers are flying escort.',
    open: [[O, 'Five gunships, heading for Meridian City. If they clear the mountains we cannot stop them.'], [R, 'Vipers in the escort. When you hear the warning, turn hard and do not stop turning.']],
    waves: [
      { air: ['mantis', 'mantis', 'viper'], say: [[J, 'Viper on the left! It has missiles.']] },
      { air: ['mantis', 'mantis', 'mantis', 'viper', 'viper'], say: [[M, 'You climb too early, Comet. I taught you better than that.'], [R, 'That voice. That is not possible.']] },
    ],
    win: [[O, 'Gunships down. The city is safe tonight.'], [J, 'Is nobody going to talk about the voice?'], [R, 'Magpie taught half of us to fly. She died nine years ago.']],
  },
  {
    id: 'm4', title: 'Low Light', map: 'night', time: 260, brief: 'The drones come from launchers hidden at the bottom of the canyon. Go in at night, stay below the rim, and destroy all six.',
    open: [[O, 'Six launchers on the canyon floor. Stay low and the rim will hide you.'], [R, 'They built the drones from her flight records. Every habit she had.']],
    waves: [
      { sites: ['launcher', 'launcher'], air: ['dart', 'dart'], say: [[J, 'I can see the launch lights. Straight down the river.']] },
      { sites: ['launcher', 'launcher', 'flak'], air: ['dart', 'dart'], say: [[M, 'Lower, Comet. The rock is your friend.']] },
      { sites: ['launcher', 'launcher'], air: ['viper', 'dart'], say: [[J, 'Did it just give you advice?'], [R, 'Two launchers left. Focus.']] },
    ],
    win: [[O, 'All launchers destroyed. Orchard has nothing left on the ground.'], [M, 'Good. Now come up here and show me.']],
  },
  {
    id: 'm5', title: 'The Teacher', map: 'ice', palette: 3, time: 220, brief: 'Magpie is waiting above the ice range with four Vipers. It knows how you fly, because it taught you. Shoot it down.',
    open: [[M, 'Halcyon flight. Same rules as always. Last one flying buys the coffee.'], [R, 'It is not her, Comet. Remember that.']],
    waves: [
      { air: ['viper', 'viper'], say: [[J, 'Two on us. The black one is just watching.']] },
      { air: ['viper', 'viper', 'dart', 'dart'], say: [[M, 'Better. You stopped flying in straight lines.']] },
      { air: ['magpie'], say: [[M, 'My turn.'], [R, 'All yours, Comet. We will keep our distance.']] },
    ],
    win: [[M, 'There it is. That is the turn I could never teach.'], [R, 'Goodbye, Magpie.'], [O, 'Halcyon, something enormous just lifted out of the bay.']],
  },
  {
    id: 'm6', title: 'Leviathan', map: 'city', time: 280, brief: 'The Orchard mothership is over Meridian City. Break its four engines, then hit the core. This is the whole fleet, and this is the last flight.',
    open: [[O, 'All aircraft, Leviathan is over the bay. Break the four engines and the core will open.'], [J, 'It is the size of my home town.'], [R, 'Then you know your way around. Comet, lead us in.']],
    waves: [
      { boss: true, air: ['dart', 'dart', 'viper'], say: [[R, 'Engines first. Watch those turrets.']] },
    ],
    core: [[O, 'All four engines are gone. The core is open. Hit it now!'], [J, 'Go, Comet, go!']],
    win: [[J, 'It is going down! It is going down in the bay!'], [O, 'All drones are dropping out of the sky. It is over, Halcyon.'], [R, 'Comet, this is Rook. First coffee is on me.']],
  },
];
// Short calls used in any mission. One of each list is picked at random.
export const CALLS = {
  kill: [[J, 'Nice kill!'], [R, 'Good hit. Next.'], [O, 'Target destroyed.'], [J, 'That one felt it.'], [R, 'Clean shooting, Comet.'], [J, 'Splash one!']],
  streak: [[J, 'Leave some for the rest of us!'], [R, 'Now that is flying.']],
  missile: [[O, 'Missile! Break, break!'], [R, 'Missile on you, Comet. Turn!'], [J, 'Missile, missile! Get out of there!']],
  dodge: [[J, 'It missed! Oh, that was close.'], [R, 'Good break.']],
  low: [[R, 'You are hit badly, Comet. Get clear.'], [O, 'Comet, your hull is failing. Pull back.']],
  stall: [[O, 'You are stalling. Nose down, full power.'], [R, 'Too slow, Comet. Nose down.']],
  time: [[O, 'Thirty seconds, Halcyon.']],
  down: [[R, 'Comet is down. I repeat, Comet is down.'], [J, 'No, no, no. Comet!']],
  late: [[O, 'They are through. We lost them.']],
};
export const lineKey = (who, text) => { let h = 5381; for (const c of who + text) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0; return who.toLowerCase() + '-' + h.toString(36); };
export function allLines() { const out = []; const add = (l) => l?.forEach((x) => out.push(x)); for (const m of MISSIONS) { add(m.open); m.waves.forEach((w) => add(w.say)); add(m.core); add(m.win); } Object.values(CALLS).forEach(add); return out; }

// ---------------------------------------------------------------- save game
const KEY = 'sky-ace-save';
export const save = Object.assign({ credits: 0, jets: ['kestrel'], weapons: ['dagger'], jet: 'kestrel', weapon: 'dagger', stage: 0, best: {}, rank: {}, flown: false }, JSON.parse(localStorage.getItem(KEY) || '{}'));
export const persist = () => localStorage.setItem(KEY, JSON.stringify(save));
