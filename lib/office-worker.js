'use strict';

const { parentPort, workerData } = require('node:worker_threads');
const fs = require('node:fs/promises');

const ROWS = 40, COLS = 12, SHEETS = 6, TEXT = 24000;

// Check expansion size before ZIP-based Office parsers allocate the document.
function checkArchive(input) {
  const yauzl = require('yauzl');
  return new Promise((resolve, reject) => {
    yauzl.fromBuffer(input, { lazyEntries: true }, (err, zip) => {
      if (err) return reject(err);
      let total = 0;
      zip.once('error', reject);
      zip.once('end', resolve);
      zip.on('entry', entry => {
        total += entry.uncompressedSize;
        if (total > 96 * 1024 * 1024 || zip.entryCount > 16000 || entry.isEncrypted()) {
          zip.close();
          reject(new Error('Archive too large or encrypted'));
        } else zip.readEntry();
      });
      zip.readEntry();
    });
  });
}

async function readOffice() {
  const { file, ext } = workerData;
  const input = await fs.readFile(file);
  if (input[0] === 0x50 && input[1] === 0x4b) await checkArchive(input);
  else if (!['doc', 'xls'].includes(ext) || input[0] !== 0xd0 || input[1] !== 0xcf) throw new Error('Invalid document');
  if (ext === 'doc' || ext === 'docx') {
    const WordExtractor = require('word-extractor');
    const doc = await new WordExtractor().extract(input);
    const body = doc.getBody().trim();
    return { kind: 'word', text: body.slice(0, TEXT), clipped: body.length > TEXT };
  }

  const XLSX = require('xlsx');
  const meta = XLSX.read(input, { bookSheets: true });
  if (!meta.SheetNames.length) return { kind: 'sheet', sheets: [] };
  const names = meta.SheetNames.slice(0, SHEETS);
  const options = { sheetRows: ROWS, cellHTML: false, cellFormula: false };
  const book = XLSX.read(input, { ...options, sheets: names });
  const sheets = names.map(name => {
    let sheet = book.Sheets[name];
    if (sheet?.['!fullref']) {
      const start = XLSX.utils.decode_range(sheet['!fullref']).s.r;
      if (start > 0) {
        // sheetRows counts from row 1. A report can begin well below the first 40 rows.
        sheet = XLSX.read(input, { ...options, sheets: [name], sheetRows: start + ROWS }).Sheets[name];
      }
    }
    if (!sheet || !sheet['!ref']) return { name, rows: [], start: 1, columns: [], clipped: false };
    const range = XLSX.utils.decode_range(sheet['!ref']);
    const full = XLSX.utils.decode_range(sheet['!fullref'] || sheet['!ref']);
    const endRow = Math.min(range.e.r, range.s.r + ROWS - 1);
    const endCol = Math.min(range.e.c, range.s.c + COLS - 1);
    const columns = [], rows = [];
    let clipped = full.e.r > endRow || full.e.c > endCol;
    for (let c = range.s.c; c <= endCol; c++) columns.push(XLSX.utils.encode_col(c));
    for (let r = range.s.r; r <= endRow; r++) {
      const row = [];
      for (let c = range.s.c; c <= endCol; c++) {
        const cell = sheet[XLSX.utils.encode_cell({ r, c })];
        const value = cell ? XLSX.utils.format_cell(cell) : '';
        if (value.length > 256) clipped = true;
        row.push(value.slice(0, 256));
      }
      rows.push(row);
    }
    return { name, rows, start: range.s.r + 1, columns, clipped };
  });
  return { kind: 'sheet', sheets, clipped: meta.SheetNames.length > names.length };
}

const preview = workerData.ext === 'md' || workerData.ext === 'markdown'
  ? require('./text-preview').readMarkdown(workerData.file) : readOffice();
preview.then(result => parentPort.postMessage(result), () => parentPort.postMessage({ error: 'UNREADABLE' }));
