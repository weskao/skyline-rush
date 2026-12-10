// State-dependent version of the develop lobby's soft scroll edges.
// Opt in only actual UI scrollports. Keep this out of the race frame loop.
const PORT = '[data-scroll-cue]';
const EDGE_SLOP = 3;
const SCROLLABLE = /^(auto|scroll|overlay)$/;
type Edges = [boolean, boolean, boolean, boolean]; // left, right, top, bottom
type Port = { changes: MutationObserver; overlay?: HTMLDivElement; children: Set<Element> };

export function remainingScrollEdges(
  left: number, top: number, width: number, height: number,
  scrollWidth: number, scrollHeight: number, horizontal: boolean, vertical: boolean, rtl: boolean,
): Edges {
  const maxX = scrollWidth - width;
  const maxY = scrollHeight - height;
  const x = rtl ? maxX + left : left;
  return [
    horizontal && x > EDGE_SLOP, horizontal && maxX - x > EDGE_SLOP,
    vertical && top > EDGE_SLOP, vertical && maxY - top > EDGE_SLOP,
  ];
}

export function installScrollCues(root: HTMLElement): () => void {
  const ports = new Map<HTMLElement, Port>();
  const dirty = new Set<HTMLElement>();
  const sizes = new ResizeObserver(entries => {
    for (const { target } of entries) {
      if (target instanceof HTMLElement && ports.has(target)) queue(target);
      const parent = target.parentElement;
      if (parent && ports.has(parent)) queue(parent);
    }
  });
  let frame = 0;
  function queue(port: HTMLElement) {
    dirty.add(port);
    if (!frame) frame = requestAnimationFrame(flush);
  }
  function flush() {
    frame = 0;
    // Read all geometry before modifying any attributes.
    const updates = Array.from(dirty, port => {
      const registered = ports.get(port);
      if (!registered) return null;
      const width = port.clientWidth, height = port.clientHeight;
      const css = getComputedStyle(port);
      const rect = port.getBoundingClientRect();
      const visible = width > 0 && height > 0 && css.visibility === 'visible' &&
        !port.closest('[hidden], [inert], dialog:not([open])');
      const edges = visible ? remainingScrollEdges(
        port.scrollLeft, port.scrollTop, width, height, port.scrollWidth, port.scrollHeight,
        SCROLLABLE.test(css.overflowX), SCROLLABLE.test(css.overflowY), css.direction === 'rtl',
      ) : [false, false, false, false];
      const zoomX = rect.width / (port.offsetWidth || 1), zoomY = rect.height / (port.offsetHeight || 1);
      const box = {
        x: rect.left + port.clientLeft * zoomX, y: rect.top + port.clientTop * zoomY,
        w: width * zoomX, h: height * zoomY,
      };
      const focus = document.activeElement;
      const activeId = focus?.getAttribute('aria-activedescendant');
      const focusItem = activeId ? document.getElementById(activeId) : focus;
      if (visible && focus?.matches(':focus-visible') && focusItem && port.contains(focusItem)) {
        const r = focusItem.getBoundingClientRect();
        const guard = 36;
        if (r.left < box.x + guard) edges[0] = false;
        if (r.right > box.x + box.w - guard) edges[1] = false;
        if (r.top < box.y + guard) edges[2] = false;
        if (r.bottom > box.y + box.h - guard) edges[3] = false;
      }
      return { port, registered, box, edges };
    });
    dirty.clear();
    for (const update of updates) {
      if (!update) continue;
      const { port, registered, box, edges } = update;
      const value = ['left', 'right', 'top', 'bottom'].filter((_, i) => edges[i]).join(' ');
      if (value) {
        if (port.dataset.scrollMore !== value) port.dataset.scrollMore = value;
      } else if (port.hasAttribute('data-scroll-more')) port.removeAttribute('data-scroll-more');
      if (registered.overlay) {
        const overlay = registered.overlay;
        overlay.hidden = !value;
        if (value) {
          overlay.dataset.scrollMore = value;
          overlay.style.cssText = `left:${box.x}px;top:${box.y}px;width:${box.w}px;height:${box.h}px`;
        }
      }
    }
  }
  function watch(node: HTMLElement) {
    if (ports.has(node)) return;
    const entry: Port = { changes: new MutationObserver(records => {
      if (records.some(record => record.type === 'childList')) watchChildren(node, entry);
      queue(node);
    }), children: new Set() };
    ports.set(node, entry);
    if (node.dataset.scrollCue === 'overlay') {
      const overlay = document.createElement('div');
      overlay.className = 'scroll-edge-overlay';
      overlay.hidden = true;
      overlay.setAttribute('aria-hidden', 'true');
      root.appendChild(overlay);
      entry.overlay = overlay;
    }
    sizes.observe(node);
    watchChildren(node, entry);
    entry.changes.observe(node, {
      childList: true, subtree: true, attributes: true,
      attributeFilter: ['hidden', 'open', 'inert', 'aria-expanded', 'aria-selected', 'data-track-filtered', 'data-filter-hidden'],
    });
    queue(node);
  }
  function watchChildren(node: HTMLElement, entry: Port) {
    const children = new Set(node.children);
    for (const child of entry.children) if (!children.has(child) && !ports.has(child as HTMLElement)) sizes.unobserve(child);
    for (const child of children) if (!entry.children.has(child)) sizes.observe(child);
    entry.children = children;
  }
  function unwatch(node: HTMLElement, entry: Port) {
    entry.changes.disconnect();
    entry.overlay?.remove();
    if (!node.parentElement || !ports.has(node.parentElement)) sizes.unobserve(node);
    for (const child of entry.children) if (!ports.has(child as HTMLElement)) sizes.unobserve(child);
    ports.delete(node);
    dirty.delete(node);
    node.removeAttribute('data-scroll-more');
  }
  function scan(node: Element) {
    if (node instanceof HTMLElement && node.matches(PORT)) watch(node);
    node.querySelectorAll<HTMLElement>(PORT).forEach(watch);
  }
  const tree = new MutationObserver(records => {
    let removed = false;
    for (const record of records) {
      if (record.type === 'attributes') {
        const target = record.target as Element;
        if (target === document.body || target === root) refresh();
        else for (const node of ports.keys()) if (target.contains(node)) queue(node);
        continue;
      }
      for (const child of record.addedNodes) if (child instanceof Element) scan(child);
      for (const child of record.removedNodes) if (child instanceof Element && (child.matches(PORT) || child.querySelector(PORT))) removed = true;
    }
    if (removed) for (const [node, entry] of ports) if (!node.isConnected) unwatch(node, entry);
  });
  // Observe only state changes that reveal scrollports, never physics/HUD class or style churn.
  tree.observe(document.body, {
    childList: true, subtree: true, attributes: true,
    attributeFilter: ['open', 'inert', 'data-phase', 'data-fold-axis', 'data-mode-gallery-open'],
  });
  function refresh() { for (const node of ports.keys()) queue(node); }
  function scrolled(event: Event) {
    if (event.target instanceof HTMLElement && ports.has(event.target)) queue(event.target);
  }
  function focusChanged(event: Event) {
    for (const target of [event.target, (event as FocusEvent).relatedTarget]) {
      if (target instanceof Element) for (const node of ports.keys()) if (node.contains(target)) queue(node);
    }
  }
  document.body.querySelectorAll<HTMLElement>(PORT).forEach(watch);
  document.addEventListener('scroll', scrolled, { capture: true, passive: true });
  document.addEventListener('focusin', focusChanged);
  document.addEventListener('focusout', focusChanged);
  root.addEventListener('load', refresh, true);
  window.addEventListener('resize', refresh);
  window.visualViewport?.addEventListener('resize', refresh);
  return () => {
    tree.disconnect();
    sizes.disconnect();
    cancelAnimationFrame(frame);
    for (const [node, entry] of ports) unwatch(node, entry);
    document.removeEventListener('scroll', scrolled, true);
    document.removeEventListener('focusin', focusChanged);
    document.removeEventListener('focusout', focusChanged);
    root.removeEventListener('load', refresh, true);
    window.removeEventListener('resize', refresh);
    window.visualViewport?.removeEventListener('resize', refresh);
  };
}
