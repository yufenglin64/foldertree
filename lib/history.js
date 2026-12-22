'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash, randomUUID } = require('node:crypto');
const { checkedPath, transfer } = require('./transfers');

function reject(code = 'CHANGED') {
  throw Object.assign(new Error(code), { code });
}

const stat = file => fs.lstat(file, { bigint: true });
const identity = s => [s.dev, s.ino, s.birthtimeNs].join('/');
const metadata = s => [identity(s), s.mode, s.size, s.mtimeNs].join('/');
const readFlags = fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK;

// Only a reversal that removes data needs a recursive check. Include hidden
// entries and never follow symlinks. Keep one digest, not a second file tree.
async function fingerprint(file) {
  const buffers = [];
  // An editor can write in place and preserve both length and mtime. Read
  // in bounded chunks and reuse up to four buffers for sibling files.
  async function leaf(item, info, lane) {
    const hash = createHash('sha256').update(metadata(info) + ':');
    if (info.isSymbolicLink()) return hash.update(await fs.readlink(item, { encoding: 'buffer' })).digest();
    if (!info.isFile()) reject();
    const handle = await fs.open(item, readFlags);
    try {
      const buffer = buffers[lane] ??= Buffer.allocUnsafe(256 * 1024);
      let remaining = Number(info.size);
      while (remaining) {
        const { bytesRead } = await handle.read(buffer, 0, Math.min(remaining, buffer.length));
        if (!bytesRead) reject();
        hash.update(buffer.subarray(0, bytesRead));
        remaining -= bytesRead;
      }
      // Renames change ctime. Compare it only within a single read, not
      // across separate undo/redo operations.
      const end = await handle.stat({ bigint: true });
      if (metadata(end) !== metadata(info) || end.ctimeNs !== info.ctimeNs) reject();
      return hash.digest();
    } finally { await handle.close(); }
  }
  async function visit(dir, info) {
    if (!info.isDirectory()) return leaf(dir, info, 0);
    const hash = createHash('sha256').update(identity(info) + '[');
    const names = (await fs.readdir(dir)).sort();
    for (let i = 0; i < names.length; i += 4) {
      const batch = names.slice(i, i + 4);
      const files = batch.map(name => path.join(dir, name));
      const stats = await Promise.all(files.map(stat));
      // Close every sibling before recursing, even when a read failed.
      const digests = await Promise.allSettled(stats.map((child, j) =>
        child.isDirectory() ? null : leaf(files[j], child, j)));
      for (const [j, digest] of digests.entries()) {
        if (digest.status === 'rejected') throw digest.reason;
        hash.update(JSON.stringify(batch[j]));
        hash.update(digest.value ?? await visit(files[j], stats[j]));
      }
    }
    const end = await stat(dir);
    if (identity(end) !== identity(info) || end.ctimeNs !== info.ctimeNs) reject();
    return hash.digest();
  }
  return (await visit(file, await stat(file))).toString('hex');
}

