import { BufferAttribute, type BufferGeometry, type Material, type Mesh, type MeshStandardMaterial } from 'three';

/** Keep eroded, non-emissive basalt faults on the original off-road crater wall. */
export function volcanicDescentStone(mesh: Mesh<BufferGeometry, MeshStandardMaterial>) {
  const geometry=mesh.geometry;
  const {descentWallStart:start,descentWallEnd:end}=geometry.userData;
  if(!Number.isInteger(start)||!Number.isInteger(end)||start<0||end<=start||end>geometry.attributes.position.count)return;
  const stock=mesh.material;
  let detail: MeshStandardMaterial | undefined;
  function prepare() {
    const mask=new Uint8Array(geometry.attributes.position.count);
    mask.fill(255,start,end);
    geometry.setAttribute('atlasVolcanicDescentFace',new BufferAttribute(mask,1,true));
    const material=stock.clone();
    material.customProgramCacheKey=()=> 'volcanic-descent-stone-v1';
    material.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader
        .replace('#include <common>','#include <common>\nattribute float atlasVolcanicDescentFace; varying vec4 atlasDescentStone;')
        .replace('#include <begin_vertex>','#include <begin_vertex>\natlasDescentStone=vec4(position,atlasVolcanicDescentFace);');
      shader.fragmentShader=shader.fragmentShader
        .replace('#include <common>','#include <common>\nvarying vec4 atlasDescentStone;')
        .replace('#include <color_fragment>',`
          #include <color_fragment>
          if (atlasDescentStone.w > .995) {
            vec3 p=atlasDescentStone.xyz;
            float along=dot(p.xz,vec2(.21,.275));
            float across=dot(p.xz,vec2(.29,-.19));
            // Break the fault courses into offset plates rather than drawing a grid.
            float fault=along*.19+sin(p.y*.24+across*.31)*.38+sin(p.y*.61-along*.19)*.13;
            float column=floor(fault+.5);
            float course=p.y*.18+across*.12+sin(column*1.9+across*.09)*.38
              +sin(along*.93+p.y*.28)*.20;
            vec2 scale=fwidth(vec2(course,fault));
            vec2 fade=1.-smoothstep(vec2(.14),vec2(.48),scale);
            vec2 phase=abs(fract(vec2(course,fault)+vec2(0.,.5))-.5);
            vec2 cut=(1.-smoothstep(vec2(.023,.017),vec2(.079,.064)+min(scale*.54,vec2(.12)),phase))*fade;
            float weather=sin(p.y*.49+across*.23)*sin(along*.42-p.y*.12);
            float breakage=smoothstep(-.43,.58,weather+sin(across*.48+column*1.27)*.33);
            float plates=smoothstep(-.64,.70,sin(column*2.41)*.44+weather*.56);
            vec3 mineral=vec3(.092,.066,.054)*(.72+.46*plates);
            diffuseColor.rgb=mix(diffuseColor.rgb,mineral,.21+.17*breakage)
              *(1.-.08*cut.x*breakage-.24*cut.y*(.24+.76*breakage));
          }
        `);
    };
    return material;
  }
  return {
    setDetailed(on: boolean) {
      if(on)mesh.material=detail??=prepare();
      else mesh.material=stock;
    },
    retainMaterials(materials: Set<Material>) {
      materials.add(stock);
      if(detail)materials.add(detail);
    },
  };
}
