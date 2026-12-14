import {
  BufferAttribute, BufferGeometry, CircleGeometry, Color, IcosahedronGeometry, MathUtils,
  Mesh, MeshBasicMaterial, MeshStandardMaterial,
} from 'three';
import { CIRCUIT_RADIUS, CIRCUIT_TRACK, circuitDistance, circuitFrame } from './circuit-track.ts';
import { seededRng } from './rng.ts';

const FULL_TURN = Math.PI * 2;
const ARCS = [[900, 1190], [1380, 1670]] as const;
const TRANSITION = 50, ROCKS_PER_ARC = 24, SEA_LEVEL = -.17;
const SEA_RADII = [-.7, 4, 28, 85, 210, 450, 990, 1650, 3135] as const;

function prepareCoast(land: CircleGeometry): Float32Array {
  const positions = land.attributes.position;
  const {segments, radius} = land.parameters;
  const radii = new Float32Array(segments);
  for (let i = 0; i < segments; i++) {
    // CircleGeometry's +Y becomes world -Z after the original ground rotation.
    const angle = i * FULL_TURN / segments;
    const distance = circuitDistance((Math.PI - angle) * CIRCUIT_RADIUS);
    let reach = 0;
    for (const [start,end] of ARCS) {
      reach = Math.max(reach, MathUtils.smoothstep(distance,start,start+TRANSITION)
        * (1-MathUtils.smoothstep(distance,end-TRANSITION,end)));
    }
    if (reach) {
      // Keep the original roadway (+12 m), a generous shoulder and an irregular edge.
      const shore = CIRCUIT_RADIUS + 25.5 + 1.6*Math.sin(distance*.064) + .7*Math.sin(distance*.117);
      const next = MathUtils.lerp(radius,shore,reach);
      positions.setXY(i+1, next*Math.cos(angle), next*Math.sin(angle));
    }
    // Derive water and rock chords from the actual stored float32 land vertices.
    radii[i] = Math.hypot(positions.getX(i+1),positions.getY(i+1));
  }
  // Arc constraints never cross the seam; the original duplicate vertex remains valid.
  positions.needsUpdate = true;
  land.computeBoundingSphere();
  return radii;
}

function makeSea(radii: Float32Array): Mesh<BufferGeometry,MeshBasicMaterial> {
  const n=radii.length, count=n*SEA_RADII.length;
  const vertices=new Float32Array(count*3), colors=new Float32Array(vertices.length);
  const indices=new Uint16Array((SEA_RADII.length-1)*n*6);
  const shallow=new Color('#486b6b'), offshore=new Color('#304d58'), shade=new Color();
  let j=0;
  for(let ring=0;ring<SEA_RADII.length;ring++){
    const offset=SEA_RADII[ring]!, dark=1-Math.exp(-Math.max(offset,0)/165);
    for(let i=0;i<n;i++){
      const a=i*FULL_TURN/n, radius=radii[i]!+offset, inner=ring*n+i, pos=inner*3;
      vertices[pos]=CIRCUIT_RADIUS+Math.cos(a)*radius;
      vertices[pos+1]=SEA_LEVEL;
      vertices[pos+2]=-Math.sin(a)*radius;
      const swell=.041*Math.sin(5*a+offset*.019)+.019*Math.sin(11*a-offset*.014);
      shade.copy(shallow).lerp(offshore,dark).multiplyScalar(1+swell).toArray(colors,pos);
      if(ring===SEA_RADII.length-1)continue;
      const next=ring*n+(i+1)%n;
      indices[j++]=inner;indices[j++]=inner+n;indices[j++]=next;
      indices[j++]=next;indices[j++]=inner+n;indices[j++]=next+n;
    }
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new BufferAttribute(vertices,3));
  geometry.setAttribute('color',new BufferAttribute(colors,3));
  geometry.setIndex(new BufferAttribute(indices,1));
  geometry.computeBoundingSphere();
  const mesh=new Mesh(geometry,new MeshBasicMaterial({vertexColors:true,fog:true}));
  mesh.name='Harbor rocky waterfront sea';
  return mesh;
}

