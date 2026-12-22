const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('api', {
  desktopSettings: () => ipcRenderer.invoke('desktop:get'),
  setDesktopSetting: (key, value) => ipcRenderer.invoke('desktop:set', key, value),
  openFolder: (lang) => ipcRenderer.invoke('dialog:openFolder', lang),
  scan: (dirPath, opts) => ipcRenderer.invoke('fs:scan', dirPath, opts),
  scanPage: (token, cancel) => ipcRenderer.invoke('fs:scan-page', token, cancel),
  releaseTab: (id) => ipcRenderer.send('fs:release-tab', id),
  preview: (root, item, id) => ipcRenderer.invoke('fs:preview', root, item, id),
  cancelPreview: (id) => ipcRenderer.send('fs:cancel-preview', id),
  discardHistory: (tabId, ids) => ipcRenderer.send('fs:discard-history', tabId, ids),
  transfer: (request) => ipcRenderer.invoke('fs:transfer', request),
  open: (p) => ipcRenderer.invoke('shell:open', p),
  showInFolder: (p) => ipcRenderer.invoke('shell:showInFolder', p),
  save: (payload) => ipcRenderer.invoke('export:save', payload),
  copy: (text) => ipcRenderer.invoke('clipboard:write', text),
  // Electron 32+ 移除了 File.path，必须用 webUtils 在 preload 里取真实路径
  pathForFile: (file) => webUtils.getPathForFile(file),
  win: {
    minimize: () => ipcRenderer.send('win:minimize'),
    maxtoggle: () => ipcRenderer.send('win:maxtoggle'),
    onCanRestore: (callback) => {
      const listener = (_event, canRestore) => callback(canRestore);
      ipcRenderer.on('win:can-restore', listener);
      return () => ipcRenderer.removeListener('win:can-restore', listener);
    },
    close: () => ipcRenderer.send('win:close'),
  },
  version: process.argv.find(arg => arg.startsWith('--foldertree-version='))?.split('=')[1],
  platform: process.platform,
});
