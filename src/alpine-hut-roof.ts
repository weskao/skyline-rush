import { BufferGeometry, Float32BufferAttribute } from 'three';

// Shared six-corner prism: two triangular gables and two sloping planes.
const prism = new BufferGeometry();
prism.setAttribute('position', new Float32BufferAttribute([
  -.5,0,-.5, .5,0,-.5, .5,0,.5, -.5,0,.5,
  0,1,-.5, 0,1,.5,
],3));
prism.setIndex([
  0,1,2, 0,2,3,
  0,5,4, 0,3,5,
  1,4,5, 1,5,2,
  0,4,1, 3,2,5,
]);
export const alpineHutRoof = prism.toNonIndexed();
prism.dispose();
alpineHutRoof.computeVertexNormals();
