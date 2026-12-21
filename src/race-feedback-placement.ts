import { currentFoldableLayout, foldScenePane } from './foldable-viewport.ts';
import type { FoldableRect } from './foldable-layout.ts';
/** Event-driven peripheral HUD slots; the frame loop never measures rectangles. */
export interface FeedbackRect { left: number; top: number; right: number; bottom: number }
interface Size { width: number; height: number }
interface Insets { left?: number; right?: number; top?: number; bottom?: number }
/** `sky`: as a last resort, also try the band above the road between top-HUD blocks (portrait edges can all be HUD). */
/** `align`: a column the HUD already uses (the rank stack's left edge) counts as a preferred column (no side penalty); `gap`: clearance to every other block (default 3 px). */
interface Options { preferred?: 'left' | 'right'; targetY?: number; insets?: Insets; sky?: boolean; segments?: readonly FoldableRect[]; road?: FeedbackRect; onlySide?: 'left' | 'right'; maxBottom?: number; align?: number; gap?: number }
const overlap = (a: FeedbackRect, b: FeedbackRect, gap = 3): boolean =>
  a.left < b.right + gap && a.right > b.left - gap && a.top < b.bottom + gap && a.bottom > b.top - gap;

export function pickPeripheralSlot(viewport: Size, size: Size, obstacles: FeedbackRect[], options: Options = {}): { left: number; top: number } | null {
  const insets = options.insets ?? {};
  const left = Math.max(8, insets.left ?? 0) + 4;
  const right = viewport.width - Math.max(8, insets.right ?? 0) - size.width - 4;
  const minY = Math.max(8, insets.top ?? 0) + 4;
  const maxY = viewport.height - Math.max(8, insets.bottom ?? 0) - size.height - 4;
  if (left > right || minY > maxY) return null;
  const road = options.road ?? { left: viewport.width * .325, right: viewport.width * .675,
    top: viewport.height * .2, bottom: viewport.height * .72 };
  const target = Math.max(minY, Math.min(maxY, options.targetY ?? viewport.height * .43));
  let best = null as { left: number; top: number; score: number } | null; // `as`: scan() assigns it, so no null narrowing
  const scan = (columns: number[], maxBottom = options.maxBottom ?? Infinity): void => {
    for (const x of columns) {
      const side = x + size.width / 2 < viewport.width / 2 ? 'left' : 'right';
      if (options.onlySide && side !== options.onlySide) continue;
      for (let y = minY; y <= maxY && y + size.height <= maxBottom; y += 4) {
        const rect = { left: x, top: y, right: x + size.width, bottom: y + size.height };
        if (options.segments && !options.segments.some(pane => rect.left >= pane.left + 4 && rect.top >= pane.top + 4 &&
          rect.right <= pane.left + pane.width - 4 && rect.bottom <= pane.top + pane.height - 4)) continue;
        if (overlap(rect, road, 2) || obstacles.some(block => overlap(rect, block, options.gap))) continue;
        const score = Math.abs(y - target) + (side === (options.preferred ?? 'left') || x === options.align ? 0 : 40);
        if (!best || score < best.score) best = { left: x, top: y, score };
      }
    }
  };
  const paneEdges = options.segments?.flatMap(pane => [pane.left + 4, pane.left + pane.width - size.width - 4])
    .filter(x => x >= left && x <= right) ?? [];
  scan([...(options.align !== undefined && options.align >= left && options.align <= right ? [options.align] : []), left, right, ...paneEdges]);
  // Edge widgets fill both edge columns (short landscape): try the gaps beside them, never a central fallback.
  const gaps = obstacles.flatMap(block => [block.right + 4, block.left - 4 - size.width]).filter(x => x > left && x < right);
  if (!best) scan(gaps.filter(x => x + size.width <= road.left - 2 || x >= road.right + 2));
  if (!best && options.sky) scan(gaps, Math.min(options.maxBottom ?? Infinity, road.top - 2));
  return best && { left: best.left, top: best.top };
}

/** Move only the gauge, never a saved button. Prefer vertical clearance; when
 * the rail is packed vertically, try the closest column within the same pane. */
