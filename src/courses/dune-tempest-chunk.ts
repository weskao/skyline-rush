import * as THREE from 'three';
import { DUNE_TEMPEST_COURSE, DUNE_TEMPEST_GRAPH } from './dune-tempest.ts';
import { DUNE_TAKEOFF_PAD_METRES } from './dune-tempest-runtime-adapter.ts';
import { addDuneSandstoneFins } from './dune-sandstone-fins.ts';
import { duneCutBarriers,isDuneCutBarrier } from './dune-cut-barriers.ts';
import { dunePavementUV,isDuneWeatheredPavement } from './dune-weathered-road.ts';
import { setAtlasRoadSurface } from '../track-atlas-surface.ts';
import { buildDuneRoadChunk, positionDuneHazards,
  duneSurfaceIntervals, duneWeatherBudget } from './dune-tempest-geometry.ts';

type Quality = 'low' | 'medium' | 'high';
type Point = readonly [number, number, number];
type Frame = { readonly point: Point; readonly right: Point; readonly up: Point;
  readonly forward: Point; readonly width: number };
type Sampler = (edgeId: string, localS: number) => Frame;

// Shape storm billboards in their existing point draw. Use view depth to keep
// large close particles out of the chase camera; no texture or extra uploads.
function styleDuneDust(material: THREE.PointsMaterial) {
  const depth = 'varying float duneDustDepth;';
  material.customProgramCacheKey = () => 'dune-wind-dust-v1';
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + depth)
      .replace('#include <project_vertex>', '#include <project_vertex>\nduneDustDepth = -mvPosition.z;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + depth)
      .replace('#include <map_particle_fragment>', `
        #include <map_particle_fragment>
        vec2 p = (gl_PointCoord - 0.5) * 2.0;
        vec2 stretched = vec2(p.x + 0.13 * p.y, 1.34 * p.y);
        float disk = 1.0 - smoothstep(0.21, 0.98, length(stretched));
        float nearbyClearance = smoothstep(6.0, 23.0, duneDustDepth);
        diffuseColor.a *= disk * nearbyClearance;
      `);
  };
}


/** Streamed native Three.js map-owned scenery. Caller owns chunk lifetime and passes the
 * shared CourseGraph frame sampler. No second renderer, physics, race or AI engine.
 */
