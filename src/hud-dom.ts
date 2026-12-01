// The hot HUD runs every animation frame. Avoid redundant DOM setters without
// introducing Vue reactivity or changing the rendered value.
export function setTextIfChanged(node: Pick<Node, 'textContent'>, value: string): void {
  if (node.textContent !== value) node.textContent = value;
}

export function setHiddenIfChanged(node: Pick<HTMLElement, 'hidden'>, hidden: boolean): void {
  if (node.hidden !== hidden) node.hidden = hidden;
}

/** A same-value setAttribute still queues a mutation record (and wakes observers); only write on change. */
export function setAttributeIfChanged(node: Pick<Element, 'getAttribute' | 'setAttribute'>, name: string, value: string): void {
  if (node.getAttribute(name) !== value) node.setAttribute(name, value);
}

/** getAnimations() forces a style flush; an idle node skips it until it has started an animation again. */
export function createAnimationGate(node: Pick<Element, 'animate' | 'getAnimations'>) {
  let live = false;
  return {
    animate(...args: Parameters<Element['animate']>): Animation { live = true; return node.animate(...args); },
    cancel(): void { if (!live) return; live = false; node.getAnimations().forEach(animation => animation.cancel()); },
  };
}

/** Rank animations are owned by the HUD, so cancellation never needs a style/layout query.
 * A batch is bounded by the position indicators or current roster and replaced on rank changes. */
export function createAnimationBatch() {
  const animations: Animation[] = [];
  return {
    animate(node: Pick<Element, 'animate'>, ...args: Parameters<Element['animate']>): void {
      animations.push(node.animate(...args));
    },
    cancel(): void {
      for (const animation of animations) animation.cancel();
      animations.length = 0;
    },
  };
}

// CSSOM canonicalizes precision and calc() order. Keep the last requested and actual
// value, weakly keyed by its owner; a direct external style change invalidates the hit.
const transforms = new WeakMap<object, { requested: string; serialized: string }>();
export function setTransformIfChanged(node: Pick<HTMLElement | SVGElement, 'style'>, value: string): void {
  const current = node.style.transform, previous = transforms.get(node);
  if (current === value || previous?.requested === value && previous.serialized === current) return;
  node.style.transform = value;
  transforms.set(node, { requested: value, serialized: node.style.transform });
}
