import * as THREE from 'three';

const PROFILE = [[210,0],[160,20],[120,70],[78,116],[50,103],[37,62],[25,40]] as const;
const SEGMENTS = 56;
const DARK_BASALT = ['#201e26','#34292a','#30282d','#392c2d','#4a2d2a','#3d2525','#221923'];
const COOLED_LAVA = ['#29262c','#483334','#513835','#584039','#694236','#5e3830','#382622'];

export function createVolcanicCraterWall(layered: boolean, fallback: THREE.Material): THREE.Mesh {
  const surface = new THREE.LatheGeometry(PROFILE.map(([r,y])=>new THREE.Vector2(r,y)),SEGMENTS);
  if (!layered) return new THREE.Mesh(surface,fallback);
  const pos = surface.getAttribute('position'), colors = new Float32Array(pos.count*3);
  const charcoal = DARK_BASALT.map(hex=>new THREE.Color(hex));
  const cinder = COOLED_LAVA.map(hex=>new THREE.Color(hex));
  const swatch = new THREE.Color();
  for (let segment=0;segment<=SEGMENTS;segment++){
    const angle = (segment % SEGMENTS) / SEGMENTS * Math.PI*2;
    const irregular = .5 + .20*Math.sin(angle*3+.4) + .18*Math.cos(angle*5-1.2) + .11*Math.sin(angle*9);
    const channel = THREE.MathUtils.smoothstep(irregular,.25,.84);
    for(let ring=0;ring<PROFILE.length;ring++){
      const i=segment*PROFILE.length+ring,[radius,y]=PROFILE[ring];
      // Keep the route-facing footprint and the magma pool unchanged. Only
      // elevated bands can retreat inward and settle below the old rim.
      if(ring>0&&ring<6){
        const rim=(ring===3?1:ring===4?.84:ring===2?.56:.23);
        const r=radius*(1-rim*(.022+.105*channel));
        pos.setXYZ(i,Math.sin(angle)*r,y-rim*(2+29*channel),Math.cos(angle)*r);
      }
      const grain=.47+.22*Math.sin(angle*12+ring*.85)+.16*Math.cos(angle*6-.5*ring);
      swatch.copy(charcoal[ring]).lerp(cinder[ring],grain).toArray(colors,i*3);
    }
  }
  surface.setAttribute('color',new THREE.BufferAttribute(colors,3));
  surface.computeVertexNormals();
  return new THREE.Mesh(surface,new THREE.MeshStandardMaterial({
    vertexColors:true,roughness:.94,side:THREE.DoubleSide,flatShading:true,
  }));
}
