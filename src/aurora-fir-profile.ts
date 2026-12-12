import { ConeGeometry, type BufferGeometry, type MeshStandardMaterial } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { setAuroraFirGrain } from './aurora-fir-grain.ts';

const TIERS = [[-.42,.29,.97],[-.16,.33,.79],[.11,.39,.56]] as const;

export function spruceGeometry(snow: boolean, natural = false, detailed = false):BufferGeometry {
  const parts=TIERS.map(([base,height,radius],i)=>{
    const fraction=snow ? (natural ? [.48,.55,.60][i]! : .6) : 1;
    const tier=new ConeGeometry(radius*fraction*(snow ? 1.03 : 1),height*fraction,7);
    if(snow) tier.translate(0,.006,0);
    tier.translate(0,base+height*(1-fraction/2),0);
    if(!natural) return tier;
    const v=tier.attributes.position!;
    // Preserve the old mesh budget. Tilt each tip and break up the lower bough
    // silhouette; both the needles and snow move along the same tier axis.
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
      v.setXYZ(j,x*skirt*pocket+lean*Math.sin(i*2.1),y+.018*lower*Math.cos(2*angle+i)-droop,
        z*skirt*pocket+lean*Math.cos(i*2.1));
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
