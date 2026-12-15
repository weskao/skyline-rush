import * as THREE from 'three';
import { installSkyGapRailPaint } from './sky-gap-rail-paint.ts';
import { roadRibbon, ROAD_UV_METRES, ROAD_UV_PERIOD } from './geometry.ts';
import { appendGridRoad, gridApproachFrame, GRID_APPROACH_METRES } from './grid-road-approach.ts';
import { skyFrame, skyPoint, skyGapAt, skyTowerOrigin, SKY_JUMPS, SKY_LENGTH, SKY_SPIRAL } from './sky-track.ts';

// A bounded 3D road renderer for the helix, sweepers and jump decks.
const ROWS = 180;
const STEP = 10, GRID_ROWS = Math.ceil(GRID_APPROACH_METRES / STEP);
const WIDTH = 12;
const boundaries = new Map(SKY_JUMPS.flatMap(jump =>
  [jump.rampFrom, jump.gapFrom, jump.gapTo].map(at => [Math.round(at / STEP) * STEP, at])));
const rowDistance = (distance, endless) => endless ? distance : boundaries.get(distance) ?? distance;
// Past the finish the ribbon follows the route's Endless continuation, so the road runs on ahead of a parked car
// instead of ending in the air under it (.claude/rules/road-runout.md).
const rowFrame = (s, endless) => skyFrame(s, endless || s > SKY_LENGTH);
// Mark the last two launch rows and the first two landing rows, entirely inside solid decks.
const markedGapDecks = SKY_JUMPS.flatMap(({gapFrom, gapTo}) => [[gapFrom-20, gapFrom], [gapTo, gapTo+20]]);
// Index the bounded stream's authored solid rows; special 5625 m lip is a short cell.
const gapRailRows = markedGapDecks.map(([from,to]) => {
  const rows = [];
  for (let base=Math.floor(from/STEP)*STEP; base<to; base+=STEP) {
    const s=rowDistance(base,false), end=rowDistance(base+STEP,false);
    if(s>=from && end<=to && end>s && !skyGapAt((s+end)/2,false)) rows.push(base/STEP);
  }
  return [rows[0],rows[rows.length-1]+1];
});
const arrowHalfWidth=1.55, arrowHalfRun=1.1;
const arrowYaw=Math.atan2(arrowHalfWidth,arrowHalfRun), arrowDepth=2*Math.hypot(arrowHalfWidth,arrowHalfRun);
const boxGeometry = new THREE.BoxGeometry(1, 1, 1);
/** Shared by the procedural and detailed scenery. */
export const SPIRAL_TRIM = Object.freeze({ rails: '#b4bcc6', lanes: '#ffffff' });
// Decorative only: keep the upper face and both ends behind the driveable boundary.
export const SPIRAL_FIRST_LANDING_FASCIA = Object.freeze({
  at: SKY_JUMPS[0].gapTo, inset: .42, rise: -1, width: 23.5, height: 1.55, depth: .7,
});
// Lower fascia on the second span; keep its existing edge posts independent.
export const SPIRAL_SECOND_LANDING_FASCIA = Object.freeze({
  at: SKY_JUMPS[1].gapTo, inset: .39, rise: -.86, width: 23.15, height: 1.18, depth: .56,
});
// Inset crossmember on the last span: leave the two shoulders as overhangs.
export const SPIRAL_THIRD_LANDING_FASCIA = Object.freeze({
  at: SKY_JUMPS[2].gapTo, inset: .84, rise: -.94, width: 17.4, height: .96, depth: 1.36, slotSide: 1,
});
const LANDING_FASCIAS = [SPIRAL_FIRST_LANDING_FASCIA, SPIRAL_SECOND_LANDING_FASCIA, SPIRAL_THIRD_LANDING_FASCIA];

