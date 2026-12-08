// Use the same case matrix to capture, compare, and assemble evidence for each revision.
export const evidenceViewports = [
  { width: 1440, height: 900 }, { width: 1920, height: 1080 },
  { width: 390, height: 844 }, { width: 320, height: 568 },
  { width: 844, height: 390 }, { width: 820, height: 1180 },
];
export const evidenceLocales = ['en', 'zh-TW'];
export const evidenceSurfaces = [
  'home', 'modes', 'tracks', 'garage', 'studio', 'race', 'countdown', 'flight',
  'pause', 'results', 'results-ordinary', 'settings',
];

export const modeGalleryGeometrySelectors = [
  '#lobby-mode-options',
  '#lobby-mode-options button[data-race-mode="classic"]',
  '#lobby-mode-options button[data-race-mode="custom"]',
];
