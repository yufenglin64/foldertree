'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs/promises');
const { transfer } = require('../lib/transfers');
const previews = require('../lib/previews');

async function fixture(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'foldertree-test-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const roots = new Map([[root, await fs.realpath(root)]]);
  const work = new Set();
  async function run(action, source, target = root, more = {}) {
    return transfer(roots, { sourceRoot: root, source, action, targetRoot: root, target, lang: 'zh', ...more }, work, () => { throw new Error('Unexpected cross-volume move'); });
  }
  return { root, roots, work, run };
}

test('rename keeps the parent, content, Unicode and case-only spelling changes', async t => {
  const { root, run } = await fixture(t);
  const dir = path.join(root, '资料.2026'), file = path.join(dir, '原稿.txt');
  await fs.mkdir(dir);
  await fs.writeFile(file, '原文');
  assert.deepEqual(await run('rename', file, root, { name: '原稿.txt' }), { path: file });
  const renamed = await run('rename', file, root, { name: '报告 #🌱.md' });
  assert.equal(renamed.path, path.join(dir, '报告 #🌱.md'));
  await assert.rejects(fs.lstat(file), { code: 'ENOENT' });
  await run('rename', renamed.path, root, { name: '报告 #🌱.MD' });
  const moved = await run('rename', dir, root, { name: '归档' });
  assert.deepEqual(await fs.readdir(moved.path), ['报告 #🌱.MD']);
  assert.equal(await fs.readFile(path.join(moved.path, '报告 #🌱.MD'), 'utf8'), '原文');
});

test('rename rejects invalid names, unscanned paths, roots and existing destinations', async t => {
  const { root, run } = await fixture(t);
  const src = path.join(root, 'one'), dest = path.join(root, 'two');
  await fs.writeFile(src, 'first');
  await fs.writeFile(dest, 'second');
  await fs.mkdir(path.join(root, 'folder'));
  const invalid = ['', '   ', '.', '..', '../other', 'other/file', 'dir\\file', 'bad\0name', 'a\nb', '\ud800', 11, null];
  if (process.platform === 'win32') invalid.push('aux.txt', 'COM1', 'NUL', 'x.', 'y ', 'a:b', 'a?b');
  for (const name of invalid) await assert.rejects(run('rename', src, root, { name }), { code: 'INVALID_NAME' });
  for (const name of ['two', 'folder']) await assert.rejects(run('rename', src, root, { name }), { code: 'EEXIST' });
  await assert.rejects(run('rename', root, root, { name: 'new' }), { code: 'INVALID_SOURCE' });
  await assert.rejects(run('rename', path.dirname(root), root, { name: 'new' }), { code: 'OUTSIDE_ROOT' });
  assert.equal(await fs.readFile(src, 'utf8'), 'first');
  assert.equal(await fs.readFile(dest, 'utf8'), 'second');
});

test('rename never overwrites a second hard link or follows the target of a symbolic link', { skip: process.platform === 'win32' }, async t => {
  const { root, run } = await fixture(t);
  const link = path.join(root, 'link');
  await fs.symlink(os.tmpdir(), link);
  const result = await run('rename', link, root, { name: 'outside' });
  assert.equal(await fs.readlink(result.path), os.tmpdir());
  const file = path.join(root, 'report');
  await fs.writeFile(file, 'data');
  await assert.rejects(run('rename', file, root, { name: 'outside' }), { code: 'EEXIST' });
  const alias = path.join(root, 'REPORT');
  if (await fs.lstat(alias).catch(() => null)) return; // Case-insensitive volume.
  await fs.link(file, alias);
  await assert.rejects(run('rename', file, root, { name: 'REPORT' }), { code: 'EEXIST' });
  assert.equal((await fs.lstat(file)).nlink, 2);
});