export function createDuneTempestVisualChunk(parent: THREE.Object3D, edgeId: string,
  startS: number, endS: number, routeLength: (id: string) => number,
  sample: Sampler, initialQuality: Quality = 'medium') {
  const edge = DUNE_TEMPEST_GRAPH.edges.find(e => e.id === edgeId);
  if (!edge) throw new RangeError('Unknown Dune edge: ' + edgeId);
  const authoredEdge = DUNE_TEMPEST_COURSE.edges.find(e => e.id === edgeId)!;
  const length = routeLength(edgeId);
  if (![startS, endS, length].every(Number.isFinite) || startS < 0 || endS <= startS ||
    endS > length || length <= 0) throw new RangeError('Invalid Dune chunk range');

  const group = new THREE.Group();
  group.name = 'Dune chunk ' + edgeId;
  parent.add(group);
  let disposed = false;
  const addMesh = (name: string, positions: number[], indices: number[], color: number) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const material = new THREE.MeshStandardMaterial({ color, roughness: 1, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  // Never cover the canyon air crossing with a fake, continuously solid bridge.
  const parts = edge.mode === 'flight'
    ? duneSurfaceIntervals(startS, endS, length, DUNE_TAKEOFF_PAD_METRES, authoredEdge.landing!.clearLengthMeters)
    : [[startS, endS]];
  const paved=isDuneWeatheredPavement(edgeId), pavement: THREE.MeshStandardMaterial[] = [];
  for (const [from, to] of parts) {
    const ribbon = buildDuneRoadChunk(sample, edgeId, from, to, edge.width, 1.5);
    const road=addMesh('Dune road', ribbon.positions, ribbon.roadIndices, paved ? 0x5b5146 : 0xab7546);
    if (paved) {
      road.geometry.setAttribute('uv',dunePavementUV(edgeId,from,to,ribbon.positions.length/12));
      road.material.roughness=.92;
      pavement.push(road.material);
    }
    if (isDuneCutBarrier(edgeId)) {
      const {colors,barrierVertexBase}=duneCutBarriers(edgeId,from,to,length,edge.width,sample,ribbon.positions,ribbon.shoulderIndices);
      const shoulder=addMesh('Dune shoulder',ribbon.positions,ribbon.shoulderIndices,0xffffff);
      shoulder.geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
      shoulder.geometry.userData.barrierVertexBase=barrierVertexBase;
      shoulder.material.vertexColors=true;
    } else addMesh('Dune shoulder', ribbon.positions, ribbon.shoulderIndices, 0xb77b49);
  }

  addDuneSandstoneFins(group,edgeId,startS,endS,length,sample);
  const placed = positionDuneHazards(DUNE_TEMPEST_COURSE.hazards, edgeId, length, sample);
  for (const hazard of placed) {
    if (hazard.atS < startS || (hazard.atS >= endS && endS !== length)) continue;
    const sandPit = hazard.kind === 'sand-pit' || hazard.kind === 'scree';
    const geometry = sandPit
      ? new THREE.CircleGeometry(hazard.visualRadiusMeters, initialQuality === 'low' ? 12 : 24)
      : new THREE.DodecahedronGeometry(hazard.visualRadiusMeters, 0);
    const material = new THREE.MeshStandardMaterial({
      color: hazard.kind === 'sand-pit' ? 0x795136 : hazard.kind === 'scree' ? 0xa77a55 : 0x82523a,
      roughness: 1, side: THREE.DoubleSide, flatShading: true,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'Dune hazard ' + hazard.id;
    mesh.position.set(hazard.position[0], hazard.position[1], hazard.position[2]);
    if (sandPit) {
      const frame = sample(edgeId, hazard.atS);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1), new THREE.Vector3(...frame.up));
      mesh.position.addScaledVector(new THREE.Vector3(...frame.up), .045);
    }
    mesh.castShadow = !sandPit;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // The arch and massive ring have world-space depth, not JPEG/photo-plane backdrops.
  for (const landmark of DUNE_TEMPEST_COURSE.landmarks.filter(x => x.edgeId === edgeId)) {
    const s = landmark.atFraction * length;
    if (s < startS || (s >= endS && endS !== length)) continue;
    const frame = sample(edgeId, s);
    const stoneRing = landmark.id === 'monumental-stone-ring';
    const radius = stoneRing ? 35 : Math.max(25, edge.width / 2 + 11);
    const arch = new THREE.Group();
    arch.name = 'Dune landmark ' + landmark.id;
    const offset = stoneRing ? 85 : 0;
    arch.position.set(...frame.point);
    arch.position.addScaledVector(new THREE.Vector3(...frame.right), offset);
    arch.position.addScaledVector(new THREE.Vector3(...frame.up), 5);
    arch.rotation.y = Math.atan2(-frame.forward[0], -frame.forward[2]);
    const stone = new THREE.MeshStandardMaterial({color:0x966047, roughness:1, flatShading:true});
    const torus = new THREE.Mesh(new THREE.TorusGeometry(radius, 5, 8, 32, Math.PI), stone);
    torus.name = 'Natural stone arch';
    arch.add(torus);
    for (const side of [-1, 1]) {
      const support = new THREE.Mesh(new THREE.CylinderGeometry(4.3, 6.8, 11, 7), stone);
      support.position.set(side * radius, -1.5, 0);
      arch.add(support);
    }
    group.add(arch);
  }

  // One deterministic dust field per authored weather zone, owned by its midpoint chunk.
  const dustRadius = 88, dustSpan = dustRadius * 2;
  const storms: { geometry: THREE.BufferGeometry; centres: Float32Array; seeds: Float32Array;
    rightX: number; rightZ: number; lastTime: number; uploaded: number;
    particleBudgets: (typeof DUNE_TEMPEST_COURSE.weatherZones)[number]['particleBudgets'] }[] = [];
  for (const zone of DUNE_TEMPEST_COURSE.weatherZones.filter(x => x.edgeId === edgeId)) {
    const centre = length * (zone.startFraction + zone.endFraction) / 2;
    if (centre < startS || (centre >= endS && endS !== length)) continue;
    const frame = sample(edgeId, centre), count = zone.particleBudgets.high;
    const centres = new Float32Array(count * 3), seeds = new Float32Array(count);
    for (let i = 0; i < zone.particleBudgets.high; i++) {
      const t = i / zone.particleBudgets.high, r = 22 + (i * 37 % 70);
      seeds[i] = Math.sin(i * 2.4) * r + dustRadius;
      centres[i*3] = frame.point[0] + frame.forward[0] * (t * 120 - 60);
      centres[i*3+1] = frame.point[1] + 1.5 + (i * 13 % 24);
      centres[i*3+2] = frame.point[2] + frame.forward[2] * (t * 120 - 60);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(centres.slice(), 3).setUsage(THREE.DynamicDrawUsage));
    geometry.computeBoundingSphere();
    // Cull once against the whole advection envelope, not a stale initial pose.
    geometry.boundingSphere!.radius += dustRadius + 1;
    const dust = new THREE.Points(geometry, new THREE.PointsMaterial({
      color: 0xe5bd83, size: 1.35, transparent: true, opacity: .24,
      depthWrite: false, sizeAttenuation: true,
    }));
    styleDuneDust(dust.material);
    dust.name = 'Dune sandstorm ' + zone.id;
    group.add(dust);
    storms.push({geometry, centres, seeds, rightX:frame.right[0], rightZ:frame.right[2],
      lastTime:NaN, uploaded:0, particleBudgets:zone.particleBudgets});
  }

  let previousRoadQuality: Quality | undefined;
  const update = (time: number, quality: Quality, reducedMotion: boolean) => {
    if (disposed) return;
    if (previousRoadQuality!==quality) {
      for (const mat of pavement) setAtlasRoadSurface(mat,'dune-weathered-pavement',quality);
      previousRoadQuality=quality;
    }
    for (const storm of storms) {
      const budget = duneWeatherBudget(storm, quality, reducedMotion);
      storm.geometry.setDrawRange(0, budget);
      if (!budget || !Number.isFinite(time) || (storm.lastTime === time && storm.uploaded >= budget)) continue;
      const a = storm.geometry.getAttribute('position') as THREE.BufferAttribute;
      const array = a.array as Float32Array;
      // Crosswind moves in the sampled route frame. Respawn at the outer edges,
      // beyond the driveable corridor, never directly across the driver's view.
      for (let i = 0; i < budget; i++) {
        const speed = 7.2 + (i % 9) * .45;
        const drift = storm.seeds[i] + (time % (dustSpan / speed)) * speed;
        const lateral = ((drift % dustSpan + dustSpan) % dustSpan) - dustRadius;
        array[i*3] = storm.centres[i*3] + storm.rightX * lateral;
        array[i*3+1] = storm.centres[i*3+1] + .55 * Math.sin(time*.53+i*.22);
        array[i*3+2] = storm.centres[i*3+2] + storm.rightZ * lateral;
      }
      storm.lastTime = time;
      storm.uploaded = budget;
      a.clearUpdateRanges();
      a.addUpdateRange(0, budget * 3);
      a.needsUpdate = true;
    }
  };
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    group.removeFromParent();
    const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>();
    group.traverse(object => {
      if (!(object instanceof THREE.Mesh || object instanceof THREE.Points)) return;
      geometries.add(object.geometry);
      for (const m of Array.isArray(object.material) ? object.material : [object.material]) materials.add(m);
    });
    geometries.forEach(g => g.dispose());
    materials.forEach(m => m.dispose());
    group.clear();
  };
  update(0, initialQuality, false);
  return {group, update, dispose};
}
