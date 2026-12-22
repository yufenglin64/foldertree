'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const XLSX = require('xlsx');
const { CFB } = XLSX;
const previews = require('../lib/previews');
const media = require('../lib/preview-media');

async function fixture(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'foldertree-preview-'));
  t.after(async () => {
    previews.cancel();
    media.clear();
    await fs.rm(dir, { recursive: true, force: true });
  });
  const root = await fs.realpath(dir), roots = new Map([[root, root]]);
  return {
    async file(name, bytes = '') {
      const item = path.join(root, name);
      await fs.writeFile(item, bytes);
      return item;
    },
    preview: (item, id = 1) => previews.preview(roots, root, item, id),
  };
}

test('empty text is valid, empty binary previews and truncated Office documents are rejected', async t => {
  const { file, preview } = await fixture(t);
  assert.equal((await preview(await file('空.txt'))).text, '');
  assert.equal((await preview(await file('空.md'))).html, '');
  for (const ext of ['doc', 'docx', 'xls', 'xlsx', 'pdf', 'png', 'webm']) {
    assert.deepEqual(await preview(await file('empty.' + ext)), { error: 'UNREADABLE' }, ext);
  }
  for (const ext of ['doc', 'docx', 'xls', 'xlsx']) {
    const header = Buffer.from(ext.endsWith('x') ? '504b0304' : 'd0cf11e0a1b11ae1', 'hex');
    assert.deepEqual(await preview(await file('broken.' + ext, header)), { error: 'UNREADABLE' }, ext);
  }
});

test('oversize Office and PDF previews stop before parsing, oversized Markdown yields an excerpt', async t => {
  const { file, preview } = await fixture(t);
  for (const ext of ['pdf', 'xls', 'docx']) {
    const item = await file('large.' + ext);
    await fs.truncate(item, (ext === 'pdf' ? 128 : 32) * 1024 * 1024 + 1);
    assert.deepEqual(await preview(item), { error: ext === 'pdf' ? 'PDF_LIMIT' : 'OFFICE_LIMIT' });
  }
  const excerpt = await preview(await file('large.markdown', '# 标题\n' + '中'.repeat(30000) + '\n尾注'));
  assert.equal(excerpt.clipped, true);
  assert.match(excerpt.html, /<h1>标题<\/h1>/);
  assert.doesNotMatch(excerpt.html, /尾注|�/);
});

test('protected Office containers are not mistaken for plain workbooks or documents', async t => {
  const { file, preview } = await fixture(t);
  // Password-protected OOXML uses a compound container instead of a normal ZIP.
  const container = CFB.utils.cfb_new();
  for (const name of ['EncryptionInfo', 'EncryptedPackage']) CFB.utils.cfb_add(container, name, Buffer.alloc(64));
  for (const ext of ['docx', 'xlsx']) {
    const item = await file('protected.' + ext, CFB.write(container, { type: 'buffer' }));
    assert.deepEqual(await preview(item), { error: 'UNREADABLE' });
  }
});

test('Excel 5.0 BIFF5 code page 936 preserves Chinese worksheet and cell labels', async t => {
  const { file, preview } = await fixture(t);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['HK01', 'AB01', 123]]), 'A101');
  // The BIFF5 writer only emits Western text. Replace fixed-width placeholders with
  // the actual double-byte labels and update its CODEPAGE record without moving offsets.
  const binary = CFB.read(XLSX.write(book, { type: 'buffer', bookType: 'biff5' }), { type: 'buffer' });
  const stream = CFB.find(binary, 'Book').content;
  const page = stream.indexOf(Buffer.from('42000200e404', 'hex'));
  assert.ok(page >= 0);
  stream.writeUInt16LE(936, page + 4);
  for (const [label, hex] of [['A101', 'd6d0cec4'], ['HK01', 'bfcdbba7'], ['AB01', 'd6d0b9fa']]) {
    Buffer.from(hex, 'hex').copy(stream, stream.indexOf(label));
  }
  const result = await preview(await file('中文.xls', CFB.write(binary, { type: 'buffer' })));
  assert.equal(result.sheets[0].name, '中文');
  assert.deepEqual(result.sheets[0].rows, [['客户', '中国', '123']]);
});

