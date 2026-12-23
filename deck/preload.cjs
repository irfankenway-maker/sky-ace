// The one thing the game may ask of its window: start again, as the new version.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('deck', { restart: () => ipcRenderer.send('restart') });
