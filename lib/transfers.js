'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');

function fail(code) {
  throw Object.assign(new Error(code), { code });
}

const statEntry = file => fs.lstat(file, { bigint: true });
const stamp = (s, renamed = false) =>
  [s.dev, s.ino, s.birthtimeNs, s.mode, s.size, s.mtimeNs, renamed ? '' : s.ctimeNs].join('/');

function contains(root, item) {
  const relative = path.relative(root, item);
  return relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative);
}

// Bind each request to the real directory that was scanned. A link itself can be
// copied or moved, but following it for a preview or destination must stay in scope.
async function checkedPath(roots, root, item, follow) {
  if (typeof item !== 'string' || !path.isAbsolute(item) || !roots.has(root) || !contains(root, item)) fail('OUTSIDE_ROOT');
  const resolved = follow ? await fs.realpath(item) : path.join(await fs.realpath(path.dirname(item)), path.basename(item));
  if (!contains(roots.get(root), resolved)) fail('OUTSIDE_ROOT');
  return resolved;
}

// rename() replaces existing entries on POSIX. Reserve the name exclusively first.
// Windows rejects renaming a directory onto another directory, including an empty one.
async function renameNew(source, dest, directory) {
  const reserve = !directory || process.platform !== 'win32';
  if (!reserve) {
    try { await fs.rename(source, dest); }
    catch (err) {
      if (await fs.lstat(dest).catch(() => null)) fail('EEXIST');
      throw err;
    }
    return;
  }
  let reserved;
  if (directory) {
    await fs.mkdir(dest);
    reserved = await statEntry(dest);
  } else {
    const handle = await fs.open(dest, 'wx');
    try { reserved = await handle.stat({ bigint: true }); }
    finally { await handle.close(); }
    if (reserved.size) fail('EEXIST');
  }
  try {
    await fs.rename(source, dest);
  } catch (err) {
    // Only remove our untouched reservation, never someone else's file.
    const now = await statEntry(dest).catch(() => null);
    if (now && stamp(now) === stamp(reserved)) {
      if (directory) await fs.rmdir(dest);
      else await fs.unlink(dest);
    }
    throw err;
  }
}