test('Excel limits preserve complete Unicode characters and flag clipped rows, columns and sheets', async t => {
  const { file, preview } = await fixture(t);
  const book = XLSX.utils.book_new(), prefix = '文'.repeat(255);
  for (let i = 0; i < 7; i++) {
    const sheet = XLSX.utils.aoa_to_sheet([[prefix + '𠮷野家', ...Array(12).fill('列')]]);
    XLSX.utils.sheet_add_aoa(sheet, [['第41行']], { origin: 'A41' });
    XLSX.utils.book_append_sheet(book, sheet, '表' + i);
  }
  const result = await preview(await file('长表.xlsx', XLSX.write(book, { type: 'buffer', bookType: 'xlsx' })));
  assert.equal(result.clipped, true);
  assert.equal(result.sheets.length, 6);
  const sheet = result.sheets[0];
  assert.equal(sheet.clipped, true);
  assert.equal(sheet.columns.length, 12);
  assert.ok(sheet.rows.length <= 40);
  assert.equal(sheet.rows[0][0], prefix);
});

test('DOCX with an embedded picture preserves surrounding text and clips at a Unicode boundary', async t => {
  const { file, preview } = await fixture(t);
  const doc = CFB.utils.cfb_new(), rels = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const filler = '文'.repeat(23995);
  const parts = {
    '[Content_Types].xml': '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    '_rels/.rels': '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' + rels + '/officeDocument" Target="word/document.xml"/></Relationships>',
    'word/document.xml': '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="' + rels + '"><w:body><w:p><w:r><w:t>图前</w:t><w:drawing><a:blip r:embed="rId2"/></w:drawing><w:t>图后' + filler + '𠮷野家</w:t></w:r></w:p></w:body></w:document>',
    'word/_rels/document.xml.rels': '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId2" Type="' + rels + '/image" Target="media/image.png"/></Relationships>',
    'word/media/image.png': await fs.readFile(path.join(__dirname, '..', 'renderer', 'icon.png')),
  };
  for (const [name, value] of Object.entries(parts)) CFB.utils.cfb_add(doc, name, Buffer.from(value));
  const result = await preview(await file('图.docx', CFB.write(doc, { type: 'buffer', fileType: 'zip' })));
  assert.equal(result.kind, 'word');
  assert.equal(result.clipped, true);
  assert.equal(result.text.length, 23999);
  assert.equal(result.text, '图前图后' + filler);
});

test('dismissal during text I/O or Markdown image resolution discards the old result', async t => {
  const { file, preview } = await fixture(t);
  const txt = await file('a.txt', 'old'), image = await file('a.png'), md = await file('a.md', '![图](a.png)');
  const open = fs.open, stat = fs.stat;
  t.mock.method(fs, 'open', (...args) => {
    if (args[0] === txt) previews.cancel(1);
    return open(...args);
  });
  t.mock.method(fs, 'stat', (...args) => {
    if (args[0] === image) previews.cancel(2);
    return stat(...args);
  });
  assert.deepEqual(await preview(txt, 1), { error: 'CANCELLED' });
  assert.deepEqual(await preview(md, 2), { error: 'CANCELLED' });
});

test('cancelling a worker or superseding many previews leaves the newest request intact', async t => {
  const { file, preview } = await fixture(t);
  const md = await file('start.md', '# old'), txt = await file('next.txt', 'new');
  const stop = () => previews.cancel(1);
  process.once('worker', stop);
  t.after(() => process.off('worker', stop));
  assert.deepEqual(await preview(md, 1), { error: 'CANCELLED' });
  const old = Array.from({ length: 30 }, (_, i) => preview(md, i + 2));
  const current = preview(txt, 32);
  previews.cancel(31);
  for (const result of await Promise.all(old)) assert.deepEqual(result, { error: 'CANCELLED' });
  assert.equal((await current).text, 'new');
});

test('closing a hover aborts a live video stream and invalidates all its attachment URLs', async t => {
  const { file } = await fixture(t);
  const item = await file('clip.webm');
  await fs.truncate(item, 16 * 1024 * 1024);
  const url = pathToFileURL(item).href;
  const published = media.begin(1)({ url, attachments: [url, null] });
  const response = await media.serve(new Request(published.url));
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  const reader = response.body.getReader();
  assert.equal((await reader.read()).done, false);
  media.clear(1);
  await assert.rejects(async () => {
    while (!(await reader.read()).done) { /* Drain any already buffered bytes. */ }
  }, { name: 'AbortError' });
  assert.equal(published.attachments[1], null);
  for (const ticket of [published.url, published.attachments[0]]) {
    assert.equal((await media.serve(new Request(ticket))).status, 410);
  }
});
