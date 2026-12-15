import {BoxGeometry,BufferGeometry,Color,Float32BufferAttribute,Mesh,MeshStandardMaterial} from 'three';
import {circuitFrame} from './circuit-track.ts';

type Piece=readonly [name:string,along:number,outward:number,y:number,width:number,depth:number,height:number,hex:string];
type Info={name:string,anchor:number,first:number,count:number};
export const HARBOR_SERVICE_BERTHS=[{anchor:1083.8,span:18.8,neck:2.65,warm:false},{anchor:1516.7,span:21.4,neck:3.8,warm:true}] as const;

// The narrow shore access is measured between the existing rock footprints.
// The pier head runs along the current coast after the rocks end, not over them.
function pierPieces(span:number,neck:number,warm:boolean): Piece[] {
  const draw: Piece[]=[
    ['access gangway',0,28.75,.51,neck,11.0,.58,'#827a68'],
    ['shore access footing',0,23.8,.03,neck*.88,1.0,.68,'#68665b'],
    ['berth platform',0,40.2,.56,span,14.5,.65,warm?'#777362':'#737769'],
    ['timber berth fender',0,47.45,.28,span-1.65,.42,1.58,'#554a40'],
  ];
  for(const side of [-1,1]){
    for(const out of [34.74,45.60])
      draw.push(['concrete support pile',side*(span*.32),out,-.67,.82,.88,2.12,'#585950']);
    draw.push(['iron mooring bollard',side*(span*.38),46.2,1.18,.46,.50,.61,'#4f524c']);
  }
  // Working waterfront silhouette: a backed quay-side service shed, not a
  // trackside billboard or another competing lighthouse. Both foundations sit
  // flat on the existing berth slab, *seaward* of the measured rock envelopes.
  const aw=warm?4.1:3.65, shedAlong=warm?-.3:1.9, shedOut=40;
  const width=warm?12.4:9.6, depth=warm?6.7:5.6;
  draw.push(
    ['basalt shed sill',shedAlong,shedOut,1.07,width+.35,depth+.31,.37,'#636050'],
    ['harbor service shed',shedAlong,shedOut,1.255+aw/2,width,depth,aw,warm?'#927867':'#8d7869'],
    ['standing-seam shed roof',shedAlong,shedOut,1.255+aw+.23,width+.54,depth+.42,.46,'#4a5857'],
    ['sea-facing roof ridge',shedAlong,shedOut+.45,1.255+aw+.58,width+.30,depth*.66,.24,'#566260'],
    ['shore-facing loading door',shedAlong-.7,shedOut-depth/2-.051,2.91,2.55,.105,3.23,'#595850'],
    ['shore-facing clerestory',shedAlong+.22,shedOut-depth/2-.06,1.255+aw-.65,width*.66,.12,.53,'#4a5553'],
    ['amber lintel',shedAlong-.7,shedOut-depth/2-.11,4.34,2.69,.135,.15,'#ab8262']
  );
  if(!warm){
    draw.push(['quay signal foot',-6.8,44.2,1.13,1.24,1.24,.49,'#504d46'],
      ['harbor signal mast',-6.8,44.2,4.47,.53,.53,6.25,'#4e5752'],
      ['harbor signal housing',-6.8,44.2,7.71,.92,.87,.48,'#aa835a']);
  }
  return draw;
}

export function showHarborServiceBerths(distance:number, quality:string){
  // The full static circuit rebases its own origin; standard frustum culling
  // decides submission. Odometer windows would pop the sheds into clear view.
  return quality!=='low'&&Number.isFinite(distance);
}

/** One solid draw for both working docks, rooted outside the existing 24 m road. */
export function createHarborServiceBerths(){
  const xyz:number[]=[], rgb:number[]=[], normals:number[]=[], index:number[]=[], info:Info[]=[];
  const box=new BoxGeometry(1,1,1), verts=box.attributes.position, axes=box.attributes.normal;
  const swatch=new Color();
  for(const {anchor,span,neck,warm} of HARBOR_SERVICE_BERTHS){
    const {point,forward,right}=circuitFrame(anchor);
    for(const [name,along,outward,y,width,depth,height,hex] of pierPieces(span,neck,warm)){
      const first=xyz.length/3;
      swatch.set(hex);
      // Keep the original eave and the two existing boxes. The tapered upper
      // box edge leaves a narrow flat crest for the standing-seam ridge cap.
      const gable=name==='standing-seam shed roof', ridge=name==='sea-facing roof ridge';
      const rise=warm?1.50:.90, crest=warm?.24:.20, slope=(depth-crest)/2, slopeLength=Math.hypot(rise,slope);
      const pileLift=warm&&name==='concrete support pile'&&outward===45.60?1.60:0;
      for(let i=0;i<verts.count;i++){
        const vy=verts.getY(i), upper=vy>0, a=along+verts.getX(i)*width;
        const o=ridge?-40+verts.getZ(i)*(warm?.30:.28):-outward+verts.getZ(i)*(gable&&upper?crest:depth);
        const h=ridge?(warm?6.8975:5.8475)+vy*.11:gable?y-height/2+(upper?rise:0):y+vy*height+(upper?pileLift:0);
        const nx=axes.getX(i), side=axes.getZ(i);
        const ny=gable&&side?slope/slopeLength:axes.getY(i), nz=gable&&side?side*rise/slopeLength:side;
        xyz.push(point.x+forward[0]*a+right[0]*o,h,point.z+forward[2]*a+right[2]*o);
        normals.push(forward[0]*nx+right[0]*nz,ny,forward[2]*nx+right[2]*nz);
        const tint=ny>0?1:ny<0?.71:.87+(.04*nx+.03*nz);
        rgb.push(swatch.r*tint,swatch.g*tint,swatch.b*tint);
      }
      for(const i of box.index!.array)index.push(first+i);
      info.push({name,anchor,first,count:verts.count});
    }
  }
  box.dispose();
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(xyz,3));
  geometry.setAttribute('normal',new Float32BufferAttribute(normals,3));
  geometry.setAttribute('color',new Float32BufferAttribute(rgb,3));
  geometry.setIndex(index);geometry.computeBoundingSphere();
  const mesh=new Mesh(geometry,new MeshStandardMaterial({vertexColors:true,roughness:.91}));
  mesh.name='Harbor service berth silhouettes';
  mesh.userData.wharfParts=info;
  return mesh;
}
