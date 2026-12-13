import { createMotion } from './motion.ts';

export const calmMenuMotion = () => document.body.classList.contains('vfx-comfort') ||
  document.body.dataset.vfxEnabled === 'false' ||
  matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)').matches;

export function menuReturnVector({ surface, compact, calm }: {
  surface: 'mode' | 'track'; compact: boolean; calm: boolean;
}): Keyframe {
  if (calm) return { opacity: 0 };
  return { opacity: 0, translate: compact ? '0 8px' : surface === 'track' ? '18px 0' : '-16px 0' };
}

/** Compact panes take the short vertical move; the entrance in menu-motion.css uses the same query. */
export const COMPACT_MENU_QUERY = '(max-width: 900px), (max-height: 500px)';
export function menuReturnFrames(screen: Element): Keyframe[] {
  const style = getComputedStyle(screen);
  const surface = screen.id === 'lobby-mode-options' ? 'mode' : 'track';
  const compact = Boolean(document.body.dataset.foldAxis) || matchMedia(COMPACT_MENU_QUERY).matches;
  const calm = calmMenuMotion();
  return [{ opacity: style.opacity, ...(calm ? {} : { translate: style.translate }) }, menuReturnVector({ surface, compact, calm })];
}
export const menuReturnOptions = () => createMotion(calmMenuMotion).motionOptions('fast');
