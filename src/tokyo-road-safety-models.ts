import { BoxGeometry, BufferGeometry, CircleGeometry, Color, CylinderGeometry, Float32BufferAttribute, Matrix4 } from 'three';
import type { TokyoSafetyKind } from './tokyo-road-safety-plan.ts';

export type SafetyPart = { geometry: BufferGeometry; transform: Matrix4; color: Color; lit: boolean };
const STEEL = '#69777d', RUBBER = '#282b2d', WHITE = '#d8dfdc', AMBER = '#f9bd51';
const ORANGE = '#eb6e22', YELLOW = '#e6af33', RED = '#c93e32';

/** Small shared solid profiles plus flat lens inserts, all in metres with +Z facing approaching drivers. */
export function createTokyoSafetyModels() {
  const cube = new BoxGeometry();
  const round = new CylinderGeometry(.5, .5, 1, 8, 1);
  const disc = new CircleGeometry(.5, 8);
  const wedge = new CylinderGeometry(.39, .5, 1, 4, 1).rotateY(Math.PI / 4).scale(Math.SQRT2, 1, Math.SQRT2);
  const disposable: BufferGeometry[] = [cube, round, disc, wedge];
  const block = (geometry: BufferGeometry, hex: string, x: number, y: number, z: number,
    w: number, h: number, d: number, lit = false, rotZ = 0, rotX = 0): SafetyPart => ({
    geometry, transform: new Matrix4().makeRotationZ(rotZ).multiply(new Matrix4().makeRotationX(rotX))
      .multiply(new Matrix4().makeScale(w, h, d)).setPosition(x, y, z), color: new Color(hex), lit,
  });
  const box = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number, lit = false, rot = 0) =>
    block(cube, hex, x, y, z, w, h, d, lit, rot);
  const post = (hex: string, y: number, width: number, h: number, lit = false) =>
    block(round, hex, 0, y, 0, width, h, width, lit);
  const lens = (hex: string, y: number, z: number, width: number, depth: number, lit = false) =>
    lit ? block(disc, hex, 0, y, z + depth / 2, width, width, 1, true) :
      block(round, hex, 0, y, z, width, depth, width, false, 0, Math.PI / 2);
  const face = (hex: string, z: number, points: readonly (readonly [number, number])[], lit = false): SafetyPart => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(points.flatMap(([x, y]) => [x, y, z]), 3));
    geometry.setIndex([0, 1, 2, 2, 1, 3]);
    disposable.push(geometry);
    return { geometry, transform: new Matrix4(), color: new Color(hex), lit };
  };
  const stripes = (y: number, height: number, width: number, z: number) => {
    const dark = box(RUBBER, 0, y, z - .019, width, height, .035);
    const lo = y - height / 2 + .025, hi = y + height / 2 - .025;
    const across = width - .045, step = (hi - lo) / 4;
    return [dark, ...[lo, lo + step * 1.31, lo + step * 2.62].map(start => {
      const end = start + step * .64;
      return face(YELLOW, z, [[-across / 2, start], [across / 2, start + step * .65],
        [-across / 2, end], [across / 2, end + step * .65]], true);
    })];
  };
  const delineator = (mounted: boolean) => {
    const center = mounted ? .28 : .94, width = mounted ? .24 : .31;
    return [box(STEEL, 0, .035, 0, mounted ? .16 : .22, .07, .22),
      post(mounted ? STEEL : WHITE, (center + .05) / 2, mounted ? .065 : .085, center - .02),
      lens(STEEL, center, 0, width, .072), lens(mounted ? WHITE : AMBER, center, .04, width - .036, .02, true)];
  };
  const stud = (active: boolean) => {
    const casing = block(active ? round : wedge, STEEL, 0, .021, 0, .24, .042, .18);
    return active ? [casing, box('#203a4e', 0, .043, -.024, .15, .006, .065),
      box(AMBER, 0, .042, .053, .149, .019, .032, true)] : [casing,
      box(WHITE, 0, .031, .062, .154, .017, .044, true)];
  };
  const separator = [post(ORANGE, .035, .31, .07), post(ORANGE, .405, .127, .77),
    post(WHITE, .52, .131, .058, true), post(WHITE, .672, .131, .058, true)];
  const cone = [box(RUBBER, 0, .037, 0, .47, .074, .47)];
  const coneRadius = (height: number) => .23 - (height - .074) * .281;
  const coneBands = [.074, .29, .39, .49, .577, .747];
  for (let i = 0; i < coneBands.length - 1; i++) {
    const low = coneBands[i]!, high = coneBands[i + 1]!, reflective = i % 2 === 1;
    const coneSection = new CylinderGeometry(coneRadius(high), coneRadius(low), high - low, 8, 1, i < 4);
    disposable.push(coneSection);
    cone.push(block(coneSection, reflective ? WHITE : ORANGE, 0, (low + high) / 2, 0, 1, 1, 1, reflective));
  }
  const drum = [post(YELLOW, .06, .72, .12), post(RED, .46, .62, .73), post(WHITE, .47, .63, .2, true),
    post(YELLOW, .846, .71, .105), box(RUBBER, 0, .902, 0, .23, .016, .07)];
  const barricade = [box(ORANGE, 0, .43, 0, 1.36, .07, .08), box(ORANGE, 0, .94, 0, 1.36, .08, .08),
    ...[-1, 1].flatMap(side => [-1, 1].map(leg => block(cube, ORANGE, side * .62, .485, leg * .20,
      .067, 1, .065, false, side * -.14, leg * .28))),
    ...stripes(.722, .29, 1.12, .066), lens(RUBBER, 1.135, 0, .29, .13), lens(AMBER, 1.135, .071, .225, .027, true)];
  const chevron = (turn: -1 | 1) => {
    const arrows = [-.29, .21].flatMap(x => {
      const point = x + turn * .17, back = x - turn * .21, middle = x + turn * .03;
      // Keep counter-clockwise winding whichever way the arrow points.
      const oriented = (a: readonly [number, number], b: readonly [number, number], c: readonly [number, number], d: readonly [number, number]) =>
        face(RED, .061, turn > 0 ? [a, b, c, d] : [b, a, d, c], true);
      return [oriented([back, .75], [back + turn * .14, .75], [middle, .935], [point, .935]),
        oriented([middle, .935], [point, .935], [back, 1.12], [back + turn * .14, 1.12])];
    });
    return [post(STEEL, .48, .1, .96), box(STEEL, 0, .93, .02, 1.14, .53, .075),
      box(WHITE, 0, .935, .057, 1.07, .464, .006, true), ...arrows];
  };
  const models: Record<TokyoSafetyKind, readonly SafetyPart[]> = {
    delineator: delineator(false), mount: delineator(true), 'passive-stud': stud(false), 'led-stud': stud(true),
    separator, cone, barricade, drum,
    hazard: [post(STEEL, .59, .10, 1.18), ...stripes(.82, .63, .38, .052)],
    'chevron-left': chevron(-1), 'chevron-right': chevron(1),
    bollard: [post(STEEL, .035, .25, .07), post(STEEL, .43, .16, .83), post(WHITE, .64, .165, .095, true)],
    'wall-reflector': [box(STEEL, 0, .33, 0, .13, .66, .105), box(WHITE, 0, .51, .065, .3, .145, .029, true)],
  };
  return { models, dispose: () => disposable.forEach(geometry => geometry.dispose()) };
}
