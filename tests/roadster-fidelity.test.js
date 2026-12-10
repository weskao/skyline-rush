import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { CAR_STYLES, makeCar, poseWing, stepWing } from '../src/car-model.js';
import { REAR_PORTS } from '../src/aero-vfx.js';
import { addRoadsterTrim } from '../src/roadster-fidelity.js';
import { parseGlb } from '../scripts/assets/check-glb.mjs';

const rawTrim = () => {
  const group = new THREE.Group();
  addRoadsterTrim(group, {
    paint: new THREE.MeshPhysicalMaterial({ color: '#e6e9e7' }),
    black: new THREE.MeshStandardMaterial({ color: '#101923' }),
    white: new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    light: new THREE.MeshBasicMaterial({ color: '#ff1616' }),
  });
  return group;
};

const roadster = () => makeCar(CAR_STYLES.roadster);
const named = (root, name) => {
  const matches = [];
  root.traverse(node => {
    if (node.name === name) matches.push(node);
    for (const label of node.userData.mergedPartNames ?? []) if (label === name) matches.push(node);
  });
  return matches;
};

test('Roadster 2 body has a sculpted multi-section shell and physical pearl finish', () => {
  const car = roadster();
  const body = car.userData.body;
  assert.ok(body.geometry.attributes.position.count >= 200, 'flat four-corner stations cannot reproduce the wedge or shoulders');
  assert.ok(body.material instanceof THREE.MeshPhysicalMaterial);
  assert.ok(body.material.clearcoat >= 0.7);
  assert.ok(body.material.roughness <= 0.28);
  assert.equal(body.material.color.getHexString(), 'e6e9e7');
  const positions = body.geometry.attributes.position;
  for (let i = 0; i < positions.count; i++)
    assert.ok([positions.getX(i), positions.getY(i), positions.getZ(i)].every(Number.isFinite), 'no NaN body vertices');
  const bounds = new THREE.Box3().setFromObject(car);
  assert.ok(bounds.max.x <= 1.3 && bounds.min.x >= -1.3, 'retain existing collision envelope');
  assert.ok(bounds.max.z < 2.8 && bounds.min.z > -2.8);
  assert.ok(bounds.min.y >= 0, 'no body or wheel sinking below the road');
});

test('Roadster has tapered gold-glazed canopy, restrained hood creases and faceted side rockers', () => {
  const car = roadster();
  const canopy = car.children.find(node => node.isMesh && node.geometry === CAR_STYLES.roadster.cabin);
  assert.ok(canopy);
  assert.ok(canopy.material instanceof THREE.MeshPhysicalMaterial, 'not metallic opaque window paint');
  assert.ok(canopy.material.roughness < 0.2);
  assert.ok(canopy.geometry.attributes.position.count >= 16, 'continuous fastback glazing');
  assert.equal(named(car, 'Roadster hood crease').length, 2);
  assert.equal(named(car, 'Roadster sculpted rocker').length, 2);
  assert.equal(named(car, 'Roadster front light blade').length, 1, 'photo 05: one hairline light blade across the nose');
  assert.equal(named(car, 'Roadster front slit lamp').length, 0, 'the blade replaces the two corner slits');
  assert.equal(named(car, 'Roadster triangular headlamp').length, 2, 'both tucked-away triangular corner lights');
});

test('Roadster nose face below the light blade is dark fascia, never flat white paint', () => {
  // Reference 05/07: white hood above the blade; carbon band, black intake and splitter below it.
  const car = roadster();
  car.updateMatrixWorld(true);
  const paint = car.userData.body.material;
  const ray = new THREE.Raycaster();
  for (const x of [-.7, -.35, 0, .35, .7]) for (const y of [.42, .5, .58]) {
    ray.set(new THREE.Vector3(x, y, -4), new THREE.Vector3(0, 0, 1));
    const hit = ray.intersectObject(car, true)[0];
    assert.ok(hit, `nose face at x=${x} y=${y}`);
    assert.notEqual(hit.object.material, paint, `white paint shows on the nose face at x=${x} y=${y}`);
  }
  assert.equal(named(car, 'Roadster front splitter').length, 1);
});

test('Roadster rear fascia has a moving wide aerofoil, quad recessed thrusters and real diffuser vanes', () => {
  const car = roadster();
  const wing = car.userData.wing;
  assert.equal(named(car, 'Roadster aerofoil').length, 1);
  assert.equal(wing.userData.lift, 0.16, 'short struts: the raised wing sits low over the deck (rear reference photo)');
  assert.ok(wing.position.z >= 2.08, 'wing rests as a deck lip near the photographed tail edge');
  assert.ok(wing.parent === car);
  const ports = named(car, 'Roadster recessed thruster');
  assert.equal(ports.length, REAR_PORTS.length);
  ports.forEach((port, index) => assert.ok(Math.abs(port.position.x - REAR_PORTS[index].position[0]) < 0.001));
  assert.ok(named(car, 'Roadster diffuser vane').length >= 5);
  assert.ok(car.userData.rearLight?.group?.parent === car, 'shared animated brake light remains connected');
});

