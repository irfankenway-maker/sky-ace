// The radio: decides who says what, and when. Lines are shown as subtitles, blue for friends and red for enemies, each with its own burst of static.
import { TALK, PRIO, REST, ODDS, CROPS, NAMES, POOLS, OURS } from './chatter.js';

const TOWNS = ['farm', 'town', 'city', 'gulf', 'islands'], SKY = { 3: 'dark', 9: 'dark', 7: 'storm', 0: 'sunny', 5: 'sunny', 6: 'sunny', 8: 'sunny' }, WING = { R: 'Rook', J: 'Juno', B: 'Brick' };
const POOL = { ...POOLS, L: ['Leviathan bridge', 'Leviathan gunnery'] }, FOES = new Set(['Magpie', 'Blackthorn', 'Leviathan', 'Orchard Control', 'Orchard Eye']);
const any = (l) => l[(Math.random() * l.length) | 0], mix = (l) => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [l[i], l[j]] = [l[j], l[i]]; } return l; };
const flier = (d) => !d.T.site && !d.T.part && !d.T.path && !d.T.big && !d.T.ace, live = (d) => d && !d.gone;
const time = (s) => Math.max(1.7, 1.05 + s.length * .046);   // long enough to read while flying

const OPEN = new Set(['open', 'win', 'late', 'down']);

