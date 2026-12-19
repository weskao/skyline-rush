/** Keep the set-off and landing gentle without letting a distant track take seconds to reach. */
export function trackGlideDuration(distance: number): number {
  return Math.min(430, Math.max(190, 160 + Math.sqrt(Math.abs(distance)) * 8));
}
export function trackGlideProgress(t: number): number {
  const p = Math.min(1, Math.max(0, t));
  return p * p * (3 - 2 * p);
}

type TrackAnchor = 'center' | 'nearest' | 'first' | 'last';
const clamp = (value: number, max: number): number => Math.max(0, Math.min(max, value));

/**
 * Scroll offset that centers an item of `length` starting at `start` in a
 * scrollport of `viewport`, clamped to `[0, max]` so an item near either end
 * rests against that end instead of leaving empty space.
 */
export function centeredScrollOffset(start: number, length: number, viewport: number, max: number): number {
  return Math.round(clamp(start + (length - viewport) / 2, Math.max(0, max)));
}

/** One scroll owner for staged posters, keyboard focus and browse arrows. */
export function setupTrackGalleryFocus(dialog: HTMLDialogElement, list: HTMLElement, wide: MediaQueryList) {
  const desktop = window.matchMedia('(min-width: 761px) and (min-height: 501px) and (hover: hover) and (pointer: fine)');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const contrast = window.matchMedia('(forced-colors: active)');
  let expanded: HTMLElement | null = null;
  let frameId = 0;
  type Motion = {
    horizontal: boolean;
    target: (position: number) => number;
    destination: number;
    elapsed: number;
    duration: number;
    minimum: number;
    lastFrame: number;
    position: number;
    followWidth: boolean;
    centerShell: HTMLElement | null;
    origin: number;
    settledCenter: number | null | undefined;
  };
  let motion: Motion | null = null;
  const resizing = new Set<HTMLElement>();

  const offset = (horizontal: boolean) => horizontal ? list.scrollLeft : list.scrollTop;
  const size = (horizontal: boolean) => horizontal ? list.clientWidth : list.clientHeight;
  const extent = (horizontal: boolean) => (horizontal ? list.scrollWidth : list.scrollHeight) - size(horizontal);
  const setOffset = (horizontal: boolean, value: number) => list.scrollTo({
    [horizontal ? 'left' : 'top']: value, behavior: 'instant',
  });
  const canMove = () => dialog.open && !list.inert && !dialog.hasAttribute('data-menu-leaving') &&
    !document.body.hasAttribute('data-fold-axis');
  const calm = () => reduced.matches || contrast.matches || document.body.dataset.vfxEnabled === 'false' ||
    document.body.classList.contains('vfx-comfort');

  function stop(): void {
    if (frameId) window.cancelAnimationFrame(frameId);
    frameId = 0;
    motion = null;
    list.removeAttribute('data-track-gliding');
  }
  function clear(): void {
    stop();
    expanded?.removeAttribute('data-track-expanded');
    expanded = null;
    resizing.clear();
  }
  function expand(card: HTMLButtonElement, mouseOrKeyboard: boolean): boolean {
    const canWiden = mouseOrKeyboard && wide.matches && desktop.matches && !document.body.hasAttribute('data-fold-axis');
    const shell = card.parentElement;
    const layout = canWiden ? 'wide' : 'compact';
    if (!shell || (shell === expanded && shell.dataset.trackExpanded === layout)) return false;
    expanded?.removeAttribute('data-track-expanded');
    expanded = shell;
    shell.dataset.trackExpanded = layout;
    return canWiden;
  }

  // Native wheel, touch and scrollbar interaction take control without any later recentering.
  for (const event of ['pointerdown', 'wheel']) list.addEventListener(event, stop, { passive: true });
  for (const query of [reduced, contrast, desktop, wide]) query.addEventListener('change', stop);
  window.addEventListener('resize', stop, { passive: true });

  // Only actual CSS width transitions can move a previously measured anchor.
  // Track their events rather than scanning every card's animations on the hot path.
  for (const name of ['transitionrun', 'transitionend', 'transitioncancel'] as const) {
    list.addEventListener(name, event => {
      const shell = event.target as HTMLElement;
      if (shell.parentElement !== list || !['inline-size', 'width'].includes(event.propertyName)) return;
      if (name === 'transitionrun') resizing.add(shell);
      else resizing.delete(shell);
      if (motion) {
        motion.followWidth = true;
        motion.settledCenter = undefined;
      }
    });
  }

  // A shrinking old poster can pull the new center back after its own
  // expansion is done. Read the endpoints of only active width transitions
  // once per layout change; don't chase an overshoot or scan every poster.
  function projectCenter(shell: HTMLElement): { position: number; remaining: number } | null {
    if (typeof CSSTransition !== 'function') return null;
    const viewport = size(true);
    let center = shell.offsetLeft + (shell.offsetWidth - viewport) / 2;
    let max = list.scrollWidth - viewport, remaining = 0;
    for (const item of resizing) {
      if (item.hidden) continue;
      const width = item.getAnimations().find(a => a instanceof CSSTransition &&
        (a.transitionProperty === 'inline-size' || a.transitionProperty === 'width'));
      const effect = width?.effect as KeyframeEffect | null;
      const key = effect?.getKeyframes().at(-1);
      const end = Number.parseFloat(String(key?.inlineSize ?? key?.width));
      if (!Number.isFinite(end)) return null;
      const currentTime = width?.currentTime;
      const endTime = effect?.getComputedTiming().endTime;
      if (typeof endTime === 'number' && Number.isFinite(endTime) && typeof currentTime === 'number') {
        remaining = Math.max(remaining, endTime - currentTime);
      }
      const delta = end - item.offsetWidth;
      max += delta;
      if (item === shell) center += delta / 2;
      else if (item.compareDocumentPosition(shell) & Node.DOCUMENT_POSITION_FOLLOWING) center += delta;
    }
    return { position: clamp(center, max), remaining };
  }

  function boundedCenter(motion: Motion, live: number, current: number): number {
    const end = motion.settledCenter;
    if (end == null) return live;
    // Leave a pixel for rounding differences between shell and scroll extent.
    // Follow the live center, but stay on the approaching side of the final one.
    if (end > motion.origin) return Math.min(Math.max(motion.origin, end - 1), Math.max(current, live));
    if (end < motion.origin) return Math.max(Math.min(motion.origin, end + 1), Math.min(current, live));
    return motion.origin;
  }

  function tick(now: number): void {
    frameId = 0;
    const active = motion;
    if (!active || !canMove() || wide.matches !== active.horizontal) { stop(); return; }
    if (active.centerShell && resizing.size && active.settledCenter === undefined) {
      const settled = projectCenter(active.centerShell);
      active.settledCenter = settled?.position ?? null;
      // Spread the glide over the slower transition, rather than arriving
      // early and sitting almost centered while the previous poster shrinks.
      if (settled) active.duration = Math.max(active.duration, active.elapsed + settled.remaining);
    }
    const progress = trackGlideProgress(active.elapsed / active.duration);
    // Don't pay back a dropped browser frame with one big visible jump.
    const dt = Math.min(32, Math.max(0, now - active.lastFrame));
    active.elapsed += dt;
    active.lastFrame = now;
    const rendered = offset(active.horizontal);
    // Retain fractional progress unless the browser clamped the requested position.
    const current = Math.abs(active.position - rendered) > .75 ? rendered : active.position;
    const target = active.followWidth ? active.target(rendered) : active.destination;
    const next = trackGlideProgress(active.elapsed / active.duration);
    const widthInFlight = active.followWidth && resizing.size > 0;
    if (next === 1 && !widthInFlight && (Math.abs(target - current) <= 2 || active.elapsed >= active.duration + 180)) {
      setOffset(active.horizontal, target);
      stop();
      return;
    }
    // A late width change gets a short eased tail; never hard-snap to a moving card.
    const share = progress < 1 && next < 1 ? (next - progress) / (1 - progress)
      : 1 - Math.exp(-dt / 44);
    const goal = widthInFlight ? boundedCenter(active, target, current) : target;
    active.position = current + (goal - current) * share;
    if (Math.round(active.position) !== rendered) setOffset(active.horizontal, active.position);
    frameId = window.requestAnimationFrame(tick);
  }
  function move(horizontal: boolean, target: (position: number) => number, animate: boolean,
    minimum = 0, followWidth = false, centerShell: HTMLElement | null = null): void {
    const position = offset(horizontal);
    const destination = target(position);
    const distance = destination - position;
    if (!animate || calm()) {
      stop();
      setOffset(horizontal, destination);
      return;
    }
    const previous = motion?.horizontal === horizontal ? motion : null;
    const floor = Math.max(minimum, previous?.minimum ?? 0);
    if (!floor && Math.abs(distance) <= 1 && !resizing.size) { stop(); return; }
    const duration = Math.max(floor, trackGlideDuration(distance));
    // Keep easing through repeated keys, but give a late retarget enough runway.
    const elapsed = Math.min(previous?.elapsed ?? 0, duration * .35);
    motion = {
      horizontal, target, destination, duration: Math.max(duration, minimum + elapsed), minimum: floor,
      lastFrame: previous?.lastFrame ?? performance.now(), position, elapsed, followWidth,
      centerShell, origin: position, settledCenter: undefined,
    };
    list.setAttribute('data-track-gliding', '');
    if (!frameId) frameId = window.requestAnimationFrame(tick);
  }

  function reveal(card: HTMLButtonElement, anchor: TrackAnchor, animate = true, expanding = false, focus = true): boolean {
    const shell = card.parentElement;
    if ((focus && !desktop.matches) || !canMove() || !shell || shell.hidden) return false;
    if (focus) card.focus({ preventScroll: true });
    const horizontal = wide.matches;
    const target = (current: number) => {
      const viewport = size(horizontal);
      const max = (horizontal ? list.scrollWidth : list.scrollHeight) - viewport;
      if (anchor === 'first') return 0;
      if (anchor === 'last') return Math.max(0, max);
      // The shelf is the shell's offset parent; layout pixels are unaffected
      // by the chooser's entrance transform and need no viewport rect reads.
      const start = (horizontal ? shell.offsetLeft : shell.offsetTop) - current;
      const length = horizontal ? shell.offsetWidth : shell.offsetHeight;
      if (anchor === 'nearest' && length + 16 <= viewport) {
        if (start < 8) return clamp(current + start - 8, max);
        if (start + length > viewport - 8) return clamp(current + start + length - viewport + 8, max);
        return current;
      }
      return clamp(current + start + (length - viewport) / 2, max);
    };
    // Match the inline-size transition rather than letting the scroll drop out mid-expansion.
    const widenTime = horizontal && expanding
      ? Number.parseFloat(getComputedStyle(shell).getPropertyValue('--track-width-motion-ms')) || 320 : 0;
    const followWidth = horizontal && (expanding || resizing.size > 0);
    move(horizontal, target, animate, widenTime, followWidth, followWidth && anchor === 'center' ? shell : null);
    return true;
  }

  /**
   * Opening the chooser: the staged poster is already centered on the first
   * painted frame (clamped at either end of the list) and holds focus. On every
   * layout and pointer type this is a single instant write, never a glide or a
   * native focus scroll, so nothing visibly travels while the dialog appears.
   */
  function present(card: HTMLButtonElement): boolean {
    const shell = card.parentElement;
    if (!canMove() || !shell || shell.hidden) return false;
    stop();
    const horizontal = wide.matches;
    const start = horizontal ? shell.offsetLeft : shell.offsetTop;
    const length = horizontal ? shell.offsetWidth : shell.offsetHeight;
    setOffset(horizontal, centeredScrollOffset(start, length, size(horizontal), extent(horizontal)));
    card.focus({ preventScroll: true });
    return true;
  }

  function restore(card: HTMLButtonElement): void {
    expand(card, true);
    // Restore layout focus, not DOM focus: keyboard users stay on the category.
    reveal(card, 'center', false, false, false);
  }

  function browse(direction: number): void {
    if (!canMove() || !wide.matches) return;
    const position = clamp(offset(true) + direction * Math.round(size(true) * .75), extent(true));
    move(true, () => position, true);
  }
  return { clear, expand, reveal, present, restore, browse };
}
