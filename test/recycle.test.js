'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { createRecycle } = require('../lib/recycle');

async function setup(t, options = {}) {
  const dir = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'ft-recycle-')));
  t.after(() => fs.rm(dir, { force: true, recursive: true }));
  const dataHome = path.join(dir, 'data');
  const mountRoot = options.mount ? dir : undefined;
  const root = mountRoot ? path.join(dir, '.Trash-' + process.getuid()) : path.join(dataHome, 'Trash');
  const source = path.join(dir, 'project', '文档 % #1.txt');
  const files = path.join(root, 'files'), info = path.join(root, 'info');
  await Promise.all([path.dirname(source), files, info].map(d => fs.mkdir(d, { recursive: true })));
  const name = path.basename(source) + (options.suffix || '');
  const item = path.join(files, name), metadata = path.join(info, name + '.trashinfo');
  const nativeTrash = async p => {
    const origin = options.path || (mountRoot ? path.relative(mountRoot, p) : p);
    await fs.writeFile(metadata, '[Trash Info]\nPath=' + encodeURIComponent(origin) + '\nDeletionDate=2026-01-01T12:00:00\n');
    await fs.rename(p, item);
  };
  const service = createRecycle(nativeTrash, { dataHome, mountRoot, platform: 'linux' });
  return { dir, dataHome, source, files, item, metadata, ...service };
}

test('restore a Linux trash entry by identity and original location, then invalidate the ticket', async t => {
  const { source, item, metadata, trash, restore } = await setup(t);
  await fs.writeFile(source, 'keep me');
  const token = await trash(source);
  assert.ok(token);
  await assert.rejects(restore({}, source), { code: 'CHANGED' });
  await assert.rejects(restore(token, source + '.bak'), { code: 'CHANGED' });
  await fs.writeFile(source, 'new');
  await assert.rejects(restore(token, source), { code: 'EEXIST' });
  assert.equal(await fs.readFile(source, 'utf8'), 'new');
  assert.equal(await fs.readFile(item, 'utf8'), 'keep me');
  await fs.unlink(source);
  await restore(token, source);
  assert.equal(await fs.readFile(source, 'utf8'), 'keep me');
  await assert.rejects(fs.stat(metadata), { code: 'ENOENT' });
  await assert.rejects(restore(token, source), { code: 'CHANGED' });
});

test('a duplicate name in the bin does not restore the wrong directory', async t => {
  const { source, files, trash, restore } = await setup(t, { suffix: '.2' });
  const oldest = path.join(files, path.basename(source));
  await fs.writeFile(oldest, 'keep');
  await fs.mkdir(source);
  await fs.writeFile(path.join(source, 'nested'), 'ok');
  const token = await trash(source);
  await restore(token, source);
  assert.equal(await fs.readFile(path.join(source, 'nested'), 'utf8'), 'ok');
  assert.equal(await fs.readFile(oldest, 'utf8'), 'keep');
});

test('a volume trash can record a relative path', { skip: !process.getuid }, async t => {
  const { source, trash, restore } = await setup(t, { mount: true });
  await fs.writeFile(source, 'ok');
  await restore(await trash(source), source);
  assert.equal(await fs.readFile(source, 'utf8'), 'ok');
});

test('changed files, replaced directories and emptied bins cannot be restored', async t => {
  for (const scenario of ['emptied', 'edited', 'swapped', 'metadata', 'parent']) {
    const { source, item, metadata, trash, restore } = await setup(t);
    await fs.writeFile(source, 'initial');
    const ticket = await trash(source);
    assert.ok(ticket);
    if (scenario === 'emptied') await fs.unlink(item);
    if (scenario === 'edited') await fs.writeFile(item, 'external edit');
    if (scenario === 'swapped') {
      await fs.rename(item, item + '.old');
      await fs.writeFile(item, 'initial');
    }
    if (scenario === 'metadata') await fs.appendFile(metadata, 'Path=/wrong\n');
    if (scenario === 'parent') {
      await fs.rename(path.dirname(source), path.dirname(source) + '-old');
      await fs.mkdir(path.dirname(source));
    }
    await assert.rejects(restore(ticket, source), { code: scenario === 'emptied' ? 'ENOENT' : 'CHANGED' });
    await assert.rejects(fs.stat(source), { code: 'ENOENT' });
  }
});

