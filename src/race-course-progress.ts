import { setTextIfChanged } from './hud-dom.ts';

/** The landscape shelf and distance caption show the same simulated course.
 * Outside the selected dock we only update the original caption. */
export function createCourseDistanceHud(distance: HTMLElement, length: HTMLElement, map: HTMLElement) {
  const shelf = map.parentElement?.querySelector('#landscape-race-progress');
  const meter = shelf?.querySelector('progress');
  const percent = shelf?.querySelector('output');

  return (current: number, total: number, endless: boolean): void => {
    setTextIfChanged(distance, (current / 1000).toFixed(2));
    setTextIfChanged(length, endless ? '∞' : (total / 1000).toFixed(2));
    if (!meter || !percent || map.dataset.referenceDock !== 'left' || endless || total <= 0) return;
    const value = Math.min(100, Math.max(0, Math.round(current / total * 100)));
    if (meter.value !== value) meter.value = value;
    setTextIfChanged(percent, `${value}%`);
  };
}
