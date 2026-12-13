import { dressCoastalRetainingFace } from './coastal-retaining-look.ts';
import { appendCoastalBayBluff, COASTAL_BAY_BLUFF_FROM, COASTAL_BAY_BLUFF_TO } from './coastal-bay-bluff.ts';
import { coastalWindwardLedges } from './coastal-windward-ledges.ts';
import { coastalInlandWall } from './coastal-retaining-wall.ts';
import { coastalHeadlandNet } from './coastal-headland-net.ts';
import { Float32BufferAttribute, Group, MathUtils, Mesh, MeshStandardMaterial, type Material } from 'three';
import { coastalCapeTerrace } from './coastal-cape-terrace.ts';
import { appendCoastalBayGroundDetails } from './coastal-bay-scrub.ts';
import { coastalSlipway } from './coastal-slipway.ts';
import { appendCoastalTidalBluff } from './coastal-tidal-bluff.ts';
import { appendCoastalHeadlandAnchors } from './coastal-headland-anchors.ts';
import { COASTAL_PATH_FROM, COASTAL_PATH_TO, dressCoastalBayPath } from './coastal-bay-path.ts';
import { CAPE_FROM, CAPE_TO, coastalCapeExposure, coastalHeadlandTints } from './coastal-windward-headland.ts';

/** Add embedded hardware before the two banks are combined into one draw. */
export function prepareCoastalTerrainBank(vertices:number[],indices:number[],
  start:number,end:number,side:number,rows:number,finiteDetails:boolean):Float32BufferAttribute{
  const tints=coastalHeadlandTints(start,end,side,rows,finiteDetails);
  if(!finiteDetails)return tints;
  const colors:number[]=[];
  if(side<0){
    const wall=coastalInlandWall(start,end,rows,vertices), offset=vertices.length/3;
    vertices.push(...wall.points);
    indices.push(...wall.indices.map(i=>offset+i));
    colors.push(...wall.colors);
  }else{
    colors.push(...appendCoastalHeadlandAnchors(start,end,vertices,indices).colors);
    colors.push(...appendCoastalTidalBluff(vertices,indices,tints.array,start,end,rows));
    const slipway=coastalSlipway(start,end,rows,vertices), first=vertices.length/3;
    vertices.push(...slipway.points);
    indices.push(...slipway.indices.map(i=>first+i));
    colors.push(...slipway.colors);
  }
  if(!colors.length)return tints;
  const merged=new Float32Array(tints.array.length+colors.length);
  merged.set(tints.array);
  merged.set(colors,tints.array.length);
  return new Float32BufferAttribute(merged,3);
}


