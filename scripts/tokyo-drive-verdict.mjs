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
  const { gate = {}, runs = [], touchdown, stepSeconds } = flight;
  let corridorTrace;
  if (route === 'flight') {
    const [run = {}] = runs;
    const { beforeEntry, enter, last, exit } = run;
    if (runs.length !== 1 || ![gate.from, gate.to, beforeEntry, enter, last, exit, touchdown].every(Number.isFinite) ||
        !(beforeEntry < gate.from && gate.from <= enter && enter <= last && last < gate.to &&
          gate.to <= exit && exit <= touchdown)) {
      issues.push('missing flight corridor entry-to-exit and touchdown on the main route');
    }
    corridorTrace = checkCorridorTrace(run, gate, stepSeconds);
    if (!corridorTrace.continuous) issues.push('flight corridor native-step trace is missing or discontinuous');
  } else if (runs.length) issues.push('unexpected flight corridor');
  return { complete: issues.length === 0, issues, ...(corridorTrace && { corridorTrace }) };
}

export function isFlightCorridorSample(car, gate, halfWidth, altitudeTolerance) {
  return !car.tokyoShortcut && !!gate && car.distance >= gate.from && car.distance < gate.to &&
    Math.abs(car.x - gate.x) < halfWidth && Math.abs(car.altitude - gate.altitude) < altitudeTolerance;
}

// FLY key law: release for the height the climb will still coast to (native glide is 7 m/s²). Judging the present
// height instead coasted 3.5 m past the release, out of the corridor's top at 2.581 km.
export function holdFly(car, altitude) {
  return (car.altitude ?? 0) + car.verticalSpeed * Math.abs(car.verticalSpeed) / 14 < altitude;
}

// The corridor's height, lowered to pass under the lowest rail bridge across it: a car above `under` stops at its face.
export function flightHeight(gate, roofs) {
  return Math.min(gate.altitude, ...roofs.filter(roof => !roof.branch && roof.to > gate.from && roof.from < gate.to).map(roof => roof.under - .5));
}

// A flown shortcut: hold `height`, and only a car already stopped at a deck's face, or under the deck, stays below it.
export function shortcutHeight(car, height, roofs) {
  const deck = roofs.find(roof => roof.branch === car.tokyoShortcut && car.distance > roof.from - 6 && car.distance < roof.to);
  return deck && (car.speed < 20 || car.altitude <= deck.under) ? Math.min(height, deck.under - .5) : height;
}

// Between two fixed simulation steps, longitudinal advance cannot exceed speed × step time.
// The epsilon only absorbs floating point drift; it is not an allowance for a missed step.
function checkCorridorTrace({ trace = [], beforeEntry, enter, last, exit }, gate, stepSeconds) {
  const count = trace.length, eps = 1e-6;
  let maxTickGap = 0, maxElapsedSeconds = 0, maxAdvanceMetres = 0;
  let continuous = Number.isFinite(stepSeconds) && stepSeconds > 0 && count >= 3 &&
    trace[0]?.distance === beforeEntry && trace[1]?.distance === enter &&
    trace.at(-2)?.distance === last && trace.at(-1)?.distance === exit;
  for (const [i, sample] of trace.entries()) {
    const { tick, elapsed, distance, speed, inside } = sample;
    const expectedInside = i > 0 && i < count - 1;
    if (!Number.isSafeInteger(tick) || ![elapsed, distance, speed].every(Number.isFinite) || speed < 0 ||
        inside !== expectedInside || (distance >= gate.from && distance < gate.to) !== expectedInside) continuous = false;
    if (i === 0) continue;
    const previous = trace[i - 1], tickGap = tick - previous.tick;
    const dt = elapsed - previous.elapsed, advance = distance - previous.distance;
    maxTickGap = Math.max(maxTickGap, tickGap);
    maxElapsedSeconds = Math.max(maxElapsedSeconds, dt);
    maxAdvanceMetres = Math.max(maxAdvanceMetres, advance);
    if (tickGap !== 1 || Math.abs(dt - stepSeconds) > eps || advance < -eps ||
        advance > Math.max(speed, previous.speed) * stepSeconds + eps) continuous = false;
  }
  return { continuous, samples: count, maxTickGap, maxElapsedSeconds, maxAdvanceMetres };
}