test('failed rename leaves the source and removes its temporary destination', async t => {
  const { root, run } = await fixture(t);
  const file = path.join(root, 'original');
  await fs.writeFile(file, 'keep');
  t.mock.method(fs, 'rename', async () => { throw Object.assign(new Error('locked'), { code: 'EPERM' }); });
  await assert.rejects(run('rename', file, root, { name: 'changed' }), { code: 'EPERM' });
  assert.deepEqual(await fs.readdir(root), ['original']);
  assert.equal(await fs.readFile(file, 'utf8'), 'keep');
});

test('concurrent duplicates keep the source, existing copy, file extension and bytes', async t => {
  const { root, run, work } = await fixture(t);
  const src = path.join(root, '报表 #%.xlsx'), bytes = Buffer.from([1, 0, 3, 25, 255]);
  await fs.writeFile(src, bytes);
  await fs.writeFile(path.join(root, '报表 #% (1).xlsx'), 'existing');
  const copies = await Promise.all([run('copy', src), run('copy', src, root, { lang: 'en' })]);
  assert.equal(new Set(copies.map(c => c.path)).size, 2);
  for (const c of copies) { assert.match(c.path, /\([23]\)\.xlsx$/); assert.deepEqual(await fs.readFile(c.path), bytes); }
  assert.equal(await fs.readFile(path.join(root, '报表 #% (1).xlsx'), 'utf8'), 'existing');
  assert.deepEqual(await fs.readFile(src), bytes);
  assert.equal(work.size, 0);
});

test('copying a numbered file advances the counter and skips occupied names', async t => {
  const { root, run } = await fixture(t);
  const source = path.join(root, 'archive.tar (9).gz'), existing = path.join(root, 'archive.tar (10).gz');
  await fs.writeFile(source, 'original');
  await fs.writeFile(existing, 'keep');
  const copy = await run('copy', source);
  assert.equal(path.basename(copy.path), 'archive.tar (11).gz');
  assert.equal(await fs.readFile(copy.path, 'utf8'), 'original');
  assert.equal(await fs.readFile(existing, 'utf8'), 'keep');
});

test('dotfiles, extensionless names and large counters keep one numeric suffix', async t => {
  const { root, run } = await fixture(t);
  for (const [from, to] of [
    ['.env', '.env (1)'],
    ['.env (1)', '.env (2)'],
    ['.settings.json', '.settings (1).json'],
    ['LICENSE', 'LICENSE (1)'],
    ['image (9007199254740992).png', 'image (9007199254740993).png'],
  ]) {
    const source = path.join(root, from);
    await fs.writeFile(source, 'file');
    assert.equal(path.basename((await run('copy', source)).path), to);
  }
});

test('numbered copies of near-limit Unicode names keep intact characters and the extension', async t => {
  const { root, run } = await fixture(t);
  const source = path.join(root, '春'.repeat(83) + '.xlsx');
  await fs.writeFile(source, 'inventory');
  for (const suffix of [' (1).xlsx', ' (2).xlsx']) {
    const copy = await run('copy', source);
    const name = path.basename(copy.path);
    assert.ok(name === '春'.repeat(83) + suffix || Buffer.byteLength(name) <= 255);
    assert.ok(name.endsWith(suffix));
    assert.match(name.slice(0, -suffix.length), /^春+$/u);
    assert.equal(await fs.readFile(copy.path, 'utf8'), 'inventory');
  }
});

test('duplicate and move nested folders including hidden files and empty subfolders', async t => {
  const { root, run } = await fixture(t);
  const src = path.join(root, 'Reports.2026'), dest = path.join(root, 'destination');
  await fs.mkdir(path.join(src, 'empty'), { recursive: true });
  await fs.writeFile(path.join(src, '.notes'), 'hidden');
  await fs.mkdir(dest);
  const copy = await run('copy', src);
  assert.equal(path.basename(copy.path), 'Reports.2026 (1)');
  const next = await run('copy', copy.path);
  assert.equal(path.basename(next.path), 'Reports.2026 (2)');
  assert.equal(await fs.readFile(path.join(next.path, '.notes'), 'utf8'), 'hidden');
  assert.deepEqual((await fs.readdir(copy.path)).sort(), ['.notes','empty']);
  const moved = await run('move', src, dest);
  assert.equal(await fs.readFile(path.join(moved.path, '.notes'), 'utf8'), 'hidden');
  await assert.rejects(fs.lstat(src), { code: 'ENOENT' });
  assert.ok((await fs.stat(copy.path)).isDirectory());
});

