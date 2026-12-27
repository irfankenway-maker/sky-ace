# Sky Ace

A low-poly air combat game for phones. You are Comet, flight lead of Halcyon squadron, with three wingmen who follow your orders without a word. It installs as a web app and works offline.

- **Campaign**: nine story missions over farmland, desert, islands, sea ice, canyon plains and three cities, at different times of day and in different weather, against MiG and Sukhoi fighters, bombers, tanks, missile sites, radars, frigates and one very large drone.
- **Long War**: a run of seven random sorties of twelve kinds: dogfights, tank columns, ship hunts, bomber raids and ace duels, but also guarding a transport, holding the line, stopping cruise missiles, raiding an airfield, burning a fuel convoy and chasing a radar plane. Some routes have a twist (no wingmen, an ace on your tail) and a better reward. Pick a route and an upgrade each time. 44 upgrades in six families (missiles, guns, flying, hull, decoys, support); three from one family switch on its bonus, risky deals give a lot and take something back, and two times per run you can ask for new cards. One life, but credits, jets and permanent upgrades stay.
- **Places**: ten maps and ten skies (sunrise, clear day, noon, golden hour, sunset, dusk, moonlight, cold morning, storm, northern lights). Long War mixes them and avoids repeats.
- **Hangar**: F-16C, F/A-18E, A-10C, F-14D, F-15C, Su-35S, Su-37, F-35A and F-22A, each best at something and with real weaknesses; sixteen special weapons (missiles, bombs, rockets, a laser), and permanent upgrades.
- **Paint shop**: every jet can wear its own colours: fourteen ready-made schemes, eleven camouflage patterns, any colour on five parts, and a matt, satin or metal finish. Free, live on the jet, and kept for each jet.
- **Cockpits**: every jet has its own, laid out after the real one, with working dials, radar and stores displays (the F-35 has one screen across the whole panel and no head-up display), and a stick and throttle that move with you.
- **Free Play**: a relaxed mode switched on and off from the main menu: everything unlocked, weapons that never run out, no clock, and nothing can bring you down. It has its own save, so your progress stays as it was.
- **Difficulty**: Cadet, Fighter pilot (the standard) or Ace, on every briefing, on the Long War page and in Settings. It counts in the campaign and the Long War.

## Controls

- **Left thumb**: drag to turn, climb and dive. Let go and the jet levels itself. Collision help steers you off cliffs and buildings.
- **Right thumb**: missile (launch when the yellow brackets around your target turn red), special weapon, target (tap for the next one, hold to look at it), and a throttle: the further up, the more power; down brakes. Guns fire by themselves.
- **Speed**: hold the throttle to gain or lose speed; let go and the jet carries it, easing back to cruise slowly. Climbs and hard turns cost speed, dives give it back, and too slow is a stall. Power and brakes together in a turn (on a phone, brakes all the way down) pull a High-G turn. **Boost meter** in Settings brings back the older speed control.
- **Eye button**: switch between the cockpit and the view from behind.
- **Flares**: one press throws off every missile chasing you, then they need a few seconds to reload. The button lights up when a missile is on its way.
- **Map**, top left on a phone and bottom right with a controller: arrows are aircraft and point where they fly, squares are ground targets, darts are missiles.
- **Squadron button**: attack my target, pick your own targets, cover me, form up on me.
- **Controller**: left stick steers, R2 and L2 speed up and slow down, B missile, X special, L1 flares, Y target, A guns, D-pad squadron orders, right stick looks around, and clicking it switches to the cockpit. **Change controls** in Settings puts any action on any button, two buttons each, and can swap the sticks.
- **Reset progress**: in Settings on the main menu. It asks first; settings, controls and paint jobs stay, and Free Play has its own save.
- **Frame rate limit**: 30, 45, 60, 90 or 120 in Settings and in the pause menu. The game plays at the same speed at every rate. Pictures always stay on screen equally long, so a limit that doesn't fit the screen becomes the nearest one that does (60 on a 90 Hz screen is a steady 45), and Settings says so. A limit never costs sharpness.
- Settings has **Expert flight** (roll, pull, stall), and switches for automatic guns and collision help.
- Keyboard: arrows or WASD, Space guns, E missile, R special, G flares, T next target, F look at it, V cockpit, Shift boost, Q brake, 1 to 4 orders, P pause.

## Steam Deck

Download `SkyAce-SteamDeck.AppImage` from [Releases](../../releases/latest); the setup steps are on that page. It is the same game in an Electron window (`deck/`). To publish a new one, change the version in `deck/package.json` and push to `main`.

On opening, the Deck game puts its own pictures (`deck/art/`) into the Steam library (`deck/art.cjs`; check with `node --test deck/art.test.mjs`).

## Run it

```
npm install
npm run dev
```

`npm run build && npm run preview`, then `npm test` flies the game with real touches and an autopilot (needs Playwright with Chromium). `node scripts/goals.mjs` checks every kind of Long War sortie, `node scripts/missions.mjs` measures how often the autopilot wins each, `node scripts/places.mjs` takes a picture of every place, `node scripts/cockpits.mjs` one of every cockpit, and `node scripts/weapons.mjs` fires every special weapon at a target. `node scripts/paint.mjs` tries the paint shop and Free Play, `node scripts/controls.mjs` the controller layout and the throttle, `node scripts/speed.mjs` how the jet gains and loses speed, and `node scripts/target.mjs` takes pictures of the target markers.

Built with Three.js and Vite. The models, terrain and sound effects are made in code. The flight song is "Cleared to Engage", made with Suno and edited by `tools/song.py`. The other music is written by `tools/music.py` and played on the FluidR3 orchestra soundfont. The radio is read, not spoken: every line is in `src/chatter.js`, `src/radio.js` decides who says what and when, and each line opens with its own burst of static.

| File | What it does |
|---|---|
| `src/goals.js` | Long War sorties with a goal of their own: transport, cruise missiles, convoy, airfield |
| `src/chatter.js`, `src/radio.js` | What the radio says, and the director that picks it |
| `src/update.js` | Finds new versions and applies them from the main menu |
| `src/notes.js` | Patch notes, shown from the main menu. Add an entry for every new version, or the build stops |
| `src/campaign.js` | Story, missions, Long War, upgrades, jets, weapons, difficulty, prices, saved progress |
| `src/game.js` | Flight, weapons, enemies, wingmen, collision help. Balance numbers are at the top |
| `src/world.js`, `src/places.js` | The land of the ten maps; what stands and moves on it (towns, roads, traffic, trees, weather) |
| `src/models.js`, `src/fx.js`, `src/sky.js` | Jets and enemies, smoke and explosions, skies |
| `src/cockpit.js` | The nine cockpits: one short layout for each jet, and the instruments they share |
| `src/paint.js` | Factory colours, schemes, camouflage patterns, and the shader that puts them on a jet |
| `src/audio.js`, `src/hud.js` | Sound, on-screen display |
| `src/input.js`, `src/pad.js` | Touch and keyboard, controller |
