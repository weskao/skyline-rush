import { app, BrowserWindow, Menu, protocol } from 'electron';
import { join } from 'node:path';
import { APP_ORIGIN, APP_SCHEME, serveAsset } from './app-protocol.mjs';
import { confine, windowOptions } from './window-policy.mjs';

protocol.registerSchemesAsPrivileged([
  { scheme: APP_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);
app.on('window-all-closed', () => app.quit());

// Not a top-level await: Electron holds "ready" back until this module has finished loading, so that would wait forever.
app.whenReady().then(() => {
  protocol.handle(APP_SCHEME, request => serveAsset(join(process.resourcesPath, 'web'), request));
  // No reload item: a stray Cmd+R would throw away the race.
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { role: 'appMenu' }, { role: 'editMenu' },
    { label: 'View', submenu: [{ role: 'togglefullscreen' }] }, { role: 'windowMenu' },
  ]));
  const window = new BrowserWindow(windowOptions());
  confine(window.webContents);
  window.loadURL(`${APP_ORIGIN}/`);
});