test('reject same parent, descendants, roots, unscanned paths and destination collisions', async t => {
  const { root, run } = await fixture(t);
  const dir = path.join(root, 'a'), sub = path.join(dir, 'child'), to = path.join(root, 'to');
  await fs.mkdir(sub, { recursive: true });
  await fs.mkdir(path.join(to, 'a'), { recursive: true });
  for (const [target, code] of [[root,'SAME_PARENT'],[sub,'DESCENDANT'],[dir,'DESCENDANT'],[to,'EEXIST']]) {
    await assert.rejects(run('move', dir, target), { code });
  }
  await assert.rejects(run('copy', root), { code: 'INVALID_SOURCE' });
  await assert.rejects(run('copy', path.join(os.tmpdir(),'external')), { code: 'OUTSIDE_ROOT' });
  await assert.rejects(run('move', dir, to, { targetRoot: to }), { code: 'OUTSIDE_ROOT' });
  assert.deepEqual(await fs.readdir(dir), ['child']);
  assert.deepEqual(await fs.readdir(path.join(to,'a')), []);
});

test('links remain links and external link targets cannot be used as destination or preview', { skip: process.platform === 'win32' }, async t => {
  const { root, roots, run } = await fixture(t);
  await fs.writeFile(path.join(root, 'source'), 'abc');
  const link = path.join(root, 'link'), external = path.join(root, 'outside');
  await fs.symlink('source', link);
  await fs.symlink(os.tmpdir(), external);
  const copy = await run('copy',link);
  assert.equal(await fs.readlink(copy.path), 'source');
  await assert.rejects(run('move',link,external), { code:'OUTSIDE_ROOT' });
  assert.equal((await previews.preview(roots,root,external,1)).error,'OUTSIDE_ROOT');
});

test('cross-volume failure to retire the source keeps a complete destination and the original', async t => {
  const { root, roots, work } = await fixture(t);
  const shm = '/dev/shm';
  if (!(await fs.stat(shm).catch(() => null)) || (await fs.stat(shm)).dev === (await fs.stat(root)).dev) return t.skip('requires two writable volumes');
  const dest = await fs.mkdtemp(path.join(shm,'foldertree-test-'));
  t.after(() => fs.rm(dest,{recursive:true,force:true}));
  roots.set(dest, await fs.realpath(dest));
  const src = path.join(root, 'a.txt');
  await fs.writeFile(src, 'content');
  const req = {action:'move',sourceRoot:root,source:src,targetRoot:dest,target:dest};
  const res = await transfer(roots, req, work, async () => { throw new Error('Trash unavailable'); });
  assert.equal(res.sourceRetained,true);
  assert.equal(await fs.readFile(src,'utf8'),'content');
  assert.equal(await fs.readFile(res.path,'utf8'),'content');
  const next = path.join(root, 'b.txt');
  await fs.writeFile(next, 'next');
  const trash = path.join(root, '.trash');
  const ok = await transfer(roots, {...req,source:next}, work, p => fs.rename(p,trash));
  assert.ok(!ok.error);
  assert.equal(await fs.readFile(ok.path,'utf8'),'next');
  await assert.rejects(fs.lstat(next), {code:'ENOENT'});
});

test('legacy and modern Excel previews preserve values, sheet names and display limits', async t => {
  const { root, roots } = await fixture(t);
  const XLSX = require('xlsx');
  for (const ext of ['xls','xlsx']) {
    const file = path.join(root, '表.'+ext);
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(Array.from({length:75},(_,i)=>[i,'客户',false])),'工作表');
    XLSX.writeFile(book,file);
    const res = await previews.preview(roots,root,file,2);
    assert.equal(res.kind,'sheet');
    assert.equal(res.sheets[0].name,'工作表');
    assert.deepEqual(res.sheets[0].rows[0],['0','客户','FALSE']);
    assert.ok(res.sheets[0].rows.length <= 40);
    await fs.writeFile(file,'invalid');
    assert.equal((await previews.preview(roots,root,file,3)).error,'UNREADABLE');
  }
});

