/** Owns the fill for one visible load. Reset only after its rail is hidden. */
export function createLoadingRail(fill: HTMLElement, initial: number) {
  let floor = initial, target = initial;
  let animation: Animation | undefined;

  return {
    advance(next: number, motion?: KeyframeAnimationOptions) {
      const transform = getComputedStyle(fill).transform;
      const rendered = parseFloat(transform.slice(transform.indexOf('(') + 1));
      const progress = animation?.effect?.getComputedTiming().progress;
      const sampled = progress == null ? floor : floor + (target - floor) * progress;
      const from = Math.min(1, Math.max(sampled, Number.isFinite(rendered) ? rendered : target));
      floor = from;
      target = Math.max(from, next);
      animation?.cancel();
      fill.style.transform = `scaleX(${target})`;
      animation = motion && from < target ? fill.animate([
        { transform: `scaleX(${from})` }, { transform: fill.style.transform },
      ], { ...motion, fill: 'backwards' }) : undefined;
      if (!animation) floor = target;
      return animation;
    },
    reset() {
      animation?.cancel();
      animation = undefined;
      floor = target = initial;
      fill.style.transform = '';
    },
  };
}
