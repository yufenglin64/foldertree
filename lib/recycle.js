'use strict';

const fs = require('node:fs/promises');
const { watch } = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { renameNew } = require('./transfers');

function changed() {
  throw Object.assign(new Error('Recycle entry changed'), { code: 'CHANGED' });
}

const stat = file => fs.lstat(file, { bigint: true });
const identity = s => [s.dev, s.ino, s.mode >> 12n].join('/');
const version = s => [identity(s), s.ctimeNs, s.mtimeNs, s.size].join('/');

async function directory(location) {
  const s = await stat(location);
  if (!s.isDirectory() || !s.ino || path.relative(await fs.realpath(location), location)) changed();
  return identity(s);
}

// Freedesktop stores home-trash paths as absolute paths, volume trash paths
// relative to the mount point. Descend only into this user's trash directories.
async function linuxBins(source, device, opts) {
  const data = opts.dataHome || process.env.XDG_DATA_HOME;
  const home = data && path.isAbsolute(data) ? data : path.join(os.homedir(), '.local', 'share');
  const bins = [linuxBin(path.join(home, 'Trash'))];
  if (!opts.mountRoot && (await fs.stat(home, { bigint: true }).catch(() => null))?.dev === device) return bins;
  let mount = opts.mountRoot || path.dirname(source);
  if (!opts.mountRoot) {
    while (mount !== path.dirname(mount)) {
      const parent = path.dirname(mount);
      if ((await fs.stat(parent, { bigint: true })).dev !== device) break;
      mount = parent;
    }
  }
  const uid = String(process.getuid());
  bins.push(linuxBin(path.join(mount, '.Trash-' + uid), mount), linuxBin(path.join(mount, '.Trash', uid), mount));
  return bins;
}

function linuxBin(root, mount) {
  return { files: path.join(root, 'files'), info: path.join(root, 'info'), mount };
}

function originalPath(info, bin) {
  if (bin.windows) {
    // $I is the metadata companion of $R. Support both fixed and variable
    // length UTF-16 names. Unknown versions cannot be safely restored.
    if (info.length < 28) changed();
    const version = info.readBigUInt64LE();
    if (version === 1n && info.length === 544) return info.toString('utf16le', 24).split('\0')[0];
    if (version !== 2n || 28 + info.readUInt32LE(24) * 2 !== info.length) changed();
    return info.toString('utf16le', 28).replace(/\0$/, '');
  }
  const lines = info.toString().split(/\r?\n/);
  const paths = lines.filter(s => s.startsWith('Path='));
  if (lines[0] !== '[Trash Info]' || paths.length !== 1) changed();
  let name;
  try { name = decodeURIComponent(paths[0].slice(5)); }
  catch { changed(); }
  if (path.isAbsolute(name)) return name;
  if (!bin.mount || name.split('/').includes('..')) changed();
  return path.join(bin.mount, name);
}

async function windowsBins(source, opts) {
  const base = opts.windowsBin || path.join(path.parse(source).root, '$Recycle.Bin');
  let entries;
  try { entries = await fs.readdir(base, { withFileTypes: true }); }
  catch (err) { if (err.code === 'ENOENT') return []; throw err; }
  return entries.filter(e => e.isDirectory() && /^S-1-(?:\d+-)+\d+$/i.test(e.name)).map(e => {
    const files = path.join(base, e.name);
    return { files, info: files, windows: true };
  });
}

// Windows may create the account directory on the first deletion. Only probe
// newly created directories, and bound work even if other apps are deleting.
async function newWindowsBins(source, options, bins) {
  const known = new Set(bins.map(b => b.files));
  for (const bin of await windowsBins(source, options)) {
    if (known.has(bin.files)) continue;
    bin.names = new Set();
    let inspected = 0;
    try {
      for await (const entry of await fs.opendir(bin.files)) {
        if (/^\$R/i.test(entry.name)) bin.names.add(entry.name);
        if (++inspected === 32) break;
      }
      bins.push(bin);
    } catch { /* This account may not have access to another user's bin. */ }
  }
}

