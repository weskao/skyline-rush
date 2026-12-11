/** The procedural skyline's building (world.js pools, drawn on Low, in Endless and practice, and while a track's kit
 *  is not attached), after the city references (track-profiles/neon-downtown/01, 03): a glass body over the full plot
 *  that carries the lit windows, then trim on the same unit box: a storefront cornice, a belt course, an overhanging
 *  ledge where the body steps in to a set-back crown, and a plant room or a spire on the roof.
 *  Knobs: width, height, depth (metres), random (a seeded stream: storefront height, belt, ledge, crown size and
 *  offset, roof kind). Variant parts: body, then SKYLINE_TRIM trim parts.
 *  Used by: skyline-scenery.ts (Coast, Neon). */
export interface MassingPart { x: number; y: number; z: number; w: number; h: number; d: number }
/** Storefront cornice, belt course, ledge, crown, roof: always this many, so a building owns a fixed run of the pool. */
export const SKYLINE_TRIM = 5;
/** Window rows (skyline-scenery.ts) stand on the body's street face: between the storefront and the ledge. */
export const WINDOW_BASE = 9, WINDOW_ROWS = 6, PANE = 1.1;
const rowGap = (height: number) => (height - 10) / WINDOW_ROWS;
export const windowRow = (height: number, row: number) => WINDOW_BASE + row * rowGap(height);

const part = (x: number, bottom: number, z: number, w: number, h: number, d: number): MassingPart => ({ x, y: bottom + h / 2, z, w, h, d });

/** Local coordinates: ground at y 0, the street face toward +z, `width` across it and `depth` back from it.
 *  Returns the body first (the plot's footprint, ground to the ledge), then the trim. */
export function skylineMassing(width: number, height: number, depth: number, random: () => number): MassingPart[] {
  const store = 4 + random() * 3.2; // the cornice tops out under the first window row
  const ledgeAt = Math.max(height * (.78 + random() * .1), windowRow(height, WINDOW_ROWS - 1) + PANE / 2 + .2);
  const belt = Math.min(.4, (rowGap(height) - PANE) * .6), beltAt = windowRow(height, 2 + Math.floor(random() * 2)) + rowGap(height) / 2;
  const crownW = width * (.5 + random() * .3), crownD = depth * (.55 + random() * .25);
  const crownX = (random() * 2 - 1) * (width - crownW) / 2, crownZ = -(depth - crownD) / 2 * random(); // never past the face
  const crownH = Math.max(1.5, height - ledgeAt), top = ledgeAt + crownH;
  const spire = height > 80 && random() < .45, roofH = spire ? 6 + random() * 10 : 2.5 + random() * 2;
  return [
    part(0, 0, 0, width, ledgeAt, depth),
    part(0, store, 0, width + .8, .6, depth + .8),
    part(0, beltAt - belt / 2, 0, width + .5, belt, depth + .5),
    part(0, ledgeAt, 0, width + .7, .5, depth + .7),
    part(crownX, ledgeAt, crownZ, crownW, crownH, crownD),
    spire ? part(crownX, top, crownZ, .9, roofH, .9) : part(crownX, top, crownZ, crownW * (.3 + random() * .25), roofH, crownD * .4),
  ];
}
