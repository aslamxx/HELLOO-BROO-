const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('aeonDesktop', {
  platform: process.platform,
  captureActiveScreen: () => ipcRenderer.invoke('aeon:capture-active-screen'),
  setAlwaysOnTop: (enabled) => ipcRenderer.invoke('aeon:set-always-on-top', Boolean(enabled)),
  onGlobalShortcut: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = () => callback();
    ipcRenderer.on('aeon:global-shortcut', handler);
    return () => ipcRenderer.removeListener('aeon:global-shortcut', handler);
  },
});
