// Every tuning knob of the victory confetti. Positions and speeds are in viewport heights/widths, sizes in CSS px.
type Range = readonly [min: number, max: number];
const range = (min: number, max: number): Range => [min, max] as const;

function freezeDeep<T>(value: T): T {
  if (value && typeof value === 'object') Object.values(value).forEach(freezeDeep);
  return Object.freeze(value);
}

export const CONFETTI_CONFIG = freezeDeep({
  count: 200, // most pieces alive at once on Medium/High/Ultra quality
  lowQualityScale: 0.3, // share of `count` (and of the streamers) on Low quality
  durationMs: 12500, // show window: cannons fire and paper keeps raining this long
  fadeOutMs: 3000, // after the window, whatever is still in the air fades out over this time
  spawnPerSecond: 55, // new pieces per second from the top edge at the full `count`
  openingBurst: 0.3, // share of the budget already falling from just above the top edge on the first frame
  gravity: 0.9, // viewport heights / s²
  terminalVelocity: range(0.15, 0.32), // fall speed cap, viewport heights / s (paper flutters, it doesn't drop)
  drag: 1.6, // how fast a sideways toss settles, 1 / s
  toss: 0.05, // initial sideways speed of the rain, ± viewport widths / s
  wind: 0.012, // steady sideways drift, viewport widths / s
  sway: 0.05, // side-to-side flutter amplitude, viewport widths / s
  swayHz: range(0.5, 1.3),
  spinRadPerSec: range(-5, 5), // in-plane rotation
  flipHz: range(0.6, 1.9), // paper flip (vertical squash) cycles per second
  sizePx: range(6, 11), // piece width at depth 1
  aspect: range(0.38, 0.62), // rectangle height = width × aspect
  stripPx: { length: range(12, 24), width: range(2.4, 3.6) }, // short curls of streamer paper
  depth: range(0.65, 1.35), // near pieces are bigger and fall a little faster than far ones
  shapes: [['rect', .5], ['square', .14], ['circle', .12], ['strip', .24]] as const,
  foilShare: 0.16, // metallic pieces that flash white as they face the light
  streamer: {
    count: 34, // most streamers alive at once at the full budget
    perSecond: 3, // new streamers per second from the top edge
    openingShare: 0.3, // share already falling on the first frame
    segments: 16, // body points
    lengthPx: range(22, 90), // short twists to longer ribbons, skewed towards the short end
    widthPx: range(5, 8),
    terminalVelocity: range(0.09, 0.16), // ribbon is all drag: it falls slower than paper
    gravityScale: 0.7,
    sway: 0.12, swayHz: range(0.3, 0.75),
    twistHz: range(0.7, 1.5), // how fast the ribbon turns over along its length
    curl: range(-0.5, 0.5), // bend per segment (rad): the spiral of a falling ribbon
    lift: 40, // px / s of air pushing the tail up behind a falling head
  },
  // Two cannons at the bottom corners: speed in viewport heights / s, angle above the horizontal, towards the middle.
  cannon: {
    speed: range(1.2, 1.9), angle: range(48, 74), drag: 1.8,
    pieceShare: 0.3, streamerShare: 0.25, // of the budget, per side, for a full-size shot
    volleys: [[0, 1], [2600, .7], [6200, .6]] as const, // [ms after the start, size]
  },
  maxPixelRatio: 2, // canvas resolution cap, whatever the screen's devicePixelRatio
  // Podium gold, accent orange, telemetry cyan and white, with pink, violet and lime for a party.
  colors: ['#ffce72', '#ffb02e', '#ff8966', '#6de6f4', '#ffffff', '#ff5fa2', '#9b87ff', '#8dff9e'],
});
