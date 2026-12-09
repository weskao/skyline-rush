import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';

/** Taper wet trunks and break up the leaf silhouette at the original triangle budget. */
export function shapeMonsoonCanopy(geometry: BufferGeometry, part: 'trunk' | 'canopy' | 'crown'): BufferGeometry {
  const p = geometry.getAttribute('position'), colors = new Float32Array(p.count * 3), v = new Vector3();
  const trunk = part === 'trunk';
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const angle = Math.atan2(v.z, v.x), rim = Math.hypot(v.x, v.z);
    const asymmetry = Math.sin(3 * angle + v.y * 2.8);
    if (trunk) {
      const root = 1 + (v.y < 0 && rim > .01 ? .11 * asymmetry : 0);
      p.setXYZ(i, v.x * root + .15 * (v.y + .5), v.y, v.z * root);
    } else {
      const lobes = 1 + .14 * asymmetry * rim + .095 * Math.sin(7.1 * v.x - 4.7 * v.z + 2.7 * v.y);
      p.setXYZ(i, v.x * lobes, v.y * lobes, v.z * lobes);
    }
    const light = trunk ? .78 + .13 * (v.y + .5) + .07 * asymmetry
      : .86 + .12 * v.y + .07 * Math.sin(6.5 * v.z + v.x * 3.9) + .044 * asymmetry;
    colors.set([light * (trunk ? .93 : .92), light, light * (trunk ? .87 : .88)], i * 3);
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  // Keep shared analytic normals: averaged lighting reads as overlapping leaves, not faceted rock.
  return geometry;
}
