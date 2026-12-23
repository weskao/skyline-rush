import * as THREE from 'three';
import { attachVolcanicRibFootTier } from './volcanic-gallery-rib-foot-tier.ts';
import { addVolcanicGalleryRoof, GALLERY_ROOF_END } from './volcanic-gallery-roof.ts';
import { sampleVolcanicRoute, volcanicEdgeLength } from './volcanic-crown.ts';

const FROM = 960, EXIT = 1680, BAY = 30;
const ground = new THREE.Color('#1b1b20'), basalt = new THREE.Color('#242027'), weathered = new THREE.Color('#362b2b');
const iron = new THREE.Color('#524849'), socket = new THREE.Color('#72605a');
const backingStone = ['#211a1b', '#2d2221', '#42302b'].map(color => new THREE.Color(color));

const curbStone = ['#423532', '#55443c', '#342a2b'].map(color => new THREE.Color(color));

const OUTLET_OFFSET = 10.6, OUTLET_TOP = 12.2;
const outlets = (from: number) => [from + 45, from + 165];

function galleryPoint(edgeId: string, s: number, lateral: number, height: number) {
  const { point, right, up } = sampleVolcanicRoute(edgeId, s);
  return new THREE.Vector3(...point).addScaledVector(new THREE.Vector3(...right), lateral)
    .addScaledVector(new THREE.Vector3(...up), height);
}

export function hasVolcanicGallery(edgeId: string, from: number, to: number): boolean {
  return edgeId === 'ground-2' && from >= FROM && to <= volcanicEdgeLength(edgeId);
}

/** One shoulder batch, including the original rendered slope. Nothing spans the driving lanes below the roof
 * 30 m up: the rock pillars lean into an open ledge and the duct runs under the left eave. */
