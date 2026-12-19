import { MeshStandardMaterial, type Material, type Mesh, type Object3D } from 'three';
import type { ModelQuality } from './model-manifest.ts';
import { setDoorHardwareVisible } from './door-hardware.ts';
import { createCrimsonGtSideDetails } from './crimson-gt-side-details.ts';
import { createRoadsterSideDetails } from './roadster-side-details.ts';
import { refineAuthoredRoadsterRear } from './roadster-rear-profile.js';
import { refineAuthoredRoadsterNose } from './roadster-front-profile.js';
import { createRoadsterRoofFrame } from './roadster-roof-frame.ts';
import { refineAuthoredRoadsterCanopy } from './roadster-canopy-profile.js';

/** Renderer effects have four quality settings, but the player cars have two authored mesh tiers. */
export const playerCarAssetQuality = (graphics: string): ModelQuality => graphics === 'low' ? 'low' : 'high';

// Linear factor on the live paint: Pearl lands on the Roadster's ~#8a8e8d door cut (roadster-side-details.ts).
const SHUT_LINE_TONE = .34;
const SHUT_LINE = '_shutline';

/** GLB door shut lines take a darker tone of the body paint. The rig copies and disposes it. */
function tonePaintedShutLines(instance: Object3D, body: Mesh, id: string): void {
  const riftfin = id === 'riftfin-t2';
  const tone = riftfin ? .78 : SHUT_LINE_TONE;
  const line = new MeshStandardMaterial({ name: id + SHUT_LINE, metalness: riftfin ? .08 : .16, roughness: riftfin ? .82 : .6 });
  const follow = (_r: unknown, _s: unknown, _c: unknown, _g: unknown, material: Material) => {
    const paint = body.material as MeshStandardMaterial;
    // Shadow, depth and override passes hand in their own material: leave it alone.
    if (material.name === line.name && paint.color) (material as MeshStandardMaterial).color.copy(paint.color).multiplyScalar(tone);
  };
  for (const name of ['door_handle_l', 'door_handle_r']) instance.getObjectByName(name)?.traverse(object => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    mesh.material = line;
    mesh.onBeforeRender = follow;
  });
}

/** The same model-specific finish in every view, independent of its pose and scene lighting. */
export function addPlayerCarTrim(instance: Object3D, id: string): void {
  const body = instance.getObjectByName('body') as Mesh | undefined;
  if (!body?.isMesh || !body.parent) return;
  // Door hardware sits inside the shut doors: draw none of it until the Garage opens one.
  setDoorHardwareVisible(instance, false);
  if (id !== 'roadster2' && id !== 'solar-vortex-gt') tonePaintedShutLines(instance, body, id);
  if (id !== 'roadster2' && id !== 'crimson-gt') return;
  if (id === 'crimson-gt') {
    body.parent.add(createCrimsonGtSideDetails(body, !!instance.getObjectByName('door_handle_l')));
    return;
  }
  refineAuthoredRoadsterNose(instance);
  refineAuthoredRoadsterRear(instance);
  const glazing = instance.getObjectByName('glass_canopy') as Mesh | undefined;
  if (glazing?.isMesh) refineAuthoredRoadsterCanopy(glazing);
  body.parent.add(createRoadsterSideDetails(body, false, glazing?.isMesh ? glazing : undefined));
  if (Array.isArray(body.material)) return;
  if (!glazing?.isMesh || !glazing.parent) return;
  const frame = createRoadsterRoofFrame(glazing, body.material);
  if (frame) glazing.parent.add(frame);
}
