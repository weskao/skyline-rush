import * as THREE from 'three';
import { SCENERY_CHUNK_METRES } from './world-tour-scenery.js';
import { TOKYO_RAIL, TOKYO_TRAIN } from './tokyo-layout.ts'; import { TUNNEL_CEILING } from './game.js';
import { createTokyoConcrete } from './tokyo-concrete.ts';
import { addTaipeiCivicWall } from './taipei-civic-wall.ts';
import { addCoastalPergolaConcrete } from './coastal-pergola-concrete.ts';
import { createCosmicHyperdriveMaterial,createCosmicHyperdriveShell } from './cosmic-hyperdrive-shell.ts';

export const TUNNEL_CHARACTER=Object.freeze({
  taipei: {type:'civic-arcade',lit:'#a99c81',walls:'#716e66',spacing:54},
  tokyo: {type:'rail-underpass',lit:'#807b9d',walls:'#343c52',spacing:42},
  alpine: {type:'rock-rail-bore',lit:'#968766',walls:'#343832',spacing:36},
  coastal: {type:'sea-pergola',lit:'#b4ad93',walls:'#748c89',spacing:65},
  cosmic: {type:'space-airlock',lit:'#677f9a',walls:'#303852',spacing:78},
});

// True semicylindrical tunnel lining: face pairs follow a catenary-like
// railroad arch instead of drawing repeated neon hoops across the roadway.
const tunnelShell=(()=>{
  const verts=[],indices=[],rings=13;
  for(let i=0;i<=rings;i++){
    const angle=Math.PI*i/rings;
    const x=13.3*Math.cos(angle),y=7+11.4*Math.sin(angle);
    verts.push(x,y,12,x,y,-12);
    if(i<rings){const n=i*2;indices.push(n,n+1,n+2,n+1,n+3,n+2);}
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
  g.setIndex(indices);g.computeVertexNormals();return g;
})();
export const cube=new THREE.BoxGeometry(1,1,1); // shared, never disposed
export function createTunnelKit(sceneryKit) {
  const shellMaterials=new Map();
  function mat(color){
    if(!shellMaterials.has(color))shellMaterials.set(color,
      new THREE.MeshStandardMaterial({color,roughness:1,metalness:0,side:THREE.DoubleSide,flatShading:true}));
    return shellMaterials.get(color);
  }
  // Tokyo's concrete set while it is loaded (Medium and above); null keeps the flat kit colours.
  let lining=null, liningBinding=null, cosmicShellMaterial=null, taipeiWall=null, coastalWall=null;
  function releaseLining() {
    const prior=liningBinding;
    if (!prior) return;
    liningBinding=lining=null;
    if (prior.owned) prior.source.removeEventListener('dispose', releaseLining);
    prior.materials.dispose();
  }
  function line(source) {
    if (!source) {
      // The asset host can keep the set during a quick Tokyo replay. Detach from visible geometry,
      // but let the texture owner's disposal release the compiled materials when that cache evicts it.
      if (liningBinding?.owned) lining=null;
      else releaseLining();
      return;
    }
    if (liningBinding?.source!==source) {
      releaseLining();
      const owned=typeof source.addEventListener==='function' && typeof source.removeEventListener==='function';
      liningBinding={source,owned,materials:createTokyoConcrete(source)};
      if (owned) source.addEventListener('dispose', releaseLining);
    }
    lining=liningBinding.materials;
  }
  function civicWall(){
    if(!taipeiWall){
      taipeiWall=sceneryKit.material('#b7ab9a').clone();
      addTaipeiCivicWall(taipeiWall);
    }
    return taipeiWall;
  }
  function pergolaWall(){
    if(!coastalWall){
      coastalWall=sceneryKit.material('#8a8e84').clone();
      addCoastalPergolaConcrete(coastalWall);
    }
    return coastalWall;
  }
  const add=(root,color,x,y,z,w,h,d,lined=false)=>{
    const m=new THREE.Mesh(cube,lined&&lining?lining.material(color):sceneryKit.material(color));
    m.position.set(x,y,z);m.scale.set(w,h,d);root.add(m);return m;
  };
  // Cast-lining relief the flat shell lacks: a ring rib at every 24 m joint, a raised service walkway with its
  // kerb, a cable tray on brackets, a crown duct and a recessed bay. All of it stands outside the driven width.
  function tokyoRelief(g,index){
    for(const side of [-1,1]){
      add(g,'#6a7286',side*13.75,7,-12,.5,14.5,.9,true).name='lining rib';
      add(g,'#565d70',side*13.25,.42,0,1.3,.84,24,true).name='service walkway';
      add(g,'#7a8090',side*12.56,.9,0,.09,.12,24,true).name='walkway kerb';
      add(g,'#39404f',side*13.72,11.6,0,.34,.2,24).name='cable tray';
      for(const z of [-9,-3,3,9])add(g,'#4b5262',side*13.8,11.36,z,.22,.3,.16).name='tray bracket';
      add(g,'#3a4152',side*13.86,4.4,index%2?4:-4,.12,5.2,5.4,true).name='recessed bay';
      add(g,'#6f7789',side*13.8,2.2,0,.2,.16,24,true).name='dado course';
    }
    add(g,'#6a7286',0,15.1,-12,27,.5,.9,true).name='lining rib';
    add(g,'#454c5d',index%2?-5.2:5.2,14.95,0,1.5,.8,24).name='crown duct';
  }
  function segment(id, variant, index, surfaceDetail) {
    const g=new THREE.Group();g.name='tunnel:'+id+':'+variant;
    const style=TUNNEL_CHARACTER[id],dark=mat(style.walls);
    if(id==='alpine'){
      const shell=new THREE.Mesh(tunnelShell,dark);shell.name='dark railway bore';
      g.add(shell);
      for(const side of [-1,1]){
        add(g,variant==='stone'?'#56584e':'#474b49',side*13.5,6,0,2,12.5,24);
        add(g,'#4d4d44',side*12.25,1,0,.5,1.8,23);
        if(index%2===0){
          add(g,'#5f5e51',side*12.2,7,-1,.9,1.7,2.1);
          add(g,'#b2a17f',side*11.9,7,-1,.15,.4,1.2); // sparse amber maintenance lamp
        }
        if(index%4===0){
          add(g,'#727267',side*12.6,3,-8,1.2,3.7,2.1); // rail utility access box
        }
      }
      if(variant==='concrete'){
        for(const z of [-11,11])add(g,'#696962',0,17.1,z,23,.7,1.1);
      }
    }else if(id==='taipei'){
      for(const side of [-1,1]){
        const wall=add(g,'#b7ab9a',side*15,6,0,2.4,12,24);
        if(surfaceDetail)wall.material=civicWall();
        add(g,'#98887a',side*15,14.5,0,3.2,2,24);
        add(g,'#b2a18a',side*12.6,9,-3,.7,.65,2);
        if(index%2===0)add(g,'#c9bea8',side*12.4,10,-4,.45,.35,.9);
      }
      if(index%3===0)add(g,'#b4a58f',0,17,0,32,1.5,4);
    }else if(id==='tokyo'){
      for(const side of [-1,1]){
        add(g,'#444b5f',side*14.8,7,0,1.8,14.5,24,true);
        add(g,'#62697a',side*14.7,13.9,0,2,1.1,24,true);
        for(const z of [-8,8])add(g,'#657687',side*14,6,z,.45,6,.7,true);
        if(index%2===0)add(g,'#8f8398',side*13.4,10,0,.35,1.2,6,true);
      }
      add(g,'#59627c',0,16.1,0,30,1.5,24,true);
      if(lining)tokyoRelief(g,index);
      if(variant==='charged')for(const side of [-1,1]){
        add(g,side<0?'#36c9d9':'#e482bd',side*12.5,.22,0,.25,.13,23);
        if(index%3===0)add(g,'#81b7c6',side*14.2,10,0,.2,3,.8);
      }
    }else if(id==='coastal'){
      for(const side of [-1,1]){
        add(g,'#a3a090',side*15.4,6,0,1.8,12,2);
        const wall=add(g,'#8a8e84',side*15.2,3,0,2,6,24);
        if(surfaceDetail)wall.material=pergolaWall();
        if(index%3===0)add(g,'#9a9e92',side*14,9,0,.4,1.3,6);
      }
      if(index%2===0)add(g,'#8e9691',0,14,0,32,1.1,2.4);
    }
    return g;
  }
  function buildChunk(id,chunk,sections,detailedTokyo=false,low=false,finite=true) {
    const root=new THREE.Group();root.name='authored tunnels '+id+' '+chunk;
    const start=chunk*SCENERY_CHUNK_METRES,end=start+SCENERY_CHUNK_METRES;
    const filtered=sections.filter(s=>s.type==='tunnel'||s.type==='boost-tunnel');
    for(const section of filtered){
      const rail=id==='tokyo'&&section.type==='tunnel'&&section.from===TOKYO_RAIL.from;
      if(detailedTokyo&&rail)continue;
      const from=Math.max(start,section.from),to=Math.min(end,section.to);
      if(to<=from)continue;
      if(id==='cosmic'){
        cosmicShellMaterial??=createCosmicHyperdriveMaterial();
        root.add(createCosmicHyperdriveShell(from,to,section.from,section.to,cosmicShellMaterial,!low,finite&&!low));
        continue;
      }
      const phase=filtered.indexOf(section);
      const variant=id==='alpine'?['stone','concrete','rock'][phase%3]:id==='tokyo'&&section.type==='boost-tunnel'?'charged':id;
      // Use the section's absolute 24 m rhythm. Re-starting at each
      // streamed 120 m chunk created discontinuities at chunk boundaries.
      for(let d=section.from+12;d<section.to;d+=24){
        if(d<start||d>=end)continue;
        const piece=segment(id,variant,Math.floor(d/24),finite&&!low);
        if(rail){
          // The slab between the inside ceiling and the deck cars drive on (neon-roof.ts); the last piece
          // runs on to the open end, which the 24 m rhythm stops 12 m short of.
          const extra=d+36>section.to?section.to-d-12:0;
          add(piece,'#59627c',0,(TUNNEL_CEILING+TOKYO_TRAIN.height)/2,-extra/2,27.8,TOKYO_TRAIN.height-TUNNEL_CEILING,24+extra).name='rail deck';
        }
        sceneryKit.place(piece,id,d,0,0);
        root.add(piece);
      }
      // Non-repeating start signage: landmark marker at the true authored
      // entrance, no high-intensity glow directly in the driving sightline.
      if(section.from>=start&&section.from<end){
        const post=new THREE.Group();post.name='tunnel entrance '+variant;
        for(const side of [-1,1]){
          add(post,TUNNEL_CHARACTER[id].walls,side*15,7,0,2.5,14,4);
          if(id==='alpine')add(post,'#b0a38b',side*13.9,9,.8,.35,1.6,1);
        }
        add(post,TUNNEL_CHARACTER[id].walls,0,17.2,0,32,2,4);
        if(id==='tokyo'&&section.type==='boost-tunnel'){
          for(const side of [-1,1])add(post,side<0?'#36c9d9':'#e482bd',side*12.7,8,1,.28,14,2);
          add(post,'#8ccbd4',0,16.3,1,25,.35,2);
        }
        sceneryKit.place(post,id,section.from,0,0);
        root.add(post);
      }
    }
    return root;
  }
  return {
    buildChunk,
    get lining(){return lining;},
    /** The loaded tokyo-concrete maps, or null when the set leaves; chunks built afterwards follow. */
    line,
    /** One un-batched mesh per program variant buildChunk can leave plain. */
    plainSamples:id=>id==='taipei'?[new THREE.Mesh(cube,sceneryKit.material('#b7ab9a')),new THREE.Mesh(cube,civicWall())]
      : id==='coastal'?[new THREE.Mesh(cube,sceneryKit.material('#8a8e84')),new THREE.Mesh(cube,pergolaWall())]
      : id==='tokyo'&&lining?[new THREE.Mesh(cube,lining.material('#444b5f'))]:[],
    dispose(){taipeiWall?.dispose();taipeiWall=null;coastalWall?.dispose();coastalWall=null;cosmicShellMaterial?.dispose();cosmicShellMaterial=null;releaseLining();for(const m of shellMaterials.values())m.dispose();shellMaterials.clear();},
  };
}
