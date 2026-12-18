export type LocalizedText = string | { en: string; 'zh-TW'?: string };
export type LocalizedImage = string | { en: string; 'zh-TW'?: string } | null;
export interface ReleaseHighlight {
  id: string;
  kind: string;
  image?: LocalizedImage;
  gallery?: readonly { id: string; title: LocalizedText; image: LocalizedImage }[];
  // Optional device-specific compositions; image remains the fallback for older clients.
  responsiveImages?: Partial<Record<'desktop' | 'tablet' | 'landscape' | 'portrait' | 'tabletPortrait', LocalizedImage>>;
  // Optional clip for this item: its still (with a play button) takes the picture's place and the clip plays enlarged.
  video?: ReleaseVideo | null;
  title: LocalizedText;
  description: LocalizedText;
}
// A short muted clip and the still shown in its place until a reader plays it enlarged.
export interface ReleaseClip { src: LocalizedImage; poster: LocalizedImage }
// Landscape screens get the desktop recording, portrait phones the mobile one.
export interface ReleaseVideo { desktop: ReleaseClip; mobile: ReleaseClip }
export interface ReleaseEntry {
  version: string;
  date: string;
  image?: LocalizedImage;
  video?: ReleaseVideo | null;
  highlights: ReleaseHighlight[];
}
interface ReleaseStore { getItem(key: string): string | null; setItem(key: string, value: string): void }

import { GARAGE_CARS_COPY } from './locales/garage-cars.ts';
import packageMeta from '../package.json' with { type: 'json' };
import { RELEASE_NOTES as WRITTEN_NOTES, UPCOMING } from './release-notes-data.ts';
const { version } = packageMeta;

export { UPCOMING };
// The next release's notes are written with this in place of a version. Until the release commit bumps package.json
// (while the running version still has its own entry) they show first as upcoming; from then on they carry that version.
export const resolveUpcoming = (notes: readonly ReleaseEntry[], current: string): readonly ReleaseEntry[] =>
  notes.some(release => release.version === current) ? notes
    : notes.map(release => release.version === UPCOMING ? { ...release, version: current } : release);
// The player-written entries live in release-notes-data.ts so adding a version never grows this logic module.
export const RELEASE_NOTES = resolveUpcoming(WRITTEN_NOTES, version);
export const NOTES_SEEN_KEY = 'skyline-rush-whats-new-seen-v1';
export const RECENT_RELEASE_LIMIT = 5;

const versionParts = (value: unknown): number[] => (/^v?(\d+)\.(\d+)\.(\d+)$/.exec(String(value ?? '')) ?? [0, -1, -1, -1]).slice(1).map(Number);
// Numeric "major.minor.patch" order; anything unreadable sorts below every real version.
export function compareVersions(a: unknown, b: unknown): number {
  const [x, y] = [versionParts(a), versionParts(b)];
  return (x[0]! - y[0]!) || (x[1]! - y[1]!) || (x[2]! - y[2]!);
}
// Upcoming notes first, then newest first, never a version newer than the running build.
const upcomingFirst = (release: ReleaseEntry): number => Number(release.version === UPCOMING);
export const recentReleases = (current: string = version, notes: readonly ReleaseEntry[] = RELEASE_NOTES, limit: number = RECENT_RELEASE_LIMIT): ReleaseEntry[] =>
  notes.filter(release => release.version === UPCOMING || compareVersions(release.version, current) <= 0)
    .sort((a, b) => upcomingFirst(b) - upcomingFirst(a) || compareVersions(b.version, a.version)).slice(0, limit);
export const releaseForVersion = (v: string = version): ReleaseEntry | null => RELEASE_NOTES.find(release => release.version === v) ?? null;
export const CURRENT_RELEASE = recentReleases()[0] ?? null;

