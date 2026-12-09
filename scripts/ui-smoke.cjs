'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

if (!process.versions.electron) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'foldertree-ui-'));
  try {
    const result = spawnSync(require('electron'), [__filename], {
      stdio: 'inherit', env: { ...process.env, FOLDERTREE_TEST_DIR: temp }, timeout: 45000,
    });
    if (result.error) throw result.error;
    process.exitCode = result.status ?? 1;
  } finally { fs.rmSync(temp, { recursive: true, force: true, maxRetries: 3 }); }
} else {
  run().catch(err => { console.error(err); require('electron').app.exit(1); });
}

async function run() {
  const { app, dialog } = require('electron');
  const XLSX = require('xlsx');
  const temp = process.env.FOLDERTREE_TEST_DIR;
  const root = path.join(temp, 'tree'), target = path.join(root, 'Target');
  fs.mkdirSync(target, { recursive: true });
  fs.writeFileSync(path.join(target, 'nested-note.txt'), 'hidden while collapsed');
  fs.writeFileSync(path.join(root, 'note.txt'), 'original');
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['库存', 42]]), '库存表');
  XLSX.writeFile(book, path.join(root, 'sales #%.xlsx'));

  app.setPath('userData', path.join(temp, 'profile'));
  app.disableHardwareAcceleration();
  dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [root] });
  const ready = new Promise(resolve => {
    app.once('browser-window-created', (_event, win) => win.webContents.once('did-finish-load', () => resolve(win)));
  });
  require('../main');
  const win = await ready;
  const js = script => win.webContents.executeJavaScript(script);
  async function until(condition) {
    const end = Date.now() + 7000;
    while (Date.now() < end) {
      if (await js(condition)) return;
      await new Promise(resolve => setTimeout(resolve, 30));
    }
    throw new Error('Timed out waiting for ' + condition);
  }
  async function hover(name) {
    await until("!!activeTab()?.root && !activeTab().target && !activeTab()._lraf");
    win.webContents.sendInputEvent({ type: 'mouseMove', x: 3, y: 55 });
    const point = await js(`(() => {
      const rect = card(${JSON.stringify(name)}).getBoundingClientRect();
      return { x: Math.round(rect.x + rect.width / 2), y: Math.round(rect.y + rect.height / 2) };
    })()`);
    win.webContents.sendInputEvent({ type: 'mouseMove', ...point });
  }
  await js(`
    window.errors = [];
    window.addEventListener('error', e => errors.push(e.message));
    window.addEventListener('unhandledrejection', e => errors.push(String(e.reason)));
    window.card = name => [...document.querySelectorAll('#nodes .gnode')].find(el => el.querySelector('.glabel').textContent === name);
    window.action = (name, label) => {
      card(name).dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 230, clientY: 180 }));
      const button = [...document.querySelectorAll('#ctxMenu button')].find(b => b.textContent.includes(label));
      if (!button || button.disabled) throw new Error('Unavailable action ' + label);
      button.click();
    };
    document.getElementById('btnOpenBig').click();
  `);
  await until("!!card('sales #%.xlsx')");
  await js(`
    window.originalRoot = activeTab().root;
    window.originalCard = card('Target');
    document.getElementById('btnRefresh').click();
  `);
  await until('!activeTab().loading');
  assert.equal(await js("activeTab().root === originalRoot && card('Target') === originalCard"), true);
  await js(`
    searchInput.value = 'nested-note';
    searchInput.dispatchEvent(new Event('input', {bubbles:true}));
    searchInput.dispatchEvent(new KeyboardEvent('keydown', {key:'Enter', bubbles:true}));
  `);
  await until("!!card('nested-note.txt') && activeTab().searchFocus?.name === 'nested-note.txt'");
  await js("document.getElementById('searchClear').click()");
  await until("!card('nested-note.txt')");
  await hover('sales #%.xlsx');
  await until("document.querySelector('.preview-grid')?.textContent.includes('42')");
  assert.match(await js("document.querySelector('.sheet-picker').value + document.querySelector('.preview-grid').textContent"), /库存/);

  await hover('note.txt');
  await until("document.querySelector('.tt-name')?.textContent.includes('note.txt')");

  await js("action('note.txt','Duplicate here')");
  await until("!!card('note (copy).txt')");
  assert.equal(fs.readFileSync(path.join(root, 'note (copy).txt'), 'utf8'), 'original');
  await js("action('note.txt','Move…')");
  assert.equal(await js("card('note.txt').classList.contains('move-source')"), true);
  await js("document.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape',bubbles:true}))");
  assert.equal(await js("card('note.txt').classList.contains('move-source')"), false);
  await js("action('note.txt','Move…'); action('Target','Move here')");
  await until("document.getElementById('transferStatus').textContent.includes('Moved')");
  assert.equal(fs.existsSync(path.join(root, 'note.txt')), false);
  assert.equal(fs.readFileSync(path.join(target, 'note.txt'), 'utf8'), 'original');

  await js("window.originalTab = document.querySelector('.tab.active'); window.targetCard = card('Target'); document.querySelector('.tab-add').click()");
  assert.equal(await js("card('Target') === undefined && targetCard.getBoundingClientRect().width === 0"), true);
  await js("originalTab.click()");
  await until("!!card('Target')");
  assert.equal(await js("document.querySelector('.tab.active') === originalTab && card('Target') === targetCard"), true);
  const exported = JSON.parse(await js("formatTree(activeTab().root, 'json')"));
  const targetData = exported.children.find(n => n.name === 'Target');
  assert.deepEqual(targetData.children.map(n => n.name), ['nested-note.txt', 'note.txt']);
  assert.equal(targetData.children[1].type, 'file');
  assert.equal(targetData.children[1].size, Buffer.byteLength('original'));
  assert.deepEqual(await js('window.errors'), []);
  console.log('Electron UI passed: search restoration, refresh, document hover, transfers, tab reuse and JSON export.');
  app.exit(0);
}
