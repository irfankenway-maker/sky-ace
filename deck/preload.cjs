// What the game may ask of its window: start again as the new version, and how fast the screen really is.
const { contextBridge, ipcRenderer } = require('electron');
let now = null, tell = () => {}; ipcRenderer.on('screen', (_, s) => { now = s; tell(s); });
contextBridge.exposeInMainWorld('deck', { restart: () => ipcRenderer.send('restart'), onScreen: (f) => { tell = f; if (now) f(now); } });
