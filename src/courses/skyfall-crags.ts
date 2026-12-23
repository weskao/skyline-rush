import type { VfxQuality } from '../vfx-settings.ts';

type Crag = readonly [station: number, lateral: number, top: number, width: number, depth: number, turn?: number, hang?: number];

// Every site lies in a chunk that already owns an island batch in both Medium and High, so none adds a draw.
const CRAGS: Readonly<Record<string, readonly Crag[]>> = {
  approach: [
    [160,-66,20,15,21], [195,-72,31,18,26], [232,-79,23,17,23],
    [656,-66,16,16,21], [698,-79,29,19,28], [740,-71,22,16,25], [719,-80,20,18,27],
    [1384,-72,18,18,27], [1400,-78,26,20,26], [1440,-72,22,16,28], [1484,-77,16,18,24],
    // Visible from the 1.476 km approach, beyond the already passed rock ledge.
    [1502,-68,23,13,20], [1519,-61,31,14,20], [1538,-58,25,15,19],
    // Right bank: broken outcrops on the same two shelves, with open sky between them.
    [690,84,17,17,24,1.9], [714,86,28,20,27,.7], [1476,82,15,16,22,2.6], [1566,78,24,18,25,1.2], [1594,88,33,16,23,3.4],
  ],
  // Hanging islets beside the three detours and the last link. Laterals clear every road and flight line.
  'a-ground': [
    [760,-84,24,20,27,.8], [806,98,31,26,34,2.1], [1300,90,18,19,26,3], [1400,-94,29,24,32,1.4],
    [1560,106,35,28,36,.3], [1640,-82,16,17,24,2.5], [2700,-90,26,22,30,1.1],
  ],
  'b-ground': [
    [400,94,22,20,28,2.4], [560,-86,30,23,30,.6], [700,100,17,25,33,1.7], [800,-102,34,28,36,2.9],
    [1310,86,25,19,26,.9], [1430,-96,19,24,32,2.2], [1545,-84,32,20,27,1.5], [1640,102,28,26,35,.2],
  ],
  'midway-two': [
    [230,90,20,19,27,1.3], [380,-92,31,25,33,2.7], [560,98,27,22,30,.4], [720,-86,18,20,26,1.9],
    [1300,-94,33,26,34,.8], [1420,92,22,19,27,2.3], [1600,-100,28,24,33,3.1],
  ],
  'c-ground': [
    [360,96,29,24,32,.7], [520,-88,20,20,28,2], [690,92,33,22,30,1.2], [800,-98,25,27,35,2.8],
    [1300,92,18,20,27,.5], [1440,-86,30,21,29,1.6], [1590,100,24,26,34,2.4],
  ],
  // Distant silhouettes around the waterfall descent and finish, outside both playable branches.
  descent: [
    [250,-94,28,23,31,2.2], [385,98,21,25,33,.9],
    [812,-94,34,26,31], [829,133,44,36,39],
    [1525,-111,34,39,37], [1570,145,46,33,43],
  ],
};

// Free-hanging islets beside the long views that had nothing near the road, keyed by the streamed chunk whose island
// batch draws them. That chunk is resident for the whole pass, so a site may stand in a neighbouring chunk or past the finish.
// Each line is one islet: a broad grass shelf just below the deck, then the steep crags that rise out of it.
const ISLETS: Readonly<Record<string, readonly Crag[]>> = {
  'approach:3': [
    [1010,-79,-3,27,35,.4,30], [1018,-80,15,15,20,1.9,58], [1000,-86,24,12,16,.8,64],
    [1085,72,-4,25,33,1.2,28], [1078,78,17,15,19,.3,60],
    [1200,-76,-2,26,34,2.4,30], [1210,-82,20,16,21,1.4,62],
    [1262,74,-3,24,32,2.9,28], [1254,80,13,14,18,.7,56],
    [1818,76,-3,26,34,1.8,30], [1826,82,22,16,21,.5,62],
    [1880,-74,-4,25,33,2.3,28], [1888,-80,14,15,19,.9,58],
    [1985,-76,-2,28,36,.7,32], [1976,-82,23,16,21,2.6,64], [2000,-84,13,13,17,.2,52],
    [2052,72,-4,22,30,2.6,28], [2060,77,16,14,18,.2,58],
  ],
  'a-ground:0': [[20,-68,-3,20,27,.9,28], [26,-74,18,13,17,2.2,58], [36,66,-4,20,26,1.7,28], [30,71,14,12,16,.4,54]],
  'midway-two:0': [
    [40,-76,-3,27,35,1.3,30], [50,-82,19,16,21,2.6,62],
    [92,72,-4,25,33,2,28], [84,78,15,15,19,.9,58], [104,83,25,12,16,1.6,66],
    [196,-76,-2,26,34,1.6,30], [188,-82,14,14,18,.2,56],
    [282,74,-3,24,32,1.1,28], [290,80,21,15,20,2.4,62],
  ],
  'midway-two:3': [
    [1470,-74,-3,25,33,.8,30], [1480,-80,20,15,20,2.1,62],
    [1540,74,-4,26,34,2.7,28], [1532,80,15,15,19,.4,58], [1553,85,25,12,16,1.5,66],
    [1676,-76,-2,27,35,1.9,30], [1668,-82,14,15,19,.6,56],
    [1730,72,-3,23,31,.6,28], [1738,78,22,15,20,2.3,62],
    [1830,-74,-4,25,33,2.9,28], [1822,-80,18,14,18,.1,60],
  ],
  'descent:3': [
    [1612,-78,-3,27,35,.6,30], [1622,-84,17,16,21,1.9,60],
    [1680,74,-4,25,33,1.1,28], [1672,80,21,15,20,2.4,62],
    [1784,-78,-2,26,34,1.5,30], [1776,-84,23,15,20,.4,64],
    [1862,76,-3,24,32,.9,28], [1870,82,14,14,18,2.2,56],
    [1975,-80,-4,27,35,2.6,30], [1985,-86,20,16,21,1.4,62],
    [2130,-82,-3,27,35,.7,30], [2138,-88,17,15,19,2.2,58],
    [2185,78,-3,25,33,1.3,28], [2177,84,22,15,20,.5,62],
  ],
};

/** Off-road rock outcrops and hanging islets, drawn by the chunk's existing rock and turf instances. */
export function skyfallCrags(edgeId: string, start: number, end: number, quality: VfxQuality): readonly Crag[] {
  return quality === 'low' ? [] : (CRAGS[edgeId] ?? []).filter(([s]) => start <= s && s < end);
}

export function skyfallIslets(edgeId: string, chunk: number, quality: VfxQuality): readonly Crag[] {
  return quality === 'low' ? [] : ISLETS[`${edgeId}:${chunk}`] ?? [];
}
