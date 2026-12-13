import { BoxGeometry, Float32BufferAttribute, MathUtils, type Vector3 } from 'three';

/** Pigment modulation baked into each existing opaque landmark. Preserve the box bounds,
 * silhouettes, materials and render order. A sparse vertex grid is enough for broad marks. */
export function makeMonsoonPatinaBox(
  [width, height, depth]: readonly [number, number, number], offset: Vector3, detail: false | true | 'steps' = false,
): BoxGeometry {
  const relief=detail===true;
  const geometry = new BoxGeometry(width, height, depth, relief ? 8 : 3, relief ? 14 : 3, relief ? 2 : 3);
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
    let carved = 0;
    if (relief && Math.abs(normal.getZ(i))>.8) {
      const u=Math.abs(position.getX(i)/width)*2;
      const row=Math.abs((elevation*3.6+.5)%1-.5)*2;
      const panel=(1-MathUtils.smoothstep(u,.56,.89))*MathUtils.smoothstep(elevation,.04,.14)
        *(1-MathUtils.smoothstep(elevation,.86,.96));
      const diamond=MathUtils.smoothstep(u+row*.56,.35,.76);
      carved=panel*(.48+.52*diamond);
      position.setZ(i,position.getZ(i)-Math.sign(normal.getZ(i))*.42*carved);
    }
    if(detail==='steps'){
      const corner=Math.abs(position.getX(i))/width;
      const exposed=Math.abs(position.getZ(i))/depth;
      const chip=MathUtils.smoothstep(corner,.21,.49)*MathUtils.smoothstep(exposed,.29,.49)
        *MathUtils.smoothstep(elevation,.68,.99);
      const fracture=.58+.22*Math.sin(x*.27+z*.16+offset.y*.7);
      position.setY(i,position.getY(i)-fracture*chip);
    }
    samples[i * 3] = (silt - seep * .17)*(1-.15*carved);
    samples[i * 3 + 1] = Math.min(1, silt + seep * .11)*(1-.18*carved);
    samples[i * 3 + 2] = (silt - seep * .27)*(1-.10*carved);
  }
  if(detail)geometry.computeVertexNormals();
  geometry.setAttribute('color', new Float32BufferAttribute(samples, 3));
  return geometry;
}
