import type { Locale } from './locale-preference.ts';

// `#host`: what differs by platform. The desktop build swaps in host-desktop.ts (vite.desktop.config.js).
/** Whether a track can be saved for offline play; the desktop app already holds every track. */
export const TRACK_DOWNLOADS: boolean = true;
/** Copy that replaces the shared catalog on this platform. */
export const HOST_COPY: Readonly<Record<Locale, Readonly<Record<string, string>>>> = { en: {}, 'zh-TW': {} };
