# Sky Ace

A low-poly flight game for phones. Fly one jet through sunset canyons and shoot down 18 drones in three minutes. It installs as a web app and works offline.

- **Left thumb** steers. **Right thumb** fires, launches missiles and boosts.
- Hold a drone in the ring until it locks, then launch.
- Enemy missiles lose you if you turn hard or hide in a cloud.
- Fly under a rock arch for bonus points.
- Keyboard: arrows or WASD, Space to fire, E for a missile, Shift to boost, P to pause.

## Run it

```
npm install
npm run dev
```

`npm run build && npm run preview`, then `npm test` flies the game with real touches and an autopilot (needs Playwright with Chromium).

Built with Three.js and Vite. The models, terrain, music and sounds are all made in code, so there are no asset files to load.

| File | What it does |
|---|---|
| `src/game.js` | Flight, weapons, drones, mission. Balance numbers are at the top |
| `src/world.js` | Canyons, river, clouds, arches |
| `src/models.js`, `src/fx.js`, `src/sky.js` | Jet and drones, smoke and explosions, sunset |
| `src/audio.js`, `src/hud.js`, `src/input.js` | Sound, on-screen display, controls |
