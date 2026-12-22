'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { saveExport } = require('../lib/export-file');

const source = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'export.js'), 'utf8');

// Advance the clock at each budget check so edits always happen between slices.
function formatter(onYield) {
  let clock = 0;
  return vm.runInNewContext(source + '\nformatTree', {
    performance: { now: () => clock += 10 },
    setTimeout(resolve) { onYield(); resolve(); },
    document: { documentElement: { lang: 'zh-CN' } },
    fmtSize: n => n + ' B', fmtDate: () => 'today', iconFor: () => '📄',
    tr: (key, vars) => key === 'htmlItems' ? vars.count + ' 项' : key,
    escapeHtml: name => name.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;'),
  });
}
function tree() {
  const children = Array.from({ length: 600 }, (_, i) => ({ name: 'file-' + i, size: i }));
  return { name: 'project', isDir: true, children };
}

test('renaming and reordering an entry during export discards the partial result', async () => {
  const root = tree();
  let revision = 0;
  const format = formatter(() => {
    const file = root.children.shift();
    file.name = 'renamed';
    root.children.push(file);
    revision++;
  });
  assert.equal(await format(root, 'json', () => revision === 0), null);
  assert.equal(revision, 1);
  const retry = formatter(() => {});
  const data = JSON.parse(await retry(root, 'json'));
  assert.deepEqual(data.children.map(n => n.name), root.children.map(n => n.name));
});

test('a superseded clipboard request stops at the first yield', async () => {
  let serial = 1;
  const format = formatter(() => { serial++; });
  assert.equal(await format(tree(), 'copy', () => serial === 1), null);
  assert.equal(serial, 2);
  assert.equal(await format(tree(), 'copy', () => false), null);
  assert.equal(serial, 2);
});

test('all formats preserve order, counts and names without leaking renderer references', async () => {
  const leaf = { name: '中[01]&<a>\n树.txt', size: 3, mtime: 20 };
  const folder = { name: '文档', isDir: true, children: [leaf], fileCount: 1, dirCount: 0, size: 3 };
  const empty = { name: '空目录', isDir: true, children: [], fileCount: 0, dirCount: 0, size: 0 };
  const root = { name: '根&树', isDir: true, children: [folder, empty], fileCount: 1, dirCount: 2, size: 3 };
  leaf._parent = folder;
  const format = formatter(() => {});
  const text = await format(root, 'txt');
  assert.equal(text, '📁 根&树\n├── 文档/\n│   └── 中[01]&<a>\\n树.txt\n└── 空目录/\n');
  assert.equal(await format(root, 'copy'), text);
  const markdown = await format(root, 'md');
  assert.ok(markdown.includes('中\\[01\\]\\&\\<a\\>\\n树.txt'));
  assert.ok(markdown.indexOf('文档') < markdown.indexOf('空目录'));
  const html = await format(root, 'html');
  assert.ok(html.includes('根&amp;树') && html.includes('中[01]&amp;&lt;a&gt;'));
  assert.equal((html.match(/<li>/g) || []).length, 3);
  assert.ok(html.endsWith('</div></body></html>'));
  const data = JSON.parse(await format(root, 'json'));
  assert.equal(data.dirCount, 2);
  assert.equal(data.fileCount, 1);
  assert.deepEqual(data.children.map(n => n.name), ['文档', '空目录']);
  assert.deepEqual(data.children[0].children, [{ name: leaf.name, type: 'file', size: 3, mtime: 20 }]);
});

test('cancellation after several batches drops the entire snapshot in every export format', async () => {
  for (const kind of ['txt', 'copy', 'md', 'html', 'json']) {
    const root = tree();
    let slices = 0;
    const format = formatter(() => {
      if (++slices === 4) root.children.splice(0, 100);
    });
    assert.equal(await format(root, kind, () => root.children.length === 600), null, kind);
    assert.equal(slices, 4);
    const retry = formatter(() => {});
    const content = await retry(root, kind);
    assert.ok(content.includes('file-100') && content.includes('file-599'));
    assert.ok(!content.includes('file-0'));
  }
});

