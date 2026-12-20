// Victory confetti: after a real 1st-place finish, two confetti cannons fire from the bottom corners and paper and
// streamers rain from the finish through the results, then fade. One 2D canvas, one short-lived rAF loop, capped pools; nothing is
// drawn by Three.js. The simulation lives in victory-confetti-sim.ts and is pure so Node tests can drive it.
import type { VfxQuality } from './vfx-settings.ts';
import { CONFETTI_CONFIG } from './victory-confetti-config.ts';
import { createConfettiState, resizeConfetti, stepConfetti, type ConfettiState, type Streamer } from './victory-confetti-sim.ts';

export { CONFETTI_CONFIG } from './victory-confetti-config.ts';
export { createConfettiState, resizeConfetti, stepConfetti } from './victory-confetti-sim.ts';
export type { ConfettiPiece, ConfettiState, Streamer } from './victory-confetti-sim.ts';

/** Pieces to run: none while motion is calm (reduced motion, Comfort, VFX Off), far fewer on Low quality. */
export function confettiBudget(calm: boolean, quality: VfxQuality): number {
  if (calm) return 0;
  return quality === 'low' ? Math.round(CONFETTI_CONFIG.count * CONFETTI_CONFIG.lowQualityScale) : CONFETTI_CONFIG.count;
}

export const confettiPixelRatio = (devicePixelRatio: number): number =>
  Number.isFinite(devicePixelRatio) && devicePixelRatio > 1 ? Math.min(devicePixelRatio, CONFETTI_CONFIG.maxPixelRatio) : 1;

/** The face colour and the darker back of the same paper, so a turning piece reads as a thin sheet. */
export function paperShades(hex: string): readonly [front: string, back: string] {
  const value = Number.parseInt(hex.slice(1), 16), dim = (shift: number) => Math.round(((value >> shift) & 255) * .62);
  return [hex, `rgb(${dim(16)}, ${dim(8)}, ${dim(0)})`];
}
const SHADES = CONFETTI_CONFIG.colors.map(paperShades);
const GLINT = '#fffbea', TWIST_STEP = .55;

function addStreamerSide(context: CanvasRenderingContext2D, streamer: Streamer, back: boolean, ratio: number): boolean {
  const p = streamer.points, count = p.length / 2;
  let added = false;
  for (let i = 0; i < count - 1; i++) {
    const half = streamer.width / 2, from = half * Math.cos(streamer.twist + i * TWIST_STEP), to = half * Math.cos(streamer.twist + (i + 1) * TWIST_STEP);
    if ((from + to < 0) !== back) continue;
    const x0 = p[i * 2]!, y0 = p[i * 2 + 1]!, x1 = p[i * 2 + 2]!, y1 = p[i * 2 + 3]!;
    const length = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / length, ny = (x1 - x0) / length;
    context.moveTo((x0 + nx * from) * ratio, (y0 + ny * from) * ratio);
    context.lineTo((x1 + nx * to) * ratio, (y1 + ny * to) * ratio);
    context.lineTo((x1 - nx * to) * ratio, (y1 - ny * to) * ratio);
    context.lineTo((x0 - nx * from) * ratio, (y0 - ny * from) * ratio);
    context.closePath();
    added = true;
  }
  return added;
}

function drawPieces(context: CanvasRenderingContext2D, state: ConfettiState, ratio: number, color: number, back: boolean | null): void {
  const { width, height } = state;
  for (const piece of state.particles) {
    const squash = Math.cos(piece.flip), glint = piece.foil && Math.abs(squash) > .88;
    if (back === null ? !glint : glint || piece.color !== color || (squash < 0) !== back) continue;
    const cos = Math.cos(piece.angle) * ratio, sin = Math.sin(piece.angle) * ratio;
    context.setTransform(cos, sin, -sin * squash, cos * squash, piece.x * width * ratio, piece.y * height * ratio);
    if (piece.shape === 'circle') { context.beginPath(); context.arc(0, 0, piece.width / 2, 0, Math.PI * 2); context.fill(); }
    else context.fillRect(-piece.width / 2, -piece.height / 2, piece.width, piece.height);
  }
}

/** Paints one frame of the show; `ratio` is the canvas pixels per CSS px. */
export function drawConfetti(context: CanvasRenderingContext2D, state: ConfettiState, ratio: number): void {
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, context.canvas.width, context.canvas.height);
  context.globalAlpha = state.alpha;
  // One fill per colour and side for the streamers, one fillStyle change per colour and side for the pieces.
  for (let color = 0; color < SHADES.length; color++) {
    for (const back of [false, true]) {
      context.fillStyle = SHADES[color]![back ? 1 : 0];
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.beginPath();
      let any = false;
      for (const streamer of state.streamers) if (streamer.color === color) any = addStreamerSide(context, streamer, back, ratio) || any;
      if (any) context.fill();
      drawPieces(context, state, ratio, color, back);
    }
  }
  context.fillStyle = GLINT;
  drawPieces(context, state, ratio, -1, null);
}

export interface VictoryConfettiOptions {
  /** Whether the completed race still owns the screen; checked every frame. */
  active(): boolean;
  /** Reduced motion, Comfort or VFX Off. */
  calm(): boolean;
  quality(): VfxQuality;
}

/** A pointer-transparent canvas over the finish and results, created on first use and emptied when done. */
export function createVictoryConfetti({ active, calm, quality }: VictoryConfettiOptions) {
  let canvas: HTMLCanvasElement | null = null, context: CanvasRenderingContext2D | null = null;
  let state: ConfettiState | null = null, frame = 0, last = 0, width = 0, height = 0, ratio = 1;
  const budget = () => confettiBudget(calm(), quality());
  function resize(): void {
    if (!canvas) return;
    width = canvas.clientWidth; height = canvas.clientHeight; ratio = confettiPixelRatio(devicePixelRatio);
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    if (state) resizeConfetti(state, { width, height });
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
    // A long gap (background tab, hitch) never fast-forwards the show.
    const running = stepConfetti(state!, Math.min(Math.max(now - last, 0), 50));
    last = now;
    drawConfetti(context!, state!, ratio);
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
    /** Starts the show unless it is already running or motion settings rule it out. */
    start(): void {
      const count = budget();
      if (frame || count === 0 || document.hidden) return;
      canvas ??= createCanvas();
      context ??= canvas.getContext('2d');
      if (!context) return;
      canvas.hidden = false;
      resize();
      state = createConfettiState(count, Math.random, { width, height });
      addEventListener('resize', resize);
      last = performance.now();
      frame = requestAnimationFrame(tick);
    },
    stop,
  };
}
