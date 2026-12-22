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
      stdio: 'inherit', env: { ...process.env, FOLDERTREE_TEST_DIR: temp, XDG_DATA_HOME: path.join(temp, 'data') }, timeout: 100000,
    });
    if (result.error) throw result.error;
    process.exitCode = result.status ?? 1;
  } finally { fs.rmSync(temp, { recursive: true, force: true, maxRetries: 3 }); }
} else {
  run().catch(err => { console.error(err); require('electron').app.exit(1); });
}

// Run using the normal renderer and a disposable Electron profile.
async function checkSettings(win, js, until) {
  const { version } = require('../package.json');
  const mod = process.platform === 'darwin' ? 'meta' : 'control';
  const modName = process.platform === 'darwin' ? 'Meta' : 'Ctrl';
  const key = (keyCode, modifiers = []) => {
    for (const type of ['keyDown', 'keyUp']) win.webContents.sendInputEvent({ type, keyCode, modifiers });
  };
  assert.equal(await js("$('appVersion').textContent"), 'v' + version);
  assert.ok(await js("$('brandPlay').dataset.hintAction === 'playLogo' && Preferences.shortcut('playLogo').endsWith('Shift+L')"));
  key('L', [mod, 'shift']);
  await until("!$('brandStage').hidden");
  await js("window.logoTrack = document.querySelector('.brand-curtain').getAnimations()[0];true");
  await until("logoTrack.currentTime > 350");
  key('L', [mod, 'shift']);
  await until("logoTrack.currentTime < 300 && logoTrack.playState==='running'");
  key(',', [mod]);
  assert.ok(await js("!$('settingsDialog').open && !$('brandStage').hidden"));
  key('Escape');
  await until("$('brandStage').hidden");
  // Headless X servers may lack a window manager. Exercise the same state notifications.
  const checkWindowButton = (visible, hidden, label) => until(
    "getComputedStyle($('" + visible + "')).display !== 'none' && getComputedStyle($('" + hidden + "')).display === 'none' && " +
    "!$('winMax').title && $('winMax').dataset.hint === tr('" + label + "') && $('winMax').ariaLabel === $('winMax').dataset.hint"
  );
  const originalLang = await js('currentLang');
  await checkWindowButton('maximizeIcon', 'restoreIcon', 'maximize');
  win.webContents.send('win:can-restore', true);
  await checkWindowButton('restoreIcon', 'maximizeIcon', 'restoreWindow');
  await js("setLang(currentLang === 'zh' ? 'en' : 'zh', false)");
  await checkWindowButton('restoreIcon', 'maximizeIcon', 'restoreWindow');
  win.webContents.send('win:can-restore', false);
  await checkWindowButton('maximizeIcon', 'restoreIcon', 'maximize');
  await js("setLang(" + JSON.stringify(originalLang) + ", false)");
  assert.ok(await js("layoutSel.value === 'h' && $('layoutCurrent').dataset.value === 'h'"));
  assert.ok(await js("document.body.classList.contains('light')"));
  await js("$('btnSettings').click(); true");
  assert.ok(await js("$('settingsDialog').open && !$('generalPane').hidden"));

  assert.ok(await js("!$('btnOpen') && scanLimit===500000 && $('btnOpenBig').offsetWidth>0"));
  assert.ok(await js("$('btnUndo').disabled && $('btnRedo').disabled && Preferences.shortcut('undo').includes('Z')"));
  await until("!$('hardwareAcceleration').disabled");
  await js("$('hardwareAcceleration').click()");
  await until("!$('hardwareAcceleration').disabled && $('hardwareAcceleration').ariaChecked==='false' && $('gpuHint').classList.contains('changed')");
  await js("$('hardwareAcceleration').click()");
  await until("!$('hardwareAcceleration').disabled && $('hardwareAcceleration').ariaChecked==='true' && !$('gpuHint').classList.contains('changed')");
  if (process.platform === 'linux') {
    const config = require('electron').app.getPath('appData');
    assert.equal(config, path.join(process.env.FOLDERTREE_TEST_DIR, 'config'));
    const login = path.join(config, 'autostart', 'com.linyufeng.foldertree.desktop');
    await js("$('launchAtLogin').click()");
    await until("!$('launchAtLogin').disabled && $('launchAtLogin').ariaChecked==='true'");
    assert.ok(fs.readFileSync(login, 'utf8').includes(path.resolve(__dirname, '..')));
    await js("$('launchAtLogin').click()");
    await until("!$('launchAtLogin').disabled && $('launchAtLogin').ariaChecked==='false'");
    assert.ok(!fs.existsSync(login));
  }
  await js("$('reduceMotion').click(); $('filesTab').click(); $('hoverPreview').click();true");
  assert.ok(await js("reducedMotion.matches && !Preferences.hoverEnabled()"));
  await js("$('hoverPreview').click(); $('generalTab').click(); $('reduceMotion').click();true");
  assert.ok(await js("Preferences.hoverEnabled()"));

  // Drive a scheduled tick from the local clock. A focused window must also
  // correct its palette immediately after sleep or a local time change.
  const changes = await js(`(() => {
    const OriginalDate = Date, originalTimeout = window.setTimeout;
    let h = 18, tick;
    const palette = () => document.body.classList.contains('light');
    const samples = [];
    try {
      window.Date = class extends OriginalDate { getHours() { return h; } };
      window.setTimeout = (fn, delay) => { if (fn.name === 'syncClock') tick = fn; else return originalTimeout(fn, delay); };
      document.querySelector('[data-mode="auto"]').click();
      samples.push(palette());
      h = 19; tick(); samples.push(palette());
      h = 6; window.dispatchEvent(new Event('focus')); samples.push(palette());
      h = 7; tick(); samples.push(palette());
      document.querySelector('[data-mode="dark"]').click();
      window.dispatchEvent(new Event('focus')); samples.push(palette());
    } finally {
      window.Date = OriginalDate; window.setTimeout = originalTimeout;
      document.querySelector('[data-mode="auto"]').click();
    }
    return samples;
  })()`);
  assert.deepEqual(changes, [true, false, false, true, false]);
  await js(`
    $('languageSetting').value='zh'; $('languageSetting').dispatchEvent(new Event('change'));
    $('filesTab').click(); $('refreshSetting').value='60000'; $('refreshSetting').dispatchEvent(new Event('change'));
    $('btnHidden').click(); $('limitInput').value='1.25'; $('limitApply').click(); true
  `);
  assert.ok(await js("showHidden && autoRefreshMs === 60000 && scanLimit === 500000 && $('limitFeedback').classList.contains('error')"));
  await js("$('limitInput').value='75000'; $('limitApply').click(); $('shortcutsTab').click();true");
  assert.equal(await js('scanLimit'), 75000);
  const bind = id => js("document.querySelector('[data-action=" + id + "]').click(); true");
  await bind('newTab');
  key('F', [mod]);
  await until("$('shortcutInfo').classList.contains('error') && !!document.querySelector('.listening')");
  assert.ok(await js("$('shortcutInfo').textContent.includes('搜索')"));
  key('Escape');
  await until("!document.querySelector('.listening')");
  assert.ok(await js("$('settingsDialog').open"));
  await bind('newTab');
  key('K', [mod, 'shift']);
  await until("!document.querySelector('.listening')");
  assert.equal(await js("JSON.parse(localStorage.getItem('ft-shortcuts')).newTab"), modName + '+Shift+K');
  await bind('expand');
  key('F8');
  await until("!document.querySelector('.listening')");
  await bind('expand');
  key('Backspace');
  await until("!document.querySelector('.listening')");
  assert.equal(await js("JSON.parse(localStorage.getItem('ft-shortcuts')).expand"), '');
  await bind('playLogo');
  key('F9');
  await until("!document.querySelector('.listening') && Preferences.shortcut('playLogo')==='F9'");
  await bind('closeTab');
  key('F7');
  await until("!document.querySelector('.listening')");
  await js("$('closeSettings').click(); true");
  const loaded = new Promise(resolve => win.webContents.once('did-finish-load', resolve));
  win.webContents.reload();
  await loaded;
  assert.ok(await js("$('brandStage').hidden && document.querySelector('[data-shortcut=playLogo]').textContent==='F9'"));
  key('F9');
  await until("!$('brandStage').hidden");
  key('Escape');
  await until("$('brandStage').hidden");
  assert.ok(await js("currentLang==='zh' && localStorage.getItem('ft-theme')==='auto' && document.querySelector('[data-mode=auto]').ariaPressed==='true' && autoRefreshMs===60000 && scanLimit===75000 && showHidden"));
  assert.ok(await js("document.querySelector('[data-shortcut=newTab]').textContent.includes('Shift+K')"));
  key('T', [mod]);
  key('K', [mod, 'shift']);
  key('K', [mod, 'shift']);
  await until('tabs.length===2');
  key('W', [mod]);
  key('F7');
  await until('tabs.length===1');
  key('F7');
  await until('tabs.length===0');
  await js(`
    $('btnSettings').click(); $('shortcutsTab').click(); $('resetShortcuts').click();
    $('filesTab').click(); $('btnHidden').click();
    $('refreshSetting').value='0'; $('refreshSetting').dispatchEvent(new Event('change'));
    $('limitInput').value='500000'; $('limitApply').click();
    $('generalTab').click(); document.querySelector('[data-mode=light]').click(); $('closeSettings').click(); true
  `);
  key('T', [mod]); await until('tabs.length===1');
  key('W', [mod]); await until('tabs.length===0');
  assert.ok(await js("!showHidden && autoRefreshMs===0 && scanLimit===500000 && document.body.classList.contains('light')"));
  console.log('Settings passed: automatic theme boundaries, preference persistence, shortcut conflicts, capture, clear, remap and reset.');
}

