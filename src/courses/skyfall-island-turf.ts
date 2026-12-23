import { Color, Float32BufferAttribute, MathUtils, type BufferGeometry, type MeshStandardMaterial } from 'three';

const crown = new Color('#83a65a'), edge = new Color('#5d894d'), moss = new Color('#344f39');

/** Colour the top and underside of the existing shared turf cap. */
export function tintSkyfallTurf(geometry: BufferGeometry): void {
  const p = geometry.getAttribute('position');
  const rgb = new Float32Array(p.count*3);
  const color = new Color(), grass = new Color();
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
    const depth=MathUtils.smoothstep(y,-.027,.033);
    const rim=MathUtils.smoothstep(Math.hypot(x,z),.2,1.03);
    const salt=.93+.085*Math.sin(Math.atan2(z,x)*4+.8)*rim;
    grass.copy(crown).lerp(edge,rim).multiplyScalar(salt);
    color.copy(moss).lerp(grass,depth);
    rgb.set([color.r,color.g,color.b],i*3);
  }
  geometry.setAttribute('color',new Float32BufferAttribute(rgb,3));
}

/** Short trailing foliage shares the existing turf geometry and opaque material.
 * It stays within the cap radius and below the cap even when the island scales. */
export function addSkyfallTurfVines(geometry:BufferGeometry):void {
  const pos=geometry.getAttribute('position'), tint=geometry.getAttribute('color');
  const xyz=Array.from(pos.array), rgb=Array.from(tint.array), uv=Array.from(geometry.attributes.uv.array);
  const faces=Array.from(geometry.index!.array);
  const leaf=[new Color('#537b3f'),new Color('#4b6c38'),new Color('#819454')];
  for(const [i,anchor] of [.44,1.27,2.51,3.38,4.63,5.68].entries()){
    for(let side=0;side<2;side++){
      const first=xyz.length/3;
      const theta=anchor+(side-.5)*.035, width=.008+((i*7+side)%5)*.002;
      const fall=1.02+((i*11+side*7)%7)*.26;
      const lean=(side?1:-1)*.016;
      const put=(angle:number,radius:number,y:number,color:Color)=>{
        xyz.push(Math.sin(angle)*radius,y,Math.cos(angle)*radius);
        rgb.push(color.r,color.g,color.b);uv.push(0,0);
      };
      put(theta-width,1.0,-.026,leaf[0]);
      put(theta+width,1.0,-.024,leaf[0]);
      put(theta+lean-width*.61,.983,-fall*.53,leaf[1]);
      put(theta+lean+width*.56,.988,-fall*.43,leaf[1]);
      put(theta+lean*1.42,.969,-fall,leaf[2]);
      faces.push(first,first+2,first+1,first+1,first+2,first+3,first+2,first+4,first+3);
    }
  }
  geometry.setAttribute('position',new Float32BufferAttribute(xyz,3));
  geometry.setAttribute('color',new Float32BufferAttribute(rgb,3));
  geometry.setAttribute('uv',new Float32BufferAttribute(uv,2));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
}

// A few asymmetrical treetop groups create a low, planted skyline without
// introducing per-tree objects or pushing the grass cap toward the route.
const CANOPY = [
  [-.52,.27,.099,6.0],[-.43,.37,.094,7.15],[-.32,.24,.076,4.6],
  [.34,.03,.092,5.7],[.40,-.10,.114,7.4],[.52,-.18,.075,5.1],
  [-.10,-.38,.105,5.4],[-.22,-.44,.071,4.1],
] as const;
const CANOPY_BANDS = [[.03,.16],[.33,.62],[.62,1.0],[.86,.59],[1,.14]] as const;
const CANOPY_COLORS = ['#5b6535','#465e31','#628745','#7c9c4c','#92aa55'].map(c=>new Color(c));

