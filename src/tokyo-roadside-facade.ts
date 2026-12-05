// Street faces of the roadside blocks (tokyo-roadside.ts), drawn in block coordinates: `along` 0..1 between the block's
// two end frames, metres out from the centre line, metres above the road.
// Three silhouettes after the references' low-rise street (scene-review/crossing*.webp, neighborhood-scramble-crossing):
// 0 a two-floor shop-house with a pitched roof, eaves and a noren under its canopy; 1 an apartment block with balcony
// slabs and a parapet cap; 2 a narrow office low-rise with ribbon windows, floor bands, an awning and a tall parapet.
// Windows and walls share the street plane; everything proud of it stands at least .15 m off, so nothing depth-fights.
export type FacadePoint = [along: number, lateral: number, height: number];
export type FacadeQuad = (set: 'wall' | 'lit', rgb: readonly number[], shade: number, corners: FacadePoint[], part: string) => void;
export interface FacadeBlock { near: number; far: number; floors: number; tone: number; key: number; facade: number }

export const FLOOR = 3.2;
export const FACADES = 3;
export const hash = (a: number, b: number) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
/** Floors per silhouette: the shop-house keeps two under its pitched roof, the apartments three or four. */
export const facadeFloors = (facade: number, key: number) => (facade === 0 ? 2 : facade === 1 ? 3 : 2) + (facade && hash(key, 4) < .5 ? 1 : 0);

export const WALLS = ['45443f', '50493f', '3a4049', '524c43', '373c41'].map(hex => parseInt(hex, 16));
const GLASS = [.07, .09, .13] as const; // an unlit window
const LAMPS = [[.62, .4, .17], [.56, .46, .28], [.3, .42, .54]] as const; // lit windows, under the bloom threshold
const SHOPS = [[.66, .44, .2], [.6, .46, .27], [.68, .4, .22]] as const; // shopfront glow, under the bloom threshold
const MULLION = [.1, .09, .08] as const;
const AWNINGS = [[.16, .2, .42], [.52, .22, .13], [.76, .7, .56]] as const; // indigo, rust, cream: scene-lit cloth
const ROOF = [.16, .18, .21] as const; // slate tiles and sheet-metal canopies
const BASE = .2, PLINTH = .35, SHOP_HEAD = 2.4;
// Per silhouette: windows per upper floor, the share of a bay each pier takes, sill and head above the floor line.
const ROWS = [{ cells: 3, pier: .14, sill: 1, head: 2.45 }, { cells: 4, pier: .16, sill: 1.1, head: 2.5 },
  { cells: 6, pier: .03, sill: .9, head: 2.55 }] as const;

const face = (a0: number, l0: number, a1: number, l1: number, low: number, high: number): FacadePoint[] =>
  [[a0, l0, low], [a1, l1, low], [a0, l0, high], [a1, l1, high]];
const flat = (a0: number, a1: number, l0: number, h0: number, l1: number, h1: number): FacadePoint[] =>
  [[a0, l0, h0], [a1, l0, h0], [a0, l1, h1], [a1, l1, h1]];
const pick = <T>(list: readonly T[], key: number, salt: number) => list[Math.floor(hash(key, salt) * list.length)]!;

/** Height of the street wall's top: the office low-rise carries a taller parapet. */
const wallTop = (block: FacadeBlock) => block.floors * FLOOR + (block.facade === 2 ? 1.1 : .6);

function drawBody(block: FacadeBlock, rgb: readonly number[], quad: FacadeQuad) {
  const { near, far } = block, top = wallTop(block);
  quad('wall', rgb, .82, face(0, far, 1, far, -BASE, top), 'body');
  quad('wall', rgb, .74, face(0, near, 0, far, -BASE, top), 'body');
  quad('wall', rgb, .74, face(1, near, 1, far, -BASE, top), 'body');
  if (block.facade !== 0) quad('wall', rgb, .5, flat(0, 1, near, top, far, top), 'body');
}

/** A dark plinth, a lit shopfront (two units on the apartments) between piers, and the sign fascia above it. */
function drawGroundFloor(block: FacadeBlock, rgb: readonly number[], quad: FacadeQuad) {
  const { near, key } = block, units = block.facade === 1 ? [[.06, .46], [.54, .94]] : [[.08, .92]];
  quad('wall', rgb, .45, face(0, near, 1, near, -BASE, PLINTH), 'plinth');
  let from = 0;
  for (const [a0, a1] of units) {
    quad('wall', rgb, .62, face(from, near, a0!, near, PLINTH, SHOP_HEAD), 'pier');
    // Glazed bays between dark mullions, as the references' lit shop interiors.
    const glow = pick(SHOPS, key, 20 + from), bays = Math.round((a1! - a0!) * 6), step = (a1! - a0!) / bays;
    for (let bay = 0; bay < bays; bay++) {
      const left = a0! + bay * step, glass = bay ? left + step * .07 : left;
      if (bay) quad('wall', MULLION, 1, face(left, near, glass, near, PLINTH, SHOP_HEAD), 'mullion');
      quad('lit', glow, 1, face(glass, near, left + step, near, PLINTH, SHOP_HEAD), 'shopfront');
    }
    from = a1!;
  }
  quad('wall', rgb, .62, face(from, near, 1, near, PLINTH, SHOP_HEAD), 'pier');
  quad('wall', rgb, .9, face(0, near, 1, near, SHOP_HEAD, FLOOR), 'fascia');
}

