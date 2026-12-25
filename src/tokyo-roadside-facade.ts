// Street faces of the roadside blocks (tokyo-roadside.ts), drawn in block coordinates: `along` 0..1 between the block's
// two end frames, metres out from the centre line, metres above the road.
// Three silhouettes after the references' low-rise street (scene-review/crossing*.webp, neighborhood-scramble-crossing):
// 0 a two-floor shop-house with a pitched roof, eaves and a noren under its canopy; 1 an apartment block with balcony
// slabs and a parapet cap; 2 a narrow office low-rise with ribbon windows, floor bands, an awning and a tall parapet.
// Windows and walls share the street plane; everything proud of it stands at least .15 m off, so nothing depth-fights.
// After street-details/shopping-street.webp (2026-12-11): each upper floor's windows sit in a recessed bay closed by
// reveals, a rooftop volume steps back from the street face (a stair house on the flat roofs, a taller rear block
// behind the shop-house ridge) with a condenser unit, and the shops carry a lit name board and often a blade sign.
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
const SIGNS = [[.8, .72, .52], [.72, .2, .14], [.22, .5, .62], [.78, .6, .3]] as const; // name boards, under the bloom
const UNIT = [.42, .44, .45] as const; // condenser casings
const BASE = .2, PLINTH = .35, SHOP_HEAD = 2.4;
// Per silhouette: windows per upper floor, the share of a bay each pier takes, sill and head above the floor line,
// the flush wall left at each end of the window bay and how deep the bay is set back.
const ROWS = [{ cells: 3, pier: .14, sill: 1, head: 2.45, margin: .06, recess: .3 },
  { cells: 4, pier: .16, sill: 1.1, head: 2.5, margin: .05, recess: .35 },
  { cells: 6, pier: .03, sill: .9, head: 2.55, margin: .04, recess: .25 }] as const;
// Rooftop volumes above the street wall's top: the flat roofs' stair house, the shop-house's rear block, a condenser.
const STAIR = 2.4, REAR = 3.7, UNIT_HIGH = .9;

const face = (a0: number, l0: number, a1: number, l1: number, low: number, high: number): FacadePoint[] =>
  [[a0, l0, low], [a1, l1, low], [a0, l0, high], [a1, l1, high]];
const flat = (a0: number, a1: number, l0: number, h0: number, l1: number, h1: number): FacadePoint[] =>
  [[a0, l0, h0], [a1, l0, h0], [a0, l1, h1], [a1, l1, h1]];
const pick = <T>(list: readonly T[], key: number, salt: number) => list[Math.floor(hash(key, salt) * list.length)]!;

/** Height of the street wall's top: the office low-rise carries a taller parapet. */
const wallTop = (block: Pick<FacadeBlock, 'floors' | 'facade'>) => block.floors * FLOOR + (block.facade === 2 ? 1.1 : .6);
/** Height of the block's highest part: the rear block and its unit over the shop-house, the stair house elsewhere. */
export const facadeTop = (block: Pick<FacadeBlock, 'floors' | 'facade'>) =>
  wallTop(block) + (block.facade === 0 ? REAR + UNIT_HIGH : STAIR);

/** A box's street face, both ends and lid (its back faces away from every view of the street). */
function box(quad: FacadeQuad, rgb: readonly number[], part: string, along: [number, number], lateral: [number, number],
  low: number, high: number) {
  const [a0, a1] = along, [l0, l1] = lateral;
  quad('wall', rgb, .95, face(a0, l0, a1, l0, low, high), part);
  quad('wall', rgb, .72, face(a0, l0, a0, l1, low, high), part);
  quad('wall', rgb, .72, face(a1, l0, a1, l1, low, high), part);
  quad('wall', rgb, .55, flat(a0, a1, l0, high, l1, high), part);
}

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
  drawSigns(block, rgb, quad);
}

