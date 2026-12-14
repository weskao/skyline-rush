import assert from 'node:assert/strict';
import test from 'node:test';
import { MeshStandardMaterial, ShaderLib } from 'three';
import { ROAD_UV_METRES } from '../src/geometry.ts';
import * as source from '../src/track-atlas-surface.ts';

// Observe the real MeshStandardMaterial and its dispose events while modeling
// WebGLRenderer 0.186.1's per-material key map: onBeforeCompile runs only on
// new keys; after a hit the GL program still owns values from its prior draw.
function lifecycle(material){
  let entries=new Map(),uniforms, count=0, builds=0;
  material.addEventListener('dispose',()=>{
    entries.clear();
    uniforms=undefined;
    count++;
  });
  return {render(){
    const key=material.customProgramCacheKey();
    let program=entries.get(key);
    if(!program){
      const shader={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
      material.onBeforeCompile(shader,null);
      program={shader,gpu:undefined};
      uniforms=shader.uniforms;
      entries.set(key,program);
      builds++;
    }
    if(uniforms?.atlasOrbitalDockOrigin)
      program.gpu=uniforms.atlasOrbitalDockOrigin.value.toArray();
    return {...program,disposals:count,builds};
  }};
}
const roadStart=(s)=>Math.max(0,12*Math.floor(s/12)-160);
const rawRibbonV=(s,start)=>(s-start+start%ROAD_UV_METRES)/ROAD_UV_METRES;
const route=[{id:'cosmic',q:'high',s:10140,runout:true},{id:'cosmic',q:'low',s:10295,runout:true},{id:'cosmic',q:'high',s:9350,runout:false}];
const feed=(mat,item)=>source.setAtlasRoadSurface(mat,item.id,item.q,-1,NaN,roadStart(item.s));

test('post-finish High to Low then ordinary High rebinds the actual absolute road origin on a warmed material',()=>{
  const mat=new MeshStandardMaterial(),renderer=lifecycle(mat);
  try{
    for(const phase of route){
      feed(mat,phase);
      const state=renderer.render();
      if(phase.q==='low'){
        assert.equal(state.gpu,undefined);
        continue;
      }
      assert.ok(state.gpu,'High needs a currently bound orbital coordinate');
      assert.equal(state.gpu[1],1);
      const observed = rawRibbonV(phase.s,roadStart(phase.s))*ROAD_UV_METRES + state.gpu[0];
      assert.equal(observed,phase.s,'the actual road fragment cannot retain the previous +295 m runout offset');
      assert.equal(observed>10065&&observed<10350,phase.runout);
    }
    assert.equal(renderer.render().disposals,1,'reset on the Cosmic world-tour detach alone');
  }finally{mat.dispose();}
});
test('tracks that never used Cosmic world-tour coordinates do not gain disposal churn; changing from Cosmic to another active profile remembers its cached ownership',()=>{
  for(const includeCosmic of [false,true]){
    const mat=new MeshStandardMaterial(),renderer=lifecycle(mat);
    try {
      const phases=[
        ...(includeCosmic?[route[0]]:[]),{id:'coastal',q:'high',s:6000},
        {id:'coastal',q:'low',s:6000}, ...(includeCosmic?[route[2]]:[]),
      ];
      for(const phase of phases){feed(mat,phase);renderer.render();}
      const state=renderer.render();
      assert.equal(state.disposals,Number(includeCosmic));
      if(includeCosmic)assert.deepEqual(state.gpu,[Math.floor(roadStart(9350)/ROAD_UV_METRES)*ROAD_UV_METRES,1]);
    }finally{mat.dispose();}
  }
});
