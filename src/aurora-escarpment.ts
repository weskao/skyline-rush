import { createAuroraChevrons } from './aurora-chevrons.ts';
import * as THREE from 'three';
import { createAuroraGallery } from './aurora-gallery.ts';
import { createAuroraSnowFence } from './aurora-snow-fence.ts';
import { putInstance } from './geometry.ts';
import type { ClassicRoad } from './classic-road-routes.ts';
import { profileLength } from './track-profile-road.ts';
import type { VfxQuality } from './vfx-settings.ts';

const BAY = 60, LAKE_END = 1990, CAPACITY = 20, LENGTH = profileLength('aurora');
// A buried, low shoulder under the left shelf tail, not a moved stock bay.
const BEND_SHOULDER = {station:3474, lateral:-43, embed:13.5, span:15, rise:16.4, halfLength:27} as const;
const PROFILE = [[.92,-.25], [.82,.04], [.64,.14], [.46,.53], [.24,.69], [.14,.93],
  [-.18,1.02], [-.42,.81], [-.78,.43], [-.97,-.25]];
const ROCK = new THREE.Color('#283846'), SNOW = new THREE.Color('#c0d2df');
const tint = new THREE.Color();

export function createAuroraShelfGeometry() {
  const xyz: number[] = [], rgb: number[] = [], ix: number[] = [];
  const rows = [-1, -.62, -.19, .33, .74, 1];
  for (const [row, z] of rows.entries()) {
    const shoulder = row === 0 || row === rows.length - 1 ? .38 : 1;
    for (let i = 0; i < PROFILE.length; i++) {
      const [x,y] = PROFILE[i];
      const shape = 1 + Math.sin(row*1.71+i*1.07)*.09;
      xyz.push(x*shape, y < 0 ? y : y*shoulder*shape, z + Math.sin(i*.8+row)*.035);
      // Cool exposed joints under irregular deposits, not alternating pale checker rows.
      const deposit=.5+.5*Math.sin(row*1.79+i*.91+.55*Math.cos(row+i*.39));
      const snow=i<2 ? .65 : i<6 ? .045+.17*deposit**3 : .25+.68*deposit;
      tint.copy(ROCK).lerp(SNOW, snow).multiplyScalar(.85+.19*shape);
      rgb.push(tint.r, tint.g, tint.b);
      if (row && i) {
        const a = (row-1)*PROFILE.length+i-1, b = a+PROFILE.length;
        ix.push(a,a+1,b,a+1,b+1,b);
      }
    }
  }
  // Close both ends: from the road an open one shows the hollow shell as a hanging snow flap.
  const back = PROFILE.length-1, last = xyz.length/3-PROFILE.length;
  for (let i = 0; i < back-1; i++) ix.push(back,i+1,i, last+back,last+i,last+i+1);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(rgb,3));
  geometry.setIndex(ix);
  geometry.computeVertexNormals();
  return geometry;
}

