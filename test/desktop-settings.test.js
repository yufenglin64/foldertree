'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { registerDesktopSettings } = require('../lib/desktop-settings');

async function fixture(t, overrides = {}) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'foldertree-settings-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const paths = { appData: path.join(root, 'config'), userData: path.join(root, 'profile') };
  const app = {
    getPath: key => paths[key],
    isPackaged: true,
    disableHardwareAcceleration() { this.disabled = true; },
  };
  const runtime = { platform: 'linux', execPath: '/opt/FolderTree/foldertree', env: {}, ...overrides };
  const event = { senderFrame: {} };
  event.sender = { mainFrame: event.senderFrame };
  const handlers = {};
  const ipc = { handle(key, handler) { handlers[key] = handler; } };
  function start() {
    app.disabled = false;
    registerDesktopSettings(app, ipc, () => event.sender, runtime);
  }
  return {
    app, runtime, root, start,
    login: path.join(paths.appData, 'autostart', 'com.linyufeng.foldertree.desktop'),
    settings: path.join(paths.userData, 'desktop-settings.json'),
    get: () => handlers['desktop:get'](event),
    set: (key, value, source = event) => handlers['desktop:set'](source, key, value),
  };
}

test('desktop preferences are opt-in, validate requests, and apply GPU choice at next startup', async t => {
  const f = await fixture(t);
  f.start();
  assert.deepEqual(await f.get(), {
    hardwareAcceleration: true, restartRequired: false, launchAtLogin: false, loginSupported: true,
  });
  await assert.rejects(f.set('hardwareAcceleration', 'false'));
  await assert.rejects(f.set('launchAtLogin', true, { sender: {}, senderFrame: {} }));
  await assert.rejects(f.set('launchAtLogin', { command: 'bad' }));
  await assert.rejects(f.set('other', true));
  assert.deepEqual(await fs.readdir(f.root), []);
  assert.equal((await f.set('hardwareAcceleration', false)).restartRequired, true);
  assert.equal(f.app.disabled, false);
  assert.equal((await f.set('hardwareAcceleration', true)).restartRequired, false);
  await f.set('hardwareAcceleration', false);
  f.start();
  assert.equal(f.app.disabled, true);
  assert.equal((await f.get()).restartRequired, false);
  assert.equal((await f.set('hardwareAcceleration', true)).restartRequired, true);
  f.start();
  assert.equal(f.app.disabled, false);
  await fs.writeFile(f.settings, 'bad data');
  f.start();
  assert.equal((await f.get()).hardwareAcceleration, true);
  assert.deepEqual(await fs.readdir(path.dirname(f.settings)), ['desktop-settings.json']);
});

test('Linux login entry uses a quoted AppImage path, survives restart and can be removed', async t => {
  const f = await fixture(t, { env: { APPIMAGE: '/home/用户/50% "$test".AppImage' } });
  f.start();
  assert.equal((await f.set('launchAtLogin', true)).launchAtLogin, true);
  const line = (await fs.readFile(f.login, 'utf8')).split('\n').find(x => x.startsWith('Exec='));
  assert.equal(line, String.raw`Exec="/home/用户/50%% \\"\\$test\\".AppImage"`);
  f.start();
  assert.equal((await f.get()).launchAtLogin, true);
  assert.equal((await f.set('launchAtLogin', false)).launchAtLogin, false);
  await assert.rejects(fs.stat(f.login), { code: 'ENOENT' });
});

test('Linux uses project directory in development and does not replace an unrelated startup file', async t => {
  const f = await fixture(t, { execPath: '/tmp/electron', env: { APPIMAGE: '/not-the-app' } });
  f.app.isPackaged = false;
  f.start();
  await f.set('launchAtLogin', true);
  assert.match(await fs.readFile(f.login, 'utf8'), /^Exec="\/tmp\/electron" "[^"]+"$/m);
  await fs.writeFile(f.login, '[Desktop Entry]\nName=unrelated\n');
  assert.equal((await f.get()).loginSupported, false);
  await assert.rejects(f.set('launchAtLogin', true));
  await assert.rejects(f.set('launchAtLogin', false));
  assert.equal(await fs.readFile(f.login, 'utf8'), '[Desktop Entry]\nName=unrelated\n');
  assert.equal((await f.set('hardwareAcceleration', false)).restartRequired, true);
});

test('Windows reads and writes the same login command and reports rejected changes', async t => {
  const execPath = 'C:\\Program Files\\FolderTree\\FolderTree.exe';
  const f = await fixture(t, { platform: 'win32', execPath });
  let enabled = false;
  f.app.getLoginItemSettings = opts => {
    assert.deepEqual(opts, { path: execPath, args: [] });
    return { openAtLogin: enabled, executableWillLaunchAtLogin: enabled };
  };
  f.app.setLoginItemSettings = opts => {
    assert.deepEqual(opts, { path: execPath, args: [], openAtLogin: !enabled });
    enabled = opts.openAtLogin;
  };
  f.start();
  assert.equal((await f.set('launchAtLogin', true)).launchAtLogin, true);
  assert.equal((await f.set('launchAtLogin', false)).launchAtLogin, false);
  f.app.setLoginItemSettings = () => {};
  await assert.rejects(f.set('launchAtLogin', true));
});
