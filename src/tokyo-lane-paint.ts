import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Mesh, MeshBasicMaterial } from 'three';
import { TOKYO_CROSSING } from './tokyo-layout.ts';

const ROAD_HALF_WIDTH = 12;
const WHITE = [1, 1, 1];
const YELLOW = [1, .49, .062];
const LINES = [-11.55, -5.4, 0, 5.4, 11.55] as const;
export const TOKYO_LANE_CENTRES = {
  outerLeft: (LINES[0] + LINES[1]) / 2,
  innerLeft: (LINES[1] + LINES[2]) / 2,
  innerRight: (LINES[2] + LINES[3]) / 2,
  outerRight: (LINES[3] + LINES[4]) / 2,
};
const CROSSING_APPROACH = TOKYO_CROSSING - 42;
const CROSSING_ENTRY = TOKYO_CROSSING - 20;

/** Sample the triangles the player sees so the paint sits flush even where the road bends or crests. */
export function createTokyoLanePaint(road: BufferGeometry, rows: number, step: number, apronCapacity = 0) {
  const capacity = rows + apronCapacity;
  const geometry = new BufferGeometry();
  const position = new BufferAttribute(new Float32Array(capacity * LINES.length * 12), 3).setUsage(DynamicDrawUsage);
  const color = position.clone(), tintClass = new Uint8Array(capacity * LINES.length);
  // The first full WebGL bufferData consumes any tint writes queued before warm-up.
  color.onUpload(() => color.clearUpdateRanges());
  const index = new Uint16Array(capacity * LINES.length * 6);
  for (let quad = 0; quad < capacity * LINES.length; quad++) {
    const v = quad * 4;
    index.set([v, v + 1, v + 2, v + 1, v + 3, v + 2], quad * 6);
  }
  geometry.setAttribute('position', position);
  geometry.setAttribute('color', color);
  geometry.setIndex(new BufferAttribute(index, 1));
  const material = new MeshBasicMaterial({ color: '#c4c8cd', vertexColors: true });
  material.userData.noWetReflection = true;
  const mesh = new Mesh(geometry, material);
  mesh.name = 'Tokyo lane and edge paint';
  mesh.frustumCulled = false;
  mesh.visible = false;
  const asphalt = road.getAttribute('position').array;
  function write(row: number, next: number, vertex: number, lateral: number, t: number) {
    const across = (lateral + ROAD_HALF_WIDTH) / (2 * ROAD_HALF_WIDTH);
    const diagonal = Math.max(0, across + t - 1);
    for (let axis = 0; axis < 3; axis++) {
      const i = row * 6 + axis, j = next * 6 + axis;
      position.array[vertex * 3 + axis] = asphalt[i]! * (1 - across - t + diagonal) + asphalt[i + 3]! * (across - diagonal)
        + asphalt[j]! * (t - diagonal) + asphalt[j + 3]! * diagonal + (axis === 1 ? .012 : 0);
    }
  }
  return {
    mesh,
    update(start: number, apron = 0) {
      let quad = 0, firstTint = Infinity, lastTint = -1;
      for (let row = 0; row < rows + apron; row++) {
        const grid = row >= rows, station = grid ? (row - rows - apron) * step : start + row * step;
        const vertexRow = grid ? row + 1 : row;
        const nextRow=grid && row===rows+apron-1 ? 0 : vertexRow + 1;
        for (const lateral of LINES) {
          const edge = Math.abs(lateral) > 11;
          const restriction = station >= 3240 && station < 4410 && lateral === -5.4;
          const approach = !edge && station < CROSSING_ENTRY && station + step > CROSSING_APPROACH;
          const offset = (step - station % step) % step;
          const from = approach ? Math.max(station, CROSSING_APPROACH) : edge || restriction ? station : station + offset + .1;
          const to = approach ? Math.min(station + step, CROSSING_ENTRY) : edge || restriction ? station + step : station + offset + 4;
          const crossing = from < TOKYO_CROSSING + 20 && to > CROSSING_ENTRY;
          if (crossing && !edge) continue;
          const width = edge ? .1 : .075;
          const code = restriction ? 2 : 1;
          if (tintClass[quad] !== code) {
            tintClass[quad] = code;
            const tint = restriction ? YELLOW : WHITE;
            for (let vertex = quad * 4; vertex < (quad + 1) * 4; vertex++)
              color.array.set(tint, vertex * 3);
            firstTint = Math.min(firstTint, quad);
            lastTint = quad;
          }
          for (const side of [-1, 1]) {
            const x = lateral + side * width, offset = (side + 1) / 2;
            write(vertexRow, nextRow, quad * 4 + offset, x, (from - station) / step);
            write(vertexRow, nextRow, quad * 4 + offset + 2, x, (to - station) / step);
          }
          quad++;
        }
      }
      geometry.setDrawRange(0, quad * 6);
      position.needsUpdate = true;
      // Position changes at each road sector. Repaint only changed packed quad
      // slots, merging any not yet shown (an update may be skipped by a draw).
      if (lastTint >= 0) {
        const from = firstTint * 12, to = (lastTint + 1) * 12;
        const pending = color.updateRanges[0];
        if (pending) {
          const end = Math.max(to, pending.start + pending.count);
          pending.start = Math.min(from, pending.start);
          pending.count = end - pending.start;
        } else color.addUpdateRange(from, to - from);
        color.needsUpdate = true;
      }
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}
