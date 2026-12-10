import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { REAR_PORTS } from './aero-vfx.js';
import lowerOutletProfile from '../assets-src/roadster2/lower-outlet-photo-profile.json' with { type: 'json' };

// Shared cross-car surfaces sculpt the nose and layered tail of photos 01/05/06 without
// touching the collision hull or the NITRO emitter's four immutable anchors.
const dark = new THREE.MeshStandardMaterial({ color: '#090d11', metalness: .25, roughness: .29 });
// Lighter satin carbon, so the near-black tunnel mouths and vanes read against it (photo 01).
const carbon = new THREE.MeshStandardMaterial({ color: '#2b343a', metalness: .32, roughness: .42 });
const headlampMaterial = new THREE.MeshStandardMaterial({ color: '#d1eff3', emissive: '#9abfc8', emissiveIntensity: .9, roughness: .2, side: THREE.DoubleSide });
const bankDark = new THREE.MeshStandardMaterial({ color: '#080b0e', metalness: .31, roughness: .42 });
const edgeCarbon = new THREE.MeshStandardMaterial({ color: '#363b3b', metalness: .38, roughness: .36 });
// Matte, so the diffuser tunnels and splitter read as dark carbon instead of mirroring the sky.
const matteCarbon = new THREE.MeshStandardMaterial({ color: '#06080a', metalness: 0, roughness: .92 });
const outletSatin = new THREE.MeshStandardMaterial({ color: '#2d3238', metalness: .24, roughness: .48 });
const fenderRed = new THREE.MeshStandardMaterial({ color: '#743239', roughness: .5 });

// `edge` is |x| / span, shared by every sheet of one fascia so stacked layers stay parallel.
function curvedSheet(xs, span, high, low, depth, front = false, lowDepth = depth) {
  const vertices = [], indices = [];
  xs.forEach(x => {
    const edge = Math.abs(x) / span;
    vertices.push(x, high(edge), depth(edge), x, low(edge), lowDepth(edge));
  });
  for (let i = 0; i < xs.length - 1; i++) {
    const a = i*2, b = a+1, c = a+2, d = a+3;
    indices.push(...(front ? [a,c,b,b,c,d] : [a,b,c,b,d,c]));
  }
  return indexed(vertices, indices);
}