test('photo-matched Roadster has six primary spokes on four shared, animatable rims', () => {
  const car = roadster();
  const wheels = car.userData.wheels;
  assert.equal(wheels.length, 4);
  assert.ok(wheels.every(w => named(w, 'Roadster aero spoke assembly').length === 1));
  assert.ok(wheels.every(w => named(w, 'Roadster aero inset').length === 1));
  assert.ok(wheels.every(w => w.parent === car));
  assert.equal(car.userData.jets.parent, car, 'flight jets unchanged');
  const spokeMeshes=wheels.map(w=>named(w,'Roadster aero spoke assembly')[0]);
  assert.ok(spokeMeshes.every(mesh=>mesh.geometry===spokeMeshes[0].geometry),'all four rims share one blade geometry');
  const pos=spokeMeshes[0].geometry.getAttribute('position');
  const spokeTips=[];
  for(let i=0;i<pos.count;i++){
    if(Math.hypot(pos.getY(i),pos.getZ(i))>.345)spokeTips.push(Math.atan2(pos.getZ(i),pos.getY(i)));
  }
  assert.equal(spokeTips.length,12,'six faceted blades, with two rim tips per blade');
});

test('photo-matched marker and four lower jet outlets are distinct from the static rear exhaust mounts', () => {
  const detail=rawTrim();
  assert.equal(named(detail,'Roadster front-fender camera housing').length,2);
  assert.equal(named(detail,'Roadster front-fender marker insert').length,2);
  detail.updateMatrixWorld(true);
  const ducts=named(detail,'Roadster recessed lower jet outlets');
  assert.equal(ducts.length,1,'one batch for all four hollow mouths');
  const ray=new THREE.Raycaster();
  for(const port of REAR_PORTS){
    ray.set(new THREE.Vector3(port.position[0],.418,4),new THREE.Vector3(0,0,-1));
    assert.equal(ray.intersectObject(ducts[0]).length,0,'open throat beneath each upper nozzle');
    ray.set(new THREE.Vector3(...port.position),new THREE.Vector3(0,0,-1));
    assert.equal(ray.intersectObject(ducts[0]).length,0,'no overlapping lower mouth at the upper jet anchor');
  }
});

test('both shipping Roadster LODs expose the observed fender markers without moving rig roots', () => {
  for(const filename of ['roadster2.glb','roadster2-low.glb']){
    const bytes=readFileSync(new URL('../public/models/cars/roadster2/'+filename,import.meta.url));
    const json=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)));
    const roots=json.scenes[json.scene??0].nodes.map(i=>json.nodes[i].name);
    assert.ok(roots.includes('front_fender_camera_housings'),filename);
    assert.ok(roots.includes('front_fender_marker_inserts'),filename);
    for(const name of ['wing','wheel_fl','nozzle_rear_01','nozzle_rear_04']) assert.ok(roots.includes(name),name);
    assert.ok(json.extensionsUsed.includes('KHR_texture_basisu'),filename+' keeps the baked textures');
  }
});

test('Other vehicle styles preserve their original model material and geometry contracts', () => {
  for (const name of ['nova', 'orbit', 'apex', 'commuter']) {
    const car = makeCar(CAR_STYLES[name]);
    assert.ok(car.userData.body.material instanceof THREE.MeshStandardMaterial, name);
    assert.equal(car.userData.wheels.length, 4, name);
    assert.equal(named(car, 'Roadster recessed thruster').length, 0, name);
  }
});

const box = mesh => { mesh.updateWorldMatrix(true, true); return new THREE.Box3().setFromObject(mesh); };

test('Roadster nose face below the light blade is dark fascia, never flat white paint', () => {
  // Reference 05/07: white hood above the blade; carbon band, black intake and splitter below it.
  const car = roadster();
  car.updateMatrixWorld(true);
  const paint = car.userData.body.material;
  const ray = new THREE.Raycaster();
  for (const x of [-.7, -.35, 0, .35, .7]) for (const y of [.42, .5, .58]) {
    ray.set(new THREE.Vector3(x, y, -4), new THREE.Vector3(0, 0, 1));
    const hit = ray.intersectObject(car, true)[0];
    assert.ok(hit, `nose face at x=${x} y=${y}`);
    assert.notEqual(hit.object.material, paint, `white paint shows on the nose face at x=${x} y=${y}`);
  }
  assert.equal(named(car, 'Roadster front splitter').length, 1);
  assert.equal(named(car, 'Roadster lower intake').length, 1);
});

test('the windscreen base sits on the low hood at the cowl, neither buried nor floating', () => {
  const car = roadster();
  car.updateMatrixWorld(true);
  const [cowl] = new THREE.Raycaster(new THREE.Vector3(0, 3, -1.32), new THREE.Vector3(0, -1, 0)).intersectObject(car.userData.body);
  const canopy = CAR_STYLES.roadster.cabin.getAttribute('position');
  let base = -Infinity;
  for (let n = 0; n < canopy.count; n++) if (Math.abs(canopy.getZ(n) + 1.32) < .001) base = Math.max(base, canopy.getY(n));
  assert.ok(base - cowl.point.y >= 0 && base - cowl.point.y <= .025,
    `windscreen base ${base} sits just on the hood ${cowl.point.y}`);
});

