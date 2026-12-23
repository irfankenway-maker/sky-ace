// Keeps the Steam Deck file up to date. It looks at the newest release on GitHub, downloads it next to the game while you play,
// checks it, and swaps it in under the same name, so the Steam shortcut and saves stay as they are. The new version starts from the button on the main menu, or next time.
const { app, net } = require('electron'); const fs = require('node:fs'), { createHash } = require('node:crypto');
const REPO = 'https://github.com/irfankenway-maker/sky-ace/releases', NAME = 'SkyAce-SteamDeck.AppImage', STALL = 60000;
const feed = process.env.SKY_ACE_UPDATES || `${REPO}/latest/download/latest.json`, fileOf = (v) => (process.env.SKY_ACE_UPDATES ? new URL(NAME, feed).toString() : `${REPO}/download/v${v}/${NAME}`);
const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
let have = app.getVersion(), busy = false;
exports.check = async (found = () => {}) => {
  const file = process.env.APPIMAGE; if (!file || busy) return null; busy = true; const part = file + '.update'; let out;
  try {
    const r = await net.fetch(feed, { cache: 'no-store', signal: AbortSignal.timeout(20000) }); if (!r.ok) return null;
    const n = await r.json(); if (!/^\d+\.\d+\.\d+$/.test(n.version) || !/^[0-9a-f]{128}$/.test(n.sha512) || !newer(n.version, have)) return null; found(n.version);
    const real = fs.realpathSync(file); fs.rmSync(part, { force: true }); out = await fs.promises.open(part, 'wx', 0o755);
    const stop = new AbortController(); let t = setTimeout(() => stop.abort(), STALL), size = 0; const h = createHash('sha512');
    try {
      const d = await net.fetch(fileOf(n.version), { cache: 'no-store', signal: stop.signal }); if (!d.ok) throw new Error('download ' + d.status);
      for await (const c of d.body) { clearTimeout(t); t = setTimeout(() => stop.abort(), STALL); size += c.length; if (size > n.size) throw new Error('too long'); h.update(c); await out.write(c); }
    } finally { clearTimeout(t); }
    if (size !== n.size || h.digest('hex') !== n.sha512) throw new Error('the download does not match');
    await out.sync(); await out.close(); out = null; fs.chmodSync(part, 0o755); fs.renameSync(part, real);   // one step, so the game is always whole
    return (have = n.version);
  } catch (e) { console.log('No update this time:', e.message); return null; } finally { try { await out?.close(); } catch {} try { fs.rmSync(part, { force: true }); } catch {} busy = false; }
};
