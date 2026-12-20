// Replaced snapshots must be closer to the requested station, not just newer.
export function stationFrameUpdates(stations, previous, distance, tolerance, shortcut, branch = null) {
  if (!Number.isFinite(distance)) return [];
  // Interpolation can paint a distance on one side while the native car has already rejoined.
  const inside = m => m >= shortcut.from && m < shortcut.to;
  if (shortcut && ((branch !== null && branch !== shortcut.id) || inside(distance) !== (branch === shortcut.id))) return [];
  return stations.filter(station => {
    if (shortcut && inside(station) !== inside(distance)) return false;
    const offset = Math.abs(distance - station);
    return offset <= tolerance && offset < Math.abs((previous[station]?.distance ?? Infinity) - station);
  });
}
