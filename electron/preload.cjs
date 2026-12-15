const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pulseDeskDesktop', {
  platform: process.platform,
  getBootstrap: () => ipcRenderer.invoke('pulsedesk:bootstrap'),
  recordTick: (payload) => ipcRenderer.invoke('pulsedesk:tick', payload),
  getNote: (date) => ipcRenderer.invoke('pulsedesk:getNote', date),
  saveNote: (date, content) => ipcRenderer.invoke('pulsedesk:saveNote', date, content),
  deleteNote: (date) => ipcRenderer.invoke('pulsedesk:deleteNote', date),
  saveSettings: (partial) => ipcRenderer.invoke('pulsedesk:saveSettings', partial),
  getSystemIdleSeconds: () => ipcRenderer.invoke('pulsedesk:idleSeconds'),
  openNotesFolder: () => ipcRenderer.invoke('pulsedesk:openNotesFolder'),
  getWallpaper: () => ipcRenderer.invoke('pulsedesk:getWallpaper'),
  saveWallpaper: (payload) => ipcRenderer.invoke('pulsedesk:saveWallpaper', payload),
  removeWallpaper: () => ipcRenderer.invoke('pulsedesk:removeWallpaper'),
  checkForUpdates: () => ipcRenderer.invoke('pulsedesk:checkForUpdates'),
  openExternal: (url) => ipcRenderer.invoke('pulsedesk:openExternal', url),
});
