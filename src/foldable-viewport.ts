import type { PerspectiveCamera } from 'three';
import { viewportFoldableLayout, type FoldableLayout, type FoldableRect } from './foldable-layout.ts';

let layout: FoldableLayout | null = null;
export const currentFoldableLayout = (): FoldableLayout | null => layout;

// Home uses the other pane for configuration. Critical HUD and dialogs use this pane.
export const foldScenePane = (fold: FoldableLayout): FoldableRect => fold.segments[fold.axis === 'vertical' ? 1 : 0];

// Shift the optical centre away from the hinge with the full frustum and aspect intact.
export function updateFoldableProjection(
  camera: PerspectiveCamera, fold: FoldableLayout | null, showcase: boolean, portraitLobby = false, portraitShift = .18,
): void {
  const left = fold?.axis === 'vertical' && !showcase ? -0.18 * camera.aspect : 0;
  // The classic portrait showcase lifts the car above the setup dock. Framed showcases keep their own compositions.
  const top = fold?.axis === 'horizontal' ? 0.20 : !fold && portraitLobby && camera.aspect < .75 ? portraitShift : 0;
  if (left || top) {
    if (camera.view?.offsetX !== left || camera.view.offsetY !== top || camera.view.width !== camera.aspect || camera.view.height !== 1 || !camera.view.enabled)
      camera.setViewOffset(camera.aspect, 1, left, top, camera.aspect, 1);
  } else if (camera.view?.enabled) camera.clearViewOffset();
}

export function refreshFoldableViewport(): boolean {
  const next = viewportFoldableLayout(window);
  if (JSON.stringify(next) === JSON.stringify(layout)) return false;
  layout = next;
  const body = document.body;
  const axis = next?.axis;
  if (axis) body.dataset.foldAxis = axis;
  else delete body.dataset.foldAxis;
  const first = next?.segments[0];
  const second = next?.segments[1];
  const scene = next && foldScenePane(next);
  const home = next?.segments[axis === 'vertical' ? 0 : 1];
  const vars = {
    '--fold-pane-left-end': axis === 'vertical' && first ? first.left + first.width : null,
    '--fold-pane-right-start': axis === 'vertical' ? second?.left : null,
    '--fold-pane-top-end': axis === 'horizontal' && first ? first.top + first.height : null,
    '--fold-pane-bottom-start': axis === 'horizontal' ? second?.top : null,
    '--fold-scene-left': scene?.left, '--fold-scene-top': scene?.top,
    '--fold-scene-width': scene?.width, '--fold-scene-height': scene?.height,
    '--fold-home-left': home?.left, '--fold-home-top': home?.top,
    '--fold-home-width': home?.width, '--fold-home-height': home?.height,
  };
  for (const [name, value] of Object.entries(vars)) {
    if (value == null) body.style.removeProperty(name);
    else body.style.setProperty(name, `${value}px`);
  }
  return true;
}

/** Observe native CSS segment geometry changes even when segment count and screen size stay put. */
export function watchNativeFoldableGeometry(ranges: readonly MediaQueryList[], onChange: () => void): void {
  if (typeof ResizeObserver === 'undefined' || !('viewport' in window)) return;
  let probes: HTMLElement[] = [];
  let observer: ResizeObserver | null = null;
  const stop = (): void => {
    observer?.disconnect();
    observer = null;
    for (const probe of probes) probe.remove();
    probes = [];
  };
  const sync = (): void => {
    if (!ranges.some(range => range.matches)) { stop(); return; }
    if (observer) return;
    // These two size-only probes cover the first pane end and the second pane start on both axes.
    const dimensions = [
      ['viewport-segment-width 0 0', 'viewport-segment-height 0 0'],
      ['viewport-segment-left 1 0', 'viewport-segment-top 0 1'],
    ];
    const current = new ResizeObserver(() => {
      if (observer === current) onChange();
    });
    observer = current;
    probes = dimensions.map(([width, height]) => {
      const probe = document.createElement('span');
      probe.setAttribute('aria-hidden', 'true');
      probe.style.cssText = `position:fixed;inset:0 auto auto -10000px;visibility:hidden;pointer-events:none;contain:strict;width:env(${width},0px);height:env(${height},0px)`;
      document.body.append(probe);
      current.observe(probe);
      return probe;
    });
  };
  for (const range of ranges) range.addEventListener('change', sync);
  window.addEventListener('pagehide', stop);
  window.addEventListener('pageshow', sync);
  sync();
}
