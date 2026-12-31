const { app, BrowserWindow, shell, dialog, clipboard } = require('electron');

let server;
let window;

async function createWindow() {
  const dataDirArg = process.argv.find(arg => arg.startsWith('--data-dir='));
  const portArg = process.argv.find(arg => arg.startsWith('--port='));
  if (dataDirArg && !process.env.KAVORA_DATA_DIR && !process.env.RESTRAERP_DATA_DIR) process.env.KAVORA_DATA_DIR = dataDirArg.slice('--data-dir='.length);
  if (portArg && !process.env.PORT) process.env.PORT = portArg.slice('--port='.length);
  const connectArg = process.argv.find(arg => arg.startsWith('--connect='));
  const remoteAddress = process.env.KAVORA_SERVER || process.env.RESTRAERP_SERVER || connectArg?.slice('--connect='.length);
  const screenArg = process.argv.find(arg => arg.startsWith('--screen='));
  const screen = process.env.KAVORA_SCREEN || process.env.RESTRAERP_SCREEN || screenArg?.slice('--screen='.length);
  let target = 'http://127.0.0.1:4173';
  if (remoteAddress) {
    const remote = new URL(remoteAddress);
    if (!['http:', 'https:'].includes(remote.protocol)) throw new Error('The server address must use HTTP or HTTPS.');
    target = remote.origin;
  } else {
    const { startServer, initialUser, initialPassword, initialPasswordCreated } = require('./server');
    const startingServer = !server;
    if (startingServer) server = await startServer();
    target = `http://127.0.0.1:${server.address().port}`;
    if (startingServer && initialPasswordCreated) {
      const result = await dialog.showMessageBox({
        type: 'info',
        title: 'Your Kavora owner sign-in',
        message: 'Your restaurant workspace is ready.',
        detail: `Username: ${initialUser}\nYour one-time generated password is saved in Kavora's local data folder. Copy it now and keep it private.`,
        buttons: ['Copy password', 'Continue'],
        defaultId: 0,
        noLink: true
      });
      if (result.response === 0) clipboard.writeText(initialPassword);
    }
  }
  window = new BrowserWindow({
    width: 1440,
    height: 940,
    minWidth: 1120,
    minHeight: 720,
    backgroundColor: '#f6f7f4',
    title: 'Kavora',
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false }
  });
  window.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
  await window.loadURL(`${target}${screen ? `/?screen=${encodeURIComponent(screen)}` : ''}`);
}

function openWindow() {
  return createWindow().catch(error => {
    const message = error.code === 'EADDRINUSE'
      ? `Port ${process.env.PORT || 4173} is already in use. Close the other Kavora instance, or run npm start -- --port=4174 to preview on another port.`
      : error.message;
    dialog.showErrorBox('Kavora could not start', message);
    app.quit();
  });
}

app.whenReady().then(openWindow);
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('before-quit', () => { if (server) server.close(); });
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) openWindow(); });
