const { app, BrowserWindow, shell } = require('electron');
const { startServer } = require('./server.cjs');

let server;
app.whenReady().then(async () => {
  server = await startServer();
  const win = new BrowserWindow({ width: 1440, height: 960, minWidth: 900, minHeight: 650,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true } });
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  await win.loadURL('http://localhost:4173');
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('before-quit', () => server?.close());