async function target(t) {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), 'foldertree-export-'));
  t.after(() => fsp.rm(dir, { recursive: true, force: true }));
  return { dir, file: path.join(dir, '导出.json') };
}

test('saving a multi-chunk Unicode export preserves its bytes, existing permissions and save order', async t => {
  const { dir, file } = await target(t);
  const content = '中'.repeat(256 * 1024 - 1) + '𠮷' + '树'.repeat(256 * 1024);
  await saveExport(file, content);
  assert.equal(await fsp.readFile(file, 'utf8'), content);
  if (process.platform !== 'win32') await fsp.chmod(file, 0o640);
  await Promise.all([saveExport(file, 'old'), saveExport(file, content), saveExport(file, 'new')]);
  assert.equal(await fsp.readFile(file, 'utf8'), 'new');
  if (process.platform !== 'win32') assert.equal((await fsp.stat(file)).mode & 0o777, 0o640);
  assert.deepEqual(await fsp.readdir(dir), [path.basename(file)]);
});

test('partial writes and final rename errors preserve the original file and clean up staging files', async t => {
  const { dir, file } = await target(t);
  await fsp.writeFile(file, 'original');
  const open = fsp.open;
  const writeFault = t.mock.method(fsp, 'open', async (...args) => {
    const handle = await open(...args);
    handle.writeFile = async () => {
      await handle.write('partial');
      throw Object.assign(new Error('disk full'), { code: 'ENOSPC' });
    };
    return handle;
  });
  await assert.rejects(saveExport(file, 'replacement'), { code: 'ENOSPC' });
  writeFault.mock.restore();
  assert.equal(await fsp.readFile(file, 'utf8'), 'original');
  const renameFault = t.mock.method(fsp, 'rename', async () => {
    throw Object.assign(new Error('read-only'), { code: 'EACCES' });
  });
  await assert.rejects(saveExport(file, 'replacement'), { code: 'EACCES' });
  renameFault.mock.restore();
  assert.equal(await fsp.readFile(file, 'utf8'), 'original');
  assert.deepEqual(await fsp.readdir(dir), [path.basename(file)]);
  await saveExport(file, 'retry');
  assert.equal(await fsp.readFile(file, 'utf8'), 'retry');
});

test('files edited or created externally during staging are never overwritten', async t => {
  const { dir, file } = await target(t);
  const open = fsp.open;
  t.mock.method(fsp, 'open', async (...args) => {
    const handle = await open(...args);
    await fsp.writeFile(file, 'external change');
    return handle;
  });
  await assert.rejects(saveExport(file, 'new'), { code: 'EEXIST' });
  assert.equal(await fsp.readFile(file, 'utf8'), 'external change');
  await fsp.writeFile(file, 'original');
  await assert.rejects(saveExport(file, 'replacement'), { code: 'EBUSY' });
  assert.equal(await fsp.readFile(file, 'utf8'), 'external change');
  assert.deepEqual(await fsp.readdir(dir), [path.basename(file)]);
});

test('a filesystem without hard links still publishes a new export exclusively', async t => {
  const { dir, file } = await target(t);
  t.mock.method(fsp, 'link', async () => { throw Object.assign(new Error('not supported'), { code: 'ENOTSUP' }); });
  await saveExport(file, 'new');
  assert.equal(await fsp.readFile(file, 'utf8'), 'new');
  assert.deepEqual(await fsp.readdir(dir), [path.basename(file)]);
});

test('the export destination must be a regular file, never a directory or symlink', async t => {
  const { dir, file } = await target(t);
  await assert.rejects(saveExport(dir, 'data'), { code: 'EISDIR' });
  if (process.platform === 'win32') return;
  const original = path.join(dir, 'original');
  await fsp.writeFile(original, 'original');
  await fsp.symlink(original, file);
  await assert.rejects(saveExport(file, 'data'), { code: 'ELOOP' });
  assert.equal(await fsp.readFile(original, 'utf8'), 'original');
  assert.equal((await fsp.lstat(file)).isSymbolicLink(), true);
});
