'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('overlay', {
  getData: () => ipcRenderer.invoke('data:get'),
  reload: () => ipcRenderer.invoke('data:reload'),
  importData: () => ipcRenderer.invoke('data:import'),
  openDataFolder: () => ipcRenderer.send('data:openFolder'),
  getState: () => ipcRenderer.invoke('ui:state'),
  togglePin: () => ipcRenderer.invoke('ui:pin'),
  setOpacity: (v) => ipcRenderer.invoke('ui:opacity', v),
  toggleClickThrough: () => ipcRenderer.invoke('ui:clickThrough'),
  hide: () => ipcRenderer.send('ui:hide'),
  minimize: () => ipcRenderer.send('ui:minimize'),
  quit: () => ipcRenderer.send('ui:quit'),

  onData: (cb) => {
    const handler = (_event, payload) => cb(payload);
    ipcRenderer.on('data:changed', handler);
    return () => ipcRenderer.removeListener('data:changed', handler);
  },
  onState: (cb) => {
    const handler = (_event, payload) => cb(payload);
    ipcRenderer.on('ui:state', handler);
    return () => ipcRenderer.removeListener('ui:state', handler);
  },
});
