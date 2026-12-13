import * as THREE from 'three';

// Visual car coordinates. The outer vertices retain the authored beltline; the
// inboard rows bring the screen into an earlier, gently crowned roof.
const authoredStations = [
  [-.950, .585, .879, .549, .891, 0],
  [-.857, .650, .895, .565, .949, .003],
  [-.769, .741, .913, .582, 1.013, .007],
  [-.671, .833, .931, .601, 1.080, .011],
  [-.550, .900, .944, .620, 1.152, .015],
  [-.395, .932, .949, .639, 1.220, .019],
  [-.216, .944, .949, .650, 1.273, .022],
  [-.029, .945, .949, .651, 1.300, .024],
  [ .150, .945, .949, .647, 1.312, .025],
  [ .319, .945, .950, .639, 1.315, .025],
  [ .488, .940, .949, .629, 1.308, .024],
  [ .649, .929, .950, .619, 1.288, .022],
  [ .800, .910, .954, .610, 1.260, .019],
  [ .936, .880, .962, .602, 1.231, .017],
  [1.059, .839, .974, .593, 1.201, .015],
  [1.179, .797, .986, .584, 1.173, .013],
  [1.300, .760, .994, .574, 1.144, .011],
  [1.427, .730, .994, .563, 1.117, .010],
  [1.556, .703, .994, .552, 1.091, .008],
  [1.682, .680, .994, .540, 1.069, .006],
  [1.800, .660, .994, .530, 1.050, .005],
  [1.912, .645, .999, .520, 1.037, .004],
  [2.021, .634, 1.006, .513, 1.029, .003],
  [2.118, .626, 1.014, .506, 1.025, .001],
  [2.200, .620, 1.019, .500, 1.022, 0],
];

export function canopySurface(stations = authoredStations, columns = 7) {
  const vertices = [], faces = [];
  for (const [z, base, baseY, roof, roofY, crown] of stations) {
    vertices.push(-base,baseY,z, -roof,roofY,z);
    if (columns === 7) vertices.push(-roof*.56,roofY+crown*.76,z);
    vertices.push(0,roofY+crown,z);
    if (columns === 7) vertices.push(roof*.56,roofY+crown*.76,z);
    vertices.push(roof,roofY,z, base,baseY,z);
  }
  for (let row = 0; row < stations.length-1; row++) {
    for (let col = 0; col < columns-1; col++) {
      const a = row * columns + col, b = a + columns;
      faces.push(a,b,a+1, a+1,b,b+1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

const sourceCanopy = canopySurface();
const localCanopies = new Map();
const cleanGlass = new WeakMap();
export function refineAuthoredRoadsterCanopy(glass) {
  if (glass.matrixAutoUpdate) glass.updateMatrix();
  const key = glass.matrix.elements.join(',');
  if (!localCanopies.has(key)) {
    localCanopies.set(key, sourceCanopy.clone().applyMatrix4(glass.matrix.clone().invert()));
  }
  glass.geometry = localCanopies.get(key);
  // The previous glass baked its flat roof normals and AO. This glass uses
  // its own curved normals and the original clearcoat finish.
  if (!cleanGlass.has(glass.material)) {
    const material = glass.material.clone();
    material.normalMap = null;
    material.aoMap = null;
    cleanGlass.set(glass.material, material);
    cleanGlass.set(material, material);
  }
  glass.material = cleanGlass.get(glass.material);
}
