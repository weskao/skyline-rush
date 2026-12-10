import { createGarageFrameQueue } from './garage-frame-queue.ts';

export interface GarageInspectionWorld {
  inspectCosmeticPreview?(): {
    effectsVisible: boolean; voidBeams: boolean; launchPattern: number; launchPreviewActive: boolean;
    thrusterPattern: number; airflowPattern: number; trailPattern: number;
  };
  /** `frame`: renderer frame count on the Home preview, so a sample can tell a new render from the last one. */
  inspectGarageStudio?(): { minX: number; maxX: number; minY: number; maxY: number; inFrame: boolean; frame?: number } | null;
  inspectRenderLoad?(): { drawCalls: number; triangles: number };
  inspectPrograms?(): number;
}

export function createGaragePreviewInspection(garageScreen: HTMLDialogElement, preview: HTMLElement, getWorld: () => GarageInspectionWorld | null | undefined) {
  const inspectionQueue = createGarageFrameQueue();
  let studioViewGeneration = 0;
  const MAX_SETTLE_SAMPLES = 20; // frame pairs to wait for steady framing; an orbit view never rests
  type StudioBounds = { minX: number; maxX: number; minY: number; maxY: number; frame?: number };
  // Equal bounds from the same frame prove nothing: the camera has not moved yet because nothing was drawn.
  const steady = (a: StudioBounds, b: StudioBounds): boolean => (b.frame === undefined || b.frame !== a.frame) &&
    Math.abs(a.minX - b.minX) + Math.abs(a.maxX - b.maxX) + Math.abs(a.minY - b.minY) + Math.abs(a.maxY - b.maxY) < .02;
  /** Publishes the car's framing once two samples agree: a slow runner is still easing, loading or resizing at the first. */
  function inspectStudioAfterFrame(previous?: StudioBounds, tries = 0) {
    if (inspectionQueue.pending() || !garageScreen.open) return;
    const started = studioViewGeneration;
    inspectionQueue.schedule(() => {
      if (!garageScreen.open) return;
      if (started !== studioViewGeneration) { inspectStudioAfterFrame(); return; } // the view changed while waiting: sample the new camera
      const bounds = getWorld()?.inspectGarageStudio?.();
      if (bounds && tries < MAX_SETTLE_SAMPLES && !(previous && steady(previous, bounds))) { inspectStudioAfterFrame(bounds, tries + 1); return; }
      if (bounds) {
        preview.dataset.carInFrame = String(bounds.inFrame);
        preview.dataset.carBounds = JSON.stringify({ ...bounds, frame: undefined });
      }
      const load = getWorld()?.inspectRenderLoad?.();
      if (load) {
        preview.dataset.drawCalls = String(load.drawCalls);
        preview.dataset.triangles = String(load.triangles);
      }
      const cosmetics = getWorld()?.inspectCosmeticPreview?.();
      if (cosmetics) {
        preview.dataset.gpuEffectsVisible = String(cosmetics.effectsVisible);
        preview.dataset.gpuVoidBeams = String(cosmetics.voidBeams);
        preview.dataset.gpuLaunchPattern = String(cosmetics.launchPattern);
        preview.dataset.launchPreviewActive = String(cosmetics.launchPreviewActive);
        preview.dataset.gpuThrusterPattern = String(cosmetics.thrusterPattern);
        preview.dataset.gpuAirflowPattern = String(cosmetics.airflowPattern);
        preview.dataset.gpuTrailPattern = String(cosmetics.trailPattern);
      }
      const programs = getWorld()?.inspectPrograms?.();
      if (programs !== undefined) preview.dataset.shaderPrograms = String(programs);
    });
  }
  return { inspect: inspectStudioAfterFrame, invalidate() { studioViewGeneration++; }, cancel: inspectionQueue.cancel };
}
