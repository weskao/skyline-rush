import { CIRCUIT_ID } from './circuit-track.ts';
import { isTaipeiRiverInRange, TAIPEI_RIVER_WATER_Y } from './taipei-riverbank.ts';
import { CLASSIC_SKY_FRAGMENT } from './classic-sky-fragment.ts';
import { coastalShelteredSky, coastalSeawallCrest } from './coastal-skyline.ts';
export { coastalShelteredSky } from './coastal-skyline.ts';
import { CANYON_DESCENT_ANCHOR, CANYON_ENTRY_ANCHOR, CANYON_LEDGE_ANCHOR, canyonDescentWeight, createCanyonDescentCut, createCanyonEntryValley, createCanyonSecondLedge } from './canyon-entry-valley.ts';
import { canyonFinishFloorDrop } from './canyon-finish-shelf.ts';
import { alpineDeepValleyFloorDrop } from './alpine-descent-valley.ts';
import { auroraLakeSnowmassStrength, createAuroraFarRidge } from './aurora-far-ridge.ts';
import { coastalMarineCloudDetail } from './coastal-marine-clouds.ts';
import { CANYON_MESA_FOG_BEDDING, canyonDistantMesas, createCanyonFarMesa, useCanyonDistantMesa } from './canyon-far-mesas.ts';
import { AURORA_CURTAIN_GLSL, auroraCurtainDetail } from './aurora-sky-curtains.ts';
import { AURORA_ICE_COLOR, AURORA_ICE_UNIFORMS, makeAuroraIce } from './aurora-lakeshore-ice.ts';
import { RAVINE_ALONG, RAVINE_CROSS } from './canyon-ravine.ts';
import { CANYON_FLOOR_COLOR, CANYON_FLOOR_UNIFORMS } from './canyon-floor-patina.ts';
import { cosmicFlightDustMix, cosmicHyperdriveFloorDrop, cosmicRunoutHorizonY } from './courses/cosmic-sky.ts';
import { duneDaylightMix, duneDustWallMix, duneReducedRingDust, type DuneSkyTravel } from './courses/dune-atmosphere.ts';
import * as THREE from 'three';
import { instances, material } from './car-model.js';

type Put = (mesh: THREE.InstancedMesh, index: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, angle?: number) => void;

/** The detailed tracks reuse the original sky draw, not a separate cloud deck. */
const ATLAS_CLOUD_STYLE = new Map<string, number>([
  ['skyfall-archipelago',1],['canyon',2],['frostbite-canyon',3],['cosmic',4],['stormline-megacity',5],['monsoon-ruins',6],['alpine',7],
]);
export const atlasCloudStructure = (id: string, preset: string, endless: boolean, quality: string) =>
  preset === 'track' && !endless && quality !== 'low' ? ATLAS_CLOUD_STYLE.get(id) ?? 0 : 0;

export function useAlpineDistantValley(id: string, preset: string, endless: boolean, quality: string) {
  return id==='alpine' && preset==='track' && !endless && (quality==='medium'||quality==='high');
}

// Measured road windows; the two middle stops bound the steady-depth section.
const ALPINE_DOWNSLOPE_FLOORS = [
  [5915,6000,6150,6230,5], [6500,6615,6850,6940,13],
  [7070,7180,7450,7570,13], [7780,7870,8070,8200,9],
] as const;
/** Keep the shared fallback below the true bank inside the measured downhill windows. */
function alpineChuteFloorDrop(id: string, preset: string, endless: boolean, quality: string, distance: number) {
  if (!useAlpineDistantValley(id,preset,endless,quality) || !Number.isFinite(distance)) return 0;
  if(distance>8430)return alpineDeepValleyFloorDrop(distance);
  for (const [from,settle,leave,to,depth] of ALPINE_DOWNSLOPE_FLOORS) {
    if (distance > from && distance < to)
      return depth * THREE.MathUtils.smoothstep(distance,from,settle) * (1-THREE.MathUtils.smoothstep(distance,leave,to));
  }
  return 0;
}

/** Distant, visual-only peaks around the bend, not a second terrain or collision layer. */
export function alpineDistantPeaks() {
  return Array.from({length:30},(_,index)=>{
    const i=index%15, far=index>=15;
    const yaw=i*2*Math.PI/15+(far?.15:0), bump=.5+.5*Math.sin(i*2.38+Number(far)*.63);
    const r=(far?1690:1130)+bump*(far?198:182);
    const sy=(far?365:252)+bump*(far?132:96);
    return {x:Math.sin(yaw)*r,y:sy*.5-(far?108:78),z:-Math.cos(yaw)*r,
      sx:(far?315:228)+bump*76,sy,sz:far?338:228,yaw:-yaw};
  });
}

