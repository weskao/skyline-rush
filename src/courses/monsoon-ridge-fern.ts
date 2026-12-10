import { BufferGeometry, Float32BufferAttribute } from 'three';

/** Exact scene slices use broadleaf silhouettes in the entry and rainy ridge. */
export function usesMonsoonBroadleaf(from:number,to:number):boolean {
  const middle=(from+to)/2;
  return middle<2613 || middle>=9246;
}

/** Five broad blades in the same ten triangles as a five-sided cone. */
export function makeMonsoonRidgeFern() {
  const positions: number[] = [], faces: number[] = [];
  for (let i = 0; i < 5; i++) {
    const angle = i * Math.PI * 2 / 5, x = Math.cos(angle), z = Math.sin(angle);
    const length = [1.72, 1.35, 1.9, 1.48, 1.57][i]!;
    const middle = .54 + i * .065, width = .30 + (i % 2) * .12;
    const n = positions.length / 3;
    positions.push(x*.035,0,z*.035, x*length*.48+z*width,middle,z*length*.48-x*width,
      x*length,middle+.24,z*length, x*length*.48-z*width,middle+.04,z*length*.48+x*width);
    faces.push(n,n+2,n+1,n,n+3,n+2);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

let sharedRidgeFern: {geometry: BufferGeometry; users: number} | undefined;

export function acquireMonsoonRidgeFern() {
  const shared = sharedRidgeFern ??= { geometry: makeMonsoonRidgeFern(), users: 0 };
  shared.users++;
  let released = false;
  return { geometry: shared.geometry, release() {
    if (released) return;
    released = true;
    if (--shared.users !== 0) return;
    sharedRidgeFern = undefined;
    shared.geometry.dispose();
  }};
}
