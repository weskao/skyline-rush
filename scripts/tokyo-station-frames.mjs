// Replaced snapshots must be closer to the requested station, not just newer.
export function stationFrameUpdates(stations, previous, distance, tolerance) {
  if (!Number.isFinite(distance)) return [];
  return stations.filter(station => {
    const offset = Math.abs(distance - station);
    return offset <= tolerance && offset < Math.abs((previous[station]?.distance ?? Infinity) - station);
  });
}
