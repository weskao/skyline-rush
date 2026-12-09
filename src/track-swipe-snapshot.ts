/** Snapshot canvases are owned by the carousel, never by the WebGL renderer. */
export function releaseSwipeSnapshot(page: Element): void {
  if (page.tagName === 'CANVAS') (page as HTMLCanvasElement).width = (page as HTMLCanvasElement).height = 0;
}

export function captureSwipeFrame(worldCanvas: HTMLCanvasElement, id: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.dataset.swipeTrack = id;
  canvas.width = worldCanvas.width;
  canvas.height = worldCanvas.height;
  try {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Swipe snapshot context unavailable');
    context.drawImage(worldCanvas, 0, 0);
    return canvas;
  } catch (error) {
    releaseSwipeSnapshot(canvas);
    throw error;
  }
}
