import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, InstancedMesh, Object3D, type BufferGeometry, type Material } from 'three';
import { TOKYO_CROSSING, type TokyoPlacement } from './tokyo-layout.ts';
import { createTokyoPlacer } from './tokyo-placement.ts';

/** Both diagonals leave the centre open, in the game and in the Blender study. */
export function tokyoCrosswalkStripes() {
  const stripes: Omit<TokyoPlacement, 'piece'>[] = [];
  for (const side of [-1, 1]) {
    for (let i = -7; i <= 7; i++) {
      stripes.push({ at: TOKYO_CROSSING + side * 16, lateral: i * 1.5, height: .055, scale: [.68, .035, 4.4] });
    }
    for (let i = -5; i <= 5; i++) {
      if (!i) continue;
      stripes.push({ at: TOKYO_CROSSING + i * 2, lateral: side * i * 2, height: .055,
        yaw: -side * Math.PI / 4, scale: [2.6, .035, .75] });
    }
  }
  return stripes;
}

export function createTokyoCrosswalk(geometry: BufferGeometry, material: Material) {
  const stripes = tokyoCrosswalkStripes();
  const mesh = new InstancedMesh(geometry, material, stripes.length);
  const stripe = new Object3D(), place = createTokyoPlacer();
  stripes.forEach((item, i) => {
    place(stripe, item);
    mesh.setMatrixAt(i, stripe.matrix);
  });
  mesh.name = 'Tokyo scramble crossing';
  mesh.computeBoundingSphere();
  return mesh;
}

/** One repeating 3.2 × 12 m sidewalk tile. Mortar and recessed drain slots share the shoulder draw. */
export function createTokyoPavingTile() {
  const width = 64, height = 256, texels = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const row = Math.floor(y / 16);
    for (let x = 0; x < width; x++) {
      const joint = y % 16 === 0 || (x + (row % 2) * 8) % 16 === 0;
      const drain = x >= 24 && x < 40 && y >= 12 && y < 36;
      const grain = (x * 13 + y * 17 + row * 3) % 11;
      const value = drain ? (y % 4 < 2 ? 56 : 156) : joint ? 124 : 199 + grain;
      texels.set([value, value, value, 255], (y * width + x) * 4);
    }
  }
  const map = new DataTexture(texels, width, height);
  map.name = 'Tokyo staggered sidewalk and drain';
  map.wrapS = map.wrapT = RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = LinearMipmapLinearFilter;
  map.magFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}
