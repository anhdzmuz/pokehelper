'use strict';

const {
  app, BrowserWindow, globalShortcut, ipcMain, screen, dialog, shell, Tray, Menu, nativeImage,
} = require('electron');
const path = require('path');
const fs = require('fs');

const isDev = !app.isPackaged;

/* ------------------------------------------------------------------ */
/* Cấu hình                                                            */
/* ------------------------------------------------------------------ */

const WIN = { width: 560, height: 720, minWidth: 380, minHeight: 420 };
const HOTKEY = {
  toggle: 'Control+Shift+M',
  clickThrough: 'Control+Shift+L',
};

let win = null;
let tray = null;
let clickThrough = false;
let opacity = 1;
let watcher = null;
let watchTimer = null;

/* ------------------------------------------------------------------ */
/* Đường dẫn dữ liệu                                                   */
/* ------------------------------------------------------------------ */

function appDataDir() {
  return isDev ? path.join(__dirname, 'data') : path.join(app.getPath('userData'), 'data');
}

function settingsPath() {
  return path.join(app.getPath('userData'), 'settings.json');
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  } catch {
    return null;
  }
}

/** Copy dữ liệu đi kèm app sang thư mục dữ liệu (lần chạy đầu). */
function seedData(dir) {
  const bundled = path.join(__dirname, 'data');
  try {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    if (path.resolve(bundled) === path.resolve(dir)) return;
    for (const name of [
      'moves.json', 'pokemon.json', 'abilities.json', 'items.json', 'manifest.json',
      'moves.sample.json', 'pokemon.sample.json',
    ]) {
      const dest = path.join(dir, name);
      if (!fs.existsSync(dest) && fs.existsSync(path.join(bundled, name))) {
        fs.copyFileSync(path.join(bundled, name), dest);
      }
    }
  } catch (err) {
    console.error('[data] seed lỗi:', err.message);
  }
}

const MOVE_FILES = ['moves.json', 'moves.sample.json'];
const DEX_FILES = ['pokemon.json', 'pokemon.sample.json'];

function loadData() {
  const dir = appDataDir();
  seedData(dir);

  const pick = (names) => {
    for (const name of names) {
      const full = path.join(dir, name);
      const json = readJson(full);
      if (json) return { json, file: name };
    }
    // fallback: file mẫu nằm trong app (khi đóng gói)
    for (const name of names) {
      const full = path.join(__dirname, 'data', name);
      const json = readJson(full);
      if (json) return { json, file: `app://${name}` };
    }
    return { json: null, file: null };
  };

  const moves = pick(MOVE_FILES);
  const dex = pick(DEX_FILES);

  return {
    moves: moves.json,
    pokemon: dex.json,
    meta: {
      dataDir: dir,
      movesFile: moves.file,
      pokemonFile: dex.file,
      loadedAt: Date.now(),
    },
  };
}

function watchData() {
  try {
    if (watcher) watcher.close();
  } catch { /* ignore */ }
  try {
    watcher = fs.watch(appDataDir(), { persistent: false }, (_event, filename) => {
      if (filename && !/\.json$/i.test(filename)) return;
      clearTimeout(watchTimer);
      watchTimer = setTimeout(() => {
        const payload = loadData();
        if (win && !win.isDestroyed()) win.webContents.send('data:changed', payload);
      }, 350);
    });
  } catch (err) {
    console.warn('[data] không theo dõi được thư mục:', err.message);
  }
}

