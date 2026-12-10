import { TOKYO_CROSSING, TOKYO_SIDE_STREETS } from './tokyo-layout.ts';
import { TOKYO_SHORTCUT_ARROWS } from './tokyo-shortcut-arrows.ts';
import { TOKYO_SHORTCUTS } from './tokyo-shortcuts.ts';
import { TOKYO_LANE_CENTRES } from './tokyo-lane-paint.ts';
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

const throughLanes = [TOKYO_LANE_CENTRES.innerLeft, TOKYO_LANE_CENTRES.innerRight, TOKYO_LANE_CENTRES.outerRight];
const allLanes = [TOKYO_LANE_CENTRES.outerLeft, ...throughLanes];
const straightRow = (at: number, lanes: number[], width = 1.5, length = 5.4) =>
  lanes.map(lateral => row('straight', at, lateral, width, length));

const CROSSING_MARKS = [
  row('diamond', TOKYO_CROSSING - 63, -2.7, 1.30, 3.2),
  row('diamond', TOKYO_CROSSING - 46, -2.7, 1.30, 3.2),
  ...straightRow(TOKYO_CROSSING - 28, allLanes, 1.2, 4.4),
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
  ...TOKYO_SHORTCUTS.flatMap(branch => [
    // The leftmost lane can take the branch; only unambiguous through lanes are marked before the split.
    ...straightRow(branch.from - 57, throughLanes),
    // Confirm the four through lanes only after the shortcut deck clears the main-road stencil footprint.
    ...straightRow(branch.from + 120, allLanes),
    ...straightRow(branch.to + 23, allLanes),
  ]),
  // The paved shoulder is exposed here. The gap between the two decks has no shared surface.
  row('hatch', elevated.from + 81, -13.5, 2.4, 12, 'shoulder'),
  row('hatch', elevated.to - 190, -13.5, 2.4, 12, 'shoulder'),
  ...TOKYO_SHORTCUT_ARROWS,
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
