import * as THREE from 'three';
import { MAX_SPEED } from './drive-rules.ts';

// One instanced draw for four physical car-mounted beams, rather than recolouring the airflow.
// Geometry/material are created once, then reused for every equip and animation frame.
// `surge` (0 parked to 1 at MAX_SPEED) builds the rays up with speed: longer, brighter, a faster helix.
export function createVoidPulseBeams(car, rearPorts) {
  const geometry = new THREE.CylinderGeometry(0.07, 0.2, 1, 16, 1, true); // nozzle end (bottom) wide, far end narrow: perspective depth
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.FrontSide, blending: THREE.AdditiveBlending,
    uniforms: { time: { value: 0 }, power: { value: 0 }, quality: { value: 1 }, surge: { value: 0 } },
    vertexShader: `varying vec2 vUv;varying float vFacing,vPhase;uniform float surge;void main(){vUv=uv;
      vec3 p=position;p.y=(p.y+.5)*mix(.6,1.3,surge)-.5; // stretch from the nozzle end only
      vec4 mv=modelViewMatrix*instanceMatrix*vec4(p,1.);
      vFacing=abs(dot(normalize(normalMatrix*mat3(instanceMatrix)*normal),normalize(-mv.xyz+vec3(0.,0.,1e-5)))); // rod volume: bright core, soft edges
      vPhase=instanceMatrix[3].x*1.7+instanceMatrix[3].z*.3; // each port's own world offset: the four plumes never pulse in lockstep
      gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `varying vec2 vUv;varying float vFacing,vPhase;uniform float time,power,quality,surge;
      void main(){
        float axial=clamp(vUv.y,0.,1.);
        float wave=fract(axial*4.5-time+vUv.x*2.); // helical bolts: spirals keep depth where flat bands read as rings
        float bolt=pow(max(0.,1.-abs(wave-.36)*4.),3.);
        float innerArc=pow(max(0.,1.-abs(wave-.61)*6.),3.);
        // Shock-diamond rings: slow axial drift (<<3Hz), more of them at full throttle, phase-offset per port so the four plumes read as separate combustion, not one sheet.
        float diamond=pow(max(0.,1.-abs(fract(axial*mix(5.,8.,surge)+time*.12+vPhase)-.5)*2.6),4.);
        // Leave dark space between the four rays. One slow travelling helix crosses a stable inner shaft.
        float rim=clamp(vFacing*2.6,0.,1.);
        // Bounded core flicker (<=3Hz, the large-area rule): dips to 80%, never off, smooth edges, fract-driven only.
        float flicker=.8+.2*smoothstep(0.,1.,abs(fract(time*2.1+vPhase*3.)*2.-1.));
        float bright=(.13+pow(max(0.,rim),2.9)*.46*flicker+bolt*mix(.12,.32,surge)+innerArc*.07+diamond*mix(.1,.26,surge))*power*mix(.70,1.,quality)*mix(.6,1.1,surge);
        float taper=(1.-smoothstep(.24,1.,axial))*smoothstep(0.,.055,axial);
        vec3 violet=vec3(.48,.23,.8);vec3 hot=vec3(.78,.74,.97);
        vec3 color=mix(violet,hot,clamp(bolt*.4+innerArc*.14+diamond*.3+pow(max(0.,vFacing),3.)*.4+surge*.1,0.,1.));
        gl_FragColor=vec4(color,min(mix(.4,.55,surge),bright*taper*(.24+.76*rim)));
      }`,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, rearPorts.length);
  mesh.name = 'Void pulse beams';
  mesh.frustumCulled = false;
  const obj = new THREE.Object3D(), axis = new THREE.Vector3(0, 1, 0), direction = new THREE.Vector3();
  function setPorts(ports) { // event-driven (rear-ports.ts): the shown car's nozzles, up to the instances built here
    mesh.count = Math.min(ports.length, rearPorts.length);
    for (let index = 0; index < mesh.count; index++) {
      const port = ports[index];
      direction.fromArray(port.direction);
      direction.x += port.position[0] * .16;
      direction.normalize();
      obj.position.fromArray(port.position).addScaledVector(direction, 2.05);
      obj.quaternion.setFromUnitVectors(axis, direction);
      obj.scale.set(1, 4.1, 1);
      obj.updateMatrix();
      mesh.setMatrixAt(index, obj.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  setPorts(rearPorts);
  mesh.visible = false;
  car.add(mesh);
  let selected = false, phase = 0, last = Infinity;
  const u = material.uniforms;
  return {
    mesh,
    setPorts,
    setSelected(next) { selected = next; if (!next) mesh.visible = false; },
    update(time, power, quality, enabled, speed = 0) {
      mesh.visible = selected && enabled && power > 0.005;
      u.surge.value = Math.min(1, Math.max(0, speed) / MAX_SPEED);
      phase += Math.min(0.1, Math.max(0, time - last)) * (1.6 + 1.4 * u.surge.value); // accumulated, so a speed change never jumps the helix; <= 3 Hz (nitro-trail-vfx.md)
      last = time;
      u.time.value = phase;
      u.power.value = Math.min(1, Math.max(0, power));
      u.quality.value = Math.min(1, Math.max(0.25, quality));
    },
  };
}
