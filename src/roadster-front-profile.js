import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Photo-matched styling in car-local units (nose = -Z), not prototype/CAD measurements.
// [half-width, height, center depth] left-to-right; separate bands keep the hard folds.
const stations = [-1, -.75, -.5, -.25, 0, .25, .5, .75, 1];
function band(upper, lower, sweep = .016) {
  const positions = [], indices = [];
  for (const t of stations) {
    for (const [width, height, depth] of [upper, lower]) {
      positions.push(width * t, height + .002 * t ** 2, depth + sweep * t ** 2);
    }
  }
  for (let a=0; a<positions.length/3-2; a+=2) indices.push(a,a+2,a+1,a+1,a+2,a+3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions,3)).setIndex(indices);
  g.computeVertexNormals();
  return g;
}

const upperLip = band([.797,.62155,-2.519],[.797,.6175,-2.519]);
const blade = mergeGeometries([
  band([.791,.6246,-2.516],[.791,.6216,-2.516]),
  band([.790,.6175,-2.512],[.790,.6115,-2.512]),
]);
const lowerLip = band([.797,.6115,-2.520],[.799,.603,-2.520]);
const fascia = band([.799,.603,-2.514],[.783,.455,-2.517]);
const intake = mergeGeometries([
  band([.783,.455,-2.517],[.768,.439,-2.489],.008),
  band([.768,.439,-2.489],[.782,.327,-2.489],.008),
]);
const splitterNose = -2.56;
const edge = band([.857,.329,splitterNose],[.857,.314,splitterNose],.026);
const deck = band([.816,.329,-2.440],[.857,.329,splitterNose],.026);
const splitter = mergeGeometries([edge,deck]);

const bladeMaterial = new THREE.MeshStandardMaterial({
  color: '#e7eaeb', emissive: '#e8e9e8', emissiveIntensity: .62,
  metalness: .10, roughness: .34,
});

export const roadsterFront = { upperLip, blade, lowerLip, fascia, intake, splitter, bladeMaterial };
function tint(geometry, grey) {
  const colors = new Float32Array(geometry.getAttribute('position').count * 3).fill(grey);
  geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
  return geometry;
}
const tintParts = [[upperLip,.62],[lowerLip,.57],[fascia,1],[intake,.38]].map(([geo,grey]) => tint(geo.clone(),grey));
const frontTrim = mergeGeometries(tintParts);
for (const geo of tintParts) geo.dispose();
const pocketCache = new WeakMap();
const colorMaterial = new WeakMap();
function replaceFrontOfPocket(source) {
  if (pocketCache.has(source)) return pocketCache.get(source);
  const position = source.getAttribute('position');
  if (!position || !source.getAttribute('normal') || !source.index) return undefined;
  const index = source.index.array, keep = [], remap = new Map();
  const rear = new THREE.BufferGeometry();
  // The authored pocket contains front and rear trim in one draw. Reindex only the
  // retained triangles; copy their attributes verbatim instead of rebuilding normals.
  for (let i=0;i<index.length;i+=3) {
    const tri = [index[i],index[i+1],index[i+2]];
    if (tri.every(vertex => position.getZ(vertex) < -2.30)) continue;
    for (const vertex of tri) {
      if (!remap.has(vertex)) remap.set(vertex,remap.size);
      keep.push(remap.get(vertex));
    }
  }
  if (keep.length===index.length || !keep.length) return undefined;
  for (const key of ['position','normal']) {
    const attr = source.getAttribute(key), values = [];
    for (const i of remap.keys()) values.push(attr.getX(i),attr.getY(i),attr.getZ(i));
    rear.setAttribute(key,new THREE.Float32BufferAttribute(values,3));
  }
  rear.setIndex(keep);
  const combined = mergeGeometries([tint(rear,1),frontTrim]);
  rear.dispose();
  if (combined) {
    pocketCache.set(source,combined);
    pocketCache.set(combined,combined);
  }
  return combined;
}

const splitterCache = new WeakMap();
export function refineAuthoredRoadsterNose(car) {
  // The acquisition preview has no race rig. Park with the body paint visible inside the seal.
  for (const name of ['r2_led', 'r2_optics']) {
    const part = car.getObjectByName(name);
    if (part) part.visible = false;
  }
  const headlamp = car.getObjectByName('headlamp');
  const pocket = car.getObjectByName('lamp_pockets');
  const oldSplitter = car.getObjectByName('splitter');
  if (!pocket?.isMesh || !headlamp?.isMesh) return;
  const geometry = replaceFrontOfPocket(pocket.geometry);
  if (!geometry) return;
  pocket.geometry = geometry;
  if (!pocket.material.vertexColors) {
    let material = colorMaterial.get(pocket.material);
    if (!material) {
      material = pocket.material.clone();
      material.vertexColors = true;
      colorMaterial.set(pocket.material,material);
    }
    pocket.material = material;
  }
  headlamp.geometry = blade;
  headlamp.material = bladeMaterial;
  // Existing splitter keeps its named node and local transform; map the shared visual
  // coordinates into that node's own space rather than moving it or adding a mesh.
  if (oldSplitter?.isMesh) {
    let trimmed = splitterCache.get(oldSplitter.geometry);
    if (!trimmed) {
      oldSplitter.updateMatrix();
      trimmed = splitter.clone().applyMatrix4(oldSplitter.matrix.clone().invert());
      splitterCache.set(oldSplitter.geometry,trimmed);
      splitterCache.set(trimmed,trimmed);
    }
    oldSplitter.geometry = trimmed;
  }
}