test('unsupported metadata never changes native success or failure', async t => {
  const { source, item, trash } = await setup(t, { path: '/wrong' });
  await fs.writeFile(source, 'ok');
  assert.equal(await trash(source), null);
  assert.equal(await fs.readFile(item, 'utf8'), 'ok');
  const service = createRecycle(async () => { throw Object.assign(new Error(), { code: 'EPERM' }); }, { platform: 'test' });
  await assert.rejects(service.trash(source), { code: 'EPERM' });
});

test('Windows mock requires the matching $R identity and $I original path', async t => {
  const { dir, source } = await setup(t);
  const windowsBin = path.join(dir, '$Recycle.Bin');
  const sid = path.join(windowsBin, 'S-1-5-21-111-222-333-1000');
  const item = path.join(sid, '$RABCDEF.txt'), info = path.join(sid, '$IABCDEF.txt');

  await fs.writeFile(source, 'windows');
  const service = createRecycle(async p => {
    await fs.mkdir(sid, { recursive: true });
    const data = Buffer.from(p + '\0', 'utf16le');
    const header = Buffer.alloc(28);
    header.writeBigUInt64LE(2n);
    header.writeUInt32LE(data.length / 2, 24);
    await fs.writeFile(info, Buffer.concat([header, data]));
    await fs.rename(p, item);
  }, { platform: 'win32', windowsBin });
  const token = await service.trash(source);
  assert.ok(token);
  await service.restore(token, source);
  assert.equal(await fs.readFile(source, 'utf8'), 'windows');
  await assert.rejects(fs.stat(info), { code: 'ENOENT' });
  // A subsequent delete uses change notifications on the existing bin.
  await service.restore(await service.trash(source), source);
  assert.equal(await fs.readFile(source, 'utf8'), 'windows');
  const last = await service.trash(source);
  assert.ok(last);
  await fs.truncate(info, 7);
  await assert.rejects(service.restore(last, source), { code: 'CHANGED' });
  assert.equal(await fs.readFile(item, 'utf8'), 'windows');
});

test('GIO restores real Linux trash entries in a private XDG directory, including a collision',
  { skip: process.platform !== 'linux' }, async t => {
    const run = require('node:util').promisify(require('node:child_process').execFile);
    const { dir, dataHome, source, files } = await setup(t);
    const env = { PATH: process.env.PATH, HOME: dir, XDG_DATA_HOME: dataHome,
      XDG_CONFIG_HOME: dir, XDG_CACHE_HOME: dir, XDG_RUNTIME_DIR: dir, GIO_USE_VFS: 'local' };
    try { await run('gio', ['version'], { env }); }
    catch (err) { if (err.code === 'ENOENT') return t.skip('gio unavailable'); throw err; }
    const service = createRecycle(p => run('gio', ['trash', '--', p], { env }), { dataHome });
    await fs.writeFile(source, 'keep');
    const first = await service.trash(source);
    assert.ok(first);
    assert.deepEqual(await fs.readdir(files), [path.basename(source)]);
    await fs.mkdir(source);
    await fs.writeFile(path.join(source, 'hidden\\name'), 'directory');
    const second = await service.trash(source);
    assert.ok(second);
    assert.equal((await fs.readdir(files)).length, 2);
    await service.restore(second, source);
    assert.equal(await fs.readFile(path.join(source, 'hidden\\name'), 'utf8'), 'directory');
    await assert.rejects(service.restore(first, source), { code: 'EEXIST' });
    await fs.rename(source, source + '.old');
    await service.restore(first, source);
    assert.equal(await fs.readFile(source, 'utf8'), 'keep');
    assert.deepEqual(await fs.readdir(files), []);
    assert.deepEqual(await fs.readdir(path.join(path.dirname(files), 'info')), []);
  });

test('malformed replacement metadata reports a changed trash entry and leaves its file untouched', async t => {
  const { source, metadata, item, trash, restore } = await setup(t);
  await fs.writeFile(source, 'keep');
  const ticket = await trash(source);
  await fs.writeFile(metadata, '[Trash Info]\nPath=%QZ\n');
  await assert.rejects(restore(ticket, source), { code: 'CHANGED' });
  assert.equal(await fs.readFile(item, 'utf8'), 'keep');
  await assert.rejects(fs.stat(source), { code: 'ENOENT' });
});
