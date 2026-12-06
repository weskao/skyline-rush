/** Keep the set-off and landing gentle without letting a distant track take seconds to reach. */
export function trackGlideDuration(distance: number): number {
  return Math.min(430, Math.max(190, 160 + Math.sqrt(Math.abs(distance)) * 8));
}
export function trackGlideProgress(t: number): number {
  const p = Math.min(1, Math.max(0, t));
  return p * p * (3 - 2 * p);
}

/** Reveal a desktop track inside its own scroller; never pan the dialog or the page. */
export function setupTrackGalleryFocus(dialog: HTMLDialogElement, list: HTMLElement, wide: MediaQueryList) {
  const desktop = window.matchMedia('(min-width: 761px) and (min-height: 501px) and (hover: hover) and (pointer: fine)');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const contrast = window.matchMedia('(forced-colors: active)');
  let centered: HTMLElement | null = null;
  let expanded: HTMLElement | null = null;
  let frameId = 0;
  function stop(): void {
    if (!frameId) return;
    window.cancelAnimationFrame(frameId);
    frameId = 0;
    list.removeAttribute('data-track-gliding');
  }
  function clearFocus(): void {
    stop();
    centered?.removeAttribute('data-track-centered');
    centered = null;
  }
  function clear(): void {
    clearFocus();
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
  // Touch, scrollbar drag and wheel/trackpad input are always native and immediately take priority.
  for (const event of ['pointerdown', 'wheel']) list.addEventListener(event, stop, { passive: true });
  reduced.addEventListener('change', stop);
  window.addEventListener('resize', stop, { passive: true });
  function reveal(card: HTMLButtonElement, animate = false, expanding = false): boolean {
    const shell = card.parentElement;
    if (!desktop.matches || !dialog.open || list.inert || !shell || shell.hidden ||
      document.body.hasAttribute('data-fold-axis')) return false;

    card.focus({ preventScroll: true });
    const horizontal = wide.matches;
    const offset = () => horizontal ? list.scrollLeft : list.scrollTop;
    const destination = () => {
      const size = horizontal ? list.clientWidth : list.clientHeight;
      const max = (horizontal ? list.scrollWidth : list.scrollHeight) - size;
      const frame = list.getBoundingClientRect(), target = card.getBoundingClientRect();
      // Rectangles include the chooser's entry scale; scroll offsets are in CSS layout pixels.
      const scale = horizontal ? list.offsetWidth / frame.width : list.offsetHeight / frame.height;
      const midpoint = horizontal ? target.left + target.width / 2 - frame.left : target.top + target.height / 2 - frame.top;
      const border = horizontal ? list.clientLeft : list.clientTop;
      return Math.max(0, Math.min(max, offset() + midpoint * scale - border - size / 2));
    };
    const setOffset = (position: number) => list.scrollTo({ [horizontal ? 'left' : 'top']: position, behavior: 'instant' });
    const settle = () => {
      const final = destination();
      frameId = 0;
      if (horizontal) {
        centered = shell;
        shell.setAttribute('data-track-centered', '');
      }
      setOffset(final);
      list.removeAttribute('data-track-gliding');
    };
    clearFocus();
    const prior = offset();
    const delta = destination() - prior;
    const changingWidth = horizontal && expanding && !contrast.matches;
    if ((!animate && !changingWidth) || reduced.matches || document.body.classList.contains('vfx-comfort') ||
      (!changingWidth && Math.abs(delta) <= 1)) {
      settle();
      return true;
    }
    // Native proximity snapping can jump to a new target if it changes during the move.
    // Pause snapping only for the glide, then restore it at the real end position.
    list.setAttribute('data-track-gliding', '');
    const start = performance.now();
    const duration = Math.max(changingWidth ? 300 : 0, trackGlideDuration(delta));
    const tick = (now: number) => {
      if (!dialog.open || list.inert || shell.hidden || wide.matches !== horizontal) { clearFocus(); return; }
      const elapsed = now - start;
      if (elapsed >= duration) { settle(); return; }
      const shift = changingWidth ? destination() - prior : delta;
      setOffset(prior + shift * trackGlideProgress(elapsed / duration));
      frameId = window.requestAnimationFrame(tick);
    };
    frameId = window.requestAnimationFrame(tick);
    return true;
  }
  return { clear, expand, reveal };
}