test('Roadster rear reference layers an inset black lamp recess above a curved painted panel', () => {
  const car = roadster();
  const detail = rawTrim();
  assert.equal(named(detail, 'Roadster black rear light recess').length, 1);
  const fascia = named(detail, 'Roadster curved rear fascia');
  assert.equal(fascia.length, 1);
  assert.equal(fascia[0].material.color.getHexString(), 'e6e9e7', 'lower rear panel must be pearl paint');
  assert.equal(named(detail, 'Roadster curved rear valance').length, 1);
  const quarters = named(detail, 'Roadster rear quarter carbon cut');
  assert.equal(quarters.length, 2, 'rear-quarter reference shows black cutaway on both flanks');
  for (const panel of quarters) {
    const bounds = new THREE.Box3().setFromObject(panel);
    assert.ok(bounds.min.z >= 1.78, 'carbon taper starts behind the rear wheel arch');
    assert.ok(bounds.max.x <= 1.3 && bounds.min.x >= -1.3);
  }
  const led = car.userData.rearLight.group;
  const black = led.getObjectByName('Rear LED black panel');
  const core = led.getObjectByName('Rear LED core');
  assert.ok(black && core);
  assert.ok(black.geometry.parameters.height >= 0.17, 'black light slot is taller than the thin LED');
  assert.ok(core.geometry.parameters.height <= 0.020, 'rear illumination stays a hairline');
  assert.ok(led.position.z >= 2.40, 'LED sits in front of the recessed black rear panel');
});

test('four recessed NITRO ports and diffuser form the lower rear without changing flight anchors', () => {
  const car = roadster();
  const nozzles = named(car, 'Roadster recessed thruster');
  assert.equal(nozzles.length, REAR_PORTS.length);
  nozzles.forEach((port, i) => {
    assert.deepEqual(port.position.toArray().slice(0, 2), REAR_PORTS[i].position.slice(0, 2));
    assert.equal(port.name, 'Roadster recessed thruster');
  });
  assert.equal(named(rawTrim(), 'Roadster deep rear diffuser').length, 1);
  assert.ok(named(car, 'Roadster diffuser vane').length >= 5);
  assert.equal(named(car, 'Roadster aerofoil').length, 1);
  assert.equal(car.userData.wing.userData.lift, 0.16);
});

test('rear diffuser valance has real cutouts so all four recessed nozzle barrels remain visible', () => {
  const detail = rawTrim();
  const valance = named(detail, 'Roadster curved rear valance')[0];
  assert.ok(valance, 'rear lower valance exists');
  detail.updateMatrixWorld(true);
  for (const port of REAR_PORTS) {
    const [x, y] = port.position;
    const ray = new THREE.Raycaster(new THREE.Vector3(x, y, 3), new THREE.Vector3(0, 0, -1));
    assert.equal(ray.intersectObject(valance, false).length, 0,
      `valance must be cut away at x=${x} for the physical thruster recess`);
  }
  const intact = new THREE.Raycaster(new THREE.Vector3(0, .64, 3), new THREE.Vector3(0, 0, -1));
  assert.ok(intact.intersectObject(valance, false).length > 0, 'structural valance remains between ports');
  const tunnel = new THREE.Raycaster(new THREE.Vector3(.21, .45, 3), new THREE.Vector3(0, 0, -1));
  assert.equal(tunnel.intersectObject(valance, false).length, 0, 'photo 06/13: diffuser tunnels open below the port bar');
  const car = roadster();
  car.updateMatrixWorld(true);
  const [behind] = tunnel.intersectObject(car, true);
  assert.ok(behind && behind.object.material !== car.userData.body.material && behind.object.material.color.r < .1,
    'a dark tunnel back closes the opening instead of showing the white body cap');
});

test('looking straight into each rear port shows a dark bore, never the white body behind it', () => {
  const car = roadster();
  car.updateMatrixWorld(true);
  for (const port of REAR_PORTS) {
    const [x, y] = port.position;
    const [first] = new THREE.Raycaster(new THREE.Vector3(x, y, 4), new THREE.Vector3(0, 0, -1)).intersectObject(car, true);
    assert.ok(first, `port ${x} hits something`);
    assert.notEqual(first.object.material, car.userData.body.material, `port ${x} bore must not end on paint`);
    assert.ok(first.object.material.color.r < .2, `port ${x} bore reads dark, got ${first.object.name}`);
  }
});

test('rear has an uninterrupted painted scoop between the white shelf and black port bar', () => {
  const detail = rawTrim();
  const [shelf] = named(detail, 'Roadster rear shelf');
  const [scoop] = named(detail, 'Roadster curved rear fascia');
  assert.equal(named(detail, 'Roadster blank rear plate').length,0,'the game car has no rear plate');
  const [bank] = named(detail, 'Roadster machined four-port surround');
  assert.ok(shelf && scoop && bank);
  const [sh, sc, bk] = [shelf, scoop, bank].map(box);
  const slot = box(detail.userData.rearLight.group.getObjectByName('Rear LED black panel'));
  assert.ok(slot.min.y >= sh.max.y - .005 && sh.min.y >= sc.max.y - .005, 'shelf sits directly under the slot, scoop under the shelf');
  assert.ok(sc.min.y >= bk.max.y - .015,'painted surface stays over the port bar');
  assert.ok(sh.max.z > sc.max.z, 'the shelf protrudes past the recessed scoop');
  assert.ok(Math.max(...REAR_PORTS.map(p => p.position[1])) < sc.min.y, 'ports sit below the white scoop, in black');
  assert.equal(named(detail, 'Roadster tail blade').length, 2, 'white fins close both slot ends');
  const markers = named(detail, 'Roadster rear corner marker');
  assert.equal(markers.length, 2, 'red markers on top of both carbon corner pods');
  assert.ok(markers.every(m => m.material.color.r > m.material.color.g * 4));
});

