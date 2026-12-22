// The desktop and Steam Deck window. It serves the built game from its own address, so saves and offline files work as on the web.
const { app, BrowserWindow, protocol, net, session } = require('electron');
const { check } = require('./update.cjs'), { dress } = require('./art.cjs'), path = require('node:path'), { pathToFileURL } = require('node:url'), root = path.join(__dirname, 'dist');
app.setName('Sky Ace'); app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required'); app.commandLine.appendSwitch('ignore-gpu-blocklist');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
const windowed = process.argv.includes('--windowed') || process.env.SKY_ACE_WINDOWED;
if (!app.requestSingleInstanceLock()) app.quit();
else app.whenReady().then(() => {
  protocol.handle('app', (req) => { const p = path.normalize(path.join(root, decodeURIComponent(new URL(req.url).pathname))); if (p !== root && !p.startsWith(root + path.sep)) return new Response('', { status: 403 }); return net.fetch(pathToFileURL(p === root || p === root + path.sep ? path.join(root, 'index.html') : p).toString()); });
  const w = new BrowserWindow({ width: 1280, height: 800, fullscreen: !windowed, useContentSize: true, backgroundColor: '#241a3d', autoHideMenuBar: true, icon: path.join(root, 'icon-512.png'), title: 'Sky Ace', webPreferences: { backgroundThrottling: false, contextIsolation: true, sandbox: true, nodeIntegration: false, zoomFactor: 1.5 } });
  w.removeMenu();
  // The game is laid out for a phone. Zoom keeps text and buttons readable on the Deck's screen and on a TV, at full sharpness.
  const fit = () => { const [x, y] = w.getContentSize(), z = Math.max(.75, Math.min(x / 848, y / 477)); w.webContents.setZoomFactor(z); };
  w.on('resize', fit); w.webContents.on('did-finish-load', fit); fit();
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://')) e.preventDefault(); });
  w.webContents.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && k.key === 'F11') w.setFullScreen(!w.isFullScreen()); });
  w.loadURL('app://sky-ace/');
  dress({ pictures: path.join(__dirname, 'art'), word: 'skyace', data: app.getPath('userData') });   // its own pictures in the Steam library
  const keep = () => session.defaultSession.flushStorageData(); setInterval(keep, 4000); w.on('close', keep);   // so closing from Steam never loses a save
  // Look for a new version soon after the start, then every two hours of play.
  const look = async () => { const v = await check(); if (v && !w.isDestroyed()) w.webContents.executeJavaScript(`window.dispatchEvent(new CustomEvent('deck-update', { detail: ${JSON.stringify(v)} }))`).catch(() => {}); };
  setTimeout(look, 4000); setInterval(look, 72e5);
  app.on('second-instance', () => w.focus());
});
app.on('window-all-closed', () => app.quit());