async function checkOverlays(win, js, until) {
  const point = id => js(`(() => {
    const r = $(${JSON.stringify(id)}).getBoundingClientRect();
    return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) };
  })()`);
  const move = pos => win.webContents.sendInputEvent({ type: 'mouseMove', ...pos });
  const click = pos => {
    move(pos);
    for (const type of ['mouseDown', 'mouseUp']) {
      win.webContents.sendInputEvent({ type, ...pos, button: 'left', clickCount: 1 });
    }
  };
  const visible = "$('controlHint').matches(':popover-open')";
  move(await point('btnFit'));
  await until(visible);
  assert.ok(await js(`!$('btnFit').title && $('btnFit').ariaLabel === tr('fitWindow') &&
    $('controlHint').querySelector('.hint-detail').textContent === tr('fitHint')`));
  assert.deepEqual(await js("[...$('controlHint').querySelectorAll('kbd')].map(k => k.textContent)"),
    [process.platform === 'darwin' ? '⌘' : 'Ctrl', '0']);
  const theme = await point('btnTheme'), brand = await point('brandPlay');
  const state = "JSON.stringify([activeId, activeTab()?.transform, document.body.classList.contains('light'), $('search').value])";
  const before = await js(state);
  await js("searchInput.focus();true");
  click(brand);
  await until("!$('brandStage').hidden && !" + visible);
  assert.ok(await js("document.activeElement === searchInput"));
  click(theme);
  assert.equal(await js(state), before);
  await js("window.firstLogoAnimation = document.querySelector('.brand-curtain').getAnimations()[0];true");
  await until("firstLogoAnimation.currentTime > 320");
  click(brand);
  await until("firstLogoAnimation.playState==='running' && firstLogoAnimation.currentTime < 250 && !$('brandStage').hidden");
  await until("$('brandStage').hidden && !document.body.classList.contains('brand-playing')");
  assert.equal(await js(state), before);
  assert.ok(await js("!$('brandStage').getAnimations({subtree:true}).length && document.activeElement === searchInput"));
  await js("searchInput.blur(); delete window.firstLogoAnimation; true");
  assert.ok(await js("iconFor({ext:'constructor'}) === '📄' && iconFor({ext:'__proto__'}) === '📄' && iconHtml({ext:'markdown'}).includes('icons/md.png')"));
  assert.ok(await js(`Promise.all([...ICON_FILES].map(async key => {
    const img = new Image();
    img.src = 'icons/' + key + '.png';
    await img.decode();
    return img.naturalWidth > 0;
  })).then(list => list.every(Boolean))`));
  console.log('Control hints and logo passed: keycaps, focus, mouse blocking, replay and cleanup.');
}

async function checkScanRecovery(win, js, until, root) {
  const mod = process.platform === 'darwin' ? 'meta' : 'control';
  const limits = await js("window.api.scan(" + JSON.stringify(root) + ",{maxNodes:2})");
  assert.ok(limits.error === 'SCAN_LIMIT' && limits.minimum > 2);
  await js("setScanLimit(2, false)");
  for (const type of ['keyDown','keyUp']) win.webContents.sendInputEvent({type,keyCode:'O',modifiers:[mod]});
  await until("!!activeTab()?.limitHit && !$('limitPanel').hidden");
  assert.ok(await js("$('empty').hidden && !$('adjustLimit').hidden && !$('limitPanel').innerText.includes(tr('emptySub'))"));
  await js("window.blockedTab=activeTab();window.blockedSerial=blockedTab.scanSerial;newBlankTab();closeTab(activeId);true");
  assert.ok(await js("activeTab()===blockedTab && blockedTab.scanSerial===blockedSerial"));
  await js("$('adjustLimit').click()");
  assert.ok(await js("$('settingsDialog').open && !$('filesPane').hidden && document.activeElement===$('limitInput') && $('limitInput').value==='500000'"));
  await js("$('limitInput').value=1;$('limitApply').click();true");
  assert.ok(await js("$('limitFeedback').classList.contains('error') && scanLimit===2 && $('settingsDialog').open"));
  await js("$('limitChoices').querySelector('[data-count=\"500000\"]').click();$('limitApply').click();true");
  await until("activeTab()===blockedTab && !!blockedTab.root && !blockedTab.loading && !$('settingsDialog').open");
  assert.ok(await js("scanLimit===500000 && $('limitPanel').hidden && !$('canvas').hidden && tabs.length===1"));
  await js("setScanLimit(1,false); $('btnExport').click(); refreshActive()");
  assert.ok(await js("!!activeTab().limitHit && !$('limitPanel').hidden && $('canvas').hidden"));
  assert.ok(await js("exportMenu.hidden && $('layoutCurrent').disabled && $('zoomIn').disabled"));
  await js("$('adjustLimit').click();$('limitInput').value=2;$('limitApply').click();true");
  assert.ok(await js("$('settingsDialog').open && !$('limitFeedback').hidden && scanLimit===1"));
  await js("$('limitInput').value=500000;$('limitApply').click();true");
  await until("!activeTab().loading && !activeTab().limitHit && !$('canvas').hidden");
  assert.ok(await js("!!document.querySelector('#nodes .gnode') && $('limitPanel').hidden"));
  await js("setScanLimit(1,false); const refreshPromise = refreshActive(); setScanLimit(500000,false); refreshPromise");
  assert.ok(await js("!activeTab().limitHit && !$('zoomIn').disabled && !$('layoutCurrent').disabled"));
  await js("closeTab(activeId);true");
  const denied = await js('window.api.preview(' + JSON.stringify(root) + ',' + JSON.stringify(path.join(root,'note.txt')) + ',9851)');
  assert.equal(denied.error,'OUTSIDE_ROOT');
  console.log('Scan recovery passed: shortcut, clear cap, adjust and retry, same tab, cached refresh.');
}

