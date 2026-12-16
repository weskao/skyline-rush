// Victory confetti: after a real 1st-place finish, paper confetti rains from the top of the screen
// over the results for a few seconds, then fades. One 2D canvas, one short-lived rAF loop, a capped
// pool; nothing is drawn by Three.js. The simulation below is pure so Node tests can drive it.
import type { VfxQuality } from './vfx-settings.ts';

type Range = readonly [min: number, max: number];
const range = (min: number, max: number): Range => Object.freeze([min, max] as const);

/** Every tuning knob of the effect. Positions and speeds are in viewport heights/widths, sizes in CSS px. */
export const CONFETTI_CONFIG = Object.freeze({
  count: 140, // most pieces alive at once on Medium/High/Ultra quality
  lowQualityScale: 0.3, // share of `count` on Low quality
  durationMs: 5000, // rain window: new pieces keep dropping from the top edge this long
  fadeOutMs: 1200, // after the window, the remaining pieces fade out over this time
  spawnPerSecond: 50, // new pieces per second at the full `count` (scaled with the budget)
  openingBurst: 0.35, // share of the budget dropped at once, staggered just above the top edge
  gravity: 0.9, // viewport heights / s²
  terminalVelocity: range(0.16, 0.3), // fall speed cap, viewport heights / s (paper flutters, it doesn't drop)
  drag: 1.6, // how fast the initial sideways toss settles, 1 / s
  toss: 0.05, // initial sideways speed, ± viewport widths / s
  wind: 0.012, // steady sideways drift, viewport widths / s
  sway: 0.05, // side-to-side flutter amplitude, viewport widths / s
  swayHz: range(0.5, 1.3),
  spinRadPerSec: range(-5, 5), // in-plane rotation
  flipHz: range(0.6, 1.8), // paper flip (vertical squash) cycles per second
  sizePx: range(6, 11), // piece width
  aspect: range(0.38, 0.62), // piece height = width × aspect
  maxPixelRatio: 2, // canvas resolution cap, whatever the screen's devicePixelRatio
  // Motorsport palette: podium gold, accent orange, telemetry cyan, white.
  colors: Object.freeze(['#ffce72', '#ffb02e', '#ff8966', '#6de6f4', '#ffffff']),
});

export interface ConfettiPiece {
  x: number; y: number; vx: number; vy: number; terminal: number;
  angle: number; spin: number; flip: number; flipSpeed: number; sway: number; swaySpeed: number;
  width: number; height: number; color: number;
}
export interface ConfettiState {
  readonly budget: number;
  particles: ConfettiPiece[];
  /** Recycled pieces, so the rain allocates nothing after the opening frames. */
  readonly pool: ConfettiPiece[];
  elapsedMs: number;
  spawnCarry: number;
  /** Global opacity: 1 during the rain, falling to 0 over the fade-out. */
  alpha: number;
}

/** Pieces to run: none while motion is calm (reduced motion, Comfort, VFX Off), far fewer on Low quality. */
export function confettiBudget(calm: boolean, quality: VfxQuality): number {
  if (calm) return 0;
  return quality === 'low' ? Math.round(CONFETTI_CONFIG.count * CONFETTI_CONFIG.lowQualityScale) : CONFETTI_CONFIG.count;
}

export const confettiPixelRatio = (devicePixelRatio: number): number =>
  Number.isFinite(devicePixelRatio) && devicePixelRatio > 1 ? Math.min(devicePixelRatio, CONFETTI_CONFIG.maxPixelRatio) : 1;

const between = ([min, max]: Range, random: () => number): number => min + (max - min) * random();

function spawn(state: ConfettiState, y: number, random: () => number): void {
  const c = CONFETTI_CONFIG;
  const piece = state.pool.pop() ?? {} as ConfettiPiece;
  piece.x = random() * 1.1 - 0.05; piece.y = y;
  piece.vx = (random() * 2 - 1) * c.toss; piece.vy = 0.02 + random() * 0.06; piece.terminal = between(c.terminalVelocity, random);
  piece.angle = random() * Math.PI * 2; piece.spin = between(c.spinRadPerSec, random);
  piece.flip = random() * Math.PI * 2; piece.flipSpeed = between(c.flipHz, random) * Math.PI * 2;
  piece.sway = random() * Math.PI * 2; piece.swaySpeed = between(c.swayHz, random) * Math.PI * 2;
  piece.width = between(c.sizePx, random); piece.height = piece.width * between(c.aspect, random);
  piece.color = Math.floor(random() * c.colors.length) % c.colors.length;
  state.particles.push(piece);
}

/** A new rain with its opening burst already placed above the top edge (y < 0). */
export function createConfettiState(budget: number, random: () => number = Math.random): ConfettiState {
  const state: ConfettiState = { budget, particles: [], pool: [], elapsedMs: 0, spawnCarry: 0, alpha: 1 };
  const opening = Math.round(budget * CONFETTI_CONFIG.openingBurst);
  for (let i = 0; i < opening; i++) spawn(state, -0.01 - random() * 0.25, random);
  return state;
}

