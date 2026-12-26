import * as THREE from 'three';
import { applyCanyonLithicPatina, canyonRockDetail } from './canyon-rock-patina.ts';
import type { ClassicRoad } from './classic-road-routes.ts';
import { putInstance } from './geometry.ts';
import { CANYON_GAP } from './track-profile-road.ts';
import { canyonFinishCliffSeatDelta } from './canyon-finish-shelf.ts';
import { canyonHairpinInnerWall } from './canyon-hairpin-rock-cut.ts';
import { CANYON_LANDING_FIRST, CANYON_LANDING_LAST, CANYON_TERRACE_FIRST, CANYON_TERRACE_LAST, canyonLandingWall, canyonLaunchTerrace } from './canyon-launch-terraces.ts';
import { createCanyonScree } from './canyon-scree.ts';
import type { VfxQuality } from './vfx-settings.ts';

const BAY = 75, CAPACITY = 40;
const BEND_START = 5830, BEND_END = 6340;
const FOOTPRINT = [[.54,-.34],[.48,.39],[.04,.57],[-.53,.26],[-.46,-.41],[.04,-.54]] as const;
type Stratum = readonly [height:number, radius:number, shift:number, color:string];
const STRATA: readonly Stratum[] = [
  [-.15,1.00,.00,'#89513d'],
  [.17,.95,.03,'#a86848'],
  [.21,.91,.02,'#724534'],
  [.53,.83,-.03,'#c5865e'],
  [.57,.77,-.055,'#8a4f3b'],
  [.86,.75,-.10,'#b8744f'],
  [.98,.66,-.12,'#d29873'],
];
/** The same stone broken off: three thick beds and a tilted cap, 44 triangles. */
const FALLEN: readonly Stratum[] = [
  [-.15,1.00,.00,'#89513d'],
  [.34,1.02,.05,'#a86848'],
  [.66,.86,-.05,'#8a4f3b'],
  [.98,.50,-.13,'#c5865e'],
];

/** An opaque, weathered sandstone template; every bay can share the same vertices. */
export function createCanyonCliffGeometry(strata = STRATA) {
  const xyz: number[] = [], rgb: number[] = [], ix: number[] = [];
  const n = FOOTPRINT.length, tint = new THREE.Color();
  for (const [r,[height, radius, shift, color]] of strata.entries()) {
    for (const [i,[x,z]] of FOOTPRINT.entries()) {
      const erosion = 1 + .055 * Math.sin(i * 2.03 + r * .83);
      xyz.push(x * radius * erosion + shift, height + (i % 3 - 1) * .024,
        z * radius * erosion + shift * .45);
      tint.set(color).multiplyScalar(.90 + .10 * Math.sin(i * 1.65 + .7));
      rgb.push(tint.r,tint.g,tint.b);
      if (!r) continue;
      const a = (r-1)*n+i, b = (r-1)*n+(i+1)%n;
      ix.push(a,a+n,b,b,a+n,b+n);
    }
  }
  const cap=(strata.length-1)*n;
  for (let i=1;i<n-1;i++) ix.push(0,i,i+1,cap,cap+i+1,cap+i);
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3)).setIndex(ix).computeVertexNormals();
  return geometry;
}

export function canyonCliffAt(bay: number, side: -1 | 1, refine = true) {
  const metres = bay * BAY, acrossGap = metres > CANYON_GAP.from - 300 && metres < CANYON_GAP.to + 300;
  const texture = .5+.5*Math.sin(bay*1.97+side*.4);
  const lowOutside = side > 0 && metres >= 7550;
  // Taper the outboard skyline across the entry cuts. Keep the inland wall,
  // the broken bridge's lip and the distant finish mesas at their prior poses.
  const vista = side > 0 ? THREE.MathUtils.smoothstep(metres,390,590) *
    (1-THREE.MathUtils.smoothstep(metres,2670,3010)) : 0;
  const height = lowOutside ? 12 + texture*11 : 33 + texture*27;
  const bend = refine && side>0 ? THREE.MathUtils.smoothstep(metres,BEND_START,5990) *
    (1-THREE.MathUtils.smoothstep(metres,6175,BEND_END)) : 0;
  const lane = side * ((acrossGap ? 90 : lowOutside ? 75 : 62) + bay % 4 * 4) + vista*27;
  return {
    metres, lane: bend>0 ? Math.max(54,lane-11*bend) : lane,
    base: (acrossGap ? -26 : -14) - vista*9 - 2.2*bend,
    height: THREE.MathUtils.lerp(height,11+texture*16,vista) + 12*bend,
    width: 23 + texture*7 + vista*12 + 2*bend, length: 31 + texture*13 + vista*7 + 8*bend, yaw: .16*Math.sin(bay*1.19),
  };
}

