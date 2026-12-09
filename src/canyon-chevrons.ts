import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ClassicRoad } from './classic-road-routes.ts';
import { CLASSIC_CURB } from './classic-road-render.ts';

const signStations = [5208,5244,5280,5975,6015,6055,6810,6850,6890];
const offset = CLASSIC_CURB.lateral + 3.4;

export function canyonChevronPlacements(route: ClassicRoad) {
  if (!route.elevation) return [];
  return signStations.flatMap(metres=>{
    const heading=route.heading(metres), change=route.heading(metres+45)-heading;
    const turn=Math.sign(Math.sin(change));
    if(Math.abs(change)<.045||!turn)return [];
    const [x,z]=route.point(metres,-turn*offset);
    return [{metres,x,y:route.elevation!(metres)+.75,z,turn,yaw:-heading}];
  });
}

function colorGeometry(geometry: THREE.BufferGeometry, hex: string) {
  const color=new THREE.Color(hex), count=geometry.getAttribute('position').count;
  const values=new Float32Array(count*3);
  for(let i=0;i<count;i++)values.set([color.r,color.g,color.b],i*3);
  geometry.setAttribute('color',new THREE.BufferAttribute(values,3));
  geometry.deleteAttribute('uv');
  return geometry;
}

export function createCanyonChevronGeometry(turn: number) {
  const box=(w:number,h:number,d:number,x:number,y:number,hex:string)=>
    colorGeometry(new THREE.BoxGeometry(w,h,d).translate(x,y,0),hex);
  // An anchored bracket reaches the concrete curb, not the driving surface.
  const parts=[
    box(3.54,.17,.24,turn*1.74,.11,'#5d5347'),
    box(.17,1.62,.17,0,.81,'#6e6150'),
    box(1.82,.88,.10,0,1.93,'#e3a935'),
  ];
  const glyph=new THREE.BufferGeometry();
  const tip=[[-.45,-.31],[-.10,-.31],[.46,0],[-.10,.31],[-.45,.31],[.07,0]];
  const indices=[0,1,5,1,2,5,2,3,5,3,4,5];
  glyph.setAttribute('position',new THREE.Float32BufferAttribute(tip.flatMap(([x,y])=>[x*turn,y+1.93,.052]),3));
  glyph.setIndex(turn>0?indices:indices.map((x,i)=>i%3===1?indices[i+1]!:i%3===2?indices[i-1]!:x));
  glyph.computeVertexNormals();
  parts.push(colorGeometry(glyph,'#28241b'));
  const plate=mergeGeometries(parts)!;
  parts.forEach(part=>part.dispose());
  return plate;
}

export function createCanyonChevrons(scene: THREE.Scene) {
  let routeInUse: ClassicRoad | undefined;
  let mesh: THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial> | undefined;
  function dispose() {
    if(mesh){mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();mesh=undefined;}
    routeInUse=undefined;
  }
  return {
    update(route: ClassicRoad, distance: number, origin: THREE.Vector3) {
      if(distance<4750||distance>7230){this.hide();return;}
      if(routeInUse!==route){
        dispose();
        const pieces=canyonChevronPlacements(route).map(s=>createCanyonChevronGeometry(s.turn).rotateY(s.yaw).translate(s.x,s.y,s.z));
        if(!pieces.length)return;
        const geometry=mergeGeometries(pieces)!;
        pieces.forEach(p=>p.dispose());
        mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.82}));
        mesh.name='Canyon outer-curve chevrons';
        scene.add(mesh);
        routeInUse=route;
      }
      if(mesh){mesh.visible=true;mesh.position.copy(origin);}
    },
    hide(){if(mesh)mesh.visible=false;},
    dispose,
  };
}
