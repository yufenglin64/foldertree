'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');

function fail(code) {
  throw Object.assign(new Error(code), { code });
}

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
  if (directory) await fs.mkdir(dest);
  else await (await fs.open(dest, 'wx')).close();
  try {
    await fs.rename(source, dest);
  } catch (err) {
    if (directory) await fs.rmdir(dest);
    else await fs.unlink(dest);
    throw err;
  }
}

function validateName(name) {
  if (typeof name !== 'string' || !name.trim() || name === '.' || name === '..' ||
      /[/\\\x00-\x1f\ud800-\udfff]/u.test(name)) fail('INVALID_NAME');
  if (process.platform === 'win32') {
    const device = /^(?:con|prn|aux|nul|conin\$|conout\$|(?:com|lpt)[1-9¹²³]) *(?:\.|$)/i;
    if (/[<>:"|?*]|[. ]$/.test(name) || device.test(name)) fail('INVALID_NAME');
    if (name.length > 255) fail('ENAMETOOLONG');
  }
}

async function renameInPlace(source, stat, name) {
  validateName(name);
  const parent = path.dirname(source), original = path.basename(source);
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

async function transfer(roots, request, temporary, trash) {
  const { action, sourceRoot, source, targetRoot, target, lang } = request;
  if (!['copy', 'move', 'trash', 'rename'].includes(action) || source === sourceRoot) fail('INVALID_SOURCE');
  const from = await checkedPath(roots, sourceRoot, source, false);
  if (!path.relative(sourceRoot, source) || !path.relative(roots.get(sourceRoot), from)) fail('INVALID_SOURCE');
  const stat = await fs.lstat(from);
  if (!stat.isDirectory() && !stat.isFile() && !stat.isSymbolicLink()) fail('UNSUPPORTED');
  if (action === 'rename') {
    await renameInPlace(from, stat, request.name);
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
    const stem = name.slice(0, name.length - ext.length);
    const label = lang === 'zh' ? '副本' : 'copy';
    const newName = await stagedCopy(from, destDir, async staged => {
      let shorten = false;
      for (let i = 1; ;) {
        const suffix = ' (' + label + (i === 1 ? '' : ' ' + i) + ')';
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
  const snapshot = new Map();
  const stamp = s => [s.dev, s.ino, s.size, s.mtimeMs, s.ctimeMs].join('/');
  await stagedCopy(from, destDir, staged => renameNew(staged, dest, dir), temporary, async item => {
    snapshot.set(item, stamp(await fs.lstat(item)));
    return true;
  });
  try {
    for (const [item, before] of snapshot) {
      if (stamp(await fs.lstat(item)) !== before) fail('SOURCE_CHANGED');
    }
    await trash(from);
  } catch (err) {
    return { path: displayPath, sourceRetained: true, error: err.code || 'SOURCE_RETAINED' };
  }
  return { path: displayPath };
}

module.exports = { checkedPath, transfer };