/** What shelters each ground floor: a canopy and noren, a sign board, or a sloped cloth awning with its valance. */
function drawAwning(block: FacadeBlock, quad: FacadeQuad) {
  const { near, key } = block, cloth = pick(AWNINGS, key, 7);
  if (block.facade === 0) {
    quad('wall', ROOF, 1, flat(.03, .97, near, 2.98, near - 1.1, 2.58), 'canopy');
    quad('wall', ROOF, .8, face(.03, near - 1.1, .97, near - 1.1, 2.46, 2.58), 'canopy');
    quad('wall', cloth, 1, face(.3, near - .25, .7, near - .25, 1.6, 2.64), 'awning');
  } else if (block.facade === 1) {
    quad('wall', cloth, 1, face(.06, near - .18, .94, near - .18, 2.5, 3.05), 'awning');
  } else {
    quad('wall', cloth, 1, flat(.1, .9, near, 2.95, near - 1.25, 2.38), 'awning');
    quad('wall', cloth, .8, face(.1, near - 1.25, .9, near - 1.25, 2.12, 2.38), 'awning');
  }
}

/** Per upper floor: spandrel, one row of windows between piers, then the wall up to the next floor or the top. */
function drawUpperFloors(block: FacadeBlock, rgb: readonly number[], quad: FacadeQuad) {
  const { near, floors, key } = block, { cells, pier, sill: sillAt, head: headAt } = ROWS[block.facade]!;
  for (let floor = 1; floor < floors; floor++) {
    const y = floor * FLOOR, sill = y + sillAt, head = y + headAt;
    quad('wall', rgb, 1, face(0, near, 1, near, y, sill), 'wall');
    quad('wall', rgb, 1, face(0, near, 1, near, head, floor === floors - 1 ? wallTop(block) : y + FLOOR), 'wall');
    for (let cell = 0; cell < cells; cell++) {
      const chance = hash(key, 10 + floor * 8 + cell), on = chance < .4;
      const from = (cell + pier) / cells, to = (cell + 1 - pier) / cells;
      quad('wall', rgb, .9, face(cell / cells, near, from, near, sill, head), 'wall');
      quad(on ? 'lit' : 'wall', on ? LAMPS[Math.floor(chance * 97) % LAMPS.length]! : GLASS, 1, face(from, near, to, near, sill, head), 'window');
      quad('wall', rgb, .9, face(to, near, (cell + 1) / cells, near, sill, head), 'wall');
    }
  }
}

/** Balcony slabs with solid fronts on the apartments, thin floor bands on the office low-rise. */
function drawLedges(block: FacadeBlock, rgb: readonly number[], quad: FacadeQuad) {
  const { near, floors } = block, light = rgb.map(value => Math.min(1, value * 1.3));
  for (let floor = 1; floor < floors; floor++) {
    const y = floor * FLOOR;
    if (block.facade === 1) {
      quad('wall', rgb, .6, flat(.05, .95, near, y + .05, near - 1.1, y + .05), 'balcony');
      quad('wall', light, 1, face(.05, near - 1.1, .95, near - 1.1, y + .05, y + 1.05), 'balcony');
    } else if (block.facade === 2) {
      quad('wall', light, .9, face(0, near - .3, 1, near - .3, y - .12, y + .14), 'band');
      quad('wall', rgb, .6, flat(0, 1, near, y - .12, near - .3, y - .12), 'band');
    }
  }
}

/** A pitched slate roof with eaves and gables on the shop-house, a parapet cap standing proud elsewhere. */
function drawRoof(block: FacadeBlock, rgb: readonly number[], quad: FacadeQuad) {
  const { near, far } = block, top = wallTop(block);
  if (block.facade === 0) {
    const ridge = (near + far) / 2, peak = top + 2.1, eave = top - .25;
    quad('wall', ROOF, 1, flat(-.04, 1.04, near - .7, eave, ridge, peak), 'roof');
    quad('wall', ROOF, .7, flat(-.04, 1.04, ridge, peak, far + .5, eave), 'roof');
    // A gable is a trapezoid whose short top edge sits just under the two slopes: a collapsed quad would leave a
    // zero-length vertex normal (tests/shader-safety.test.js).
    const under = (lateral: number, low: number) => eave + (peak - eave) * (lateral - low) / (ridge - low) - .02;
    for (const end of [0, 1]) {
      quad('wall', rgb, .74, [[end, near, top], [end, far, top], [end, ridge - .3, under(ridge - .3, near - .7)],
        [end, ridge + .3, under(ridge + .3, far + .5)]], 'gable');
    }
    return;
  }
  quad('wall', rgb, 1.1, face(0, near - .5, 1, near - .5, top - .3, top + .15), 'cap');
  quad('wall', rgb, .55, flat(0, 1, near, top - .3, near - .5, top - .3), 'cap');
  quad('wall', rgb, .6, flat(0, 1, near - .5, top + .15, near + .6, top + .15), 'cap');
}

/** Every quad of one block, handed to `quad` in block coordinates. */
export function drawRoadsideFacade(block: FacadeBlock, quad: FacadeQuad) {
  const tone = WALLS[block.tone]!, rgb = [(tone >> 16) / 255, (tone >> 8 & 255) / 255, (tone & 255) / 255];
  drawBody(block, rgb, quad);
  drawGroundFloor(block, rgb, quad);
  drawAwning(block, quad);
  drawUpperFloors(block, rgb, quad);
  drawLedges(block, rgb, quad);
  drawRoof(block, rgb, quad);
}
