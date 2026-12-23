import {
  BufferGeometry, DataTexture, Float32BufferAttribute, Mesh, MeshStandardMaterial, SRGBColorSpace, TextureLoader,
} from 'three';
import { trackFrame } from './track-paths.ts';
import { tokyoShortcutFrame } from './tokyo-shortcuts.ts';
import { TOKYO_MARKING_CELLS, tokyoRoadMarkingPlan } from './tokyo-road-marking-plan.ts';
import { TOKYO_ROAD_ATLASES } from './tokyo-road-atlases.ts';

/** The scene owns this atlas, shared by all live chunks and the shader rack. */
export function createTokyoRoadMarkingMaterial() {
  const placeholder = new DataTexture(new Uint8Array(4), 1, 1);
  placeholder.colorSpace = SRGBColorSpace;
  placeholder.needsUpdate = true;
  const material = new MeshStandardMaterial({
    name: 'Tokyo road markings', map: placeholder, alphaTest: .36, color: '#d9dce0', roughness: .86,
    emissive: '#21262e', depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
  });
  material.userData.noWetReflection = true;
  let disposed = false;
  material.addEventListener('dispose', () => { disposed = true; material.map?.dispose(); });
  if (typeof document !== 'undefined') new TextureLoader().load(`${import.meta.env.BASE_URL}${TOKYO_ROAD_ATLASES.paint.url}`, texture => {
    if (disposed) { texture.dispose(); return; }
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    placeholder.dispose();
    material.map = texture;
  });
  return material;
}

// Heights include a small bias above the main ribbon, flattened side street or elevated shortcut deck.
const SURFACE = { road: .020, shoulder: .008, 'side-street': -.105, shortcut: .071 } as const;
const ROWS = 5, COLS = 4, CELL = 128, INSET = 10;

/** One indexed draw per populated chunk. Sample every row on the road so long strips follow bends and grades. */
export function tokyoRoadMarkingMesh(material: MeshStandardMaterial, start: number, end: number,
  sideStreetsPaved = true, shortcutsActive = true) {
  const plan = tokyoRoadMarkingPlan(start, end, sideStreetsPaved, shortcutsActive);
  if (!plan.length) return null;
  const positions: number[] = [], normals: number[] = [], uvs: number[] = [], indices: number[] = [];
  for (const { cell, at, lateral, width, length, yaw, area, branch } of plan) {
    const mirror = cell === 'turnRight';
    const slot = TOKYO_MARKING_CELLS.indexOf(mirror ? 'turnLeft' : cell), col = slot % COLS, row = Math.floor(slot / COLS);
    const c = Math.cos(yaw), s = Math.sin(yaw), lift = SURFACE[area];
    const steps = Math.max(1, Math.ceil(length / 3)), base = positions.length / 3;
    for (let j = 0; j <= steps; j++) {
      const v = j / steps, along = (v - .5) * length;
      for (const u of [0, 1]) {
        const across = (u - .5) * width;
        const station = at + across * s + along * c, offset = lateral + across * c - along * s;
        const { point, right, up } = branch ? tokyoShortcutFrame(branch, station) : trackFrame('tokyo', station, true);
        positions.push(point.x + right[0] * offset + up[0] * lift, point.y + right[1] * offset + up[1] * lift,
          point.z + right[2] * offset + up[2] * lift);
        normals.push(...up);
        uvs.push((col * CELL + INSET + (mirror ? 1 - u : u) * (CELL - 2 * INSET)) / (COLS * CELL),
          1 - (row * CELL + INSET + (1 - v) * (CELL - 2 * INSET)) / (ROWS * CELL));
      }
      if (j < steps) {
        const a = base + j * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  const mesh = new Mesh(geometry, material);
  mesh.name = material.name;
  mesh.renderOrder = 3; // paint stays on top of the decals and decks
  mesh.userData.ownGeometry = true;
  return mesh;
}
