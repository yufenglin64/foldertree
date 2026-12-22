'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { createHistory } = require('../lib/history');
const { renameNew } = require('../lib/transfers');

async function fixture(t) {
  const scratch = await fs.mkdtemp(path.join(os.tmpdir(), 'ft-history-'));
  t.after(() => fs.rm(scratch, { recursive: true, force: true }));
  const root = path.join(scratch, 'one'), other = path.join(scratch, 'two');
  await Promise.all([fs.mkdir(root), fs.mkdir(other)]);
  const roots = new Map([[root, await fs.realpath(root)], [other, await fs.realpath(other)]]);
  let count = 0;
  const recycle = {
    async trash(file) {
      const ticket = path.join(scratch, 'recycled-' + count++);
      await fs.rename(file, ticket);
      return ticket;
    },
    async restore(ticket, file) {
      await renameNew(ticket, file, (await fs.lstat(ticket)).isDirectory());
    },
  };
  const manager = createHistory(roots, new Set(), recycle, () => assert.fail('Unexpected cross-volume move'));
  const run = async (action, source, extra = {}) => {
    const request = { tabId: 1, sourceRoot: root, action, source, ...extra };
    if (action === 'move') request.sourceTabId ??= request.tabId;
    return (await manager.execute(request)).result;
  };
  const undo = (edit, scope) => run('undo', undefined, { id: edit.history.id, ...scope });
  const redo = (edit, scope) => run('redo', undefined, { id: edit.history.id, ...scope });
  return { root, other, run, undo, redo, manager };
}

test('undo and redo a copy, rename, move between sibling folders and deletion in order', async t => {
  const { root, run, undo, redo } = await fixture(t);
  const left = path.join(root, 'left'), right = path.join(root, 'right');
  await Promise.all([fs.mkdir(left), fs.mkdir(right)]);
  const file = path.join(left, '清单.md');
  await fs.writeFile(file, 'first');
  const copy = await run('copy', file);
  const renamed = await run('rename', copy.path, { name: '2.md' });
  const moved = await run('move', renamed.path, { targetRoot: root, target: right });
  assert.equal(moved.path, path.join(right, '2.md'));
  const removed = await run('trash', moved.path);
  await assert.rejects(undo(copy), { code: 'HISTORY_GONE' });
  for (const step of [removed, moved, renamed, copy]) await undo(step);
  assert.deepEqual(await fs.readdir(left), ['清单.md']);
  assert.deepEqual(await fs.readdir(right), []);
  await fs.writeFile(file, 'updated');
  await redo(copy);
  assert.equal(await fs.readFile(copy.path, 'utf8'), 'first');
  for (const step of [renamed, moved, removed]) await redo(step);
  assert.deepEqual(await fs.readdir(right), []);
  assert.equal(await fs.readFile(file, 'utf8'), 'updated');
  await undo(removed);
  await fs.writeFile(moved.path, 'edited after restore');
  await assert.rejects(redo(removed), { code: 'CHANGED' });
});

test('a hidden descendant edited outside the app prevents undoing a folder copy', async t => {
  const { root, run, undo } = await fixture(t);
  const dir = path.join(root, 'sub');
  await fs.mkdir(dir);
  await fs.writeFile(path.join(dir, '.hidden'), 'version1');
  const copy = await run('copy', dir);
  const hidden = path.join(copy.path, '.hidden');
  await fs.writeFile(hidden, 'version2 ++');
  await assert.rejects(undo(copy), { code: 'CHANGED' });
  assert.equal(await fs.readFile(hidden, 'utf8'), 'version2 ++');
});

test('name conflicts keep the undo item available and do not overwrite the occupant', async t => {
  const { root, run, undo, redo } = await fixture(t);
  const file = path.join(root, 'a');
  await fs.writeFile(file, 'source');
  const renamed = await run('rename', file, { name: 'b' });
  await fs.writeFile(file, 'somebody else');
  await assert.rejects(undo(renamed), { code: 'EEXIST' });
  assert.equal(await fs.readFile(file, 'utf8'), 'somebody else');
  await fs.rename(file, file + '.bak');
  await undo(renamed);
  await assert.rejects(run('rename', file, { name: 'a.bak' }), { code: 'EEXIST' });
  await redo(renamed);
  await undo(renamed);
  await run('copy', file);
  await assert.rejects(redo(renamed), { code: 'HISTORY_GONE' });
});

test('a swapped directory or item cannot redirect an undo', async t => {
  const { root, run, undo } = await fixture(t);
  const dir = path.join(root, 'sub');
  await fs.mkdir(dir);
  const file = path.join(dir, 'file.txt');
  await fs.writeFile(file, 'text');
  const moved = await run('move', file, { targetRoot: root, target: root });
  await fs.rename(dir, dir + '-old');
  await fs.mkdir(dir);
  await assert.rejects(undo(moved), { code: 'CHANGED' });
  await fs.rmdir(dir);
  await fs.rename(dir + '-old', dir);
  await fs.rename(moved.path, moved.path + '.old');
  await fs.writeFile(moved.path, 'replacement');
  await assert.rejects(undo(moved), { code: 'CHANGED' });
  assert.deepEqual(await fs.readdir(dir), []);
  assert.equal(await fs.readFile(moved.path, 'utf8'), 'replacement');
});