export function createSkyScene(scene) {
  const group = new THREE.Group();
  group.name = 'Sky Spiral 3D course';
  scene.add(group);

  const geometry = roadRibbon(ROWS + GRID_ROWS);
  const [positions, normals, indices] = [geometry.attributes.position.array, geometry.attributes.normal.array, geometry.index.array];
  const uvs = geometry.attributes.uv.array; // for the KTX2 road set of the detailed look (spiral-look.ts)
  const pavement = new THREE.MeshStandardMaterial({ color: '#202b42', metalness: 0.13, roughness: 0.70, side: THREE.DoubleSide });
  const road = new THREE.Mesh(geometry, pavement);
  road.frustumCulled = false;
  group.add(road);

  const cyan = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.0, 1.55, 2.4) });
  const magenta = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.16, 1.25) });
  const stripes = new THREE.MeshBasicMaterial({ color: '#9ac4dc' });
  const concrete = new THREE.MeshStandardMaterial({ color: '#394363', metalness: 0.5, roughness: 0.55 });
  const updateGapRailPaint = installSkyGapRailPaint(concrete, gapRailRows, [
    [Math.round(SPIRAL_SECOND_LANDING_FASCIA.at/STEP)-1, 0],
    [Math.round(SPIRAL_THIRD_LANDING_FASCIA.at/STEP)-1, 1],
  ]);
  const borders = new THREE.InstancedMesh(boxGeometry, cyan, (ROWS + GRID_ROWS) * 2);
  const laneLines = new THREE.InstancedMesh(boxGeometry, stripes, (ROWS + GRID_ROWS) * 3);
  const rails = new THREE.InstancedMesh(boxGeometry, concrete, (ROWS + GRID_ROWS) * 2);
  const beacons = new THREE.InstancedMesh(boxGeometry, magenta, (ROWS + GRID_ROWS) * 2);
  for (const mesh of [borders, laneLines, rails, beacons]) {
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    group.add(mesh);
  }

  const object = new THREE.Object3D();
  const basis = new THREE.Matrix4();
  const rightVector = new THREE.Vector3();
  const upVector = new THREE.Vector3();
  const backVector = new THREE.Vector3();
  function pose(instance, index, frame, lateral, rise, width, height, depth, yaw = 0) {
    const { point } = frame;
    rightVector.fromArray(frame.right);
    upVector.fromArray(frame.up);
    backVector.fromArray(frame.forward).negate();
    basis.makeBasis(rightVector, upVector, backVector);
    object.position.set(point.x, point.y, point.z).addScaledVector(rightVector, lateral).addScaledVector(upVector, rise);
    object.quaternion.setFromRotationMatrix(basis);
    if (yaw) object.rotateY(yaw);
    object.scale.set(width, height, depth);
    object.updateMatrix();
    instance.setMatrixAt(index, object.matrix);
  }

  // Hand-built hero architecture gives the spiral scale and a unique silhouette.
  const landmark = new THREE.Group();
  landmark.userData.landmarkKind = 'sky-tower';
  group.add(landmark);
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(18, 30, 276, 12),
    new THREE.MeshStandardMaterial({ color: '#1c244a', metalness: 0.82, roughness: 0.25 }));
  tower.position.y = 74;
  landmark.add(tower);
  const towerCore = new THREE.Mesh(new THREE.CylinderGeometry(20, 32, 284, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: '#392d88', wireframe: true, transparent: true, opacity: 0.72 }));
  towerCore.position.y = 74;
  landmark.add(towerCore);
  for (let i = 0; i < 9; i++) {
    const halo = new THREE.Mesh(new THREE.TorusGeometry(23 + (i % 3) * 4, 0.45, 6, 56),
      i % 2 ? cyan : magenta);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = -25 + i * 25;
    landmark.add(halo);
  }
  // Only these procedural meshes belong to this scene; the detailed kit attaches its own group later.
  const heroMeshes = landmark.children.slice();
  // Fade the road's hero near the edge of its draw range. Clone the halo
  // materials so their opacity never changes the road rails or beacons.
  const towerCyan = cyan.clone(), towerMagenta = magenta.clone();
  for (const halo of landmark.children.slice(2)) halo.material = halo.material === cyan ? towerCyan : towerMagenta;
  const heroMaterials = [tower.material, towerCore.material, towerCyan, towerMagenta];
  for (const material of heroMaterials) material.transparent = true;
  const skyline = new THREE.Group();
  group.add(skyline);
  const towerGeo = new THREE.BoxGeometry(1, 1, 1);
  const skylineMesh = new THREE.InstancedMesh(towerGeo,
    new THREE.MeshStandardMaterial({ color: '#202e56', metalness: 0.55, roughness: 0.48 }), 86);
  // Its own material: the detailed look hides the skyline through it, and the rail beacons keep theirs.
  const skylineLights = new THREE.InstancedMesh(towerGeo, magenta.clone(), 86);
  skyline.add(skylineMesh, skylineLights);
  for (let i = 0; i < 86; i++) {
    const angle = i * 2.399963;
    const radius = 320 + (i * 41 % 480);
    const height = 45 + (i * 31 % 135);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    object.position.set(x, height / 2 - 100, z);
    object.quaternion.identity();
    object.scale.set(16 + i % 5 * 7, height, 16 + i % 4 * 6);
    object.updateMatrix();
    skylineMesh.setMatrixAt(i, object.matrix);
    object.position.set(x, height - 98, z);
    object.scale.set(19 + i % 5 * 7, 0.8, 19 + i % 4 * 6);
    object.updateMatrix();
    skylineLights.setMatrixAt(i, object.matrix);
  }
  skylineMesh.instanceMatrix.needsUpdate = skylineLights.instanceMatrix.needsUpdate = true;

  // This dome is the course's own sky. world.js hides the shared sky while it is up.
  const backdrop = new THREE.Mesh(new THREE.SphereGeometry(2200, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { time: { value: 0 }, daylight: { value: 0 } },
    vertexShader: 'varying vec3 vPosition; void main(){ vPosition=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec3 vPosition; uniform float time,daylight;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){
        vec2 i=floor(p),f=smoothstep(vec2(0.),vec2(1.),fract(p));
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      vec3 daySky(vec3 dir,float h){
        vec3 col=mix(vec3(.60,.73,.82),vec3(.09,.30,.60),smoothstep(-.06,.76,h));
        if(h>=0.){
          vec2 q=dir.xz/max(.2,h);
          float cirrus=noise(q*vec2(3.,7.))*.7+noise(q*vec2(8.,16.))*.3;
          float cover=smoothstep(.50,.80,cirrus)*smoothstep(.02,.18,h);
          return mix(col,vec3(.91,.94,.96),cover*.65);
        }
        // The distant cloud sea is part of this dome, with no extra pass or texture.
        vec2 q=dir.xz/max(.12,-h);
        float billows=noise(q*3.5)*.70+noise(q*9.)*.30;
        vec3 cloud=mix(vec3(.53,.65,.76),vec3(.92,.96,1.),smoothstep(.15,.82,billows));
        return mix(col,cloud,smoothstep(0.,.22,-h));
      }
      vec3 nightSky(vec3 dir,float h){
        vec3 col=mix(vec3(.22,.12,.42),vec3(.012,.027,.09),smoothstep(-.15,.72,h));
        vec2 grid=dir.xy*220.;
        float stars=step(.985,hash(floor(grid)))*(1.-smoothstep(.02,.16,length(fract(grid)-.5)));
        col+=vec3(.75,.9,1.)*stars*smoothstep(0.,.2,h);
        float spin=atan(dir.x,dir.z);
        float band=smoothstep(-.05,.2,h)*(1.-smoothstep(.55,.9,h));
        col+=vec3(0.,.85,1.)*pow(max(0.,sin(spin*3.+h*22.+time)),24.)*band;
        col+=vec3(.85,.12,.72)*pow(max(0.,sin(spin*3.+h*22.+time+2.2)),24.)*band*.85;
        return mix(col,vec3(.04,.05,.16),1.-smoothstep(-.2,.08,h));
      }
      void main(){
        vec3 dir=normalize(vPosition);
        gl_FragColor=vec4(daylight>.5 ? daySky(dir,dir.y) : nightSky(dir,dir.y),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  backdrop.name = 'Sky Spiral backdrop';
  backdrop.frustumCulled = false;
  group.add(backdrop);

  const fogBanks = new THREE.Group();
  group.add(fogBanks);
  const cloudMat = new THREE.MeshBasicMaterial({ color: '#5c639f', transparent: true, opacity: 0.085, depthWrite: false });
  const cloudGeometry = new THREE.SphereGeometry(1, 10, 6);
  for (let i = 0; i < 24; i++) {
    const angle = i * 2.39996;
    const cloud = new THREE.Mesh(cloudGeometry, cloudMat);
    cloud.position.set(Math.sin(angle) * (210 + i % 7 * 65), 12 + i % 5 * 6,
      Math.cos(angle) * (200 + i % 7 * 65));
    cloud.scale.set(85 + i % 5 * 13, 6 + i % 3 * 4, 70 + i % 4 * 20);
    fogBanks.add(cloud);
  }
  group.visible = false;
  let lastRoadStart = null, lastEndless = false, lastGapPaint = false;
  const roadInstances = [borders, rails, beacons, laneLines];

  const landmarks = [landmark];
  const palette = entries => entries.map(([color, day]) => ({ color, day, night: color.clone() }));
  const architecture = palette([
    [pavement.color, '#4b5563'], [tower.material.color, '#e6e9ec'], [towerCore.material.color, '#739cba'],
    [towerCyan.color, '#7ab1de'], [towerMagenta.color, '#3279b8'],
  ]);
  const trim = palette([[magenta.color, cyan.color], [concrete.color, SPIRAL_TRIM.rails], [stripes.color, SPIRAL_TRIM.lanes]]);
  const applyPalette = (entries, day) => { for (const entry of entries) entry.color.set(day ? entry.day : entry.night); };
  let daylight = false, lightTrim = false;
  const parts = {
    group, road, backdrop, landmark, stream: undefined,
    replaced: [...heroMaterials, skylineMesh.material, skylineLights.material, cloudMat],
    trim: { accent: cyan, beacons: magenta, rails: concrete, lanes: stripes },
    setDay(day, detailed) {
      if (daylight !== day) {
        daylight = day;
        backdrop.material.uniforms.daylight.value = day ? 1 : 0;
        applyPalette(architecture, day);
      }
      if (lightTrim !== (day || detailed)) {
        lightTrim = day || detailed;
        applyPalette(trim, lightTrim);
      }
    },
  };
  return {
    landmarks: () => landmarks,
    parts,
    update(distance, quality = 'high', endless = false) {
      group.visible = true;
      backdrop.material.uniforms.time.value = distance * 0.0015;
      const origin = skyPoint(distance, endless);
      const anchor = skyTowerOrigin(distance, endless);
      landmark.position.set(anchor.x - origin.x, anchor.y - origin.y, anchor.z - origin.z);
      const approach = Math.max(anchor.entry - distance, distance - anchor.entry - (SKY_SPIRAL.end - SKY_SPIRAL.start));
      const fade = endless ? THREE.MathUtils.smoothstep(1700 - approach, 0, 450) : 1;
      landmark.visible = fade > 0;
      heroMaterials.forEach((material, i) => { material.opacity = fade; });
      towerCore.material.opacity *= daylight ? .22 : .72;
      skyline.position.copy(landmark.position);
      fogBanks.position.copy(skyline.position);
      skyline.visible = !daylight && landmark.visible && quality !== 'low';
      fogBanks.visible = !daylight && landmark.visible && quality === 'high';
      const start = Math.max(0, Math.floor((distance - 140) / STEP) * STEP);
      // Transform the static world-space road into camera-relative coordinates.
      // Geometry and matrices change only when a 10m stream sector changes.
      road.position.set(-origin.x, -origin.y, -origin.z);
      for (const mesh of roadInstances) mesh.position.copy(road.position);
      const gapPaint = quality !== 'low' && !endless;
      if (start !== lastRoadStart || endless !== lastEndless || gapPaint !== lastGapPaint) {
        updateGapRailPaint(start/STEP, gapPaint);
        // v restarts by whole repeats only, so it stays small for float32 on endless and the texture never jumps.
        const uvBase = Math.floor(start / ROAD_UV_PERIOD) * ROAD_UV_PERIOD;
        for (let i = 0; i <= ROWS; i++) {
          const s = rowDistance(start + i * STEP, endless);
          const frame = rowFrame(s, endless), v = (s - uvBase) / ROAD_UV_METRES;
          uvs.set([0, v, 1, v], i * 4);
          for (let side = 0; side < 2; side++) {
            const lateral = side ? WIDTH : -WIDTH, offset = (i * 2 + side) * 3;
            const { point, right } = frame;
            positions.set([point.x + right[0] * lateral, point.y + right[1] * lateral, point.z + right[2] * lateral], offset);
            normals.set(frame.up, offset);
          }
          if (i === ROWS) continue;
          const length = rowDistance(start + (i + 1) * STEP, endless) - s;
          const gap = length === 0 || skyGapAt(s + length / 2, endless);
          const a = i * 2, k = i * 6;
          indices.set(gap ? [a, a, a, a, a, a] : [a, a + 1, a + 2, a + 1, a + 3, a + 2], k);
          const mid = rowFrame(s + length / 2, endless), hide = gap ? -1000 : 0;
          for (let side = 0; side < 2; side++) {
            pose(borders, i * 2 + side, mid, side ? 12.1 : -12.1, 0.17 + hide, 0.16, 0.12, length || STEP);
            pose(rails, i * 2 + side, mid, side ? 12.9 : -12.9, 0.60 + hide, 0.38, 1.1, length || STEP);
            pose(beacons, i * 2 + side, mid, side ? 12.75 : -12.75, 1.12 + hide, 0.08, 0.09, length || STEP);
          }
          if (gapPaint && !gap && markedGapDecks.some(([from,to])=>s>=from && s+length<=to)) {
            for (const side of [-1,1])
              pose(laneLines, i*3+(side+1)/2, mid, side*arrowHalfWidth, .025, .65, .03, arrowDepth, side*arrowYaw);
            pose(laneLines, i*3+2, mid, 0, -1000, .14, .03, 4);
          } else for (let lane = 0; lane < 3; lane++) {
            pose(laneLines, i * 3 + lane, mid, (lane - 1) * 5, 0.025 + hide, 0.14, 0.03, 4.0);
          }
        }
        // Reuse a parked rail slot in the final cell of the gap.
        // The fascia is below/behind the deck edge: no new geometry, draw or collision.
        if(gapPaint)for(const fascia of LANDING_FASCIAS){
          const lastGapBase = Math.round(fascia.at / STEP) * STEP - STEP;
          const fasciaSlot = 2 * (lastGapBase - start) / STEP;
          if (Number.isInteger(fasciaSlot) && fasciaSlot >= 0 && fasciaSlot + 1 < rails.count
            && skyGapAt((lastGapBase + fascia.at) / 2, false)) {
            pose(rails, fasciaSlot + (fascia.slotSide ?? 0), rowFrame(fascia.at + fascia.inset, false), 0,
              fascia.rise, fascia.width, fascia.height, fascia.depth);
          }
        }
        const gridRows=!endless && start===0 ? GRID_ROWS : 0;
        borders.count=rails.count=beacons.count=(ROWS+gridRows)*2;
        laneLines.count=(ROWS+gridRows)*3;
        if(gridRows){
          const grid=rowFrame(0,false);
          appendGridRoad(geometry,ROWS,gridRows,STEP,grid.forward);
          for(let i=0;i<gridRows;i++){
            const row=ROWS+i, frame=gridApproachFrame(grid,(i-gridRows+.5)*STEP);
            for(const side of [-1,1]){
              const at=row*2+(side+1)/2;
              pose(borders,at,frame,side*12.1,.17,.16,.12,STEP);
              pose(rails,at,frame,side*12.9,.60,.38,1.1,STEP);
              pose(beacons,at,frame,side*12.75,1.12,.08,.09,STEP);
            }
            for(let lane=0;lane<3;lane++)pose(laneLines,row*3+lane,frame,(lane-1)*5,.025,.14,.03,4);
          }
        }else geometry.setDrawRange(0,ROWS*6);
        for (const attribute of [geometry.attributes.position, geometry.attributes.normal, geometry.attributes.uv, geometry.index]) attribute.needsUpdate = true;
        for (const mesh of roadInstances) mesh.instanceMatrix.needsUpdate = true;
        lastRoadStart = start;
        lastEndless = endless;
        lastGapPaint = gapPaint;
      }
      parts.stream?.(distance, endless);
    },
    hide() { group.visible = false; },
    dispose() {
      group.removeFromParent();
      geometry.dispose();
      pavement.dispose();
      for (const mesh of heroMeshes) mesh.geometry.dispose();
      for (const material of heroMaterials) material.dispose();
      for (const mat of [cyan, magenta, stripes, concrete, cloudMat, backdrop.material]) mat.dispose();
      backdrop.geometry.dispose();
      for (const mesh of [borders, rails, beacons, laneLines]) mesh.dispose();
      skylineMesh.material.dispose();
      skylineMesh.dispose();
      skylineLights.material.dispose();
      skylineLights.dispose();
      towerGeo.dispose();
      cloudGeometry.dispose();
    },
  };
}
