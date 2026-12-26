import { APP_ORIGIN } from './app-protocol.mjs';

export function windowOptions(fullscreen = false) {
  return {
    width: 1440, height: 900, minWidth: 960, minHeight: 600,
    fullscreen, fullscreenable: true, // Electron otherwise disables the macOS toggle when fullscreen is false.
    title: 'Skyline Rush',
    backgroundColor: '#101b26', // The page's theme colour, so launch shows no white flash.
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
  };
}

/** Keeps a window on the game's own pages. The game asks for no browser permission, so all are refused. */
export function confine(contents) {
  contents.on('will-navigate', event => {
    if (!event.url.startsWith(`${APP_ORIGIN}/`)) event.preventDefault();
  });
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  contents.session.setPermissionRequestHandler((_contents, _permission, respond) => respond(false));
  contents.session.setPermissionCheckHandler(() => false);
}
