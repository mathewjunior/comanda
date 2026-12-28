const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('node:path');

if (!app.requestSingleInstanceLock()) app.quit();

let ventana;
function crearVentana() {
  ventana = new BrowserWindow({
    width: 1280, height: 800, minWidth: 860, minHeight: 560, title: 'Comanda Cocina', backgroundColor: '#17211d',
    // La interfaz corre aislada: no tiene acceso a Node ni al sistema de archivos.
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  ventana.loadFile(path.join(__dirname, 'index.html'));
  ventana.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  ventana.webContents.on('will-navigate', (e) => e.preventDefault());
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'Tablero', submenu: [
      { label: 'Actualizar', accelerator: 'F5', click: () => ventana.reload() },
      { label: 'Pantalla completa', role: 'togglefullscreen', accelerator: 'F11' },
      { type: 'separator' }, { label: 'Salir', role: 'quit' },
    ] },
    { label: 'Edición', submenu: [{ label: 'Copiar', role: 'copy' }, { label: 'Pegar', role: 'paste' }] },
  ]));
  crearVentana();
});
app.on('second-instance', () => { if (ventana) { if (ventana.isMinimized()) ventana.restore(); ventana.focus(); } });
app.on('window-all-closed', () => app.quit());
