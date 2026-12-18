// The GLB half of the rear light's countdown scan (rear-light.ts). The authored lamps cover the procedural LED, so they
// reveal their own glow outward along the car's x: every lamp goes from its innermost point to both outer tips at once.
import { Box3, Matrix4, Vector4, type Material, type Mesh, type Object3D } from 'three';

const SOFT_EDGE = 0.08; // of the half width
const UNLIT_LENS = 0.06; // of the lens colour: a red lens in sunlight reads as lit, so it stays near black until reached

/** `lamps`: the instance's lamp meshes, each with its own material (one geometry may serve several lamps).
 *  Call before the materials compile. Returns the setter for how far the light has spread, 0 to 1. */
export function createTailLightSweep(instance: Object3D, lamps: readonly (readonly [Mesh, Material])[]): (reveal: number) => void {
  const edge = { value: 1 };
  instance.updateWorldMatrix(true, true);
  const toCar = instance.matrixWorld.clone().invert(), local = new Matrix4(), box = new Box3();
  let inner = Infinity, outer = 0;
  const axes = lamps.map(([mesh]) => {
    local.multiplyMatrices(toCar, mesh.matrixWorld);
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const { min, max } = box.copy(mesh.geometry.boundingBox!).applyMatrix4(local);
    const left = Math.abs(min.x), right = Math.abs(max.x);
    inner = Math.min(inner, min.x * max.x <= 0 ? 0 : Math.min(left, right));
    outer = Math.max(outer, left, right);
    const m = local.elements;
    return new Vector4(m[0], m[4], m[8], m[12]); // position → car x
  });
  lamps.forEach(([, material], i) => {
    const axis = { value: axes[i]!.divideScalar(outer) };
    material.onBeforeCompile = shader => {
      shader.uniforms.tailLightAxis = axis;
      shader.uniforms.tailLightEdge = edge;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform vec4 tailLightAxis;\nvarying float vTailLightReach;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTailLightReach = dot(tailLightAxis, vec4(position, 1.0));');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float tailLightEdge;\nvarying float vTailLightReach;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' +
          `float tailLit = 1.0 - smoothstep(tailLightEdge, tailLightEdge + ${SOFT_EDGE}, abs(vTailLightReach));\n` +
          `totalEmissiveRadiance *= tailLit;\ndiffuseColor.rgb *= mix(${UNLIT_LENS}, 1.0, tailLit);`);
    };
    material.customProgramCacheKey = () => 'tail-light-sweep';
  });
  const start = inner / outer - SOFT_EDGE;
  return reveal => { edge.value = start + (1 - start) * reveal; };
}
