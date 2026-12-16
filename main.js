const { app, BrowserWindow, ipcMain, dialog, shell, clipboard, protocol } = require('electron');
const path = require('path');
const fs = require('fs');
const fsp = fs.promises;
const { createHash } = require('node:crypto');
const { checkedPath, transfer } = require('./lib/transfers');
const previews = require('./lib/previews');
const previewMedia = require('./lib/preview-media');
protocol.registerSchemesAsPrivileged([{ scheme: 'tree-preview', privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true, corsEnabled: true } }]);

// 默认扫描上限，防止超大目录卡死界面
const DEFAULT_MAX_NODES = 100000;
const HARD_MAX_NODES = 1000000;
function normalizeMaxNodes(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 1) return DEFAULT_MAX_NODES;
  return Math.min(Math.floor(n), HARD_MAX_NODES);
}

// Native dialog labels
const MAIN_I18N = {
  en: { openFolder: 'Select folder to scan', export: 'Export' },
  zh: { openFolder: '选择要解析的文件夹', export: '导出' },
};
function mt(lang, key) { return (MAIN_I18N[lang] || MAIN_I18N.en)[key] || MAIN_I18N.en[key] || key; }

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1180,
    height: 800,
    minWidth: 720,
    minHeight: 500,
    backgroundColor: '#1a1a1c',
    title: 'FolderTree Viewer',
    icon: path.join(__dirname, 'renderer', 'icon.png'),
    frame: false,            // 无边框：使用自绘的圆润窗口控制按钮
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.on('closed', () => { previews.cancel(); previewMedia.clear(); for (const scan of scans.values()) scan.cancelled = true; scans.clear(); scannedRoots.clear(); mainWindow = null; });
  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  // 调试时取消注释:
  // mainWindow.webContents.openDevTools();
}

app.whenReady().then(() => {
  protocol.handle('tree-preview', previewMedia.serve);
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// Sort once with a reusable collator. Bound outstanding stat calls even in wide folders.
const collator = new Intl.Collator('zh-Hans-CN', { numeric: true });
const scannedRoots = new Map();
const temporaryPaths = new Set();
const scans = new Map();
let transferring = false;

async function scanDir(dirPath, opts, counter) {
  if (counter.cancelled) return { error: 'CANCELLED' };
  let entries;
  try {
    entries = (await fsp.readdir(dirPath, { withFileTypes: true })).filter(ent =>
      (opts.showHidden || !ent.name.startsWith('.')) && !opts.ignore?.includes(ent.name)
      && !(temporaryPaths.size && temporaryPaths.has(path.join(dirPath, ent.name))));
  } catch (err) {
    return { error: err.code || 'EACCES' };
  }
  if (entries.length > counter.limit - counter.count) {
    return { error: 'SCAN_LIMIT', limit: counter.limit, count: counter.limit };
  }
  counter.count += entries.length;
  const treeHash = createHash('sha256');
  entries.sort((a, b) => Number(b.isDirectory()) - Number(a.isDirectory()) || collator.compare(a.name, b.name));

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

ipcMain.on('fs:cancel-scan', (_e, id) => {
  const scan = scans.get(id);
  if (scan) scan.cancelled = true;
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
    scannedRoots.set(dirPath, realRoot);
    const { fileCount, dirCount, size } = sub;
    const signature = createHash('sha256').update(JSON.stringify([realRoot, stat.mtimeMs, sub.treeSignature])).digest('base64');
    const stats = { fileCount, dirCount, size, nodes: counter.count, ms: Date.now() - start };
    if (signature === opts.knownSignature) return { unchanged: true, signature, stats };
    return {
      root: { name: path.basename(dirPath) || dirPath, path: dirPath, isDir: true, mtime: stat.mtimeMs, ...sub },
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
ipcMain.handle('fs:transfer', async (_e, request) => {
  if (transferring) return { error: 'BUSY' };
  transferring = true;
  try {
    const result = await transfer(scannedRoots, request, temporaryPaths, p => shell.trashItem(p));
    if (request.view) result.view = await transferView(request, result).catch(() => null);
    return result;
  }
  catch (err) { return { error: err.code || 'EIO' }; }
  finally { transferring = false; }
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
  return { entry, parentTimes };
}

ipcMain.on('win:minimize', () => mainWindow && mainWindow.minimize());
ipcMain.on('win:maxtoggle', () => { if (!mainWindow) return; if (mainWindow.isMaximized()) mainWindow.unmaximize(); else mainWindow.maximize(); });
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
    await fsp.writeFile(res.filePath, content, 'utf8');
    return { path: res.filePath };
  } catch (err) { return { error: err.code || 'EIO' }; }
});