test('preview paths escape reserved URL characters and large Office files get a bounded response', async t => {
  const { root, roots } = await fixture(t);
  const pdf = path.join(root, 'report #%.pdf');
  await fs.writeFile(pdf,'pdf');
  const res = await previews.preview(roots,root,pdf,4);
  assert.equal(res.kind,'pdf');
  assert.match(res.url,/%23%25\.pdf$/);
  const big = path.join(root,'large.docx');
  await fs.writeFile(big,'');
  await fs.truncate(big,33*1024*1024);
  assert.equal((await previews.preview(roots,root,big,5)).error,'OFFICE_LIMIT');
});

test('a failed directory copy cleans its partial staging tree', { skip: process.platform === 'win32' }, async t => {
  const { root, run, work } = await fixture(t);
  const src = path.join(root, 'folder');
  await fs.mkdir(src);
  await fs.writeFile(path.join(src, 'a.txt'), 'keep');
  const server = require('node:net').createServer();
  await new Promise((resolve, reject) => server.once('error', reject).listen(path.join(src, 'socket'), resolve));
  try {
    await assert.rejects(run('copy', src));
    assert.deepEqual(await fs.readdir(root), ['folder']);
    assert.deepEqual(await fs.readFile(path.join(src, 'a.txt'), 'utf8'), 'keep');
    assert.equal(work.size, 0);
  } finally { await new Promise(resolve => server.close(resolve)); }
});

test('Excel previews start at the populated range when data begins below row 40', async t => {
  const { root, roots } = await fixture(t);
  const XLSX = require('xlsx');
  for (const ext of ['xls','xlsx']) {
    const file = path.join(root, 'offset.' + ext), book = XLSX.utils.book_new();
    const sheet = { D200: { t: 's', v: '库存' }, '!ref': 'D200:D200' };
    XLSX.utils.book_append_sheet(book, sheet, 'offset');
    XLSX.writeFile(book, file);
    const { sheets } = await previews.preview(roots, root, file, 6);
    assert.equal(sheets[0].start, 200);
    assert.deepEqual(sheets[0].rows, [['库存']]);
    assert.deepEqual(sheets[0].columns, ['D']);
  }
});

test('a Word preview reads paragraphs from a local DOCX archive', async t => {
  const { root, roots } = await fixture(t);
  const { CFB } = require('xlsx'), book = CFB.utils.cfb_new();
  const word = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml';
  const parts = {
    '[Content_Types].xml': '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="' + word + '"/></Types>',
    '_rels/.rels': '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    'word/document.xml': '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>文件树预览</w:t></w:r></w:p></w:body></w:document>',
  };
  for (const [name, body] of Object.entries(parts)) CFB.utils.cfb_add(book, name, Buffer.from(body));
  const file = path.join(root, 'report.docx');
  await fs.writeFile(file, CFB.write(book, { type:'buffer', fileType:'zip' }));
  const res = await previews.preview(roots, root, file, 7);
  assert.equal(res.kind, 'word');
  assert.match(res.text, /文件树预览/);
});

test('trash sends the selected item to the system trash and keeps it intact when trash refuses', async t => {
  const { root, roots, work } = await fixture(t);
  const tree = path.join(root, 'branch'), bin = path.join(root, 'bin');
  await fs.mkdir(tree);
  await fs.writeFile(path.join(tree, 'leaf.txt'), 'recoverable');
  const request = { action: 'trash', source: tree, sourceRoot: root };
  const refuse = () => { throw new Error('No trash service'); };
  await assert.rejects(transfer(roots, request, work, refuse), { code: 'TRASH_UNAVAILABLE' });
  assert.equal(await fs.readFile(path.join(tree, 'leaf.txt'), 'utf8'), 'recoverable');
  for (const [source, code] of [[root, 'INVALID_SOURCE'], [path.dirname(root), 'OUTSIDE_ROOT']]) {
    await assert.rejects(transfer(roots, { ...request, source }, work, refuse), { code });
  }
  const result = await transfer(roots, request, work, p => fs.rename(p, bin));
  assert.equal(result.path, tree);
  assert.equal(await fs.readFile(path.join(bin, 'leaf.txt'), 'utf8'), 'recoverable');
  await assert.rejects(fs.stat(tree), { code: 'ENOENT' });
});

