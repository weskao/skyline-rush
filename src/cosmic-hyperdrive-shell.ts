import * as THREE from 'three';
import { trackFrame } from './track-paths.ts';

const PROFILE = [
  [-16.4,-.7],[-14.45,.24],[-14.45,1.12],[-16.3,4.3],[-16.3,20.7],[-13.3,23.5],
  [13.3,23.5],[16.3,20.7],[16.3,4.3],[14.45,1.12],[14.45,.24],[16.4,-.7],
] as const;
const WALL_SWATCH = [0x3a4051,0x596074,0x636980,0x474b63,0x515466,0x393d50,
  0x515466,0x474b63,0x636980,0x596074,0x3a4051].map(hex=>new THREE.Color(hex));
const CABLE = new THREE.Color('#737993'), STEEL = new THREE.Color('#45495f');
const LIGHT = new THREE.Color('#e1baff'), LAMP_LID = new THREE.Color('#75648d');
const CONSOLE = new THREE.Color('#f0bd79');
const GUIDE = new THREE.Color('#7466da');
const BOX = new THREE.BoxGeometry(1,1,1);

export function createCosmicHyperdriveMaterial():THREE.MeshStandardMaterial {
  const material=new THREE.MeshStandardMaterial({
    vertexColors:true,roughness:.64,metalness:.17,side:THREE.DoubleSide,
  });
  material.customProgramCacheKey=()=> 'cosmic-hyperdrive-opaque-v6';
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nvarying vec2 vCosmicPanel;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvCosmicPanel = uv;');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\nvarying vec2 vCosmicPanel;')
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        if(vCosmicPanel.x>.5){
          vec2 field=vCosmicPanel/vec2(7.5,3.1);
          vec2 aa=clamp(fwidth(field),vec2(.003),vec2(.45));
          float row=floor(field.y);
          field.x+=.5*mod(row,2.);
          vec2 at=abs(fract(field+.5)-.5);
          vec2 seam=1.-smoothstep(vec2(.009,.014),vec2(.019,.025)+aa,at);
          float fade=1.-smoothstep(.06,.25,max(aa.x,aa.y));
          float cosmicPanelJoint=max(seam.x,seam.y)*fade;
          float bolt=(1.-smoothstep(.019,.026+max(aa.x,aa.y),length(vec2(at.x-.054,at.y-.10))))*fade;
          float shade=fract(.127*floor(field.x)+.271*row);
          diffuseColor.rgb*=1.+fade*(shade-.5)*.13-.58*cosmicPanelJoint-.39*bolt;
        } else if(vCosmicPanel.x < -.5){
          // Dark joints on the sloping bays only. They are not light sources.
          float height=clamp((vCosmicPanel.y-1.12)/3.18,0.,1.);
          float field=(-vCosmicPanel.x-1.+.82*height)/6.;
          float aa=clamp(fwidth(field),.003,.22);
          float joint=abs(fract(field+.5)-.5);
          float cosmicLowerBayJoint=(1.-smoothstep(.017,.033+aa,joint))*(1.-smoothstep(.06,.19,aa));
          diffuseColor.rgb *= 1. - .66 * cosmicLowerBayJoint;
        }
      `)
      .replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
      float cosmicLamp = smoothstep(0.53,0.76,vColor.r) * smoothstep(0.63,0.9,vColor.b);
      totalEmissiveRadiance += cosmicLamp * vec3(0.50,0.25,0.83);
      float cosmicConsole = smoothstep(.56,.81,vColor.r)
        *smoothstep(.40,.62,vColor.r-vColor.b)*smoothstep(.23,.43,vColor.g);
      totalEmissiveRadiance += cosmicConsole*vec3(.42,.21,.075);
      float cosmicGuide = smoothstep(0.54,0.70,vColor.b) * (1.0-smoothstep(0.20,0.26,vColor.r));
      totalEmissiveRadiance += cosmicGuide * vec3(0.37,0.23,0.86);
      // Surface spill from the existing 24 m rib lamps. Only the detailed
      // panels have section UVs; the roof UV starts above this height band.
      if(vCosmicPanel.x>.5){
        float bay=abs(mod(vCosmicPanel.x-1.,24.)-12.);
        float lowerWall=1.-smoothstep(4.55,8.10,vCosmicPanel.y);
        float nearLamp=1.-smoothstep(.7,5.2,bay);
        float cosmicWallSpill=nearLamp*lowerWall;
        totalEmissiveRadiance += cosmicWallSpill * vec3(.064,.038,.112);
      }
      #endif
    `);
  };
  return material;
}

