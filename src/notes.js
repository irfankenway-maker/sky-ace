// Patch notes, newest first, written for the player. Every release needs an entry: the build stops when the newest one here is not the version in package.json.
// Each line starts with what it is: new, better or fixed.
export const NOTES = [
  { v: '4.5.0', d: '2026-12-27', t: 'See what changed', l: [
    ['new', 'Patch notes in the game, back to the first flight.'],
    ['new', 'After an update, the main menu marks them as new until you open them.'],
    ['fixed', 'The update notice no longer covers your credits or the Install button.']] },
  { v: '4.4.5', d: '2026-12-25', t: 'Quicker controls', l: [
    ['fixed', 'With a frame rate limit on, the controls no longer stay late after a busy moment.'],
    ['fixed', 'The picture no longer turns softer and sharper again and again.'],
    ['better', 'A fast phone that cannot hold 120 shows an even 60 instead of stuttering.'],
    ['better', 'Settings says which frame rate you really get.']] },
  { v: '4.4.4', d: '2026-12-25', t: 'A smooth 60', l: [
    ['fixed', 'A limit of 60, in the game and on the Steam Deck, no longer stutters.'],
    ['fixed', 'A frame rate limit no longer makes the picture blurry.'],
    ['better', 'A limit your screen cannot show evenly becomes the nearest one it can, such as 45 for 60 on a 90 Hz phone.'],
    ['better', 'Guns fire equally fast at every frame rate.']] },
  { v: '4.4.2', d: '2026-12-24', t: 'New layout for controllers', l: [
    ['better', 'With a controller, the map sits bottom left and the weapons bottom right.'],
    ['better', 'Squad orders open above the map. Target names keep clear of both corners.']] },
  { v: '4.4.1', d: '2026-12-23', t: 'Fair arrivals', l: [
    ['fixed', 'Enemies no longer appear right in front of you.'],
    ['new', 'Each new wave tells you which side it comes from.'],
    ['better', 'Transport planes have twice the health.'],
    ['better', 'New enemies wait a little before their first missile, and a cleared wave repairs you more.']] },
  { v: '4.4.0', d: '2026-12-23', t: 'A weapon for every job', l: [
    ['new', 'Sixteen special weapons, each with its own job, from long-range missiles to bombs, rockets and a laser.'],
    ['new', 'Bombs show where they will land. The SAAM missile only hits while you keep its target inside the circle.'],
    ['better', 'Fights happen at short, medium and long range, and further apart than before.'],
    ['new', 'The MiG-31 attacks from very far away.'],
    ['new', 'Long War upgrades for short and for long range.']] },
  { v: '4.3.0', d: '2026-12-23', t: 'Radio chatter', l: [
    ['new', 'About 900 radio lines from control, your squad and the enemy, as subtitles with static. The recorded voices are gone.'],
    ['new', 'The main menu says when an update is ready and installs it.'],
    ['fixed', '“Cover me” no longer draws every enemy missile away from you.']] },
  { v: '4.2.0', d: '2026-12-23', t: 'More Long War sorties', l: [
    ['new', 'Guard a transport, hold the line, stop cruise missiles, raid an airfield, burn a fuel convoy or chase a radar plane.'],
    ['new', 'Some routes have a twist, such as no wingmen, and pay a better reward.']] },
  { v: '4.1.0', d: '2026-12-23', t: 'Start over', l: [
    ['new', 'Reset progress, in Settings on the main menu. It shows what goes and what stays before you decide.']] },
  { v: '4.0.0', d: '2026-12-23', t: 'Flares and a cleaner screen', l: [
    ['new', 'Flares throw off every missile behind you, then need time to reload.'],
    ['new', '44 Long War upgrades in six families. Three from one family switch on a bonus.'],
    ['better', 'A bigger, square map with arrows for aircraft, squares for ground targets, and missiles. On phones it sits top left.'],
    ['better', 'A smaller crosshair and less on the screen.']] },
  { v: '3.9.0', d: '2026-12-23', t: 'Frame rate limit', l: [
    ['new', 'Choose 30, 45, 60, 90 or 120 frames a second.'],
    ['better', 'Settings fit on small phones.']] },
  { v: '3.8.0', d: '2026-12-22', t: 'Every jet has a job', l: [
    ['better', 'Every jet is worth flying, with strengths and weaknesses shown in the hangar.'],
    ['fixed', 'Free Play stays on after you close the game.']] },
  { v: '3.7.0', d: '2026-12-22', t: 'Throttle and targets', l: [
    ['new', 'A throttle with weight: the jet carries its speed when you let go. The boost meter is still in Settings.'],
    ['new', 'High-G turn: hold power and brakes together in a turn. On a phone, pull the throttle all the way down.'],
    ['new', 'Put any action on any controller button.'],
    ['better', 'You can always see which enemy you are aiming at.'],
    ['new', 'Free Play on phones, and difficulty on every briefing.']] },
  { v: '3.6.0', d: '2026-12-22', t: 'Paint shop and the F-35', l: [
    ['new', 'The F-35A, with its own cockpit.'],
    ['new', 'Colours and camouflage for every jet.'],
    ['new', 'Free Play: everything unlocked, and nothing can bring you down.'],
    ['better', 'Higher seat and slimmer frames in every cockpit, so you see more sky.']] },
  { v: '3.5.0', d: '2026-12-22', t: 'Cockpits', l: [
    ['new', 'A cockpit for every jet, laid out like the real one.'],
    ['new', 'The Su-37 and the F-15C.'],
    ['new', 'Seven more special weapons, eleven in all.'],
    ['better', 'Tougher enemies, with three difficulty levels.']] },
  { v: '3.4.0', d: '2026-12-22', t: 'New places', l: [
    ['new', 'Farmland, desert, autumn lakes and two cities, with roads, traffic and weather.'],
    ['new', 'Ten skies, from sunrise to northern lights.'],
    ['new', 'Three story missions.'],
    ['better', 'Far fewer mountains.']] },
  { v: '3.1.0', d: '2026-12-22', t: 'Steam Deck', l: [
    ['new', 'Sky Ace on the Steam Deck, with every screen made for a controller.'],
    ['new', 'A five-minute flight song, and updates that install themselves (3.2).']] },
  { v: '3.0.0', d: '2026-12-22', t: 'Real jets and the Long War', l: [
    ['new', 'Real fighter jets, missile lock and ground targets.'],
    ['new', 'Three wingmen who follow your orders.'],
    ['new', 'Long War: seven sorties on one life, with an upgrade after each. Credits, jets and hangar upgrades stay.'],
    ['new', 'Collision help steers you away from cliffs.']] },
  { v: '2.0.0', d: '2026-12-22', t: 'Story campaign', l: [
    ['new', 'A story campaign, a hangar and an orchestra.']] },
  { v: '1.0.0', d: '2026-12-22', t: 'First flight', l: [
    ['new', 'Sunset dogfights over the canyon, on your phone.']] },
];
const num = (v) => String(v || '0').split('.').reduce((a, n) => a * 1000 + +n, 0);
export const after = (v, seen) => num(v) > num(seen);   // is v newer than the last one the player looked at?
const KIND = { new: 'New', better: 'Better', fixed: 'Fixed' }, $ = (id) => document.getElementById(id);
const day = (d) => new Date(d + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
function show(i, first) {
  const n = NOTES[i], L = [...$('vers').children]; L.forEach((b, k) => { b.classList.toggle('sel', k === i); b.setAttribute('aria-current', k === i); }); if (!first) L[i].classList.remove('un'); L[i].scrollIntoView({ block: 'nearest' });
  $('noteT').textContent = n.t; $('noteD').textContent = `Version ${n.v}, ${day(n.d)}`; $('noteL').innerHTML = n.l.map(([k, t], j) => `<li style="--n:${j}"><b class="${k}">${KIND[k]}</b><span>${t}</span></li>`).join(''); const c = $('note'); c.scrollTop = 0; c.classList.remove('in'); void c.offsetWidth; c.classList.add('in'); more();
}
// Arrows under the list and under a long note, for as long as there is more below.
function more() { for (const [box, arrow] of [['vers', 'versMore'], ['note', 'noteMore']]) { const e = $(box); $(arrow).classList.toggle('on', e.scrollHeight - e.clientHeight - e.scrollTop > 12); } }
export function openNotes(seen, tap) {
  $('vers').onscroll = $('note').onscroll = window.onresize = $('note').onanimationend = more;
  $('vers').innerHTML = NOTES.map((n, i) => `<button data-k="${n.v}" style="--n:${Math.min(i, 9)}" class="${after(n.v, seen) ? 'un' : ''}"><span>${n.v}</span><small>${n.t}</small></button>`).join('');
  [...$('vers').children].forEach((b, i) => (b.onclick = () => { if (b.classList.contains('sel')) return; tap(); show(i); })); show(0);
}
