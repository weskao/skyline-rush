import { DoubleSide, Mesh, type BufferGeometry, type Group, type Material } from 'three';

export function attachTourTerrainBank(root: Group, geometry: BufferGeometry,
  material: (color: string) => Material, trackId: string, side: number): void {
  const surface = new Mesh(geometry, material(trackId === 'tokyo' ? '#242c3e' : trackId === 'alpine'
    ? (side === 1 ? '#4c5b50' : '#5c685c') : (side === 1 ? '#72818a' : '#82937e')));
  surface.name = trackId+' sculpted '+(side===1?'right':'left')+' terrain';
  Object.assign(surface.material, { side: DoubleSide, vertexColors: trackId==='alpine'||trackId==='coastal' });
  surface.userData.ownGeometry=true;
  root.add(surface);
}
