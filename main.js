const { app, Menu, BrowserWindow, ipcMain, dialog, shell, clipboard, protocol } = require('electron');
const path = require('path');
const fs = require('fs');
const fsp = fs.promises;
const { createHash } = require('node:crypto');
const { checkedPath } = require('./lib/transfers');
const previews = require('./lib/previews');
const { saveExport } = require('./lib/export-file');
const { attachWindowShape } = require('./lib/window-shape');
const treePages = require('./lib/tree-pages').createTreePages();
const previewMedia = require('./lib/preview-media');
protocol.registerSchemesAsPrivileged([{ scheme: 'tree-preview', privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true, corsEnabled: true } }]);

// 默认扫描上限，防止超大目录卡死界面
const DEFAULT_MAX_NODES = 500000;
const HARD_MAX_NODES = 1000000;
function normalizeMaxNodes(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) return DEFAULT_MAX_NODES;
  return Math.min(n, HARD_MAX_NODES);
}

// Native dialog labels
const MAIN_I18N = {
  en: { openFolder: 'Select folder to scan', export: 'Export' },
  zh: { openFolder: '选择要解析的文件夹', export: '导出' },
};
function mt(lang, key) { return (MAIN_I18N[lang] || MAIN_I18N.en)[key] || MAIN_I18N.en[key] || key; }

let mainWindow = null;
const { registerDesktopSettings } = require('./lib/desktop-settings');
registerDesktopSettings(app, ipcMain, () => mainWindow?.webContents);

