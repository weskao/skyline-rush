// The victory confetti simulation, pure so Node tests can drive it: paper pieces in four cuts and depths, foil
// that glints as it turns, and curling paper streamers of mixed lengths. Two confetti cannons fire from the bottom
// corners while paper keeps raining from the top. Pieces live in viewport units (x by width, y by height);
// streamer bodies follow their heads in CSS px so a streamer keeps its length on any screen.
import { CONFETTI_CONFIG as C } from './victory-confetti-config.ts';

type Range = readonly [min: number, max: number];
const between = ([min, max]: Range, random: () => number): number => min + (max - min) * random();

export type PieceShape = 'rect' | 'square' | 'circle' | 'strip';
export interface ConfettiPiece {
  x: number; y: number; vx: number; vy: number; terminal: number;
  angle: number; spin: number; flip: number; flipSpeed: number; sway: number; swaySpeed: number;
  width: number; height: number; color: number; shape: PieceShape; foil: boolean; depth: number;
}
export interface Streamer {
  x: number; y: number; vx: number; vy: number; terminal: number; sway: number; swaySpeed: number;
  twist: number; twistSpeed: number; curl: number; segment: number; width: number; color: number;
  /** Body points in CSS px, head first. */
  readonly points: Float64Array;
}
export interface ConfettiState {
  readonly budget: number;
  readonly streamerBudget: number;
  particles: ConfettiPiece[];
  streamers: Streamer[];
  /** Recycled pieces and streamers, so the show allocates nothing after its opening frames. */
  readonly pool: ConfettiPiece[];
  readonly streamerPool: Streamer[];
  elapsedMs: number;
  spawnCarry: number;
  streamerCarry: number;
  volley: number;
  /** Global opacity: 1 during the show, falling to 0 over the fade-out. */
  alpha: number;
  width: number;
  height: number;
}

function pickShape(random: () => number): PieceShape {
  let roll = random();
  for (const [shape, share] of C.shapes) if ((roll -= share) <= 0) return shape;
  return 'rect';
}

function spawnPiece(state: ConfettiState, x: number, y: number, vx: number, vy: number, random: () => number): void {
  const piece = state.pool.pop() ?? {} as ConfettiPiece;
  const shape = pickShape(random), depth = between(C.depth, random);
  piece.x = x; piece.y = y; piece.vx = vx; piece.vy = vy; piece.depth = depth;
  piece.terminal = between(C.terminalVelocity, random) * (.7 + .3 * depth);
  piece.angle = random() * Math.PI * 2; piece.spin = between(C.spinRadPerSec, random);
  piece.flip = random() * Math.PI * 2; piece.flipSpeed = between(C.flipHz, random) * Math.PI * 2;
  piece.sway = random() * Math.PI * 2; piece.swaySpeed = between(C.swayHz, random) * Math.PI * 2;
  piece.shape = shape; piece.foil = random() < C.foilShare;
  const size = between(C.sizePx, random) * depth;
  if (shape === 'strip') { piece.width = between(C.stripPx.length, random) * depth; piece.height = between(C.stripPx.width, random) * depth; }
  else if (shape === 'rect') { piece.width = size; piece.height = size * between(C.aspect, random); }
  else { piece.width = piece.height = size * (shape === 'circle' ? .8 : .85); }
  piece.color = Math.floor(random() * C.colors.length) % C.colors.length;
  state.particles.push(piece);
}

function spawnStreamer(state: ConfettiState, x: number, y: number, vx: number, vy: number, random: () => number): void {
  const s = C.streamer, segments = s.segments;
  const streamer = state.streamerPool.pop() ?? { points: new Float64Array(segments * 2) } as Streamer;
  streamer.x = x; streamer.y = y; streamer.vx = vx; streamer.vy = vy; streamer.terminal = between(s.terminalVelocity, random);
  streamer.sway = random() * Math.PI * 2; streamer.swaySpeed = between(s.swayHz, random) * Math.PI * 2;
  streamer.twist = random() * Math.PI * 2; streamer.twistSpeed = between(s.twistHz, random) * Math.PI * 2;
  streamer.curl = between(s.curl, random);
  // Mostly short and medium streamers, with a few long ones: lengths skew towards the low end.
  streamer.segment = (s.lengthPx[0] + (s.lengthPx[1] - s.lengthPx[0]) * random() ** 1.6) / (segments - 1);
  streamer.width = between(s.widthPx, random);
  streamer.color = Math.floor(random() * C.colors.length) % C.colors.length;
  // The body starts trailing behind the head, opposite its direction of travel.
  const headX = x * state.width, headY = y * state.height, speed = Math.hypot(vx * state.width, vy * state.height) || 1;
  const backX = -vx * state.width / speed, backY = vy === 0 && vx === 0 ? -1 : -vy * state.height / speed;
  streamer.points[0] = headX; streamer.points[1] = headY;
  for (let i = 1; i < segments; i++) { // walk the body one segment at a time, turning by the curl
    const bend = streamer.curl * i, x = backX * Math.cos(bend) - backY * Math.sin(bend), y = backX * Math.sin(bend) + backY * Math.cos(bend);
    streamer.points[i * 2] = streamer.points[i * 2 - 2]! + x * streamer.segment;
    streamer.points[i * 2 + 1] = streamer.points[i * 2 - 1]! + y * streamer.segment;
  }
  state.streamers.push(streamer);
}

