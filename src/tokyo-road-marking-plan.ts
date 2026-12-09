import { TOKYO_CROSSING, TOKYO_SIDE_STREETS } from './tokyo-layout.ts';
import { TOKYO_BRANCH_LANE, TOKYO_SHORTCUTS } from './tokyo-shortcuts.ts';
import { tokyoStreetInfraPlan } from './tokyo-street-infra-plan.ts';

// Row-major order in assets-src/tokyo-road-decals/markings.svg.
export const TOKYO_MARKING_CELLS = [
  'solid', 'diamond', 'straight', 'turnLeft',
  'stop', 'slow', 'speed30', 'speed40',
  'speed50', 'bike', 'bikeChevron', 'busOnly',
  'busPriority', 'keepClear', 'hatch', 'merge',
  'yellow',
] as const;

type Cell = typeof TOKYO_MARKING_CELLS[number] | 'turnRight';
type Area = 'road' | 'side-street' | 'shoulder' | 'shortcut';
interface Mark {
  cell: Cell; at: number; lateral: number; width: number; length: number; yaw: number; area: Area;
  branch?: typeof TOKYO_SHORTCUTS[number];
}

function row(cell: Cell, at: number, lateral: number, width: number, length: number, area: Area = 'road', yaw = 0): Mark {
  return { cell, at, lateral, width, length, yaw, area };
}

const CROSSING_MARKS = [
  row('diamond', TOKYO_CROSSING - 63, -2.7, 1.30, 3.2),
  row('diamond', TOKYO_CROSSING - 46, -2.7, 1.30, 3.2),
  row('straight', TOKYO_CROSSING - 28, 8.1, 1.2, 4.4),
  row('straight', TOKYO_CROSSING - 28, -8.1, 1.2, 4.4),
  row('solid', TOKYO_CROSSING - 19.6, 0, 21.1, .36),
];

const SIDE_STREET_MARKS = TOKYO_SIDE_STREETS.flatMap(({ from, to, side }) => {
  const at = (from + to) / 2 - 2.9 * side, yaw = side * Math.PI / 2;
  return [
    row('solid', at, side * 18.6, 5.1, .31, 'side-street', yaw),
    row('stop', at, side * 21.85, 1.85, 4.25, 'side-street', yaw),
    row(side < 0 ? 'turnLeft' : 'turnRight', at, side * 26, 1.25, 2.6, 'side-street', yaw),
  ];
});

const SPEED_MARKS = [
  row('speed40', 536, -2.7, 2.5, 5.1),
  row('speed30', 1434, -2.7, 2.5, 5.1),
  row('slow', 3068, -2.7, 1.8, 5.2),
  row('speed50', 9165, -2.7, 2.5, 5.1),
];

const CYCLE_MARKS = [1535, 1551, 1567, 1583, 4710, 4726, 4742, 4758].map((at, i) =>
  i % 4 === 0 ? row('bike', at, -10.12, .95, 2.5) : row('bikeChevron', at, -10.12, .75, 1.5));

// The shelter is on the sidewalk; paint is confined to the paved strip between the track edge and kerb.
const busBays = tokyoStreetInfraPlan().filter(item => item.piece === 'bus_shelter' && item.lateral < 0);
const BAY_MARKS = busBays.flatMap(({ at }, i) => [
  row(i === 1 ? 'busPriority' : 'busOnly', at - 8, -13.52, 1.5, 6.4, 'shoulder'),
  ...(i === 0 ? [row('yellow', at, -14.69, .17, 19, 'shoulder')]
    : [-7.5, -2.5, 2.5, 7.5].map(offset => row('yellow', at + offset, -14.69, .17, 2.5, 'shoulder'))),
]);

const elevated = TOKYO_SHORTCUTS[1];
const SHORTCUT_MARKS = [
  row('straight', elevated.from - 57, -2.15, 1.5, 5.4),
  row('straight', elevated.from + 38, -4.1, 1.5, 5.4),
  // The paved shoulder is exposed here. The gap between the two decks has no shared surface.
  row('hatch', elevated.from + 81, -13.5, 2.4, 12, 'shoulder'),
  row('hatch', elevated.to - 190, -13.5, 2.4, 12, 'shoulder'),
  row('straight', elevated.to + 23, TOKYO_BRANCH_LANE, 1.5, 5.4),
  ...TOKYO_SHORTCUTS.flatMap(branch => [
    { ...row('straight', branch.to - 117, 0, 1.5, 5.4, 'shortcut'), branch },
    // The right-turning tip belongs on the open taper, where the decks are close enough to merge.
    { ...row('merge', branch.to - (branch.id === 'A' ? 56 : 42), 0, 1.65, 5.5, 'shortcut'), branch },
  ]),
];

const MAIN_MARKS = [...CROSSING_MARKS, ...SPEED_MARKS, ...CYCLE_MARKS, ...BAY_MARKS,
  row('keepClear', 4809, -13.55, 1.8, 10, 'shoulder')];

/** A mark belongs to the chunk containing its centre; geometry can reach across that chunk's boundary. */
export function tokyoRoadMarkingPlan(start: number, end: number, sideStreetsPaved = true, shortcutsActive = true): Mark[] {
  const within = (mark: Mark) => start <= mark.at && mark.at < end;
  const plan = MAIN_MARKS.filter(within);
  if (sideStreetsPaved) plan.push(...SIDE_STREET_MARKS.filter(within));
  if (shortcutsActive) plan.push(...SHORTCUT_MARKS.filter(within));
  return plan;
}