/** A lit name board clear of each awning, and on about half the blocks a blade sign square to the street. */
function drawSigns(block: FacadeBlock, rgb: readonly number[], quad: FacadeQuad) {
  const { near, key, facade } = block, glow = pick(SIGNS, key, 31), from = .12 + hash(key, 32) * .4;
  // The shop-house's board stands on its canopy's front edge, where the canopy lip cannot hide it.
  if (facade === 0) quad('lit', glow, 1, face(.06, near - 1.25, .28, near - 1.25, 2.5, 2.95), 'sign');
  else if (facade === 1) quad('lit', glow, 1, face(from, near - .33, from + .36, near - .33, 2.6, 3), 'sign');
  else quad('lit', glow, 1, face(from, near - .15, from + .36, near - .15, 2.84, 3.14), 'sign');
  if (hash(key, 33) >= .55) return;
  const along = hash(key, 34) < .5 ? .02 : .98, high = wallTop(block) - 1;
  quad('lit', pick(SIGNS, key, 35), 1, face(along, near - 1.25, along, near - .32, 3.5, high), 'blade');
  quad('wall', rgb, .5, face(along, near - 1.25, along, near - .32, high, high + .12), 'blade');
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
    // Hung low enough off the fascia that the name board above it stays clear.
    quad('wall', cloth, 1, flat(.1, .9, near, 2.75, near - 1.25, 2.18), 'awning');
    quad('wall', cloth, .8, face(.1, near - 1.25, .9, near - 1.25, 1.92, 2.18), 'awning');
  }
}

/** Per upper floor: spandrel and wall up to the next floor flush, then one window bay set back behind four reveals. */
function drawUpperFloors(block: FacadeBlock, rgb: readonly number[], quad: FacadeQuad) {
  const { near, floors, key } = block, { cells, pier, sill: sillAt, head: headAt, margin, recess } = ROWS[block.facade]!;
  const back = near + recess, a0 = margin, a1 = 1 - margin, width = (a1 - a0) / cells;
  for (let floor = 1; floor < floors; floor++) {
    const y = floor * FLOOR, sill = y + sillAt, head = y + headAt;
    quad('wall', rgb, 1, face(0, near, 1, near, y, sill), 'wall');
    quad('wall', rgb, 1, face(0, near, 1, near, head, floor === floors - 1 ? wallTop(block) : y + FLOOR), 'wall');
    quad('wall', rgb, 1, face(0, near, a0, near, sill, head), 'wall');
    quad('wall', rgb, 1, face(a1, near, 1, near, sill, head), 'wall');
    quad('wall', rgb, .7, face(a0, near, a0, back, sill, head), 'reveal');
    quad('wall', rgb, .7, face(a1, near, a1, back, sill, head), 'reveal');
    quad('wall', rgb, 1.05, flat(a0, a1, near, sill, back, sill), 'reveal');
    quad('wall', rgb, .45, flat(a0, a1, near, head, back, head), 'reveal');
    for (let cell = 0; cell < cells; cell++) {
      const chance = hash(key, 10 + floor * 8 + cell), on = chance < .4, left = a0 + cell * width;
      const from = left + pier * width, to = left + (1 - pier) * width;
      quad('wall', rgb, .82, face(left, back, from, back, sill, head), 'wall');
      quad(on ? 'lit' : 'wall', on ? LAMPS[Math.floor(chance * 97) % LAMPS.length]! : GLASS, 1, face(from, back, to, back, sill, head), 'window');
      quad('wall', rgb, .82, face(to, back, left + width, back, sill, head), 'wall');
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

/** The stepped-back rooftop volume and its condenser: a stair house on a flat roof, a rear block over the ridge. */
function drawRooftop(block: FacadeBlock, rgb: readonly number[], quad: FacadeQuad) {
  const { near, far, key } = block, top = wallTop(block), dim = rgb.map(value => value * .9);
  if (block.facade === 0) {
    const from = .45 + hash(key, 40) * .15, l0 = (near + far) / 2 + .4, lid = top + REAR;
    box(quad, dim, 'setback', [from, .95], [l0, far - .3], top, lid);
    box(quad, UNIT, 'rooftop', [from + .08, from + .2], [l0 + .6, l0 + 1.6], lid, lid + UNIT_HIGH);
    return;
  }
  const from = .14 + hash(key, 40) * .22, to = from + .3 + hash(key, 41) * .14, unit = to + .06 + hash(key, 43) * .1;
  box(quad, dim, 'setback', [from, to], [near + 2.2 + hash(key, 42), far - 1.2], top, top + STAIR);
  box(quad, UNIT, 'rooftop', [unit, unit + .1], [near + 1.2, near + 2.3], top, top + UNIT_HIGH);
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
  drawRooftop(block, rgb, quad);
}
