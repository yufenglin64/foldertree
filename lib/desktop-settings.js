'use strict';

const fs = require('node:fs');
const fsp = fs.promises;
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const appId = 'com.linyufeng.foldertree';
const marker = 'X-FolderTree-Managed=true';

// Replace only after the full setting has been written, in the same directory.
async function replaceFile(file, contents) {
  await fsp.mkdir(path.dirname(file), { recursive: true });
  const tmp = file + '.' + randomUUID() + '.tmp';
  try {
    await fsp.writeFile(tmp, contents, { mode: 0o600, flag: 'wx' });
    await fsp.rename(tmp, file);
  } finally {
    await fsp.rm(tmp, { force: true });
  }
}

function desktopArg(arg) {
  if (!path.isAbsolute(arg) || /[\x00-\x1f]/.test(arg)) throw new Error('Invalid startup path');
  // Desktop Entry Exec escaping has two layers: argument quotes and string escaping.
  const quoted = arg.replace(/["`$\\]/g, '\\$&').replaceAll('\\', '\\\\').replaceAll('%', '%%');
  return '"' + quoted + '"';
}

function linuxLogin(app, command) {
  // On Linux Electron resolves appData to XDG_CONFIG_HOME or ~/.config.
  const file = path.join(app.getPath('appData'), 'autostart', appId + '.desktop');
  async function read() {
    try {
      const stat = await fsp.lstat(file);
      if (!stat.isFile() || stat.size > 65536) throw new Error('Unmanaged startup entry');
      const text = await fsp.readFile(file, 'utf8');
      if (!text.split(/\r?\n/).includes(marker)) throw new Error('Unmanaged startup entry');
      return text;
    } catch (error) {
      if (error.code === 'ENOENT') return null;
      throw error;
    }
  }
  return {
    async get() {
      const text = await read();
      return !!text && !/^(Hidden=true|X-GNOME-Autostart-enabled=false)\s*$/mi.test(text);
    },
    async set(enable) {
      const prior = await read();
      if (!enable) {
        if (prior !== null) await fsp.unlink(file);
        return;
      }
      const exec = command.map(desktopArg).join(' ');
      const text = ['[Desktop Entry]', 'Type=Application', 'Name=FolderTree', 'Exec=' + exec,
        'Terminal=false', marker, ''].join('\n');
      if (prior !== null) return replaceFile(file, text);
      await fsp.mkdir(path.dirname(file), { recursive: true });
      await fsp.writeFile(file, text, { flag: 'wx', mode: 0o600 });
    },
  };
}

function loginController(app, { platform, execPath, env }) {
  // A preview may have been launched through a temporary script. Only register
  // the actual application directory in development, never process.argv.
  const args = app.isPackaged ? [] : [path.resolve(__dirname, '..')];
  if (platform === 'linux') {
    const executable = app.isPackaged && env.APPIMAGE || execPath;
    return linuxLogin(app, [executable, ...args]);
  }
  if (platform === 'win32' || (platform === 'darwin' && app.isPackaged)) {
    const options = platform === 'win32' ? { path: execPath, args } : {};
    return {
      get() {
        const state = app.getLoginItemSettings(options);
        return state.openAtLogin && state.executableWillLaunchAtLogin !== false;
      },
      set(openAtLogin) {
        app.setLoginItemSettings({ ...options, openAtLogin });
      },
    };
  }
  return null;
}

function registerDesktopSettings(app, ipcMain, getContents, runtime = process) {
  const file = path.join(app.getPath('userData'), 'desktop-settings.json');
  let hardwareAcceleration = true;
  // Electron must receive this choice synchronously before app.ready.
  try {
    hardwareAcceleration = JSON.parse(fs.readFileSync(file, 'utf8')).hardwareAcceleration !== false;
  } catch { /* Missing or malformed preferences use the default. */ }
  const initial = hardwareAcceleration;
  if (!initial) app.disableHardwareAcceleration();
  const login = loginController(app, runtime);
  const status = async () => {
    let launchAtLogin = false, loginSupported = !!login;
    try { if (login) launchAtLogin = await login.get(); }
    catch { loginSupported = false; }
    return { hardwareAcceleration, restartRequired: hardwareAcceleration !== initial, launchAtLogin, loginSupported };
  };

  function authorize(event) {
    if (event.sender !== getContents() || event.senderFrame !== event.sender.mainFrame) {
      throw new Error('Invalid settings sender');
    }
  }
  ipcMain.handle('desktop:get', event => {
    authorize(event);
    return status();
  });
  ipcMain.handle('desktop:set', async (event, key, value) => {
    authorize(event);
    if (typeof value !== 'boolean') throw new TypeError('Expected a boolean setting');
    if (key === 'hardwareAcceleration') {
      await replaceFile(file, JSON.stringify({ hardwareAcceleration: value }) + '\n');
      hardwareAcceleration = value;
    } else if (key === 'launchAtLogin' && login) {
      await login.set(value);
      if (await login.get() !== value) throw new Error('Login preference was not applied');
    } else throw new Error('Unsupported setting');
    return status();
  });
}

module.exports = { registerDesktopSettings };
