// Pure summary for the Garage interaction sample (`make garage-perf`). Runs in Node on what the page recorded.
const LONG_TASK_MS = 50;
const round = value => Number(value.toFixed(1));
const blocking = task => Math.max(0, task.duration - LONG_TASK_MS);

/** Nearest-rank percentile; 0 when there are no samples. */
export function percentile(values, p) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)];
}

function tally(tasks) {
  return {
    longTasks: tasks.length,
    totalBlockingMs: Math.round(tasks.reduce((sum, task) => sum + blocking(task), 0)),
    longestTaskMs: Math.round(tasks.reduce((max, task) => Math.max(max, task.duration), 0)),
  };
}

/**
 * `frames`: rAF intervals (ms). `longTasks`: { startTime, duration }. `steps`: { name, at } in start order, each
 * running until the next one or `end`. A long task is charged to the step that was running when it started, so
 * splitting one stall into several shorter ones shows as more tasks with similar blocking time.
 */
export function summarizeGaragePerf({ frames, longTasks, steps, end }) {
  const overall = tally(longTasks);
  return {
    frames: frames.length,
    frameP50Ms: round(percentile(frames, 0.5)),
    frameP95Ms: round(percentile(frames, 0.95)),
    longTasks: overall.longTasks,
    longTaskTotalMs: Math.round(longTasks.reduce((sum, task) => sum + task.duration, 0)),
    totalBlockingMs: overall.totalBlockingMs,
    longestTaskMs: overall.longestTaskMs,
    steps: steps.map((step, index) => {
      const until = steps[index + 1]?.at ?? end;
      return { name: step.name, ...tally(longTasks.filter(task => task.startTime >= step.at && task.startTime < until)) };
    }),
  };
}
