/** Hillside fir shapes follow absolute 60 m stations, not draw-buffer slots. */
export function auroraForestBand(distance: number, finite = true) {
  if (finite && distance >= 0 && distance < 1990) {
    const bay = Math.round(distance / 60);
    // The lake is on the right. Put clustered firs between the left
    // verge and the inland escarpment, with gaps at the taller banks.
    const height = [16,22,20,17,25,21,15,13,23,19,27][bay % 11]!;
    const lane = [33,27,28,41,31,26,52,54,29,25,35][bay % 11]!;
    return {lane:-lane,height,radius:height*.21,trunkHeight:Math.max(4.4,height*.26),
      trunkWidth:.95+height*.047};
  }
  if (distance < 1990 || distance >= 4000) return undefined;
  const sector = Math.round(distance / 60);
  const phase = sector % 11;
  const height = [14,15.8,22,26,23,17.5,16,20,28,24,18][phase]!;
  return {
    lane: (sector % 2 ? 1 : -1) * (finite ? [27,33,25,39,30,26,36,28,24,32,34][phase]! : 49 + sector * 17 % 31),
    height,
    radius: height * (.195 + .015 * (sector % 3)),
    trunkHeight: Math.max(4.4, height * .26),
    trunkWidth: .95 + height * .047,
  };
}

