import { MathUtils, type InstancedMesh } from 'three';

const ROW = 10, REAR = 140; // Stock Sky scene stream steps, in metres.
const HELIX_FROM = 1850, HELIX_TO = 3250, FADE = 80;
// Board 05 uses recessed rail modules after the left flight route has rejoined (7,720 m).
const SLALOM_FROM = 7780, SLALOM_TO = 8960;
const MAX_SLOTS = Math.max(HELIX_TO - HELIX_FROM, SLALOM_TO - SLALOM_FROM) / ROW * 2;
const Z = 8, STRIDE = 16, Z_VALUES = 3;

/** Shorten only the existing accent box's along-road axis, leaving its center and guardrail untouched. */
export function createSpiralEdgeModules(accent: InstancedMesh) {
  const attr = accent.instanceMatrix;
  let saved: Float32Array | undefined, first = 0, count = 0, editVersion = -1, enabled = false;
  const restore = () => {
    // A new Sky sector or an Endless rebuild already wrote authoritative stock matrices.
    if (saved && count && attr.version === editVersion) {
      for (let i = 0; i < count; i++) {
        const base = (first + i) * STRIDE + Z;
        attr.array[base] = saved[i * Z_VALUES]!;
        attr.array[base+1] = saved[i * Z_VALUES+1]!;
        attr.array[base+2] = saved[i * Z_VALUES+2]!;
      }
      attr.needsUpdate = true;
    }
    count = 0;
  };
  return {
    get retainedBytes(): number { return saved?.byteLength ?? 0; },
    setEnabled(on: boolean) { enabled = on; if (!on) restore(); },
    stream(distance: number, endless: boolean) {
      const slalom = distance > SLALOM_FROM && distance < SLALOM_TO;
      const from = slalom ? SLALOM_FROM : HELIX_FROM, to = slalom ? SLALOM_TO : HELIX_TO;
      if (!enabled || endless || !(distance > from && distance < to)) { restore(); return; }
      if (count && attr.version === editVersion) return;
      const carSector = Math.floor(distance / ROW) * ROW;
      const entry = (x: number) => MathUtils.smoothstep(x,from,from+FADE) * (1-MathUtils.smoothstep(x,to-FADE,to));
      const weight = entry(carSector);
      if (weight === 0) { restore(); return; }
      const start = Math.max(0,Math.floor((distance-REAR)/ROW)*ROW);
      const a = Math.max(0,(from-start)/ROW), b = Math.min(accent.count/2,(to-start)/ROW);
      if (a >= b) { restore(); return; }
      saved ??= new Float32Array(MAX_SLOTS * Z_VALUES);
      first = a * 2;
      count = (b-a) * 2;
      for (let i = 0; i < count; i++) {
        const row = start + (a + Math.floor(i/2)) * ROW;
        const scale = 1 - .35 * weight * entry(row+ROW/2);
        const base = (first + i) * STRIDE + Z;
        for (let j = 0; j < Z_VALUES; j++) {
          const raw = attr.array[base+j]!;
          saved[i * Z_VALUES+j] = raw;
          attr.array[base+j] = raw * scale;
        }
      }
      // The stock stream already queued its normal upload when it rewrote the row.
      // Do not replace its full dirty range or allocate another GPU buffer.
      attr.needsUpdate = true;
      editVersion = attr.version;
    },
  };
}