export function makeRadio({ game, box, sound, ground = () => 0 }) {
  const used = new Map(), rest = new Map(), names = new WeakMap(); let crops = mix(CROPS), given = 0, now = 0, quiet = 3, clear = 0; const [who, text] = box.children;
  // Orchard pilots get a call sign the first time they speak, two to a fruit
  const sign = (d) => { if (!names.has(d)) names.set(d, `${crops[(given >> 1) % crops.length]} ${given++ % 2 + 1}`); return names.get(d); };

  // Everyone who could speak right now. `about` is the one it is about: shot down, hit or attacking.
  function cast(about) {
    const c = { O: 'Sable', C: NAMES.C }, D = game.drones, F = mix(D.filter(flier)), W = game.allies.map((f) => f.name), run = !!game.run, ace = D.find((d) => d.T.ace), hit = about?.T;
    for (const k in WING) if (W.includes(WING[k])) c[k] = WING[k]; const w = mix(W); if (w[0]) c.w = w[0]; if (w[1]) c.v = w[1];
    if (hit && flier(about)) { c.E = sign(about); c.foe = hit.name; F.splice(F.indexOf(about) >>> 0, 1); } else if (F[0]) { const d = F.shift(); c.E = sign(d); c.eo = d; } if (F[0]) { c.F = sign(F[0]); c.fo = F[0]; }
    const has = (f) => hit && f(about) || D.some(f), ground = (d) => d.T.site && !d.T.sea && !d.drive;
    if (has(ground)) c.G = POOL.G; if (has((d) => d.T.sea)) c.S = POOL.S; if (has((d) => d.T.big && !d.T.flee)) c.H = POOL.H; if (has((d) => d.drive)) c.K = POOL.K; if (has((d) => d.T.flee)) c.A = NAMES.A;
    if (ace || hit?.ace) { if (run) c.N = NAMES.N; else c.M = NAMES.M; } if (game.boss && !game.boss.fall) c.L = POOL.L; if (game.friend?.hp > 0) c.T = NAMES.T; if (TOWNS.includes(game.mission?.map)) c.P = game.mission.map === 'city' ? ['Meridian Tower'] : POOL.P;
    return c;
  }
  // At the start and the end of a flight the enemy is not on the screen, but still on the radio.
  const anyone = () => ({ E: `${any(crops)} 1`, F: `${any(crops)} 3`, G: POOL.G, S: POOL.S, H: POOL.H, K: POOL.K, A: NAMES.A, N: NAMES.N, T: NAMES.T, P: game.mission?.map === 'city' ? ['Meridian Tower'] : POOL.P });
  // Pick a conversation nobody has heard lately, that the people in the air can actually have.
  function pick(topic, about) {
    const all = TALK[topic]; if (!all) return null; const c = { ...(OPEN.has(topic.split('_')[0]) ? anyone() : null), ...cast(about) }, n = game.mine || 0, seen = used.get(topic) || used.set(topic, new Set()).get(topic);
    const ok = all.filter((x) => x.every(([w, s]) => c[w] && (!s.includes('{n}') || n > 2) && (!s.includes('{foe}') || c.foe) && (!s.includes('{E}') || c.E) && (!s.includes('{w}') || c.w))); if (!ok.length) return null;
    let fresh = ok.filter((x) => !seen.has(x)); if (!fresh.length) { for (const x of ok) seen.delete(x); fresh = ok; } const x = any(fresh); seen.add(x);
    const at = {}, jet = game.J.name; let last = null;
    return x.map(([w, s]) => { let name = c[w]; if (Array.isArray(name)) { if (last === w || !(w in at)) at[w] = w in at ? 1 - at[w] : 0; name = name[at[w] % name.length]; } last = w;
      return { name, foe: !OURS.has(w), text: s.replace(/\{(\w+)\}/g, (_, k) => k === 'jet' ? jet : k === 'n' ? n : c[k]), by: w === 'E' ? c.eo : w === 'F' ? c.fo : null }; });
  }

  const R = {
    q: [], t: 0, cur: null, on: true, log: null,
    clear() { R.q.length = 0; R.t = 0; R.cur = null; box.className = ''; },
    reset() { R.clear(); rest.clear(); crops = mix(CROPS); given = 0; quiet = 3; clear = 0; },
    // the story: written lines, in order
    push(lines, first) { if (!lines?.length) return; if (first) R.clear(); add(lines.map(([name, s]) => ({ name, text: s, foe: FOES.has(name) })), first ? 5 : 4); },
    // something happened: talk about it if there is anything to say and nobody has more important things to say
    chat(topic, about) {
      const key = topic.split('_')[0], p = PRIO[key] || 2; if (now < (rest.get(key) || 0) || Math.random() > (ODDS[key] ?? 1)) return false; if (busy() > p || busy() === p && R.q.length > 1) return false;
      const l = (key === 'win' && Math.random() < .3 ? null : pick(topic, about)) || (key !== topic ? pick(key, about) : null); if (!l) return false;
      rest.set(key, now + (REST[key] || 6)); add(l, p); return true;
    },
    step(dt) {
      now += dt; if (R.t > 0 && (R.t -= dt) > 0) return;
      while (R.q.length) { const l = R.q[0], late = l.p === 2 && now - l.at > 5 && l.head, gone = l.by && !live(l.by); if (!late && !gone) break; const id = l.id; R.q = R.q.filter((x) => x.id !== id); }
      const l = R.q.shift(); if (l) return show(l);
      if (R.cur) { R.cur = null; box.className = ''; quiet = 2.2 + Math.random() * 3.6; }
      if (game.coaching || game.result || game.dead || game.mode !== 'play' || game.incoming) return; if ((quiet -= dt) <= 0) { idle(); quiet = 2.5 + Math.random() * 3; }
    },
  };
  let ids = 0; const busy = () => Math.max(R.cur?.p || 0, ...R.q.map((x) => x.p));
  function add(l, p) {
    const b = busy(), id = ++ids; l.forEach((x, i) => { x.p = p; x.id = id; x.at = now; x.head = !i; });
    if (b && p > b) { R.q.length = 0; if (p >= 3) R.t = 0; else R.t = Math.min(R.t, .5); } R.q.push(...l);
  }
  function show(l) {
    R.cur = l; R.t = time(l.text); if (!R.on) return; R.log?.push(l); who.textContent = l.name; text.textContent = l.text; box.className = ''; void box.offsetWidth; box.className = l.foe ? 'on foe' : 'on'; sound(l.foe, l.text.length);
  }
  // Nothing going on: the squadron, the enemy and the people below talk among themselves.
  function idle() {
    const D = game.drones, g = game, L = [], put = (t, w, wait = 0) => { if (now >= (rest.get('i:' + t) || 0)) L.push([t, w, wait]); }, map = g.mission.map === 'night' ? 'canyon' : g.mission.map, F = D.filter(flier).length, ace = D.some((d) => d.T.ace), high = g.p.pos.y - Math.max(0, ground(g.p.pos.x, g.p.pos.z));
    if (g.allies.length) put('idle', 5); else put('alone', 4); if (F > 1) put('foe', 5); if (F === 1 && D.length < 4) put('foesolo', 4, 25);
    if (D.some((d) => d.T.site && !d.T.sea && !d.drive)) put('foeground', 2.5); if (D.some((d) => d.T.sea)) put('foeship', 3); if (D.some((d) => d.T.big && !d.T.flee)) put('foebomber', 3); if (D.some((d) => d.drive)) put('foetruck', 4); if (D.some((d) => d.T.flee)) put('foeradar', 4);
    put('at_' + map, 2.5, 45); if (SKY[g.mission.palette]) put(SKY[g.mission.palette], 1.6, 60); put('jet_' + g.kind, 2.2, 50); if (high < 70) put('lowfly', 3, 60); if (g.p.speed > 260) put('fast', 2, 80); if (g.hull < g.hullMax * .45) put('hurt', 4, 35); if (g.mine > 5) put('many', 1.6, 60);
    if (ace && !g.run) put('magpie', 9); if (D.some((d) => d.type === 'engine')) put('leviathan', 7);
    let k = Math.random() * L.reduce((n, x) => n + x[1], 0); for (const [t, w, wait] of L) if ((k -= w) <= 0) { const l = pick(t); if (l) { rest.set('i:' + t, now + wait); add(l, 1); } return; }
  }
  return R;
}
