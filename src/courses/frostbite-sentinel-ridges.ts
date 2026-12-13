import * as THREE from 'three';
import { frostbiteFrame } from './frostbite-race.ts';

const SITES = [
  { name:'crystal-sentinel-outpost', station:565, side:1, size:.75 },
  { name:'crystal-sentinels', station:1150, side:-1, size:1 },
  { name:'crystal-sentinel-upper', station:2490, side:-1, size:.83 },
];
const FORMS = [
  [0,26,24,4.6, 2.3], [16,34,18,4.2,-1.9], [-14,32,14,3.4,1.8],
  [32,29,10,2.5,-.8], [-27,23,5.6,3.7,1.1], [9,43,7.4,3.4,-1.5],
];
// Smaller echoes on the open shoulder keep the left sentinel as the tallest.
const ECHOES = [
  [32,43,13,3.4,1.2],[53,47,18,3.8,-1.6],[70,56,9,2.6,.9],
  [91,48,14,3.2,1.3],[113,63,11,2.8,-.8],
];
const detailRanges = new WeakMap<THREE.BufferGeometry,{low:THREE.Sphere;high:THREE.Sphere;lowCount:number}>();

/** Reuse the stock batch, and preserve even Low's original culling sphere. */
export function setFrostbiteSentinelDetail(g:THREE.BufferGeometry,detailed:boolean):THREE.Sphere {
  const range=detailRanges.get(g);
  if(range){
    g.setDrawRange(0,detailed?g.index!.count:range.lowCount);
    g.boundingSphere=detailed?range.high:range.low;
  }
  return g.boundingSphere!;
}

const FACETS = ['#44a6c9','#7ce5ef','#218bae','#4fc4e7','#277997'].map(c=>new THREE.Color(c));
const SNOW = new THREE.Color('#d6eff5');

/** Keep the cyan crystal opaque. Absolute mesh position pins fractures even
 * as the race scene rebases and the player passes the same face at speed. */
function applySentinelFacetFinish(material:THREE.MeshStandardMaterial, strength:{value:number}) {
  material.customProgramCacheKey=()=> 'frostbite-sentinel-facet-finish-v1';
  material.onBeforeCompile=shader=>{
    shader.uniforms.sentinelFacetFinish=strength;
    shader.vertexShader='varying vec3 sentinelFacetPosition;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nsentinelFacetPosition = position;');
    shader.fragmentShader='varying vec3 sentinelFacetPosition;\nuniform float sentinelFacetFinish;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        float sentinelFrost=0.0;
        float sentinelGlaze=0.0;
        float sentinelFracture=0.0;
        if (sentinelFacetFinish > 0.0) {
          vec3 p = sentinelFacetPosition;
          // Oblique shear planes with a shorter fork. Fade unresolved detail
          // using derivatives of the continuous field, not the wrapped cell.
          float bend = sin(dot(p,vec3(.18,.37,-.21)));
          float shear = dot(p,vec3(.179,.101,.238)) + .13*bend;
          float branch = shear + .16*max(bend,0.0);
          float fine = 1.0-smoothstep(.087,.34,max(fwidth(shear),fwidth(branch)));
          float root = abs(fract(shear)-.5);
          float fork = abs(fract(branch)-.5);
          float core = 1.0-smoothstep(.023,.080,root);
          float splinter = (1.0-smoothstep(.017,.061,fork))*smoothstep(.17,.79,bend);
          float cloudy = .5+.5*sin(dot(p,vec3(-.21,.28,.16))+.68*bend);
          sentinelFracture = max(core,splinter*.58)*fine;
          sentinelFrost = smoothstep(.61,.97,cloudy) * mix(.13,.63,(1.0-smoothstep(.085,.31,root))*fine);
          sentinelGlaze = (1.0-sentinelFrost)*mix(.42,.87,cloudy);
          diffuseColor.rgb = diffuseColor.rgb*mix(vec3(.70,.87,.97),vec3(.96,1.08,1.08),cloudy)
            + vec3(.071,.113,.125)*sentinelFrost + vec3(.031,.119,.143)*sentinelFracture;
        }`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        if (sentinelFacetFinish > 0.0) {
          roughnessFactor = mix(roughnessFactor,.21,sentinelGlaze*.68);
          roughnessFactor = mix(roughnessFactor,.56,sentinelFrost);
        }`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        if (sentinelFacetFinish > 0.0) {
          float glancing = 1.0-clamp(dot(normal,normalize(vViewPosition)),0.0,1.0);
          totalEmissiveRadiance += vec3(.008,.035,.042)*(sentinelGlaze*glancing*glancing + sentinelFracture*.55);
        }`);
  };
}

export function buildFrostbiteSentinelRidges(height: (x:number,z:number)=>number, facetFinish:{value:number}): THREE.Group[] {
  const material=new THREE.MeshStandardMaterial({
    vertexColors:true, roughness:.32, metalness:.12, flatShading:true,
    emissive:'#11607a', emissiveIntensity:.18, envMapIntensity:1.05,
  });
  applySentinelFacetFinish(material,facetFinish);
  return SITES.map(({name,station,side,size},site)=>{
    const xyz:number[]=[], color:number[]=[], faces:number[]=[];
    const tint=new THREE.Color();
    const paired=name==='crystal-sentinels';
    let lowCount=0;
    const originalBounds=new THREE.Sphere();
    for(const [i,[delta,offset,h,width,lean]] of (paired?[...FORMS,...ECHOES]:FORMS).entries()){
      const echo=i>=FORMS.length;
      if(i===FORMS.length){
        lowCount=faces.length;
        const source=new THREE.BufferGeometry();
        source.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
        source.computeBoundingSphere();
        originalBounds.copy(source.boundingSphere!);
        source.dispose();
      }
      const {point:p,right,forward}=frostbiteFrame(station+delta);
      const centerX=p.x+offset*(echo?1:side)*right[0], centerZ=p.z+offset*(echo?1:side)*right[2];
      const bed=height(centerX,centerZ);
      const rings=[[0,1],[.24,1.08],[.71,.84],[1,.07]];
      const base=xyz.length/3;
      for(const [ring,[level,radius]] of rings.entries()) for(let face=0;face<5;face++){
        const angle=(face+site*.16+i*.31+ring*.058)*Math.PI*2/5;
        const taper=width*radius*size*(.87+.19*Math.sin(face*3.2+i));
        const cross=Math.cos(angle)*taper+level*lean;
        const along=Math.sin(angle)*taper+level*(i%3-1)*.85;
        const x=centerX+right[0]*cross+forward[0]*along;
        const z=centerZ+right[2]*cross+forward[2]*along;
        const y=ring===0 ? height(x,z)-1.35 : bed+level*h*size+Math.sin(face*4.2+i)*.66;
        xyz.push(x,y,z);
        tint.copy(FACETS[(face+i)%5]).lerp(SNOW,[.59,.12,0,.23][ring]);
        tint.toArray(color,color.length);
        if(ring>0){
          const a=base+(ring-1)*5+face,b=base+(ring-1)*5+(face+1)%5;
          faces.push(a,b,b+5,a,b+5,a+5);
        }
      }
      for(let t=1;t<4;t++)faces.push(base+15,base+15+t,base+16+t);
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(color,3));
    geometry.setIndex(faces);
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    if(paired){
      detailRanges.set(geometry,{low:originalBounds,high:geometry.boundingSphere!,lowCount});
      setFrostbiteSentinelDetail(geometry,false);
    }
    const root=new THREE.Group();
    root.name=name;
    root.add(new THREE.Mesh(geometry,material));
    return root;
  });
}