async function run() {
  const { app, dialog, shell } = require('electron');
  const XLSX = require('xlsx');
  const temp = process.env.FOLDERTREE_TEST_DIR;
  const root = path.join(temp, 'tree'), target = path.join(root, 'Target');
  const other = path.join(temp, 'Second');
  fs.mkdirSync(path.join(other, 'Colors', 'Nested'), { recursive: true });
  fs.writeFileSync(path.join(other, 'Colors', 'Nested', 'palette.txt'), 'green');
  fs.writeFileSync(path.join(other, 'collision.txt'), 'second');
  fs.mkdirSync(target, { recursive: true });
  fs.writeFileSync(path.join(root, 'collision.txt'), 'first');
  fs.writeFileSync(path.join(target, 'nested-note.txt'), 'hidden while collapsed');
  fs.writeFileSync(path.join(root, 'note.txt'), 'original');
  fs.copyFileSync(path.join(__dirname, '../test/fixtures/hover.webm'), path.join(root, 'sample.webm'));
  fs.copyFileSync(path.join(__dirname, '../renderer/icons/png.png'), path.join(root, 'local.png'));
  fs.writeFileSync(path.join(root, 'readme.md'), '# Inventory\n\n| Value |\n| --- |\n| **42** |\n\n- [x] Done\n\n<script>0</script>\n\n![local](local.png)');
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['库存', 42]]), '库存表');
  XLSX.writeFile(book, path.join(root, 'sales #%.xlsx'));
  const word = XLSX.CFB.utils.cfb_new();
  const contentType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml';
  const parts = {
    '[Content_Types].xml': '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="' + contentType + '"/></Types>',
    '_rels/.rels': '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    'word/document.xml': '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Word preview</w:t></w:r></w:p></w:body></w:document>',
  };
  for (const [file, xml] of Object.entries(parts)) XLSX.CFB.utils.cfb_add(word, file, Buffer.from(xml));
  fs.writeFileSync(path.join(root, 'sample.docx'), XLSX.CFB.write(word, { type:'buffer', fileType:'zip' }));

  fs.mkdirSync(path.join(temp, 'config'));
  app.setPath('appData', path.join(temp, 'config'));
  app.setPath('userData', path.join(temp, 'profile'));
  app.disableHardwareAcceleration();
  dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [root] });
  // Keep both deletions inside the fixture, independent of the desktop trash service.
  const bin = path.join(process.env.XDG_DATA_HOME, 'Trash');
  for (const part of ['files', 'info']) fs.mkdirSync(path.join(bin, part), { recursive: true });
  shell.trashItem = async item => {
    const name = path.basename(item);
    await fs.promises.writeFile(path.join(bin, 'info', name + '.trashinfo'),
      '[Trash Info]\nPath=' + encodeURIComponent(item) + '\nDeletionDate=2026-01-01T00:00:00\n', { flag:'wx' });
    await fs.promises.rename(item, path.join(bin, 'files', name));
  };
  const ready = new Promise(resolve => {
    app.once('browser-window-created', (_event, win) => win.webContents.once('did-finish-load', () => resolve(win)));
  });
  require('../main');
  const win = await ready;
  const js = script => win.webContents.executeJavaScript(script).catch(err => { throw new Error(script + '\n' + err.message); });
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
  // Startup runs once per fresh window. The curtain must reach every edge, and
  // the leaf on the T must stay folded until the wordmark finishes sliding.
  await until("!$('brandStage').hidden && getComputedStyle(document.querySelector('.toolbar')).opacity === '0'");
  assert.ok(await js(`(() => {
    const stage = $('brandStage'), curtain = stage.querySelector('.brand-curtain');
    const r = curtain.getBoundingClientRect(), style = getComputedStyle(curtain);
    const slide = stage.querySelector('.brand-word').getAnimations()[0].effect.getComputedTiming();
    const sprig = stage.querySelector('.brand-sprig').getAnimations()[0].effect;
    return r.left === 0 && r.top === 0 && r.right === innerWidth && r.bottom === innerHeight &&
      style.backgroundColor === getComputedStyle(document.body).backgroundColor && style.opacity === '1' &&
      sprig.getTiming().delay >= Math.round(slide.endTime) && sprig.getKeyframes().length >= 4;
  })()`));
  await until("$('brandStage').hidden && !document.body.classList.contains('brand-playing')");
  fs.writeFileSync(path.join(root, 'report.pdf'), await win.webContents.printToPDF({}));
  await checkSettings(win, js, until);
  await checkScanRecovery(win, js, until, root);
  await js(`
    setLang('en', false);
    window.errors = [];
    window.addEventListener('error', e => errors.push(e.message));
    window.addEventListener('unhandledrejection', e => errors.push(String(e.reason)));
    window.card = name => [...document.querySelectorAll('#nodes .gnode')].find(el => (el.querySelector('.glabel')?.textContent ?? el.ariaLabel) === name);
    window.phase = () => document.getElementById('branchMotion').dataset.phase;
    window.hasNotice = (key, kind, id = 'transferStatus') => {
      const status = $(id), rect = status.getBoundingClientRect();
      return status.dataset.key === key && !!status.textContent.trim() &&
        (!kind || status.closest('.notice')?.dataset.kind === kind) &&
        rect.width > 0 && rect.height > 0 && rect.top >= 0 && rect.bottom < innerHeight / 2;
    };
    window.incoming = name => {
      const t = activeTab(), n = t._rendered.find(n => n.name === name);
      return edgePath(n._parent, n, t);
    };
    window.enteredAt = window.shownAt = 0;
    document.addEventListener('mouseenter', e => { if (e.target.matches?.('.gnode')) window.enteredAt = performance.now(); }, true);
    new MutationObserver(() => { if (!previewCard.hidden) window.shownAt = performance.now(); }).observe(previewCard, { attributes: true, attributeFilter: ['hidden'] });
    window.action = (name, label) => {
      card(name).dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 230, clientY: 180 }));
      const button = [...document.querySelectorAll('#ctxMenu button')].find(b => b.textContent.includes(label));
      if (!button || button.disabled) throw new Error('Unavailable action ' + label);
      button.click();
    };
    document.getElementById('btnOpenBig').click();
  `);
  await until("!!card('sales #%.xlsx')");
  await checkOverlays(win, js, until);
  const gestures = await js(`(async () => {
    const t = activeTab(), el = card('note.txt'), n = t._rendered.find(node => node._el === el);
    const frame = () => new Promise(requestAnimationFrame);
    el.dispatchEvent(new MouseEvent('mouseenter'));
    await frame();
    const startWidth = n._w, before = el.getBoundingClientRect();
    const mouse = (target,type,x,y) => target.dispatchEvent(new MouseEvent(type,{button:0,bubbles:true,clientX:x,clientY:y}));
    const aligned = path => {
      if (!path) return false;
      const end = path.getPointAtLength(path.getTotalLength()).matrixTransform(path.getScreenCTM());
      const rect = el.getBoundingClientRect();
      return Math.abs(end.x - rect.left) < 1 && Math.abs(end.y - rect.top - rect.height / 2) < 1;
    };
    zoomBy(100,100,1.15);
    mouse(el.querySelector('.grip'),'mousedown',before.right - 2,before.top + 8);
    mouse(window,'mousemove',before.right + 60,before.top + 8);
    await frame();
    const resized = n._w > startWidth && aligned(t.movingBranches?.path) && aligned(t._highlight.querySelector('.edge-hi'));
    const cameraStopped = !t.target && !canvas.classList.contains('in-flight');
    window.dispatchEvent(new Event('blur'));
    const restored = n._w === startWidth && !t.movingBranches;
    mouse(el,'mousedown',before.left + 24,before.top + 8);
    mouse(window,'mousemove',before.left + 68,before.top + 11);
    await frame();
    const dragged = aligned(t.movingBranches?.path) && aligned(t._highlight.querySelector('.edge-hi'));
    window.dispatchEvent(new Event('blur'));
    el.dispatchEvent(new MouseEvent('mouseleave'));
    zoomBy(100,100,1.15);
    mouse(viewport,'mousedown',20,140);mouse(window,'mouseup',20,140);
    return { resized, dragged, restored, cameraStopped, panStopped: !t.target && !canvas.classList.contains('in-flight') };
  })()`);
  assert.deepEqual(gestures, { resized:true, dragged:true, restored:true, cameraStopped:true, panStopped:true });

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

  assert.equal(await js("PREVIEW_DELAY"), 1200);
  await hover('note.txt');
  await new Promise(resolve => setTimeout(resolve, 950));
  assert.equal(await js("!!document.querySelector('.text-body')"), false);
  await until("document.querySelector('.text-body')?.textContent === 'original'");
  assert.ok(await js("shownAt - enteredAt >= 1150 && shownAt - enteredAt < 1950"));
  await hover('readme.md');
  await until("document.querySelector('.markdown-body h1')?.textContent === 'Inventory'");
  assert.equal(await js("document.querySelector('.markdown-body td strong').textContent"), '42');
  assert.equal(await js("document.querySelector('.markdown-body input').checked"), true);
  assert.equal(await js("!!document.querySelector('.markdown-body script')"), false);
  await until("document.querySelector('.markdown-body img')?.naturalWidth > 0");
  await hover('report.pdf');
  await until("document.querySelector('.document-body canvas')?.width > 0");
  await hover('sample.docx');
  await until("document.querySelector('.word-body')?.textContent.includes('Word preview')");
  await hover('local.png');
  await until("document.querySelector('.tt-media img')?.naturalWidth > 0");
  await js("window.previewImage = document.querySelector('.tt-media img'); window.imageTicket = previewImage.src");
  win.webContents.sendInputEvent({ type: 'mouseMove', x: 3, y: 55 });
  await until("!previewImage.hasAttribute('src') && !document.querySelector('.tt-media img')");
  assert.equal(await js("fetch(imageTicket).then(r => r.status)"), 410);
  await hover('sample.webm');
  await until("document.querySelector('.tt-media video')?.currentTime > .15 && document.querySelector('.tt-media video').getVideoPlaybackQuality().totalVideoFrames > 1");
  await js("window.player = document.querySelector('.tt-media video'); window.ticket = player.src");
  assert.equal(await js("player.muted && !player.paused && player.controls"), true);
  win.webContents.sendInputEvent({ type: 'mouseMove', x: 3, y: 55 });
  await until('player.paused');
  await until("!player.hasAttribute('src') && !document.querySelector('.tt-media video')");
  assert.equal(await js("fetch(ticket).then(r => r.status)"), 410);
  fs.writeFileSync(path.join(root, 'note.txt'), 'updated file contents!');
  await hover('note.txt');
  await until("document.querySelector('.text-body')?.textContent === 'updated file contents!'");
  await js("$('brandPlay').click();true");
  assert.ok(await js("!$('brandStage').hidden && $('tooltip').hidden && !previewAnchor"));
  win.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' });
  win.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Escape' });
  await until("$('brandStage').hidden");

  await js("setLang('zh',false); card('note.txt').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}))");
  assert.deepEqual(await js("[...ctxMenu.querySelectorAll('.ctx-tools button')].map(b => b.textContent)"), ['复制','移动','删除']);
  assert.deepEqual(await js("[...ctxMenu.querySelectorAll(':scope > button')].slice(0,2).map(b=>b.textContent)"), ['打开该文件','重命名']);
  await js("ctxMenu.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}))");
  assert.equal(await js("document.activeElement.textContent"), '移动');
  await js("ctxMenu.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true}))");
  assert.equal(await js("document.activeElement.textContent"), '打开该文件');
  let openedPath;
  shell.openPath = async item => { openedPath = item; return ''; };
  await js("document.activeElement.click()");
  await until('ctxMenu.hidden');
  assert.ok(await js('ctxMenu.childElementCount === 0'));
  assert.equal(openedPath, path.join(root, 'note.txt'));
  await js("closeCtxMenu(); setLang('en',false); action('note.txt','Copy')");
  assert.ok(await js("hasNotice('copying','progress')"));
  await until("phase() === 'grow' && !!card('note (1).txt')");
  assert.equal(await js("card('note (1).txt').classList.contains('branch-hidden')"), true);
  await until("!operation");
  assert.ok(await js("hasNotice('copied','success') && transferStatus.textContent.includes('note (1).txt')"));
  assert.equal(fs.readFileSync(path.join(root, 'note (1).txt'), 'utf8'), 'updated file contents!');
  if (process.platform === 'linux') {
    await js("$('btnUndo').click()");
    await until("phase() === 'fall'");
    await until("!operation && !card('note (1).txt') && !$('btnRedo').disabled");
    assert.ok(!fs.existsSync(path.join(root, 'note (1).txt')));
    await js("$('btnRedo').click()");
    await until("phase() === 'grow'");
    await until("!operation && !!card('note (1).txt') && $('btnRedo').disabled");
    assert.equal(fs.readFileSync(path.join(root, 'note (1).txt'), 'utf8'), 'updated file contents!');
  }
  await js("action('note.txt','Move')");
  assert.equal(await js("phase() === 'cut' && card('note.txt').classList.contains('move-source')"), true);
  await until("pendingMove?.cut && !phase()");
  assert.equal(await js("incoming('note.txt').split('M').length - 1"), 2);
  // A second operation must not replace the pending move or hide its cancel button.
  const choosing = "hasNotice('pickTarget','choice') && $('cancelMove').offsetWidth > 0";
  assert.ok(await js(choosing));
  let finishDialog;
  const saveDialog = new Promise(resolve => { finishDialog = resolve; });
  dialog.showSaveDialog = () => saveDialog;
  await js("window.saving = doExport('json'); true");
  await until("hasNotice('exporting','progress','exportStatus')");
  assert.ok(await js(choosing));
  finishDialog({ canceled: true });
  await js("window.saving");
  assert.ok(await js(choosing + " && hasNotice('exportCancelled',null,'exportStatus')"));
  await js("document.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape',bubbles:true}))");
  await until("phase() === 'repair'");
  await until("!operation");
  assert.equal(await js("incoming('note.txt').split('M').length - 1"), 1);
  assert.ok(await js("hasNotice('moveCancelled') && !$('cancelMove').offsetWidth"));
  await js("window.moveRoot = activeTab().root; window.untouchedCard = card('local.png'); action('note.txt','Move')");
  await until("pendingMove?.cut && !phase()");
  // Hold the actual filesystem lookup so the UI exercises a slow volume deterministically.
  const fsp = require('node:fs/promises'), lstat = fsp.lstat;
  let resume;
  const slowVolume = new Promise(resolve => { resume = resolve; });
  fsp.lstat = async (file, ...args) => {
    if (file === path.join(root, 'note.txt')) await slowVolume;
    return lstat(file, ...args);
  };
  try {
    await js("action('Target','Move here')");
    await until("phase() === 'carry' && !!document.querySelector('.motion-cards .gnode')");
    await js("window.carryStart = document.querySelector('.motion-cards .gnode').style.transform");
    await until("document.querySelector('.motion-cards .gnode').style.transform !== carryStart");
    assert.ok(await js("hasNotice('moving','progress') && !$('cancelMove').offsetWidth"));
    assert.equal(fs.existsSync(path.join(target, 'note.txt')), false);
  } finally { fsp.lstat = lstat; resume(); }
  await until("phase() === 'travel'");
  assert.equal(await js("!!document.querySelector('.motion-cards .glabel') && document.querySelector('.motion-twig').getAttribute('d').includes('C')"), true);
  await until("phase() === 'repair'");
  await until("!operation && hasNotice('moved','success') && transferStatus.textContent.includes('note.txt')");
  assert.equal(await js("activeTab().root === moveRoot && card('local.png') === untouchedCard"), true);
  assert.equal(fs.existsSync(path.join(root, 'note.txt')), false);
  assert.equal(fs.readFileSync(path.join(target, 'note.txt'), 'utf8'), 'updated file contents!');
  await js("$('btnUndo').click()");
  await until("phase() === 'travel'");
  await until("!operation && hasNotice('undone','success')");
  assert.equal(fs.readFileSync(path.join(root, 'note.txt'), 'utf8'), 'updated file contents!');
  await js("$('btnRedo').click()");
  await until("phase() === 'repair'");
  await until("!operation && hasNotice('redone','success')");
  assert.equal(fs.readFileSync(path.join(target, 'note.txt'), 'utf8'), 'updated file contents!');
  await js("action('note (1).txt','Delete')");
  await until("phase() === 'cut'");
  assert.ok(await js("hasNotice('trashing','progress')"));
  await until("phase() === 'fall' && card('note (1).txt')?.classList.contains('branch-hidden')");
  await until("!operation && !card('note (1).txt')");
  assert.ok(await js("hasNotice('trashed','success')"));
  assert.equal(fs.existsSync(path.join(root, 'note (1).txt')), false);

  await js("window.originalTab = document.querySelector('.tab.active'); window.targetCard = card('Target'); document.querySelector('.tab-add').click()");
  assert.equal(await js("card('Target') === undefined && targetCard.getBoundingClientRect().width === 0"), true);
  await js("originalTab.click()");
  await until("!!card('Target')");
  assert.equal(await js("document.querySelector('.tab.active') === originalTab && card('Target') === targetCard"), true);
  const exportPath = path.join(temp, 'tree.json');
  dialog.showSaveDialog = async () => ({ canceled: false, filePath: exportPath });
  await js("doExport('json')");
  assert.ok(await js("hasNotice('exported','success','exportStatus')"));
  const exported = JSON.parse(fs.readFileSync(exportPath, 'utf8'));
  dialog.showSaveDialog = async () => ({ canceled: false, filePath: path.join(temp, 'missing', 'tree.json') });
  await js("doExport('json')");
  assert.ok(await js("hasNotice('exportFailed','error','exportStatus')"));
  const targetData = exported.children.find(n => n.name === 'Target');
  assert.deepEqual(targetData.children.map(n => n.name), ['nested-note.txt', 'note.txt']);
  assert.equal(targetData.children[1].type, 'file');
  assert.equal(targetData.children[1].size, Buffer.byteLength('updated file contents!'));
  const originalId = await js('activeId');
  await js("action('Target','Move'); loadIntoTarget(" + JSON.stringify(other) + ")");
  await until("!!card('Second')");
  const otherId = await js('activeId');
  await js("action('Second','Cancel move')");
  await until("phase() === 'repair'");
  await until("!operation && !pendingMove");
  assert.equal(await js('activeId'), originalId);
  await js("action('collision.txt','Move'); switchTab(" + otherId + "); action('Second','Move here')");
  await until("!operation && hasNotice('transferFailed','error') && transferStatus.textContent.includes(tr('exists'))");
  assert.equal(fs.readFileSync(path.join(other, 'collision.txt'), 'utf8'), 'second');
  assert.equal(fs.readFileSync(path.join(root, 'collision.txt'), 'utf8'), 'first');
  // Leaving a tree must prune earlier names of the moved folder without dropping
  // the next lock just because it used to restore that folder's search scope.
  await js("switchTab(" + originalId + "); action('Target',tr('searchUnderFolder'));true");
  for (const [from, to] of [['Target','Renamed'], ['Renamed','Target']]) {
    await js("action('" + from + "','Rename');renameInput.value='" + to + "';$('renameForm').requestSubmit();true");
    await until("!operation && !!card('" + to + "') && activeTab().searchScope?.name==='" + to + "'");
  }
  await js("action('local.png',tr('lockPath'));action('Target','Move');switchTab(" + otherId + ");action('Second','Move here')");
  await until("phase() === 'travel'");
  await until("phase() === 'repair'");
  await until("!operation && !!card('Target')");
  assert.equal(fs.existsSync(target), false);
  const movedDir = path.join(other, 'Target');
  assert.equal(fs.readFileSync(path.join(movedDir, 'note.txt'), 'utf8'), 'updated file contents!');
  // Moving between two open roots commits normally, without linking their histories.
  assert.ok(await js("$('btnUndo').disabled && $('btnRedo').disabled"));
  await js("$('btnUndo').click(); $('btnRedo').click(); true");
  assert.equal(await js('activeId'), otherId);
  assert.equal(fs.existsSync(target), false);
  assert.equal(fs.readFileSync(path.join(movedDir, 'note.txt'), 'utf8'), 'updated file contents!');
  // Undoing a scoped search must clear the painted path as well as the lock.
  // Cover reused cards after repaint, a pending hover frame and the delayed query.
  const noPath = "!document.querySelector('#nodes .path-hi, #nodes .sub-hi') && !activeTab()._highlight.childElementCount";
  await js("action('Target',tr('searchUnderFolder'));render();card('Target').dispatchEvent(new MouseEvent('mouseenter'));true");
  assert.ok(await js("card('Target').classList.contains('path-hi') && card('Colors').classList.contains('dim')"));
  await js("$('btnUndo').click();new Promise(resolve => requestAnimationFrame(() => resolve(true)))");
  assert.ok(await js(noPath + " && !document.querySelector('#nodes .dim') && $('scopeChip').hidden && !activeTab().locks.size"));
  await js("$('btnRedo').click();searchInput.value='note';searchInput.dispatchEvent(new Event('input'));true");
  await until("!!activeTab().searchFocus && card('Target').classList.contains('path-hi')");
  await js("$('btnUndo').click();true");
  assert.ok(await js(noPath + " && !activeTab().searchFocus && searchInput.value==='note' && activeTab()._matches.length===2"));
  await js("$('btnRedo').click();searchInput.value='nested';searchInput.dispatchEvent(new Event('input'));$('btnUndo').click();true");
  assert.ok(await js(noPath + " && !searchTimer"));
  assert.deepEqual(await js("activeTab()._matches.map(n => n.name).sort()"), ['Nested', 'nested-note.txt']);
  await js("$('searchClear').click();true");
  await until("!activeTab().target && !activeTab()._lraf");
  await js("action('Colors',tr('lockPath'));action('Target',tr('searchUnderFolder'));true");
  assert.ok(await js("activeTab().locks.size===2 && activeTab().searchScope.name==='Target' && document.activeElement===searchInput"));
  const accelerator = process.platform === 'darwin' ? 'meta' : 'control';
  for (const type of ['keyDown','keyUp']) win.webContents.sendInputEvent({type,keyCode:'Z',modifiers:[accelerator]});
  await until("activeTab().locks.size===1 && activeTab().searchScope?.name==='Colors'");
  assert.ok(await js("card('Colors').classList.contains('path-hi') && !card('Target').classList.contains('path-hi') && card('Target').classList.contains('dim')"));
  await js("switchTab(" + originalId + ");true");
  await until("!activeTab().loading && !!card('note (1).txt')===false && !!card('local.png')");
  assert.ok(await js("$('btnRedo').disabled && activeTab().searchScope?.name==='local.png'"));
  await js("$('btnUndo').click();true");
  assert.ok(await js("!activeTab().locks.size && !activeTab().searchScope && !activeTab().history.past.some(e=>basename(e.to)==='Renamed')"));
  await js("switchTab(" + otherId + ");$('btnRedo').click();true");
  assert.ok(await js("activeTab().locks.size===2 && activeTab().searchScope?.name==='Target'"));
  await js("$('scopeX').click();true");
  assert.ok(await js("activeTab().locks.size===2 && !activeTab().searchScope"));
  await js("$('btnUndo').click();clearWorkspace();true");
  assert.ok(await js("activeTab().locks.size===0 && !activeTab().searchScope"));
  await js("$('btnUndo').click();true");
  assert.ok(await js("activeTab().locks.size===2 && activeTab().searchScope?.name==='Target'"));
  await js("$('btnRedo').click();true");
  console.log('Undo/redo passed: independent folder histories, cross-tree move exclusion, locks and scope.');
  await js("setLayoutValue('v'); $('btnCollapse').click()");
  await until("!activeTab()._lraf && !activeTab().target");
  const rootY = await js("card('Second').getBoundingClientRect().top");
  await js("$('btnExpand').click()");
  await until("!activeTab()._lraf && !!card('palette.txt')");
  assert.equal(await js("card('Second').getBoundingClientRect().top"), rootY);
  // The upward branch leaves the top of the parent and touches the child's bottom.
  assert.equal(await js(`(() => {
    const t = activeTab(), top = viewport.getBoundingClientRect().top;
    return t._layout.nodes.every(n => {
      if (!n._parent) return true;
      const parent = n._parent._el.getBoundingClientRect(), child = n._el.getBoundingClientRect();
      const { curve } = Branch.frame(t, n);
      return child.bottom < parent.top && Math.abs(top + curve[0][1] - parent.top) < 1 &&
        Math.abs(top + curve[3][1] - child.bottom) < 1;
    });
  })()`), true);
  // Switching projections mid-flight should keep every card at the same screen point
  // on the first frame. The final projection must win even on rapid menu selections.
  await js("$('btnFit').click()");
  await until("!activeTab().target && !activeTab()._lraf");
  assert.ok(await js(`(() => {
    const t = activeTab(), plan = t._layout.plan;
    const points = () => plan.nodes.map(n => {
      const rect = n._el.getBoundingClientRect();
      return [rect.x + rect.width / 2, rect.y + rect.height / 2];
    });
    for (const mode of ['radial', 'h', 'v']) {
      const before = points();
      layoutCurrent.click();
      layoutOptions.find(option => option.dataset.value === mode).click();
      if (t.layout !== mode || t._layout.plan !== plan || layoutCurrent.dataset.value !== mode ||
          t._rendered.length !== plan.nodes.length || !layoutMenu.hidden) return false;
      if (!reducedMotion.matches && !points().every(([x,y],i) => Math.hypot(x-before[i][0],y-before[i][1]) < 1)) return false;
    }
    return true;
  })()`));
  await until("!activeTab()._lraf");
  assert.ok(await js("activeTab()._layout.nodes.every(n => n._cx === n._tx && n._cy === n._ty)"));
  for (const theme of ['dark','light']) {
    await js("Preferences.setTheme(" + JSON.stringify(theme) + ")");
    await new Promise(resolve => setTimeout(resolve, 450));
    assert.equal(await js(`(() => {
      const ctx = document.createElement('canvas').getContext('2d');
      const rgb = (el, key) => { ctx.fillStyle=getComputedStyle(el)[key];ctx.fillRect(0,0,1,1);return [...ctx.getImageData(0,0,1,1).data].slice(0,3); };
      const lum = channels => channels.map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
      const [r,g,b] = rgb(card('Second'),'backgroundColor');
      if (!(r>g && g>b)) return false;
      let prior = 0;
      for (const name of ['Colors','Nested','palette.txt']) {
        const el=card(name), bg=rgb(el,'backgroundColor'), l=lum(bg), f=lum(rgb(el,'color'));
        if (bg[1]<=bg[0] || l<=prior || (Math.max(l,f)+.05)/(Math.min(l,f)+.05)<4.5) return false;
        prior=l;
      }
      return true;
    })()`), true);
  }
  for (const mode of ['v','radial']) {
    await js("setLayoutValue(" + JSON.stringify(mode) + ")");
    await until("!activeTab()._lraf");
    await js("action('palette.txt','Move')");
    await until("pendingMove?.cut && !phase()");
    assert.equal(await js("incoming('palette.txt').split('M').length - 1"), 2);
    await js("document.getElementById('cancelMove').click()");
    await until("phase() === 'repair'");
    await until("!operation");
  }
  await js("loadIntoTarget(" + JSON.stringify(movedDir) + ")");
  await until("!!card('note.txt')");
  const nestedId = await js('activeId');
  await js("switchTab(" + otherId + "); action('Target', tr('lockPath')); action('Target','Delete')");
  await until("phase() === 'fall'");
  await until("!operation && !card('Target')");
  assert.equal(fs.existsSync(movedDir), false);
  if (process.platform === 'linux') {
    await js("$('btnUndo').click()");
    await until("!operation && !!card('Target') && activeTab().searchScope?.name==='Target'");
    assert.ok(await js("activeTab().locks.has(activeTab().searchScope)"));
    await js("$('btnUndo').click();true");
    assert.ok(await js("!activeTab().locks.size && !activeTab().searchScope"));
    await js("$('btnRedo').click();$('btnRedo').click();true");
    await until("!operation && !card('Target')");
    assert.equal(fs.existsSync(movedDir), false);
  }
  await js("switchTab(" + nestedId + ")");
  await until("!activeTab().loading && !!activeTab().error && !activeTab().root");
  // A reduced-motion desktop still performs the same operation and restores the branch.
  await js("switchTab(" + otherId + ")");
  win.webContents.debugger.attach('1.3');
  try {
    await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia', { features:[{name:'prefers-reduced-motion',value:'reduce'}] });
    await until('reducedMotion.matches');
    await js("action('palette.txt','Move')");
    await until("pendingMove?.cut && !phase()");
    await js("document.getElementById('cancelMove').click()");
    await until("!operation && !pendingMove && !phase()");
  } finally { win.webContents.debugger.detach(); }
  // An unchanged, relocated directory keeps its nodes. A concurrent edit in a
  // grandchild must produce fresh on-disk metadata on the next move.
  const collection = path.join(temp, 'Collection'), childDir = path.join(collection, 'A', 'Box', 'Nested');
  fs.mkdirSync(childDir, { recursive:true });
  fs.mkdirSync(path.join(collection, 'B'), { recursive:true });
  fs.writeFileSync(path.join(childDir, 'child.txt'), 'old');
  await js("loadIntoTarget(" + JSON.stringify(collection) + ")");
  await until("activeTab().root?.name === 'Collection'");
  await js("setLayoutValue('h'); $('btnExpand').click()");
  await until("!!card('Box') && !activeTab()._lraf");
  await js("window.savedBox = activeTab()._layout.nodes.find(n=>n.name==='Box'); window.savedChild = savedBox.children[0].children[0]; action('Box','Move'); action('B','Move here')");
  await until("!operation && !pendingMove");
  assert.equal(await js("savedBox._parent.name==='B' && savedBox.children[0].children[0]===savedChild && savedChild.path === " + JSON.stringify(path.join(collection,'B','Box','Nested','child.txt'))), true);
  const fresh = 'modified outside FolderTree';
  fs.writeFileSync(path.join(collection,'B','Box','Nested','child.txt'), fresh);
  await js("action('Box','Move'); action('A','Move here')");
  await until("!operation && !pendingMove");
  assert.equal(await js("activeTab()._layout.nodes.find(n=>n.name==='child.txt').size"), Buffer.byteLength(fresh));
  assert.equal(await js("activeTab().root.size"), Buffer.byteLength(fresh));

  const parentId = await js('activeId');
  await js("loadIntoTarget(" + JSON.stringify(path.join(collection, 'A', 'Box')) + ")");
  await until("activeTab().root?.name === 'Box' && !activeTab().loading");
  const boxId = await js('activeId');
  await js("switchTab(" + parentId + "); window.submitName = name => { renameInput.value=name; $('renameForm').requestSubmit(); }; action('Box','Rename')");
  assert.equal(await js("renameDialog.open && document.activeElement===renameInput && renameInput.selectionEnd===3"), true);
  await js("submitName('../bad')");
  await until("!renameError.hidden && !operation");
  await js("submitName('项目.备份')");
  await until("!renameDialog.open && !operation && !!card('项目.备份') && !activeTab()._lraf");
  assert.equal(await js("tabs.find(t=>t.id===" + boxId + ").tabEl.querySelector('.tab-name').textContent"), '项目.备份');
  await js("switchTab(" + boxId + ")");
  await until("!activeTab().loading && activeTab().root?.name==='项目.备份' && !!card('Nested')");
  assert.equal(await js("activeTab().root.children[0].children[0].path"), path.join(collection, 'A', '项目.备份', 'Nested', 'child.txt'));
  await js("switchTab(" + parentId + "); action('child.txt','Rename')");
  assert.deepEqual(await js("[renameInput.selectionStart,renameInput.selectionEnd]"), [0,5]);
  await js("renameInput.value='cancelled.txt'; renameInput.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))");
  assert.equal(await js("!renameDialog.open && !!card('child.txt')"), true);
  await js("action('child.txt','Rename'); submitName('报告 #1.md')");
  await until("!renameDialog.open && !operation && !!card('报告 #1.md') && !activeTab()._lraf");
  assert.ok(await js("hasNotice('renamed','success') && transferStatus.textContent.includes('报告 #1.md')"));
  assert.equal(fs.readFileSync(path.join(collection, 'A','项目.备份','Nested','报告 #1.md'),'utf8'), fresh);
  assert.equal(await js("activeTab()._layout.nodes.find(n=>n.name==='报告 #1.md').ext"), 'md');
  await js("action('A','Rename'); submitName('B')");
  await until("renameDialog.open && !operation && !renameError.hidden");
  assert.equal(await js("renameError.textContent===tr('exists') && renameInput.value==='B'"), true);
  await js("$('cancelRename').click()");
  assert.deepEqual(fs.readdirSync(collection).sort(), ['A','B']);

  // Expanding a wide folder should only mount the children near this viewport.
  const wide = path.join(temp, 'wide'), docs = path.join(wide, 'Documents');
  fs.mkdirSync(docs, { recursive:true });
  for (let i = 0; i < 1200; i++) fs.writeFileSync(path.join(docs, 'item-' + i), '');
  await js("loadIntoTarget(" + JSON.stringify(wide) + ")");
  await until("activeTab().root?.name==='wide' && !!card('Documents')");
  assert.ok(await js("card('Documents').dispatchEvent(new MouseEvent('dblclick',{bubbles:true})); activeTab()._rendered.length < 100"));
  await until("!activeTab().target && !activeTab()._lraf && !!card('item-600')");
  await js("action('item-600','Rename'); submitName('zzz')");
  await until("!operation && !activeTab().target && !!card('zzz')");
  assert.equal(fs.existsSync(path.join(docs,'zzz')), true);

  // A search can temporarily expose thousands of cards. Resetting the query
  // after a layout change must fit the original collapsed tree in the new direction.
  await js(`$('btnCollapse').click(); searchInput.value = 'item-601';
    searchInput.dispatchEvent(new Event('input')); applyQuery(activeTab()); true`);
  await until("activeTab().searchFocus?.name==='item-601'");
  await js("setLayoutValue('radial'); $('searchClear').click(); true");
  await until("!activeTab()._lraf && !activeTab().target");
  assert.ok(await js(`(() => {
    const t = activeTab(), fit = computeFit(t._layout);
    return t._layout.nodes.length < 10 && !t.searchFocus && !t.searchReturn &&
      Math.abs(t.transform.scale - fit.scale) < .001 &&
      Math.hypot(t.transform.tx - fit.tx, t.transform.ty - fit.ty) < 1;
  })()`));
  await js("setLayoutValue('h'); $('btnExpand').click(); true");
  await until("!activeTab()._lraf && !activeTab().target");
  const fittedTab = await js("activeId");
  await js("$('btnFit').click()");
  await until("!activeTab().target");
  await js("newBlankTab()");
  const originalSize = win.getSize();
  win.setSize(900, 640);
  await until("lastWidth === viewport.clientWidth && lastWidth === 900");
  await js("switchTab(" + fittedTab + ")");
  assert.equal(await js(`(() => {
    const t = activeTab(), fit = computeFit(t._layout);
    return Math.abs(t.transform.tx - fit.tx) < 1 && Math.abs(t.transform.ty - fit.ty) < 1;
  })()`), true);
  win.setSize(...originalSize);
  await until("lastWidth === " + originalSize[0]);

  const dense = path.join(temp, 'overview');
  fs.mkdirSync(dense);
  for (let i = 0; i < 4200; i++) fs.writeFileSync(path.join(dense, 'leaf-' + i + '.txt'), '');
  await js("setLayoutValue('v'); loadIntoTarget(" + JSON.stringify(dense) + ")");
  await until("activeTab().root?.name === 'overview' && !activeTab().loading");
  assert.equal(await js("activeTab().root.children.length"), 4200);
  assert.equal(await js("activeTab().root.children.at(-1).path"), path.join(dense, 'leaf-4199.txt'));
  assert.equal(await js(`(() => {
    const r = card('overview').getBoundingClientRect(), v = viewport.getBoundingClientRect();
    return r.top > v.top + v.height / 2 && r.bottom < v.bottom;
  })()`), true);
  await js("setLayoutValue('h'); $('btnFit').click()");
  await until("!activeTab().target && activeTab().sampled");
  const overview = await js(`(() => {
    const t = activeTab(), n = t.root.children[3800];
    t.searchFocus = n; renderScene();
    return { cards: t._rendered.length, focused: !!n._el, height: canvas.offsetHeight, viewportHeight: viewport.clientHeight };
  })()`);
  assert.ok(overview.cards < 500, `Unexpected number of overview cards: ${overview.cards}`);
  assert.ok(overview.focused);
  assert.ok(overview.height < overview.viewportHeight * 3);
  // Interrupt a single-card tween, revisit a cached layout and ensure the
  // focused card, its parent and the cached index agree with the final coordinates.
  assert.ok(await js(`(() => {
    const t = activeTab(), n = t.searchFocus, original = t._layout;
    TreeLayout.reposition(original, n, () => { n._dx = 340; n._tx = n._bx + n._dx; });
    startLayoutTween(t, [n]);
    t.searchFocus = null;
    setLayoutValue('radial');
    setLayoutValue('v');
    t.searchFocus = n;
    setLayoutValue('h');
    const dot = n._el.getBoundingClientRect();
    return t._layout === original && n._cx === n._tx && n._tx === original.x[n._seq] &&
      t.root._cx === original.x[0] && dot.width >= 3 && dot.width < 6 &&
      !t._lraf && !t._tweenNodes && !t.target;
  })()`));
  // A long tree can exceed Chromium's absolute-position limit on either axis.
  await js(`(() => {
    const t = activeTab(), n = t.searchFocus;
    n._dx = 48000000; n._dy = 64000000;
    render({relayout:true}); flyTo(n);
  })()`);
  await until("!activeTab().target && !!activeTab().searchFocus?._el");
  const distant = await js(`(() => {
    const t = activeTab(), r = t.searchFocus._el.getBoundingClientRect(), v = viewport.getBoundingClientRect();
    const branch = t._highlight.querySelector('.edge-hi'), length = branch.getTotalLength();
    const tip = branch.getPointAtLength(length).matrixTransform(branch.getScreenCTM());
    return {
      centered: Math.abs(r.left + r.width / 2 - v.left - v.width / 2) < 1 && Math.abs(r.top + r.height / 2 - v.top - v.height / 2) < 1,
      attached: Math.abs(tip.x - r.left) < 1 && Math.abs(tip.y - r.top - r.height / 2) < 1,
      bounded: length * t.builtScale < canvas.offsetWidth + canvas.offsetHeight
    };
  })()`);
  assert.deepEqual(distant, { centered: true, attached: true, bounded: true });
  assert.deepEqual(await js('window.errors'), []);
  // Keep only changed descendant cards, never live tree or DOM references.
  const views = path.join(temp,'Subtree');
  const branch = path.join(views,'Branch'), leaf = path.join(branch,'Child','leaf.txt');
  fs.mkdirSync(path.dirname(leaf), {recursive:true});
  fs.writeFileSync(leaf,'data');
  fs.writeFileSync(path.join(views,'Visible.txt'),'keep');
  await js("loadIntoTarget("+JSON.stringify(views)+");true");
  await until("!!card('Branch') && !activeTab().loading");
  await js(`(() => {
    const t=activeTab(), child=t.root.children[0].children[0];
    setAllOpen(t.root,true);
    Object.assign(child.children[0],{_dx:41,_dy:23,_userW:311});
    render({relayout:true});
    HistoryUI.selectPaths(t,child,'scope');
    action('Branch','Delete');
  })()`);
  await until("!operation && !card('Branch')");
  assert.ok(!fs.existsSync(leaf));
  for (let i=0; i<2; i++) {
    if (i) {
      await js("$('btnRedo').click()");
      await until("!operation && !card('Branch')");
    }
    await js("$('btnUndo').click()");
    await until("!operation && !!card('Branch')");
    assert.equal(fs.readFileSync(leaf,'utf8'),'data');
    assert.deepEqual(await js(`(() => {
      const t=activeTab(), child=t.root.children[0].children[0], n=child.children[0];
      return [child._open,n._dx,n._dy,n._userW,t.locks.has(child),t.searchScope===child];
    })()`),[true,41,23,311,true,true]);
  }
  // A missing view change consumes exactly one click, never the next disk edit.
  await js("action('Visible.txt','Copy')");
  await until("!operation && !!card('Visible (1).txt')");
  await js("action('Branch',tr('lockPath'));action('Branch',tr('unlockPath'));true");
  fs.renameSync(branch,path.join(views,'External'));
  await js("refreshActive()");
  await js("$('btnUndo').click();true");
  assert.equal(await js("activeTab().history.past.at(-1)?.action"),"lock");
  await js("$('btnUndo').click();true");
  assert.equal(await js("activeTab().history.past.at(-1)?.action"),"copy");
  const duplicatePath = path.join(views,'Visible (1).txt');
  assert.equal(fs.readFileSync(duplicatePath,'utf8'),'keep');
  await js("$('btnUndo').click();true");
  await until("!operation && !card('Visible (1).txt')");
  assert.ok(!fs.existsSync(duplicatePath));
  console.log('Subtree restore and single-step missing view history passed.');
  console.log('Electron UI passed: hover previews and cleanup, operation notices, file operations, tab reuse, search, export, branch alignment, camera interruption and large-tree navigation.');
  app.exit(0);
}