/** Nhận diện nội dung file để biết đó là move hay pokemon. */
function detectKind(json) {
  const sample = Array.isArray(json) ? json[0] : (json?.moves || json?.pokemon || json?.moves_list || json?.pokedex || null);
  const first = Array.isArray(sample) ? sample[0] : sample;
  if (first && typeof first === 'object') {
    if ('power' in first || 'pp' in first || 'damage_class' in first || 'accuracy' in first) return 'moves';
    if ('baseStats' in first || 'base_stats' in first || 'types' in first || 'abilities' in first) return 'pokemon';
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Cửa sổ overlay                                                      */
/* ------------------------------------------------------------------ */

function loadSettings() {
  const s = readJson(settingsPath()) || {};
  return {
    width: Number(s.width) || WIN.width,
    height: Number(s.height) || WIN.height,
    x: Number.isFinite(s.x) ? s.x : undefined,
    y: Number.isFinite(s.y) ? s.y : undefined,
    opacity: Number.isFinite(s.opacity) ? Math.min(1, Math.max(0.3, s.opacity)) : 1,
    pin: s.pin !== false,
  };
}

let settings = { width: WIN.width, height: WIN.height, opacity: 1, pin: true };

function saveSettings() {
  if (!win || win.isDestroyed()) return;
  const b = win.getBounds();
  try {
    fs.writeFileSync(settingsPath(), JSON.stringify({
      ...b, opacity, pin: win.isAlwaysOnTop(),
    }, null, 2), 'utf8');
  } catch { /* ignore */ }
}

function createWindow() {
  settings = loadSettings();
  opacity = settings.opacity;

  const bounds = { width: settings.width, height: settings.height };
  if (Number.isFinite(settings.x) && Number.isFinite(settings.y)) {
    bounds.x = settings.x;
    bounds.y = settings.y;
  }

  win = new BrowserWindow({
    ...bounds,
    minWidth: WIN.minWidth,
    minHeight: WIN.minHeight,
    frame: false,
    transparent: true,
    resizable: true,
    maximizable: false,
    fullscreenable: false,
    alwaysOnTop: settings.pin,
    skipTaskbar: false,
    show: false,
    backgroundColor: '#00000000',
    title: 'Champions Dex',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false,
    },
  });

  win.setAlwaysOnTop(settings.pin, 'screen-saver');
  win.setOpacity(opacity);

  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  win.once('ready-to-show', () => {
    win.show();
    win.focus();
    // Giữ cửa sổ trong màn hình nếu settings cũ nằm ngoài
    const area = screen.getDisplayMatching(win.getBounds()).workArea;
    const b = win.getBounds();
    const inside = b.x >= area.x - 40 && b.y >= area.y - 40
      && b.x + b.width <= area.x + area.width + 40
      && b.y + b.height <= area.y + area.height + 40;
    if (!inside) {
      win.setPosition(
        Math.round(area.x + area.width - b.width - 24),
        Math.round(area.y + 24),
      );
    }
  });

  win.on('resize', saveSettings);
  win.on('move', saveSettings);
  win.on('close', () => {
    // Đóng = thoát hẳn (không ẩn chạy ngầm) để không chiếm hotkey
    app.quit();
  });

  win.on('blur', () => { /* giữ nguyên overlay */ });

  watchData();
}

/* ------------------------------------------------------------------ */
/* Tray + menu                                                         */
/* ------------------------------------------------------------------ */

function buildTray() {
  const iconPath = path.join(__dirname, 'assets', 'icon.png');
  let image = nativeImage.createFromPath(iconPath);
  if (image.isEmpty()) image = nativeImage.createEmpty();
  tray = new Tray(image);
  tray.setToolTip('Champions Dex — Ctrl+Shift+M để bật/tắt');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Hiện / ẩn  (Ctrl+Shift+M)', click: toggleWindow },
    { label: 'Xuyên click  (Ctrl+Shift+L)', click: toggleClickThrough },
    {
      label: 'Độ mờ',
      submenu: [1, 0.9, 0.8, 0.65, 0.5].map((v) => ({
        label: `${Math.round(v * 100)}%`,
        type: 'radio',
        checked: Math.abs(opacity - v) < 0.01,
        click: () => setOpacity(v),
      })),
    },
    { type: 'separator' },
    { label: 'Mở thư mục dữ liệu', click: openDataFolder },
    { label: 'Nạp lại dữ liệu', click: () => sendData() },
    { type: 'separator' },
    { label: 'Thoát', click: () => app.quit() },
  ]));
  tray.on('double-click', toggleWindow);
}

function openDataFolder() {
  shell.openPath(appDataDir());
}

function sendData() {
  if (win && !win.isDestroyed()) win.webContents.send('data:changed', loadData());
}

