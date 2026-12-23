// Autopilot for the tests: one stick, the missile button, the throttle and the occasional order, like a player.
window.bot = (skill = 1) => {
  const g = sa.game, I = sa.input, p = g.p, T = sa.THREE; if (g.mode !== 'play') return; bot.n = (bot.n || 0) + 1; if (bot.n % 30 === 0) { bot.ex = (Math.random() - .5) * .5 * (1 - skill); bot.ey = (Math.random() - .5) * .4 * (1 - skill); }
  let t = g.target; if (t && !t.must && bot.n % 40 === 0 && g.drones.some((d) => d.must)) I.next = true; const aim = new T.Vector3(); let boost = false, brake = false;
  if (g.friend && bot.n % 20 === 0) { const l = g.drones.filter((d) => d.prey); if (l.length && !t?.prey) t = g.target = l[0]; }
  if (t) { aim.copy(t.pos).addScaledVector(t.vel, Math.min(1, t.dist / 900)); const low = t.T.site || t.T.part, near = low ? 260 : 120; if (t.dist < near) bot.away = 110; if ((bot.away = (bot.away || 0) - 1) > 0) aim.copy(p.pos).add(new T.Vector3(p.fwd.x, .25, p.fwd.z).multiplyScalar(400)); else if (low && t.dist > 700) aim.y += 140; boost = t.dist > 900 && t.ang < .5; brake = t.ang > 1 && t.dist < 600 && skill > .5; } else aim.copy(p.pos).add(new T.Vector3(p.fwd.x, (450 - p.pos.y) / 900, p.fwd.z).multiplyScalar(500));
  if (g.inc && skill > .25) { aim.copy(p.pos).add(new T.Vector3(-p.fwd.z, .1, p.fwd.x).multiplyScalar(400)); brake = false; }
  const go = aim.sub(p.pos).normalize(); let yaw = Math.atan2(-go.x, -go.z) - p.yaw; yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw)); const pit = Math.asin(go.y) - p.pitch;
  const c = (v) => Math.max(-1, Math.min(1, v)); I.x = c(-yaw * 2.4 + (bot.ex || 0)); I.y = c(pit * 2.6 + (bot.ey || 0)); I.fire = false;
  if (sa.settings.speed === 'throttle') { const v = p.speed, hard = (g.inc && skill > .25 || t && t.ang > .8 && t.dist < 800) && v > 125; boost = boost && v < 240 || v < 135 || hard; brake = hard || brake && v > 115 && !boost; }   // watches its speed, and pulls High-G turns when it matters
  I.boost = boost; I.brake = brake;
  if (g.inc && g.flareWait <= 0 && g.inc.p.distanceTo(p.pos) < 500 && Math.random() < .03 + .07 * skill) I.flare = true;
  if (g.locked && Math.random() < .02 + .06 * skill) I.missile = true; if (g.marks?.length >= Math.min(2, g.W.n) && Math.random() < .01 + .02 * skill) I.special = true;
  if (t && ['rocket', 'laser'].includes(g.W.kind) && t.ang < .08 && t.dist < 800 && Math.random() < .03 + .05 * skill) I.special = true;
};
