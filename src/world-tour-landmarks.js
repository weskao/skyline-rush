import { shadeTaipeiOfficeArcade } from './taipei-office-arcade.ts';
import { createTaipeiGateUplight } from './taipei-gate-uplight.ts';
import { coastalNaturalSeaArch } from './coastal-sea-arch.ts';
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { taipeiGateMortar } from './taipei-gate-mortar.ts';
import { animateOfficeFlag, officeFlag } from './taipei-office-flag.ts';
import { finishTaipeiTemple, taipeiTemplePaperUv, taipeiTempleRoofUv } from './taipei-temple-finish.ts';

// Authored low-poly landmark silhouettes. Geometry is created only when a track
// changes; the five World Tour courses reuse these construction primitives.
// Architectural references: Taipei Presidential Office red brick/white banding
// and 60 m central tower; Qing-era North Gate roof; Tokyo's orange-white lattice.
const box = new THREE.BoxGeometry(1, 1, 1);
const cylinder = new THREE.CylinderGeometry(1, 1, 1, 12);
const sphere = new THREE.SphereGeometry(1, 18, 12);
const cone = new THREE.ConeGeometry(1, 1, 12);
const lighthouseTower = new THREE.CylinderGeometry(5,8,54,18);
const torus = new THREE.TorusGeometry(1, .1, 8, 48);

// Shared swept tile shell for both Taipei temple tiers. The corner lift
// grows toward the corners and the steep ridge flattens into the eaves.
const templeRoof = (() => {
  const x = [-1,-.87,-.68,-.38,0,.38,.68,.87,1];
  const z = [-1,-.76,-.43,0,.43,.76,1], rise = [0,.07,.42,1,.42,.07,0];
  const vertices = [], triangles = [];
  for (let j=0;j<z.length;j++) for (const u of x) {
    const tip = Math.max(0,(Math.abs(u)-.68)/.32);
    vertices.push(u,rise[j]+tip*tip*(.32+.2*Math.abs(z[j])),z[j]);
  }
  for(let j=0;j<z.length-1;j++)for(let i=0;i<x.length-1;i++){
    const a=j*x.length+i,b=a+1,c=a+x.length,d=c+1;
    triangles.push(a,c,b,b,c,d);
  }
  // Close the underside so the low chase camera sees the eaves as solid
  // tiles. The lower surface follows the same curvature as the cap.
  const start=vertices.length/3, topFace=triangles.length;
  for(let i=0;i<start*3;i+=3)vertices.push(vertices[i],vertices[i+1]-.15,vertices[i+2]);
  for(let i=0;i<topFace;i+=3)triangles.push(start+triangles[i+2],start+triangles[i+1],start+triangles[i]);
  const ring=[...x.map((_,i)=>i),...z.slice(1).map((_,j)=>(j+2)*x.length-1),
    ...x.slice(1).map((_,i)=>z.length*x.length-2-i),
    ...z.slice(2).map((_,j)=>(z.length-j-2)*x.length)];
  ring.forEach((a,i)=>{
    const b=ring[(i+1)%ring.length];
    triangles.push(a,b,start+a,b,start+b,start+a);
  });
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.setIndex(triangles);geometry.computeVertexNormals();
  return taipeiTempleRoofUv(geometry);
})();

// Reuse one thin sandstone arch for the ground-floor arcade and deep portico.
const officeArch = (() => {
  const outline = new THREE.Shape();
  for (const [radius, back] of [[1,false],[.73,true]]) {
    for (let i=0;i<=8;i++) {
      const a = (back ? 8-i : i)*Math.PI/8;
      const x = radius*Math.cos(a), y = radius*Math.sin(a);
      if (i===0&&!back) outline.moveTo(x,y); else outline.lineTo(x,y);
    }
  }
  outline.closePath();
  const geometry = new THREE.ExtrudeGeometry(outline,{depth:1,bevelEnabled:false}).translate(0,0,-.5);
  // Match the existing indexed limestone primitives so this trims into their batch.
  geometry.clearGroups();
  const indexed = mergeVertices(geometry);
  geometry.dispose();
  return indexed;
})();