function locations(bin, name) {
  if (!name || name === '..' || name === '.' || path.basename(name) !== name) changed();
  if (bin.windows && !/^\$R[^:\\/]+$/i.test(name)) changed();
  const meta = bin.windows ? '$I' + name.slice(2) : name + '.trashinfo';
  return { item: path.join(bin.files, name), metadata: path.join(bin.info, meta) };
}

async function inspect(bin, name, source, before) {
  const { item, metadata } = locations(bin, name);
  const entry = await stat(item);
  if (identity(entry) !== identity(before) || entry.mtimeNs !== before.mtimeNs || entry.size !== before.size) changed();
  const [filesId, infoId, record] = await Promise.all([directory(bin.files), directory(bin.info), stat(metadata)]);
  if (!record.isFile() || record.size > 65536n || record.nlink !== 1n) changed();
  if (originalPath(await fs.readFile(metadata), bin) !== source) changed();
  return { item, metadata, filesId, infoId, fileStamp: version(entry), infoStamp: version(record) };
}

// GIO may add a numeric suffix. Windows assigns a random $R basename. Observe
// creation events instead of walking a user's entire recycle bin on each delete.
async function observe(source, options) {
  const before = await stat(source);
  if (!before.ino || (!before.isDirectory() && before.nlink !== 1n)) return null;
  const parent = await directory(path.dirname(source));
  const windows = (options.platform || process.platform) === 'win32';
  const bins = windows ? await windowsBins(source, options) : await linuxBins(source, before.dev, options);
  const watchers = [];
  for (const bin of bins) {
    const names = bin.names = new Set();
    if (!windows) names.add(path.basename(source));
    try {
      const watcher = watch(bin.files, { persistent: false }, (_, name) => {
        if (!name || names.size >= 64) return;
        if (!windows) names.add(name);
        else if (/^\$[IR]/i.test(name)) names.add('$R' + name.slice(2));
      });
      watcher.on('error', () => watcher.close());
      watchers.push(watcher);
    } catch { /* First deletion may create the Trash directories. */ }
  }
  return {
    close() { for (const watcher of watchers) watcher.close(); },
    async find() {
      // Shell completion and file notifications can arrive in either order.
      for (let attempt = 0; attempt < 2; attempt++) {
        if (attempt) {
          await delay(32);
          if (windows) await newWindowsBins(source, options, bins).catch(() => {});
        }
        for (const bin of bins) {
          for (const name of bin.names) {
            const found = await inspect(bin, name, source, before).catch(() => null);
            if (found) return { ...found, bin: { ...bin, names: undefined }, name, source, before, parent };
          }
        }
      }
      return null;
    },
  };
}

function createRecycle(trashFn, options = {}) {
  const tickets = new WeakMap();
  async function trash(source) {
    const platform = options.platform || process.platform;
    const observer = ['linux', 'win32'].includes(platform) ? await observe(source, options).catch(() => null) : null;
    try {
      await trashFn(source);
      const entry = observer && await observer.find().catch(() => null);
      if (!entry) return null;
      const ticket = Object.freeze({});
      tickets.set(ticket, entry);
      return ticket;
    } finally {
      observer?.close();
    }
  }

  async function restore(ticket, source) {
    const e = tickets.get(ticket);
    if (!e || e.source !== source) changed();
    if (await directory(path.dirname(source)) !== e.parent) changed();
    const now = await inspect(e.bin, e.name, source, e.before);
    if (now.filesId !== e.filesId || now.infoId !== e.infoId || now.fileStamp !== e.fileStamp ||
        now.infoStamp !== e.infoStamp || version(await stat(e.item)) !== e.fileStamp) changed();
    await renameNew(e.item, source, e.before.isDirectory());
    tickets.delete(ticket);
    // The file has already been restored. A metadata cleanup failure must not
    // be reported as a failed file operation or remove a newer trash record.
    try {
      if (version(await stat(e.metadata)) === e.infoStamp) await fs.unlink(e.metadata);
    } catch { /* A concurrent trash cleanup may already have removed it. */ }
  }
  return { trash, restore };
}

module.exports = { createRecycle };