function indexed(vertices, indices) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// A plan-view outline (x, z) extruded downward from `top` by `height`; indexed so it can
// batch with the other static trim of its material.
function slab(plan, top, height) {
  const shape = new THREE.Shape(plan.map(([x, z]) => new THREE.Vector2(x, z)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
  geo.rotateX(Math.PI / 2);
  geo.translate(0, top, 0);
  return mergeVertices(geo);
}

// Front (cfe958e3): white hood down to the hairline DRL; below it a satin-carbon band, a black
// lower intake and a thin splitter. The band stops at x=±.80 so the white corner pillars stay,
// and its shallow curve stays ahead of the body's flat front cap (z=-2.48).
const satinCarbon = new THREE.MeshStandardMaterial({ color: '#222b31', metalness: .2, roughness: .37 });
const frontXs = [-1.05,-.86,-.65,-.32,0,.32,.65,.86,1.05].map(x => x * .762);
const frontFascia = curvedSheet(frontXs, .8, edge => .6 - .012*edge, edge => .385 + .03*edge,
  edge => -2.497 + .012*edge*edge, true);
// 2026 Tesla release: the closed corner lamps aren't the DRL. Put the continuous
// white emitter between two lips, viewed just inside the bonnet/fascia seam.
const drlXs = [-.875,-.66,-.44,-.22,0,.22,.44,.66,.875];
const noseLightCenter = edge => .619 + .004 * edge ** 2;
const noseLightDepth = edge => -2.515 + .037 * edge ** 2;
const lightSlot = (upper, lower, inset) => curvedSheet(drlXs, .875,
  edge => noseLightCenter(edge) + upper, edge => noseLightCenter(edge) + lower,
  edge => noseLightDepth(edge) - inset, true);
const drlLight = lightSlot(.005,-.005,0);
const drlUpperLip = lightSlot(.015,.005,.003);
const drlLowerLip = lightSlot(-.005,-.017,.003);
const drlMaterial = new THREE.MeshStandardMaterial({
  color: '#dce8eb', emissive: '#dbe9ee', emissiveIntensity: .58,
  metalness: .13, roughness: .26,
});
const intakeSlot = new THREE.BoxGeometry(1.1,.07,.03).translate(0,.45,-2.505);
const splitter = new THREE.BoxGeometry(1.84,.028,.16).translate(0,.392,-2.5);

// Mirrored triangle/quad: `side` picks the winding that faces the viewer on that side.
const sideGeometry = (vertices, side) => indexed(vertices, vertices.length === 9
  ? (side < 0 ? [0,2,1] : [0,1,2])
  : (side < 0 ? [0,1,2,0,2,3] : [0,2,1,0,3,2]));
// Recessed triangular corner lamps echo the angled nose of the reference prototype.
const lampPockets = [-1,1].map(side => sideGeometry([
  side*.840,.750,-2.170, side*1.035,.760,-2.080, side*.950,.560,-2.370,
], side));
const lampLenses = [-1,1].map(side => sideGeometry([
  side*.878,.689,-2.253, side*.993,.686,-2.195, side*.949,.633,-2.323,
], side));
const cornerIntakes = [-1,1].map(side => sideGeometry([
  side*.74,.535,-2.435, side*1.00,.545,-2.315, side*.945,.465,-2.285, side*.76,.455,-2.435,
], side));
const fenderCamera = [-1,1].map(side=>sideGeometry([
  side*1.194,.795,-.860, side*1.180,.823,-.665, side*1.180,.756,-.665, side*1.190,.747,-.821,
], -side));
const fenderInsert = [-1,1].map(side=>sideGeometry([
  side*1.196,.792,-.849, side*1.194,.798,-.799, side*1.194,.767,-.799, side*1.196,.761,-.825,
], -side));

// Photo 01 rear: slot recess, protruding white shelf, clean recessed white scoop,
// then a black port bar over open diffuser tunnels framed by carbon.
const rearXs = [-1.04,-.92,-.70,-.36,0,.36,.70,.92,1.04];
const upperTailSlot = curvedSheet(rearXs, 1.04, () => 1.05, () => .875, edge => 2.44 - .04*edge*edge);
const rearShelf = slab([[-1.0,2.38],[1.0,2.38],[.98,2.47],[.6,2.50],[-.6,2.50],[-.98,2.47]], .88, .045);
const whiteScoop = curvedSheet(rearXs.slice(1,-1), .92, () => .835, edge => .715 + .085*edge**3,
  edge => 2.445 - .04*edge*edge, false, edge => 2.475 - .05*edge*edge);

// Photos 01/04: one round-crowned tunnel mouth under each port, webs left for the vanes.
const TUNNEL_SPRING = .44, TUNNEL_CROWN = .108;
function tunnelMouth(cx) {
  const half = .18, mouth = new THREE.Path();
  mouth.moveTo(cx-half,.33);
  mouth.lineTo(cx+half,.33);
  mouth.lineTo(cx+half,TUNNEL_SPRING);
  mouth.absellipse(cx,TUNNEL_SPRING,half,TUNNEL_CROWN,0,Math.PI,false);
  mouth.closePath();
  return mouth;
}

function perforatedRear(width, low, high, radius, frontZ, curvature, tunnels) {
  const outline = new THREE.Shape();
  outline.moveTo(-width,low);
  outline.lineTo(width,low);
  outline.lineTo(width,high);
  outline.lineTo(-width,high);
  outline.closePath();
  for (const port of REAR_PORTS) {
    const hole = new THREE.Path();
    hole.absarc(port.position[0],port.position[1],radius,0,Math.PI*2,true);
    outline.holes.push(hole);
  }
  if (tunnels) outline.holes.push(...REAR_PORTS.map(port => tunnelMouth(port.position[0])));
  // Keep the large lower cover contours lightweight; the separate bronze hardware still
  // retains its original round meshes and the smaller box keeps the 8k fallback budget.
  const geometry = new THREE.ShapeGeometry(outline,tunnels ? 11 : 16);
  const points = geometry.getAttribute('position');
  for (let i=0; i<points.count; i++) {
    const edge = points.getX(i)/width;
    points.setZ(i,frontZ-curvature*edge*edge);
  }
  geometry.computeVertexNormals();
  return geometry;
}
const lowerValance = perforatedRear(1.04,.30,.735,.076,2.455,.045,true);
const portBank = perforatedRear(.80,.565,.722,.076,2.478,.03);
// The four lower game outlets are solid-looking graphite stubs with an open throat,
// not perforations in one flat plate. The visible shoulder sits lower than the lip as in the rear photo.
// The dark nozzles are separate from the upper bronze row.
const lowerOutlets = (() => {
  const { segments, rings } = lowerOutletProfile;
  const vertices = [], indices = [];
  for (const [cx, cy, cz] of lowerOutletProfile.procedural.centers) {
    const base = vertices.length / 3;
    for (const [rx, ry, dz, dy] of rings) {
      for (let i = 0; i < segments; i++) {
        const a = i * 2 * Math.PI / segments;
        vertices.push(cx + rx * Math.cos(a), cy + dy + ry * Math.sin(a), cz + dz);
      }
    }
    for (let r = 0; r < rings.length-1; r++) {
      for (let i = 0; i < segments; i++) {
        const a = base+r*segments+i, b = base+r*segments+(i+1)%segments, c = a+segments, d = b+segments;
        indices.push(a,b,c,b,d,c);
      }
    }
  }
  return indexed(vertices, indices);
})();
// Five shared swept fences frame four tunnels, one under each port.
const rearVaneGeometry = (() => {
  const profile = [[.29,2.00],[.29,2.38],[.30,2.44],[.33,2.47],[.56,2.47]];
  const vertices = [], indices = [];
  for (const x of [-.0175,.0175]) for (const [y,z] of profile) vertices.push(x,y,z);
  for (let i = 1; i < profile.length-1; i++) {
    indices.push(0,i+1,i,profile.length,profile.length+i,profile.length+i+1);
  }
  for (let i = 0; i < profile.length; i++) {
    const j = (i+1)%profile.length;
    indices.push(i,j,profile.length+i,j,profile.length+j,profile.length+i);
  }
  return indexed(vertices, indices);
})();
// The tunnels close against a back wall just ahead of the body's flat rear cap (z 2.37);
// the roof continues under the floor toward the rear axle.
const tunnelBack = new THREE.BoxGeometry(1.66,.26,.01);
const tunnelRoof = new THREE.BoxGeometry(1.60,.02,.40);
const tailBlade = new THREE.BoxGeometry(.03,.20,.15);
const cornerMarker = new THREE.BoxGeometry(.02,.025,.08);

// A black rear quarter flows out of the white rear wheel shoulder into the
// deeper diffuser. Keep its leading edge behind the animated rear wheel.
const rearQuarterCuts = [-1,1].map(side => sideGeometry([
  side*1.174,.605,1.84, side*1.09,.78,2.35,
  side*1.09,.34,2.35, side*1.174,.30,1.84,
], -side));

const add = (group, geometry, material, name) => {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  group.add(mesh);
  return mesh;
};

export function addReferenceFront(group, materials, trace) {
  add(group, frontFascia, satinCarbon, 'Roadster sculpted front fascia');
  add(group, intakeSlot, dark, 'Roadster lower intake');
  add(group, splitter, dark, 'Roadster front splitter');
  add(group, drlUpperLip, bankDark, 'Roadster front light slit upper lip');
  add(group, drlLowerLip, bankDark, 'Roadster front light slit lower lip');
  add(group, drlLight, drlMaterial, 'Roadster front light blade');
  const concealed = new THREE.Group();
  concealed.name = 'Roadster concealed headlamp assembly';
  concealed.visible = false;
  group.add(concealed);
  [-1,1].forEach((side, i) => {
    trace(group, [
      [side*.51,.625,-2.38], [side*.69,.70,-1.98],
      [side*.83,.81,-1.54], [side*.88,.94,-1.20],
    ], .008, materials.paint, 'Roadster hood crease');
    add(group, cornerIntakes[i], satinCarbon, 'Roadster corner intake');
    add(concealed, lampPockets[i], dark, 'Roadster headlamp pocket');
    add(concealed, lampLenses[i], headlampMaterial, 'Roadster triangular headlamp');
    add(group, fenderCamera[i], bankDark, 'Roadster front-fender camera housing');
    add(group, fenderInsert[i], fenderRed, 'Roadster front-fender marker insert');
  });
}

function shapeRoadsterTailLight(group) {
  const light = group.userData.rearLight?.group;
  if (!light) return;
  const core = light.getObjectByName('Rear LED core');
  const glow = light.getObjectByName('Rear LED glow');
  const strip = (object, height) => {
    const original = object.geometry;
    const geometry = new THREE.PlaneGeometry(2.08, height, 32, 1);
    const vertices = geometry.getAttribute('position');
    const curved = original.getAttribute('position');
    for (let i=0; i<vertices.count; i++) vertices.setZ(i, curved.getZ(i));
    geometry.computeVertexNormals();
    object.geometry = geometry;
    original.dispose();
  };
  strip(core, .010);
  strip(glow, .055);
  core.material.color.set('#ed1924');
  core.material.emissive.set('#f71923');
}

export function addReferenceRear(group, materials, trace) {
  shapeRoadsterTailLight(group);
  add(group, upperTailSlot, dark, 'Roadster black rear light recess');
  add(group, rearShelf, materials.paint, 'Roadster rear shelf');
  add(group, whiteScoop, materials.paint, 'Roadster curved rear fascia');
  add(group, lowerValance, carbon, 'Roadster curved rear valance');
  add(group, portBank, bankDark, 'Roadster machined four-port surround');
  trace(group, [
    [-.80,.725,2.455],[-.40,.725,2.478],[0,.725,2.483],
    [.40,.725,2.478],[.80,.725,2.455],
  ],.008,edgeCarbon,'Roadster port bank upper lip');
  trace(group, [
    [-.80,.562,2.455],[-.40,.562,2.478],[0,.562,2.483],
    [.40,.562,2.478],[.80,.562,2.455],
  ],.008,edgeCarbon,'Roadster port bank lower lip');
  // Crisp painted edge where the shelf meets the light slot.
  trace(group, [
    [-.98,.881,2.47],[-.6,.881,2.50],[0,.881,2.50],
    [.6,.881,2.50],[.98,.881,2.47],
  ], .006, materials.paint, 'Roadster rear light edge');
  [-1,1].forEach((side, i) => {
    add(group,rearQuarterCuts[i],carbon,'Roadster rear quarter carbon cut');
    add(group,tailBlade,materials.paint,'Roadster tail blade').position.set(side*1.045,.965,2.43);
    const marker = add(group,cornerMarker,materials.light,'Roadster rear corner marker');
    marker.position.set(side*1.105,.735,2.28);
    marker.rotation.y = -side*.163;
  });

  add(group,tunnelBack,matteCarbon,'Roadster diffuser tunnel back').position.set(0,.44,2.385);
  add(group,lowerOutlets,outletSatin,'Roadster recessed lower jet outlets');
  const roof = add(group,tunnelRoof,matteCarbon,'Roadster deep rear diffuser');
  roof.position.set(0,.345,2.185);
  roof.rotation.x = -.227;
  for (const x of [-.80,-.42,0,.42,.80]) {
    add(group,rearVaneGeometry,matteCarbon,'Roadster diffuser vane').position.x = x;
  }
}
