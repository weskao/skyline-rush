// The visible track has more reach than the train's local service corridor.
// This keeps the passage interval while the rail geometry leaves the flight camera.
import { Box3, BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, Sphere, Vector3 } from 'three';
import { TOKYO_RAIL, TOKYO_RAIL_LINE, TOKYO_RUN_ON, TOKYO_TRAIN, tokyoRunOnCentre } from './tokyo-layout.ts';
import { trackFrame } from './track-paths.ts';

/** Transverse reach from the crossing, including the 3000 m camera's follow margin. */
export const TOKYO_RAIL_DRAW_REACH = 3300;
/** Longitudinal ends must clear the diagonal frustum from every part of the
 * winding Tokyo route, not merely be 3 km from the end of the service line. */
export const TOKYO_LONGITUDINAL_DRAW_REACH = 19_000;
const STEP = 4, GAUGE = 1.49, THICKNESS = .065;
const SLAB_COLOR = new Color('#697586'), RAIL_COLOR = new Color('#9398a2');

function sample(at: number) {
  const { point, right, up } = trackFrame('tokyo', at, true);
  const right3 = new Vector3(...right), up3 = new Vector3(...up);
  const centre = new Vector3(point.x,point.y,point.z)
    .addScaledVector(right3,tokyoRunOnCentre(at)).addScaledVector(up3,TOKYO_TRAIN.height);
  return { centre, right: right3, up: up3 };
}

export function createTokyoRailContinuation() {
  const positions: number[] = [], colors: number[] = [];
  const sections: { name: string; indices: number[] }[] = [];
  const rails: [number,number,number,number,Color][] = [-3,3].flatMap(x=>
    [-GAUGE/2,GAUGE/2].map((g): [number,number,number,number,Color] => [x+g,THICKNESS/2,0,THICKNESS,RAIL_COLOR]));
  const slab: [number,number,number,number,Color] = [0,TOKYO_RUN_ON.halfWidth,-TOKYO_RUN_ON.depth,0,SLAB_COLOR];
  function append(rows: ReturnType<typeof sample>[], profiles: typeof rails, name: string, tailAt = -1) {
    const indices: number[] = [], tailIndices: number[] = [];
    sections.push({ name, indices });
    if (tailAt >= 0) sections.push({ name: 'Tokyo rail distant extension', indices: tailIndices });
    for (const [offset,width,bottom,top,color] of profiles) {
      const base=positions.length/3;
      for (const row of rows) for (const [lateral,y] of [[-width,bottom],[width,bottom],[width,top],[-width,top]] as const) {
        const point=row.centre.clone().addScaledVector(row.right,offset+lateral).addScaledVector(row.up,y);
        positions.push(point.x,point.y,point.z); colors.push(color.r,color.g,color.b);
      }
      for(let i=0;i<rows.length-1;i++)for(let j=0;j<4;j++){
        const a=base+i*4+j,b=base+i*4+(j+1)%4;
        (i === tailAt ? tailIndices : indices).push(a,a+4,b+4,a,b+4,b);
      }
    }
  }
  const samples = (from: number, to: number) => {
    const slices=Math.ceil((to-from)/STEP);
    return Array.from({length:slices+1},(_,i)=>sample(from+i*(to-from)/slices));
  };
  for (const [service, deck, sign] of [[TOKYO_RAIL_LINE.from,TOKYO_RAIL.from,-1],[TOKYO_RAIL_LINE.to,TOKYO_RAIL.to,1]] as const) {
    const rows = samples(Math.min(service,deck),Math.max(service,deck));
    const end = sign < 0 ? rows[0]! : rows.at(-1)!;
    const neighbour = sign < 0 ? rows[1]! : rows.at(-2)!;
    // Extend the actual service-line tangent, rather than sampling unrelated
    // road bends kilometers beyond the rail district.
    const tangent = end.centre.clone().sub(neighbour.centre);
    tangent.y = 0;
    const distant = { ...end, centre: end.centre.clone().addScaledVector(tangent.normalize(),TOKYO_LONGITUDINAL_DRAW_REACH) };
    if(sign < 0) rows.unshift(distant); else rows.push(distant);
    append(rows, [slab, ...rails], 'Tokyo rail service curve', sign < 0 ? 0 : rows.length - 2);
  }
  // The detailed deck GLB has its own central rails.
  append(samples(TOKYO_RAIL.from,TOKYO_RAIL.to), rails, 'Tokyo fallback centre rails');

  const shared = new BufferGeometry();
  const position = new Float32BufferAttribute(positions, 3);
  shared.setAttribute('position', position);
  shared.setAttribute('color', new Float32BufferAttribute(colors, 3));
  shared.setIndex(sections.flatMap(section => section.indices));
  // Build normals through the shared junction vertices before splitting the draws.
  shared.computeVertexNormals();
  const root = new Group();
  root.name = 'Tokyo longitudinal rail continuation';
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: .84 });
  const point = new Vector3();
  let start = 0;
  const meshes = sections.map(({ name, indices }) => {
    const geometry = new BufferGeometry();
    for (const [attribute, buffer] of Object.entries(shared.attributes)) geometry.setAttribute(attribute, buffer);
    geometry.setIndex(shared.index);
    geometry.setDrawRange(start, indices.length);
    start += indices.length;
    const bounds = new Box3();
    for (const vertex of indices) bounds.expandByPoint(point.fromBufferAttribute(position, vertex));
    geometry.boundingBox = bounds;
    geometry.boundingSphere = bounds.getBoundingSphere(new Sphere());
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    root.add(mesh);
    return mesh;
  });
  const centreRails = meshes.at(-1)!;
  return {
    root,
    showMainRails(show: boolean) { centreRails.visible = show; },
    dispose() {
      root.removeFromParent();
      for (const mesh of meshes) mesh.geometry.dispose();
      material.dispose();
    },
  };
}
