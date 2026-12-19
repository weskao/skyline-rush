// Task 4: binds a GLB car's named nodes and materials to the procedural car that the frame loop animates
// (wheels, active wing, lift fans, paint, rear LED). GLB pivots sit at the procedural pivots, so each bound node
// copies its partner's local TRS. Per frame: copies only, no allocation.
import type { Color, Material, Mesh, Object3D, ShaderMaterial, Vector4 } from 'three';
import { prepareSolarPosition } from './solar-livery.ts';
import { bindLivery, setMatte } from './appearance.ts';
import { fitRunningLens, frontLampMesh, nightFrontPower } from './car-running-lights.ts';
import { createTailLightSweep } from './tail-light-sweep.ts';

interface Tinted extends Material { color?: Color; emissive?: Color; emissiveIntensity?: number; metalness?: number; roughness?: number }
interface CarParts {
  nightRunningLights?: boolean;
  wheels?: Object3D[];
  jets?: Object3D;
  wing?: Object3D & { userData: { blade?: Object3D; rams?: Object3D } };
  body?: Mesh;
  rearLight?: { group: Object3D };
}

/** `riders`: body-wrapping effects this rig moves onto the GLB body; they must stay drawn when the car is masked. */
export interface GarageRig { readonly riders: readonly Object3D[]; update(): void; detach(): void; dispose(): void }

/** A rider's optional `bodyFrame` uniform (garage-launch-flare-shaders.js BODY_VERTEX). */
const frameOf = (rider: Mesh): Vector4 | undefined => (rider.material as ShaderMaterial).uniforms?.bodyFrame?.value as Vector4 | undefined;
const corner = (o: Object3D): string => `wheel_${o.position.z < 0 ? 'f' : 'r'}${o.position.x < 0 ? 'l' : 'r'}`;

function boundPairs(car: Object3D, instance: Object3D): [Object3D, Object3D][] {
  const { wheels = [], wing, jets } = car.userData as CarParts;
  // Only wheels authored to the rig contract (a `<wheel>_spin` pivot under the wheel, directly or below one static
  // axle offset for a smaller tyre) follow; the Phase 2 probe's wheels sit on their own pivots and would be thrown
  // off by the procedural TRS.
  const rigged = wheels.filter(w => {
    const holder = instance.getObjectByName(`${corner(w)}_spin`)?.parent;
    return holder?.name === corner(w) || holder?.parent?.name === corner(w);
  });
  const procedural: [string, Object3D | undefined][] = rigged.flatMap(w => [
    [corner(w), w], [`${corner(w)}_spin`, w.getObjectByName('Roadster wheel spin')],
  ] as [string, Object3D | undefined][]);
  if (wing) {
    const { blade, rams } = wing.userData;
    const tips = blade?.children.filter(c => c.userData.fold) ?? [];
    procedural.push(['wing', wing], ['wing_blade', blade], ['wing_rams', rams],
      ['wing_tip_l', tips.find(t => t.position.x < 0)], ['wing_tip_r', tips.find(t => t.position.x > 0)]);
  }
  procedural.push(['lift_fans', jets]); // Task 4b: shown only while thrusting, like the procedural fans
  const pairs: [Object3D, Object3D][] = [];
  for (const [name, source] of procedural) {
    const target = instance.getObjectByName(name);
    if (source && target) pairs.push([target, source]);
  }
  return pairs;
}

