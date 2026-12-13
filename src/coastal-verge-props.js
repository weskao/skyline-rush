import { Color, ConeGeometry, Float32BufferAttribute, IcosahedronGeometry, Mesh } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

let scrubGeometry;
/** Three low leaves and a partly buried stone packed once into an opaque mesh. */
function scrub(){
  if(scrubGeometry)return scrubGeometry;
  const indexed=new ConeGeometry(.32,1.68,5);
  const stem=indexed.toNonIndexed();
  indexed.dispose();
  const parts=[...[-1.1,0,1.1].map(x=>stem.clone().rotateZ(x*.13).translate(x,.59-.26*x,x*.26)),
    new IcosahedronGeometry(1,1).scale(1.65,1.05,1.36).translate(.3,-.25,0)];
  stem.dispose();
  let last=0;
  const ranges=parts.map((g,i)=>{
    g.deleteAttribute('uv');g.clearGroups();
    const tint=new Color(i===3?'#ac9c80':'#687b5a');
    const n=g.attributes.position.count, rgb=new Float32Array(n*3);
    for(let j=0;j<n;j++)tint.toArray(rgb,j*3);
    g.setAttribute('color',new Float32BufferAttribute(rgb,3));
    const start=last;last+=n;return {start,end:last};
  });
  scrubGeometry=mergeGeometries(parts);
  for(const g of parts)g.dispose();
  if(!scrubGeometry)throw Error('Coastal scrub vertex layout mismatch');
  scrubGeometry.userData.scrubParts=ranges;
  return scrubGeometry;
}

/** Local shapes, with the same geometry and materials supplied by the scenery kit. */
export function coastalVergeProps(B,R,S,vertexMaterial) {
  return {
    pier(g){for(const x of [-8,0,8])for(const z of [-8,8])R(g,'#877860',x,4,z,.6,8);
      B(g,'#a49779',0,8,0,23,1.2,23);
      for(const z of [-12,12])B(g,'#88745c',0,10,z,23,3,.45);
      B(g,'#c2b397',0,12,0,13,1,8);
    },
    'dune-grass'(g){for(let i=-4;i<=4;i++){const m=R(g,'#687b5a',i*.7,1.5,Math.sin(i)*1.5,.14,3);
      m.rotation.z=i*.09;}S(g,'#ac9c80',1,0,0,3);
    },
    'coastal-scrub'(g){g.add(new Mesh(scrub(),vertexMaterial()));},
    buoy(g){R(g,'#8c5e54',0,2,0,.35,4);S(g,'#c37e61',0,5,0,2);B(g,'#d0bc9e',0,5.7,0,3,.7,3);
      B(g,'#655f54',0,.5,0,5,1,5);
    },
  };
}

/** Bake only the clustered lighthouse verge into the chunk's existing opaque draw. */
export function appendCoastalScrubToBank(earth, shrubs){
  const [bank]=earth.children;
  const g=bank.geometry, base=g.attributes.position.count;
  const points=[], normals=[], colors=[], indices=[];
  for(const shrub of shrubs){
    shrub.updateMatrixWorld(true);
    const [mesh]=shrub.children;
    const part=mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
    for(let i=0;i<part.attributes.position.count;i++)indices.push(base+indices.length);
    points.push(...part.attributes.position.array);
    normals.push(...part.attributes.normal.array);
    colors.push(...part.attributes.color.array);
    part.dispose();
  }
  g.setAttribute('position',new Float32BufferAttribute([...g.attributes.position.array,...points],3));
  g.setAttribute('normal',new Float32BufferAttribute([...g.attributes.normal.array,...normals],3));
  g.setAttribute('color',new Float32BufferAttribute([...g.attributes.color.array,...colors],3));
  const relief=g.getAttribute('coastalRelief');
  if(relief){
    const mask=new Float32Array(base+indices.length);
    mask.set(relief.array);
    g.setAttribute('coastalRelief',new Float32BufferAttribute(mask,1));
  }
  const path=g.getAttribute('coastalPathSite');
  if(path){
    const sites=new Float32Array((base+indices.length)*2);
    sites.set(path.array);
    g.setAttribute('coastalPathSite',new Float32BufferAttribute(sites,2));
  }
  g.setIndex([...g.index.array,...indices]);
  g.computeBoundingBox();g.computeBoundingSphere();
}
