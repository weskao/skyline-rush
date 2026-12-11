/** Optional work gets a painted frame and only the latest staged track owns it. */
export function createTrackPreviewWork(
  request = globalThis.requestAnimationFrame.bind(globalThis),
  unrequest = globalThis.cancelAnimationFrame.bind(globalThis),
) {
  let frame = 0;
  let job: AbortController | null = null;
  function cancel(): void {
    if (frame) unrequest(frame);
    frame = 0;
    job?.abort();
    job = null;
  }
  return {
    cancel,
    schedule(work: (signal: AbortSignal) => Promise<void>): void {
      cancel();
      const current = new AbortController();
      job = current;
      frame = request(() => {
        frame = request(() => {
          frame = 0;
          if (current.signal.aborted) return;
          void work(current.signal).finally(() => { if (job === current) job = null; });
        });
      });
    },
  };
}
