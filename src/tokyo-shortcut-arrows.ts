import { TOKYO_SHORTCUTS } from './tokyo-shortcuts.ts';

export const TOKYO_SHORTCUT_ARROWS = TOKYO_SHORTCUTS.flatMap(branch => [
  { cell: 'straight', at: branch.to - 117, width: 1.5, length: 5.4, branch, lateral: 0, yaw: 0, area: 'shortcut' },
  // The right-turning tip belongs on the open taper, where the decks are close enough to merge.
  { cell: 'merge', at: branch.to - (branch.id === 'A' ? 56 : 42), width: 1.65, length: 5.5, branch, lateral: 0, yaw: 0, area: 'shortcut' },
] as const);