export function gaugeLaneOffset(gauge: FeedbackRect, controls: FeedbackRect[], obstacles: FeedbackRect[], lane: FeedbackRect): { x: number; y: number } {
  const idle = { x: 0, y: 0 };
  if (!controls.some(control => overlap(gauge, control))) return idle;
  const occupied = [...controls, ...obstacles];
  const fits = (x: number, y: number) => {
    const candidate = { left: gauge.left + x, right: gauge.right + x, top: gauge.top + y, bottom: gauge.bottom + y };
    return candidate.left >= lane.left && candidate.right <= lane.right &&
      candidate.top >= lane.top && candidate.bottom <= lane.bottom &&
      !occupied.some(obstacle => overlap(candidate, obstacle));
  };
  const vertical = (x: number): { x: number; y: number } | null => {
    if (gauge.left + x < lane.left || gauge.right + x > lane.right) return null;
    if (fits(x, 0)) return { x, y: 0 };
    for (let delta = 4; delta <= 152; delta += 4) for (const y of [-delta, delta]) {
      if (fits(x, y)) return { x, y };
    }
    return null;
  };
  const aligned = vertical(0);
  if (aligned) return aligned;
  let best = null as { x: number; y: number } | null;
  let bestCost = Infinity;
  for (let delta = 4; delta <= 112 && delta <= bestCost; delta += 4) for (const x of [delta, -delta]) {
    const candidate = vertical(x);
    if (!candidate) continue;
    const cost = delta + Math.abs(candidate.y);
    if (cost < bestCost) { best = candidate; bestCost = cost; }
  }
  return best ?? idle; // Keep the player's geometry when the complete same-side lane is occupied.
}

const SELECTORS = '.brand, .toolbar, .airflow-hud, .race-progress, #landscape-race-progress, .mode-indicator, .position-stat, #race-clock, .speedometer, .flight-telemetry, #nitro-status, .leaderboard, .race-route-map, .impact-report, #touch-controls [data-control], .touch-pad, #tutorial-coach';
const visible = (el: HTMLElement): boolean => !el.hidden && !!el.getClientRects().length &&
  !(el.id === 'airflow-hud' && el.getAttribute('aria-hidden') === 'true') &&
  getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden';
// The countdown hides the telemetry footer (speed, mode chip, flight stats) with visibility only; the mode chip keeps clear of it for GO.
const reserved = (el: HTMLElement): boolean => visible(el) || (!el.hidden && !!el.getClientRects().length && !!el.closest('.telemetry'));
const rect = (box: DOMRect): FeedbackRect => ({ left: box.left, right: box.right, top: box.top, bottom: box.bottom });

