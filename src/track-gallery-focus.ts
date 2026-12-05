/** Reveal a desktop track inside its own scroller; never pan the dialog or the page. */
export function setupTrackGalleryFocus(dialog: HTMLDialogElement, list: HTMLElement, wide: MediaQueryList) {
  const desktop = window.matchMedia('(min-width: 761px) and (min-height: 501px) and (hover: hover) and (pointer: fine)');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let centered: HTMLElement | null = null;

  function clear(): void {
    centered?.removeAttribute('data-track-centered');
    centered = null;
  }
  function reveal(card: HTMLButtonElement, animate = false): boolean {
    const shell = card.parentElement;
    if (!desktop.matches || !dialog.open || list.inert || !shell || shell.hidden ||
      document.body.hasAttribute('data-fold-axis')) return false;

    card.focus({ preventScroll: true });
    const horizontal = wide.matches;
    const size = horizontal ? list.clientWidth : list.clientHeight;
    const max = (horizontal ? list.scrollWidth : list.scrollHeight) - size;
    if (max <= 1) { clear(); return true; }

    // Retain native browse snapping; only the explicitly revealed poster offers a center snap point.
    if (horizontal && centered !== shell) {
      clear();
      centered = shell;
      shell.setAttribute('data-track-centered', '');
    }
    const frame = list.getBoundingClientRect(), target = card.getBoundingClientRect();
    // Rectangles include the chooser's entry scale; scroll offsets are in CSS layout pixels.
    const scale = horizontal ? list.offsetWidth / frame.width : list.offsetHeight / frame.height;
    const midpoint = horizontal ? target.left + target.width / 2 - frame.left : target.top + target.height / 2 - frame.top;
    const prior = horizontal ? list.scrollLeft : list.scrollTop;
    const border = horizontal ? list.clientLeft : list.clientTop;
    const destination = Math.min(max, Math.max(0, prior + midpoint * scale - border - size / 2));
    const smooth = animate && !reduced.matches && !document.body.classList.contains('vfx-comfort');
    list.scrollTo({ [horizontal ? 'left' : 'top']: destination, behavior: smooth ? 'smooth' : 'instant' });
    return true;
  }
  return { clear, reveal };
}
