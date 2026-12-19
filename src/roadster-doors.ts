import * as T from 'three';
import { createDoorLinkSolver, movingDoorParts, setDoorHardwareVisible } from './door-hardware.ts';
import { CARS, type CarId } from './car-catalog.ts';
import { doorAperture, roadsterFit, gtFit, riftfinFit, cyanFit, solarFit, type DoorFit, type DoorPlane } from './roadster-door-aperture.ts';

// Model-space apertures traced from the displayed prototype; not factory hinge dimensions.
type Vertex = { root: T.Vector3; attr: number[] };
function slice(poly: Vertex[], plane: DoorPlane): [Vertex[], Vertex[]] {
  const front: Vertex[] = [], back: Vertex[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!, b = poly[(i + 1) % poly.length]!;
    const da = plane(a.root), db = plane(b.root);
    (da >= 0 ? front : back).push(a);
    if ((da >= 0) === (db >= 0)) continue;
    const t = da / (da - db);
    const v = { root: a.root.clone().lerp(b.root, t),
      attr: a.attr.map((x, j) => x + (b.attr[j]! - x) * t) };
    front.push(v); back.push(v);
  }
  return [front, back];
}
/** Split actual body/canopy triangles; keep the source UVs, normals and material coordinates. */
export function partitionDoor(source: T.BufferGeometry, localToCar: T.Matrix4, fit:DoorFit, canopy=false) {
  const names = Object.keys(source.attributes);
  const attributes = names.map(name => source.getAttribute(name));
  const pos = source.getAttribute('position');
  const vertices = Array.from({ length: pos.count }, (_, i) => {
    const attr: number[] = [];
    for (const a of attributes) for (let j = 0; j < a.itemSize; j++) attr.push(a.getComponent(i, j));
    return { root: new T.Vector3().fromBufferAttribute(pos, i).applyMatrix4(localToCar), attr };
  });
  const index = source.index;
  const pieces: Record<'shell' | 'left' | 'right',Vertex[]> = { shell:[], left:[], right:[] };
  const edge = new T.Vector3(), across = new T.Vector3();
  const tri = (p: Vertex[], out: Vertex[]) => {
    for (let n=1;n+1<p.length;n++) {
      const a=p[0]!, b=p[n]!, c=p[n+1]!;
      // A cut through an existing vertex can leave a zero-area triangle.
      if (fit.outline && edge.subVectors(b.root,a.root).cross(across.subVectors(c.root,a.root)).lengthSq()<1e-20) continue;
      out.push(a,b,c);
    }
  };
  const left=doorAperture(-1,fit,canopy),right=doorAperture(1,fit,canopy);
  const partition = (p: Vertex[], side: 'left' | 'right', planes: DoorPlane[]) => {
    let inside = p;
    const exterior: Vertex[][] = [];
    for(const plane of planes) {
      if (inside.length<3) break;
      const [a,b]=slice(inside,plane);
      if(b.length>=3)exterior.push(b);
      inside=a;
    }
    tri(inside,pieces[side]);
    return exterior;
  };
  const cut = (polygon: Vertex[]) => {
    for(const p of partition(polygon,'left',left)) {
      for(const q of partition(p,'right',right))tri(q,pieces.shell);
    }
  };
  const rows = fit.outline;
  const front = rows && Math.min(...rows.map(r=>r[1]!)), rear = rows && Math.max(...rows.map(r=>r[2]!));
  for(let i=0;i<(index?.count??pos.count);i+=3) {
    let polygon=[0,1,2].map(j=>vertices[index?index.getX(i+j):i+j]!);
    // Within one height band both edges are linear, even where the intake curves back on itself.
    if (rows && polygon.some(v=>Math.abs(v.root.x)>fit.innerX) &&
        polygon.some(v=>v.root.z>=front!) && polygon.some(v=>v.root.z<=rear!)) {
      const lo=Math.min(...polygon.map(v=>v.root.y)), hi=Math.max(...polygon.map(v=>v.root.y));
      for (const row of rows) {
        const y=row[0]!;
        if (y<=lo || y>=hi) continue;
        const [above,below]=slice(polygon,p=>p.y-y);
        cut(below);
        polygon=above;
      }
    }
    cut(polygon);
  }
  const geometry = (corners: Vertex[]) => panelGeometry(corners, names, attributes);
  return { shell:geometry(pieces.shell),left:geometry(pieces.left),right:geometry(pieces.right) };
}

