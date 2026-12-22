// Pictures of every place from the air, and what each one costs to draw. Usage: node scripts/places.mjs [filter] [time numbers, e.g. 1,3]
import { createRequire } from 'node:module'; import fs from 'node:fs'; const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
fs.mkdirSync('shots', { recursive: true }); const HOURS = { canyon: [5, 1], night: [3], islands: [1, 7], farm: [8, 1], desert: [6, 0], lakes: [5, 2], ice: [2, 9], city: [4, 1], town: [8, 3], gulf: [6, 4] };
const only = process.argv[2] || '', hrs = process.argv[3]?.split(',').map(Number), jobs = Object.entries(HOURS).filter(([k]) => k.match(only)).flatMap(([k, h]) => (hrs || h).map((x) => [k, x])); let j = 0;
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
await Promise.all([0, 1, 2, 3].map(async () => {
  const p = await b.newPage({ viewport: { width: 832, height: 384 } }); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !m.text().includes('GL Driver') && console.log(m.text().slice(0, 1500)));
  await p.goto('http://localhost:4173/?debug'); await p.waitForFunction(() => window.sa, null, { timeout: 60000 }); await p.addStyleTag({ content: '#ui,#menu,#hud,#boot,#legend{display:none!important}' });
  while (j < jobs.length) {
    const [id, hour] = jobs[j++]; const r = await p.evaluate(([id, hour]) => { const t = performance.now(); sa.loadWorld(id, hour); const ms = Math.round(performance.now() - t); sa.setState('play'); window.busy = true; sa.world.update(5); let hi = 0, land = 0, n = 0; for (let x = -2200; x <= 2200; x += 50) for (let z = -2200; z <= 2200; z += 50) if (Math.hypot(x, z) < 2200) { const h = sa.height(x, z); n++; hi = Math.max(hi, h); if (h > 200) land++; } return { ms, hi: Math.round(hi), over200: (100 * land / n).toFixed(1) + '%', sites: sa.world.sites.length, sea: sa.world.sea.length, nodes: sa.world.nodes.length, arches: sa.world.arches.length }; }, [id, hour]);
    let info; for (const [k, x, y, z, yaw, pitch] of [['a', 0, 230, 1500, 0, -.1], ['b', -900, 120, -200, -1.2, -.04], ['c', 1500, 700, 1500, .75, -.42]]) {
      info = await p.evaluate(([x, y, z, yaw, pitch]) => { const c = sa.cam; c.position.set(x, Math.max(y, sa.height(x, z) + 60), z); c.up.set(0, 1, 0); c.rotation.order = 'YXZ'; c.rotation.set(pitch, yaw, 0); c.children.forEach((o) => (o.visible = false)); sa.game.jet.visible = false; for (const a of sa.game.allies) a.obj.visible = false; sa.renderer.render(sa.scene, c); return { calls: sa.renderer.info.render.calls, tris: sa.renderer.info.render.triangles }; }, [x, y, z, yaw, pitch]); await p.locator('#gl').screenshot({ path: `shots/p_${id}_${hour}${k}.png` }); r['tris_' + k] = Math.round(info.tris / 1000) + 'k/' + info.calls; }
    console.log(id, hour, JSON.stringify(r));
  }
})); await b.close();
