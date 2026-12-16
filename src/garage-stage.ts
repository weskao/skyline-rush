import { createGarageInspectionBay } from './garage-inspection-bay.ts';
import { createGarageWheelCamera } from './garage-wheel-camera.ts';
import { createGarageStudioBackdrop } from './garage-studio-backdrop.ts';
import { PORTRAIT_GARAGE_SHOWROOM } from './garage-showroom-layout.ts';
import * as THREE from 'three';
import { CAR_STYLES, makeCar, poseWing } from './car-model.js';
import { createAeroVFX } from './aero-vfx.js';
import { createRiftfinContour } from './cinematic-lighting.ts';
import { SHOWROOM } from './sprint-plume.ts';
import { vfxSettings } from './vfx-settings.ts';
import type { VfxSettings } from './vfx-settings.ts';
import type { SkinCategory, SkinId } from './garage-skin-catalog.ts';
import type { GarageCamera, GarageDoorEnvelope } from './garage-camera.ts';
import { createGarageInspectionLens, GARAGE_CAMERA_FOV, garageFramedDistance } from './garage-camera.ts';
import { CARS } from './car-catalog.ts';
import { GARAGE_DOOR_MODELS } from './roadster-doors.ts';
import { applyPaintFinish, type PaintPreset } from './appearance.ts';
import { createGaragePaintSweep } from './garage-paint-shader.ts';
import { applyCarReflections } from './car-reflections.ts';
import { hasExplicitGaragePreviewTier, previewTierInputs } from './garage-preview-tier.ts';

/** Garage/Studio sun (bright) and moon (dim) lighting: a pre-tone-mapping gain on the whole preview. */
export const GARAGE_LIGHTING = Object.freeze({ bright: 1, dim: 0.6 });
export type GarageLighting = keyof typeof GARAGE_LIGHTING;

