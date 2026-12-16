/** Build-time fallback, matching the disabled Wave 3 experience. No rim catalog or GLB loader. */
export function createWheelRimRenderer(..._args: Parameters<typeof import('./wheel-rim-renderer.ts').createWheelRimRenderer>) {
  return {
    frame() {}, clear() {}, prepare() {}, release() {}, prime() {}, dispose() {},
    prepareOpening() {}, endOpening() {},
    drawOpening<T>(_host: unknown, _look: number, submit: () => T) { return submit(); },
  };
}
