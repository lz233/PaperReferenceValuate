const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electron', {
  platform: process.platform,
  toggleDevTools: () => ipcRenderer.send('toggle-devtools'),
});
