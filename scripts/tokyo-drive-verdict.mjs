// This verdict is route evidence only. It does not certify the screenshots or physical devices.
export function tokyoDriveVerdict({
  route, finished, resultsVisible, partial = false, errors = [], resets = 0,
  branchTransitions = [], flight = {},
}) {
  const issues = [];
  if (partial) issues.push('diagnostic-only run');
  if (!finished || !resultsVisible) issues.push('did not reach the visible Results screen');
  if (errors.length || resets) issues.push('render/page error or route reset');
  if (route === 'A' || route === 'B') {
    const [branch] = branchTransitions;
    if (branchTransitions.length !== 1 || branch?.id !== route ||
        !Number.isFinite(branch.enter) || !Number.isFinite(branch.exit) || branch.exit <= branch.enter) {
      issues.push('missing ordered entry and exit for ground shortcut ' + route);
    }
  } else if (branchTransitions.length) issues.push('unexpected ground shortcut');
  const { gate = {}, runs = [], touchdown } = flight;
  if (route === 'flight') {
    const [run = {}] = runs;
    const { beforeEntry, enter, last, exit } = run;
    if (runs.length !== 1 || ![gate.from, gate.to, beforeEntry, enter, last, exit, touchdown].every(Number.isFinite) ||
        !(beforeEntry < gate.from && gate.from <= enter && enter <= last && last < gate.to &&
          gate.to <= exit && exit <= touchdown)) {
      issues.push('missing continuous flight corridor entry-to-exit and touchdown on the main route');
    }
  } else if (runs.length) issues.push('unexpected flight corridor');
  return { complete: issues.length === 0, issues };
}

export function isFlightCorridorSample(car, gate, halfWidth, altitudeTolerance) {
  return !car.tokyoShortcut && !!gate && car.distance >= gate.from && car.distance < gate.to &&
    Math.abs(car.x - gate.x) < halfWidth && Math.abs(car.altitude - gate.altitude) < altitudeTolerance;
}
