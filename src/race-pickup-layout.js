import { pickupRun, spreadDistances } from './ring-layout.ts';
import { seededRng, RACE_STREAMS } from './rng.ts';

// `count` single pickups from the 'pickups' stream of `seed`, plus one overcharge and each shortcut's reward line.
export function createPickups(track, count, seed, lanes) {
  const random = seededRng(seed, RACE_STREAMS.pickups), runs = seededRng(seed, RACE_STREAMS.pickupRuns);
  const pick = list => list[Math.floor(random() * list.length)];
  // Ground pickups would sit over a gap's hole; air pickups would be stuck in a tunnel roof.
  const blocked = pickup => track.sections.some(s => s.type === (pickup.altitude === 0 ? 'gap' : 'tunnel') && pickup.distance >= s.from - 10 && pickup.distance < s.to + 10);
  const pickups = spreadDistances(count, 300, track.length - 300, random).flatMap(distance => {
    const roll = random(), air = Math.round(30 + random() * 40) / 10;
    const pickup = roll < 0.6 ? { distance, x: pick(lanes), altitude: 0, tier: 'cell' }
      : roll < 0.85 ? { distance, x: pick([-5, 0, 5]), altitude: 0, tier: 'can' } // between lanes
        : { distance, x: pick(lanes), altitude: air, tier: 'tank' };
    // Blocked: over a gap it flies, in a tunnel it sits on the road.
    return pickupRun(!blocked(pickup) ? pickup : pickup.altitude === 0 ? { ...pickup, altitude: air, tier: 'tank' } : { ...pickup, altitude: 0, tier: 'can' }, runs, blocked);
  });
  let overcharge; // high-risk: near the flight ceiling over an edge lane; bounded retries so a tunnel-heavy track cannot hang
  for (let tries = 0; tries < 50 && (!overcharge || blocked(overcharge)); tries++) {
    overcharge = { distance: Math.round(track.length * (0.5 + random() * 0.3)), x: pick([lanes[0], lanes[3]]), altitude: 10, tier: 'overcharge' };
  }
  for (const s of track.sections) if (s.type === 'shortcut') { // the corridor's reward line: cells down the centre, a tank halfway
    for (let distance = s.from + 30; distance < s.to; distance += 60) pickups.push({ distance, x: s.x, altitude: s.altitude, tier: 'cell' });
    pickups.push({ distance: (s.from + s.to) / 2, x: s.x, altitude: s.altitude, tier: 'tank' });
  }
  return [...pickups, overcharge].sort((a, b) => a.distance - b.distance);
}
