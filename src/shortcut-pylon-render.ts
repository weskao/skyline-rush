import type { InstancedMesh } from 'three';
import { putInstance } from './geometry.ts';
import { SHORTCUT_TOLERANCE, shortcutPylons } from './game.js';
import { usesAuthoredShortcutPylons } from './measured-course-scenes.ts';
import type { TrackSection } from './game-types.ts';

type TrackPosition = (station: number, lateral: number, height: number, origin: number) => readonly number[];

/** Draw the legacy markers only on routes that do not already have authored beacons. */
export function updateFallbackShortcutPylons(
  mesh: InstancedMesh, trackId: string, endless: boolean, sections: TrackSection[], distance: number, position: TrackPosition,
) {
  mesh.visible = !usesAuthoredShortcutPylons(trackId, endless);
  if (!mesh.visible) return;
  const pylons = sections.filter(section => section.type === 'shortcut').flatMap(shortcutPylons);
  for (let i = 0; i < mesh.count; i++) {
    const pylon = pylons[i];
    const relative = pylon ? pylon.distance - distance : Infinity;
    const [x, y, z] = pylon && relative > -20 && relative < 900
      ? position(pylon.distance, pylon.x, pylon.altitude, distance)
      : [0, -1000, 0];
    putInstance(mesh, i, x, y, z, .4, SHORTCUT_TOLERANCE * 2, .4);
  }
  mesh.instanceMatrix.needsUpdate = true;
}