/** A cannon shot from a bottom corner: pieces and streamers fanned up and in towards the middle. */
function fireCannon(state: ConfettiState, side: -1 | 1, share: number, random: () => number): void {
  const { cannon } = C, x = side < 0 ? -.02 : 1.02;
  const pieces = Math.round(state.budget * cannon.pieceShare * share), streamers = Math.round(state.streamerBudget * cannon.streamerShare * share);
  const shot = () => {
    const speed = between(cannon.speed, random), angle = between(cannon.angle, random) * Math.PI / 180;
    // Speeds are in viewport heights; the sideways part is converted so the fan keeps its angle on any aspect.
    return { vx: -side * Math.cos(angle) * speed * state.height / state.width, vy: -Math.sin(angle) * speed };
  };
  for (let i = 0; i < pieces && state.particles.length < state.budget; i++) {
    const { vx, vy } = shot();
    spawnPiece(state, x, 1.01 + random() * .02, vx, vy, random);
  }
  for (let i = 0; i < streamers && state.streamers.length < state.streamerBudget; i++) {
    const { vx, vy } = shot();
    spawnStreamer(state, x, 1.02, vx * .9, vy * .9, random);
  }
}

export interface ConfettiViewport { width: number; height: number }

/** A new show: the opening rain placed above the top edge and both cannons' first shot on their way. */
export function createConfettiState(
  budget: number, random: () => number = Math.random, viewport: ConfettiViewport = { width: 1000, height: 700 },
): ConfettiState {
  const streamerBudget = Math.round(budget * C.streamer.count / C.count);
  const state: ConfettiState = { budget, streamerBudget, particles: [], streamers: [], pool: [], streamerPool: [], elapsedMs: 0,
    spawnCarry: 0, streamerCarry: 0, volley: 0, alpha: 1, width: Math.max(1, viewport.width), height: Math.max(1, viewport.height) };
  const opening = Math.round(budget * C.openingBurst);
  for (let i = 0; i < opening; i++) spawnPiece(state, random() * 1.1 - .05, -.01 - random() * .25, (random() * 2 - 1) * C.toss, .02 + random() * .06, random);
  for (let i = 0; i < Math.round(streamerBudget * C.streamer.openingShare); i++) {
    spawnStreamer(state, random() * 1.1 - .05, -.02 - random() * .2, (random() * 2 - 1) * C.toss, .02, random);
  }
  fireVolleys(state, random);
  return state;
}

export function resizeConfetti(state: ConfettiState, viewport: ConfettiViewport): void {
  state.width = Math.max(1, viewport.width);
  state.height = Math.max(1, viewport.height);
}

function fireVolleys(state: ConfettiState, random: () => number): void {
  if (state.budget === 0) return;
  while (state.volley < C.cannon.volleys.length && state.elapsedMs >= C.cannon.volleys[state.volley]![0]) {
    const [, share] = C.cannon.volleys[state.volley++]!;
    fireCannon(state, -1, share, random);
    fireCannon(state, 1, share, random);
  }
}

function stepPiece(piece: ConfettiPiece, dt: number): void {
  // A rising shot is all air drag; once it tips over, paper settles into its slow flutter.
  const drag = piece.vy < 0 ? C.cannon.drag : C.drag;
  if (piece.vy < 0) piece.vy *= Math.max(0, 1 - drag * dt);
  piece.vy = Math.min(piece.vy + C.gravity * dt, piece.terminal);
  piece.vx *= Math.max(0, 1 - drag * dt);
  piece.sway += piece.swaySpeed * dt;
  // Paper flutters across as it tips: the sideways drift follows the flip, not just a fixed sine.
  piece.x += (piece.vx + C.wind + Math.sin(piece.sway) * C.sway * (.6 + .4 * Math.abs(Math.cos(piece.flip)))) * dt;
  piece.y += piece.vy * dt;
  piece.angle += piece.spin * dt;
  piece.flip += piece.flipSpeed * dt;
}

