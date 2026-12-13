/** Wait for two rendered frames; cancel both stages on Garage exit. */
export function createGarageFrameQueue() {
  let frame: number | null = null, generation = 0;
  return {
    pending: () => frame !== null,
    schedule(callback: () => void): void {
      if (frame !== null) return;
      const token = ++generation;
      frame = requestAnimationFrame(() => {
        if (token !== generation) return;
        frame = requestAnimationFrame(() => {
          if (token !== generation) return;
          frame = null;
          callback();
        });
      });
    },
    cancel(): void {
      generation++;
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
    },
  };
}