test('both authored LODs render the clean tail mesh without moving the rear ports', () => {
  for(const file of ['roadster2.glb','roadster2-low.glb']){
    const bytes=readFileSync(new URL('../public/models/cars/roadster2/'+file,import.meta.url));
    const json=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)));
    const tail=json.nodes.find(n=>n.name==='tail_panels');
    const [primitive]=json.meshes[tail.mesh].primitives;
    assert.ok(json.accessors[primitive.indices].count<=300,file+' has only bumper surfaces');
    assert.equal(json.materials[primitive.material].name,'roadster_tail_clean_paint',file);
    const roots=json.scenes[json.scene??0].nodes.map(i=>json.nodes[i].name);
    assert.equal(roots.filter(n=>n==='tail_panels').length,1,file);
    assert.ok(roots.includes('nozzle_rear_04'),file);
  }
});

// Leading and trailing edge of the aerofoil's top surface, in car space.
const wingEdges = (car, aerofoil) => {
  car.updateMatrixWorld(true);
  const local = new THREE.Box3().setFromBufferAttribute(aerofoil.geometry.getAttribute('position'));
  const [lead, trail] = [local.min.z, local.max.z].map(z => aerofoil.localToWorld(new THREE.Vector3(0, local.max.y, z)));
  return { lead, trail, degrees: THREE.MathUtils.radToDeg(Math.atan2(trail.y - lead.y, trail.z - lead.z)) };
};

const wingParts = car => {
  const { wing } = car.userData;
  return { wing, aerofoil: named(wing, 'Roadster aerofoil')[0], tips: named(wing, 'Roadster wing tip') };
};

test('opening keeps the leading edge on the deck and tilts only the rear up to about 35 degrees (photo 04)', () => {
  const car = roadster();
  const { wing, aerofoil, tips } = wingParts(car);
  assert.equal(tips.length, 2);
  assert.equal(named(wing, 'Roadster wing swan-neck struts').length, 1);
  assert.equal(named(car, 'Roadster wing bay').length, 1, 'black bay is revealed under the raised wing');
  poseWing(wing, 0, 0);
  const stowed = wingEdges(car, aerofoil);
  const floor = box(aerofoil).min.y;
  assert.ok(Math.abs(stowed.degrees) < 2, `stowed wing is the flat deck lid, got ${stowed.degrees}`);
  assert.ok(tips.every(tip => tip.rotation.z === 0), 'stowed tips stay flat as the deck lid');
  poseWing(wing, .5, 0);
  const half = wingEdges(car, aerofoil);
  assert.ok(half.degrees > 10 && half.degrees < 40, `half-way the blade is already tilting, got ${half.degrees}`);
  poseWing(wing, .25, 0);
  assert.ok(tips.every(tip => Math.abs(tip.rotation.z) < .05), 'tips wait until the blade clears the fenders');
  poseWing(wing, 1, 0);
  const open = wingEdges(car, aerofoil);
  assert.ok(open.degrees >= 32 && open.degrees <= 38, `opened airbrake angle ${open.degrees} must be about 35 degrees`);
  assert.ok(Math.abs(open.lead.y - stowed.lead.y) < .03 && Math.abs(open.lead.z - stowed.lead.z) < .05,
    'the leading edge stays almost on the deck');
  assert.ok(open.trail.y - stowed.trail.y > .2 && open.trail.z > open.lead.z, 'only the rear of the blade swings up and back');
  assert.ok(box(aerofoil).min.y >= floor - .005, 'the blade never dips into the deck');
  assert.ok(tips.every(tip => Math.abs(tip.rotation.z) > .9), 'opened tips fold into endplates');
  assert.equal(Math.sign(tips[0].rotation.z), -Math.sign(tips[1].rotation.z), 'tips fold symmetrically');
  // Unmerged trim: in the car the bay shares one batched mesh with the glass surround.
  const bay = box(named(rawTrim(), 'Roadster wing bay')[0]);
  const rams = box(named(wing, 'Roadster wing actuators')[0]);
  assert.ok(rams.min.y < bay.max.y + .03, 'actuator rams rise out of the bay');
  assert.ok(rams.max.y > open.lead.y + .08, 'actuator rams push the tilted blade up, not hang under the hinge');
  poseWing(wing, 0, 0);
  const struts = box(named(wing, 'Roadster wing swan-neck struts')[0]);
  assert.ok(struts.max.y < box(aerofoil).min.y + .05 && struts.min.y < .8, 'stowed struts hide in the body');
});