function stepStreamer(streamer: Streamer, dt: number, width: number, height: number): void {
  const s = C.streamer;
  if (streamer.vy < 0) streamer.vy *= Math.max(0, 1 - C.cannon.drag * dt);
  streamer.vy = Math.min(streamer.vy + C.gravity * s.gravityScale * dt, streamer.terminal);
  streamer.vx *= Math.max(0, 1 - C.drag * dt);
  streamer.sway += streamer.swaySpeed * dt;
  streamer.twist += streamer.twistSpeed * dt;
  streamer.x += (streamer.vx + C.wind + Math.sin(streamer.sway) * s.sway) * dt;
  streamer.y += streamer.vy * dt;
  const p = streamer.points;
  p[0] = streamer.x * width; p[1] = streamer.y * height;
  // Each point hangs one segment behind the last; the curl turns the body into the spiral of falling ribbon.
  const curl = streamer.curl * Math.sin(streamer.twist * .5);
  for (let i = 1; i < p.length / 2; i++) {
    let dx = p[i * 2]! - p[i * 2 - 2]!, dy = p[i * 2 + 1]! - p[i * 2 - 1]! - s.lift * dt;
    const length = Math.hypot(dx, dy) || 1, cos = Math.cos(curl * dt * 14), sin = Math.sin(curl * dt * 14);
    [dx, dy] = [(dx * cos - dy * sin) / length, (dx * sin + dy * cos) / length];
    p[i * 2] = p[i * 2 - 2]! + dx * streamer.segment;
    p[i * 2 + 1] = p[i * 2 - 1]! + dy * streamer.segment;
  }
}

/** Advances the show by `dtMs`; returns false once it has finished (and stays finished). */
export function stepConfetti(state: ConfettiState, dtMs: number, random: () => number = Math.random): boolean {
  if (state.budget === 0 || state.alpha === 0) { state.particles.length = 0; state.streamers.length = 0; return false; }
  const dt = dtMs / 1000;
  state.elapsedMs += dtMs;
  const { particles, streamers, width, height } = state;
  for (let i = particles.length - 1; i >= 0; i--) {
    const piece = particles[i]!;
    stepPiece(piece, dt);
    if (piece.y > 1.05 && piece.vy > 0) { particles[i] = particles[particles.length - 1]!; particles.pop(); state.pool.push(piece); }
  }
  for (let i = streamers.length - 1; i >= 0; i--) {
    const streamer = streamers[i]!;
    stepStreamer(streamer, dt, width, height);
    // Gone once the whole body, tail included, has left the bottom edge.
    let top = Infinity;
    for (let k = 1; k < streamer.points.length; k += 2) top = Math.min(top, streamer.points[k]!);
    if (top > height * 1.02 && streamer.vy > 0) { streamers[i] = streamers[streamers.length - 1]!; streamers.pop(); state.streamerPool.push(streamer); }
  }
  const raining = state.elapsedMs < C.durationMs;
  if (raining) {
    fireVolleys(state, random);
    state.spawnCarry += dt * C.spawnPerSecond * state.budget / C.count;
    for (; state.spawnCarry >= 1; state.spawnCarry--) {
      if (particles.length < state.budget) spawnPiece(state, random() * 1.1 - .05, -.01 - random() * .02, (random() * 2 - 1) * C.toss, .02 + random() * .06, random);
    }
    state.streamerCarry += dt * C.streamer.perSecond * state.streamerBudget / C.streamer.count;
    for (; state.streamerCarry >= 1; state.streamerCarry--) {
      if (streamers.length < state.streamerBudget) spawnStreamer(state, random() * 1.1 - .05, -.02, (random() * 2 - 1) * C.toss, .02, random);
    }
  } else state.alpha = Math.max(0, 1 - (state.elapsedMs - C.durationMs) / C.fadeOutMs);
  if (raining || (state.alpha > 0 && (particles.length > 0 || streamers.length > 0))) return true;
  state.alpha = 0;
  particles.length = 0;
  streamers.length = 0;
  return false;
}