// Dedicated scene, not a renderer or canvas. Reuse the world's composer, camera and GPU context.
export function createGarageStage(environment: THREE.Texture, carEnvironment: THREE.Texture) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#07101b');
  const fog = new THREE.Fog('#07101b', 24, 54);
  scene.fog = fog;
  scene.environment = environment;
  scene.environmentIntensity = 0.5; // stage only; the car reflects its own softened map (car-reflections.ts)

  const car = makeCar(CAR_STYLES.roadster, undefined, true);
  // Dedicated Garage finish; never change shared racing/traffic materials.
  const oldPaint = car.userData.body.material as THREE.MeshStandardMaterial;
  const finish = new THREE.MeshPhysicalMaterial({
    color: oldPaint.color.clone(), metalness: 0.73, roughness: 0.17,
    clearcoat: 0.86, clearcoatRoughness: 0.10, envMapIntensity: 1.3,
  });
  car.traverse(object => {
    if (object instanceof THREE.Mesh && object.material === oldPaint) object.material = finish;
  });
  oldPaint.dispose();
  applyCarReflections(car, carEnvironment);
  const paintSweep = createGaragePaintSweep(finish);
  car.position.y = 0.06;
  scene.add(car);
  function poseCar(flying: boolean, tilt = 0) {
    car.userData.jets.visible = flying;
    poseWing(car.userData.wing, tilt, flying ? 1 : 0);
    for (const wheel of car.userData.wheels)
      wheel.rotation.z = flying ? Math.sign(wheel.position.x) * Math.PI / 2.6 : 0;
  }
  // Measure the real vehicle before attaching any cosmetic shader/geometry.
  const carBounds = new THREE.Box3().setFromObject(car);
  const carRadius = carBounds.getBoundingSphere(new THREE.Sphere()).radius;
  const carCenter = carBounds.getCenter(new THREE.Vector3());
  const carHalf = carBounds.getSize(new THREE.Vector3()).multiplyScalar(.5);
  // Flight folds the wheels out and lifts the wing, so it is framed by its own extent around the same centre.
  poseCar(true);
  const flightBounds = new THREE.Box3().setFromObject(car);
  poseCar(true, 1);
  const flightInspectionBounds = new THREE.Box3().setFromObject(car).union(flightBounds);
  const flightInspectionCenter = flightInspectionBounds.getCenter(new THREE.Vector3());
  const flightInspectionHalf = flightInspectionBounds.getSize(new THREE.Vector3()).multiplyScalar(.56);
  poseCar(false);
  const flightCenter = flightBounds.getCenter(new THREE.Vector3());
  const flightHalf = flightBounds.getSize(new THREE.Vector3()).multiplyScalar(.53); // 6% roll/hover headroom
  // Studio uses the SAME Aero implementation and shader resources as live racing.
  const aero = createAeroVFX(scene, car, undefined, true);
  const origin = new THREE.Vector3();
  const towardsCamera = new THREE.Vector3();
  // boosting and nitroTime follow the tier control every frame (garage-preview-tier.ts).
  const previewDriver = { speed: SHOWROOM.speed, boosting: false, nitroTime: 0, miniBoost: 0,
    impact: null, altitude: 0, trick: null };
  const previewRace = { phase: 'racing', player: previewDriver };
  let previewSettings: VfxSettings = vfxSettings({ airflow: true });
  let lastTime = NaN;
  let previousOrbitYaw: number | undefined;
  let orbitOffset = 0;
  let renderedYaw: number | undefined;
  // Airbrake travel 0..1 eased toward the Studio toggle; the same open/close times as racing.
  let wingTilt = 0;
  let doorTravel = 0, articulated = false, effectsVisible = true, displayedEffects = true;
  const platform = new THREE.Mesh(
    new THREE.CylinderGeometry(5.65, 5.65, 0.18, 64),
    new THREE.MeshStandardMaterial({ color: '#172a36', metalness: 0.7, roughness: 0.36 }),
  );
  platform.position.y = -0.16;
  scene.add(platform);
  const stageMeshes: THREE.Mesh[] = [platform];
  const stageRims: THREE.Mesh[] = [];
  for (const [radius, color] of [[5.55, '#04c9ee'], [5.36, '#faac65']] as const) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.035, 6, 64), new THREE.MeshBasicMaterial({ color }));
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = -0.057;
    scene.add(rim);
    stageMeshes.push(rim);
    stageRims.push(rim);
  }
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(44, 44),
    new THREE.MeshStandardMaterial({ color: '#101923', metalness: 0.38, roughness: 0.55 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.27;
  scene.add(floor);
  stageMeshes.push(floor);
  const backdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(45, 22),
    new THREE.MeshBasicMaterial({ color: '#0a1a2a' }),
  );
  backdrop.position.set(0, 7, -17);
  scene.add(backdrop);
  stageMeshes.push(backdrop);
  const studioBackdrop = createGarageStudioBackdrop(scene, stageMeshes);
  // Balanced so a white paint keeps its contours under the sun setting; the moon setting dims the whole frame.
  const ambient = new THREE.HemisphereLight('#b8eafa', '#14212a', 1.2);
  const key = new THREE.DirectionalLight('#b9eaff', 2.4);
  key.position.set(-6, 12, -5);
  const rimLight = new THREE.DirectionalLight('#ffad69', 1.6);
  rimLight.position.set(6, 7, 6);
  scene.add(ambient, key, rimLight);
  const ignitionContour = createRiftfinContour(car, key);
  const look = carCenter.clone();
  const neutralCenter = carCenter.clone(), neutralHalf = carHalf.clone();
  const inspectionLens = createGarageInspectionLens();
  const studioViewProjection = new THREE.Matrix4();
  const doorEnvelope: GarageDoorEnvelope = { width: 0, bottom: 0, top: 0, front: 0, rear: 0 };
  const turntable = [platform, ...stageRims];
  const wheelCamera = createGarageWheelCamera(car, (car.userData.wheels as THREE.Object3D[]).find(wheel => wheel.position.x > 0 && wheel.position.z < 0));
  function fitVehicle(model?: THREE.Object3D) {
    wheelCamera.setModel(model);
    const bounds = aero.fitAirflow(model);
    if (model) {
      bounds.getCenter(neutralCenter);
      neutralCenter.y += .06; // profile is in car space
      bounds.getSize(neutralHalf).multiplyScalar(.5);
    } else {
      neutralCenter.copy(carCenter); neutralHalf.copy(carHalf);
    }
  }
  const portraitComposition = globalThis.matchMedia?.(PORTRAIT_GARAGE_SHOWROOM);
  const posterComposition = globalThis.matchMedia?.('(min-width: 1400px) and (min-height: 880px) and (pointer: fine) and (forced-colors: none)');

  let finishMode = '', filmingOpening = false, bay: ReturnType<typeof createGarageInspectionBay> | undefined;
  function update(camera: THREE.PerspectiveCamera, state: GarageCamera, time: number, reducedMotion: boolean, doors = 0) {
    const showroom = state.showroom === true, inspection = state.inspection === true && !showroom && !filmingOpening;
    studioBackdrop.show(showroom && !filmingOpening, camera.aspect);
    const nextFinish = showroom ? 'showroom' : inspection ? 'workshop' : 'neutral';
    if (nextFinish !== finishMode) {
      finishMode = nextFinish;
      platform.material.color.set(inspection ? '#16222c' : showroom ? '#10212f' : '#172a36');
      platform.material.roughness = inspection ? .55 : showroom ? .52 : .36;
      floor.material.color.set(inspection ? '#1a2026' : showroom ? '#0b1320' : '#101923');
      floor.material.roughness = inspection ? .76 : showroom ? .72 : .55;
    }
    const dt = Number.isFinite(lastTime) ? Math.max(0, Math.min(0.05, time - lastTime)) : 1 / 60;
    lastTime = time;
    wingTilt = reducedMotion ? +state.wing : Math.max(0, Math.min(1, wingTilt + (state.wing ? dt : -dt) / .5));
    paintSweep.update(time, previewSettings.quality, previewSettings.enabled, reducedMotion || previewSettings.comfortable);
    if (!state.autoRotate || state.yaw !== previousOrbitYaw) orbitOffset = 0;
    else if (!reducedMotion) orbitOffset = (orbitOffset + dt * .13) % (2 * Math.PI);
    previousOrbitYaw = state.autoRotate ? state.yaw : undefined;
    const yaw = state.yaw + orbitOffset;
    renderedYaw = yaw;
    if (inspection && !bay) { bay = createGarageInspectionBay(); scene.add(bay.root); }
    bay?.show(inspection, yaw);
    // Frame the actual projected car bounds at every angle, including narrow portrait.
    const flying = state.mode === 'flight';
    const hover = flying ? 1.5 + (reducedMotion ? 0 : Math.sin(time * 1.8) * .12) : 0;
    car.position.y = 0.06 + hover;
    car.rotation.z = flying && !reducedMotion ? Math.sin(time * .9) * .035 : 0;
    poseCar(flying, wingTilt);
    doorTravel = doors;
    articulated = doors > 0 || flying || wingTilt > 0;
    const nextEffects = effectsVisible && doorTravel === 0 && !state.wheelCloseup;
    if (nextEffects !== displayedEffects) { aero.setVisible(nextEffects); displayedEffects = nextEffects; }
    previewDriver.altitude = flying ? 2 : 0;
    const sprint = previewTierInputs();
    previewDriver.boosting = sprint.boost;
    previewDriver.nitroTime = sprint.nitro ? 1 : 0;
    // Reserve the door's full clearance from the first frame, not in response to the switch.
    // The current angle, zoom, and backdrop then stay still as the panels move.
    const door = !flying && state.car ? GARAGE_DOOR_MODELS.get(CARS[state.car].model)?.fit : undefined;
    const clearance = door?.framing;
    const interactive = !showroom && !filmingOpening;
    const half = interactive ? neutralHalf : carHalf;
    const centre = interactive ? neutralCenter : carCenter;
    look.copy(flying ? interactive ? flightInspectionCenter : flightCenter : centre);
    look.y += hover + (interactive ? 0 : clearance?.[2] ?? 0);
    if (interactive && flying) { look.x = centre.x; look.z = centre.z; }
    // The platform follows the neutral footprint, never the opening door or the exhaust.
    for (const piece of turntable) {
      piece.position.x = interactive ? centre.x : 0;
      piece.position.z = interactive ? centre.z : 0;
    }
    if (interactive && door && clearance) {
      // Door travel occupies the middle of the car, not a second full-width bumper box.
      doorEnvelope.width = half.x + (clearance[0] ?? 0);
      doorEnvelope.bottom = Math.max(-half.y, door.sillY - centre.y - .15);
      doorEnvelope.top = half.y + (clearance[1] ?? 0) + (clearance[2] ?? 0);
      doorEnvelope.front = Math.min(door.frontZ, door.pivot[2] ?? 0) - .65 - centre.z;
      doorEnvelope.rear = door.rearZ + .35 - centre.z;
    }
    const fit = interactive
      ? inspectionLens(camera.aspect, state.zoom, flying ? flightInspectionHalf : half, yaw, state.pitch, clearance ? doorEnvelope : undefined)
      : null;
    const dimensions = flying ? flightHalf : clearance && !interactive
      ? { x: half.x + (clearance[0] ?? 0), y: half.y + (clearance[1] ?? 0), z: half.z }
      : half;
    const distance = fit?.distance ?? garageFramedDistance(camera.aspect, state.zoom, dimensions, yaw, state.pitch);
    // Zoomed-out views (up to ~44 m, top view) keep the car and trail clear of the fog.
    fog.near = Math.max(24, distance + 8);
    fog.far = fog.near + 30;
    camera.fov = GARAGE_CAMERA_FOV;
    camera.position.set(look.x + Math.sin(yaw) * Math.cos(state.pitch) * distance,
      look.y + Math.sin(state.pitch) * distance,
      look.z + Math.cos(yaw) * Math.cos(state.pitch) * distance);
    camera.lookAt(look);
    camera.updateProjectionMatrix();
    if (fit) {
      // A lens shift recentres the projected silhouette without tilting the view or turning the car.
      camera.projectionMatrix.elements[8]! += fit.shiftX;
      camera.projectionMatrix.elements[9]! += fit.shiftY;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    } else if (state.showroom) {
      // Keep the optical shift local to this draw: the road/Studio use their
      // normal frusta. The Studio information rail is now outside the car bay.
      const lens = camera.projectionMatrix.elements;
      const poster = !flying && posterComposition?.matches === true;
      if (!flying) {
        const scale = camera.aspect < 1.45 ? .96 : 1.06;
        lens[0]! *= scale; lens[5]! *= scale;
      }
      const compact = portraitComposition?.matches === true;
      lens[8]! -= compact ? 0 : .10;
      if (poster) lens[9]! -= .025;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    }
    if (state.wheelCloseup) wheelCamera.aim(camera);
    camera.updateMatrixWorld(true);
    // Canvas resize can reset the shared lens between a Studio draw and its framing inspection.
    studioViewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    // The preview repeats real ignition/trail behaviour with a small, bounded motion.
    // Move only the emission sample briefly; keep the rendered car perfectly centred.
    car.position.z = reducedMotion ? 0 : Math.sin(time * 2) * 0.65;
    try { aero.update(previewRace, dt, origin, previewSettings, reducedMotion, null, true, !showroom && hasExplicitGaragePreviewTier()); }
    finally { car.position.z = 0; }
    // Garage orbit views must see the energy ring edge-on and face-on.
    for (const name of ['Ignition shockwave', 'Launch flare echo']) {
      const ring = scene.getObjectByName(name);
      if (ring?.visible) {
        ring.quaternion.copy(camera.quaternion);
        // Draw the flare in front of the car rather than hiding it inside the body.
        ring.position.addScaledVector(camera.getWorldDirection(towardsCamera).negate(), carRadius * 0.52);
      }
    }
  }

  function inspectBounds(camera: THREE.PerspectiveCamera) {
    const bounds = new THREE.Box3().makeEmpty();
    const scratch = new THREE.Box3();
    const point = new THREE.Vector3();
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    function addPoint() {
      minX = Math.min(minX, point.x); maxX = Math.max(maxX, point.x);
      minY = Math.min(minY, point.y); maxY = Math.max(maxY, point.y);
    }
    function project(box: THREE.Box3, transform?: THREE.Matrix4) {
      for (const x of [box.min.x, box.max.x])
        for (const y of [box.min.y, box.max.y])
          for (const z of [box.min.z, box.max.z]) {
            point.set(x, y, z);
            if (transform) point.applyMatrix4(transform);
            point.applyMatrix4(studioViewProjection);
            addPoint();
          }
    }
    const inFrame = () => minX > -0.94 && maxX < 0.94 && minY > -0.94 && maxY < 0.94;
    const visibleMeshes: THREE.Mesh[] = [];
    car.updateWorldMatrix(true, true);
    for (const part of car.children) if (part !== aero.group) part.traverseVisible(object => {
      // The live GLB hides the procedural body by camera layer. Measuring its
      // invisible fallback would report the same framing for different cars.
      if (!(object instanceof THREE.Mesh) || !object.layers.test(camera.layers)) return;
      if (!object.geometry.boundingBox) object.geometry.computeBoundingBox();
      const box = object.geometry.boundingBox;
      if (!box || box.isEmpty()) return;
      // An opened door or wing does not extend across the full car length.
      // Project each oriented part, rather than counting the empty corners of their combined box.
      visibleMeshes.push(object);
      if (articulated) project(box, object.matrixWorld);
      else bounds.union(scratch.copy(box).applyMatrix4(object.matrixWorld));
    });
    if (!bounds.isEmpty()) project(bounds);
    if (!Number.isFinite(minX)) return { minX: 0, maxX: 0, minY: 0, maxY: 0, inFrame: false };
    if (!inFrame()) {
      // Use the silhouette to confirm clipping. Keep the same neutral-box fill metric across zoom levels.
      const neutralBounds = articulated ? null : { minX, maxX, minY, maxY };
      minX = minY = Infinity; maxX = maxY = -Infinity;
      const worldProjection = new THREE.Matrix4();
      for (const mesh of visibleMeshes) {
        const positions = mesh.geometry.getAttribute('position');
        worldProjection.multiplyMatrices(studioViewProjection, mesh.matrixWorld);
        for (let i = 0; i < positions.count; i++) {
          point.fromBufferAttribute(positions, i).applyMatrix4(worldProjection);
          addPoint();
          // Bounds only grow, so the first vertex past the margin settles a non-articulated miss.
          if (neutralBounds && !inFrame()) return { ...neutralBounds, inFrame: false };
        }
      }
      if (neutralBounds) return { ...neutralBounds, inFrame: inFrame() };
    }
    return { minX, maxX, minY, maxY, inFrame: inFrame() };
  }

  function setPaint(paint: PaintPreset) {
    applyPaintFinish(car.userData.body.material, paint);
    paintSweep.setMatte(paint.matte === true);
    car.userData.lightColor.fromArray(paint.light);
    car.userData.brakeLight.color.copy(car.userData.lightColor);
  }

  function dispose() {
    studioBackdrop.dispose(); bay?.dispose();
    // Aero geometry is per-stage, unlike globally shared car-model geometry.
    const released = new Set<THREE.BufferGeometry>();
    const releaseVfx = (geometry: THREE.BufferGeometry) => {
      if (released.has(geometry)) return;
      released.add(geometry);
      geometry.dispose();
    };
    aero.group.traverse(object => {
      if (object instanceof THREE.Mesh) releaseVfx(object.geometry);
    });
    aero.worldEffects.traverse(object => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Points || object instanceof THREE.LineSegments) {
        releaseVfx(object.geometry);
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach(material => material.dispose());
      }
    });
    // The car model borrows global box, lamp, spoke and body geometry from car-model.js.
    // Disposing those would invalidate race meshes sharing the same WebGL context.
    for (const mesh of stageMeshes) {
      mesh.geometry.dispose();
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      materials.forEach(material => material.dispose());
    }
    car.traverse(object => {
      if (object instanceof THREE.Mesh) {
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach(material => material.dispose());
      }
    });
  }
  function setEffectsVisible(visible: boolean) {
    effectsVisible = visible;
    displayedEffects = visible && doorTravel === 0;
    aero.setVisible(displayedEffects);
  }
  function drawOpeningStudio<T>(draw: () => T, ignition: boolean): T {
    const original = effectsVisible, wasFilming = filmingOpening;
    filmingOpening = true;
    // The menu plate can decode mid-shot and hide the physical set. Remove any
    // previously applied plate before saving the ignition rim visibility.
    studioBackdrop.show(false, 0);
    // The practical headlamp is the brightest cue in the close-up, not the lit platform rim.
    const savedRims = ignition ? stageRims.map(rim => rim.visible) : null;
    if (savedRims) for (const rim of stageRims) rim.visible = false;
    setEffectsVisible(false);
    try {
      return draw();
    } finally {
      filmingOpening = wasFilming;
      if (savedRims) stageRims.forEach((rim, i) => { rim.visible = savedRims[i]!; });
      setEffectsVisible(original);
    }
  }
  return {
    scene, update, inspectBounds, setPaint, dispose, drawOpeningStudio, ignitionContour, setEffectsVisible,
    getCameraYaw: () => renderedYaw,
    modelHost: { name: 'studio' as const, car, keep: aero.group as THREE.Object3D, scene, fitAirflow: fitVehicle }, // ?model=probe (garage-model.ts)
    inspectCosmetics: aero.inspectCosmetics,
    setSkins(ids: Partial<Record<SkinCategory, SkinId>>) { aero.setSkins(ids); },
    configureVFX(settings: VfxSettings) { previewSettings = { ...settings, airflow: settings.enabled }; },
  };
}

/** A studio is initialized identically for Garage inspection and opening photography. */
export function createPreparedGarageStage(
  environment: THREE.Texture, carEnvironment: THREE.Texture,
  visual: VfxSettings, paint: PaintPreset | null, skins: Partial<Record<SkinCategory, SkinId>>,
) {
  const stage = createGarageStage(environment, carEnvironment);
  if (paint) stage.setPaint(paint);
  stage.configureVFX(visual);
  stage.setSkins(skins);
  return stage;
}
