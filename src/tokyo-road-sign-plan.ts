import { TOKYO_CROSSING, TOKYO_SIDE_STREETS } from './tokyo-layout.ts';
import { TOKYO_SHORTCUTS } from './tokyo-shortcuts.ts';

// Cell order matches the original atlas source in assets-src/tokyo-road-signs/bake.py.
export const TOKYO_SIGN_FACES = {
  stop: ['triangle', .9, .78], slow: ['triangle', 1, .866], speed30: ['circle', .9, .9], speed40: ['circle', 1, 1],
  speed50: ['circle', 1, 1], oneWayLeft: ['rectangle', 1.06, .62], oneWayRight: ['rectangle', 1.06, .62],
  crossing: ['pentagon', .92, 1.06], noParking: ['circle', .9, .9], noStopping: ['circle', .9, .9],
  tower: ['rectangle', 3.35, 1.28], station: ['rectangle', 3.35, 1.28], works: ['diamond', 1.33, 1.33],
  curveLeft: ['diamond', 1.28, 1.28], curveRight: ['diamond', 1.28, 1.28], merge: ['diamond', 1.28, 1.28],
} as const;

export type TokyoSignFace = keyof typeof TOKYO_SIGN_FACES;
export interface TokyoRoadSign {
  face: TokyoSignFace;
  at: number;
  lateral: number;
  yaw: number;
  height: number;
  branch?: 'A' | 'B';
}

export const tokyoSignCentre = (face: TokyoSignFace) => TOKYO_SIGN_FACES[face][1] > 2 ? 4.35 : 2.73;
export const tokyoSignPosts = (face: TokyoSignFace) => TOKYO_SIGN_FACES[face][1] > 2 ? [-1.08, 1.08] : [0];

const pavement = -.025;
const main = (face: TokyoSignFace, at: number, lateral = -16.7, yaw = -Math.sign(lateral) * .11): TokyoRoadSign =>
  ({ face, at, lateral, yaw, height: pavement });
const alleySigns = TOKYO_SIDE_STREETS.flatMap(({ from, to, side }) => {
  const yaw = side * Math.PI / 2;
  return [
    // The left kerb as seen by the inbound driver, beside the existing mouth and stop line.
    main('stop', side < 0 ? to + .7 : from - .7, side < 0 ? -20.8 : 19.2, yaw),
    // The opposite kerb frames the junction; the arrow points along increasing main-road station.
    main(side < 0 ? 'oneWayLeft' : 'oneWayRight', (from + to) / 2, -side * 16.85, yaw),
  ];
});

export const TOKYO_ROAD_SIGNS: readonly TokyoRoadSign[] = ([
  main('tower', 475, -18.15),
  main('speed40', 528),
  ...alleySigns,
  main('noStopping', 665, -17.5),
  main('crossing', TOKYO_CROSSING - 17.5, -16.75),
  main('crossing', TOKYO_CROSSING + 15.5, 16.75, Math.PI - .11),
  main('speed30', 1426, -16.25),
  main('noStopping', 1719),
  main('curveRight', 1811),
  { ...main('slow', 2203, -5.9), branch: 'A', height: .09 },
  { ...main('curveLeft', 2628, -5.9), branch: 'A', height: .09 },
  main('merge', TOKYO_SHORTCUTS[0].to - 165, -16.65),
  main('slow', 3062),
  main('works', 3110),
  main('curveLeft', 3480),
  main('curveRight', 3910),
  main('station', 4590, -18.65),
  // Confirm the station ahead after the rail-deck portal, before the 5344 m stairs.
  main('station', 5315, -18.65),
  main('curveRight', 6515),
  { ...main('curveLeft', 7680, -5.445), branch: 'B', height: 1 },
  main('merge', TOKYO_SHORTCUTS[1].to - 210, -16.65),
  main('curveLeft', 8114, -16.25),
  main('speed50', 9155),
  main('noParking', 9267),
  main('noParking', 9640),
  main('noParking', 10090),
] satisfies TokyoRoadSign[]).sort((a, b) => a.at - b.at);
