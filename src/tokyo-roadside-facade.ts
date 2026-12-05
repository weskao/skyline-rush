// Street faces of the roadside blocks (tokyo-roadside.ts), drawn in block coordinates: `along` 0..1 between the block's
// two end frames, metres out from the centre line, metres above the road.
export type FacadePoint = [along: number, lateral: number, height: number];
export type FacadeQuad = (set: 'wall' | 'lit', rgb: readonly number[], shade: number, corners: FacadePoint[], part: string) => void;
export interface FacadeBlock { near: number; far: number; floors: number; tone: number; key: number }

export const FLOOR = 3.2;
export const hash = (a: number, b: number) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };

export const WALLS = ['45443f', '50493f', '3a4049', '524c43', '373c41'].map(hex => parseInt(hex, 16));
const GLASS = [.07, .09, .13] as const; // an unlit window
const LAMPS = [[.62, .4, .17], [.56, .46, .28], [.3, .42, .54]] as const; // lit windows, under the bloom threshold
const BAYS = 6, PIER = .17; // windows per floor, and the share of a bay each pier takes on either side

const face = (a0: number, l0: number, a1: number, l1: number, low: number, high: number): FacadePoint[] =>
  [[a0, l0, low], [a1, l1, low], [a0, l0, high], [a1, l1, high]];

/** Every quad of one block, handed to `quad` in block coordinates. */
export function drawRoadsideFacade(block: FacadeBlock, quad: FacadeQuad) {
  const tone = WALLS[block.tone]!, rgb = [(tone >> 16) / 255, (tone >> 8 & 255) / 255, (tone & 255) / 255];
  const { near, far, floors } = block, base = -.2, top = floors * FLOOR + .6;
  quad('wall', rgb, .82, face(0, far, 1, far, base, top), 'body');
  quad('wall', rgb, .74, face(0, near, 0, far, base, top), 'body');
  quad('wall', rgb, .74, face(1, near, 1, far, base, top), 'body');
  quad('wall', rgb, .5, [[0, near, top], [1, near, top], [0, far, top], [1, far, top]], 'body');
  // The street face: per floor a spandrel, a row of windows, then the head; the wall and its windows share
  // one plane, so nothing here depth-fights at a distance.
  for (let floor = 0; floor < floors; floor++) {
    const y = floor * FLOOR, sill = y + (floor ? 1.1 : .4), head = y + 2.6;
    quad('wall', rgb, 1, face(0, near, 1, near, floor ? y : base, sill), 'wall');
    quad('wall', rgb, 1, face(0, near, 1, near, head, floor === floors - 1 ? top : y + FLOOR), 'wall');
    for (let cell = 0; cell < BAYS; cell++) {
      const chance = hash(block.key, 10 + floor * BAYS + cell), on = chance < (floor ? .38 : .6);
      const lamp = LAMPS[Math.floor(chance * 97) % LAMPS.length]!;
      const from = (cell + PIER) / BAYS, to = (cell + 1 - PIER) / BAYS;
      quad('wall', rgb, .9, face(cell / BAYS, near, from, near, sill, head), 'wall');
      quad(on ? 'lit' : 'wall', on ? lamp : GLASS, 1, face(from, near, to, near, sill, head), 'window');
      quad('wall', rgb, .9, face(to, near, (cell + 1) / BAYS, near, sill, head), 'wall');
    }
  }
}