/** `mode` (ROAD/FLIGHT chip) and `impact` (collision chip) dock at an edge too; both have a fixed CSS size, so text updates never re-place them. */
export function createRoadSafeFeedback(chip: HTMLElement, warning: HTMLElement, impact?: HTMLElement, mode?: HTMLElement) {
  const blocks = [...document.querySelectorAll<HTMLElement>(SELECTORS)];
  const routeMap = blocks.find(el => el.id === 'race-route-map');
  const speed = blocks.find(el => el.id === 'live-speedometer');
  const clock = blocks.find(el => el.id === 'race-clock');
  const toast = document.getElementById('game-toast');
  const landscapeMap = matchMedia([
    '(pointer: coarse) and (min-width: 800px) and (min-height: 385px) and (max-height: 500px) and (orientation: landscape) and (forced-colors: none)',
    '(pointer: coarse) and (min-width: 1000px) and (max-width: 1400px) and (min-height: 700px) and (orientation: landscape) and (forced-colors: none)',
  ].join(', '));
  const yielding = blocks.filter(el => el.matches('.leaderboard'));
  const controls = blocks.filter(el => el.matches('#touch-controls [data-control], .touch-pad'));
  // POSITION widens for 1.2 s on every place change (its ↑/↓ arrow): measure it with the arrow shown, so a chip docked beside it stays clear.
  const placeArrow = document.getElementById('position-change');
  const countdown = document.getElementById('countdown');
  const box = (el: HTMLElement): FeedbackRect => {
    if (!placeArrow?.hidden || !el.contains(placeArrow)) return rect(el.getBoundingClientRect());
    const text = placeArrow.textContent;
    Object.assign(placeArrow, { hidden: false, textContent: '↓' });
    try { return rect(el.getBoundingClientRect()); } finally { Object.assign(placeArrow, { hidden: true, textContent: text }); }
  };
  // Desktop board: the flight chip sits in the rank stack's column with 8 px of air, not wedged 3 px under it at the screen edge.
  const finePointer = matchMedia('(pointer: fine)');
  const rank = blocks.find(el => el.matches('.position-stat'));
  const deskAlign = (): Pick<Options, 'align' | 'gap'> => rank && visible(rank) ? { align: rank.getBoundingClientRect().left, gap: 8 } : {};
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
  document.body.append(probe);
  chip.dataset.peripheral = 'true';
  warning.dataset.peripheral = 'true';
  for (const el of [impact, mode]) if (el) el.dataset.peripheral = 'true';
  let placing = false;
  const refresh = (): void => {
    if (placing) return;
    if (!document.body.dataset.phase || document.body.dataset.phase === 'ready') {
      if (routeMap) delete routeMap.dataset.referenceDock;
      speed?.style.removeProperty('--custom-speed-shift-x');
      speed?.style.removeProperty('--custom-speed-shift-y');
      return;
    }
    placing = true;
    try {
      const safe = getComputedStyle(probe);
      const insets = { top: parseFloat(safe.paddingTop) || 0, right: parseFloat(safe.paddingRight) || 0,
        bottom: parseFloat(safe.paddingBottom) || 0, left: parseFloat(safe.paddingLeft) || 0 };
      const viewport = { width: innerWidth, height: innerHeight };
      // A touch control the player placed (Controls panel hand/size/layout) wins: the leaderboard yields rather than sit under a thumb.
      for (const el of yielding) {
        el.style.visibility = '';
        const area = visible(el) ? rect(el.getBoundingClientRect()) : null;
        if (area && controls.some(control => visible(control) && overlap(area, rect(control.getBoundingClientRect())))) el.style.visibility = 'hidden';
      }
      const fold = currentFoldableLayout();
      const scene = fold && foldScenePane(fold);
      const road = scene ? { left: scene.left + scene.width * .325, right: scene.left + scene.width * .675,
        top: scene.top + scene.height * .2, bottom: scene.top + scene.height * .72 } : undefined;
      if (speed) {
        const active = document.body.matches(':is([data-phase="racing"], [data-phase="countdown"]):not(.layout-editing)');
        const custom = active && controls.some(el => el.classList.contains('is-positioned'));
        let shift = { x: 0, y: 0 };
        if (custom && reserved(speed)) {
          const x = parseFloat(speed.style.getPropertyValue('--custom-speed-shift-x')) || 0;
          const y = parseFloat(speed.style.getPropertyValue('--custom-speed-shift-y')) || 0;
          const adjusted = box(speed);
          const gauge = { left: adjusted.left - x, right: adjusted.right - x, top: adjusted.top - y, bottom: adjusted.bottom - y };
          const pane = fold?.segments.find(segment => gauge.left >= segment.left && gauge.right <= segment.left + segment.width &&
            (gauge.top + gauge.bottom) / 2 >= segment.top && (gauge.top + gauge.bottom) / 2 <= segment.top + segment.height);
          const leftSide = (gauge.left + gauge.right) / 2 <= viewport.width / 2;
          const lane = {
            left: Math.max((insets.left ?? 0) + 8, pane ? pane.left + 8 : 0, leftSide ? 0 : viewport.width / 2 + 8),
            right: Math.min(viewport.width - (insets.right ?? 0) - 8, pane ? pane.left + pane.width - 8 : viewport.width,
              leftSide ? viewport.width / 2 - 8 : viewport.width),
            top: Math.max((insets.top ?? 0) + 8, pane ? pane.top + 8 : 0),
            bottom: Math.min(viewport.height - (insets.bottom ?? 0) - 8, pane ? pane.top + pane.height - 8 : viewport.height) };
          // Reserve the other stable HUD instruments and all visible buttons, not
          // the slide zone (it occupies the entire lower steering quadrant).
          const buttons = controls.filter(el => el.matches('button') && visible(el)).map(box);
          const stable = blocks.filter(el => el !== speed && el !== routeMap &&
            (!el.matches('#touch-controls [data-control], .touch-pad, [data-peripheral]')) && reserved(el)).map(box);
          if (routeMap && visible(routeMap)) stable.push(box(routeMap));
          shift = gaugeLaneOffset(gauge, buttons, stable, lane);
        }
        for (const axis of ['x', 'y'] as const) {
          const property = `--custom-speed-shift-${axis}`, value = shift[axis] ? `${shift[axis]}px` : '';
          if (speed.style.getPropertyValue(property) === value) continue;
          if (value) speed.style.setProperty(property, value);
          else speed.style.removeProperty(property);
        }
      }
      const obstacles = blocks.filter(el => el !== impact && el !== mode && el !== routeMap && el !== clock && visible(el)).map(box);
      const priority = fold && countdown && visible(countdown) ? [box(countdown)] : [];
      if (toast?.firstElementChild && visible(toast)) {
        const area = box(toast);
        // The pill enters 8 px above the popover's fixed position in GameToast.vue.
        priority.push({ ...area, top: area.top - 8 });
      }
      obstacles.push(...priority);
      // Roomy landscape retains the composing shelf and the gauge stack, but the
      // map itself stays in the predictable upper-right toolbar-side dock.
      if (routeMap) {
        const body = document.body;
        const colorCockpit = safe.getPropertyValue('--color-landscape-cockpit').trim() === '1';
        // The countdown hides the map's paint while its dock still anchors the HUD.
        const mapOccupiesDock = visible(routeMap) || (body.hasAttribute('data-race-prestart') && !routeMap.hidden && routeMap.getClientRects().length > 0);
        const useLandscapeDock = landscapeMap.matches && !colorCockpit && !fold &&
          (body.dataset.phase === 'countdown' || body.dataset.phase === 'racing') &&
          !body.matches('[data-tutorial], [data-hud-map-visible="false"], .layout-editing') &&
          body.dataset.raceMode === 'classic' && mapOccupiesDock;
        if (useLandscapeDock) {
          if (routeMap.dataset.referenceDock !== 'right') routeMap.dataset.referenceDock = 'right';
        } else if (routeMap.dataset.referenceDock) delete routeMap.dataset.referenceDock;
        if (visible(routeMap)) {
          const liveMap = box(routeMap);
          obstacles.push(liveMap);
          if (useLandscapeDock) priority.push(liveMap);
        }
      }
      const place = (el: HTMLElement, preferred: 'left' | 'right', targetY: number, extra: FeedbackRect[] = [], sky = false, spacing: Pick<Options, 'align' | 'gap'> = {}): FeedbackRect | null => {
        if (el.hidden || !el.textContent?.trim()) return null;
        el.style.visibility = '';
        el.dataset.compact = 'false';
        let size = el.getBoundingClientRect();
        let slot = pickPeripheralSlot(viewport, size, [...obstacles, ...extra], { preferred, targetY, insets, sky, road, segments: fold?.segments, ...spacing });
        if (!slot) {
          el.dataset.compact = 'true';
          size = el.getBoundingClientRect();
          slot = pickPeripheralSlot(viewport, size, [...obstacles, ...extra], { preferred, targetY, insets, sky, road, segments: fold?.segments, ...spacing });
        }
        if (!slot && (el === warning || el === mode)) {
          // Warnings and the flight state still appear when every HUD-safe strip is occupied.
          slot = pickPeripheralSlot(viewport, size, priority, { preferred, targetY, insets, sky: true, road, segments: fold?.segments });
        }
        if (!slot) {
          // Decorative rewards yield rather than cover the road.
          el.style.visibility = 'hidden';
          return null;
        }
        el.style.left = `${slot.left}px`;
        el.style.top = `${slot.top}px`;
        el.style.right = 'auto';
        el.style.margin = '0';
        return { left: slot.left, top: slot.top, right: slot.left + size.width, bottom: slot.top + size.height };
      };
      if (clock && visible(clock)) {
        const liveClock = box(clock);
        obstacles.push(liveClock);
        if (routeMap?.dataset.referenceDock) priority.push(liveClock);
      }
      const fuel = document.querySelector<HTMLElement>('.fuel-stat');
      const nitro = document.getElementById('nitro-status');
      const score = document.getElementById('style-score');
      // Persistent mode chip first (beside the flight stats), then transient chips around it.
      const flight = document.querySelector<HTMLElement>('.flight-telemetry');
      // Placed during the countdown too, so GO reveals the chip in a clear slot rather than at its CSS default.
      const hiddenTelemetry = blocks.filter(el => el !== mode && !visible(el) && reserved(el)).map(el => rect(el.getBoundingClientRect()));
      // Reserve warnings before the flight chip and decorative callouts.
      const warningBox = place(warning, 'right', (fuel?.getBoundingClientRect().top ?? viewport.height * .55) - 35);
      if (warningBox) { obstacles.push(warningBox); priority.push(warningBox); }
      const modeBox = mode && reserved(mode) ? place(mode, 'right', (flight && reserved(flight) ? flight.getBoundingClientRect().top : viewport.height * .6) - 40, hiddenTelemetry, false, finePointer.matches ? deskAlign() : {}) : null;
      if (modeBox) obstacles.push(modeBox);
      // The collision chip never shares the screen with a callout or warning.
      const impactBox = impact && !impact.hidden ? place(impact, 'left', viewport.height * .43, [], true) : null;
      const nitroReward = chip.dataset.kind === 'nitro' || chip.dataset.kind === 'refill';
      // A callout raised while the collision chip is still up (its wait can be cut short) keeps off it too.
      place(chip, nitroReward ? 'right' : 'left', ((nitroReward ? nitro : score)?.getBoundingClientRect().top ?? viewport.height * .43) + 10,
        impactBox ? [impactBox] : [], true);
    } finally { placing = false; }
  };
  const layoutBlocks = blocks.filter(el => el.matches('.race-progress, .leaderboard, .race-route-map, .mode-indicator, .flight-telemetry'));
  if (toast) layoutBlocks.push(toast);
  observeRaceFeedbackLayout(refresh, layoutBlocks, controls);
  return { refresh };
}