/** Advances the rain by `dtMs`; returns false once it has finished (and stays finished). */
export function stepConfetti(state: ConfettiState, dtMs: number, random: () => number = Math.random): boolean {
  const c = CONFETTI_CONFIG;
  if (state.budget === 0 || state.alpha === 0) { state.particles.length = 0; return false; }
  const dt = dtMs / 1000;
  state.elapsedMs += dtMs;
  const { particles } = state;
  for (let i = particles.length - 1; i >= 0; i--) {
    const piece = particles[i]!;
    piece.vy = Math.min(piece.vy + c.gravity * dt, piece.terminal);
    piece.vx *= Math.max(0, 1 - c.drag * dt);
    piece.sway += piece.swaySpeed * dt;
    piece.x += (piece.vx + c.wind + Math.sin(piece.sway) * c.sway) * dt;
    piece.y += piece.vy * dt;
    piece.angle += piece.spin * dt;
    piece.flip += piece.flipSpeed * dt;
    if (piece.y > 1.05) { particles[i] = particles[particles.length - 1]!; particles.pop(); state.pool.push(piece); }
  }
  const raining = state.elapsedMs < c.durationMs;
  if (raining) {
    state.spawnCarry += dt * c.spawnPerSecond * state.budget / c.count;
    for (; state.spawnCarry >= 1; state.spawnCarry--) if (particles.length < state.budget) spawn(state, -0.01 - random() * 0.02, random);
  } else state.alpha = Math.max(0, 1 - (state.elapsedMs - c.durationMs) / c.fadeOutMs);
  if (raining || (state.alpha > 0 && particles.length > 0)) return true;
  state.alpha = 0;
  particles.length = 0;
  return false;
}

function draw(context: CanvasRenderingContext2D, state: ConfettiState, width: number, height: number, ratio: number): void {
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, context.canvas.width, context.canvas.height);
  context.globalAlpha = state.alpha;
  // One fillStyle change per colour, not per piece.
  const { colors } = CONFETTI_CONFIG;
  for (let index = 0; index < colors.length; index++) {
    context.fillStyle = colors[index]!;
    for (const piece of state.particles) {
      if (piece.color !== index) continue;
      const cos = Math.cos(piece.angle) * ratio, sin = Math.sin(piece.angle) * ratio, squash = Math.cos(piece.flip);
      context.setTransform(cos, sin, -sin * squash, cos * squash, piece.x * width * ratio, piece.y * height * ratio);
      context.fillRect(-piece.width / 2, -piece.height / 2, piece.width, piece.height);
    }
  }
}

export interface VictoryConfettiOptions {
  /** Whether the victory results are still the screen in view; checked every frame. */
  active(): boolean;
  /** Reduced motion, Comfort or VFX Off. */
  calm(): boolean;
  quality(): VfxQuality;
}

/** The DOM side: a pointer-transparent canvas over the results, created on first use and emptied when done. */
export function createVictoryConfetti({ active, calm, quality }: VictoryConfettiOptions) {
  let canvas: HTMLCanvasElement | null = null, context: CanvasRenderingContext2D | null = null;
  let state: ConfettiState | null = null, frame = 0, last = 0, width = 0, height = 0, ratio = 1;
  const budget = () => confettiBudget(calm(), quality());
  function resize(): void {
    if (!canvas) return;
    width = canvas.clientWidth; height = canvas.clientHeight; ratio = confettiPixelRatio(devicePixelRatio);
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
  }
  function stop(): void {
    if (frame) cancelAnimationFrame(frame);
    frame = 0; state = null;
    removeEventListener('resize', resize);
    // Zero size releases the bitmap; the hidden element is reused by the next win.
    if (canvas) { canvas.hidden = true; canvas.width = canvas.height = 0; }
  }
  function tick(now: number): void {
    frame = 0;
    if (document.hidden || !active() || budget() === 0) return stop();
    // A long gap (background tab, hitch) never fast-forwards the rain.
    const running = stepConfetti(state!, Math.min(Math.max(now - last, 0), 50));
    last = now;
    draw(context!, state!, width, height, ratio);
    if (running) frame = requestAnimationFrame(tick);
    else stop();
  }
  function createCanvas(): HTMLCanvasElement {
    const layer = document.createElement('canvas');
    layer.className = 'victory-confetti';
    layer.setAttribute('aria-hidden', 'true');
    layer.style.position = 'fixed';
    layer.style.inset = '0';
    layer.style.width = layer.style.height = '100%';
    layer.style.zIndex = '4'; // after #app in the DOM, so just above the results overlay (also z-index 4)
    layer.style.pointerEvents = 'none';
    document.body.append(layer);
    return layer;
  }
  return {
    /** Starts the rain unless it is already running or motion settings rule it out. */
    start(): void {
      const count = budget();
      if (frame || count === 0 || document.hidden) return;
      canvas ??= createCanvas();
      context ??= canvas.getContext('2d');
      if (!context) return;
      state = createConfettiState(count);
      canvas.hidden = false;
      resize();
      addEventListener('resize', resize);
      last = performance.now();
      frame = requestAnimationFrame(tick);
    },
    stop,
  };
}