function createHistory(roots, temporary, recycle, trash) {
  // A tab owns one root. Keep the authoritative file history separate even
  // when two tabs refer to the same physical folder.
  const journals = new Map();
  const clear = () => journals.clear();
  function discard(tabId, ids) {
    if (ids === undefined) { journals.delete(tabId); return; }
    const journal = journals.get(tabId);
    if (!journal || !Array.isArray(ids)) return;
    const removed = new Set(ids);
    for (const stack of [journal.past, journal.future]) {
      for (let i = stack.length - 1; i >= 0; i--) if (removed.has(stack[i].id)) stack.splice(i, 1);
    }
  }

  async function endpoint(root, item) {
    const file = await checkedPath(roots, root, item, false);
    const parent = path.dirname(file);
    return { root, item, file, dirId: identity(await stat(parent)) };
  }

  async function validate(point) {
    const current = await endpoint(point.root, point.item);
    if (point.file !== current.file || point.dirId !== current.dirId) reject();
  }

  async function original(change) {
    const { action, sourceRoot, source, targetRoot, tabId, sourceTabId } = change;
    if (action === 'move' && (sourceRoot !== targetRoot || sourceTabId !== tabId)) {
      const result = await transfer(roots, change, temporary, trash);
      result.skippedHistory = true;
      return { result, change };
    }
    if (journals.get(tabId)?.root !== sourceRoot) {
      journals.set(tabId, { root: sourceRoot, past: [], future: [] });
    }
    const { past, future } = journals.get(tabId);
    const before = await endpoint(sourceRoot, source);
    const initial = identity(await stat(before.file));
    let ticket, proof;
    // Read a copy before publication. An edit immediately after publication
    // must count as an external change, including for a large directory.
    const result = await transfer(roots, change, temporary, action === 'trash' ?
      async file => { ticket = await recycle.trash(file); } : trash, {
      async beforePublish(staged) { proof = await fingerprint(staged).catch(() => null); },
    });
    future.length = 0;
    // Bookkeeping failures must never turn an already committed edit into a
    // reported failure. A retained source is a partial move, not an undoable move.
    if (!result.sourceRetained && (action !== 'trash' || ticket) && (action !== 'copy' || proof)) {
      try {
        const after = action === 'trash' ? before :
          await endpoint(action === 'move' ? targetRoot : sourceRoot, result.path);
        const live = action === 'trash' ? initial : identity(await stat(after.file));
        const id = randomUUID();
        past.push({ id, action, before, after, live, proof, ticket });
        if (past.length > 50) past.shift();
        result.history = { id, action, from: before.item, to: after.item,
          fromRoot: before.root, toRoot: after.root, fromParent: path.dirname(before.item), toParent: path.dirname(after.item) };
      } catch { /* Still report the successful filesystem operation. */ }
    }
    return { result, change };
  }

  async function replay(request) {
    const journal = journals.get(request.tabId);
    if (!journal || journal.root !== request.sourceRoot) reject('HISTORY_GONE');
    const { past, future } = journal;
    const undo = request.action === 'undo';
    const sourceStack = undo ? past : future, destinationStack = undo ? future : past;
    const step = sourceStack.at(-1);
    if (!step || step.id !== request.id) reject('HISTORY_GONE');
    const { action, before, after } = step;
    // No paths supplied by the renderer participate in a reversal.
    const from = action === 'copy' || undo ? after : before;
    const to = action === 'copy' || !undo ? after : before;
    await validate(from);
    if (from !== to) await validate(to);
    const change = { action, source: from.item, sourceRoot: from.root, targetRoot: to.root,
      target: path.dirname(to.item), view: request.view };
    const removing = action === 'trash' ? !undo : action === 'copy' && undo;
    const restoring = action === 'trash' ? undo : action === 'copy' && !undo;
    let result, reversible = true;
    if (restoring) {
      change.action = 'restore';
      await recycle.restore(step.ticket, to.file);
      result = { path: to.item };
      step.ticket = null;
    } else {
      if (identity(await stat(from.file)) !== step.live) reject();
      if (removing) {
        if (!step.proof || await fingerprint(from.file) !== step.proof) reject();
        change.action = 'trash';
        step.ticket = await recycle.trash(from.file);
        result = { path: from.item };
        reversible = !!step.ticket;
      } else {
        if (action === 'rename') change.name = path.basename(to.item);
        result = await transfer(roots, change, temporary, trash, {
          originalPath: action === 'rename' && undo ? before.file : undefined,
        });
        reversible = !result.sourceRetained;
      }
    }
    if (!removing) {
      try {
        step.live = identity(await stat(to.file));
        // A restored copy still has the original proof. Never replace it
        // with a fingerprint of a possibly modified item from the bin.
        if (restoring && !step.proof) step.proof = await fingerprint(to.file);
      } catch { reversible = false; }
    }
    sourceStack.pop();
    if (reversible) destinationStack.push(step);
    else { destinationStack.length = 0; result.noReverse = true; }
    return { result, change };
  }

  return {
    clear, discard,
    async execute(request) {
      if (!Number.isSafeInteger(request.tabId) || request.tabId < 1) reject('HISTORY_GONE');
      return request.action === 'undo' || request.action === 'redo' ? replay(request) : original(request);
    },
  };
}

module.exports = { createHistory };
