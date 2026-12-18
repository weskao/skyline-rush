// Deterministic Three.js sources for the five shared Wheel Studio glTF models. No textures or downloads.
import { mkdir, writeFile } from 'node:fs/promises';
import { BufferAttribute, Color, ExtrudeGeometry, LatheGeometry, Mesh, MeshStandardMaterial, Shape, Path, Vector2 } from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RIM_MODEL_DIR, WHEEL_RIMS } from '../../src/wheel-rim-catalog.ts';

// GLTFExporter uses the browser FileReader to finish its binary buffer.
globalThis.FileReader ??= class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend?.();
  }
};

const TAU = Math.PI * 2;
const polar = (r, a) => [r * Math.cos(a), r * Math.sin(a)];
const contour = (points, Ctor = Shape) => {
  const p = new Ctor();
  p.moveTo(...points[0]);
  for (const point of points.slice(1)) p.lineTo(...point);
  p.closePath();
  return p;
};
const circle = (r, n = 40) => Array.from({ length: n }, (_, i) => polar(r, TAU * i / n));
const arcWindows = () => Array.from({ length: 3 }, (_, i) => {
  const a = i * TAU / 3 + .26;
  const outer = Array.from({ length: 17 }, (_, j) => polar(.806, a + 1.36 * j / 16));
  const inner = Array.from({ length: 16 }, (_, j) => {
    const t = 1 - j / 16;
    return polar(.785 - .345 * Math.sin(Math.PI * t) ** .84, a + 1.36 * t - .23 * Math.sin(Math.PI * t));
  });
  return contour([...outer, ...inner], Path);
});

function spoke(a, profile, kind = Shape) {
  return contour(profile.map(([r, width]) => polar(r, a + width)), kind);
}

function repeat(n, fn) {
  for (let i = 0; i < n; i++) fn(i * TAU / n);
}

const recipes = {
  'arc-3'(plate, face) {
    plate(.91, arcWindows(), face, -.095, .075);
  },
  'fork-6'(_plate, face, solid) {
    repeat(6, a => solid(spoke(a, [[.23,-.34],[.55,-.12],[.91,-.22],[.97,-.13],[.69,0],[.97,.13],
      [.91,.22],[.55,.12],[.23,.34]]), face, -.16, .075));
  },
  'bridge-5'(_plate, face, solid) {
    repeat(5, a => {
      const bridge = spoke(a, [[.19,-.42],[.53,-.24],[.96,-.17],[.96,.17],[.53,.24],[.19,.42]]);
      bridge.holes.push(spoke(a, [[.37,-.085],[.83,-.055],[.88,0],[.83,.055],[.37,.085],[.32,0]], Path));
      solid(bridge, face, -.105, .075);
    });
  },
  lattice(_plate, face, solid) {
    repeat(10, a => {
      solid(spoke(a, [[.21,-.23],[.48,-.09],[.95,.17],[.95,.25],[.49,.09],[.21,.15]]), face, -.18, .066);
      solid(spoke(a, [[.49,.02],[.95,-.25],[.95,-.16],[.49,.15]]), '#8e9faa', -.10, .080);
    });
  },
  'slot-8'(plate, face) {
    const windows = Array.from({ length: 8 }, (_, i) => {
      const a = TAU * i / 8, [cx, cy] = polar(.63, a);
      const spin = (x, y) => [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)];
      const points = [];
      for (const [x, y, start] of [[.14,.105,0],[-.14,.105,Math.PI/2],[-.14,-.105,Math.PI],[.14,-.105,3*Math.PI/2]]) {
        for (let j = 0; j <= 3; j++) {
          const t = start + j * Math.PI / 6;
          points.push(spin(x + .035 * Math.cos(t), y + .035 * Math.sin(t)));
        }
      }
      return contour(points, Path);
    });
    plate(.92, windows, face, -.185, .075);
  },
};
const finishes = {
  // Face, barrel, cut metal, roughness, metalness, dish depth in normalized wheel units.
  'arc-3': ['#8eacb8', '#40505a', '#b7d2db', .38, .71, .145], // blue titanium
  'fork-6': ['#b89360', '#56493b', '#e2c99c', .47, .62, .19], // satin champagne
  'bridge-5': ['#c4cdd2', '#374650', '#e9eae6', .30, .78, .17], // diamond-cut silver
  lattice: ['#667986', '#35414a', '#b2c4cc', .50, .66, .155], // split-tone tungsten
  'slot-8': ['#626e78', '#3b444d', '#c59055', .53, .56, .13], // graphite with muted copper
};