function validateName(name, original) {
  if (typeof name !== 'string' || !name || name === '.' || name === '..' ||
      /[/\x00\ud800-\udfff]/u.test(name)) fail('INVALID_NAME');
  // POSIX permits backslashes, control characters and all-space basenames.
  // Only replay can supply the verified original path, never the renderer.
  if (process.platform !== 'win32' && original) return;
  if (!name.trim() || /[\\\x01-\x1f]/.test(name)) fail('INVALID_NAME');
  if (process.platform === 'win32') {
    const device = /^(?:con|prn|aux|nul|conin\$|conout\$|(?:com|lpt)[1-9¹²³]) *(?:\.|$)/i;
    if (/[<>:"|?*]|[. ]$/.test(name) || device.test(name)) fail('INVALID_NAME');
    if (name.length > 255) fail('ENAMETOOLONG');
  }
}

async function renameInPlace(source, stat, name, originalPath) {
  const parent = path.dirname(source), original = path.basename(source);
  validateName(name, originalPath && path.dirname(originalPath) === parent && path.basename(originalPath) === name);
  if (name === original) return;
  const dest = path.join(parent, name);
  let existing;
  try { existing = await fs.lstat(dest); }
  catch (err) { if (err.code !== 'ENOENT') throw err; }
  if (!existing) return renameNew(source, dest, stat.isDirectory());

  // On case-insensitive volumes both spellings can resolve to the same entry.
  // Check the directory too: two distinct hard links can share an inode.
  if (name.toLowerCase() !== original.toLowerCase() || stat.dev !== existing.dev || stat.ino !== existing.ino) fail('EEXIST');
  const entries = await fs.readdir(parent);
  if (entries.includes(name) || !entries.includes(original)) fail('EEXIST');
  await fs.rename(source, dest);
}

async function stagedCopy(source, destDir, publish, temporary, track) {
  const work = await fs.mkdtemp(path.join(destDir, '.foldertree-'));
  temporary.add(work);
  try {
    const staged = path.join(work, 'item');
    await fs.cp(source, staged, {
      recursive: true, force: false, errorOnExist: true, preserveTimestamps: true,
      verbatimSymlinks: true, filter: track,
    });
    return await publish(staged);
  } finally {
    try { await fs.rm(work, { recursive: true, force: true }); }
    finally { temporary.delete(work); }
  }
}

// Keep the suffix and extension distinguishable on filesystems with a component limit.
function duplicateName(stem, ext, suffix) {
  if (Buffer.byteLength(stem + suffix + ext) <= 255) return stem + suffix + ext;
  const prefix = (value, budget) => {
    let result = '';
    for (const ch of value) {
      budget -= Buffer.byteLength(ch);
      if (budget < 0) break;
      result += ch;
    }
    return result;
  };
  const room = 255 - Buffer.byteLength(suffix);
  const extension = prefix(ext, room - Buffer.byteLength(Array.from(stem)[0] || ''));
  return prefix(stem, room - Buffer.byteLength(extension)) + suffix + extension;
}

async function transfer(roots, request, temporary, trash, options = {}) {
  const { action, sourceRoot, source, targetRoot, target } = request;
  if (!['copy', 'move', 'trash', 'rename'].includes(action) || source === sourceRoot) fail('INVALID_SOURCE');
  const from = await checkedPath(roots, sourceRoot, source, false);
  if (!path.relative(sourceRoot, source) || !path.relative(roots.get(sourceRoot), from)) fail('INVALID_SOURCE');
  const stat = await fs.lstat(from);
  if (!stat.isDirectory() && !stat.isFile() && !stat.isSymbolicLink()) fail('UNSUPPORTED');
  if (action === 'rename') {
    await renameInPlace(from, stat, request.name, options.originalPath);
    return { path: path.join(path.dirname(source), request.name) };
  }
  if (action === 'trash') {
    try { await trash(from); }
    catch (err) { fail(err.code || 'TRASH_UNAVAILABLE'); }
    return { path: source };
  }
  const dir = stat.isDirectory(), name = path.basename(source);
  const parent = path.dirname(from);
  const destDir = action === 'copy' ? parent : await checkedPath(roots, targetRoot, target, true);
  if (!(await fs.stat(destDir)).isDirectory()) fail('ENOTDIR');
  if (dir && contains(from, destDir)) fail('DESCENDANT');

  if (action === 'copy') {
    const ext = dir ? '' : path.extname(name);
    const base = name.slice(0, name.length - ext.length);
    const numbered = / \((\d+)\)$/.exec(base);
    const stem = numbered ? base.slice(0, numbered.index) : base;
    // Increment even very long counters exactly so collisions always advance.
    const first = numbered ? BigInt(numbered[1]) + 1n : 1n;
    const newName = await stagedCopy(from, destDir, async staged => {
      await options.beforePublish?.(staged);
      let shorten = false;
      for (let i = first; ;) {
        const suffix = ' (' + i + ')';
        const next = shorten ? duplicateName(stem, ext, suffix) : stem + suffix + ext;
        try {
          await renameNew(staged, path.join(destDir, next), dir);
          return next;
        } catch (err) {
          if (!shorten && err.code === 'ENAMETOOLONG' && Buffer.byteLength(next) > 255) {
            shorten = true;
            continue;
          }
          if (!['EEXIST', 'ENOTEMPTY'].includes(err.code)) throw err;
          i++;
        }
      }
    }, temporary);
    return { path: path.join(path.dirname(source), newName) };
  }

  if (path.relative(parent, destDir) === '') fail('SAME_PARENT');
  const dest = path.join(destDir, name), displayPath = path.join(target, name);
  // The lookup also normalizes the error for Windows directory collisions.
  try { await fs.lstat(dest); fail('EEXIST'); }
  catch (err) { if (err.code !== 'ENOENT') throw err; }
  try {
    await renameNew(from, dest, dir);
    return { path: displayPath };
  } catch (err) {
    if (err.code !== 'EXDEV') throw err;
  }

  // Across volumes, publish a complete copy first. Only retire the original if
  // every copied entry still has the same identity and modification time.
  const snapshot = [];
  async function inspectEntries(check) {
    for (let i = 0; i < snapshot.length; i += 16) {
      await Promise.all(snapshot.slice(i, i + 16).map(check));
    }
  }
  await stagedCopy(from, destDir, async staged => {
    await inspectEntries(async entry => {
      entry.copy = stamp(await statEntry(path.join(staged, entry.relative)), !entry.relative);
    });
    await renameNew(staged, dest, dir);
  }, temporary, async item => {
    snapshot.push({ item, relative: path.relative(from, item), source: stamp(await statEntry(item)) });
    return true;
  });
  try {
    await inspectEntries(async entry => {
      if (stamp(await statEntry(entry.item)) !== entry.source) fail('SOURCE_CHANGED');
    });
  } catch (err) {
    return { path: displayPath, sourceRetained: true, error: err.code || 'SOURCE_RETAINED' };
  }
  // Removal or replacement of the destination (including an unmounted
  // drive) must fail the move instead of sending the only copy to Trash.
  await inspectEntries(async entry => {
    if (stamp(await statEntry(path.join(dest, entry.relative)), !entry.relative) !== entry.copy) fail('EEXIST');
  });
  try { await trash(from); }
  catch (err) { return { path: displayPath, sourceRetained: true, error: err.code || 'SOURCE_RETAINED' }; }
  return { path: displayPath };
}

module.exports = { checkedPath, transfer, renameNew };