function panelGeometry(corners: Vertex[], names: string[], attributes: { itemSize: number }[]) {
  const geometry = new T.BufferGeometry();
  // Identity preserves UV seams and hard edges even when positions coincide.
  const indices = new Map<Vertex, number>();
  geometry.setIndex(corners.map(vertex => {
    if (!indices.has(vertex)) indices.set(vertex, indices.size);
    return indices.get(vertex)!;
  }));
  let offset = 0;
  attributes.forEach(({ itemSize }, n) => {
    const buffer = new T.Float32BufferAttribute(indices.size * itemSize, itemSize);
    indices.forEach((index, vertex) => {
      for (let j = 0; j < itemSize; j++) buffer.setComponent(index, j, vertex.attr[offset + j]!);
    });
    geometry.setAttribute(names[n]!, buffer);
    offset += itemSize;
  });
  geometry.normalizeNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

export const partitionRoadsterDoor = (source:T.BufferGeometry,matrix:T.Matrix4,canopy=false)=>partitionDoor(source,matrix,roadsterFit,canopy);
export const partitionGtDoor = (source:T.BufferGeometry,matrix:T.Matrix4)=>partitionDoor(source,matrix,gtFit);
export const partitionRiftfinDoor = (source:T.BufferGeometry,matrix:T.Matrix4)=>partitionDoor(source,matrix,riftfinFit);

const ease = (x:number,a:number,b:number)=>T.MathUtils.smoothstep(x,a,b);
export function stepDoorTravel(current:number, open:boolean, dt:number, reduce:boolean):number {
  return reduce ? +open : T.MathUtils.clamp(current+(open?1:-1)*Math.max(0,dt)/(open?.85:.68),0,1);
}

/** Use presentation seconds, not the frame cap of the surrounding camera orbit. */
export function createDoorTravelClock() {
  let time: number | undefined, requested: boolean | undefined, travel=0;
  return {
    update(open:boolean, now:number, reduce:boolean) {
      const dt=time!==undefined&&requested===open?now-time:0;
      time=now; requested=open;
      travel=stepDoorTravel(travel,open,dt,reduce);
      return travel;
    },
    reset(){time=undefined;requested=undefined;travel=0;},
  };
}

/** A short outward release, then an up-and-forward motion around the A-pillar / windshield edge. With `fixedAxis` the
 *  door turns about one hinge axis through the pivot instead: no release, the open pose reached by one rotation. */
export function doorPose(side:number, amount:number, fit:DoorFit) {
  const [x,y,z]=fit.pivot as [number,number,number], [dx,dy]=fit.release as [number,number];
  const [pitch,yaw,roll]=fit.euler as [number,number,number];
  if(fit.fixedAxis){
    const open=new T.Quaternion().setFromEuler(new T.Euler(pitch,side*yaw,side*roll,'YXZ'));
    return {position:new T.Vector3(side*x,y,z),quaternion:new T.Quaternion().slerp(open,ease(amount,0,1))};
  }
  const release=ease(amount,0,.34),lift=ease(amount,.12,1);
  return {position:new T.Vector3(side*(x+dx*release),y+dy*release,z),
    quaternion:new T.Quaternion().setFromEuler(new T.Euler(pitch*lift,side*yaw*(fit.yawAfterRelease?lift:release),side*roll*lift,'YXZ'))};
}

/** Per-preview ownership. Racing never creates a controller or touches these geometries. */
export const roadsterDoorPose=(side:number,amount:number)=>doorPose(side,amount,roadsterFit);
export const gtDoorPose=(side:number,amount:number)=>doorPose(side,amount,gtFit);
export const riftfinDoorPose=(side:number,amount:number)=>doorPose(side,amount,riftfinFit);
export const createRoadsterDoorPreview=()=>createDoorPreview(roadsterFit);
export const createGtDoorPreview=()=>createDoorPreview(gtFit);
export const createRiftfinDoorPreview=()=>createDoorPreview(riftfinFit);

export const GARAGE_DOOR_MODELS = new Map([
  ['roadster2', {
    fit: roadsterFit,
    create: createRoadsterDoorPreview,
    meshes: ['body', 'glass_canopy', 'rocker_l', 'rocker_r', 'Roadster painted canopy frame'],
  }],
  ['crimson-gt', {
    fit: gtFit,
    create: createGtDoorPreview,
    meshes: ['body', 'glass_canopy', 'side_intake_l', 'side_intake_r'],
  }],
  ['riftfin-t2', {
    fit: riftfinFit,
    create: createRiftfinDoorPreview,
    meshes: ['body', 'glass_canopy'],
  }],
  ['solar-vortex-gt', {
    fit: solarFit,
    create: () => createDoorPreview(solarFit),
    meshes: ['body', 'glass_canopy'],
  }],
  ['cyan-widebody-gt', {
    fit: cyanFit,
    create: () => createDoorPreview(cyanFit),
    meshes: ['body', 'glass_canopy', 'static_cyan_gt_carbon', 'static_cyan_gt_accent'],
  }],
]);

/** Pose the displayed Garage actor in place, regardless of its scene or camera. */
export function createGarageDoorPresentation() {
  const clock = createDoorTravelClock();
  let request: { car: CarId; open: boolean } | null = null;
  let target: T.Object3D | undefined;
  let preview: ReturnType<typeof createDoorPreview> | undefined;
  let meshes: T.Mesh[] = [];
  function reset() {
    preview?.dispose();
    preview = undefined;
    target = undefined;
    meshes = [];
    clock.reset();
  }
  return {
    set(next: typeof request): void {
      if (!next || request?.car !== next.car) reset();
      request = next;
    },
    frame(active: boolean, car: T.Object3D | null, time: number, reduced: boolean): number {
      if (!active || !car || !request) { if (target) reset(); return 0; }
      const dressed = car.children.find(node => node.userData.garageModel);
      const model = dressed ?? car;
      const id = dressed?.userData.garageModel ?? 'roadster2';
      if (target && target !== model) reset();
      const profile = GARAGE_DOOR_MODELS.get(id);
      if (!profile || CARS[request.car].model !== id) { if (target) reset(); return 0; }
      if (!preview) {
        if (!request.open) return 0;
        target = model;
        preview = profile.create();
        const names = dressed ? profile.meshes : ['glass_canopy', 'Roadster painted canopy frame'];
        const candidates = names.map(name => model.getObjectByName(name));
        if (!dressed) candidates.push(car.userData.body);
        meshes = candidates.filter((node): node is T.Mesh => node instanceof T.Mesh);
      }
      const travel = clock.update(request.open, time, reduced);
      preview.update(model, meshes, travel);
      return travel;
    },
    reset,
  };
}

function createDoorPreview(fit:DoorFit) {
  const { label, sideDetails, seatCenterX } = fit;
  const compactCabin = seatCenterX === undefined;
  const interior = new T.Group();
  interior.name = label+' exposed door openings';
  const sides = [new T.Group(),new T.Group()];
  const finish = new T.MeshStandardMaterial({color:'#222e3b',roughness:.76});
  const floor = new T.MeshStandardMaterial({color:'#080f16',roughness:.92});
  const seam = new T.MeshStandardMaterial({color:'#45434b', roughness:.6});
  const cabinGeometry: T.BufferGeometry[]=[];
  const panel = (name:string,size:[number,number,number],position:[number,number,number],mat:T.Material) => {
    const geometry=new T.BoxGeometry(...size); cabinGeometry.push(geometry);
    const object=new T.Mesh(geometry,mat); object.name=name;
    object.position.set(...position);interior.add(object);return object;
  };
  for(const sign of [-1,1]){
    panel(label+' door sill',[.25,.08,fit.cabin?.sill[0]??(compactCabin?1.34:1.76)],[sign*.95,compactCabin?.37:.366,fit.cabin?.sill[1]??.018],seam);
    if(seatCenterX === undefined)continue;
    const seatX=sign*seatCenterX;
    panel('Roadster seat cushion',[.46,.13,.51],[seatX,.49,.24],finish);
    panel('Roadster seat back',[.435,.48,.13],[seatX,.72,.48],finish).rotation.x=.19;
    panel('Roadster headrest',[.23,.20,.14],[seatX,.99,.53],finish).rotation.x=.15;
  }
  panel('Roadster cabin floor',[1.66,.09,1.8],[0,.35,.06],floor);
  if(!compactCabin)panel('Roadster centre tunnel',[.20,.26,1.38],[0,.48,.03],seam);
  panel('Roadster inner bulkhead',[1.66,.53,.10],[0,.62,fit.cabin?.bulkheadZ??.83],floor);
  if(!compactCabin)panel('Roadster cockpit dash',[1.54,.16,.28],[0,.83,-.62],finish);
  const parts: Array<{source: T.Mesh; original: T.BufferGeometry; split:ReturnType<typeof partitionRoadsterDoor>}>=[];
  let target:T.Object3D|undefined;
  let mounted=false;
  const movingTrim = movingDoorParts;
  const links = createDoorLinkSolver(fit.links);
  function detach() {
    for(const {source,original} of parts)source.geometry=original;
    sides.forEach((hinge, index) => {
      if (target) {
        const closed = doorPose(index === 0 ? -1 : 1, 0, fit);
        hinge.position.copy(closed.position);
        hinge.quaternion.copy(closed.quaternion);
        for (const part of movingTrim(hinge, index)) target.attach(part);
      }
      hinge.removeFromParent();
    });
    links.release();
    if (target) setDoorHardwareVisible(target, false);
    interior.removeFromParent();
    const lines=target?.getObjectByName(sideDetails);if(lines)lines.visible=true;
    mounted=false;
  }
  function clear() {
    detach();
    for(const {split} of parts)for(const g of Object.values(split))g.dispose();
    parts.length=0;sides.forEach(p=>p.clear());target=undefined;
  }
  function initialize(model:T.Object3D,sources:T.Mesh[]) {
    clear();
    target=model;
    interior.visible = !model.getObjectByName('solar_cockpit');
    for(const source of sources) {
      if(source.parent!==model||Array.isArray(source.material))continue;
      source.updateMatrix();
      const original=source.geometry,split=partitionDoor(original,source.matrix,fit,source.name==='glass_canopy'||source.name==='Roadster painted canopy frame');
      parts.push({source,original,split});
      sides.forEach((p,i)=>{
        const sign=i===0?-1:1;
        const pane=new T.Mesh(i===0?split.left:split.right,source.material);
        pane.name=label+(i===0?' moving left door panel':' moving right door panel');
        pane.matrixAutoUpdate=false;
        const hinge=doorPose(sign,0,fit).position;
        pane.matrix.copy(source.matrix).premultiply(new T.Matrix4().makeTranslation(-hinge.x,-hinge.y,-hinge.z));
        p.add(pane);
      });
    }
    sides.forEach((hinge, i) => { hinge.name = fit.hinges[i] ?? ''; });
  }
  return {
    update(model:T.Object3D,sources:T.Mesh[], amount:number) {
      if(target!==model&&target)clear();
      if(amount<=0) {if(mounted)detach();return;}
      if(!target)initialize(model,sources);
      if(!mounted) {
        model.add(interior,...sides);
        sides.forEach((hinge, index) => {
          const closed = doorPose(index === 0 ? -1 : 1, 0, fit);
          hinge.position.copy(closed.position);
          hinge.quaternion.copy(closed.quaternion);
          for (const part of movingTrim(model, index)) hinge.attach(part);
        });
        links.bind(model, sides);
        setDoorHardwareVisible(model, true);
        const lines=model.getObjectByName(sideDetails);if(lines)lines.visible=false;
        for(const {source,split} of parts)source.geometry=split.shell;
        mounted=true;
      }
      sides.forEach((p,i)=>{
        const pose=doorPose(i===0?-1:1,amount,fit);
        p.position.copy(pose.position);p.quaternion.copy(pose.quaternion);
      });
      links.update(sides);
    },
    dispose() {clear();cabinGeometry.forEach(g=>g.dispose());[finish,floor,seam].forEach(m=>m.dispose());},
  };
}