export function dressVolcanicGallery(
  shoulder: THREE.BufferGeometry, edgeId: string, from: number, to: number, side: number, half: number, showAnchoredFeet=false,
): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  const positions: number[] = [], colors: number[] = [];
  const innerRibFaces: number[]=[];
  const tierRibs: {first:number;rest:Float32Array}[]=[];
  const box = new THREE.BoxGeometry(1, 1, 1);
  // Widen only the submerged ends of the original right basalt ribs. These
  // two mid-gallery sections already have the open lava-facing weathered
  // slope beneath each rib, so no floating footing or extra part is needed.
  const feet=showAnchoredFeet&&side>0&&(from===1200||from===1440)?box.clone():null;
  if(feet){
    const p=feet.getAttribute('position');
    for(let i=0;i<p.count;i++)if(p.getY(i)<0){
      const x=p.getX(i),z=p.getZ(i);
      p.setXYZ(i,x>0?x*2.32:x*1.18,p.getY(i)-.08,z*2.08);
    }
  }
  const duct = new THREE.CylinderGeometry(.5, .5, 1, 6, 1, true);
  const flange = new THREE.CylinderGeometry(.5, .5, 1, 6);
  const part = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0);
  const corner = new THREE.Vector3();
  function append(source: THREE.BufferGeometry, color: THREE.Color, transformed: boolean): void {
    const index = source.index!, coords = source.getAttribute('position');
    for (let i = 0; i < index.count; i++) {
      corner.fromBufferAttribute(coords, index.getX(i));
      if (transformed) corner.applyMatrix4(part.matrix);
      positions.push(corner.x, corner.y, corner.z);
      colors.push(color.r, color.g, color.b);
    }
  }
  const at = (s: number, offset: number, height: number) =>
    galleryPoint(edgeId, s, side * (half + offset), height);
  const fit = (mesh: THREE.BufferGeometry, a: THREE.Vector3, b: THREE.Vector3,
    width: number, depth: number, color: THREE.Color) => {
    part.position.addVectors(a, b).multiplyScalar(.5);
    part.scale.set(width, a.distanceTo(b), depth);
    part.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize());
    part.updateMatrix();
    append(mesh, color, true);
  };

  append(shoulder, ground, false);
  const exiting = from >= EXIT;
  const topAt = (s: number) => exiting ? 12 - 5 * THREE.MathUtils.smoothstep(s, to - 85, to) : 12;
  for (let s = from; s < to; s += BAY) {
    const end = exiting ? Math.min(s + BAY, to) : s + BAY;
    const rib = (s + end) / 2;
    const start=positions.length;
    fit(feet??box, at(rib, 8.3, -5.1), at(rib, 5.2, topAt(rib) + 1), 3.4, 3,
      Math.round(rib / BAY) % 2 ? weathered : basalt);
    // The existing axial box's -X face is the one that faces ground-2
    // in these two right-hand bays. Keep the foot, caps and other faces separate.
    if(feet)innerRibFaces.push(start/3+6);
    if(feet){
      const coords=box.getAttribute('position'), index=box.index!, rest=new Float32Array(index.count*3);
      for(let i=0;i<index.count;i++)corner.fromBufferAttribute(coords,index.getX(i)).applyMatrix4(part.matrix).toArray(rest,i*3);
      tierRibs.push({first:start,rest});
    }
    const bay = Math.floor(rib / BAY);
    if (side > 0 && bay % 3 !== 0 && (!exiting || rib < to - 110)) {
      // Reorient the existing cap, rather than adding a part. The missing
      // overhang in every third bay leaves an open view toward the lava.
      fit(box, at(rib, 9.9, topAt(rib) + .8), at(rib, 3.15, topAt(rib) + 2.25),
        3.6, 11.4, bay % 2 ? weathered : basalt);
    } else if (side > 0) {
      fit(box, at(s, 7, topAt(s)), at(exiting ? end : end + .06, 7, topAt(end)), 4, 4, weathered);
    }
    if (side > 0 && rib < GALLERY_ROOF_END) fit(box, at(rib, 7.4, topAt(rib) - 2), at(rib, 9.4, 33), 3.8, 3.4, basalt);
    if (side < 0) {
      // An open, broken basalt eave sits on the original exterior rock ribs.
      // It stops beyond the road edge rather than roofing the player's flight column.
      if (!exiting || rib < to - 85) {
        fit(box, at(rib, 10.8, 12.3), at(rib, 1.6, 14.35), 1.65, 2.25, basalt);
        const step = Math.round(rib / BAY) % 3;
        fit(box, at(rib - 8 - step, 2.35, 14.38), at(rib + 8 + step, 2.35, 14.42),
          2.08, 1.16, step === 1 ? basalt : weathered);
      }
      // A single tube runs through each bay. The sleeve stays open at both
      // ends around the tube; no hidden end disks or duplicate barrel segments.
      fit(duct, at(s - .04, 5, 8), at(exiting ? end : end + .04, 5, 8), 1.24, 1.24, iron);
      fit(duct, at(rib - .32, 5, 8), at(rib + .32, 5, 8), 1.60, 1.60, socket);
      fit(box, at(rib, 7, 6.7), at(rib, 5, 7.7), 1.3, .67, iron);
    }
  }

  if (side < 0) {
    // Cold-side basalt behind the gallery posts. The hot bank remains open;
    // the wall never becomes a roof or crosses the exterior duct.
    const routeEnd = volcanicEdgeLength(edgeId);
    const limit = Math.min(to, routeEnd - 33), stride = BAY;
    function profile(s: number): THREE.Vector3[] {
      const ease = Math.min(THREE.MathUtils.smoothstep(s, FROM - 15, FROM + 52),
        1 - THREE.MathUtils.smoothstep(s, routeEnd - 141, routeEnd - 27));
      const fold = Math.sin(s * .083) * .71 + Math.sin(s * .319) * .51;
      const crest = 15.5 + fold * 1.48;
      return [
        at(s, 14.1 + fold * .52, -8.2),
        at(s + fold * 1.25, 13.7 + fold * .37, -3 + 7.4 * ease),
        at(s - fold * 1.75, 15.05 + fold * .73, -1.9 + 11.3 * ease),
        at(s, 16.3 + fold * .83, -.2 + crest * ease),
        at(s, 21.1 + fold * .74, -1.7 + (crest - 3.8) * ease),
      ];
    }
    const emit = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, swatch: THREE.Color) => {
      for (const v of [a,b,c]) {
        positions.push(v.x,v.y,v.z);
        colors.push(swatch.r,swatch.g,swatch.b);
      }
    };
    let previous = profile(from);
    for (let s = from; s < limit; s += stride) {
      const end = Math.min(s + stride, limit);
      const next = profile(end), mid = profile((s + end) / 2), band = Math.round(s / stride);
      for (let row = 0; row < 4; row++) {
        const a = previous[row], b = next[row], c = previous[row + 1], d = next[row + 1];
        const shade = (row === 1 ? 2 : row === 2 || row === 3 ? 1 : 0);
        const face = backingStone[(band + row * 2) % 6 === 0 ? (shade + 2) % 3 : shade];
        const second = backingStone[(band * 2 + row) % 5 === 0 ? (shade + 1) % 3 : shade];
        if (row < 2) {
          emit(a, c, b, face);
          emit(b, c, d, second);
        } else {
          const fold = mid[row].clone().lerp(mid[row + 1], band % 2 ? .37 : .61);
          emit(a, c, fold, face);
          emit(c, d, fold, second);
          emit(d, b, fold, backingStone[(shade + 1) % 3]);
          emit(b, a, fold, face);
        }
      }
      previous = next;
    }
  }

  if (side < 0) for (const s of outlets(from)) {
    fit(flange, at(s, 5, 8), at(s, OUTLET_OFFSET, 9), 1.03, 1.03, iron);
    fit(flange, at(s, OUTLET_OFFSET, 8.73), at(s, OUTLET_OFFSET, OUTLET_TOP), 1.23, 1.23, socket);
  }

  if (side > 0) addVolcanicGalleryRoof(from, to, (s, lateral, height) => galleryPoint(edgeId, s, lateral, height),
    (a, b, c, color) => { for (const v of [a, b, c]) { positions.push(v.x, v.y, v.z); colors.push(color.r, color.g, color.b); } },
    [ground, basalt, weathered]);

  const stockVertices = positions.length / 3;
  const hasCurb = showAnchoredFeet && edgeId === 'ground-2' && side > 0 && from === 1200;
  if (hasCurb) {
    // Keep both ends under the original shoulder so the basalt curb reads as
    // part of the lava-side bank. Nothing here is part of the drivable surface.
    function curbSection(s: number) {
      const fade = Math.min(1, (s - 1224) / 8, (1284 - s) / 8);
      const crest = -2.15 + 2.77 * fade;
      return [at(s, 3.70, -2.26), at(s, 3.95, crest), at(s, 4.73, crest), at(s, 5.08, -2.34)];
    }
    let previous = curbSection(1224);
    for (let s = 1228; s <= 1284; s += 4) {
      const next = curbSection(s);
      for (let i = 0; i < curbStone.length; i++) {
        const color = curbStone[i];
        for (const v of [previous[i], next[i], previous[i + 1], next[i], next[i + 1], previous[i + 1]]) {
          positions.push(v.x, v.y, v.z);
          colors.push(color.r, color.g, color.b);
        }
      }
      previous = next;
    }
  }

  if(showAnchoredFeet){
    // One normalized byte per vertex, shared by the paired-bank shader.
    // Positive on the owned long face only; the low end fades into its foot.
    const mask=new Uint8Array(positions.length/3),coords=box.attributes.position,index=box.index!;
    for(const first of innerRibFaces)for(let j=0;j<6;j++)
      mask[first+j]=coords.getY(index.getX(6+j))>0?255:1;
    geometry.setAttribute('volcanicRibFace',new THREE.Uint8BufferAttribute(mask,1,true));
  }
  feet?.dispose();
  [box, duct, flange, shoulder].forEach(g => g.dispose());
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  attachVolcanicRibFootTier(geometry,tierRibs);
  if (hasCurb) {
    const fullVertices = positions.length / 3;
    geometry.setDrawRange(0, fullVertices);
    geometry.userData.setVolcanicGalleryCurbTier = (detailed: boolean) => {
      const count = detailed ? fullVertices : stockVertices;
      if (geometry.drawRange.count !== count) geometry.setDrawRange(0, count);
    };
  }
  return geometry;
}