/** Keep a single phase watcher for the app lifetime; watch geometry only while the race HUD is in use. */
export function observeRaceFeedbackLayout(refresh: () => void, blocks: readonly HTMLElement[], controls: readonly HTMLElement[]): void {
  let active = false;
  const geometry = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(refresh);
  const changes = new MutationObserver(refresh);
  const watch = (id: string, attributeFilter: string[]): void => {
    const el = document.getElementById(id);
    if (el) changes.observe(el, { attributes: true, attributeFilter });
  };
  const sync = (): void => {
    const phase = document.body.dataset.phase;
    const next = !!phase && phase !== 'ready';
    if (next !== active) {
      active = next;
      if (active) {
        window.addEventListener('resize', refresh, { passive: true });
        window.addEventListener('foldablelayoutchange', refresh);
        for (const block of blocks) geometry?.observe(block);
        changes.observe(document.body, { attributes: true, attributeFilter: ['data-hud-mode', 'data-fold-axis', 'data-hud-map-visible'] });
        watch('touch-controls', ['data-steer-mode', 'data-fold-axis', 'data-hand', 'data-size']);
        for (const el of controls) changes.observe(el, { attributes: true, attributeFilter: ['style'] });
        watch('countdown', ['hidden']);
        watch('airflow-hud', ['aria-hidden']);
      } else {
        window.removeEventListener('resize', refresh);
        window.removeEventListener('foldablelayoutchange', refresh);
        geometry?.disconnect();
        changes.disconnect();
      }
    }
    refresh();
  };
  new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['data-phase'] });
  sync();
}