test('text previews bound reads, respect byte boundaries and reopen modified text', async t => {
  const { root, roots } = await fixture(t);
  const file = path.join(root, '笔记.TXT');
  const show = () => previews.preview(roots, root, file, 1);
  await fs.writeFile(file, Buffer.from('\ufeff标题\r\n  内容', 'utf16le'));
  assert.equal((await show()).text, '标题\r\n  内容');
  await fs.writeFile(file, Buffer.from([0xd6, 0xd0, 0xce, 0xc4]));
  assert.equal((await show()).text, '中文');
  await fs.writeFile(file, 'a'.repeat(65535) + '春'.repeat(6000));
  const long = await show();
  assert.equal(long.text, 'a'.repeat(65535));
  assert.equal(long.clipped, true);
  await fs.writeFile(file, '');
  assert.deepEqual(await show(), { kind: 'text', text: '', clipped: false });
});

test('Markdown renders structure, treats raw HTML as text and scopes image attachments', async t => {
  const { root, roots } = await fixture(t);
  const file = path.join(root, '说明.MD');
  const img = path.join(root, 'spring leaf.png');
  await fs.writeFile(img, 'image');
  await fs.writeFile(file, '# 清单\n\n> **标题**\n\n~~~js\nconst x = 2;\n~~~\n\n| a |\n|---|\n| b |\n\n<script>hello</script>\n\n![本地](spring%20leaf.png) ![外部](https://example.org/test.png) ![上级](../escape.png)');
  const result = await previews.preview(roots, root, file, 4);
  assert.match(result.html, /<h1>清单<\/h1>/);
  for (const tag of ['blockquote', 'strong', 'pre', 'table']) assert.ok(result.html.includes('<' + tag + '>'));
  assert.doesNotMatch(result.html, /<script|src="https/i);
  assert.match(result.html, /&lt;script&gt;/);
  assert.equal(result.attachments[0], require('node:url').pathToFileURL(img).href);
  assert.equal(result.attachments[1], null);
});

test('preview media permits ranges, sends no-store and revokes every URL on dismissal', async t => {
  const { root } = await fixture(t);
  const media = require('../lib/preview-media');
  t.after(() => media.clear());
  const file = path.join(root, 'clip.webm');
  await fs.writeFile(file, '0123456789');
  const input = { kind:'video', url:require('node:url').pathToFileURL(file).href };
  const publish = media.begin(41), item = publish(input);
  const serve = (url, range) => media.serve(new Request(url, range ? { headers: { Range: range } } : {}));
  const response = await serve(item.url, 'bytes=3-6');
  assert.equal(response.status, 206);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  assert.equal(response.headers.get('Content-Range'), 'bytes 3-6/10');
  assert.equal(await response.text(), '3456');
  assert.equal(await (await serve(item.url, 'bytes=-2')).text(), '89');
  assert.equal((await serve(item.url, 'bytes=90-')).status, 416);
  const next = media.begin(42)(input);
  assert.notEqual(next.url, item.url);
  assert.equal((await serve(item.url)).status, 410);
  assert.deepEqual(publish(input), { error:'CANCELLED' });
  media.clear(41);
  assert.equal(await (await serve(next.url)).text(), '0123456789');
  media.clear(42);
  assert.equal((await serve(next.url)).status, 410);
});

test('failed rename leaves a destination that another program filled after reservation', async t => {
  const { root, run } = await fixture(t);
  const file = path.join(root, 'original'), occupant = path.join(root, 'new');
  await fs.writeFile(file, 'keep original');
  t.mock.method(fs, 'rename', async (_from, dest) => {
    await fs.writeFile(dest, 'keep occupant');
    throw Object.assign(new Error('busy'), { code: 'EPERM' });
  });
  await assert.rejects(run('rename', file, root, { name: 'new' }), { code: 'EPERM' });
  assert.equal(await fs.readFile(occupant, 'utf8'), 'keep occupant');
  assert.equal(await fs.readFile(file, 'utf8'), 'keep original');
});

test('staging failures leave no partial copy and never retire the source', async t => {
  const { root, run, work } = await fixture(t);
  const file = path.join(root, 'source');
  await fs.writeFile(file, 'never delete');
  for (const code of ['ENOSPC', 'EIO', 'EACCES']) {
    const copy = t.mock.method(fs, 'cp', async (_from, staged) => {
      await fs.writeFile(staged, 'incomplete');
      throw Object.assign(new Error(code), { code });
    });
    await assert.rejects(run('copy', file), { code });
    copy.mock.restore();
    assert.equal(await fs.readFile(file, 'utf8'), 'never delete');
    assert.deepEqual(await fs.readdir(root), ['source']);
    assert.equal(work.size, 0);
  }
});

test('cross-volume move keeps the source if the destination vanishes after publication', async t => {
  const { root, roots, work } = await fixture(t);
  const source = path.join(root, 'keep'), target = path.join(root, 'destination');
  await fs.mkdir(target);
  await fs.writeFile(source, 'original');
  const rename = fs.rename;
  t.mock.method(fs, 'rename', async (from, to) => {
    if (from === source) throw Object.assign(new Error(), { code: 'EXDEV' });
    await rename(from, to);
    await fs.unlink(to);
  });
  let retired = false;
  await assert.rejects(transfer(roots, { action: 'move', sourceRoot: root, source, targetRoot: root, target },
    work, () => { retired = true; }), { code: 'ENOENT' });
  assert.equal(retired, false);
  assert.equal(await fs.readFile(source, 'utf8'), 'original');
  assert.deepEqual(await fs.readdir(target), []);
  assert.equal(work.size, 0);
});

test('cross-volume moves recheck hidden descendants in both trees before retiring the source', async t => {
  const { root, roots, work } = await fixture(t);
  const target = path.join(root, 'target');
  await fs.mkdir(target);
  const rename = fs.rename;
  const scenarios = ['success', 'source changed', 'destination changed'];
  for (const scenario of scenarios) {
    const source = path.join(root, scenario), dest = path.join(target, scenario);
    const hidden = path.join('nested', '.hidden');
    await fs.mkdir(path.join(source, 'nested'), { recursive: true });
    await fs.writeFile(path.join(source, hidden), 'before');
    const publish = t.mock.method(fs, 'rename', async (from, to) => {
      if (from === source) throw Object.assign(new Error(), { code: 'EXDEV' });
      await rename(from, to);
      if (scenario !== 'success') {
        const changed = scenario === 'source changed' ? source : dest;
        await fs.writeFile(path.join(changed, hidden), 'changed');
      }
    });
    let retired = false;
    const move = transfer(roots, { action: 'move', sourceRoot: root, source, targetRoot: root, target },
      work, () => { retired = true; });
    if (scenario === 'destination changed') await assert.rejects(move, { code: 'EEXIST' });
    else if (scenario === 'source changed') assert.equal((await move).sourceRetained, true);
    else assert.equal((await move).path, dest);
    publish.mock.restore();
    assert.equal(retired, scenario === 'success');
    assert.equal(await fs.readFile(path.join(source, hidden), 'utf8'), scenario === 'source changed' ? 'changed' : 'before');
    assert.equal(await fs.readFile(path.join(dest, hidden), 'utf8'), scenario === 'destination changed' ? 'changed' : 'before');
    assert.equal(work.size, 0);
  }
});