test('raised on short struts, the wing lifts only a little at a shallow angle (rear reference photo)', () => {
  const car = roadster();
  const { wing, aerofoil, tips } = wingParts(car);
  poseWing(wing, 0, 0);
  const stowed = wingEdges(car, aerofoil);
  poseWing(wing, 0, 1);
  const raised = wingEdges(car, aerofoil);
  const rise = raised.lead.y - stowed.lead.y;
  assert.ok(rise >= .08 && rise <= .2, `struts lift the wing ${rise}, well below the old .34`);
  assert.ok(raised.degrees >= 5 && raised.degrees <= 20, `raised blade keeps a shallow angle, got ${raised.degrees}`);
  assert.ok(tips.every(tip => Math.abs(tip.rotation.z) > .9), 'raised tips fold into endplates');
  const bay = box(named(rawTrim(), 'Roadster wing bay')[0]);
  assert.ok(box(named(wing, 'Roadster wing swan-neck struts')[0]).min.y < bay.min.y, 'raised struts still reach into the bay');
  poseWing(wing, 1, 1);
  const both = wingEdges(car, aerofoil);
  assert.ok(both.degrees >= 32 && both.degrees <= 38 && both.lead.y - stowed.lead.y >= .08, 'boost in flight: raised and opened');
});

// world.js's per-frame wing update at 60 fps; each entry is the blade angle in degrees.
const run = (car, aerofoil, seconds, open, raise = false) => Array.from({ length: Math.round(seconds * 60) }, () => {
  stepWing(car.userData.wing, open, raise, 1 / 60);
  return wingEdges(car, aerofoil).degrees;
});
const steps = angles => angles.slice(1).map((a, i) => Math.abs(a - angles[i]));

test('boost and NITRO open the wing smoothly, hold it between chained boosts and close it smoothly', () => {
  const car = roadster();
  const { aerofoil } = wingParts(car);
  const opening = [wingEdges(car, aerofoil).degrees, ...run(car, aerofoil, .8, true)];
  assert.ok(opening.at(-1) >= 32, `boost opens the wing within .8 s, got ${opening.at(-1)}`);
  assert.ok(Math.max(...steps(opening)) <= 3, 'no frame jumps more than 3 degrees');
  assert.ok(steps(opening)[0] < Math.max(...steps(opening)) / 4, 'eases in instead of snapping open');
  opening.forEach((a, n) => assert.ok(n === 0 || a >= opening[n - 1] - 1e-9, 'opening never stutters back'));
  // Chained boosts (NITRO chain, mini boosts): short gaps between bursts must not flap the wing shut.
  for (let burst = 0; burst < 4; burst++) {
    const gap = run(car, aerofoil, .3, false);
    assert.ok(Math.min(...gap) >= 32, `wing stays open between chained boosts, dipped to ${Math.min(...gap)}`);
    run(car, aerofoil, .4, true);
  }
  const closing = [wingEdges(car, aerofoil).degrees, ...run(car, aerofoil, 1.6, false)];
  assert.ok(closing.at(-1) < .5, `the wing stows again after the boost, got ${closing.at(-1)}`);
  assert.ok(Math.max(...steps(closing)) <= 3, 'closing is smooth');
  closing.forEach((a, n) => assert.ok(n === 0 || a <= closing[n - 1] + 1e-9, 'closing never stutters open'));
  // A new boost while the wing is closing reverses from the current pose instead of snapping.
  run(car, aerofoil, 1, true);
  const mid = run(car, aerofoil, .95, false).at(-1);
  assert.ok(mid > 5 && mid < 32, `caught mid-close at ${mid}`);
  const reopen = [mid, ...run(car, aerofoil, .8, true)];
  assert.ok(Math.max(...steps(reopen)) <= 3 && reopen.at(-1) >= 32, 'reopens smoothly from where it was');
});

test('flight raises the wing on its short struts and lowers it smoothly on landing', () => {
  const car = roadster();
  const { wing, aerofoil } = wingParts(car);
  const rest = wing.position.y;
  const heights = [];
  for (let n = 0; n < 60; n++) { stepWing(wing, false, true, 1 / 60); heights.push(wing.position.y); }
  assert.ok(wing.position.y - rest >= .14, `flight raises the wing, got ${wing.position.y - rest}`);
  assert.ok(wingEdges(car, aerofoil).degrees < 20, 'flight alone does not open the airbrake');
  for (let n = 0; n < 60; n++) { stepWing(wing, false, false, 1 / 60); heights.push(wing.position.y); }
  assert.ok(Math.abs(wing.position.y - rest) < 1e-9, 'landing lowers it back onto the deck');
  assert.ok(Math.max(...steps([rest, ...heights])) <= .012, 'no frame jumps the carriage');
});

test('painted trim shares the car body paint so Garage colours reach every painted part', () => {
  const car = makeCar(CAR_STYLES.roadster, '#ff0000');
  const paint = car.userData.body.material;
  const painted = car.children.filter(c => c.isMesh && (c.userData.mergedPartNames ?? []).includes('Roadster curved rear fascia'));
  assert.equal(painted.length, 1);
  assert.equal(painted[0].material, paint, 'rear fascia, shelf and lip follow previewAppearance');
  assert.ok(named(car.userData.wing, 'Roadster wing tip').every(t => t.material === paint));
});

