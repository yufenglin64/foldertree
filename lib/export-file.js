'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const pending = new Map();

function fail(code) {
  throw Object.assign(new Error(code), { code });
}

async function destination(file) {
  let info;
  try { info = await fs.lstat(file, { bigint: true }); }
  catch (err) { if (err.code === 'ENOENT') return null; throw err; }
  if (info.isSymbolicLink()) fail('ELOOP');
  if (info.isDirectory()) fail('EISDIR');
  if (!info.isFile()) fail('EINVAL');
  return info;
}

// Encode in bounded pieces so a large tree does not require another full-size UTF-8 buffer.
function* chunks(text) {
  let start = 0;
  while (start < text.length) {
    let end = Math.min(start + 256 * 1024, text.length);
    const last = text.charCodeAt(end - 1);
    if (end < text.length && last >= 0xd800 && last <= 0xdbff) end--;
    yield text.slice(start, end);
    start = end;
  }
}

async function writeExport(file, content) {
  const prior = await destination(file);
  if (prior) await fs.access(file, fs.constants.W_OK);
  const temp = path.join(path.dirname(file), '.foldertree-' + randomUUID() + '.tmp');
  const handle = await fs.open(temp, 'wx', prior ? 0o600 : 0o666);
  let renamed = false;
  try {
    try {
      await handle.writeFile(chunks(content), 'utf8');
      if (prior && process.platform !== 'win32') {
        const info = await handle.stat({ bigint: true });
        if (info.uid !== prior.uid || info.gid !== prior.gid) await handle.chown(Number(prior.uid), Number(prior.gid));
        await handle.chmod(Number(prior.mode) & 0o777);
      }
      await handle.sync();
    } finally { await handle.close(); }

    if (prior) {
      const current = await destination(file);
      if (!current || ['dev', 'ino', 'size', 'mtimeNs', 'ctimeNs'].some(k => current[k] !== prior[k])) fail('EBUSY');
      await fs.rename(temp, file);
      renamed = true;
    } else {
      // Publish without replacing a file created while the export was being written.
      try { await fs.link(temp, file); }
      catch (err) {
        if (!['EPERM', 'ENOTSUP', 'EOPNOTSUPP', 'ENOSYS'].includes(err.code)) throw err;
        await fs.copyFile(temp, file, fs.constants.COPYFILE_EXCL);
      }
    }
  } finally {
    if (!renamed) await fs.unlink(temp);
  }
}

// Serialize saves to the same path. Different folders can still export concurrently.
async function saveExport(file, content) {
  if (typeof content !== 'string') fail('EINVAL');
  file = path.resolve(file);
  const key = process.platform === 'win32' ? file.toLowerCase() : file;
  const previous = pending.get(key);
  const current = previous ? previous.catch(() => {}).then(() => writeExport(file, content)) : writeExport(file, content);
  pending.set(key, current);
  try { await current; }
  finally { if (pending.get(key) === current) pending.delete(key); }
}

module.exports = { saveExport };