test('the history limit drops only the oldest step without modifying the filesystem', async t => {
  const { root, run, undo } = await fixture(t);
  const source = path.join(root, '0');
  await fs.writeFile(source, 'demo');
  const steps = [];
  for (let i = 1; i <= 51; i++) steps.push(await run('rename', path.join(root, String(i - 1)), { name: String(i) }));
  while (steps.length > 1) await undo(steps.pop());
  await assert.rejects(undo(steps[0]), { code: 'HISTORY_GONE' });
  assert.equal(await fs.readFile(steps[0].path, 'utf8'), 'demo');
});

test('a move across roots or tabs succeeds without creating a replay token', async t => {
  const { root, other, run } = await fixture(t);
  const sub = path.join(root, 'sub');
  await fs.mkdir(sub);
  for (const [name, tabId, targetRoot, target] of [
    ['different-root', 1, other, other],
    ['different-tab', 2, root, sub],
    ['both', 3, other, other],
  ]) {
    const source = path.join(root, name);
    await fs.writeFile(source, name);
    const result = await run('move', source, { sourceTabId: 1, tabId, targetRoot, target });
    assert.equal(result.skippedHistory, true);
    assert.equal(result.history, undefined);
    assert.equal(result.path, path.join(target, name));
    assert.equal(await fs.readFile(result.path, 'utf8'), name);
    await assert.rejects(fs.stat(source), { code: 'ENOENT' });
  }
});

test('undo and redo require both the original tab ID and root, even for duplicate tabs', async t => {
  const { root, other, run, undo, redo } = await fixture(t);
  const file = path.join(root, 'a');
  await fs.writeFile(file, 'source');
  const first = await run('copy', file);
  const second = await run('copy', file, { tabId: 2 });
  for (const scope of [{ tabId: 2 }, { sourceRoot: other }]) {
    await assert.rejects(undo(first, scope), { code: 'HISTORY_GONE' });
  }
  await undo(first);
  await undo(second, { tabId: 2 });
  for (const scope of [{ tabId: 2 }, { sourceRoot: other }]) {
    await assert.rejects(redo(first, scope), { code: 'HISTORY_GONE' });
  }
  await redo(first);
  await redo(second, { tabId: 2 });
  assert.equal(await fs.readFile(first.path, 'utf8'), 'source');
  assert.equal(await fs.readFile(second.path, 'utf8'), 'source');
});

test('a new edit clears only its own redo stack', async t => {
  const { root, other, run, undo, redo } = await fixture(t);
  const scope = { tabId: 2, sourceRoot: other };
  const a = path.join(root, 'a'), b = path.join(other, 'b');
  await Promise.all([fs.writeFile(a, 'a'), fs.writeFile(b, 'b')]);
  const first = await run('rename', a, { name: 'aa' });
  const second = await run('rename', b, { ...scope, name: 'bb' });
  await undo(first);
  await undo(second, scope);
  const replacement = await run('copy', a);
  await assert.rejects(redo(first), { code: 'HISTORY_GONE' });
  await redo(second, scope);
  await undo(replacement);
  assert.deepEqual(await fs.readdir(root), ['a']);
  assert.deepEqual(await fs.readdir(other), ['bb']);
});

test('discard releases selected undo and redo tokens or the entire tab, leaving other tabs intact', async t => {
  const { root, other, run, undo, redo, manager } = await fixture(t);
  const scope = { tabId: 2, sourceRoot: other };
  const a = path.join(root, 'a'), b = path.join(other, 'b');
  await Promise.all([fs.writeFile(a, 'a'), fs.writeFile(b, 'b')]);
  const keep = await run('copy', a);
  const past = await run('copy', a);
  const future = await run('copy', a);
  const otherEdit = await run('copy', b, scope);
  await undo(future);
  await manager.discard(1, [past.history.id, future.history.id, otherEdit.history.id]);
  await assert.rejects(undo(past), { code: 'HISTORY_GONE' });
  await assert.rejects(redo(future), { code: 'HISTORY_GONE' });
  await undo(keep);
  await redo(keep);
  const recent = await run('copy', a);
  await undo(recent);
  await manager.discard(1);
  await assert.rejects(undo(keep), { code: 'HISTORY_GONE' });
  await assert.rejects(redo(recent), { code: 'HISTORY_GONE' });
  assert.equal(await fs.readFile(keep.path, 'utf8'), 'a');
  assert.equal(await fs.readFile(past.path, 'utf8'), 'a');
  await undo(otherEdit, scope);
  assert.deepEqual(await fs.readdir(other), ['b']);
});

