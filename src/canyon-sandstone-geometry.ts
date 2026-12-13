import * as THREE from 'three';

// Layer boundaries share footprints, but not normals or color; narrow oxide seams
// read on the road-facing facets without floating plates or extra material passes.
export function sandstoneGeometry(foot=0): THREE.BufferGeometry {
  const profile = [[0, 1], [.23, .92], [.27, .88], [.56, .81], [.61, .84], [1, .68]];
  const strata = ['#995434', '#653525', '#ad6746', '#7b402b', '#c07b52'];
  const ring = [[-.53,-.28], [-.31,-.5], [.49,-.32], [.45,.47], [-.49,.39]];
  const vertices: number[] = [], colors: number[] = [], indices: number[] = [];
  const point = (level: number, i: number): number[] => {
    const [height, width] = profile[level];
    const [x, z] = ring[i % ring.length];
    // Weathered corners drift independently up the slab. Keep the foot and
    // summit elevations intact so the three instanced bands stay seated.
    const drift = .03 * height * Math.sin(i * 1.94 + level * .71);
    const seam = .075 * height * (1 - height) * Math.sin(i * 1.63 + level * .44);
    const base=level===0 && foot>0;
    const skirt=base ? width*.78 : width;
    return [x * skirt + height * .066 + drift, height - .5 + seam - (base ? foot : 0), z * skirt + height * .03 - drift * .6];
  };
  const add = (color: string, ...points: number[][]): number => {
    const first = vertices.length / 3;
    const { r, g, b } = new THREE.Color(color);
    for (const p of points) { vertices.push(...p); colors.push(r, g, b); }
    return first;
  };
  for (let level = 0; level < strata.length; level++) for (let i = 0; i < ring.length; i++) {
    const n = add(strata[level], point(level, i), point(level + 1, i),
      point(level + 1, i + 1), point(level, i + 1));
    indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const top = add('#d08f62', ...ring.map((_, i) => point(profile.length - 1, i)));
  for (let i = 1; i < ring.length - 1; i++) indices.push(top, top + i + 1, top + i);
  const result = new THREE.BufferGeometry();
  result.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  result.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  result.setIndex(indices);
  result.computeVertexNormals();
  result.computeBoundingBox();
  result.userData.valleyFoot=foot>0;
  return result;
}

const ROCK_LAYER_HEIGHT=[1,.36,.68] as const;
const ROCK_LAYER_OFFSET=[0,.36,-.37] as const;

/** Extend the three layers by the same world depth while preserving the upper rock. */
export function setCanyonSandstoneFooting(rocks:readonly {geometry:THREE.BufferGeometry}[],enabled:boolean) {
  if ((rocks[0]!.geometry.userData.valleyFoot===true)===enabled) return;
  for(const [i,height] of ROCK_LAYER_HEIGHT.entries()){
    const rock=rocks[i]!,geometry=sandstoneGeometry(enabled ? 2.24/height : 0);
    if(i)geometry.translate(0,0,ROCK_LAYER_OFFSET[i]!);
    rock.geometry.dispose();
    rock.geometry=geometry;
  }
}
