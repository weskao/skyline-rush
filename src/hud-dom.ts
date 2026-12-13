import { speedDialAngle } from './speed-dial-geometry.ts';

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

/** One owned callout animation; cancelling never queries style or unrelated CSS animations. */
export function createAnimationGate(node: Pick<Element, 'animate'>) {
  let animation: Animation | undefined;
  return {
    animate(...args: Parameters<Element['animate']>): Animation {
      animation?.cancel();
      return animation = node.animate(...args);
    },
    cancel(): void { animation?.cancel(); animation = undefined; },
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

/** The same speed sample drives the physical needle and the live digits. */
export function createSpeedReadoutUpdater(readout: HTMLElement, needle: SVGElement, maxSpeed: number) {
  return (speed: number): void => {
    setTextIfChanged(readout, String(Math.round(speed * 3.6)));
    setTransformIfChanged(needle, `rotate(${speedDialAngle(speed / maxSpeed)}deg)`);
  };
}

/** The lit ticks form a prefix. Only touch the range that changed, with the original threshold. */
export function createSpeedTickUpdater(ticks: readonly HTMLElement[]) {
  let previous: number | undefined;
  return (speed: number): void => {
    let count = 0;
    while (count < ticks.length && count / 24 < speed / 102) count++;
    if (previous === undefined) {
      ticks.forEach((tick, i) => tick.classList.toggle('active', i < count));
    } else {
      for (let i = Math.min(previous, count); i < Math.max(previous, count); i++) ticks[i]!.classList.toggle('active', i < count);
    }
    previous = count;
  };
}

export function setDriftPreview(rail: HTMLElement, reserve: number, pending: number): void {
  const target = pending > 0 && reserve + pending > 0 && reserve < 1 ? Math.min(1, reserve + pending) : 0;
  const width = target ? `${target * 100}%` : '';
  if (rail.style.getPropertyValue('--drift-target') !== width) rail.style.setProperty('--drift-target', width);
}

/** Each charge segment owns its refill cue; no overlapping or post-pause animations. */
export function createNitroSegmentUpdater(segment: HTMLElement) {
  const motion = createAnimationGate(segment);
  return (fill: number, pulse: boolean, moving: boolean): void => {
    setTransformIfChanged(segment.firstElementChild as HTMLElement, `scaleX(${fill})`);
    segment.classList.toggle('is-full', fill === 1);
    if (!moving) motion.cancel();
    else if (pulse) motion.animate([{ opacity: .78 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
  };
}
