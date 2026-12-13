import assert from 'node:assert/strict';
import test from 'node:test';
import { tokyoLayout } from '../src/tokyo-clearance.ts';
import { TOKYO_RAIL, TOKYO_RUN_ON, tokyoRunOnCentre } from '../src/tokyo-layout.ts';
import { TOKYO_ROAD_SIGNS, TOKYO_SIGN_FACES } from '../src/tokyo-road-sign-plan.ts';

test('Tokyo directs drivers straight toward the station stairs after the rail underpass', () => {
  const stations = TOKYO_ROAD_SIGNS.filter(sign => sign.face === 'station' && !sign.branch);
  assert.ok(stations.some(sign => sign.at === 4590 && sign.lateral === -18.65), 'retain the station approach board');

  const stairs = tokyoLayout().find(item => item.piece === 'station_stair_canopy' && item.at > TOKYO_RAIL.to);
  assert.ok(stairs, 'the portal exit has a real station entrance ahead');
  const exit = stations.find(sign => sign.at > TOKYO_RAIL.to && sign.at < stairs.at);
  assert.ok(exit, 'show the existing straight-ahead station face between the portal and the staircase');

  const insideEdge = exit.lateral + TOKYO_SIGN_FACES.station[1] / 2;
  assert.ok(insideEdge <= -15, 'the whole board stays left of the main road');
  assert.ok(insideEdge < tokyoRunOnCentre(exit.at) - TOKYO_RUN_ON.halfWidth, 'the board clears the curving rail deck');
  assert.ok(Math.abs(exit.yaw) < Math.PI / 6, 'the face points toward approaching cars on the main road');
});