// Legacy records remain a read-through watermark; new reads are individual versions.
function readAnnouncementState(storage: ReleaseStore): { through: string | null; read: string[] } {
  const raw = storage.getItem(NOTES_SEEN_KEY);
  if (raw?.startsWith('{')) {
    try {
      const state = JSON.parse(raw);
      if ((state.through === null || typeof state.through === 'string') && Array.isArray(state.read))
        return { through: state.through, read: state.read.filter((v: unknown) => typeof v === 'string') };
    } catch { /* fall back to the legacy version parser */ }
  }
  return { through: raw, read: [] };
}
// Blocked storage stays silent; upcoming notes are never unread.
export function shouldAnnounce(release: Pick<ReleaseEntry, 'version'> | null, storage?: ReleaseStore | null): boolean {
  if (!release || release.version === UPCOMING || !storage) return false;
  try {
    const { through, read } = readAnnouncementState(storage);
    return compareVersions(release.version, through) > 0 && !read.includes(release.version);
  } catch { return false; }
}
export function markAnnouncementSeen(release: Pick<ReleaseEntry, 'version'> | null, storage?: ReleaseStore | null): void {
  if (!storage || !shouldAnnounce(release, storage) || !release) return;
  try {
    const state = readAnnouncementState(storage);
    state.read.push(release.version);
    storage.setItem(NOTES_SEEN_KEY, JSON.stringify(state));
  } catch { /* remembered in memory by the app */ }
}
// Display order inside a release: NEW first, then improvements, then fixes; unknown kinds last.
const KIND_ORDER: readonly string[] = ['new', 'improvement', 'fix'];
const kindRank = (kind: string): number => { const rank = KIND_ORDER.indexOf(kind); return rank < 0 ? KIND_ORDER.length : rank; };
// Inside a kind: clip + text, then picture + text, then text only.
const mediaRank = ({ video, image, gallery }: Pick<ReleaseHighlight, 'video' | 'image' | 'gallery'>): number =>
  video ? 0 : image || gallery?.length ? 1 : 2;
// A stable sorted copy, so the written order holds among equals and the shipped data stays untouched.
export const highlightsByKind = <T extends Pick<ReleaseHighlight, 'kind'> & Partial<Pick<ReleaseHighlight, 'video' | 'image' | 'gallery'>>>(highlights: readonly T[]): T[] =>
  [...highlights].sort((a, b) => kindRank(a.kind) - kindRank(b.kind) || mediaRank(a) - mediaRank(b));
export const releaseText =(value: LocalizedText | LocalizedImage | null | undefined, locale: string): string =>
  typeof value === 'string' ? value : (value?.[locale as 'en' | 'zh-TW'] ?? value?.en ?? '');

// Render the current name in this historical highlight while preserving the reviewed release record.
export function releaseHighlightCopy(item: ReleaseHighlight, locale: string): { title: string; description: string } {
  const title = releaseText(item.title, locale), description = releaseText(item.description, locale);
  if (item.id !== 'roadster-redesign') return { title, description };
  const name = GARAGE_CARS_COPY[locale === 'zh-TW' ? 'zh-TW' : 'en']['car.roadster'];
  return {
    title: title.replace(/\bRoadster\b/g, name),
    description: locale === 'zh-TW' ? `${name}採用${description}` : description.replace(/\bRoadster\b/g, name),
  };
}

// Only relative paths to files bundled under public/: no remote URLs, no traversal.
const bundledPath = (value: LocalizedImage | undefined, locale: string, extensions: string): string | null => {
  const path = releaseText(value, locale);
  return typeof path === 'string' && new RegExp(`^(?!\\/)(?!.*\\.\\.)[a-zA-Z0-9][a-zA-Z0-9/_.-]*\\.(?:${extensions})$`).test(path) ? path : null;
};
export const releaseImage = (value: LocalizedImage | undefined, locale: string): string | null =>
  bundledPath(value, locale, 'png|jpe?g|webp|avif|gif|svg');

export function releaseHeroVideo(video: ReleaseVideo | null | undefined, locale: string, portrait: boolean):
  { src: string; poster: string; variant: keyof ReleaseVideo } | null {
  const variant = portrait ? 'mobile' : 'desktop';
  const src = bundledPath(video?.[variant]?.src, locale, 'mp4|webm');
  const poster = releaseImage(video?.[variant]?.poster, locale);
  return src && poster ? { src, poster, variant } : null;
}