/** Gives `instance` its own paint/light/shut-line materials (named `<x>_paint` / `<x>_light` / `<x>_shutline`) and binds them and its nodes to `car`. */
export function bindGarageRig(car: Object3D, instance: Object3D, ownFinish = false): GarageRig {
  const parts = car.userData as CarParts;
  const pairs = boundPairs(car, instance);
  const finish = parts.body?.material as Material | undefined;
  // Ghost Phase can fade the race car. Studio cars keep their normal GLB material setup.
  const fades = finish?.transparent === true;
  const owned = new Map<Material, Tinted>(); // per instance; all of them when fading or adjusting the whole finish
  const lamps: [Mesh, Tinted][] = [], frontLamps = new Map<Tinted, number>();
  const own = (material: Material, mesh: Mesh): Material => {
    if (material.name.endsWith('_light')) { // one per lamp: each knows its own place across the tail (tail-light-sweep.ts)
      const lamp = material.clone() as Tinted;
      owned.set(lamp, lamp);
      lamps.push([mesh, lamp]);
      return lamp;
    }
    const front = material.name.endsWith('_lamp') || frontLampMesh(mesh);
    if (!(front || fades || ownFinish || /_(paint|shutline)$/.test(material.name))) return material;
    let copy = owned.get(material);
    if (!copy) {
      copy = material.clone() as Tinted;
      owned.set(material, copy);
    }
    if (front && copy.emissiveIntensity !== undefined) frontLamps.set(copy, copy.emissiveIntensity);
    return copy;
  };
  instance.traverse(object => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(m => own(m, mesh)) : own(mesh.material, mesh);
    if ([mesh.material].flat().some(m => m.name.endsWith('_paint') && m.name !== 'solar_paint'))
      prepareSolarPosition(mesh, instance);
  });
  const corners = instance.getObjectByName('r2_cover');
  const ledStrip = instance.getObjectByName('r2_led');
  const optics = instance.getObjectByName('r2_optics');
  const setCorners = (on: boolean) => {
    if (corners && ledStrip && optics) {
      corners.visible = !on;
      ledStrip.visible = optics.visible = on;
    }
  };
  setCorners(false);
  const model = String(instance.userData.garageModel ?? '');
  const frontLens = fitRunningLens(instance, model, true);
  const rearLens = fitRunningLens(instance, model, false);
  const paints = [...owned.values()].filter(m => m.name.endsWith('_paint'));
  const solarPaint = paints.find(m => m.name === 'solar_paint');
  // Blending from bind time, which is before compile: turning it on at item activation would compile programs mid-race.
  const faded: [Material, number][] = fades ? [...owned.values()].map(m => { m.transparent = true; return [m, m.opacity]; }) : [];
  const solid = finish?.opacity || 1; // the procedural body's opacity outside Ghost Phase (dressing happens before GO)
  let fade = 1, night = false;
  // Task 4c: a Garage-only paint shader hook (the Studio sweep, garage-paint-shader.ts) carries over to the GLB paint.
  if (finish && Object.hasOwn(finish, 'onBeforeCompile')) for (const paint of paints) {
    paint.onBeforeCompile = finish.onBeforeCompile;
    paint.customProgramCacheKey = finish.customProgramCacheKey;
  }
  for (const paint of paints) if (paint.name === 'solar_paint') bindLivery(paint);
  let stripesBound = false;
  // Effects that wrap the body (`followsBody`: the launch flare glow) wrap the GLB body instead. Moved in update(), not
  // here: a re-dress binds the new rig before the old one lets go.
  const glbBody = instance.getObjectByName('body') as Mesh | undefined;
  const riders: Mesh[] = []; // searched car-wide: on a re-dress they still ride the old instance
  if (glbBody?.isMesh && parts.body) car.traverse(object => { if (object.userData.followsBody) riders.push(object as Mesh); });
  // Task 4c owner mark: the tail light is the procedural rear LED (rear-light.ts: red, brake/boost power), not the paint light colour.
  const core = parts.rearLight?.group.getObjectByName('Rear LED core') as Mesh | undefined, led = core?.material as Tinted | undefined;
  const spread = createTailLightSweep(instance, lamps);
  const detach = () => {
    for (const rider of riders) if (rider.parent === glbBody) { parts.body!.add(rider); rider.geometry = parts.body!.geometry; frameOf(rider)?.set(0, 0, 0, 1); }
  };
  return {
    riders,
    update() {
      for (const rider of riders) if (rider.parent !== glbBody) {
        glbBody!.add(rider); rider.geometry = glbBody!.geometry;
        // GLB body space (quantized, uniformly scaled, unrotated) → procedural body space, for shaders that read it.
        // The instance's display scale (CARS) is folded in; its x may differ, so only x of the sweep stretches slightly.
        const { position: at, scale } = parts.body!, s = scale.x, shown = instance.scale;
        frameOf(rider)?.set((glbBody!.position.x * shown.x - at.x) / s, (glbBody!.position.y * shown.y - at.y) / s,
          (glbBody!.position.z * shown.z - at.z) / s, glbBody!.scale.x * shown.y / s);
      }
      for (const [target, source] of pairs) {
        target.position.copy(source.position);
        target.quaternion.copy(source.quaternion);
        target.scale.copy(source.scale);
        target.visible = source.visible;
      }
      const body = parts.body?.material as Tinted | undefined;
      if (body?.userData.solarSprint && !stripesBound) {
        paints.forEach(bindLivery);
        stripesBound = true;
      }
      if (body?.color) for (const paint of paints) {
        paint.color?.copy(body.color);
        paint.metalness = body.metalness;
        paint.roughness = body.roughness;
        setMatte(paint, body.userData.matte === true);
      }
      if (night !== (parts.nightRunningLights === true)) {
        night = parts.nightRunningLights === true;
        for (const [light, day] of frontLamps) light.emissiveIntensity = night ? nightFrontPower(day) : day;
        setCorners(night);
        if (frontLens) {
          frontLens.visible = night;
          frontLens.material.emissiveIntensity = night ? nightFrontPower(0) : 0;
        }
        if (rearLens) rearLens.visible = night;
      }
      if (led?.emissive) {
        for (const [, light] of lamps) { light.emissive?.copy(led.emissive); light.emissiveIntensity = (led.emissiveIntensity ?? 1) + (night ? .44 : 0); }
        if (solarPaint) {
          solarPaint.emissive?.copy(led.emissive);
          // Solar already has the cruising red in its atlas. Add only brake and boost power.
          solarPaint.emissiveIntensity = Math.max(0, (led.emissiveIntensity ?? 1) - 1) + (night ? .65 : 0);
        }
      }
      if (rearLens) rearLens.material.emissiveIntensity = (led?.emissiveIntensity ?? 1) * .85;
      if (core) spread(night ? 1 : core.parent!.scale.x); // the LED's own outward scan at the start of the count
      if (faded.length && finish!.opacity / solid !== fade) {
        fade = finish!.opacity / solid;
        for (const [material, base] of faded) material.opacity = material.name.endsWith('_light') ? base : base * fade;
      }
    },
    detach,
    dispose() {
      detach();
      for (const lens of [frontLens, rearLens]) if (lens) { lens.removeFromParent(); lens.geometry.dispose(); lens.material.dispose(); }
      for (const material of owned.values()) material.dispose();
    },
  };
}
