import { BoxGeometry, Float32BufferAttribute, type Vector3 } from 'three';

/** Pigment modulation baked into each existing opaque landmark. Preserve the box bounds,
 * silhouettes, materials and render order. A sparse vertex grid is enough for broad marks. */
export function makeMonsoonPatinaBox(
  [width, height, depth]: readonly [number, number, number], offset: Vector3,
): BoxGeometry {
  const geometry = new BoxGeometry(width, height, depth, 3, 3, 3);
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const samples = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const elevation = position.getY(i) / height + .5;
    const x = position.getX(i) + offset.x, z = position.getZ(i) + offset.z;
    const streaks = .5 + .5 * Math.sin(x * .44 + 1.3 * Math.sin(z * .33));
    const silt = .54 + .23 * elevation + .14 * streaks;
    const topped = normal.getY(i) > .8;
    const seep = topped ? .68 + .24 * streaks : .21 * elevation;
    // Low stone stays charcoal-green and the top catches muted algae/lichen.
    samples[i * 3] = silt - seep * .17;
    samples[i * 3 + 1] = Math.min(1, silt + seep * .11);
    samples[i * 3 + 2] = silt - seep * .27;
  }
  geometry.setAttribute('color', new Float32BufferAttribute(samples, 3));
  return geometry;
}
