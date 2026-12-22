# Sky Ace

A low-poly air combat game for phones. You are Comet, the newest pilot in Halcyon squadron: six story missions over five maps, four jets, three missile types and one very large drone. It installs as a web app and works offline.

- **Left thumb**: drag sideways to roll, pull down to climb. Roll into a turn, then pull.
- **Right thumb**: guns, missile, boost and brake. Hold a target in the ring until it locks, then launch.
- You can loop, stall and crash. **Easy steering** in Settings levels the jet for you and keeps it off the rocks.
- Enemy missiles lose you if you turn hard or hide in a cloud.
- Keyboard: arrows or WASD, Space to fire, E for a missile, Shift to boost, Q to brake, P to pause.

## Run it

```
npm install
npm run dev
```

`npm run build && npm run preview`, then `npm test` flies the game with real touches and an autopilot (needs Playwright with Chromium).

Built with Three.js and Vite. The models, terrain and sound effects are made in code. The music is written by `tools/music.py` and played on the FluidR3 orchestra soundfont; the radio voices are made by `tools/voices.py` with the Kokoro speech model. Run `node tools/lines.mjs | python tools/voices.py MODEL_DIR` after changing any radio line.

| File | What it does |
|---|---|
| `src/campaign.js` | Story, missions, radio lines, jets, missiles, prices, saved progress |
| `src/game.js` | Flight, weapons, drones, mission. Balance numbers are at the top |
| `src/world.js` | The five maps |
| `src/models.js`, `src/fx.js`, `src/sky.js` | Jets and drones, smoke and explosions, skies |
| `src/audio.js`, `src/hud.js`, `src/input.js` | Sound, on-screen display, controls |
