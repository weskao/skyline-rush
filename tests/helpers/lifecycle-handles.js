// Install before app scripts. Keep only numeric browser handles, so the probe cannot retain detached owners.
export function countLifecycleHandles() {
  const rafs = new Set(), timers = new Set(), intervals = new Set();
  const raf = window.requestAnimationFrame.bind(window), cancel = window.cancelAnimationFrame.bind(window);
  window.requestAnimationFrame = callback => {
    const id = raf(time => { rafs.delete(id); callback(time); });
    rafs.add(id);
    return id;
  };
  window.cancelAnimationFrame = id => { rafs.delete(id); cancel(id); };
  const timeout = window.setTimeout.bind(window), interval = window.setInterval.bind(window);
  window.setTimeout = (callback, delay, ...args) => {
    if (typeof callback !== 'function') return timeout(callback, delay, ...args);
    const id = timeout(function () { timers.delete(id); callback.apply(this, args); }, delay);
    timers.add(id);
    return id;
  };
  window.setInterval = (...args) => { const id = interval(...args); intervals.add(id); return id; };
  for (const key of ['clearTimeout', 'clearInterval']) {
    const clear = window[key].bind(window);
    window[key] = id => { timers.delete(id); intervals.delete(id); clear(id); };
  }
  window.lifecycleHandles = () => ({ rafs: rafs.size, timeouts: timers.size, intervals: intervals.size });
}
