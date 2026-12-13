import { Mesh, MeshStandardMaterial, type Group, type Material } from 'three';

function addSolarCells(material:MeshStandardMaterial):void{
  material.roughness=.70;
  material.metalness=.20;
  material.customProgramCacheKey=()=> 'cosmic-photovoltaic-cells';
  material.onBeforeCompile=shader=>{
    const varying='varying vec2 vCosmicSolarUV;';
    shader.vertexShader=varying+'\n'+shader.vertexShader.replace('#include <uv_vertex>',
      '#include <uv_vertex>\nvCosmicSolarUV=uv;');
    shader.fragmentShader=varying+'\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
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
      if(cell)addSolarCells(styled);
      cache.set(key,material=styled);
    }
    part.material=material;
  }
}