export function createSkyfallFlightTurf(turf:BufferGeometry):BufferGeometry {
  const g=turf.clone(), xyz=Array.from(g.attributes.position.array),rgb=Array.from(g.attributes.color.array);
  const uv=Array.from(g.attributes.uv.array), faces=Array.from(g.index!.array), color=new Color();
  const spokes=6;
  for(const [j,[x,z,width,height]] of CANOPY.entries()){
    const start=xyz.length/3;
    for(const [r,[rise,size]] of CANOPY_BANDS.entries()){
      for(let k=0;k<spokes;k++){
        const angle=k/spokes*Math.PI*2+j*.81;
        const jitter=1+.14*Math.sin(k*3.8+j*1.7+r);
        const d=width*size*jitter;
        xyz.push(x+Math.sin(angle)*d+rise*.015*Math.sin(j*1.7),.03+rise*height,z+Math.cos(angle)*d*.9);
        color.copy(CANOPY_COLORS[r]).multiplyScalar(.86+.23*(.5+.5*Math.cos(angle*3+r))).toArray(rgb,rgb.length);
        uv.push(0,0);
        if(r>0){
          const a=start+(r-1)*spokes+k,b=start+(r-1)*spokes+(k+1)%spokes;
          faces.push(a,b,a+spokes,b,b+spokes,a+spokes);
        }
      }
    }
    const last=start+(CANOPY_BANDS.length-1)*spokes;
    for(let k=1;k<spokes-1;k++)faces.push(last,last+k,last+k+1);
  }
  g.setAttribute('position',new Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new Float32BufferAttribute(rgb,3));
  g.setAttribute('uv',new Float32BufferAttribute(uv,2));
  g.setIndex(faces);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

// Value noise: a bent sine keeps its wave fronts parallel and draws evenly spaced stripes over the grass.
const TURF_NOISE = `
float turfCell(float i, float j) {
  float a = fract(i * .1031), b = fract(j * .1031), k = a * (b + 33.33) + b * (a + 33.33) + a * (a + 33.33);
  return fract((a + b + 2.0 * k) * (a + k));
}
float turfNoise(float x, float y) {
  float i = floor(x), j = floor(y), u = x - i, v = y - j;
  u = u * u * (3.0 - 2.0 * u);
  v = v * v * (3.0 - 2.0 * v);
  return 3.0 * mix(mix(turfCell(i, j), turfCell(i + 1.0, j), u), mix(turfCell(i, j + 1.0), turfCell(i + 1.0, j + 1.0), u), v) - 1.5;
}
`;

/** Damp hollows, dry crowns and grass tufts on the island tops: fixed in the course, faded before they can shimmer.
 * Vines, rims and treetops of the same mesh keep their own vertex colours. */
export function shadeSkyfallTurf(material: MeshStandardMaterial): void {
  material.customProgramCacheKey = () => 'skyfall-turf-tone-v2';
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 vSkyfallTurf;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vSkyfallTurf = vec3((instanceMatrix * vec4(position, 1.0)).xz, 1.0 - smoothstep(.002, .012, abs(position.y - .0325)));
    `);
    shader.fragmentShader = 'varying vec3 vSkyfallTurf;\n' + TURF_NOISE + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec2 turf = vSkyfallTurf.xy, grain = fwidth(vSkyfallTurf.xy);
      float footprint = max(grain.x, grain.y);
      float meadow = turfNoise(dot(turf, vec2(.026, .015)), dot(turf, vec2(-.015, .026)));
      float clump = turfNoise(dot(turf, vec2(.081, -.103)), dot(turf, vec2(.103, .081))) * (1.0 - smoothstep(4.0, 14.0, footprint));
      float tuft = turfNoise(dot(turf, vec2(.93, .41)), dot(turf, vec2(-.41, .93))) * (1.0 - smoothstep(.8, 2.8, footprint));
      float dry = smoothstep(.15, .95, .62 * meadow + .38 * clump);
      float damp = smoothstep(.1, .9, -.5 * meadow + .5 * clump);
      vec3 sward = diffuseColor.rgb * mix(vec3(1.0), vec3(1.34, 1.12, .82), dry);
      sward *= mix(vec3(1.0), vec3(.52, .68, .50), damp) * (1.0 + .16 * tuft);
      diffuseColor.rgb = mix(diffuseColor.rgb, sward, vSkyfallTurf.z);
    `);
  };
}