function createWindow() {
  // Work areas are in device-independent pixels, including on scaled monitors.
  const { screen } = require('electron');
  const { width, height } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workAreaSize;
  mainWindow = new BrowserWindow({
    width: Math.round(Math.max(720, Math.min(1560, width * .88, Math.max(1180, width * .69)))),
    height: Math.round(Math.max(500, Math.min(1050, height * .91, Math.max(800, height * .79)))),
    minWidth: 720,
    minHeight: 500,
    backgroundColor: '#f7f8f3',
    title: 'FolderTree Viewer',
    icon: path.join(__dirname, 'renderer', 'icon.png'),
    frame: false,            // 无边框：使用自绘的圆润窗口控制按钮
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      additionalArguments: [`--foldertree-version=${require('./package.json').version}`],
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const win = mainWindow;
  attachWindowShape(win, screen);
  // Native title-bar actions and window-manager shortcuts also change this state.
  const syncWindowControls = () => {
    if (!win.isDestroyed() && !win.webContents.isDestroyed()) {
      win.webContents.send('win:can-restore', win.isMaximized() || win.isFullScreen());
    }
  };
  for (const event of ['maximize', 'unmaximize', 'restore', 'enter-full-screen', 'leave-full-screen']) {
    win.on(event, syncWindowControls);
  }
  win.webContents.on('did-finish-load', syncWindowControls);
  // A renderer reload starts with new preview and tab IDs. Stop its old
  // readers and scans just as we do when the window is closed.
  function clearView() {
    previews.cancel();
    previewMedia.clear();
    for (const scan of scans.values()) scan.cancelled = true;
    scans.clear();
    treePages.clear();
    fileHistory.clear();
    tabRoots.clear();
    pruneRoots();
  }
  win.on('closed', () => { clearView(); mainWindow = null; });
  win.webContents.on('did-start-loading', clearView);
  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  // 调试时取消注释:
  // mainWindow.webContents.openDevTools();
}

app.whenReady().then(() => {
  // The hidden Electron menu would still intercept remappable keys like Ctrl+R and Ctrl+W.
  if (process.platform !== 'darwin') Menu.setApplicationMenu(null);
  protocol.handle('tree-preview', previewMedia.serve);
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

const { orderEntries } = require('./lib/scan-order');
const { setImmediate: yieldTurn } = require('node:timers/promises');
const scannedRoots = new Map();
const tabRoots = new Map();
const temporaryPaths = new Set();
const trashItem = item => shell.trashItem(item);
const recycle = require('./lib/recycle').createRecycle(trashItem);
const fileHistory = require('./lib/history').createHistory(scannedRoots, temporaryPaths, recycle, trashItem);
const scans = new Map();
let transferring = false;

// Several tabs can show the same folder. Keep both ends of an in-flight
// transfer valid through its final path checks, even if either tab closes.
function pruneRoots() {
  if (transferring || !scannedRoots.size) return;
  const live = new Set(tabRoots.values());
  for (const root of scannedRoots.keys()) if (!live.has(root)) scannedRoots.delete(root);
}

async function scanDir(dirPath, opts, counter) {
  if (counter.cancelled) return { error: 'CANCELLED' };
  let entries = [];
  try {
    const listed = await fsp.readdir(dirPath, { withFileTypes: true });
    if (counter.cancelled) return { error: 'CANCELLED' };
    for (let i = 0; i < listed.length; i++) {
      if (i && i % 4096 === 0) {
        await yieldTurn();
        if (counter.cancelled) return { error: 'CANCELLED' };
      }
      const ent = listed[i];
      if ((!opts.showHidden && ent.name.startsWith('.')) || opts.ignore?.includes(ent.name)) continue;
      if (temporaryPaths.size && temporaryPaths.has(path.join(dirPath, ent.name))) continue;
      entries.push(ent);
    }
  } catch (err) {
    return { error: err.code || 'EACCES' };
  }
  if (entries.length > counter.limit - counter.count) {
    return { error: 'SCAN_LIMIT', limit: counter.limit, minimum: counter.count + entries.length };
  }
  counter.count += entries.length;
  entries = await orderEntries(entries, counter);
  if (!entries) return { error: 'CANCELLED' };
  const treeHash = createHash('sha256');

  const children = [];
  let fileCount = 0, dirCount = 0, size = 0;
  for (let i = 0; i < entries.length; i += 32) {
    if (counter.cancelled) return { error: 'CANCELLED' };
    const batch = await Promise.all(entries.slice(i, i + 32).map(async ent => {
      const full = path.join(dirPath, ent.name);
      const node = { name: ent.name, path: full, isDir: ent.isDirectory() };
      try {
        const stat = await fsp.lstat(full);
        node.isDir = stat.isDirectory();
        node.mtime = stat.mtimeMs;
        if (!node.isDir) {
          node.size = stat.size;
          node.ext = path.extname(ent.name).slice(1).toLowerCase();
        }
      } catch (err) { node.error = err.code; }
      return node;
    }));
    if (counter.cancelled) return { error: 'CANCELLED' };
    treeHash.update(JSON.stringify(batch.map(n => [n.name, n.isDir, n.size, n.mtime, n.error])));
    for (const node of batch) {
      if (node.isDir) {
        const sub = node.error ? { error: node.error } : await scanDir(node.path, opts, counter);
        if (sub.error === 'SCAN_LIMIT' || sub.error === 'CANCELLED') return sub;
        if (sub.error) node.error = sub.error;
        node.treeSignature = sub.treeSignature;
        treeHash.update(sub.treeSignature || JSON.stringify([node.name, sub.error]));
        node.children = sub.children || [];
        node.dirCount = sub.dirCount || 0;
        node.fileCount = sub.fileCount || 0;
        node.size = sub.size || 0;
        dirCount += 1 + node.dirCount;
        fileCount += node.fileCount;
      } else {
        fileCount++;
      }
      size += node.size || 0;
      children.push(node);
    }
  }
  return { children, fileCount, dirCount, size, treeSignature: treeHash.digest('base64') };
}

ipcMain.handle('dialog:openFolder', async (_e, lang = 'en') => {
  const res = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory'],
    title: mt(lang, 'openFolder'),
  });
  if (res.canceled || !res.filePaths.length) return null;
  return res.filePaths[0];
});

ipcMain.handle('fs:scan-page', (event, token, cancel) => {
  if (event.sender !== mainWindow?.webContents || event.senderFrame !== event.sender.mainFrame) return null;
  return treePages.read(token, cancel);
});
ipcMain.on('fs:release-tab', (event, id) => {
  if (event.sender !== mainWindow?.webContents || event.senderFrame !== event.sender.mainFrame) return;
  const scan = scans.get(id);
  if (scan) scan.cancelled = true;
  if (tabRoots.delete(id)) pruneRoots();
});
ipcMain.handle('fs:scan', async (_e, dirPath, opts = {}) => {
  if (!dirPath) return { error: 'NO_PATH' };
  const counter = { count: 0, limit: normalizeMaxNodes(opts.maxNodes), cancelled: false };
  if (opts.tabId != null) {
    const prev = scans.get(opts.tabId);
    if (prev) prev.cancelled = true;
    scans.set(opts.tabId, counter);
  }
  try {
    dirPath = path.resolve(dirPath);
    const realRoot = await fsp.realpath(dirPath);
    const stat = await fsp.stat(realRoot);
    if (!stat.isDirectory()) return { error: 'NOT_DIR', parent: path.dirname(dirPath) };
    const start = Date.now();
    const sub = await scanDir(dirPath, opts, counter);
    if (counter.cancelled) return { error: 'CANCELLED' };
    if (sub.error) return sub;
    if (opts.tabId != null) {
      const previous = tabRoots.get(opts.tabId);
      tabRoots.set(opts.tabId, dirPath);
      scannedRoots.set(dirPath, realRoot);
      if (previous && previous !== dirPath) pruneRoots();
    }
    const { fileCount, dirCount, size } = sub;
    const signature = createHash('sha256').update(JSON.stringify([realRoot, stat.mtimeMs, sub.treeSignature])).digest('base64');
    const stats = { fileCount, dirCount, size, nodes: counter.count, ms: Date.now() - start };
    if (signature === opts.knownSignature) return { unchanged: true, signature, stats };
    return {
      root: treePages.prepare({ name: path.basename(dirPath) || dirPath, path: dirPath, isDir: true, mtime: stat.mtimeMs, ...sub }),
      stats, signature,
    };
  } catch (err) { return { error: err.code || 'EIO' }; }
  finally { if (scans.get(opts.tabId) === counter) scans.delete(opts.tabId); }
});

ipcMain.handle('fs:preview', async (_e, root, item, id) => {
  const publish = previewMedia.begin(id);
  return publish(await previews.preview(scannedRoots, root, item, id));
});
ipcMain.on('fs:cancel-preview', (_e, id) => { previews.cancel(id); previewMedia.clear(id); });
ipcMain.on('fs:discard-history', (event, tabId, ids) => {
  if (event.sender === mainWindow?.webContents && event.senderFrame === event.sender.mainFrame) {
    fileHistory.discard(tabId, ids);
  }
});
ipcMain.handle('fs:transfer', async (event, request) => {
  if (event.sender !== mainWindow?.webContents || event.senderFrame !== event.sender.mainFrame) return { error: 'OUTSIDE_ROOT' };
  if (transferring) return { error: 'BUSY' };
  transferring = true;
  try {
    const { result, change } = await fileHistory.execute(request);
    if (change.view) result.view = await transferView(change, result).catch(() => null);
    return result;
  }
  catch (err) { return { error: err.code || 'EIO' }; }
  finally { transferring = false; pruneRoots(); }
});

// A committed transfer only changes its two parents and the incoming subtree.
// Re-read that subtree from disk so a copy reflects edits made outside the app.
async function transferView(request, result) {
  const { action, sourceRoot, source, targetRoot, view } = request;
  const parents = new Set([path.dirname(source)]);
  let entry = null;
  if (action !== 'trash') {
    const root = action === 'move' ? targetRoot : sourceRoot;
    const file = await checkedPath(scannedRoots, root, result.path, false);
    const stat = await fsp.lstat(file);
    entry = { name: path.basename(result.path), path: result.path, isDir: stat.isDirectory(), mtime: stat.mtimeMs };
    if (entry.isDir) {
      await checkedPath(scannedRoots, root, result.path, true);
      const sub = await scanDir(result.path, { showHidden: view.showHidden }, { count: 0, limit: normalizeMaxNodes(view.maxNodes) });
      if (sub.error) return null;
      // A rename can keep thousands of descendants. Compare the fresh relative
      // tree before sending a second full object graph over the Electron bridge.
      if ((action === 'move' || action === 'rename') && !result.sourceRetained && view.treeSignature === sub.treeSignature) {
        const { treeSignature, dirCount, fileCount, size } = sub;
        Object.assign(entry, { reuse: true, treeSignature, dirCount, fileCount, size });
      } else Object.assign(entry, sub);
    } else {
      entry.size = stat.size;
      entry.ext = path.extname(entry.name).slice(1).toLowerCase();
    }
    parents.add(path.dirname(result.path));
  }
  const parentTimes = await Promise.all([...parents].map(async dir => [dir, (await fsp.stat(dir)).mtimeMs]));
  return { entry: treePages.prepare(entry), parentTimes };
}

ipcMain.on('win:minimize', () => mainWindow && mainWindow.minimize());
ipcMain.on('win:maxtoggle', () => {
  if (!mainWindow) return;
  if (mainWindow.isFullScreen()) mainWindow.setFullScreen(false);
  else if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
});
ipcMain.on('win:close', () => mainWindow && mainWindow.close());

ipcMain.handle('clipboard:write', async (_e, text) => {
  clipboard.writeText(text || '');
  return null;
});

ipcMain.handle('shell:open', async (_e, p) => {
  const err = await shell.openPath(p);
  return err || null;
});

ipcMain.handle('shell:showInFolder', async (_e, p) => {
  shell.showItemInFolder(p);
  return null;
});

ipcMain.handle('export:save', async (_e, { content, defaultName, filters, lang = 'en' }) => {
  const res = await dialog.showSaveDialog(mainWindow, {
    title: mt(lang, 'export'),
    defaultPath: defaultName,
    filters: filters || [{ name: 'All', extensions: ['*'] }],
  });
  if (res.canceled || !res.filePath) return { canceled: true };
  try {
    await saveExport(res.filePath, content);
    return { path: res.filePath };
  } catch (err) { return { error: err.code || 'EIO' }; }
});
