import { Mesh, MeshStandardMaterial, type Group, type Material } from 'three';

function installSolarFinish(material:MeshStandardMaterial,cells:boolean):void{
  if(cells){material.roughness=.70;material.metalness=.20;}
  const mode={value:cells?1:0};
  material.customProgramCacheKey=()=> 'cosmic-solar-finish-v1';
  material.onBeforeCompile=shader=>{
    const varying='varying vec2 vCosmicSolarUV;';
    shader.uniforms.cosmicSolarCells=mode;
    shader.vertexShader=varying+'\n'+shader.vertexShader.replace('#include <uv_vertex>',
      '#include <uv_vertex>\nvCosmicSolarUV=uv;');
    shader.fragmentShader=varying+'uniform float cosmicSolarCells;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      if(cosmicSolarCells>.5){
        vec2 solarCellGrid=vCosmicSolarUV*vec2(8.,5.);
        vec2 gridWidth=max(fwidth(solarCellGrid),vec2(.005));
        vec2 gridOffset=fract(solarCellGrid);
        vec2 edge=min(gridOffset,1.-gridOffset);
        vec2 seams=(1.-smoothstep(vec2(.025),vec2(.075)+gridWidth*.55,edge))
          *(1.-smoothstep(vec2(.28),vec2(.82),gridWidth));
        float cell=fract(dot(floor(solarCellGrid),vec2(.367,.619)));
        vec2 border=min(vCosmicSolarUV,1.-vCosmicSolarUV);
        float frame=1.-smoothstep(.018,.043,min(border.x,border.y));
        diffuseColor.rgb*= .76+.24*cell-.38*max(seams.x,seams.y);
        diffuseColor.rgb+=vec3(.055,.085,.13)*frame;
      }else{
        // Existing mount: one recessed, matte service face, not a new light.
        vec2 p=abs(vCosmicSolarUV-vec2(.50,.49));
        float aa=clamp(max(fwidth(p.x),fwidth(p.y)),.003,.11);
        float edge=max(p.x-.31,p.y-.25);
        float fade=1.-smoothstep(.035,.105,aa);
        float cosmicMountRecess=(1.-smoothstep(-aa,aa,edge))*fade;
        float joint=(1.-smoothstep(.005,.024+aa,abs(edge)))*fade;
        float rim=cosmicMountRecess*(1.-smoothstep(.012,.046+aa,abs(vCosmicSolarUV.y-.698)));
        diffuseColor.rgb*=1.-.21*cosmicMountRecess-.19*joint+.10*rim;
      }
    `);
  };
}

/** Old poles, panel and mount silhouettes; cache the two opaque finishes once. */
export function styleCosmicSolar(group:Group,cache:Map<string,Material>):void{
  for(const part of group.children){
    if(!(part instanceof Mesh)||!(part.material instanceof MeshStandardMaterial))continue;
    const finish=part.material.color.getHexString();
    const cell=finish==='50668a';
    if(!cell&&finish!=='99a7b4')continue;
    const key='cosmic-solar-'+finish;
    let material=cache.get(key);
    if(!material){
      const styled=part.material.clone();
      styled.color.set(cell?'#3e5276':'#536882');
      installSolarFinish(styled,cell);
      cache.set(key,material=styled);
    }
    part.material=material;
  }
}