function createShelfMaterial(weathering: { value: number }) {
  const material = new THREE.MeshStandardMaterial({vertexColors:true, roughness:.96, flatShading:true});
  material.onBeforeCompile = shader => {
    shader.uniforms.auroraSlateWeathering = weathering;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAuroraSlate;')
      // Instance matrices hold absolute route coordinates, before the parent mesh's rolling origin.
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAuroraSlate = (instanceMatrix * vec4(position, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAuroraSlate;\nuniform float auroraSlateWeathering;')
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        if (auroraSlateWeathering > 0.5) {
          float exposed = 1.0 - smoothstep(0.075, 0.22, diffuseColor.g);
          float nearDetail = 1.0 - smoothstep(65.0, 170.0, length(vViewPosition));
          vec3 p = vAuroraSlate;
          float baseCourse = dot(p, vec3(0.084, 0.89, -0.058));
          float baseJoint = dot(p, vec3(0.22, 0.045, 0.36));
          // Evaluate derivatives outside the per-fragment exposure branch.
          float feather = min(0.12, fwidth(baseCourse));
          float jointFeather = min(0.12, fwidth(baseJoint));
          if (exposed * nearDetail > 0.001) {
            float course = baseCourse + 0.37 * sin(p.x * 0.20 + p.z * 0.13)
              + 0.19 * sin(p.x * 0.46 - p.z * 0.34);
            float band = abs(fract(course) - 0.5);
            float seam = 1.0 - smoothstep(0.034, 0.069 + feather, band);
            float broken = smoothstep(-0.54, 0.67, sin(floor(course) * 2.39 + p.x * 0.39 + p.z * 0.29));
            float jointPath = baseJoint + 0.40 * sin(p.y * 0.42 + p.z * 0.17)
              + 0.16 * sin(p.x * 0.74 - p.y * 1.12);
            float joint = 1.0 - smoothstep(0.028, 0.084 + jointFeather, abs(fract(jointPath) - 0.5));
            float split = smoothstep(-0.15, 0.73, sin(p.y * 0.79 + floor(jointPath) * 3.11));
            float mottling = 0.058 * sin(course * 1.89 + p.z * 0.36);
            float strata = mottling - seam * broken * 0.18 - joint * split * 0.25;
            diffuseColor.rgb *= 1.0 + exposed * nearDetail * strata;
          }
        }
      `);
  };
  return material;
}

/** Replaces the generic cone cliff batch for the finite Aurora route. */
export function createAuroraEscarpment(scene: THREE.Scene) {
  const gallery=createAuroraGallery(scene);
  const chevrons=createAuroraChevrons(scene);
  const fences=createAuroraSnowFence(scene);
  const weathering = { value: 0 };
  let mesh: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | undefined;
  let lastRoute: ClassicRoad | undefined, lastBay = NaN, lastCount = 0, hadShoulder = false;
  return {
    update(route: ClassicRoad, distance: number, quality: VfxQuality, surfaceQuality = quality): void {
      gallery.update(route,distance,surfaceQuality);
      chevrons.update(route,distance,surfaceQuality !== 'low');
      fences.update(route,distance,surfaceQuality !== 'low');
      if (!route.elevation) return;
      weathering.value = surfaceQuality === 'low' ? 0 : 1;
      if (!mesh) {
        mesh = new THREE.InstancedMesh(createAuroraShelfGeometry(),
          createShelfMaterial(weathering), CAPACITY+1);
        mesh.name = 'Aurora snow-layered escarpment';
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.frustumCulled = false;
        scene.add(mesh);
      }
      const sector = Math.max(0,Math.floor(distance/BAY)-2);
      const budget = quality === 'low' ? 10 : quality === 'medium' ? 16 : CAPACITY;
      const count = Math.min(budget,Math.max(0,Math.floor(LENGTH/BAY)-sector+1));
      const [x,z] = route.point(distance);
      mesh.position.set(-x,-route.elevation(distance),-z);
      mesh.visible = true;
      const shoulder=surfaceQuality!=='low'&&distance>=3120&&distance<3540;
      if (route === lastRoute && sector === lastBay && count === lastCount && hadShoulder===shoulder) return;
      lastRoute = route; lastBay = sector; lastCount = count; hadShoulder=shoulder;
      mesh.count = count+Number(shoulder);
      for (let i = 0; i < count; i++) {
        const bay = sector + i, s = bay*BAY;
        const side = s < LAKE_END || bay % 4 < 2 ? -1 : 1;
        const seed = Math.abs(bay*17);
        const blend=THREE.MathUtils.smoothstep(s,5900,6320), ridge=bay%7<3;
        const near=38 + seed%8, offset=THREE.MathUtils.lerp(near,ridge?78+seed%17:near,blend);
        const span=THREE.MathUtils.lerp(9+seed%6,ridge?15+seed%5:9+seed%6,blend);
        const rise=THREE.MathUtils.lerp(12+seed%14,ridge?29+seed%11:8+seed%7,blend);
        const depth=THREE.MathUtils.lerp(35+seed%7,ridge?43+seed%7:35+seed%7,blend);
        const [rx,rz] = route.point(s,side*offset);
        putInstance(mesh,i,rx,route.elevation(s)-3.1,rz,span,rise,depth,
          -route.heading(s)+(side>0?Math.PI:0));
      }
      if(shoulder){
        const {station,lateral,embed,span,rise,halfLength}=BEND_SHOULDER;
        const [sx,sz]=route.point(station,lateral);
        putInstance(mesh,count,sx,route.elevation(station)-embed,sz,span,rise,halfLength,-route.heading(station));
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
    hide(): void { gallery.hide(); chevrons.hide(); fences.hide(); if (mesh) mesh.visible = false; },
    dispose(): void {
      gallery.dispose(); chevrons.dispose(); fences.dispose();
      if (!mesh) return;
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
      mesh = undefined;
    },
  };
}