/** Finite-course rock detail in the paired bank pass, with no texture or extra draw. */
export function stylePackedCoastalTerrain(root: Group, materials: Map<string, Material>,
  start: number, end: number, rows: number, finiteDetails=false, coastalBreeze={value:0}): Group {
  const cliff = root.children[0];
  if(root.children.length!==1 || !(cliff instanceof Mesh) || !(cliff.material instanceof MeshStandardMaterial)) return root;
  const bayPath=finiteDetails&&end>COASTAL_PATH_FROM&&start<COASTAL_PATH_TO;
  const bayCliff=finiteDetails&&start>=COASTAL_BAY_BLUFF_FROM&&end<=COASTAL_BAY_BLUFF_TO;
  if(bayPath||bayCliff){
    dressCoastalBayPath(cliff,materials,start,end,rows,coastalBreeze);
    if(bayPath)appendCoastalBayGroundDetails(cliff,start,end);
    if(bayCliff)appendCoastalBayBluff(cliff,start,end,rows);
    return root;
  }
  if(finiteDetails&&dressCoastalRetainingFace(cliff,materials,start,end,rows))return root;
  const cape=finiteDetails && start<CAPE_TO && end>CAPE_FROM;
  const headland=start<4700 && end>2900;
  if(!cape&&!headland)return root;
  const vertices=cliff.geometry.getAttribute('position');
  // Optional cliff anchors are appended after both banks, with a zero rock mask.
  if (vertices.count<rows*8 || (vertices.count-rows*8)%24!==0) return root;
  const net=headland&&finiteDetails?coastalHeadlandNet(start,end,rows,vertices.array):null;
  const extension=cape?coastalCapeTerrace(start,end,rows,vertices.array,cliff.geometry.getAttribute('color').array):net;
  const ledges=finiteDetails&&headland?coastalWindwardLedges(start,end,rows,vertices.array):null;
  const firstLedge=vertices.count+(extension?.points.length??0)/3;
  const mask=new Float32Array(firstLedge+(ledges?.points.length??0)/3);
  if(ledges?.relief.length)mask.set(ledges.relief,firstLedge);
  if(extension?.points.length||ledges?.points.length){
    const g=cliff.geometry, index=g.index!;
    const firstIndex=index.count+(extension?.indices.length??0);
    g.setIndex([...index.array,...(extension?.indices.map(i=>i+vertices.count)??[]),
      ...(ledges?.indices.map(i=>i+firstLedge)??[])]);
    g.setAttribute('position',new Float32BufferAttribute([...vertices.array,...(extension?.points??[]),...(ledges?.points??[])],3));
    const colors=g.getAttribute('color');
    g.setAttribute('color',new Float32BufferAttribute([...colors.array,...(extension?.colors??[]),...(ledges?.colors??[])],3));
    if(ledges?.stations.length)g.userData.coastalWindwardLedges={
      stations:ledges.stations,first:firstLedge,firstIndex,feet:ledges.feet,
    };
    g.computeVertexNormals();
    if(cape) {
      // The first and last terrace rows taper to the existing outer bank.
      // Vertices left unused by the degenerate-triangle guard inherit that bank's normal.
      const normal=g.getAttribute('normal');
      for(let i=vertices.count;i<normal.count;i++){
        if(normal.getX(i)||normal.getY(i)||normal.getZ(i))continue;
        const bank=Math.floor((i-vertices.count)/4)*4+3;
        normal.setXYZ(i,normal.getX(bank),normal.getY(bank),normal.getZ(bank));
      }
    }
    g.computeBoundingBox();
    g.computeBoundingSphere();
    if(net?.panels.length){
      g.userData.coastalNetStations=net.panels;
      g.userData.coastalNetStart=vertices.count;
    }
  }
  const exposure=[0,.94,1,.66];
  for(let row=0;row<rows;row++){
    const station=MathUtils.lerp(start,end,row/(rows-1));
    const amount=headland?MathUtils.smoothstep(Math.min(station-2900,4700-station),0,155):0;
    const capeside=cape?coastalCapeExposure(station):0;
    for(let ring=1;ring<4;ring++){
      const w=exposure[ring]!*amount;
      // A signed mask distinguishes the inland finite face without another GPU attribute.
      mask[row*4+ring]=(finiteDetails?-w:w)+exposure[ring]!*capeside;
      mask[rows*4+row*4+ring]=w*.91;
      if(cape&&extension?.points.length)mask[vertices.count+row*4+ring]=capeside*.62;
    }
  }
  cliff.geometry.setAttribute('coastalRelief',new Float32BufferAttribute(mask,1));
  const key='coastal-cliff-relief';
  let relief=materials.get(key);
  if(!relief){
    relief=cliff.material.clone();
    relief.customProgramCacheKey = () => key+'-mineral-v4';
    relief.onBeforeCompile = shader => {
      shader.vertexShader = 'attribute float coastalRelief; varying vec4 cliffPoint;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\ncliffPoint = vec4(position,coastalRelief);');
      shader.fragmentShader = 'varying vec4 cliffPoint;\n' + shader.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          float facing = abs(cliffPoint.w);
          float fold = sin(dot(cliffPoint.xyz,vec3(.13,.31,-.19)));
          float breakage = sin(dot(cliffPoint.xyz,vec3(.42,.105,.27)) + fold*.92);
          float veinField = dot(cliffPoint.xyz,vec3(.28,.118,.19)) + fold*.68 + breakage*.22;
          float veinSize = fwidth(veinField);
          float visibleGrain = 1.0 - smoothstep(.16,.72,veinSize);
          float veinDistance = abs(fract(veinField + .5) - .5);
          float cracks = (1.0 - smoothstep(.025,.080 + .25*veinSize,veinDistance))
            * visibleGrain * smoothstep(-.55,.45,breakage);
          float shelf = sin(dot(cliffPoint.xyz,vec3(.045,.79,.061))
            + .8*sin(cliffPoint.z*.085));
          float mineral = smoothstep(.12,.76,shelf)*(1.0-cracks);
          diffuseColor.rgb *= 1.0 - facing*(.31 + .46*cracks);
          diffuseColor.rgb += facing*mineral*vec3(.064,.045,.030);
          // Exposed warm-gray rock reads through the old muted olive bank.
          float coastalIronWeathering = smoothstep(-.58,.72,.60*fold+.39*breakage+.23*mineral);
          vec3 coastalExposedStone = mix(vec3(.105,.091,.073),vec3(.265,.211,.150),coastalIronWeathering);
          coastalExposedStone *= 1.-.42*cracks;
          diffuseColor.rgb = mix(diffuseColor.rgb, coastalExposedStone, clamp(facing*.73,0.,.84));
          // Broken slate bedding reads at chase distance without a regular grid.
          float coastalStrataWarp=sin(dot(cliffPoint.xyz,vec3(.048,.19,-.087))+.62*fold);
          float coastalCoarseVein=cliffPoint.y*.43+dot(cliffPoint.xz,vec2(.012,-.028))
            +.29*coastalStrataWarp+.14*breakage;
          float coastalBeddingRow=floor(coastalCoarseVein);
          float coastalBeddingOffset=fract(coastalBeddingRow*.61803442);
          float coastalJointLine=dot(cliffPoint.xz,vec2(.131,.194))+.07*cliffPoint.y+.31*fold+.28*breakage;
          // Differentiate the continuous coordinate, never the stagger at a bedding edge.
          float coarseWidth=max(fwidth(coastalCoarseVein),.011);
          float crossWidth=max(fwidth(coastalJointLine),.012);
          if (cliffPoint.w < -.035) {
            float coastalCrossJoint=coastalJointLine+coastalBeddingOffset;
            float grain=1.-smoothstep(.18,.66,max(coarseWidth,crossWidth));
            vec2 plate=fract(vec2(coastalCrossJoint,coastalCoarseVein));
            vec2 boundary=min(plate,1.-plate);
            float bedPhase=smoothstep(-.63,.43,.61*fold+.39*coastalStrataWarp);
            float coastalBrokenLayer=(.19+.61*bedPhase);
            float bedding=(1.-smoothstep(.019,.044+.61*coarseWidth,boundary.y));
            float cell=floor(coastalCrossJoint)*.417+coastalBeddingRow*.731;
            float coastalFacet=fract(cell*(.761+fract(cell*.113)));
            float split=(1.-smoothstep(.016,.046+.48*crossWidth,boundary.x))
              *smoothstep(.06,.23,boundary.y)*smoothstep(.16,.61,coastalFacet+.24*fold);
            float lip=smoothstep(.06,.19,plate.y)*(1.-smoothstep(.31,.88,plate.y));
            float tone=clamp(.38 + .30*(coastalFacet-.5)*grain + .18*lip*grain + .25*breakage + .16*mineral,0.,1.);
            vec3 coastalStoneFace=mix(vec3(.084,.065,.050),vec3(.382,.297,.205),tone);
            coastalStoneFace*=1.-max(bedding*coastalBrokenLayer*.40,split*.30)*grain;
            float coastalLichen=smoothstep(.32,.76,.55*fold+.21*breakage+.38*mix(.5,coastalFacet,grain));
            coastalStoneFace=mix(coastalStoneFace,vec3(.184,.157,.097),coastalLichen*.60);
            diffuseColor.rgb=mix(diffuseColor.rgb,coastalStoneFace,smoothstep(.035,.42,-cliffPoint.w)*.96);
          }

        `)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          roughnessFactor=mix(roughnessFactor,.69,facing*mineral*.65);`);
    };
    materials.set(key,relief);
  }
  cliff.material=relief;
  return root;
}
