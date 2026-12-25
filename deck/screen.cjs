// How fast the Deck's screen really is, and what its limiter is set to. Gamescope writes both on the root window of the first X server. The game's own X server is never told:
// with the Deck's limit at 60 an OLED screen runs at 60, while the browser inside the game goes on believing in 90. Only reads; anywhere else than on a Deck it finds nothing and stays quiet.
const net = require('node:net'), NAMES = ['GAMESCOPE_DISPLAY_REFRESH_RATE_FEEDBACK', 'GAMESCOPE_FPS_LIMIT'];
// One conversation with an X server: say hello, ask for the two names, then for their numbers. done([hz, limit]) or done(null).
function ask(path, done) {
  let buf = Buffer.alloc(0), step = 0, root = 0, over = false; const atoms = [], got = [0, 0], s = net.connect(path), end = (v) => { if (over) return; over = true; clearTimeout(t); s.destroy(); done(v); }, t = setTimeout(() => end(null), 1500);
  s.on('error', () => end(null)); s.on('close', () => end(null)); s.on('connect', () => { const b = Buffer.alloc(12); b[0] = 0x6c; b.writeUInt16LE(11, 2); s.write(b); });
  s.on('data', (d) => {
    buf = Buffer.concat([buf, d]);
    if (step === 0) {
      if (buf.length < 8) return; const len = 8 + buf.readUInt16LE(6) * 4; if (buf[0] !== 1) return end(null); if (buf.length < len) return;
      const at = 40 + ((buf.readUInt16LE(24) + 3) & ~3) + buf[29] * 8; if (at + 4 > len) return end(null); root = buf.readUInt32LE(at); buf = buf.subarray(len); step = 1;
      for (const n of NAMES) { const b = Buffer.alloc(8 + ((n.length + 3) & ~3)); b[0] = 16; b[1] = 1; b.writeUInt16LE(b.length / 4, 2); b.writeUInt16LE(n.length, 4); b.write(n, 8, 'latin1'); s.write(b); } // InternAtom, only if it exists
    }
    while (step > 0 && buf.length >= 32) {
      if (buf[0] === 0) return end(null); const len = 32 + (buf[0] === 1 ? buf.readUInt32LE(4) * 4 : 0); if (buf.length < len) return; const m = buf.subarray(0, len); buf = buf.subarray(len); if (m[0] !== 1) continue;
      if (step === 1) { atoms.push(m.readUInt32LE(8)); if (atoms.length < 2) continue; if (!atoms[0]) return end(null); step = 2; for (const a of atoms) { const b = Buffer.alloc(24); b[0] = 20; b.writeUInt16LE(6, 2); b.writeUInt32LE(root, 4); b.writeUInt32LE(a || atoms[0], 8); b.writeUInt32LE(0, 12); b.writeUInt32LE(0, 16); b.writeUInt32LE(1, 20); s.write(b); } } // GetProperty
      else { const i = step - 2; if (atoms[i] && m[1] === 32 && m.readUInt32LE(16) > 0) got[i] = m.readUInt32LE(32); if (++step === 4) return end(got); }
    }
  });
}
// Looks every two seconds and calls fn({ hz, limit }) when something changed.
exports.watch = (fn, { path = '/tmp/.X11-unix/X0', every = 2000 } = {}) => { let was = '', bad = 0, timer = null, off = false; const go = () => ask(path, (v) => { if (off) return; if (v && v[0] > 20 && v[0] < 400) { bad = 0; if (was !== v.join()) { was = v.join(); fn({ hz: v[0], limit: v[1] }); } } else if (++bad >= 5) return; timer = setTimeout(go, every); timer.unref?.(); }); if (process.platform === 'linux') go(); return () => { off = true; clearTimeout(timer); }; };
exports.ask = ask;