function shoreChordRadius(distance:number,radii:Float32Array):number{
  const step=FULL_TURN/radii.length;
  const sample=MathUtils.euclideanModulo(Math.PI-distance/CIRCUIT_RADIUS,FULL_TURN)/step;
  const i=Math.floor(sample), angle=(sample-i)*step;
  const r0=radii[i]!, r1=radii[(i+1)%radii.length]!;
  return r0*r1*Math.sin(step)/(r0*Math.sin(angle)+r1*Math.sin(step-angle));
}

function makeRocks(radii:Float32Array):Mesh<BufferGeometry,MeshStandardMaterial>{
  const source=new IcosahedronGeometry(1,0);
  const unit=source.getAttribute('position');
  const vertices=new Float32Array(ROCKS_PER_ARC*ARCS.length*unit.count*3);
  const colors=new Float32Array(vertices.length);
  const random=seededRng(CIRCUIT_TRACK.seed,'harbor-rocky-shore-stage');
  const granite=new Color('#615d55'), ochre=new Color('#83725c'), wet=new Color('#364746'), shade=new Color();
  let j=0;
  for(const [from,to] of ARCS)for(let i=0;i<ROCKS_PER_ARC;i++){
    const d=from+55+(i+.5)*(to-from-110)/ROCKS_PER_ARC+(random()-.5)*3.7;
    const {point,right,forward}=circuitFrame(d);
    // Each lump straddles the polygon shore, not a guessed camera-relative point.
    const outward=shoreChordRadius(d,radii)-CIRCUIT_RADIUS+(random()-.5)*2;
    const width=2.3+random()*3, depth=1.5+random()*2.3, height=.7+random()*1.33;
    const a=(random()-.5)*1.1,c=Math.cos(a),s=Math.sin(a),baseMix=random();
    for(let k=0;k<unit.count;k++){
      const x=unit.getX(k),y=unit.getY(k),z=unit.getZ(k);
      const irregular=1+.13*Math.sin(7*x+3*y-5*z+3*baseMix);
      const along=(x*c-z*s)*width*irregular, across=-(x*s+z*c)*depth*irregular;
      const yr=.19+height*y*irregular;
      vertices[j]=point.x+forward[0]*along-right[0]*(outward+across);
      vertices[j+1]=yr;
      vertices[j+2]=point.z+forward[2]*along-right[2]*(outward+across);
      shade.copy(granite).lerp(ochre, .8*baseMix).lerp(wet, .78*(1-MathUtils.smoothstep(yr,-.1,.42)));
      shade.multiplyScalar(.95+.1*MathUtils.smoothstep(y,-.4,.75)).toArray(colors,j);
      j+=3;
    }
  }
  source.dispose();
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new BufferAttribute(vertices,3));
  geometry.setAttribute('color',new BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  const rocks=new Mesh(geometry,new MeshStandardMaterial({vertexColors:true,roughness:.96}));
  rocks.name='Harbor rocky waterfront rocks';
  return rocks;
}

/** Once per selected scene. The caller's land material, scene transform and road remain unchanged. */
export function prepareHarborRockyWaterfront(land:CircleGeometry){
  const radii=prepareCoast(land), rocks=makeRocks(radii);
  const positions=rocks.geometry.getAttribute('position');
  const color=rocks.geometry.getAttribute('color') as BufferAttribute;
  const firstArc=positions.count/ARCS.length;
  let stock: Float32Array | undefined, shaded: Float32Array | undefined;
  let detailed=false;
  function setRockFootTone(next: boolean) {
    if(next===detailed)return;
    if(!stock || !shaded){
      stock=(color.array as Float32Array).slice(0,firstArc*3);
      shaded=stock.slice();
      const slate=new Color('#27393f');
      for(let i=0;i<firstArc;i++){
        const height=positions.getY(i);
        const blend=.65*(1-MathUtils.smoothstep(height,-.12,.42));
        if(!blend)continue;
        const k=i*3;
        shaded[k]=MathUtils.lerp(stock[k]!,slate.r,blend);
        shaded[k+1]=MathUtils.lerp(stock[k+1]!,slate.g,blend);
        shaded[k+2]=MathUtils.lerp(stock[k+2]!,slate.b,blend);
      }
    }
    // Reuse the same GPU attribute; the second shore and dry upper faces stay as authored.
    (color.array as Float32Array).set(next?shaded:stock);
    color.clearUpdateRanges();
    color.addUpdateRange(0,firstArc*3);
    color.needsUpdate=true;
    detailed=next;
  }
  return {sea:makeSea(radii),rocks,setRockFootTone};
}
