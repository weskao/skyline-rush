import * as THREE from 'three';

// Fine offset courses on the existing stone faces. One indexed mesh shares
// the gate's shadow material and remains in its original draw batch.
export const taipeiGateMortar = (() => {
  const xyz:number[]=[], uv:number[]=[], index:number[]=[];
  type FaceMap=(horizontal:number,height:number)=>[number,number,number];
  function quad(map:FaceMap,a:number,b:number,y:number,z:number,reverse:boolean){
    const i=xyz.length/3;
    xyz.push(...map(a,y),...map(b,y),...map(b,z),...map(a,z));
    uv.push(0,0,1,0,1,1,0,1);
    if(reverse)index.push(i,i+2,i+1,i,i+3,i+2);
    else index.push(i,i+1,i+2,i,i+2,i+3);
  }
  function face(from:number,to:number,map:FaceMap,reverse:boolean,rows=6){
    const height=2.14, width=3.75;
    for(let row=0;row<rows;row++){
      const y=.82+row*height;
      quad(map,from,to,y,y+.10,reverse);
      for(let x=from+width*(row%2?.5:1);x<to-.2;x+=width){
        quad(map,x-.054,x+.054,y+.10,y+height,reverse);
      }
    }
    quad(map,from,to,.82+rows*height,.92+rows*height,reverse);
  }
  for(const side of [-1,1]){
    face(side<0?-22.86:7.15, side<0?-7.15:22.86,(x,y)=>[x,y,7.522],false);
    face(-7.42,7.42,(z,y)=>[side*23.026,y,z],side>0,5);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(index);g.computeVertexNormals();
  return g;
})();
