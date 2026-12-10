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
      [.91,.22],[.55,.12],[.23,.34]]), face, -.16, .025));
  },
  'bridge-5'(_plate, face, solid) {
    repeat(5, a => {
      const bridge = spoke(a, [[.19,-.42],[.53,-.24],[.96,-.17],[.96,.17],[.53,.24],[.19,.42]]);
      bridge.holes.push(spoke(a, [[.37,-.085],[.83,-.055],[.88,0],[.83,.055],[.37,.085],[.32,0]], Path));
      solid(bridge, face, -.105, .035);
    });
  },
  lattice(_plate, face, solid) {
    repeat(10, a => {
      solid(spoke(a, [[.21,-.23],[.48,-.09],[.95,.17],[.95,.25],[.49,.09],[.21,.15]]), face, -.18, -.04);
      solid(spoke(a, [[.49,.02],[.95,-.25],[.95,-.16],[.49,.15]]), '#72848d', -.10, .005);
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
    plate(.92, windows, face, -.185, -.025);
  },
};
const finishes = {
  'arc-3': ['#82919d', '#52616b', '#b5c5cf'],
  'fork-6': ['#cd9f61', '#635344', '#e1c293'],
  'bridge-5': ['#acbac4', '#374653', '#e0e7eb'],
  lattice: ['#8398a7', '#44596a', '#bbcdd9'],
  'slot-8': ['#83929c', '#516171', '#efa45a'],
};

function rimModel(file) {
  const geometries = [];
  const [face, barrel, accent] = finishes[file];
  function add(geometry, tint) {
    geometry.deleteAttribute('uv');
    const positions = geometry.getAttribute('position');
    const color = new Color(tint);
    const data = new Float32Array(positions.count * 3);
    for (let i = 0; i < positions.count; i++) {
      // Baked machining tint, not an extra shader, texture, pass or emission.
      const sheen = .78 + .22 * Math.min(1, Math.max(0, (positions.getZ(i) + .25) / .34));
      data.set([color.r * sheen, color.g * sheen, color.b * sheen], i * 3);
    }
    geometry.setAttribute('color', new BufferAttribute(data, 3));
    geometries.push(geometry.index ? geometry.toNonIndexed() : geometry);
  }
  function ring(profile, tint, segments = 36) {
    add(new LatheGeometry(profile.map(([r, d]) => new Vector2(r, d)), segments).rotateX(Math.PI / 2), tint);
  }
  function solid(shape, tint, back, front) {
    const bevel = .012;
    add(new ExtrudeGeometry(shape, { depth: front - back - 2 * bevel, bevelEnabled: true,
      bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 1 }).translate(0, 0, back + bevel), tint);
  }
  function plate(radius, holes, tint, back, front) {
    const shape = contour(circle(radius));
    shape.holes.push(...holes);
    solid(shape, tint, back, front);
  }
  ring([[1,-.68],[1,0],[.985,.045],[.94,.06],[.89,.008],[.89,-.11],[.94,-.22],[.94,-.66]], barrel);
  ring([[.985,.045],[.961,.077],[.928,.058]], file === 'slot-8' ? face : accent);
  recipes[file](plate, face, solid);
  ring([[.132,-.20],[.20,-.20],[.214,-.076],[.192,.044],[.14,.068]], face, 24);
  ring([[.173,.053],[.165,.065],[.148,.072],[.123,.058]], accent, 24);
  solid(contour(circle(.129, 6)), barrel, -.055, .083);
  const geometry = mergeVertices(mergeGeometries(geometries), 1e-5);
  geometry.normalizeNormals();
  const material = new MeshStandardMaterial({ color: 'white', vertexColors: true, roughness: .43, metalness: .64 });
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
