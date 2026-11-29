interface Point { x: number; y: number }
const STEP = 16;
export interface RoadSpan { edgeId: string; from: number; to: number; points: string[] }
export function sampleRoadSpan(at: (d: number) => Point, from: number, to: number, edgeId = ''): RoadSpan {
  const n = Math.max(1, Math.ceil((to - from) / STEP));
  const points = Array.from({ length: n + 1 }, (_, i) => {
    const p = at(from + (to - from) * i / n);
    return `${p.x.toFixed(2)},${p.y.toFixed(2)}`;
  });
  return { edgeId, from, to, points };
}
export const spanPath = (span: RoadSpan, count = span.points.length): string =>
  count > 1 ? 'M' + span.points.slice(0, count).join(' L') : '';
/** Returns null if no cached sample boundary changed; never samples the road again. */
export function createTravelledPath() {
  let previous: readonly RoadSpan[] | undefined;
  let counts: number[] = [], parts: string[] = [];
  return {
    update(spans: readonly RoadSpan[], progress: (edgeId: string) => number): string | null {
      let changed = spans !== previous;
      if (changed) { previous = spans; counts = []; parts = []; }
      for (let i = 0; i < spans.length; i++) {
        const span = spans[i], distance = progress(span.edgeId);
        const fraction = Math.max(0, Math.min(1, (distance - span.from) / (span.to - span.from)));
        const count = Number.isNaN(fraction) ? 0 : Math.floor(fraction * (span.points.length - 1) + 1e-9) + 1;
        if (counts[i] === count) continue;
        counts[i] = count;
        parts[i] = spanPath(span, count);
        changed = true;
      }
      return changed ? parts.join('') : null;
    },
  };
}
