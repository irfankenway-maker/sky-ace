// Autopilot used by the tests. It flies with the same stick and buttons as a player: roll until the target is "up", then pull.
window.bot = (skill = 1) => {
  const g = sa.game, I = sa.input, p = g.p, T = sa.THREE; if (g.mode !== 'play') return; bot.n = (bot.n || 0) + 1; if (bot.n % 30 === 0) { bot.ex = (Math.random() - .5) * .5 * (1 - skill); bot.ey = (Math.random() - .5) * .5 * (1 - skill); }
  let t = g.target?.must ? g.target : null; if (!t) t = [...g.drones].filter((d) => d.must || d.T.gun && !d.T.site && !d.T.part).sort((a, b) => (b.must - a.must) * 1500 * skill + a.dist - b.dist)[0]; const out = { x: 0, y: 0, fire: false, boost: false, brake: false };
  const aim = new T.Vector3(); if (t) { aim.copy(t.pos).addScaledVector(t.vel, Math.min(1, t.dist / 700)); if ((t.T.site || t.T.part) && (bot.away = (bot.away || 0) - 1) > 0) aim.copy(p.pos).addScaledVector(new T.Vector3(p.fwd.x, .25, p.fwd.z), 500); else if ((t.T.site || t.T.part) && t.dist < (t.type === 'launcher' ? 0 : t.T.part ? 330 : 210)) bot.away = 150; } else aim.copy(p.pos).add(new T.Vector3(p.fwd.x, (450 - p.pos.y) / 900, p.fwd.z).multiplyScalar(500));
  // launchers sit in the canyon: line up along it, then dive down the river
  if (t?.type === 'launcher' && sa.world.canyonMap) {
    if (bot.t !== t) { bot.t = t; bot.leg = 0; const [dx, dz] = sa.world.canyonDir(t.pos.x, t.pos.z), k = (p.pos.x - t.pos.x) * dx + (p.pos.z - t.pos.z) * dz > 0 ? 1 : -1; bot.a = new T.Vector3(t.pos.x + dx * k * 850, 400, t.pos.z + dz * k * 850); }
    if (bot.leg === 0) { if (p.pos.distanceTo(bot.a) < 260) bot.leg = 1; else aim.copy(bot.a); } else if (t.dist < 250) bot.t = null;
  }
  if (g.inc) { aim.copy(p.pos).add(new T.Vector3(-p.fwd.z, .1, p.fwd.x).multiplyScalar(400)); out.brake = skill > .5 && p.speed > 120; }
  const go = aim.clone().sub(p.pos).normalize();
  // keep off the ground
  for (const s of skill > .5 ? [.6, 1.2, 1.8, 2.5, 3.2, 4] : [.7, 1.4, 2.2]) { const h = Math.max(0, sa.height(p.pos.x + p.vel.x * s, p.pos.z + p.vel.z * s)); if (p.pos.y + p.vel.y * s < h + 45) go.y = Math.max(go.y, .55 + (skill > .3 ? .35 : .1)); } 
   if (p.pos.y > 1300) go.y = Math.min(go.y, -.2); if (p.speed < 105) go.y = Math.min(go.y, .15); go.normalize();
  const l = go.clone().applyQuaternion(p.q.clone().invert()); l.x += bot.ex || 0; l.y += bot.ey || 0; const off = Math.atan2(Math.hypot(l.x, l.y), -l.z), ra = Math.atan2(l.x, l.y);
  out.x = Math.max(-1, Math.min(1, ra * 1.1)) * Math.min(1, off * 5); out.y = Math.max(-1, Math.min(1, off * 3 * Math.cos(ra))); if (Math.abs(ra) > 1.2 && off < .9) out.y = Math.max(out.y, -.3);
  out.boost = (t ? t.dist > 700 : true) && off < .4 || p.speed < 100; out.fire = !!t && t.dist < 800 && off < .2; if (g.locked && Math.random() < .03 + .05 * skill) I.missile = true; Object.assign(I, out); bot.out = out;
};
