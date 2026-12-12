import type { InstancedMesh, MeshStandardMaterial } from 'three';
import { putInstance } from './geometry.ts';
import { SHORTCUT_TOLERANCE, shortcutPylons } from './game.js';
import { usesAuthoredShortcutPylons } from './measured-course-scenes.ts';
import type { TrackSection } from './game-types.ts';

type TrackPosition = (station: number, lateral: number, height: number, origin: number) => readonly number[];

/** An opaque orbital warning beacon on the original colliding pylon box. */
export function installCosmicShortcutPylonPaint(material: MeshStandardMaterial) {
  const paint = { value: 0 };
  material.onBeforeCompile = shader => {
    shader.uniforms.cosmicShortcutMarkerPaint = paint;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vCosmicPylonHeight;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCosmicPylonHeight = position.y + .5;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vCosmicPylonHeight;
        uniform float cosmicShortcutMarkerPaint;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float cap = smoothstep(.71, .76, vCosmicPylonHeight) * (1. - smoothstep(.88, .92, vCosmicPylonHeight));
        float foot = smoothstep(.11, .15, vCosmicPylonHeight) * (1. - smoothstep(.20, .24, vCosmicPylonHeight));
        float beacon = max(cap, .46 * foot) * cosmicShortcutMarkerPaint;
        vec3 finish = mix(vec3(.16, .17, .24), vec3(.57, .39, .84), max(cap, .58 * foot));
        diffuseColor.rgb *= mix(vec3(1.), finish, cosmicShortcutMarkerPaint);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(.38, .16, .72) * beacon;');
  };
  return (track: string, endless: boolean, quality: string) => {
    paint.value = Number(track === 'cosmic' && !endless && (quality === 'medium' || quality === 'high'));
  };
}

/** Draw the legacy markers only on routes that do not already have authored beacons. */
export function updateFallbackShortcutPylons(
  mesh: InstancedMesh, trackId: string, endless: boolean, sections: TrackSection[], distance: number, position: TrackPosition,
  view?: { quality: string; altitude: number; preview: boolean },
) {
  mesh.visible = !usesAuthoredShortcutPylons(trackId, endless);
  if (!mesh.visible) return;
  // A passed Coastal obstacle shouldn't hang beside the grounded chase camera.
  // Keep all approach warnings and the full flight display/physics intact.
  const groundCoastal = trackId === 'coastal' && !endless && view && !view.preview &&
    (view.quality === 'medium' || view.quality === 'high') && view.altitude < 1.25;
  const behind = groundCoastal ? -3 : -20;
  const pylons = sections.filter(section => section.type === 'shortcut').flatMap(shortcutPylons);
  for (let i = 0; i < mesh.count; i++) {
    const pylon = pylons[i];
    const relative = pylon ? pylon.distance - distance : Infinity;
    const [x, y, z] = pylon && relative > behind && relative < 900
      ? position(pylon.distance, pylon.x, pylon.altitude, distance)
      : [0, -1000, 0];
    putInstance(mesh, i, x, y, z, .4, SHORTCUT_TOLERANCE * 2, .4);
  }
  mesh.instanceMatrix.needsUpdate = true;
}