test('four photo-reference rear thrusters are machined rings with dark recessed bores, not flat discs', () => {
  const detail = rawTrim();
  const ports = named(detail, 'Roadster recessed thruster');
  assert.equal(ports.length, 4);
  ports.forEach((port, i) => {
    assert.equal(port.position.x, REAR_PORTS[i].position[0]);
    assert.equal(port.position.y, REAR_PORTS[i].position[1]);
    const collar = port.getObjectByName('Roadster nozzle bevel collar');
    const lip = port.getObjectByName('Roadster nozzle satin lip');
    const throat = port.getObjectByName('Roadster nozzle recessed throat');
    const back = port.getObjectByName('Roadster nozzle shadow back');
    assert.ok(collar && lip && throat && back, `port ${i} must have physical layers`);
    assert.ok(new THREE.Box3().setFromBufferAttribute(lip.geometry.getAttribute('position')).max.x <= .08,
      'photo ports use restrained small rings rather than oversized exhaust openings');
    assert.ok(lip.material.metalness > .65, 'lip should read as muted machined metal');
    assert.ok(lip.position.z > throat.position.z && throat.position.z > back.position.z,
      'front metal lip, deep dark bore, rear shadow form actual depth');
    assert.ok(back.material.color.r < .12 && back.material.color.g < .12,
      'the bore has a dark base rather than a flat silver disc');
  });
  assert.equal(new Set(ports.map(p => p.children.find(c => c.name === 'Roadster nozzle satin lip').geometry)).size, 1,
    'four rims share cached GPU geometry');
});

test('a continuous dark four-port surround stays open at each jet, with curved top and lower lips', () => {
  const detail = rawTrim();
  const frame = named(detail, 'Roadster machined four-port surround');
  assert.equal(frame.length, 1);
  assert.equal(named(detail, 'Roadster port bank upper lip').length, 1);
  assert.equal(named(detail, 'Roadster port bank lower lip').length, 1);
  frame[0].updateMatrixWorld(true);
  for (const port of REAR_PORTS) {
    const [x, y] = port.position;
    const hits = new THREE.Raycaster(new THREE.Vector3(x,y,3),new THREE.Vector3(0,0,-1))
      .intersectObject(frame[0], false);
    assert.equal(hits.length, 0, `port ${x} must not be painted over by a flat panel`);
  }
  const between = new THREE.Raycaster(new THREE.Vector3(0,.64,3),new THREE.Vector3(0,0,-1));
  assert.ok(between.intersectObject(frame[0],false).length > 0,
    'continuous black frame must exist between the two central holes');
});

test('rear diffuser guides are sculpted swept fins, not five rectangular bricks', () => {
  const detail = rawTrim();
  const fins = named(detail, 'Roadster diffuser vane');
  assert.equal(fins.length, 5, 'preserve five evenly spaced aerodynamic channels');
  const sharedGeometry = fins[0].geometry;
  assert.ok(fins.every(fin => fin.geometry === sharedGeometry), 'share immutable vane geometry');
  assert.notEqual(sharedGeometry.type, 'BoxGeometry', 'rear reference fins have a tapered swept profile');
  const box = new THREE.Box3().setFromBufferAttribute(sharedGeometry.getAttribute('position'));
  assert.ok(box.max.z - box.min.z >= .42, 'fins reach toward the diffuser trailing edge');
  assert.ok(box.max.y - box.min.y >= .24, 'fins have visible lower channel depth');
});

test('a low fastback canopy starts at the hood cowl, so the nose shows no gap under the windscreen', () => {
  const glass = new THREE.Box3().setFromBufferAttribute(CAR_STYLES.roadster.cabin.getAttribute('position'));
  assert.ok(glass.max.y <= 1.36, `photo 14: roof stays low and sleek, got ${glass.max.y}`);
  const canopy = CAR_STYLES.roadster.cabin.getAttribute('position');
  const front = [];
  for (let n = 0; n < canopy.count; n++) if (canopy.getZ(n) <= glass.min.z + .001) front.push(canopy.getY(n));
  assert.ok(Math.max(...front) <= .85, `windscreen base meets the hood at the cowl, got ${Math.max(...front)}`);
  const car = roadster();
  car.updateMatrixWorld(true);
  const [hit] = new THREE.Raycaster(new THREE.Vector3(0, .9, -4), new THREE.Vector3(0, 0, 1)).intersectObject(car, true);
  assert.ok(hit && hit.object.material.roughness < .2 && hit.point.z < -.9, `looking at the cowl from ahead hits the windscreen, got ${hit?.object.name}`);
});

test('real wheel close-up: the pale aero disc sits behind dark squared blades', () => {
  const [wheel] = roadster().userData.wheels;
  const [inset] = named(wheel, 'Roadster aero inset');
  const [spokes] = named(wheel, 'Roadster aero spoke assembly');
  const luminance = (mesh,i) => {
    const colors=mesh.geometry.getAttribute('color');
    return .2126*colors.getX(i)+.7152*colors.getY(i)+.0722*colors.getZ(i);
  };
  const lip = inset.geometry.getAttribute('position');
  const outermost = Array.from({ length: lip.count }, (_, i) => i)
    .reduce((a, b) => lip.getX(a) > lip.getX(b) ? a : b);
  assert.ok(luminance(inset, outermost) > .55, 'the machined lip reads silver');
  assert.ok(luminance(inset,0)<.1, 'the centre well stays shaded');
  assert.ok(luminance(spokes,0)<.05 && luminance(spokes,8)>luminance(spokes,0), 'dark planes and alloy facets carry separate tones');
  const points = spokes.geometry.getAttribute('position');
  let tips = 0;
  for (let n = 0; n < points.count; n++) if (Math.hypot(points.getY(n), points.getZ(n)) > .345) tips++;
  assert.equal(tips, 12, 'six blades end in paired rim corners');
});

