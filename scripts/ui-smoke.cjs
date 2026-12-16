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

async function run() {
  const { app, dialog } = require('electron');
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

  app.setPath('userData', path.join(temp, 'profile'));
  app.disableHardwareAcceleration();
  dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [root] });
  const ready = new Promise(resolve => {
    app.once('browser-window-created', (_event, win) => win.webContents.once('did-finish-load', () => resolve(win)));
  });
  require('../main');
  const win = await ready;
  fs.writeFileSync(path.join(root, 'report.pdf'), await win.webContents.printToPDF({}));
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
  await js(`
    window.errors = [];
    window.addEventListener('error', e => errors.push(e.message));
    window.addEventListener('unhandledrejection', e => errors.push(String(e.reason)));
    window.card = name => [...document.querySelectorAll('#nodes .gnode')].find(el => (el.querySelector('.glabel')?.textContent ?? el.ariaLabel) === name);
    window.phase = () => document.getElementById('branchMotion').dataset.phase;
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

  await hover('note.txt');
  await new Promise(resolve => setTimeout(resolve, 950));
  assert.equal(await js("!!document.querySelector('.text-body')"), false);
  await until("document.querySelector('.text-body')?.textContent === 'original'");
  assert.ok(await js("shownAt - enteredAt >= 1450 && shownAt - enteredAt < 2250"));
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

  await js("setLang('zh',false); card('note.txt').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}))");
  assert.equal(await js("[...ctxMenu.querySelectorAll('button')].find(b=>b.textContent.includes('在此创建副本')).querySelector('small').textContent"), '（复制）');
  await js("closeCtxMenu(); setLang('en',false); action('note.txt','Duplicate here')");
  await until("phase() === 'grow' && !!card('note (copy).txt')");
  assert.equal(await js("card('note (copy).txt').classList.contains('branch-hidden')"), true);
  await until("!operation");
  assert.equal(fs.readFileSync(path.join(root, 'note (copy).txt'), 'utf8'), 'updated file contents!');
  await js("action('note.txt','Move…')");
  assert.equal(await js("phase() === 'cut' && card('note.txt').classList.contains('move-source')"), true);
  await until("pendingMove?.cut && !phase()");
  assert.equal(await js("incoming('note.txt').split('M').length - 1"), 2);
  await js("document.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape',bubbles:true}))");
  await until("phase() === 'repair'");
  await until("!operation");
  assert.equal(await js("incoming('note.txt').split('M').length - 1"), 1);
  await js("window.moveRoot = activeTab().root; window.untouchedCard = card('local.png'); action('note.txt','Move…')");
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
    assert.equal(fs.existsSync(path.join(target, 'note.txt')), false);
  } finally { fsp.lstat = lstat; resume(); }
  await until("phase() === 'travel'");
  assert.equal(await js("!!document.querySelector('.motion-cards .glabel') && document.querySelector('.motion-twig').getAttribute('d').includes('C')"), true);
  await until("phase() === 'repair'");
  await until("document.getElementById('transferStatus').textContent.includes('Moved to') && !operation");
  assert.equal(await js("activeTab().root === moveRoot && card('local.png') === untouchedCard"), true);
  assert.equal(fs.existsSync(path.join(root, 'note.txt')), false);
  assert.equal(fs.readFileSync(path.join(target, 'note.txt'), 'utf8'), 'updated file contents!');
  await js("action('note (copy).txt','Delete')");
  await until("phase() === 'cut'");
  await until("phase() === 'fall' && card('note (copy).txt')?.classList.contains('branch-hidden')");
  await until("!operation && !card('note (copy).txt')");
  assert.equal(fs.existsSync(path.join(root, 'note (copy).txt')), false);

  await js("window.originalTab = document.querySelector('.tab.active'); window.targetCard = card('Target'); document.querySelector('.tab-add').click()");
  assert.equal(await js("card('Target') === undefined && targetCard.getBoundingClientRect().width === 0"), true);
  await js("originalTab.click()");
  await until("!!card('Target')");
  assert.equal(await js("document.querySelector('.tab.active') === originalTab && card('Target') === targetCard"), true);
  const exported = JSON.parse(await js("formatTree(activeTab().root, 'json')"));
  const targetData = exported.children.find(n => n.name === 'Target');
  assert.deepEqual(targetData.children.map(n => n.name), ['nested-note.txt', 'note.txt']);
  assert.equal(targetData.children[1].type, 'file');
  assert.equal(targetData.children[1].size, Buffer.byteLength('updated file contents!'));
  const originalId = await js('activeId');
  await js("action('Target','Move…'); loadIntoTarget(" + JSON.stringify(other) + ")");
  await until("!!card('Second')");
  const otherId = await js('activeId');
  await js("action('Second','Cancel move')");
  await until("phase() === 'repair'");
  await until("!operation && !pendingMove");
  assert.equal(await js('activeId'), originalId);
  await js("action('collision.txt','Move…'); switchTab(" + otherId + "); action('Second','Move here')");
  await until("!operation && transferStatus.textContent.includes('already contains')");
  assert.equal(fs.readFileSync(path.join(other, 'collision.txt'), 'utf8'), 'second');
  assert.equal(fs.readFileSync(path.join(root, 'collision.txt'), 'utf8'), 'first');
  await js("switchTab(" + originalId + "); action('Target','Move…'); switchTab(" + otherId + "); action('Second','Move here')");
  await until("phase() === 'travel'");
  await until("phase() === 'repair'");
  await until("!operation && !!card('Target')");
  assert.equal(fs.existsSync(target), false);
  const movedDir = path.join(other, 'Target');
  assert.equal(fs.readFileSync(path.join(movedDir, 'note.txt'), 'utf8'), 'updated file contents!');
  await js("setLayoutValue('v'); $('btnExpand').click()");
  await until("!activeTab()._lraf && !!card('palette.txt')");
  for (const theme of ['dark','light']) {
    await js("applyTheme(" + JSON.stringify(theme) + ")");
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
    await js("action('palette.txt','Move…')");
    await until("pendingMove?.cut && !phase()");
    assert.equal(await js("incoming('palette.txt').split('M').length - 1"), 2);
    await js("document.getElementById('cancelMove').click()");
    await until("phase() === 'repair'");
    await until("!operation");
  }
  await js("loadIntoTarget(" + JSON.stringify(movedDir) + ")");
  await until("!!card('note.txt')");
  const nestedId = await js('activeId');
  await js("switchTab(" + otherId + "); action('Target','Delete')");
  await until("phase() === 'fall'");
  await until("!operation && !card('Target')");
  assert.equal(fs.existsSync(movedDir), false);
  await js("switchTab(" + nestedId + ")");
  await until("!activeTab().loading && !!activeTab().error && !activeTab().root");
  // A reduced-motion desktop still performs the same operation and restores the branch.
  await js("switchTab(" + otherId + ")");
  win.webContents.debugger.attach('1.3');
  try {
    await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia', { features:[{name:'prefers-reduced-motion',value:'reduce'}] });
    await until('reducedMotion.matches');
    await js("action('palette.txt','Move…')");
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
  await js("window.savedBox = activeTab()._layout.nodes.find(n=>n.name==='Box'); window.savedChild = savedBox.children[0].children[0]; action('Box','Move…'); action('B','Move here')");
  await until("!operation && !pendingMove");
  assert.equal(await js("savedBox._parent.name==='B' && savedBox.children[0].children[0]===savedChild && savedChild.path === " + JSON.stringify(path.join(collection,'B','Box','Nested','child.txt'))), true);
  const fresh = 'modified outside FolderTree';
  fs.writeFileSync(path.join(collection,'B','Box','Nested','child.txt'), fresh);
  await js("action('Box','Move…'); action('A','Move here')");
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
  await js("loadIntoTarget(" + JSON.stringify(dense) + ")");
  await until("activeTab().root?.name === 'overview' && !activeTab().loading");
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
  console.log('Electron UI passed: hover previews and cleanup, file operations, tab reuse, search, export, branch alignment, camera interruption and large-tree navigation.');
  app.exit(0);
}
