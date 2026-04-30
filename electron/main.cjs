const { app, BrowserWindow, shell, ipcMain } = require('electron');
const http = require('http');
const path = require('path');

const isDev = !app.isPackaged;
const devRendererUrl = process.env.ELECTRON_START_URL || 'http://localhost:3000';
const host = '127.0.0.1';
const port = Number(process.env.ELECTRON_PORT || 38123);
let nextServer;


async function startBundledNextServer() {
  const next = require('next');
  const appPath = app.getAppPath();
  const nextApp = next({
    dev: false,
    dir: appPath,
    hostname: host,
    port,
  });

  await nextApp.prepare();
  const handle = nextApp.getRequestHandler();

  nextServer = http.createServer((req, res) => {
    handle(req, res);
  });

  await new Promise((resolve, reject) => {
    nextServer.once('error', reject);
    nextServer.listen(port, host, resolve);
  });

  return `http://${host}:${port}`;
}

function createMainWindow(rendererUrl) {
  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 960,
    minHeight: 640,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    const startsInsideApp = url.startsWith(rendererUrl);
    if (!startsInsideApp) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });

  mainWindow.loadURL(rendererUrl);

  if (isDev) {
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  }
}

ipcMain.on('toggle-devtools', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (win) {
    win.webContents.toggleDevTools();
  }
});

app.whenReady().then(() => {
  const readyRendererUrl = isDev
    ? Promise.resolve(devRendererUrl)
    : startBundledNextServer();

  readyRendererUrl
    .then((rendererUrl) => {
      createMainWindow(rendererUrl);
    })
    .catch((error) => {
      console.error('Failed to start renderer:', error);
      app.quit();
    });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      const rendererUrl = isDev ? devRendererUrl : `http://${host}:${port}`;
      createMainWindow(rendererUrl);
    }
  });
});

app.on('window-all-closed', () => {
  if (nextServer) {
    nextServer.close();
    nextServer = null;
  }

  if (process.platform !== 'darwin') {
    app.quit();
  }
});
