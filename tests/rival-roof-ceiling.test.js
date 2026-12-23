import assert from 'node:assert/strict';
import test from 'node:test';
import { CAR_HEIGHT, setLayoutSeed, stepRace, TUNNEL_CEILING } from '../src/game.js';
import { createRace } from '../src/race-factory.ts'; // the app's race: it carries Tokyo's rail-bridge rows

setLayoutSeed(() => 7); // the same traffic and items every run

// Until 2026-12-23 a rival's scripted hop (up to 11 m) went through tunnel roofs and Tokyo's rail bridges.
for (const track of ['neon', 'aurora', 'taipei', 'alpine', 'tokyo']) {
  test(`a rival's hop stays under every tunnel ceiling and rail bridge: ${track}`, () => {
    const race = createRace(track, { mode: 'classic' });
    race.phase = 'racing';
    const roofs = [
      ...race.sections.filter(s => s.type === 'tunnel').map(s => ({ from: s.from, to: s.to, top: (s.ceiling ?? TUNNEL_CEILING) - CAR_HEIGHT })),
      ...(race.roofs ?? []).filter(r => r.under !== undefined && !r.branch).map(r => ({ from: r.from, to: r.to, top: r.under })),
    ];
    assert.ok(roofs.length);
    let flying = 0;
    for (const roof of roofs) {
      // Every rival has its own hop phase and height; three starts put several of them in the air at each face.
      for (const phase of [0, 4, 8]) {
        race.elapsed = 26 + phase;
        for (const rival of race.rivals) Object.assign(rival, { distance: roof.from - 150, altitude: 0, finishTime: null, tokyoShortcut: undefined });
        const heights = new Map();
        for (let i = 0; i < 60 * 4; i++) {
          stepRace(race, { throttle: true }, 1 / 60);
          race.elapsed = 26 + phase + i / 60;
          for (const rival of race.rivals) {
            const last = heights.get(rival);
            if (last !== undefined) assert.ok(Math.abs(rival.altitude - last) < .35, `${rival.name} jumps ${last} → ${rival.altitude} m at ${rival.distance}`);
            heights.set(rival, rival.altitude);
            if (rival.distance > roof.from - 150 && rival.distance < roof.from - 60 && rival.altitude > roof.top + .5) flying++;
            const over = roofs.find(r => rival.distance >= r.from && rival.distance < r.to);
            if (over) assert.ok(rival.altitude <= over.top + 1e-6, `${rival.name} is ${rival.altitude.toFixed(2)} m up at ${rival.distance.toFixed(1)} m; the roof leaves ${over.top.toFixed(2)} m`);
          }
        }
      }
    }
    assert.ok(flying > 0 || track === 'tokyo', 'some rivals approach above the ceiling, or the test proves nothing');
  });
}

test('a rival driving over a bus at a tunnel mouth waits there until it has dropped, as the player does', () => {
  const race = createRace('tokyo', { mode: 'classic' }), mouth = race.sections.find(s => s.type === 'tunnel' && s.from > 4000);
  race.phase = 'racing';
  const bus = race.traffic.find(t => t.body?.height > TUNNEL_CEILING - CAR_HEIGHT), rival = race.rivals[0];
  Object.assign(race, { traffic: [bus], rivals: [rival], hazards: [] });
  let waited = 0;
  for (let back = 0; back <= 30; back += 3) {
    Object.assign(bus, { distance: mouth.from - back, x: 0, altitude: 0, speed: 20 });
    Object.assign(rival, { distance: bus.distance - 4, x: 0, altitude: bus.body.height, finishTime: null, tokyoShortcut: undefined });
    for (let i = 0; i < 60 * 5; i++) {
      const last = rival.altitude, at = rival.distance;
      race.elapsed = 0; // between two hops
      stepRace(race, {}, 1 / 60);
      if (rival.distance === at) waited++;
      assert.ok(rival.distance >= at, `goes back from ${at} to ${rival.distance}`);
      assert.ok(Math.abs(rival.altitude - last) < .35, `drops ${last} → ${rival.altitude} in one step`);
      if (rival.distance >= mouth.from && rival.distance < mouth.to) assert.ok(rival.altitude <= TUNNEL_CEILING - CAR_HEIGHT, `bus ${back} m back: ${rival.altitude.toFixed(2)} m up inside at ${rival.distance.toFixed(1)}`);
    }
    assert.ok(rival.distance > mouth.from + 20, `stuck at ${rival.distance}`);
  }
  assert.ok(waited > 0);
});
