import { app, BrowserWindow, Menu, protocol } from 'electron';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { APP_ORIGIN, APP_SCHEME, serveAsset } from './app-protocol.mjs';
import { confine, windowOptions } from './window-policy.mjs';

protocol.registerSchemesAsPrivileged([
  { scheme: APP_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);
app.on('window-all-closed', () => app.quit());

// Not a top-level await: Electron holds "ready" back until this module has finished loading, so that would wait forever.
app.whenReady().then(() => {
  const web = app.isPackaged
    ? join(process.resourcesPath, 'web')
    : fileURLToPath(new URL('../dist-desktop/web', import.meta.url));
  protocol.handle(APP_SCHEME, request => serveAsset(web, request));
  // No reload item: a stray Cmd+R would throw away the race.
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { role: 'appMenu' }, { role: 'editMenu' },
    { label: 'View', submenu: [{ role: 'togglefullscreen' }] }, { role: 'windowMenu' },
  ]));
  const window = new BrowserWindow(windowOptions(app.commandLine.hasSwitch('fullscreen')));
  confine(window.webContents);
  window.loadURL(`${APP_ORIGIN}/`);
});
