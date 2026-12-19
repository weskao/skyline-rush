export interface GarageView {
  selected: string;
  status: string;
  canUndo: boolean;
  equipDisabled: boolean;
  equipLabel: string;
}
export interface GuideView {
  firstStart: boolean;
  steerMode: 'slide' | 'buttons' | 'tilt';
  selectedDevice: 'desktop' | 'mobile' | 'items';
  practiceKey: string;
  practiceText: string;
}
export interface ReleaseTab {
  id: string;
  version: string;
  label: string;
  selected: boolean;
  latest: boolean;
  note: string;
  unread: boolean;
  unreadLabel: string;
}
// `source` is the bundled clip; `src` stays empty until the cached copy is ready, and `poster` is the still shown meanwhile.
// `controls` (reduced motion) keeps the hero on its poster with native controls instead of autoplaying.
export interface ReleaseClipView { src: string; source: string; poster: string; variant: 'desktop' | 'mobile'; controls: boolean }
export interface ReleaseEntry {
  kind: string;
  kindLabel: string;
  title: string;
  description: string;
  image: string;
  responsiveImages: Partial<Record<'desktop' | 'tablet' | 'landscape' | 'portrait' | 'tabletPortrait', string>> | null;
  zoomLabel: string;
  gallery?: { id: string; title: string; image: string; zoomLabel: string }[];
  // Replaces the picture slot with a poster and play button when set.
  video: ReleaseClipView | null;
  playLabel: string;
}
export interface ReleaseView {
  compact: boolean;
  openHidden: boolean;
  openHasUpdate: boolean;
  openOnStartup: boolean;
  tabs: ReleaseTab[];
  entries: ReleaseEntry[];
  panelLabel: string;
  version: string;
  date: string;
  heroSrc: string;
  // The hero clip, played inline while the notes are open; null falls back to heroSrc.
  heroVideo: ReleaseClipView | null;
  // Screen-reader names for the hero enlarge buttons and the enlarged view's close button and pause toggle.
  zoom: { image: string; video: string; close: string; pause: string; resume: string };
}
export interface TutorialCoachView {
  visible: boolean;
  firstStart: boolean;
  step: string;
  title: string;
  instruction: string;
  /** "Auto accelerator on · F2"; no F2 on touch. */
  autoStatus: string;
  completeActionsHidden: boolean;
  assistHidden: boolean;
  hintKeys: string;
  hintText: string;
  /** Non-empty only after the last lesson: the free-cruise celebration subtitle. */
  celebration: string;
  /** Direction of the practice target gate ('left' | 'right' | 'ahead'), '' when none is out. */
  guide: string;
  skipHidden: boolean;
  /** Live lesson toast text, '' when none; cueId re-keys its entrance animation when the cue changes. */
  cue: string;
  cueId: string;
  /** Desktop key chips for the cue's controls (current key map); empty on touch. */
  cueKeys: string[];
  /** Live countdown such as "0.6s", '' when the cue has none. */
  cueCount: string;
  /** Pass toast while a cleared lesson's praise is up: its title, '' otherwise. */
  passed: string;
  /** NITRO the cleared lesson paid, e.g. "+0.25 NITRO"; '' when none. */
  passedReward: string;
}
export interface ControlPanelsView {
  settingsOpen: boolean;
  section: 'driving' | 'display' | 'audio' | 'language';
  /** Keyboard remapping: desktop, or a touch device once a physical keyboard was used. */
  keyboardSettings: boolean;
}