test('star spokes, pale disc and hub all spin with car speed via the wheel spin node', () => {
  const car = roadster();
  for (const wheel of car.userData.wheels) {
    const [spokes] = named(wheel, 'Roadster aero spoke assembly');
    const [inset] = named(wheel, 'Roadster aero inset');
    const tip = () => { spokes.updateWorldMatrix(true, false); return new THREE.Vector3(0, .318, .06).applyMatrix4(spokes.matrixWorld); };
    const before = tip();
    const insetBefore = inset.getWorldQuaternion(new THREE.Quaternion());
    wheel.children[2].rotation.x -= 30 * (1 / 60) / 0.44; // world.js spin step, 30 m/s for one frame
    assert.ok(tip().distanceTo(before) > .05, 'the star blades rotate, not just the disc behind them');
    assert.ok(inset.getWorldQuaternion(new THREE.Quaternion()).angleTo(insetBefore) > .5, 'the disc keeps spinning');
    assert.ok(Math.abs(tip().x - before.x) < 1e-9, 'spin stays about the axle');
  }
});

test('four arched diffuser tunnels open under the port bar, separated by the vane webs', () => {
  const detail = rawTrim();
  const [valance] = named(detail, 'Roadster curved rear valance');
  detail.updateMatrixWorld(true);
  const hits = (x, y) => new THREE.Raycaster(new THREE.Vector3(x, y, 3), new THREE.Vector3(0, 0, -1)).intersectObject(valance, false).length;
  for (const x of [-.61, -.21, .21, .61]) {
    assert.equal(hits(x, .42), 0, `tunnel at ${x} is open`);
    assert.equal(hits(x, .535), 0, `tunnel at ${x} keeps its rounded crown`);
    assert.ok(hits(x + Math.sign(x) * .165, .535) > 0, `tunnel at ${x} has rounded shoulders, not a square cut`);
  }
  for (const x of [-.42, 0, .42]) assert.ok(hits(x, .42) > 0, `a web stands behind the vane at ${x}`);
});

test('each bronze port sits in a dark recessed socket wider than its rim', () => {
  for (const port of named(rawTrim(), 'Roadster recessed thruster')) {
    const socket = port.getObjectByName('Roadster nozzle socket');
    const lip = port.getObjectByName('Roadster nozzle satin lip');
    assert.ok(socket, 'photo 01: a dark ring frames every port');
    const radius = geometry => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position')).max.x;
    assert.ok(radius(socket.geometry) > radius(lip.geometry) + .012);
    assert.ok(socket.material.color.r < .1 && socket.position.z < lip.position.z);
  }
});

test('Roadster rim seats the centre cap below a real concave face and six raised swept blades',()=>{
  const [wheel]=roadster().userData.wheels;
  const rim=wheel.getObjectByName('Roadster aero inset');
  const spokes=wheel.getObjectByName('Roadster aero spoke assembly');
  const hub=wheel.getObjectByName('Roadster recessed wheel cap');
  assert.ok(hub,'recessed centre cap must be a separate depth surface');
  rim.geometry.computeBoundingBox();spokes.geometry.computeBoundingBox();hub.geometry.computeBoundingBox();
  const face=rim.geometry.boundingBox,blade=spokes.geometry.boundingBox;
  assert.ok(face.max.x-face.min.x >= .04,'dished aero face, not a flat circle');
  assert.ok(blade.max.x-blade.min.x >= .045,'spoke height tapers down into the hub');
  assert.ok(face.max.x-hub.geometry.boundingBox.max.x >= .032,'cap is recessed below the outer lip');
  assert.ok(spokes.geometry.getAttribute('color'),'coloured side facets are real geometry');
  assert.ok(rim.geometry.getAttribute('color'),'rim lip and inner face have separate colour values');
});

function assertRoundedDishedWheel(tire, rim, hub) {
  const vertices = mesh => {
    mesh.updateMatrix();
    const position = mesh.geometry.getAttribute('position');
    return Array.from({ length: position.count }, (_, i) =>
      new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrix));
  };
  const tread = vertices(tire);
  const tireShape = new THREE.Box3().setFromPoints(tread);
  assert.ok(Math.abs(tireShape.max.x - tireShape.min.x - .27) < .001, 'keep the tire width');
  assert.ok(Math.abs(tireShape.max.y - .44) < .001, 'keep the rolling radius');
  const shoulder = new Set();
  for (const point of tread) {
    const axial = Math.abs(point.x);
    const radius = Math.hypot(point.y, point.z);
    if (axial > .1 && radius >= .39 && radius <= .439) shoulder.add(axial.toFixed(3));
  }
  assert.ok(shoulder.size >= 3, 'the sidewall must roll through a rounded shoulder into the tread');
  const outer = mesh => Math.max(...vertices(mesh).map(v => Math.abs(v.x)));
  assert.ok(outer(rim) - outer(hub) >= .065, 'center cap sits deep inside the machined lip');
}

