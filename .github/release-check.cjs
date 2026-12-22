'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { setTimeout: wait } = require('node:timers/promises');

async function verify() {
  const exe = path.join(process.env.RUNNER_TEMP, 'FolderTree', 'FolderTree.exe');
  const directory = fs.mkdtempSync(path.join(process.env.RUNNER_TEMP, 'foldertree-ui-'));
  const profile = path.join(directory, 'profile');
  const tree = path.join(directory, 'Sample');
  const source = path.join(tree, 'draft.txt');
  const destination = path.join(tree, 'Target');
  fs.mkdirSync(destination, { recursive: true });
  fs.writeFileSync(source, 'Windows release smoke test');
  const child = spawn(exe, ['--user-data-dir=' + profile, '--remote-debugging-port=0', '--remote-debugging-address=127.0.0.1'], { stdio: ['ignore','ignore','pipe'] });
  let log = '';
  child.stderr.on('data', b => { log = (log + b).slice(-2000); });
  const closed = once(child, 'exit');
  let ws;
  try {
    let target;
    for (let i = 0; i < 200 && !target; ++i) {
      if (child.exitCode !== null) throw Error('App exited during startup: ' + child.exitCode + ' ' + log);
      try {
        const port = fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split(/\r?\n/)[0];
        const pages = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
        target = pages.find(x => x.type === 'page' && x.url.includes('renderer/index.html'));
      } catch {}
      if (!target) await wait(150);
    }
    assert.ok(target, 'Packaged window missing. ' + log);
    ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
    let sequence = 0;
    const pending = new Map();
    ws.onmessage = event => {
      const msg = JSON.parse(event.data);
      const resolve = pending.get(msg.id);
      if (resolve) { pending.delete(msg.id); resolve(msg); }
    };
    async function evaluate(expression) {
      const id = ++sequence;
      const response = new Promise(resolve => pending.set(id, resolve));
      ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, returnByValue: true, awaitPromise: true } }));
      const msg = await response;
      if (msg.error || msg.result?.exceptionDetails) throw Error(JSON.stringify(msg.error || msg.result.exceptionDetails));
      return msg.result.result.value;
    }
    async function until(expression) {
      for (let i = 0; i < 100; ++i) {
        const value = await evaluate(expression);
        if (value) return value;
        await wait(100);
      }
      throw Error('Window did not satisfy ' + expression);
    }
    const agent = await until("document.readyState==='complete' && window.api?.platform==='win32' && !!document.querySelector('.tab-add') && navigator.userAgent");
    assert.equal(agent.match(/\bfoldertree\/([^\s]+)/i)?.[1], process.env.RELEASE_VERSION);
    console.log(agent);
    await until("document.getElementById('brandStage')?.hidden !== false");
    await evaluate('loadIntoTarget(' + JSON.stringify(tree) + '); true');
    await until("activeTab()?.root?.name==='Sample' && !!document.querySelector('#nodes .gnode.file')");
    const tabId = await evaluate('activeTab().id');
    const changed = await evaluate("(()=>{const old=document.body.classList.contains('light'); document.getElementById('btnTheme').click(); return old!==document.body.classList.contains('light');})()");
    assert.equal(changed, true);
    // Exercise the packaged rename editor, including Windows-only names and case changes.
    if (await evaluate("!!document.getElementById('renameDialog')")) {
      await evaluate(`(() => {
        setLang('en',false);
        const el = document.querySelector('#nodes .gnode.file');
        el.dispatchEvent(new MouseEvent('contextmenu', { bubbles:true, cancelable:true, clientX:200, clientY:170 }));
        [...ctxMenu.querySelectorAll('button')].find(item => item.textContent.includes('Rename')).click();
        return true;
      })()`);
      await until("renameDialog.open && renameInput.selectionEnd === 5");
      const submit = async name => evaluate("renameInput.value=" + JSON.stringify(name) + "; $('renameForm').requestSubmit(); true");
      await submit('CON.txt');
      await until("!operation && renameDialog.open && !renameError.hidden");
      assert.ok(fs.existsSync(source));
      await submit('DRAFT.txt');
      await until("!operation && !renameDialog.open && !!activeTab().root.children.find(n=>n.name==='DRAFT.txt')");
      assert.ok(fs.readdirSync(tree).includes('DRAFT.txt'));
      const restored = await evaluate('window.api.transfer(' + JSON.stringify({ action:'rename', tabId, sourceRoot:tree, source:path.join(tree,'DRAFT.txt'), name:'draft.txt' }) + ')');
      assert.equal(restored.path, source);
      console.log('Rename validation and case-only rename passed.');
    }
    for (const action of ['copy','move']) {
      const payload = { action, tabId, sourceTabId: tabId, sourceRoot: tree, source, targetRoot: tree, target: destination, lang: 'en' };
      const r = await evaluate('window.api.transfer(' + JSON.stringify(payload) + ')');
      assert.ok(r?.path && !r.error, JSON.stringify(r));
      assert.equal(fs.readFileSync(r.path, 'utf8'), 'Windows release smoke test');
      assert.equal(fs.existsSync(source), action === 'copy');
    }
    await evaluate("setTimeout(()=>document.getElementById('winClose').click(),100); true");
    const [status] = await closed;
    assert.equal(status, 0);
    console.log('Installed Windows app opened a folder, switched theme, copied and moved a file, then closed normally.');
  } finally {
    ws?.close();
    if (child.exitCode === null) child.kill();
  }
}
const deadline = setTimeout(() => { console.error('Window test timed out'); process.exit(1); }, 75000);
verify().catch(err => { console.error(err); process.exitCode = 1; }).finally(() => clearTimeout(deadline));
