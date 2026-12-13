import { BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, MathUtils } from 'three';

// Irregular summit chain and scree faces from the snow-chute board, in the original landmark coordinates.
const SPINE = [
  [-109,0,0],[-91,34,-6],[-72,73,-5],[-51,97,3],[-29,60,1],[-9,118,-7],
  [10,85,3],[35,99,8],[60,61,4],[83,40,-5],[108,0,0],
] as const;
const STRIPS = [[0,1],[.23,.82],[.58,.48],[1,0],[.61,-.39],[.27,-.73],[0,-1]] as const;

export function createAlpineAvalancheLandmark(): Group {
  const position:number[] = [], tint:number[] = [], indices:number[] = [];
  const granite=new Color('#3c4c5a'), scree=new Color('#70787d'), snow=new Color('#d9e6ee'), color=new Color();
  const stride=SPINE.length;
  for(const [rise,side] of STRIPS) {
    for(const [i,[x,summit,axial]] of SPINE.entries()) {
      const breadth=MathUtils.smoothstep(summit,0,40);
      const chip=Math.sin(i*1.87);
      const fold=Math.sin(i*2.27+side*2.1);
      const height=-7+(summit+7)*rise+breadth*(1-rise)*4.5*fold;
      const cross=axial+breadth*side*(30+5*chip);
      position.push(x,height,cross);
      const bed=.31+.21*fold+.12*chip;
      const frost=MathUtils.smoothstep(38+13*chip,89+11*chip,height);
      color.copy(granite).lerp(scree,bed).lerp(snow,frost);
      tint.push(color.r,color.g,color.b);
    }
  }
  for(let r=1;r<STRIPS.length;r++)for(let i=0;i<stride-1;i++){
    const a=(r-1)*stride+i,b=a+stride;
    indices.push(a,a+1,b,a+1,b+1,b);
  }
  const back=(STRIPS.length-1)*stride;
  for(let i=0;i<stride-1;i++){
    if(i>0)indices.push(i,back+i,i+1);
    if(i<stride-2)indices.push(i+1,back+i,back+i+1);
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(position,3));
  geometry.setAttribute('color',new Float32BufferAttribute(tint,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const root=new Group();
  root.name='World Tour landmark: alpine-avalanche-ridge';
  root.userData.landmarkKind='mountain';
  const material=new MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.86,metalness:.05});
  material.customProgramCacheKey=()=> 'alpine-avalanche-facets-v1';
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vAvalancheRock;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nvAvalancheRock = position;');
    shader.fragmentShader=`
      varying vec3 vAvalancheRock;
      float avalancheStoneHash(vec2 cell) {
        return fract(52.9829189*fract(dot(cell, vec2(.06711056,.00583715))));
      }
      float avalancheStoneFacet(vec2 p) {
        vec2 cell=floor(p), f=fract(p);
        float a=avalancheStoneHash(cell), b=avalancheStoneHash(cell+vec2(1.,0.));
        float c=avalancheStoneHash(cell+vec2(0.,1.)), d=avalancheStoneHash(cell+vec2(1.,1.));
        return f.x+f.y<1. ? a+(b-a)*f.x+(c-a)*f.y : d+(c-d)*(1.-f.x)+(b-d)*(1.-f.y);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      // Triangular stone facets interrupt asymmetric bedding instead of creating parallel waves.
      vec2 surface=vec2(dot(vAvalancheRock.xz,vec2(.72,.51)),
        vAvalancheRock.y+dot(vAvalancheRock.xz,vec2(.23,-.17)));
      float fold=avalancheStoneFacet(surface*vec2(.14,.095));
      float chip=avalancheStoneFacet(surface*vec2(.41,.34)+vec2(fold*2.1,17.));
      float bedding=surface.y*.27+surface.x*.059+fold*2.35+chip*.36;
      float detailWidth=fwidth(bedding);
      float slit=abs(fract(bedding+.5)-.5);
      float broken=smoothstep(.44,.79,chip+.29*fold);
      float seam=broken*(1.-smoothstep(.045,.16+detailWidth,slit))*(1.-smoothstep(.19,.73,detailWidth));
      float rockSeam=.18*seam+.10*(1.-fold)+.11*smoothstep(.35,.78,1.-chip);
      diffuseColor.rgb *= 1. - rockSeam;
    `);
  };
  const mesh=new Mesh(geometry,material);
  mesh.name='Alpine avalanche scree and snow crest';
  mesh.userData.ownGeometry=true;
  root.add(mesh);
  return root;
}