test('a name collision in one tab blocks only its own move undo and leaves the token retryable', async t => {
  const { root, other, run, undo } = await fixture(t);
  const target = path.join(root, 'destination'), file = path.join(root, 'a');
  const scope = { tabId: 2, sourceRoot: other };
  const b = path.join(other, 'b');
  await Promise.all([fs.mkdir(target), fs.writeFile(file, 'original'), fs.writeFile(b, 'other')]);
  const moved = await run('move', file, { targetRoot: root, target });
  const second = await run('rename', b, { ...scope, name: 'bb' });
  await fs.writeFile(file, 'occupant', { flag: 'wx' });
  await assert.rejects(undo(moved), { code: 'EEXIST' });
  assert.equal(await fs.readFile(file, 'utf8'), 'occupant');
  assert.equal(await fs.readFile(moved.path, 'utf8'), 'original');
  await undo(second, scope);
  await fs.rename(file, file + '.bak');
  await undo(moved);
  assert.equal(await fs.readFile(file, 'utf8'), 'original');
  assert.equal(await fs.readFile(b, 'utf8'), 'other');
});

test('same-length edits with restored timestamps block undo copy and redo delete', async t => {
  const { root, run, undo, redo } = await fixture(t);
  const dir = path.join(root, 'folder');
  await fs.mkdir(dir);
  const file = path.join(dir, '.hidden');
  const original = Buffer.alloc(300000, 65);
  const edited = Buffer.from(original);
  edited[edited.length - 1] = 66;
  await fs.writeFile(file, original);
  const time = 1700000000;
  await fs.utimes(file, time, time);
  const copy = await run('copy', dir);
  const removed = await run('trash', file);
  await undo(removed);
  for (const [item, reverse] of [[path.join(copy.path, '.hidden'), () => undo(copy)], [file, () => redo(removed)]]) {
    const before = await fs.stat(item, { bigint: true });
    await fs.writeFile(item, edited);
    await fs.utimes(item, time, time);
    const after = await fs.stat(item, { bigint: true });
    for (const prop of ['ino', 'size', 'mtimeNs']) assert.equal(after[prop], before[prop]);
    await assert.rejects(reverse(), { code: 'CHANGED' });
    assert.deepEqual(await fs.readFile(item), edited);
  }
});

test('rename undo restores the original POSIX basename without relaxing validation for new names',
  { skip: process.platform === 'win32' }, async t => {
    const { root, run, undo, redo } = await fixture(t);
    for (const original of ['a\\b', '   ', '  保留空格  ', 'two\nlines']) {
      const file = path.join(root, original);
      await fs.writeFile(file, original);
      const rename = await run('rename', file, { name: 'new.txt' });
      await assert.rejects(run('rename', rename.path, { name: 'other\\name', restoreName: true }), { code: 'INVALID_NAME' });
      await undo(rename);
      assert.equal(await fs.readFile(file, 'utf8'), original);
      await redo(rename);
      assert.equal(await fs.readFile(rename.path, 'utf8'), original);
      await undo(rename);
    }
  });

test('52 mixed file actions retain exactly the latest 50 changes through undo and redo', async t => {
  const { root, run, undo, redo } = await fixture(t);
  const file = path.join(root, 'seed.txt'), target = path.join(root, 'target');
  await fs.mkdir(target);
  await fs.writeFile(file, 'seed');
  const steps = [];
  async function check(step, reverse) {
    const { action, from, to } = step.history;
    const live = reverse ? from : to;
    if (action === 'trash' && !reverse) await assert.rejects(fs.stat(live), { code: 'ENOENT' });
    else assert.equal(await fs.readFile(live, 'utf8'), 'seed');
    if (from !== to && (reverse || action !== 'copy')) {
      await assert.rejects(fs.stat(reverse ? to : from), { code: 'ENOENT' });
    }
    assert.equal(await fs.readFile(file, 'utf8'), 'seed');
  }
  for (let i = 0; i < 13; i++) {
    for (const action of ['copy', 'rename', 'move', 'trash']) {
      const step = await run(action, action === 'copy' ? file : steps.at(-1).path,
        { name: 'item-' + i, target, targetRoot: root });
      steps.push(step);
      await check(step, false);
    }
  }
  for (const step of steps.slice(2).reverse()) {
    await undo(step);
    await check(step, true);
  }
  await assert.rejects(undo(steps[1]), { code: 'HISTORY_GONE' });
  assert.equal(await fs.readFile(steps[1].path, 'utf8'), 'seed');
  for (const step of steps.slice(2)) {
    await redo(step);
    await check(step, false);
  }
  assert.deepEqual((await fs.readdir(root)).sort(), ['seed.txt', 'target']);
  assert.deepEqual(await fs.readdir(target), []);
});

test('edits made as the copy becomes visible are never adopted as the original copy', async t => {
  const { root, run, undo } = await fixture(t);
  const source = path.join(root, 'a');
  await fs.writeFile(source, 'data');
  const rename = fs.rename;
  t.mock.method(fs, 'rename', async (from, to) => {
    await rename(from, to);
    if (to === source + ' (1)') await fs.writeFile(to, 'edit');
  });
  const copy = await run('copy', source);
  await assert.rejects(undo(copy), { code: 'CHANGED' });
  assert.equal(await fs.readFile(copy.path, 'utf8'), 'edit');
});
