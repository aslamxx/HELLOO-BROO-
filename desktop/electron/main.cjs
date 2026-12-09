const {
  app,
  BrowserWindow,
  desktopCapturer,
  globalShortcut,
  ipcMain,
  screen,
} = require('electron');
const path = require('path');

const APP_URL = process.env.AEON_APP_URL || 'http://localhost:3000';
let mainWindow = null;

function isAllowedAppUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
  } catch {
    return false;
  }
}

function createFloatingWindow() {
  const { width: displayWidth } = screen.getPrimaryDisplay().workAreaSize;

  mainWindow = new BrowserWindow({
    width: 440,
    height: 620,
    x: Math.max(24, displayWidth - 470),
    y: 48,
    frame: false,
    transparent: false,
    backgroundColor: '#08080A',
    alwaysOnTop: true,
    resizable: true,
    skipTaskbar: false,
    hasShadow: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  mainWindow.setAlwaysOnTop(true, 'floating');

  const safeTarget = isAllowedAppUrl(APP_URL) ? APP_URL : 'http://localhost:3000';
  mainWindow.loadURL(safeTarget);
}

app.whenReady().then(() => {
  createFloatingWindow();

  // Global shortcut: Alt+Space on Windows, Option+Space on macOS
  globalShortcut.register('Alt+Space', () => {
    if (!mainWindow) return;
    if (mainWindow.isVisible() && mainWindow.isFocused()) {
      mainWindow.hide();
    } else {
      mainWindow.show();
      mainWindow.focus();
      mainWindow.webContents.send('aeon:global-shortcut');
    }
  });

  ipcMain.handle('aeon:set-always-on-top', (_event, enabled) => {
    if (!mainWindow) return;
    mainWindow.setAlwaysOnTop(Boolean(enabled), 'floating');
  });

  // Silent single-frame screen capture using Electron desktopCapturer
  ipcMain.handle('aeon:capture-active-screen', async () => {
    const wasVisible = Boolean(mainWindow && mainWindow.isVisible());
    if (wasVisible && mainWindow) {
      mainWindow.setOpacity(0);
    }

    try {
      const sources = await desktopCapturer.getSources({
        types: ['screen', 'window'],
        thumbnailSize: { width: 1440, height: 900 },
      });

      const primary =
        sources.find((s) => s.id.startsWith('screen:')) || sources[0];
      if (!primary) {
        throw new Error('No active screen available to capture.');
      }

      const activeWindow = sources.find(
        (s) => s.id.startsWith('window:') && !/aeon/i.test(s.name)
      );

      return {
        dataUrl: primary.thumbnail.toDataURL(),
        windowTitle: activeWindow ? activeWindow.name : primary.name,
        activeUrl: '',
      };
    } finally {
      if (wasVisible && mainWindow) {
        mainWindow.setOpacity(1);
      }
    }
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createFloatingWindow();
    }
  });
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
