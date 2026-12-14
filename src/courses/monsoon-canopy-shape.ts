import { BufferGeometry, CylinderGeometry, Float32BufferAttribute, IcosahedronGeometry, OctahedronGeometry, Vector3, type InstancedMesh, type Material } from 'three';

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
    // Paint the denser, cooler underside separately from sky-lit new leaves.
    // The gradients are baked here once, not evaluated per frame or per pixel.
    const sky = Math.max(0, Math.min(1, (v.y + .52) / 1.12));
    const light = trunk ? .78 + .13 * (v.y + .5) + .07 * asymmetry
      : .68 + .33 * sky + .078 * Math.sin(6.5 * v.z + v.x * 3.9) + .046 * asymmetry;
    colors.set([light * (trunk ? .93 : .82+.17*sky), light, light * (trunk ? .87 : .92-.12*sky)], i * 3);
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  // Keep shared analytic normals: averaged lighting reads as overlapping leaves, not faceted rock.
  return geometry;
}

type CanopyAsset = Readonly<{ geometry: BufferGeometry; material: Material }>;
type ForestPart = Parameters<typeof shapeMonsoonCanopy>[1];
type CanopyCache = { assets:readonly CanopyAsset[]; users:number; distant?:readonly BufferGeometry[] };
let cached: CanopyCache | undefined;

/** Monsoon has one fixed forest palette; chunks own only their instance transforms and colors. */
export function acquireMonsoonCanopy(wood: Material, dark: Material, light: Material) {
  const build = (geometry: BufferGeometry, material: Material, part: ForestPart) => ({
    geometry: shapeMonsoonCanopy(geometry, part),
    material: Object.assign(material.clone(), {vertexColors:true}),
  });
  const shared = cached ??= {users:0,assets:[
    build(new CylinderGeometry(.75, 1.25, 1, 6), wood, 'trunk'),
    build(new IcosahedronGeometry(1, 1), dark, 'canopy'),
    build(new IcosahedronGeometry(1, 0), light, 'crown'),
  ]};
  shared.users++;
  let released = false;
  return { assets: shared.assets,
    get distantCanopy() {
      return shared.distant ??= [
        shapeMonsoonCanopy(new CylinderGeometry(.75, 1.14, 1, 4), 'trunk'),
        shapeMonsoonCanopy(new IcosahedronGeometry(1, 0), 'canopy'),
        shapeMonsoonCanopy(new OctahedronGeometry(1.01, 0), 'crown'),
      ];
    },
    release() {
    if (released) return;
    released = true;
    if (--shared.users > 0) return;
    cached = undefined;
    shared.distant?.forEach(geometry => geometry.dispose());
    for (const {geometry,material} of shared.assets) { geometry.dispose(); material.dispose(); }
  }};
}


/** Capture conservative bounds from the complete detailed instance set before
 * selecting a distance mesh or reducing the number of visible trees. */
export function measureMonsoonFullCanopyBounds(meshes: readonly InstancedMesh[], count: number): void {
  for(const mesh of meshes){
    if(mesh.boundingSphere)continue;
    const shown=mesh.count;
    mesh.count=count;
    mesh.computeBoundingSphere();
    mesh.count=shown;
  }
}