/** One visible batch replaces the finite route's old ConeGeometry. */
export function createCanyonEscarpment(scene: THREE.Scene) {
  let mesh: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | undefined;
  let scree: ReturnType<typeof createCanyonScree> | undefined;
  const sandstone = { value: 0 };
  let previousHairpin = false, previousTerrace = false, previousLanding = false;
  let previous: ClassicRoad | undefined, previousBay = -1, previousCount = -1, previousRefine = false, previousFinishCliff = false;
  return {
    update(route: ClassicRoad, distance: number, quality: VfxQuality, surfaceQuality = quality, finishCliff = false): void {
      const elevation = route.elevation;
      if (!elevation) return;
      sandstone.value = canyonRockDetail(surfaceQuality);
      if (!mesh) {
        const material = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.97,flatShading:true});
        applyCanyonLithicPatina(material, sandstone);
        mesh = new THREE.InstancedMesh(createCanyonCliffGeometry(), material, CAPACITY);
        mesh.name = 'Canyon layered sandstone escarpment';
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.frustumCulled = false;
        scene.add(mesh);
        scree = createCanyonScree(mesh, createCanyonCliffGeometry(FALLEN), material);
      }
      const bay = Math.max(0,Math.floor(distance/BAY)-2);
      const count = quality === 'low' ? 20 : quality === 'medium' ? 30 : CAPACITY;
      const [x,z] = route.point(distance);
      mesh.position.set(-x,-elevation(distance),-z);
      mesh.visible = true;
      scree?.update(route, distance, surfaceQuality);
      // A shading-only tier change outside this streamed cut needs no matrix upload.
      const lastBay = bay + count/2 - 1;
      const refine = surfaceQuality !== 'low' && bay*BAY<BEND_END && lastBay*BAY>BEND_START;
      const hairpin = surfaceQuality !== 'low' && bay*BAY<6525 && lastBay*BAY>5025;
      const terrace = surfaceQuality !== 'low' && bay * BAY <= CANYON_TERRACE_LAST
        && lastBay * BAY >= CANYON_TERRACE_FIRST;
      const landing = surfaceQuality !== 'low' && bay*BAY<CANYON_LANDING_LAST && lastBay*BAY>CANYON_LANDING_FIRST;
      if (route === previous && previousTerrace === terrace && previousLanding === landing && previousHairpin===hairpin && bay === previousBay && count === previousCount && refine === previousRefine && finishCliff===previousFinishCliff) return;
      previousHairpin = hairpin; previousTerrace = terrace; previousLanding = landing;
      previous = route; previousBay = bay; previousCount = count; previousRefine = refine; previousFinishCliff=finishCliff;
      mesh.count = count;
      for (let i=0;i<count;i++) {
        const side = i%2 ? 1 : -1, section = bay+Math.floor(i/2);
        const stock = canyonCliffAt(section, side, refine);
        const rock = canyonLandingWall(canyonLaunchTerrace(canyonHairpinInnerWall(stock.metres,side,hairpin,stock),terrace),side,landing);
        const [wx,wz] = route.point(rock.metres,rock.lane);
        const seat=finishCliff&&rock.lane>0 ? canyonFinishCliffSeatDelta(rock.metres,rock.lane,rock.base-.174*rock.height) : 0;
        putInstance(mesh,i,wx,elevation(rock.metres)+rock.base+seat,wz,rock.width,rock.height,rock.length,
          -route.heading(rock.metres)+rock.yaw);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
    hide(): void { if (mesh) mesh.visible = false; },
    dispose(): void {
      if (!mesh) return;
      scree?.dispose();
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
      mesh = undefined; previous = undefined;
    },
  };
}
