// Renders the app icons and install screenshot from the game itself.
import { createRequire } from 'node:module'; import fs from 'node:fs'; const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 512, height: 512 } }); await p.goto('http://localhost:4173/?debug'); await p.waitForFunction(() => window.sa);
const shot = (d) => p.evaluate((d) => {
  const { game: g, cam, scene, renderer: r, THREE: T, world, fx } = sa; world.group.visible = false; cam.children.forEach((c) => (c.visible = false)); scene.children.forEach((o) => { if (o.renderOrder === 4 || o.renderOrder === 5) o.visible = false; });
  const j = g.jet; j.position.set(0, 0, 0); j.rotation.set(.62, .35, -.5, 'YXZ'); j.userData.flames.forEach((f) => f.scale.set(1, 1, 1.5));
  const S = new T.Vector3(.32, .105, -1).normalize(); cam.up.set(0, 1, 0); cam.position.copy(S).multiplyScalar(-d).add(new T.Vector3(0, 0, 0)); cam.lookAt(0, 0, 0); cam.fov = 34; cam.aspect = 1; cam.updateProjectionMatrix(); r.setPixelRatio(1); r.setSize(512, 512, false); r.render(scene, cam); return r.domElement.toDataURL('image/png');
}, d);
const save = (n, u) => fs.writeFileSync(`public/${n}`, Buffer.from(u.split(',')[1], 'base64')); save('icon-512.png', await shot(36)); save('icon-maskable.png', await shot(46));
await b.close();
