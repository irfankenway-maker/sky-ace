// The desktop and Steam Deck window. It serves the built game from its own address, so saves and offline files work as on the web.
const { app, BrowserWindow, protocol, net, session, ipcMain } = require('electron'); const { spawn } = require('node:child_process');
const { check } = require('./update.cjs'), { dress } = require('./art.cjs'), beat = require('./screen.cjs'), path = require('node:path'), { pathToFileURL } = require('node:url'), root = path.join(__dirname, 'dist');
app.setName('Sky Ace'); app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required'); app.commandLine.appendSwitch('ignore-gpu-blocklist');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
const windowed = process.argv.includes('--windowed') || process.env.SKY_ACE_WINDOWED;
if (!app.requestSingleInstanceLock()) app.quit();
else app.whenReady().then(() => {
  protocol.handle('app', (req) => { const p = path.normalize(path.join(root, decodeURIComponent(new URL(req.url).pathname))); if (p !== root && !p.startsWith(root + path.sep)) return new Response('', { status: 403 }); return net.fetch(pathToFileURL(p === root || p === root + path.sep ? path.join(root, 'index.html') : p).toString()); });
  const w = new BrowserWindow({ width: 1280, height: 800, fullscreen: !windowed, useContentSize: true, backgroundColor: '#241a3d', autoHideMenuBar: true, icon: path.join(root, 'icon-512.png'), title: 'Sky Ace', webPreferences: { backgroundThrottling: false, contextIsolation: true, sandbox: true, nodeIntegration: false, preload: path.join(__dirname, 'preload.cjs'), zoomFactor: 1.5 } });
  w.removeMenu();
  // The game is laid out for a phone. Zoom keeps text and buttons readable on the Deck's screen and on a TV, at full sharpness.
  const fit = () => { const [x, y] = w.getContentSize(), z = Math.max(.75, Math.min(x / 848, y / 477)); w.webContents.setZoomFactor(z); };
  w.on('resize', fit); w.webContents.on('did-finish-load', fit); fit();
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://')) e.preventDefault(); });
  w.webContents.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && k.key === 'F11') w.setFullScreen(!w.isFullScreen()); });
  let now = null; beat.watch((s) => { now = s; if (!w.isDestroyed()) w.webContents.send('screen', s); }); w.webContents.on('did-finish-load', () => now && w.webContents.send('screen', now));   // what the Deck's screen really does
  w.loadURL('app://sky-ace/');
  dress({ pictures: path.join(__dirname, 'art'), word: 'skyace', data: app.getPath('userData') });   // its own pictures in the Steam library
  const keep = () => session.defaultSession.flushStorageData(); setInterval(keep, 4000); w.on('close', keep);   // so closing from Steam never loses a save
  // Look for a new version soon after the start, then every twenty minutes of play.
  const tell = (what, v) => { if (!w.isDestroyed()) w.webContents.executeJavaScript(`window.dispatchEvent(new CustomEvent('${what}', { detail: ${JSON.stringify(v)} }))`).catch(() => {}); };
  const look = async () => { let seen; const v = await check((n) => tell('deck-found', seen = n)); if (v) tell('deck-update', v); else if (seen) tell('deck-found', ''); };
  setTimeout(look, 4000); setInterval(look, 12e5);
  // Start again as the new version: a small helper waits until this one has closed, so the two never share a save.
  ipcMain.on('restart', () => { const file = process.env.APPIMAGE; keep(); if (file) { const env = { ...process.env }; for (const k of ['APPIMAGE', 'APPDIR', 'ARGV0', 'OWD']) delete env[k]; spawn('/bin/sh', ['-c', 'n=0; while kill -0 "$1" 2>/dev/null && [ $n -lt 100 ]; do sleep .1; n=$((n+1)); done; f="$2"; shift 2; exec "$f" "$@"', 'sky-ace', String(process.pid), file, ...process.argv.slice(1)], { detached: true, stdio: 'ignore', env }).unref(); } setTimeout(() => app.quit(), 150); });
  app.on('second-instance', () => w.focus());
});
app.on('window-all-closed', () => app.quit());