/** The shared classic-track backdrop: sky dome, sun disc, sea plane, sea lines and far mountains, added in this draw order. */
export function createClassicBackdrop(scene: THREE.Scene, box: THREE.BufferGeometry, put: Put) {
  const taipeiDusk = { value: 0 }, auroraCurtains = { value: 0 };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(2500, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { taipeiDusk, auroraCurtains, cosmicFlightDust: { value: 0 }, coastalBayLight: { value: 0 }, coastalMarineCloud: { value: 0 }, cloudStructure: { value: 0 }, skyfallBridgeBlue: { value: 0 }, duneClear: { value: 0 }, duneDust: { value: 0 }, duneRingDust: { value: 0 }, top: { value: new THREE.Color('#101e43') }, horizon: { value: new THREE.Color('#d98785') }, warmth: { value: 1 }, aurora: { value: 0 }, cloudOpacity: { value: 1 }, cloudSun: { value: 1 }, cloudTint: { value: new THREE.Color('#4d3d60') }, time: { value: 0 } },
    vertexShader: 'varying vec3 vPosition; void main(){ vPosition=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: CLASSIC_SKY_FRAGMENT,
  }));
  scene.add(sky);
  const sun = new THREE.Mesh(new THREE.SphereGeometry(65, 32, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.5, 1.35, 0.5), fog: false }));
  sun.position.set(-355, 88, -1600);
  scene.add(sun);
  const auroraIce = makeAuroraIce(), canyonFloorOrigin={value:new THREE.Vector3()};
  const canyonEntryValley={value:new THREE.Vector2()}, canyonSecondBank={value:0};
  const flatSeaGeometry=new THREE.PlaneGeometry(7000,7000);
  let entryValleyGeometry:THREE.BufferGeometry|undefined, ledgeValleyGeometry:THREE.BufferGeometry|undefined, descentCutGeometry:THREE.BufferGeometry|undefined;
  const sea = new THREE.Mesh<THREE.BufferGeometry,THREE.ShaderMaterial>(flatSeaGeometry, new THREE.ShaderMaterial({
    uniforms: { ...auroraIce, auroraCurtains, canyonFloorOrigin, canyonEntryValley, canyonSecondBank, time: { value: 0 }, ground: { value: new THREE.Color('#0a233b') }, fogColor: { value: new THREE.Color('#94758a') }, water: { value: 1 }, canyonRavine: { value: new THREE.Vector4(0, 0, 0, 0) } },
    vertexShader: `varying vec3 p; varying float entryRelief; uniform vec2 canyonEntryValley;
      void main(){
        vec3 v=position;
        entryRelief=0.;
        if(canyonEntryValley.y>0. && abs(position.z)>0.){
          // Hold the deepest part in world-space Y, blend to the original moving floor at the stitched rim.
          float side=sign(position.z);
          v.z=side*max(0.,side*(position.z+canyonEntryValley.x*clamp(abs(position.z) / 6.,0.,1.)))*canyonEntryValley.y;
          entryRelief=v.z;
        }
        p=(modelMatrix*vec4(v,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `varying vec3 p; varying float entryRelief; uniform vec2 canyonEntryValley; uniform float time,water,canyonSecondBank; uniform vec3 ground,fogColor; uniform vec4 canyonRavine;
      ${AURORA_ICE_UNIFORMS}
      ${AURORA_CURTAIN_GLSL}
      ${CANYON_FLOOR_UNIFORMS}
      void main(){
        vec2 heading = canyonRavine.zw;
        if (dot(heading,heading)>.5) {
          vec2 at=p.xz-canyonRavine.xy;
          vec2 opening=vec2(dot(at,heading.yx)/${RAVINE_CROSS.toFixed(1)},
            dot(at,vec2(heading.x,-heading.y))/${RAVINE_ALONG.toFixed(1)});
          if(dot(opening,opening)<1.)discard;
        }
        float wave=sin(p.x*.065+time*.7+sin(p.z*.018))*sin(p.z*.21-time)*.5+.5;
        vec3 col=mix(vec3(.018,.055,.11),vec3(.055,.14,.21),wave*.5);
        float reflection=pow(max(0.,1.-abs(p.x+170.)*.003),8.)*smoothstep(.68,1.,wave);
        col+=vec3(.65,.22,.08)*reflection;
        col=mix(ground,col,water);
        float terrainRange=distance(p,cameraPosition);
        ${AURORA_ICE_COLOR}
        ${CANYON_FLOOR_COLOR}
        // Keep untouched plane fragments exact. Strata are tied to the new physical faces.
        if(abs(entryRelief)>.02){
          vec3 n=normalize(cross(dFdx(p),dFdy(p)));
          float wall=1.-smoothstep(.32,.90,abs(n.y));
          float strata=smoothstep(.13,.84,.5+.5*sin(entryRelief*1.4+(p.x+canyonFloorOrigin.x)*.018));
          vec3 coolRock=col*mix(vec3(.68,.69,.76),vec3(.89,.87,.88),strata);
          vec3 bank=mix(vec3(.275,.156,.092),vec3(.55,.37,.23),strata);
          // The descent cut goes down from the rim: its beds keep their world height while the car drops.
          bool cut=canyonSecondBank>1.5;
          if(cut || canyonSecondBank>.5 && entryRelief>0.){
            float bedHeight=cut ? entryRelief-canyonEntryValley.x : entryRelief;
            vec2 stone=p.xz+canyonFloorOrigin.xy;
            float grain=.48*sin(dot(stone,vec2(.110,.069)))+.31*sin(dot(stone,vec2(.034,-.085)));
            float weatheredBedding=smoothstep(.07,.87,.5+.5*sin(bedHeight*.65+grain));
            bank = mix(vec3(.31,.194,.13),vec3(.50,.33,.216),.15+.68*weatheredBedding);
          }
          col=mix(col,cut||entryRelief>0.?mix(bank,col,.25):coolRock,smoothstep(.2,3.,abs(entryRelief))*mix(cut?0.:.57,.89,wall));
        }
        if (auroraTailSnow>0. && auroraCurtains>0.) {
          // Let far snow meet the cool horizon rather than looking like a flat white stripe.
          float aerialDepth=smoothstep(85.,310.,terrainRange);
          col=mix(col,vec3(.145,.22,.30),.87*auroraTailSnow*aerialDepth*snowOutsideLake);
        }
        float fog=smoothstep(300.,1800.,terrainRange);col=mix(col,fogColor,fog);
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -6;
  scene.add(sea);
  const seaLines = instances(box, new THREE.MeshBasicMaterial({ color: '#bca99d', transparent: true, opacity: 0.25 }), 110, scene);
  for (let i = 0; i < 110; i++) {
    put(seaLines, i, Math.sin(i * 9.3) * 1100, -5.95, -i * 14, 20 + i % 18, 0.01, 0.1);
  }
  seaLines.instanceMatrix.needsUpdate = true;
  const originalMountainGeometry:THREE.BufferGeometry=new THREE.ConeGeometry(1,1,7);
  const distantRock = material('#374762'), coastalHeadlandMix = { value: 0 }, alpinePeakTone = { value: 0 }, canyonPeakTone = { value: 0 };
  const auroraLakeSnowmass = { value: 0 };
  distantRock.onBeforeCompile = shader => {
    shader.uniforms.auroraLakeSnowmass = auroraLakeSnowmass;
    shader.uniforms.coastalHeadlandMix = coastalHeadlandMix;
    shader.uniforms.alpinePeakTone = alpinePeakTone;
    shader.uniforms.canyonPeakTone = canyonPeakTone;
    shader.vertexShader = 'uniform float coastalHeadlandMix, auroraLakeSnowmass; varying float vMountainCrest, vAuroraLakePeak; varying vec2 vAuroraLakeFace;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', `#include <begin_vertex>
      vMountainCrest = position.y;
      vAuroraLakePeak = 0.;
      vAuroraLakeFace = position.xz;
      #ifdef USE_INSTANCING
        if (auroraLakeSnowmass > .0) {
          float acrossLake = instanceMatrix[3].x;
          float lakeMask = smoothstep(655.,1300.,acrossLake);
          float crest = clamp(position.y + .5, 0., 1.);
          float summitGap = (acrossLake - 1560.) / 245.;
          float mainSummit = exp(-summitGap * summitGap);
          float variation = .83 + .22 * cos(acrossLake*.021);
          transformed.y += auroraLakeSnowmass*lakeMask*crest*(.84*variation + 1.25*mainSummit);
          vAuroraLakePeak = auroraLakeSnowmass*lakeMask;
          transformed.x *= 1. + .34*vAuroraLakePeak;
          // The backdrop uses scaled, yaw-only instance bases. Invert their
          // horizontal projection to spread the existing far-shore foothills.
          vec2 axisX = instanceMatrix[0].xz, axisZ = instanceMatrix[2].xz;
          vec2 worldShift = vec2(axisX.x/dot(axisX,axisX),axisZ.x/dot(axisZ,axisZ));
          transformed.xz += worldShift * vAuroraLakePeak * (160. + 260.*lakeMask);
        }
        if (coastalHeadlandMix > 0.) {
          float crest = clamp(position.y + .5, 0., 1.);
          float headlandPhase = instanceMatrix[3].x*.0117 + instanceMatrix[3].z*.0031;
          // Leave the shoreline foot in place; compress and offset only the distant crest.
          transformed.y -= coastalHeadlandMix*crest*(.66+.10*cos(headlandPhase));
          transformed.x += coastalHeadlandMix*crest*.18*sin(headlandPhase);
        }
      #endif
    `);
    shader.fragmentShader = 'uniform float alpinePeakTone; uniform float canyonPeakTone; varying float vMountainCrest, vAuroraLakePeak; varying vec2 vAuroraLakeFace;\n' +
      shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        if(alpinePeakTone>.5){
          float snow=smoothstep(.04,.46,vMountainCrest);
          diffuseColor.rgb=mix(vec3(.10,.17,.25),vec3(.49,.58,.65),snow);
        } else if(canyonPeakTone>.5){
          float sunlit=smoothstep(-.42,.44,vMountainCrest);
          diffuseColor.rgb=mix(vec3(.23,.155,.17),vec3(.39,.229,.188),sunlit);
        }
      `).replace('#include <fog_fragment>',`
        #include <fog_fragment>
        #ifdef USE_FOG
          if(alpinePeakTone>.5){
            // Preserve distant snow caps without removing the atmospheric depth of the valley.
            float slope = vMountainCrest - .28*abs(vAuroraLakeFace.y);
            float gully = .095*sin(vAuroraLakeFace.x*17.+vAuroraLakeFace.y*9.);
            float cap = smoothstep(-.05,.41,slope+gully);
            vec3 alpineDistanceStone=mix(vec3(.226,.315,.428),vec3(.615,.700,.795),cap);
            float alpineAerial=smoothstep(840.,1940.,vFogDepth);
            gl_FragColor.rgb = mix(gl_FragColor.rgb,alpineDistanceStone,.64-.25*alpineAerial);
          } else if(canyonPeakTone>.5){
            float canyonMesaHaze = smoothstep(680.,1900.,vFogDepth);
            gl_FragColor.rgb = mix(gl_FragColor.rgb,vec3(.52,.43,.49),.30 + .33*canyonMesaHaze);
            ${CANYON_MESA_FOG_BEDDING}
          } else if(vAuroraLakePeak>.0){
            // At this distance the scene fog erases the lit facets. Reintroduce
            // subdued snow and rock variations, not white daytime mountains.
            float slope = vMountainCrest - .24*abs(vAuroraLakeFace.y);
            float gully = .12*sin(vAuroraLakeFace.x*15.6 + vAuroraLakeFace.y*7.1)
              + .054*sin(vAuroraLakeFace.x*43. - vAuroraLakeFace.y*13.);
            float snow = smoothstep(-.07,.22,slope + gully);
            vec3 iceRock = mix(vec3(.043,.115,.172),vec3(.32,.40,.50),snow);
            float haze = smoothstep(900.,1950.,vFogDepth);
            gl_FragColor.rgb = mix(gl_FragColor.rgb,iceRock,(.90 - .21*haze)*vAuroraLakePeak);
          }
        #endif
    `);
  };
  const mountains = instances(originalMountainGeometry, distantRock, 30, scene);
  let auroraMountainGeometry:THREE.BufferGeometry|undefined, canyonMountainGeometry:THREE.BufferGeometry|undefined;
  for (let i = 0; i < 30; i++) {
    const height = 70 + (Math.sin(i * 3.4) + 1) * 60;
    put(mountains, i, (i - 15) * 130, height / 2 - 20, -1400 - Math.cos(i * 2) * 300, 150 + i % 3 * 70, height, 220, i);
  }
  mountains.instanceMatrix.needsUpdate = true;
  const originalMountainMatrices=mountains.instanceMatrix.array.slice();
  let mountainShape:'alpine'|'canyon'|'harbor'|'legacy'='legacy';
  let harborMountainMatrices: typeof originalMountainMatrices | undefined;
  function harborHorizonMatrices() {
    const values=originalMountainMatrices.slice();
    const matrix=new THREE.Matrix4(), position=new THREE.Vector3(), yaw=new THREE.Quaternion(), scale=new THREE.Vector3();
    for(let i=0;i<mountains.count;i++){
      const offset=i*16;
      matrix.fromArray(originalMountainMatrices,offset).decompose(position,yaw,scale);
      const foot=position.y-scale.y*.5;
      scale.x*=1.33;scale.y*=.52;
      position.y=foot+scale.y*.5;
      matrix.compose(position,yaw,scale).toArray(values,offset);
    }
    return values;
  }


  function setSkyPalette(id: string, palette: { top: string; horizon: string; warmth: number }, aurora: boolean) {
    const u=sky.material.uniforms;
    u.top.value.set(palette.top);
    u.horizon.value.set(palette.horizon);
    u.warmth.value=palette.warmth;
    u.aurora.value=aurora ? 1 : 0;
    u.cloudOpacity.value=id==='cosmic'?0:id==='tokyo'?.96:id==='alpine'?.45:id==='coastal'?.32:id==='taipei'?.36:1;
    u.cloudTint.value.set(id==='alpine'?'#647575':id==='coastal'?'#82989a':id==='taipei'?'#77898b':id==='tokyo'?'#192b4a':id==='skyfall-archipelago'?'#b2d8e9':'#4d3d60');
    u.cloudSun.value=id==='tokyo'?.12:1;
    sky.visible=id!=='spiral'; // Sky Spiral draws its own dome.
  }
  function updateSky(id: string, preset: string, endless: boolean, quality: string, time: number, distance=0, origin?:{x:number;y?:number;z:number}|null, reducedDuneTravel?:DuneSkyTravel) {
    const floorStrength=origin && useCanyonDistantMesa(id,preset,endless,quality) ? quality==='high'?1:.65 : 0;
    canyonFloorOrigin.value.set(floorStrength ? origin!.x : 0,floorStrength ? origin!.z : 0,floorStrength);
    const skyStyle=atlasCloudStructure(id,preset,endless,quality);
    sky.material.uniforms.time.value=time;
    const bayLight=coastalShelteredSky(id,preset,endless,quality,distance);
    coastalHeadlandMix.value=Math.max(bayLight,coastalSeawallCrest(id,preset,endless,quality,distance));
    sky.material.uniforms.coastalBayLight.value=bayLight;
    sky.material.uniforms.coastalMarineCloud.value=coastalMarineCloudDetail(id,preset,endless,quality);
    sky.material.uniforms.cloudStructure.value=skyStyle;
    sky.material.uniforms.skyfallBridgeBlue.value=skyStyle===1 && Number.isFinite(distance)
      ? THREE.MathUtils.smoothstep(distance,5050,5650)*(1-THREE.MathUtils.smoothstep(distance,6600,7150)) : 0;
    sky.material.uniforms.cosmicFlightDust.value=cosmicFlightDustMix(id,preset,endless,quality,distance);
    sea.position.y=cosmicRunoutHorizonY(id,endless,distance)-alpineChuteFloorDrop(id,preset,endless,quality,distance)
      -cosmicHyperdriveFloorDrop(id,preset,endless,quality,distance)
      -canyonFinishFloorDrop(id,preset,endless,quality,distance);
    // The quay is at an absolute water level; this fallback follows a floating road origin.
    const originY = origin?.y;
    if (id === 'taipei' && !endless && isTaipeiRiverInRange(distance) && typeof originY === 'number' && Number.isFinite(originY)) {
      sea.position.y=Math.min(sea.position.y, TAIPEI_RIVER_WATER_Y - originY - .25);
    }
    const entryWeight = floorStrength && Number.isFinite(origin?.y) && distance >= 0 && distance < 1420
      ? 1-THREE.MathUtils.smoothstep(distance,1320,1420) : 0;
    const ledgeWeight = floorStrength && Number.isFinite(origin?.y) && distance > 1420 && distance < 2650
      ? THREE.MathUtils.smoothstep(distance,1420,1530)*(1-THREE.MathUtils.smoothstep(distance,2480,2650)) : 0;
    const descentWeight = floorStrength && Number.isFinite(origin?.y) ? canyonDescentWeight(distance) : 0;
    canyonSecondBank.value = ledgeWeight>0 ? 1 : descentWeight>0 ? 2 : 0;
    if(entryWeight>0||ledgeWeight>0||descentWeight>0){
      const anchor=entryWeight>0?CANYON_ENTRY_ANCHOR:ledgeWeight>0?CANYON_LEDGE_ANCHOR:CANYON_DESCENT_ANCHOR;
      sea.geometry=entryWeight>0?(entryValleyGeometry??=createCanyonEntryValley())
        :ledgeWeight>0?(ledgeValleyGeometry??=createCanyonSecondLedge()):(descentCutGeometry??=createCanyonDescentCut());
      sea.position.x=anchor.x-origin!.x;
      sea.position.z=anchor.z-origin!.z;
      canyonEntryValley.value.set(anchor.y-origin!.y!,entryWeight||ledgeWeight||descentWeight);
    }else if(sea.geometry!==flatSeaGeometry){
      sea.geometry=flatSeaGeometry;
      sea.position.x=sea.position.z=0;
      canyonEntryValley.value.set(0,0);
    }
    const curtains=auroraCurtainDetail(id,preset,endless,quality);
    sky.material.uniforms.auroraCurtains.value=curtains;
    auroraLakeSnowmass.value=auroraLakeSnowmassStrength(curtains,distance);
    const nextShape=useAlpineDistantValley(id,preset,endless,quality) ? 'alpine'
      : useCanyonDistantMesa(id,preset,endless,quality) ? 'canyon'
      : id===CIRCUIT_ID&&preset==='track'&&!endless&&(quality==='medium'||quality==='high') ? 'harbor' : 'legacy';
    if(mountainShape!==nextShape){
      mountainShape=nextShape;
      if(nextShape==='legacy')mountains.instanceMatrix.array.set(originalMountainMatrices);
      else if(nextShape==='harbor')mountains.instanceMatrix.array.set(harborMountainMatrices??=harborHorizonMatrices());
      else {
        const peaks=nextShape==='alpine'?alpineDistantPeaks():canyonDistantMesas();
        peaks.forEach(({x,y,z,sx,sy,sz,yaw},i)=>put(mountains,i,x,y,z,sx,sy,sz,yaw));
      }
      mountains.instanceMatrix.needsUpdate=true;
      mountains.boundingBox=mountains.boundingSphere=null;
      alpinePeakTone.value=nextShape==='alpine'?1:0;
      canyonPeakTone.value=nextShape==='canyon'?1:0;
    }
    const peakGeometry=nextShape==='canyon' ? (canyonMountainGeometry??=createCanyonFarMesa())
      : curtains>0||nextShape==='alpine' ? (auroraMountainGeometry??=createAuroraFarRidge()) : originalMountainGeometry;
    if (mountains.geometry!==peakGeometry) {
      mountains.geometry=peakGeometry;
      mountains.boundingBox=mountains.boundingSphere=null;
    }
    sky.material.uniforms.duneClear.value=duneDaylightMix(id,preset,endless,quality,distance);
    sky.material.uniforms.duneDust.value=duneDustWallMix(id,preset,endless,quality,distance);
    sky.material.uniforms.duneRingDust.value=duneReducedRingDust(id,preset,endless,quality,reducedDuneTravel);
    sun.visible=id==='coast'||(id==='canyon'&&skyStyle!==2);
    return sky.visible && skyStyle===4;
  }
  function disposeInactiveMountainGeometry() {
    // scene.traverse will dispose the geometry still mounted in the active scene.
    for(const floor of [flatSeaGeometry,entryValleyGeometry,ledgeValleyGeometry,descentCutGeometry])if(floor&&floor!==sea.geometry)floor.dispose();
    for(const candidate of [originalMountainGeometry,auroraMountainGeometry,canyonMountainGeometry]){
      if(candidate&&candidate!==mountains.geometry)candidate.dispose();
    }
  }
  return { sky, sun, sea, seaLines, mountains, auroraIce, taipeiDusk, setSkyPalette, updateSky, disposeInactiveMountainGeometry };
}