function rimModel(file) {
  const geometries = [];
  const [face, barrel, accent, roughness, metalness, dish] = finishes[file];
  function add(geometry, tint, recess = 0) {
    geometry.deleteAttribute('uv');
    const positions = geometry.getAttribute('position');
    const normals = geometry.getAttribute('normal');
    const color = new Color(tint);
    const data = new Float32Array(positions.count * 3);
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
      const normalZ = normals.getZ(i);
      const radius = Math.hypot(x, y);
      if (recess > 0) {
        const span = .60;
        const t = Math.min(1, Math.max(0, (radius - .22) / span));
        positions.setZ(i, z - recess * (1 - t * t * (3 - 2 * t)));
        if (t > 0 && t < 1) {
          // Apply the inverse-transpose of the same radial bend to the bevel and face normals.
          const slope = 6 * recess * t * (1 - t) * normalZ / (span * radius);
          normals.setXY(i, normals.getX(i) - x * slope, normals.getY(i) - y * slope);
        }
      }
      // Machined bevels catch the key light. Darker walls keep the cutouts legible.
      const depth = Math.max(0, Math.min(1, (z + .32) / .39));
      const bevel = 1 - Math.abs(Math.abs(normalZ) - .7) / .7;
      const tone = .60 + .32 * depth + .21 * depth * Math.max(0, bevel);
      data.set([Math.min(1, color.r * tone), Math.min(1, color.g * tone), Math.min(1, color.b * tone)], i * 3);
    }
    geometry.setAttribute('color', new BufferAttribute(data, 3));
    geometries.push(geometry.index ? geometry.toNonIndexed() : geometry);
  }
  function ring(profile, tint, segments = 36, recess = 0) {
    add(new LatheGeometry(profile.map(([r, d]) => new Vector2(r, d)), segments).rotateX(Math.PI / 2), tint, recess);
  }
  // The hub can sit deeper than the spokes, which sweep past the fixed brake caliper.
  function solid(shape, tint, back, front, recess = dish * .35) {
    const bevel = shape.holes.length || tint === barrel ? .012 : .018;
    add(new ExtrudeGeometry(shape, { depth: front - back - 2 * bevel, bevelEnabled: true,
      bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 1 }).translate(0, 0, back + bevel), tint, recess);
  }
  function plate(radius, holes, tint, back, front) {
    const shape = contour(circle(radius));
    // Model the seat around the center lock so the dished plate cannot span over it.
    shape.holes.push(contour(circle(.203, 12), Path), ...holes);
    solid(shape, tint, back, front);
  }
  ring([[1,-.68],[1,0],[.987,.043],[.952,.056],[.90,.009],[.887,-.085],[.932,-.205],[.94,-.66]], barrel);
  ring([[.987,.043],[.975,.064],[.949,.077],[.928,.05]], file === 'slot-8' ? face : accent);
  recipes[file](plate, face, solid);
  const hubSegments = file === 'slot-8' ? 16 : 24;
  ring([[.132,-.20],[.20,-.20],[.238,-.056],[.193,.032],[.14,.063]], face, hubSegments, dish);
  ring([[.176,.041],[.165,.062],[.148,.071],[.123,.057]], accent, hubSegments, dish);
  solid(contour(circle(.129, 6)), barrel, -.055, .083, dish);
  const geometry = mergeVertices(mergeGeometries(geometries), 1e-5);
  geometry.normalizeNormals();
  const material = new MeshStandardMaterial({ color: 'white', vertexColors: true, roughness, metalness });
  material.name = 'wheel_rim_satin';
  const mesh = new Mesh(geometry, material);
  mesh.name = 'rim_finish';
  return mesh;
}

const output = new URL(`../../public/${RIM_MODEL_DIR}`, import.meta.url);
await mkdir(output, { recursive: true });
for (const { file } of WHEEL_RIMS) {
  const mesh = rimModel(file);
  const glb = await new GLTFExporter().parseAsync(mesh, { binary: true });
  await writeFile(new URL(`${file}.glb`, output), Buffer.from(glb));
  console.log(`${file}.glb: ${mesh.geometry.index.count / 3} triangles, 1 primitive, ${glb.byteLength} bytes`);
}
