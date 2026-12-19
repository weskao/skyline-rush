import { Group, Mesh, type Camera, type MeshPhysicalMaterial, type Object3D, type Scene, type WebGLRenderer, type WebGLRenderTarget } from 'three';

type Compiler = Pick<WebGLRenderer, 'compile' | 'setRenderTarget' | 'getRenderTarget'>;
type Vehicle = Object3D & { userData: { body?: Mesh } };

/** Keep glossy and matte variants available before the first paint click, without rendering or uploading geometry. */
export function createGaragePaintWarmup(renderer: Compiler, camera: Camera) {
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
        const previous = renderer.getRenderTarget();
        try {
          // Crossing zero changes the Three.js shader variant. Compile the other one with the actual scene
          // lighting and the composer's linear target, then restore every live material before drawing.
          for (const [material, coat] of coats) material.clearcoat = coat > 0 ? 0 : material.userData.paintClearcoat;
          renderer.setRenderTarget(target);
          renderer.compile(bundle, camera, scene);
        } finally {
          renderer.setRenderTarget(previous);
          for (const [material, coat] of coats) material.clearcoat = coat;
        }
      }
      sceneModels.set(key, venue);
    },
  };
}