// Positions checked against five downward samples of the existing opaque snow shelf.
const GROVE_FOOTINGS = [
  [2064,36,4.145,14], [2202,-33,.947,17], [2364,-33,1.958,18], [2484,39,1.985,13],
  [2544,33,.621,16], [2730,-39,.741,20], [2844,42,3.138,16], [2970,-36,1.071,19],
  // Higher crowns tie the dark faces to the surrounding grove without obscuring the outer signs.
  [2293,38,4.079,16], [2356,46,12.055,14], [2536,42,7.505,17], [2608,-34,.526,14],
  [2635,-38,9.358,17], [2815,46,9.861,16], [2887,-38,12.137,13],
  // Upper switchbacks: rims surveyed around the full trunk footprint, not the sky backdrop.
  [3079,36,10.624,18], [3101,-44,10.532,14], [3145,-38,2.808,20],
  [3211,40,4.465,17], [3255,44,14.116,15], [3299,44,18.573,13],
  [3343,-38,8.481,20], [3387,-36,3.775,17], [3431,-40,11.482,16],
  [3497,36,6.843,21], [3563,40,14.177,16], [3651,-38,5.497,19],
  [3717,40,8.001,18], [3783,44,14.194,14], [3849,-38,18.523,15],
  // Six seated infill firs around the 3.300 km reference chase window.
  [3380,-35,3.361,18], [3450,-35,-.217,16], [3630,-35,-.412,17],
  [3440,35,4.263,18], [3510,35,4.609,16], [3695,35,-.279,18],
  // Second row on the actual snow shelves, behind the original shoulder trees.
  // Each seat was probed around its circular trunk footprint and checked for overlap.
  [3204,-43,13.668,15], [3281,43,20.128,16], [3338,52,1.971,14],
  [3357,-47,2.997,17], [3412,-48,4.711,15], [3466,46,7.378,13],
  [3592,-42,18.754,12], [3629,-52,1.588,18], [3667,-52,2.718,13],
  [3686,-51,2.728,16], [3705,51,6.321,19], [3743,49,9.364,14],
  // The late saddle only gets trees on measured exposed rock, never on the distant snow plane.
  [7522,-44,10.574,19], [7588,65,3.200,15], [7746,-43,5.086,17],
  [7783,44,5.263,10], [7830,44,9.865,13],
] as const;
// Nearer lake-facing clumps on the inland snow shelves only. The lake
// side stays open; measured five-point footings keep the trunk bases seated.
const LAKESHORE_FOOTINGS = [
  [915,-45,12.238,16], [998,-36,9.283,15], [1024,-36,11.294,21], [1058,-36,9.582,16],
  [1116,-33,1.232,19], [1144,-42,9.352,14], [1175,-36,5.469,17], [1205,-45,10.740,21],
  [1230,-51,4.243,14], [1262,-48,10.076,19], [1299,-39,9.299,18], [1377,-42,13.848,16],
] as const;
// Restore the dark fir silhouettes from the final reference window, in
// existing snow shelves outside the race area and the finish gantry.
const FINISH_FOOTINGS = [
  [8979,44,6.856,14], [9030,44,6.479,20], [9094,-44,3.601,18], [9145,-44,3.656,21],
  [9417,-44,6.045,16], [9472,44,9.402,18], [9523,44,5.2,15], [9587,-39,7.382,23],
  [9808,-44,4.298,15], [9859,-44,7.819,18], [9910,-44,9.968,21], [9931,44,3.11,18],
] as const;
// Last in the stream list, so the cheaper tier keeps its existing alternating companions.
const NEAR_BEND_FOOTINGS = [
  [3330,-35,3.098,18], [3671,-37,2.872,20], [3736,38,5.133,21],
] as const;
// Seated in the existing high snow shelves and their lower approaches, not in the sky floor.
const LATE_SADDLE_FOOTINGS = [
  [7328,39,5.818,20],
  [7445,-39,3.457,18],
  [7484,-48,5.298,15],
  [7627,84,23.246,24],
  [7718,-76,9.308,24],
  [7731,-39,5.052,17],
  [7770,-48,2.718,14],
  [7809,39,9.167,18],
  [7874,48,2.616,20],
  [7913,-39,4.155,17],
  [8043,76,24.603,20],
] as const;
// Depth behind the fast bends at 1.990-3.000 km, on the backs of the same shelves. Appended last, so
// every earlier fir keeps its Medium turn.
const BEND_ROW_FOOTINGS = [
  [2003,-40,9.888,16], [2004,40,4.789,16], [2015,-37,2.058,13], [2020,39,13.303,14], [2042,40,11.617,19],
  [2053,45,8.633,17], [2105,42,14.274,19], [2115,38,7.687,13], [2133,-41,17.963,14], [2146,-45,15.734,16],
  [2179,-43,19.294,19], [2193,-41,20.153,15], [2221,-42,20.374,15], [2236,-45,22.005,17], [2245,47,4.075,17],
  [2258,36,-0.849,14], [2281,49,7.378,16], [2294,50,7.335,17], [2345,46,12.504,15], [2366,41,5.493,14],
  [2376,-40,17.664,19], [2388,-40,15.238,16], [2415,-37,16.596,20], [2431,-41,20.884,17], [2461,-38,18.519,16],
  [2476,-40,20.743,14], [2499,39,9.304,17], [2511,41,9.119,15], [2523,41,8.021,18], [2551,43,12.034,16],
  [2589,52,3.316,18], [2594,36,5.528,15], [2611,-45,17.51,16], [2623,-48,12.283,16], [2647,-41,14.037,17],
  [2659,-44,14.888,17], [2703,-45,16.652,15], [2717,-45,18.083,15], [2735,45,24.578,15], [2742,36,-0.211,16],
  [2764,45,18.939,16], [2779,40,9.983,14], [2826,52,2.89,14], [2846,-45,2.241,16], [2853,51,-1.33,19],
  [2858,-36,7.936,18], [2900,-40,12.309,13], [2915,-40,16.857,17], [2944,-41,15.086,16], [2957,-39,15.42,18],
  [2960,44,7.156,15], [2975,42,21.869,16],
] as const;
export const AURORA_FIR_COMPANIONS = [...GROVE_FOOTINGS,...LAKESHORE_FOOTINGS,...FINISH_FOOTINGS,...NEAR_BEND_FOOTINGS,...LATE_SADDLE_FOOTINGS,...BEND_ROW_FOOTINGS].map(([station,lane,foot,height]) => ({
  station,lane,seat:foot+.96,height,radius:height*.21,trunkHeight:Math.max(4.4,height*.26),trunkWidth:.95+height*.047,
}));
export type AuroraFirCompanion = typeof AURORA_FIR_COMPANIONS[number];
export function auroraFirCompanions(first:number, last:number, quality:'low'|'medium'|'high') {
  return quality==='low' ? [] : AURORA_FIR_COMPANIONS.filter(({station},i)=>
    station>=first&&station<=last&&(station<1990||first>=1860)&&(quality==='high'||i%2===0));
}

// Only one rolling window can be drawn at a time. Medium has a shorter
// window and fewer companions; Low has none.
export function auroraFirCompanionCapacity(slots:number,step:number) {
  const last=Math.max(0,...AURORA_FIR_COMPANIONS.map(({station})=>station));
  let capacity=0;
  for(let first=0;first<=last;first+=step)
    capacity=Math.max(capacity,auroraFirCompanions(first,first+(slots-1)*step,'high').length);
  return capacity;
}
