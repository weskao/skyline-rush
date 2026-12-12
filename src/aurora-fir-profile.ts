import { ConeGeometry, type BufferGeometry, type MeshStandardMaterial } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { setAuroraFirGrain } from './aurora-fir-grain.ts';

const TIERS = [[-.42,.29,.97],[-.16,.33,.79],[.11,.39,.56]] as const;

export function spruceGeometry(snow: boolean, natural = false, detailed = false):BufferGeometry {
  const parts=TIERS.map(([base,height,radius],i)=>{
    const fraction=snow ? (natural ? [.48,.55,.60][i]! : .6) : 1;
    // The two wide skirts need the crease; the tiny top remains a single cone.
    const loft=natural&&detailed&&!snow&&i<2;
    const tier=new ConeGeometry(radius*fraction*(snow ? 1.03 : 1),height*fraction,7,loft ? 2 : 1);
    if(snow) tier.translate(0,.006,0);
    tier.translate(0,base+height*(1-fraction/2),0);
    if(!natural) return tier;
    const v=tier.attributes.position!;
    // Tilt each tip and break up the lower bough silhouette. Both the
    // needles and snow move along the same tier axis.
    for(let j=0;j<v.count;j++){
      const x=v.getX(j),y=v.getY(j),z=v.getZ(j),angle=Math.atan2(z,x);
      const skirt=1-.17*(.5+.5*Math.cos(3*angle+i*2.1))-.12*(.5+.5*Math.sin(angle+i));
      const lean=.10*(y+.5);
      const lower=Math.min(1,Math.hypot(x,z)/.20);
      // Push snow beyond alternating boughs, tuck it behind needles elsewhere.
      // Keep every face, instance position and terrain transform unchanged.
      const pocket=snow? .99+.18*Math.cos(2*angle+i*1.5)+.09*Math.sin(3*angle-i*2.31) : 1;
      // The heavier branch tips sag unevenly; keep the canopy envelope in x/z.
      const droop=detailed?lower*(.051+.026*Math.sin(3*angle+i*2.3)+.011*Math.cos(2*angle-i*.91)):0;
      // A shallow, uneven shoulder breaks up the straight needle cone.
      // The root ring, crown tip, snow mesh and instance footprint stay fixed.
      const knee=loft&&y>base+height*.31&&y<base+height*.69;
      const spread=knee ? 1.24+.13*Math.cos(3*angle+i*.89) : 1;
      const sag=knee ? .018*(1+Math.sin(angle*2+i)) : 0;
      v.setXYZ(j,x*skirt*pocket*spread+lean*Math.sin(i*2.1),y+.018*lower*Math.cos(2*angle+i)-droop-sag,
        z*skirt*pocket*spread+lean*Math.cos(i*2.1));
    }
    tier.computeVertexNormals();
    return tier;
  });
  const geometry=mergeGeometries(parts);
  geometry.computeBoundingBox();
  for(const part of parts) part.dispose();
  geometry.userData.naturalFir=natural;
  geometry.userData.detailedFir=natural&&detailed;
  return geometry;
}

type FirLayer={geometry:BufferGeometry;material:MeshStandardMaterial};

/** Replace the same two instance geometries only when switching look, not per frame. */
export function setAuroraFirProfile(needles:FirLayer,snow:FirLayer,natural:boolean,detailed=false):void {
  detailed=natural&&detailed;
  if(needles.geometry.userData.naturalFir===natural && needles.geometry.userData.detailedFir===detailed) return;
  needles.geometry.dispose();
  snow.geometry.dispose();
  needles.geometry=spruceGeometry(false,natural,detailed);
  snow.geometry=spruceGeometry(true,natural,detailed);
  needles.material.color.set(natural ? '#304842' : '#42665e');
  snow.material.color.set(natural ? '#bacbd5' : '#e1f0f1');
  setAuroraFirGrain(needles.material,detailed,false);
  setAuroraFirGrain(snow.material,detailed,true);
}
