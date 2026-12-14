import { setTextIfChanged } from './hud-dom.ts';

/** The visible shelf and distance caption show the same simulated course.
 * Outside the supported layouts only the original caption changes. */
export function createCourseDistanceHud(distance: HTMLElement, length: HTMLElement, map: HTMLElement) {
  const shelf = map.parentElement?.querySelector('#landscape-race-progress');
  const meter = shelf?.querySelector('progress');
  const percent = shelf?.querySelector('output');
  const body = map.ownerDocument?.body;
  const portrait = map.ownerDocument?.defaultView?.matchMedia(
    '(pointer: coarse) and (min-width: 360px) and (max-width: 480px) and (min-height: 800px) and (orientation: portrait) and (forced-colors: none)',
  );

  return (current: number, total: number, endless: boolean): void => {
    setTextIfChanged(distance, (current / 1000).toFixed(2));
    setTextIfChanged(length, endless ? '∞' : (total / 1000).toFixed(2));
    if (!meter || !percent || endless || total <= 0) return;
    const portraitVisible = portrait?.matches && body?.dataset.phase === 'racing' && body.dataset.raceMode === 'classic' &&
      !body.matches('[data-tutorial], [data-fold-axis], [data-hud-map-visible="false"], .layout-editing');
    if (map.dataset.referenceDock !== 'right' && !portraitVisible) return;
    const value = Math.min(100, Math.max(0, Math.round(current / total * 100)));
    if (meter.value !== value) meter.value = value;
    setTextIfChanged(percent, `${value}%`);
  };
}