function toggleWindow() {
  if (!win) {
    createWindow();
    return;
  }
  if (win.isVisible()) {
    win.hide();
  } else {
    win.show();
    win.focus();
  }
}

function setOpacity(value) {
  opacity = Math.min(1, Math.max(0.3, Number(value) || 1));
  if (win && !win.isDestroyed()) win.setOpacity(opacity);
  saveSettings();
  if (win && !win.isDestroyed()) win.webContents.send('ui:state', { opacity, clickThrough });
}

function toggleClickThrough() {
  clickThrough = !clickThrough;
  if (win && !win.isDestroyed()) {
    win.setIgnoreMouseEvents(clickThrough, { forward: true });
    win.webContents.send('ui:state', { opacity, clickThrough });
    if (clickThrough) win.focus();
  }
  return clickThrough;
}

/* ------------------------------------------------------------------ */
/* IPC                                                                 */
/* ------------------------------------------------------------------ */

ipcMain.handle('data:get', () => loadData());

ipcMain.handle('data:reload', () => {
  const payload = loadData();
  if (win && !win.isDestroyed()) win.webContents.send('data:changed', payload);
  return payload;
});

ipcMain.handle('data:import', async () => {
  const result = await dialog.showOpenDialog(win, {
    title: 'Chọn file JSON dữ liệu (moves / pokemon)',
    properties: ['openFile'],
    filters: [{ name: 'JSON', extensions: ['json'] }],
  });
  if (result.canceled || !result.filePaths[0]) return { ok: false, canceled: true };

  const src = result.filePaths[0];
  const json = readJson(src);
  if (!json) return { ok: false, error: 'File JSON không hợp lệ hoặc rỗng.' };

  const kind = detectKind(json);
  if (!kind) {
    return { ok: false, error: 'Không nhận ra định dạng. Cần có trường "power"/"pp" (move) hoặc "types"/"baseStats" (pokemon).' };
  }

  const dest = path.join(appDataDir(), kind === 'moves' ? 'moves.json' : 'pokemon.json');
  try {
    fs.copyFileSync(src, dest);
  } catch (err) {
    return { ok: false, error: `Không ghi được file: ${err.message}` };
  }

  const payload = { ...loadData(), imported: { kind, dest } };
  if (win && !win.isDestroyed()) win.webContents.send('data:changed', payload);
  return { ok: true, kind, dest };
});

ipcMain.handle('ui:state', () => ({
  opacity,
  clickThrough,
  pinned: win ? win.isAlwaysOnTop() : true,
  hotkeys: HOTKEY,
  dataDir: appDataDir(),
}));

ipcMain.handle('ui:pin', () => {
  if (!win) return true;
  const next = !win.isAlwaysOnTop();
  win.setAlwaysOnTop(next, 'screen-saver');
  saveSettings();
  return next;
});

ipcMain.handle('ui:opacity', (_e, value) => {
  setOpacity(value);
  return opacity;
});

ipcMain.handle('ui:clickThrough', () => toggleClickThrough());

ipcMain.on('ui:hide', () => { if (win) win.hide(); });
ipcMain.on('ui:minimize', () => { if (win) win.minimize(); });
ipcMain.on('ui:quit', () => app.quit());
ipcMain.on('data:openFolder', openDataFolder);

/* ------------------------------------------------------------------ */
/* Vòng đời app                                                        */
/* ------------------------------------------------------------------ */

const singleInstance = app.requestSingleInstanceLock();
if (!singleInstance) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win) { win.show(); win.focus(); }
  });

  app.whenReady().then(() => {
    createWindow();
    try { buildTray(); } catch (err) { console.warn('[tray]', err.message); }

    const reg = (accel, fn) => {
      if (!globalShortcut.register(accel, fn)) console.warn(`[hotkey] không đăng ký được ${accel}`);
    };
    reg(HOTKEY.toggle, toggleWindow);
    reg(HOTKEY.clickThrough, toggleClickThrough);

    app.on('activate', () => { if (win) win.show(); });
  });

  app.on('will-quit', () => {
    globalShortcut.unregisterAll();
    try { watcher?.close(); } catch { /* ignore */ }
  });

  app.on('window-all-closed', () => app.quit());
}
