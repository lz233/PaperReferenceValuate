const { app, BrowserWindow, shell, ipcMain } = require('electron');
const http = require('http');
const path = require('path');

const isDev = !app.isPackaged;
const devRendererUrl = process.env.ELECTRON_START_URL || 'http://localhost:3000';
const host = '127.0.0.1';
const port = Number(process.env.ELECTRON_PORT || 38123);
let nextServer;
let proxyServer;

function startInternalProxy() {
  proxyServer = http.createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      return res.end();
    }

    if (req.url.startsWith('/fetch')) {
      const urlParam = new URL(req.url, `http://${req.headers.host}`).searchParams.get('url');
      if (!urlParam) {
        res.writeHead(400);
        return res.end('Missing url parameter');
      }

      const bw = new BrowserWindow({
        show: false,
        webPreferences: {
          nodeIntegration: false,
          contextIsolation: true,
          webSecurity: false,
          sandbox: false,
          javascript: true
        }
      });

      bw.webContents.session.webRequest.onBeforeSendHeaders((details, callback) => {
        details.requestHeaders['User-Agent'] = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36';
        callback({ cancel: false, requestHeaders: details.requestHeaders });
      });

      bw.loadURL(urlParam);

      bw.webContents.once('did-finish-load', async () => {
        try {
          const html = await bw.webContents.executeJavaScript('document.documentElement.outerHTML');
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(html);
        } catch (err) {
          if (!res.headersSent) {
            res.writeHead(500);
            res.end('Failed to extract HTML');
          }
        } finally {
          if (!bw.isDestroyed()) bw.destroy();
        }
      });

      bw.webContents.once('did-fail-load', () => {
        if (!res.headersSent) {
            res.writeHead(500);
            res.end('Failed to load URL');
        }
        if (!bw.isDestroyed()) bw.destroy();
      });
    } else {
      res.writeHead(404);
      res.end('Not found');
    }
  });

  proxyServer.listen(38124, '127.0.0.1', () => {
    console.log('Internal Electron Proxy listening on 127.0.0.1:38124');
  });
}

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
  startInternalProxy();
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
  if (proxyServer) {
    proxyServer.close();
    proxyServer = null;
  }

  if (process.platform !== 'darwin') {
    app.quit();
  }
});
