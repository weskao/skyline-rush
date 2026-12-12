// Race scenery for the measured-route courses (Stormline, Volcanic, Monsoon, Frostbite): built on first use, one visible at a time.
import { BufferGeometry, InstancedMesh } from 'three';
import type * as THREE from 'three';
import type { VfxQuality } from './vfx-settings.ts';
import { createStormlineRaceScene } from './stormline-megacity-race-scene.ts';
import { createVolcanicCrownRaceScene } from './volcanic-crown-race-scene.ts';
import { createFrostbiteRaceScene } from './frostbite-race-scene.ts';
import { createMonsoonRuinsRaceScene } from './monsoon-ruins-race-scene.ts';
import { STORMLINE_ID } from './courses/stormline-megacity-race.ts';
import { VOLCANIC_ID } from './courses/volcanic-crown-race.ts';
import { MONSOON_ID } from './courses/monsoon-ruins-race.ts';
import { FROSTBITE_ID } from './courses/frostbite-race.ts';

interface CourseScene { group: THREE.Group; update(distance: number, time?: number, reducedMotion?: boolean, quality?: VfxQuality): void; hide(): void; dispose(): void }
const FACTORIES: Readonly<Record<string, (scene: THREE.Scene) => CourseScene>> = {
  [FROSTBITE_ID]: scene => {
    const course=createFrostbiteRaceScene(scene);
    return {...course, update:(distance,time,reducedMotion,quality)=>course.update(distance,quality,time,reducedMotion)};
  },
  [STORMLINE_ID]: createStormlineRaceScene, [VOLCANIC_ID]: createVolcanicCrownRaceScene, [MONSOON_ID]: createMonsoonRuinsRaceScene,
};
export const MEASURED_COURSE_IDS: ReadonlySet<string> = new Set(Object.keys(FACTORIES));
export const usesAuthoredShortcutPylons = (id: string, endless = false): boolean =>
  !endless && MEASURED_COURSE_IDS.has(id);

function parkCourse(course: CourseScene): void {
  course.hide();
  // The warmup intentionally draws hidden descendants of the live scene. Keep a
  // parked course off that tree to avoid uploading its buffers again immediately.
  course.group.removeFromParent();
  // Three can upload these buffers again from the same CPU arrays on re-entry.
  // Keep materials and the compiled programs; only park the geometry and instance buffers.
  const geometry = new Set<BufferGeometry>();
  course.group.traverse(object => {
    if ('geometry' in object && object.geometry instanceof BufferGeometry) geometry.add(object.geometry);
    if (object instanceof InstancedMesh && !object.morphTexture) object.dispose();
  });
  geometry.forEach(buffer => buffer.dispose());
}

export function createMeasuredCourseScenes(scene: THREE.Scene) {
  const live = new Map<string, CourseScene>();
  let active: CourseScene | undefined;
  return {
    update(trackId: string, distance: number, time: number, reducedMotion: boolean, quality: VfxQuality = 'medium'): void {
      const factory = Object.hasOwn(FACTORIES, trackId) ? FACTORIES[trackId] : null;
      let course = live.get(trackId);
      if (active && active !== course) {
        parkCourse(active);
        active = undefined;
      }
      if (!factory) return;
      if (!course) live.set(trackId, course = factory(scene));
      else if (!course.group.parent) scene.add(course.group);
      active = course;
      course.update(distance, time, reducedMotion, quality);
    },
    dispose(): void { active = undefined; live.forEach(course => course.dispose()); live.clear(); },
  };
}