const templeLantern = taipeiTemplePaperUv(new THREE.LatheGeometry(
  [[0,-1],[.61,-.92],[1,-.33],[1,.33],[.61,.92],[0,1]].map(p=>new THREE.Vector2(...p)), 8));

export function makeLandmark(kind, palette = {}) {
  const root = new THREE.Group();
  root.name = `World Tour landmark: ${kind}`;
  const mats = Object.fromEntries(Object.entries({
    stone: '#d9d0ba', brick: '#aa503b', trim: '#eee4cf', roof: '#326169',
    dark: '#26314b', gold: '#fbc868', neon: palette.accent || '#6ff5ff',
    red: '#e84933', white: '#f7f0e8', water: '#488ba6', green: '#275e45',
    purple: '#9877ef', windows: '#9fe1f5',
  }).map(([id,color])=>[id,new THREE.MeshStandardMaterial({
    color, roughness:id==='neon'||id==='windows'?.32:.73,
    metalness:id==='neon'||id==='windows'?.35:.05,
    emissive:id==='neon'||id==='windows'?color:'#000000',
    emissiveIntensity:id==='neon'?.65:id==='windows'?.26:0,
  })]));
  const mat=id=>mats[id]||mats.stone;
  function add(geo,material,x,y,z,sx=1,sy=1,sz=1){
    const mesh=new THREE.Mesh(geo,mat(material));
    mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);
    root.add(mesh);return mesh;
  }
  const beam=(a,b,width=1,material='trim')=>{
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b);
    const segment=add(cylinder,material,...start.clone().add(end).multiplyScalar(.5).toArray(),width,start.distanceTo(end),width);
    segment.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),end.sub(start).normalize());
    return segment;
  };
  const block=(x,y,z,w,h,d,material='stone')=>add(box,material,x,y,z,w,h,d);
  const atlasPart=(name, ...args)=>{const mesh=block(...args);mesh.name='atlas-'+name;return mesh;};
  const spire=(x,y,z,r,h,material='roof')=>add(cone,material,x,y,z,r,h,r);
  const orb=(x,y,z,r,material='gold')=>add(sphere,material,x,y,z,r,r,r);
  const column=(x,y,z,r,h,material='stone')=>add(cylinder,material,x,y,z,r,h,r);
  const roof=(y,w,d,material='roof')=>{
    block(0,y,0,w,2,d,material);
    // Raised, swept Chinese roof edges to make the silhouette legible.
    for(const sign of [-1,1]){
      const ridge=beam([sign*w*.49,y+2,-d*.52],[0,y+5,0],.85,material);
      beam([sign*w*.5,y+2,d*.52],[0,y+5,0],.85,material);
      column(sign*w*.49,y+2,0,1,2,'gold');
    }
  };
  if(kind==='office'){
    // Taipei Presidential Office: five-storey symmetrical red-brick wings,
    // continuous off-white horizontal bands, corner pavilions, 60 m tower.
    block(0,19,0,114,22,21,'brick');
    for(const x of [-54,54])block(x,21.8,0,18,28.4,24,'brick');
    for(const y of [10,16,22,27,30])block(0,y,11.2,116,.9,1.3,'trim');
    for(const side of [-1,1]){
      // Recessed lower façade, with a real covered span between the front
      // piers and back wall. The two pavilion returns continue at right angles.
      block(side*34,3.9,-2.6,54,7.8,12,'brick');
      block(side*59.6,3.8,5.6,2.1,7.6,11.4,'stone');
      block(side*32.4,.45,6.9,48.5,.9,12,'stone');
      block(side*31.7,8.2,11.35,49,1.1,5.1,'trim');
      for (const u of [15,25,35,45]){
        const x=side*u;
        add(officeArch,'trim',x,4.55,12.5,4.52,2.9,1.32).name='taipei-office-wing-arch';
        for (const pi of [-1,1]){
          block(x+pi*3.6,2.35,12.7,1.15,4.45,1.8,'stone');
          block(x+pi*3.6,.89,12.8,1.62,.66,2.1,'trim');
        }
        block(x,2.96,3.47,3.0,4.15,.22,'dark');
      }
    }
    for(let x=-50;x<=50;x+=10){
      if(Math.abs(x)<11)continue;
      for(const y of [7,13,19,25]){
        block(x,y,11.7,4,4,.7,'trim');
        block(x,y,12.13,2.9,3.1,.18,'dark');
        block(x,y+2.2,11.8,4.8,.45,.8,'trim');
      }
    }
    for(const x of [-54,54])for(const y of [35,38]){
      block(x,y,0,21,.9,25,'trim');
    }
    block(0,36,0,19,52,21,'brick'); // total 62 m centre tower
    block(0,4.8,-4.1,18.9,9.6,12.5,'brick');
    for(const y of [34,43,52,59])block(0,y,11.4,21,.8,2,'trim');
    for(const y of [37,47,56])for(const x of [-5,0,5])block(x,y,11.8,2.5,4,.8,'trim');
    block(0,64,0,15,5,15,'trim');
    block(0,67,0,12,3,12,'roof');
    add(officeFlag.pole,'trim',0,0,0).name='taipei-office-flagpole';
    add(officeFlag.field,'brick',0,0,0).name='taipei-office-flag-field';
    add(officeFlag.canton,'dark',0,0,0).name='taipei-office-flag-canton';
    add(officeFlag.sun,'trim',0,0,0).name='taipei-office-flag-sun';
    root.userData.officeFlagTime=animateOfficeFlag([mats.brick,mats.dark,mats.trim]);
    root.userData.officeArcadeStrength=shadeTaipeiOfficeArcade(mats.dark);
    // The central door sits behind carved voussoirs, deep porch walls and low stair treads.
    block(0,5,2.33,6.2,8.4,.52,'dark');
    add(officeArch,'trim',0,6.8,12.8,8.3,4.22,2.2);
    for(const x of [-6.2,6.2]){
      column(x,3.86,12.8,.96,6.35,'trim');
      block(x,1.05,12.8,2.3,.7,2.3,'stone');
    }
    block(0,11.2,10.1,17.6,1.2,7.5,'trim');
    for(let i=0;i<3;i++)block(0,.15+i*.17,13.5-i*.81,16-i*.75,.29+i*.28,.9,'stone');
    for(const x of [-43,-31,31,43])atlasPart('parapet',x,30.64,10.7,9,.42,1.15,'trim');
  }else if(kind==='gate'){
    // Cheng'en Gate: the street-side arch is open into a deep chamber.
    // Its inward steps and swept roof reuse the Taipei masonry and tile kits.
    mats.stone.color.set('#948a7f');
    mats.dark.color.set('#52483e');
    mats.roof.color.set('#985039');
    for(const x of [-15,15])block(x,9,0,16,18,15,'stone');
    for(const x of [-22,22])block(x,17,0,3,8,19,'stone');
    block(0,19.3,0,46,4,18,'stone');
    block(0,8,-7.1,14.2,16,1.6,'dark');
    add(officeArch,'stone',0,7.7,.1,10.15,10.15,14.45).name='taipei-gate-portal';
    for(let i=0;i<3;i++){
      block(0,.16+i*.18,12.45-i*1.4,18-i*.85,.32+i*.36,1.55,'stone').name='taipei-gate-step';
    }
    block(0,21.1,7.55,38,1.1,2.1,'stone');
    add(taipeiGateMortar,'dark',0,0,0).name='atlas-masonry';
    root.userData.gateUplight=createTaipeiGateUplight(mats.stone,mats.dark,mats.roof);

    block(0,27.7,-1.17,37,13.2,13.6,'brick');
    for(const x of [-16.2,-7,7,16.2])block(x,27.6,6,4.5,12.8,3.9,'brick');
    block(0,22.9,6,37,3.1,3.9,'brick');
    block(0,32.3,6,37,3.1,3.9,'brick');
    for(const x of [-11.2,11.2]){
      block(x,27.4,6.62,3.3,4.1,.52,'dark');
      block(x,25.25,7.22,4.0,.44,.78,'red');
    }
    const round=column(0,28.12,7.36,1.61,.54,'dark');
    round.rotation.x=Math.PI/2;

    for(const [y,wide,rise,deep] of [[33.85,24,6.45,12.8],[40,16.8,4.5,9.5]]){
      add(templeRoof,'roof',0,y,0,wide,rise,deep).name='taipei-gate-roof';
      block(0,y+rise+.12,0,wide*1.57,.50,.77,'gold');
      for(const side of [-1,1])beam([side*wide*.65,y+rise,0],[side*wide*.92,y+rise+.84,0],.42,'gold');
    }
    for(const x of [-18,-12,-6,0,6,12,18])block(x,34.04,11.8,1.22,.66,.76,'gold');
  }else if(kind==='temple'){
    root.userData.templeLanternTime=finishTaipeiTemple(mats.roof,mats.red);
    // Set the sanctuary back behind a real shadow porch instead of pasting
    // a door onto a solid cube. +Z points to the street after landmark pose.
    block(0,10,-5,38,20,11,'brick');
    for(const x of [-16.9,16.9])block(x,10,3.5,4.2,20,10,'brick');
    block(0,1.05,1,41,2.1,29,'dark');
    for(let i=0;i<3;i++)block(0,.22+i*.31,16.89-i*.95,15,.43+i*.62,1.15,'dark');
    for(const x of [-15,-5,5,15])column(x,10.2,12.2,1.1,16.2,'red');
    block(0,6.4,.63,8,9,.18,'dark');
    for(const x of [-9,9])block(x,9,.66,2.8,5.7,.3,'gold');
    block(0,19,11,36,2.2,4,'brick');
    block(0,16.2,8,7.8,1.6,1.3,'dark');
    block(0,16.35,8.69,5.4,.38,.2,'gold');
    block(0,24.6,0,29,6.6,16,'brick');
    for (const [y,w,h,d] of [[20.4,25,7.2,16],[27.9,16,6,10.5]]) {
      add(templeRoof,'roof',0,y,0,w,h,d).name='taipei-swept-eave';
      block(0,y+h+.11,0,w*1.55,.48,.8,'gold');
      for(const side of [-1,1])
        beam([side*w*.69,y+h,0],[side*w*.96,y+h+.78,0],.32,'gold');
    }
    for(const x of [-18,-12,-6,6,12,18])atlasPart('eaves',x,20.3,13.7,1.4,.9,.76,'gold');
    for(const x of [-15,-7.5,7.5,15]){
      add(templeLantern,'red',x,15.1,14.3,1.3,1.1,1.3).name='taipei-temple-paper-lantern';
      block(x,13.7,14.3,.22,.72,.22,'gold');
    }
  }else if(kind==='tower'){
    // Tokyo Tower: distinctly tapered orange/white four-legged
    // open lattice with two observation decks and a long antenna.
    for(const x of [-13,13])for(const z of [-13,13]){
      beam([x,0,z],[x*.22,86,z*.22],2.3,'red');
    }
    for(let y=9;y<=82;y+=10){
      const width=13-(y/86)*10;
      const color=Math.floor(y/10)%2?'white':'red';
      for(const z of [-width,width])beam([-width,y,z],[width,y,z],.75,color);
      for(const x of [-width,width])beam([x,y,-width],[x,y,width],.75,color);
      beam([-width,y,-width],[width,y+6,width],.38,color);
      beam([width,y,-width],[-width,y+6,width],.38,color);
    }
    block(0,54,0,21,7,21,'trim');
    block(0,75,0,13,5,13,'red');
    column(0,102,0,1.5,48,'white');
    spire(0,128,0,2,12,'red');
    for(const y of [90,103,116])block(0,y,0,4,3,4,'red');
  }else if(kind==='crossing'){
    // Shibuya's large commercial facades, animated billboards live
    // in the main road decals so they remain aligned to the drive path.
    for(const x of [-29,29]){
      block(x,27,0,19,54,23,'dark');
      for(let y=11;y<=45;y+=8)block(x,y,12.1,14,4,.4,'neon');
      block(x,40,12.4,13,11,.5,'windows');
    }
    block(0,44,-17,25,22,16,'dark');
    block(0,44,-8.6,18,9,.2,'neon');
  }else if(kind==='railway'){
    // Viaduct and elevated passing train, kept clear of the road.
    for(const x of [-42,-21,0,21,42])column(x,10,0,1.8,20,'stone');
    block(0,21,0,100,2,14,'dark');
    for(const z of [-4,4])block(0,23,z,100,.4,.45,'silver');
    block(0,29,0,83,12,10,'white');
    block(0,36,0,83,2,10,'red');
    for(let x=-37;x<=37;x+=8)block(x,31,5.15,4,4,.28,'windows');
  }else if(kind==='tunnel'){
    // Natural rock opening with a high masonry portal.
    for(const x of [-22,22])block(x,13,0,20,26,20,'stone');
    block(0,26,0,58,12,23,'stone');
    for(let i=0;i<11;i++){
      const a=Math.PI*i/10;
      orb(Math.cos(a)*22,12+Math.sin(a)*19,12,4.7,'dark');
    }
    block(0,32,12,33,2,2,'gold');
    for(const x of [-28,-24,24,28])for(const y of [10,17,24])atlasPart('portal',x,y,10.13,3.1,.24,.38,'dark');
  }else if(kind==='mountain'){
    mats.stone.color.set('#67727a'); mats.white.color.set('#d5e1e7');
    for(const [x,z,r,h] of [[0,0,55,124],[-70,-22,40,102],[65,24,48,118]]){
      // Landmark yaw turns local z across the road, where the original broad
      // cone skirt pinched the snow-chute camera. Keep the skyline width.
      add(cone,'stone',x,h/2,z*.52,r,h,r*.52);
      add(cone,'white',x,h-12,z*.52,r*.3,25,r*.156);
    }
  }else if(kind==='lighthouse'){
    // White masonry tower and linked keeper quarters, as in the cape reference.
    // Build inside the landmark's five existing opaque material groups.
    add(lighthouseTower,'white',0,29,0);
    block(15.5,.65,0,56,3,25.6,'dark');
    block(0,2.25,0,17,.6,17,'white');
    for(const [z,h] of [[13.2,1.65],[14.2,1.1],[15.2,.55]])
      block(0,h*.5,z,4.4,h,1.07,'dark');
    block(0,4.6,7.8,2.7,4.9,.6,'dark');
    for(const [y,z] of [[12,7.55],[25,6.75],[41,5.92]])
      block(0,y,z,.9,2.1,.54,'dark');
    atlasPart('keeper-house',23,7.45,-1.3,25,10.6,15.7,'white');
    block(9,4.3,-1.4,9,5.2,10,'white');
    block(9,7.1,-1.4,9.2,.5,10.2,'dark');
    for(const side of [-1,1]){
      const roofPanel=block(23,14.6,-1.3+side*4.4,26,.55,10.2,'dark');
      roofPanel.rotation.x=side*.47;
    }
    for(const x of [13.8,27.6,32.5])block(x,8.5,6.6,2,3.2,.25,'dark');
    block(20.5,5.4,6.62,3.1,5.7,.29,'dark');
    for(const x of [17,30])block(x,16,-2.4,1.4,4,1.4,'dark');
    column(0,56.4,0,9.2,1.25,'dark');
    column(0,57.2,0,5.45,.55,'red');
    for(let i=0;i<12;i++){
      const angle=i*Math.PI/6, x=Math.cos(angle)*8.5,z=Math.sin(angle)*8.5;
      atlasPart('balcony',x,57.85,z,.19,1.85,.19,'dark');
      const mid=angle+Math.PI/12, rail=block(Math.cos(mid)*8.21,58.72,Math.sin(mid)*8.21,4.42,.24,.24,'dark');
      rail.rotation.y=Math.PI/2-mid;
    }
    mats.windows.color.set('#f6d09c'); mats.windows.emissive.set('#f1ad61');
    for(let i=0;i<8;i++){
      const angle=i*Math.PI/4;
      const pane=block(Math.cos(angle)*4.15,61.18,Math.sin(angle)*4.15,3.44,5.65,.22,'windows');
      pane.rotation.y=Math.PI/2-angle;
      const corner=angle+Math.PI/8;
      block(Math.cos(corner)*4.52,61.2,Math.sin(corner)*4.52,.27,5.92,.27,'dark');
    }
    column(0,64.22,0,5.25,.58,'gold');
    spire(0,66.95,0,6.1,5.1,'red');
    column(0,69.68,0,.22,1.6,'dark');
  }else if(kind==='bridge'){
    // Two pylons, catenary-inspired cable segments and side stays.
    for(const x of [-34,34])block(x,39,0,5,78,8,'stone');
    for(let n=-7;n<=7;n++){
      const x=n*8;
      beam([x,4,0],[x,54+0.038*x*x,0],.55,'trim');
    }
    for(let i=-12;i<12;i++){
      const x=i*5;const y=60+0.026*x*x;
      beam([x,y,0],[x+5,60+0.026*(x+5)**2,0],1.1,'red');
    }
    block(0,5,0,130,3,14,'dark');
  }else if(kind==='coastal-sea-arch'){
    mats.stone.vertexColors=true;
    mats.stone.color.set('#ffffff');
    const arch=add(coastalNaturalSeaArch(),'stone',0,0,0);
    arch.name='Coastal natural sea arch';
    arch.userData.ownGeometry=true;
  }else if(kind==='arch'){
    for(const x of [-28,28])spire(x,28,0,26,56,'stone');
    for(let i=0;i<13;i++){
      const angle=Math.PI*i/12;
      orb(Math.cos(angle)*32,20+Math.sin(angle)*29,0,8,'stone');
    }
  }else if(kind==='planet'){
    orb(0,62,0,43,'purple');
    const rings=add(torus,'gold',0,62,0,56,56,56);
    rings.rotation.set(.65,.38,.23);
    const secondary=add(torus,'neon',0,62,0,52,52,52);secondary.rotation.set(.67,.34,.25);
    orb(-17,77,35,5,'windows');
    orb(62,45,-33,8,'white');
    orb(-74,61,-55,3,'purple');
    orb(42,21,76,5,'windows');
  }else if(kind==='cosmic-gate'){
    // Matching arrival/departure guide faces bolt to an opaque central frame.
    // The entire assembly remains on the outboard service gantry, not the racing line.
    add(torus,'dark',0,26.2,0,25,25,24).name='cosmic-flight-guide-backing';
    for(const z of [-3.45,3.45]){
      add(torus,'neon',0,26.2,z,23.65,23.65,3.1).name='cosmic-flight-guide-ring';
      for(const side of [-1,1]){
        const brace=beam([side*26,1.4,z*1.88],[side*18.1,31,z],2.1,'dark');
        brace.name='cosmic-flight-gate-back-brace';
        block(side*17.4,18.4,z*1.05,2.9,5.3,.65,'purple');
      }
    }
    for(const x of [-24,24]){
      block(x,1.7,0,12,4.9,17.6,'dark');
      block(x,3.62,0,10,.7,17,'purple');
    }
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4, x=Math.cos(a)*24.8, y=26.2+Math.sin(a)*24.8;
      const socket=atlasPart('rib',x,y,0,4.5,2.0,8,'dark');
      socket.rotation.z=a;
      for(const z of [-4.12,4.12]){
        const panel=block(x,y,z,2.6,.72,.26,i%2?'purple':'gold');
        panel.rotation.z=a;
      }
    }
    for(const x of [-26,26])for(const z of [-7.6,7.6])
      block(x,3.55,z,1.9,.28,1.18,'gold');
    spire(0,50.1,0,5.0,7.2,'purple');
  }
  // Non-copyrighted authored model primitives; no scraped photographs.
  root.userData.landmarkKind=kind;
  return root;
}


export function updateWorldTourHeroVisibility(officeAndLandmarks, distance, currentTime, holdMotion, detailedTokyo, referencePlanet) {
  for(const hero of officeAndLandmarks.children){
    const {kind,at}=hero.userData.entry;
    hero.visible=!detailedTokyo&&!(referencePlanet&&kind==='planet')&&Math.abs(distance-at)<1900;
    if(hero.visible&&kind==='office')hero.userData.officeFlagTime.value=holdMotion?0:currentTime;
    if(hero.visible&&kind==='temple')hero.userData.templeLanternTime.value=holdMotion?0:currentTime;
  }
}