/** One opaque section batch: a true swept shell at the streaming boundaries, plus repeatable ribs. */
export function createCosmicHyperdriveShell(from:number,to:number,sectionFrom:number,sectionTo:number,
  material:THREE.MeshStandardMaterial,panelDetails=true,consoleDetails=false):THREE.Mesh {
  const xyz:number[]=[], rgb:number[]=[], indices:number[]=[], uv:number[]=[], primaryRibs:number[][]=[];
  type Frame=ReturnType<typeof trackFrame>;
  const point=(f:Frame,x:number,y:number,z:number,color:THREE.Color,u=0,v=0)=>{
    const at=xyz.length/3;
    xyz.push(f.point.x+f.right[0]*x+f.up[0]*y-f.forward[0]*z,
      f.point.y+f.right[1]*x+f.up[1]*y-f.forward[1]*z,
      f.point.z+f.right[2]*x+f.up[2]*y-f.forward[2]*z);
    rgb.push(color.r,color.g,color.b);
    uv.push(u,v);
    return at;
  };
  const addQuad=(a:number,b:number,c:number,d:number)=>indices.push(a,b,c,a,c,d);
  const paint=new THREE.Color();
  const rows=[from];
  for(let at=sectionFrom+(Math.floor((from-sectionFrom)/8)+1)*8;at<to;at+=8)rows.push(at);
  rows.push(to);
  for(let row=1;row<rows.length;row++){
    const a=trackFrame('cosmic',rows[row-1],true),b=trackFrame('cosmic',rows[row],true);
    const variation=.94+.07*Math.cos((rows[row-1]-sectionFrom)*.32);
    for(let col=0;col<PROFILE.length-1;col++){
      const [p,q]=[PROFILE[col],PROFILE[col+1]];
      paint.copy(WALL_SWATCH[col]).multiplyScalar(variation);
      // Paint the existing vertical deck trim, tinting its upper edge only.
      // The shared violet endpoints meet across chunks; the blue-dominant
      // channel ramps into narrow phosphor strips without another mesh.
      const pInk=col===9?GUIDE:col===1?WALL_SWATCH[col]:paint;
      const qInk=col===1?GUIDE:col===9?WALL_SWATCH[col]:paint;
      const pane=panelDetails&&(col===3||col===5||col===7);
      const lowerBay=panelDetails&&(col===2||col===8);
      const kind=pane?1:lowerBay?-1:0;
      const u0=kind*(rows[row-1]!-sectionFrom+1),u1=kind*(rows[row]!-sectionFrom+1);
      const v0=pane||lowerBay?(col===5?p[0]+22:p[1]):0,v1=pane||lowerBay?(col===5?q[0]+22:q[1]):0;
      addQuad(point(a,p[0],p[1],0,pInk,u0,v0),point(a,q[0],q[1],0,qInk,u0,v1),
        point(b,q[0],q[1],0,qInk,u1,v1),point(b,p[0],p[1],0,pInk,u1,v0));
    }
    for(const side of [-1,1]){
      addQuad(point(a,side*16.31,8.1,0,CABLE),point(a,side*15.96,8.43,0,CABLE),
        point(b,side*15.96,8.43,0,CABLE),point(b,side*16.31,8.1,0,CABLE));
      addQuad(point(a,side*16.31,8.49,0,STEEL),point(a,side*15.95,8.15,0,STEEL),
        point(b,side*15.95,8.15,0,STEEL),point(b,side*16.31,8.49,0,STEEL));
    }
  }

  const coords=BOX.attributes.position, topology=BOX.index!;
  function box(f:Frame,x:number,y:number,z:number,w:number,h:number,d:number,ink:THREE.Color,tilt=0){
    const start=xyz.length/3, cos=Math.cos(tilt), sin=Math.sin(tilt);
    for(let i=0;i<coords.count;i++){
      const px=coords.getX(i)*w,py=coords.getY(i)*h;
      point(f,x+px*cos-py*sin,y+px*sin+py*cos,z+coords.getZ(i)*d,ink);
    }
    for(let i=0;i<topology.count;i++)indices.push(start+topology.getX(i));
  }
  function rib(s:number) {
    const f=trackFrame('cosmic',s,true);
    if(s!==sectionFrom&&s!==sectionTo)primaryRibs.push([f.point.x,f.point.y,f.point.z]);
    const add=(x:number,y:number,z:number,w:number,h:number,d:number,ink:THREE.Color,tilt=0)=>box(f,x,y,z,w,h,d,ink,tilt);
    for(const side of [-1,1]){
      add(side*16.2,12.4,0,1.2,19.2,1.22,STEEL);
      if(consoleDetails){
        // Seat a warm console in the sloped lower wall without using another batch.
        add(side*14.87,2.42,0,1.55,1.16,3.2,LAMP_LID,-side*.47);
        add(side*14.10,2.77,0,.10,.57,2.55,CONSOLE,-side*.47);
        const x=side*15.58;
        addQuad(point(f,x,8.15,-.31,LIGHT),point(f,x,11.19,-.31,LIGHT),
          point(f,x,11.19,.31,LIGHT),point(f,x,8.15,.31,LIGHT));
      }else{
        add(side*14.22,2.37,0,.48,1.1,2.3,LAMP_LID);
        add(side*13.96,2.43,0,.09,.46,1.54,LIGHT);
      }
      add(side*9.8,21.45,0,3.92,.17,1.76,LAMP_LID);
      add(side*9.8,21.33,0,3.35,.11,1.34,LIGHT);
    }
    add(0,22.02,0,32.7,.95,1.66,STEEL);
  }
  const first=sectionFrom+12;
  for(let s=first+Math.max(0,Math.ceil((from-first)/24))*24;s<to;s+=24)rib(s);
  // Carry both side conduits into the open approach and exit decks.
  // Only the original end chunks own these sets; nothing crosses the lane.
  function portalTransition(station:number,sign:number){
    const at=(metres:number)=>{
      const blend=THREE.MathUtils.smoothstep(metres,0,18);
      return { f:trackFrame('cosmic',station+sign*metres,true), x:THREE.MathUtils.lerp(15.96,18.8,blend),
        y:THREE.MathUtils.lerp(8.43,1.85,blend) };
    };
    for(const side of [-1,1]){
      let previous=at(0);
      for(const distance of [6,12,18]){
        const next=at(distance);
        addQuad(point(previous.f,side*previous.x,previous.y,0,CABLE),
          point(previous.f,side*(previous.x+.43),previous.y-.32,0,CABLE),
          point(next.f,side*(next.x+.43),next.y-.32,0,CABLE),point(next.f,side*next.x,next.y,0,CABLE));
        addQuad(point(previous.f,side*previous.x,previous.y,0,STEEL),
          point(previous.f,side*previous.x,previous.y-.35,0,STEEL),
          point(next.f,side*next.x,next.y-.35,0,STEEL),point(next.f,side*next.x,next.y,0,STEEL));
        box(next.f,side*(next.x+.23),(next.y-.65)*.5,0,.68,next.y+.18,1.1,STEEL);
        box(next.f,side*(next.x+.23),-.12,0,1.25,.45,1.65,STEEL);
        previous=next;
      }
    }
  }
  if(from===sectionFrom){rib(sectionFrom);portalTransition(sectionFrom,-1);}
  if(to===sectionTo){rib(sectionTo);portalTransition(sectionTo,1);}
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  geometry.userData.primaryRibs=primaryRibs;
  geometry.computeVertexNormals();
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name='Cosmic curved hyperdrive shell';
  mesh.userData.ownGeometry=true;
  return mesh;
}