test('fallback and shipping R2 wheels have a rounded shoulder and deep inset cap', async () => {
  for (const wheel of roadster().userData.wheels) {
    assertRoundedDishedWheel(wheel.children[0], wheel.getObjectByName('Roadster aero inset'),
      wheel.getObjectByName('Roadster recessed wheel cap'));
  }
  for (const file of ['roadster2.glb', 'roadster2-low.glb']) {
    const bytes = readFileSync(new URL('../public/models/cars/roadster2/' + file, import.meta.url));
    const { scene } = await parseGlb(bytes);
    for (const tag of ['fl', 'fr', 'rl', 'rr']) {
      const part = kind => scene.getObjectByName('wheel_' + tag + '_' + kind);
      assertRoundedDishedWheel(part('tire'), part('inset'), part('hub'));
    }
  }
});

test('High and Low authored Roadster models both use the dished finish in every original spin node',()=>{
  for(const file of ['roadster2.glb','roadster2-low.glb']){
    const bytes=readFileSync(new URL('../public/models/cars/roadster2/'+file,import.meta.url));
    const json=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)));
    for(const tag of ['fl','fr','rl','rr']){
      const spin=json.nodes.find(n=>n.name==='wheel_'+tag+'_spin');
      const parts=spin.children.map(i=>json.nodes[i]);
      for(const suffix of ['inset','blades','hub']){
        const node=parts.find(n=>n.name==='wheel_'+tag+'_'+suffix);
        const p=json.meshes[node.mesh].primitives[0];
        assert.ok(p.attributes.COLOR_0!==undefined,file+' '+tag+' '+suffix+' has machined colour layers');
      }
    }
  }
});

test('the tire and wheel barrel have a real open centre so the recessed cap is visible',()=>{
  const car=roadster();
  car.updateMatrixWorld(true);
  const wheel=car.userData.wheels[0], p=wheel.getWorldPosition(new THREE.Vector3());
  const ray=new THREE.Raycaster(new THREE.Vector3(p.x-2,p.y+.013,p.z+.009),new THREE.Vector3(1,0,0));
  const [first]=ray.intersectObject(wheel,true);
  assert.equal(first?.object.name,'Roadster recessed wheel cap','a flat tyre or barrel cap must not mask the hub');
});

test('both authored wheel assemblies expose their sunken cap to an actual side-view ray',async()=>{
  for(const file of ['roadster2.glb','roadster2-low.glb']){
    const bytes=readFileSync(new URL('../public/models/cars/roadster2/'+file,import.meta.url));
    const {scene}=await parseGlb(bytes);
    scene.updateMatrixWorld(true);
    for(const tag of ['fl','fr','rl','rr']){
      const wheel=scene.getObjectByName('wheel_'+tag);
      const sign=tag.endsWith('l')?-1:1;
      const p=wheel.getWorldPosition(new THREE.Vector3());
      const ray=new THREE.Raycaster(new THREE.Vector3(p.x+sign*2,p.y+.013,p.z+.009),new THREE.Vector3(-sign,0,0));
      assert.equal(ray.intersectObject(wheel,true)[0]?.object.name,'wheel_'+tag+'_hub',file);
    }
  }
});

test('prototype aero wheel has a dark broad spoke face, machined edges and a deeply seated cap', () => {
  const [wheel] = roadster().userData.wheels;
  const blade = named(wheel, 'Roadster aero spoke assembly')[0].geometry;
  const colors = blade.getAttribute('color');
  let machined = 0;
  for (let i = 0; i < colors.count; i++) if (colors.getX(i) > .20) machined++;
  assert.ok(machined >= 24 && machined <= colors.count / 3, 'silver is confined to narrow bevels');
  const bounds = name => new THREE.Box3().setFromBufferAttribute(named(wheel, name)[0].geometry.getAttribute('position'));
  const rim = bounds('Roadster aero inset');
  const cap = bounds('Roadster recessed wheel cap');
  assert.ok(rim.max.x - cap.max.x >= .078, 'centre cap is visibly recessed from the polished lip');
});

test('each wide graphite wheel spoke sweeps in a curve from its hub to the rim', () => {
  const [wheel] = roadster().userData.wheels;
  const points = named(wheel, 'Roadster aero spoke assembly')[0].geometry.getAttribute('position');
  const angle = i => Math.atan2(points.getZ(i), points.getY(i));
  const start = angle(0), end = angle(6);
  assert.ok(end - start > .29, 'the spokes have a visible trailing sweep');
  const at = (Math.hypot(points.getY(4), points.getZ(4)) - Math.hypot(points.getY(0), points.getZ(0)))
    / (Math.hypot(points.getY(6), points.getZ(6)) - Math.hypot(points.getY(0), points.getZ(0)));
  assert.ok(Math.abs(angle(4) - (start + at * (end - start))) > .045, 'the sweep is curved');
});

test('both shipping wheel liners sit inboard of the outer tire shoulder', async () => {
  for (const file of ['roadster2.glb', 'roadster2-low.glb']) {
    const {scene} = await parseGlb(readFileSync(new URL('../public/models/cars/roadster2/' + file, import.meta.url)));
    const well = scene.getObjectByName('wheel_wells');
    const outer = new THREE.Box3().setFromObject(well);
    assert.ok(Math.max(-outer.min.x, outer.max.x) <= 1.10, file + ' liner is recessed');
  }
});
