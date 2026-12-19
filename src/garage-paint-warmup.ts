import { Group, Mesh, type Camera, type MeshPhysicalMaterial, type Object3D, type Scene, type WebGLRenderer, type WebGLRenderTarget } from 'three';
import { bindLivery } from './appearance.ts';
import { isCarContentAvailable } from './car-release-availability.ts';

type Compiler = Pick<WebGLRenderer, 'compile' | 'setRenderTarget' | 'getRenderTarget'>;
type Vehicle = Object3D & { userData: { body?: Mesh } };

/** Keep glossy, matte and Solar Sprint variants available before the first paint click, without rendering or uploading geometry. */
export function createGaragePaintWarmup(renderer: Compiler, camera: Camera,
  { solarSprint = isCarContentAvailable('eclipse-yellow') }: { solarSprint?: boolean } = {}) {
  const compileIn = (scene: Scene, target: WebGLRenderTarget, bundle: Group) => {
    const previous = renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(target);
      renderer.compile(bundle, camera, scene);
    } finally {
      renderer.setRenderTarget(previous);
    }
  };
  // Solar Sprint wraps every other GLB paint in the Solar stripe shader (garage-model-rig.ts). Compile that glossy
  // variant on the live material, then hand back its own program key, hook and coat.
  const warmSolarSprint = (scene: Scene, model: Object3D | undefined, target: WebGLRenderTarget) => {
    const bundle = new Group(), saved = new Map<MeshPhysicalMaterial, [MeshPhysicalMaterial['onBeforeCompile'], () => string, number]>();
    model?.traverse(node => {
      const mesh = node as Mesh;
      if (!mesh.isMesh || !mesh.geometry.hasAttribute('solarPosition')) return;
      for (const material of ([] as MeshPhysicalMaterial[]).concat(mesh.material as MeshPhysicalMaterial)) {
        if (!material.name.endsWith('_paint') || material.name === 'solar_paint' || saved.has(material)) continue;
        if (material.customProgramCacheKey().endsWith(':solar-stripes')) continue; // already wearing it
        saved.set(material, [material.onBeforeCompile, material.customProgramCacheKey, material.clearcoat]);
        bundle.add(new Mesh(mesh.geometry, material));
      }
    });
    if (!saved.size) return;
    try {
      for (const material of saved.keys()) {
        if (material.clearcoat !== undefined) material.clearcoat = material.userData.paintClearcoat ?? material.clearcoat;
        bindLivery(material);
      }
      compileIn(scene, target, bundle);
    } finally {
      for (const [material, [hook, key, coat]] of saved) {
        material.onBeforeCompile = hook;
        material.customProgramCacheKey = key;
        if (coat !== undefined) material.clearcoat = coat;
        material.needsUpdate = true; // its own program is cached on the material, so this draws without compiling
      }
    }
  };
  let warmed = new WeakMap<Scene, WeakMap<Object3D, string>>();
  return {
    reset() { warmed = new WeakMap(); },
    prepare(scene: Scene, car: Vehicle, target: WebGLRenderTarget, venue: string) {
      const model = car.children.find(child => child.userData.garageModel);
      const key = model ?? car;
      let sceneModels = warmed.get(scene);
      if (!sceneModels) { sceneModels = new WeakMap(); warmed.set(scene, sceneModels); }
      if (sceneModels.get(key) === venue) return;
      const bundle = new Group(), coats = new Map<MeshPhysicalMaterial, number>();
      const add = (node: Mesh | undefined, isBody = false) => {
        if (!node?.isMesh) return;
        for (const material of ([] as MeshPhysicalMaterial[]).concat(node.material as MeshPhysicalMaterial)) {
          if (!isBody && !material.name.endsWith('_paint')) continue;
          if (!material.isMeshPhysicalMaterial || !(material.clearcoat > 0 || material.userData.paintClearcoat > 0)) continue;
          coats.set(material, material.clearcoat);
          const mesh = new Mesh(node.geometry, material);
          mesh.receiveShadow = node.receiveShadow;
          bundle.add(mesh);
        }
      };
      add(car.userData.body, true);
      model?.traverse(node => add(node as Mesh));
      if (coats.size) {
        try {
          // Crossing zero changes the Three.js shader variant. Compile the other one with the actual scene
          // lighting and the composer's linear target, then restore every live material before drawing.
          for (const [material, coat] of coats) material.clearcoat = coat > 0 ? 0 : material.userData.paintClearcoat;
          compileIn(scene, target, bundle);
        } finally {
          for (const [material, coat] of coats) material.clearcoat = coat;
        }
      }
      if (solarSprint) warmSolarSprint(scene, model, target);
      sceneModels.set(key, venue);
    },
  };
}
