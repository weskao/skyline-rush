import { BufferGeometry, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial, Vector3 } from 'three';

// Local GLB metres. Ramen stock pot and the uncovered end of the oden tray.
const EMITTERS = {
  yatai_ramen: [-.5, 1.03, -.25],
  yatai_oden: [-.3, .69, .275],
} as const;
type Stall = keyof typeof EMITTERS;

/** One transparent draw for the in-range cooking wisps. No texture or dynamic light. */
export function createTokyoYataiSteam(capacity: number) {
  const geometry = new BufferGeometry();
  const material = new MeshBasicMaterial({
    transparent: true, vertexColors: true, side: DoubleSide, depthWrite: false, forceSinglePass: true,
  });
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  for (const across of [false, true]) {
    const base = positions.length / 3, steps = 6;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, bend = Math.sin(t * 6.5) * t * .23, width = Math.sin(t * Math.PI) * (.04 + t * .12);
      const alpha = Math.sin(t * Math.PI) * .17;
      for (const side of [-1, 1]) {
        positions.push(across ? bend * -.65 : bend + side * width, t * .87, across ? bend + side * width : bend * .7);
        colors.push(.66, .73, .77, alpha);
      }
      const start = base + i * 2;
      if (i < steps) indices.push(start, start + 1, start + 2, start + 1, start + 3, start + 2);
    }
  }
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 4));
  geometry.setIndex(indices);
  const mesh = new InstancedMesh(geometry, material, capacity);
  mesh.name = 'Tokyo yatai steam';
  mesh.count = 0;
  mesh.visible = false;
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  const local = new Matrix4(), world = new Matrix4(), scale = new Vector3(1, 1, 1);
  const entries: { pose: Matrix4; at: number; emitter: typeof EMITTERS[Stall] }[] = [];
  let boundsDirty = true;

  return {
    mesh,
    reset(): void { entries.length = 0; boundsDirty = true; },
    add(pose: Matrix4, at: number, node: string): void {
      if (Object.hasOwn(EMITTERS, node)) entries.push({ pose, at, emitter: EMITTERS[node as Stall] });
    },
    update(time: number): void {
      mesh.count = Number.isFinite(time) ? entries.length : 0;
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) return;
      for (let i = 0; i < entries.length; i++) {
        const { pose, at, emitter: [x, y, z] } = entries[i]!;
        const phase = time * 1.26 + at * .07;
        scale.y = 1 + Math.sin(phase) * .18;
        local.makeRotationY(phase * .6).scale(scale).setPosition(x, y, z);
        mesh.setMatrixAt(i, world.multiplyMatrices(pose, local));
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (boundsDirty) {
        mesh.computeBoundingSphere();
        mesh.boundingSphere!.radius += .35;
        boundsDirty = false;
      }
    },
    dispose(): void {
      mesh.removeFromParent();
      mesh.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}