/** Replace a chunk's heat card with two vent-anchored quads in a single pass: on the gallery's ducts unless told otherwise. */
export function createVolcanicGallerySteam(edgeId: string, from: number, half: number,
  vents: readonly number[] = outlets(from), offset = OUTLET_OFFSET, top = OUTLET_TOP) {
  const xyz: number[] = [], uv: number[] = [], index: number[] = [];
  for (const s of vents) {
    const { right, forward } = sampleVolcanicRoute(edgeId, s);
    const axis = new THREE.Vector3(...right).multiplyScalar(.86)
      .addScaledVector(new THREE.Vector3(...forward), .5).normalize();
    const foot = galleryPoint(edgeId, s, -half - offset, top);
    const crest = galleryPoint(edgeId, s + 3, -half - offset - 4, top + 15);
    const base = xyz.length / 3;
    for (const [center, width] of [[foot, .66], [crest, 4.2]] as const) {
      xyz.push(...center.clone().addScaledVector(axis, -width).toArray(),
        ...center.clone().addScaledVector(axis, width).toArray());
    }
    uv.push(0, 0, 1, 0, 0, 1, 1, 1);
    index.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  const material = new THREE.ShaderMaterial({
    uniforms: { flowTime: { value: 0 } },
    transparent: true, depthTest: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    vertexShader: `
      varying vec2 steamUv;
      varying float phase;
      void main() {
        steamUv = uv;
        phase = position.x * .031;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float flowTime;
      varying vec2 steamUv;
      varying float phase;
      void main() {
        vec2 p = steamUv;
        float rise = p.y * 14.0 - flowTime * 2.15 + phase;
        float twist = sin(rise * .71 + sin(rise * .63) * .8) * p.y * .22;
        float crosswind = p.x - .5 + twist;
        float core = 1.0 - smoothstep(.11, .49, abs(crosswind));
        float billow = .48 + .28 * sin(rise + 7.0 * crosswind)
          + .16 * sin(rise * 1.63 - 10.0 * crosswind);
        float diffuse = 1.0 - smoothstep(.25, 1.0, p.y);
        gl_FragColor = vec4(mix(vec3(.48, .34, .30), vec3(.79, .71, .67), diffuse),
          core * diffuse * billow * .48);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'volcanic-gallery-steam';
  return mesh;
}
