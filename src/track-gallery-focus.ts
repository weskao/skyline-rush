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

/** One scroll owner for staged posters, keyboard focus and browse arrows. */
export function setupTrackGalleryFocus(dialog: HTMLDialogElement, list: HTMLElement, wide: MediaQueryList) {
  const desktop = window.matchMedia('(min-width: 761px) and (min-height: 501px) and (hover: hover) and (pointer: fine)');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const contrast = window.matchMedia('(forced-colors: active)');
  let expanded: HTMLElement | null = null;
  let frameId = 0;
  type Motion = {
    horizontal: boolean;
    target: () => number;
    elapsed: number;
    duration: number;
    minimum: number;
    lastFrame: number;
    position: number;
    followWidth: boolean;
  };
  let motion: Motion | null = null;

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

  function widthIsChanging(): boolean {
    if (typeof CSSTransition === 'undefined') return false;
    return Array.from(list.querySelectorAll('.track-card-shell')).some(shell =>
      shell.getAnimations().some(animation =>
        animation instanceof CSSTransition &&
        ['inline-size', 'width'].includes(animation.transitionProperty) &&
        (animation.pending || animation.playState === 'running')));
  }

  function tick(now: number): void {
    frameId = 0;
    const active = motion;
    if (!active || !canMove() || wide.matches !== active.horizontal) { stop(); return; }
    const progress = trackGlideProgress(active.elapsed / active.duration);
    // Don't pay back a dropped browser frame with one big visible jump.
    active.elapsed += Math.min(32, Math.max(0, now - active.lastFrame));
    active.lastFrame = now;
    const target = active.target();
    if (active.elapsed >= active.duration) {
      setOffset(active.horizontal, target);
      // The CSS transition can start after the scroll clock, or an earlier
      // poster can still be collapsing. Stay on its live geometry until the
      // browser finishes those transitions, not just until our easing ends.
      if (active.followWidth && widthIsChanging()) frameId = window.requestAnimationFrame(tick);
      else stop();
      return;
    }
    // Take only this frame's share of the remaining distance, never jump back
    // to the stale starting offset when a poster grows or the focus is retargeted.
    const next = trackGlideProgress(active.elapsed / active.duration);
    const rendered = offset(active.horizontal);
    // Retain sub-pixel progress unless layout itself has clamped the requested position.
    const current = Math.abs(active.position - rendered) > .75 ? rendered : active.position;
    active.position = current + (target - current) * (next - progress) / (1 - progress);
    setOffset(active.horizontal, active.position);
    frameId = window.requestAnimationFrame(tick);
  }
  function move(horizontal: boolean, target: () => number, animate: boolean, minimum = 0, followWidth = false): void {
    const destination = target();
    const position = offset(horizontal);
    const distance = destination - position;
    if (!animate || calm()) {
      stop();
      setOffset(horizontal, destination);
      return;
    }
    const previous = motion?.horizontal === horizontal ? motion : null;
    const floor = Math.max(minimum, previous?.minimum ?? 0);
    if (!floor && Math.abs(distance) <= 1) { stop(); return; }
    const duration = Math.max(floor, trackGlideDuration(distance));
    // Keep easing through repeated keys, but give a late retarget enough runway.
    const elapsed = Math.min(previous?.elapsed ?? 0, duration * .35);
    motion = {
      horizontal, target, duration: Math.max(duration, minimum + elapsed), minimum: floor,
      lastFrame: previous?.lastFrame ?? performance.now(), position, elapsed, followWidth,
    };
    list.setAttribute('data-track-gliding', '');
    if (!frameId) frameId = window.requestAnimationFrame(tick);
  }

  function reveal(card: HTMLButtonElement, anchor: TrackAnchor, animate = true, expanding = false, focus = true): boolean {
    const shell = card.parentElement;
    if ((focus && !desktop.matches) || !canMove() || !shell || shell.hidden) return false;
    if (focus) card.focus({ preventScroll: true });
    const horizontal = wide.matches;
    const target = () => {
      const max = extent(horizontal);
      if (anchor === 'first') return 0;
      if (anchor === 'last') return Math.max(0, max);
      const frame = list.getBoundingClientRect(), box = shell.getBoundingClientRect();
      // Rectangles include the chooser's entry scale; scroll offsets are in CSS layout pixels.
      const scale = horizontal ? list.offsetWidth / frame.width : list.offsetHeight / frame.height;
      const start = (horizontal ? box.left - frame.left : box.top - frame.top) * scale -
        (horizontal ? list.clientLeft : list.clientTop);
      const length = (horizontal ? box.width : box.height) * scale;
      const viewport = size(horizontal);
      const current = offset(horizontal);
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
    move(horizontal, target, animate, widenTime, horizontal && anchor === 'center');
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
  return { clear, expand, reveal, restore, browse };
}
