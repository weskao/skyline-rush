import * as THREE from 'three';
import profile from '../assets-src/cars/roadster2/lower-outlet-photo-profile.json' with { type: 'json' };
import { equippedCarModel, garagePreviewModel } from './car-catalog.ts';

const ROADSTER = 'roadster2';
const FORWARD = new THREE.Vector3(0, 0, 1);
const DIRECTION = new THREE.Vector3().fromArray(profile.direction).normalize();

/** Resolve once per frame from the same equipped/preview selection, without traversing any scene objects. */
export const showsRoadsterJets = (studio: boolean): boolean =>
  ((studio ? garagePreviewModel() : undefined) ?? equippedCarModel()) === ROADSTER;

/** A single, short cosmetic jet layer for the four separate lower throats. The main plume is untouched. */
export function createRoadsterLowerJetVfx(parent: THREE.Object3D) {
  const geometry = new THREE.CylinderGeometry(1, 1, 1, 8, 2, true).rotateX(Math.PI / 2).translate(0, 0, .5);
  const power = { value: 0 }, nitro = { value: 0 }, time = { value: 0 };
  const material = new THREE.ShaderMaterial({
    transparent: true, depthTest: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { power, nitro, time },
    vertexShader: `uniform float power,nitro;
      varying float along, samplePhase;
      void main() {
        along=position.z;
        samplePhase=instanceMatrix[3].x*37.;
        float taper=1.-.94*smoothstep(.38,1.,along);
        float radius=mix(.014,.038,smoothstep(0.,.29,along))*taper;
        float length=mix(.21,mix(.68,1.02,nitro),sqrt(power));
        vec3 p=vec3(position.xy*radius,along*length);
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
      }`,
    fragmentShader: `uniform float power,nitro,time;
      varying float along,samplePhase;
      void main() {
        float root=smoothstep(0.,.065,along);
        float tip=1.-smoothstep(.24,1.,along);
        float ripple=.81+.19*sin(along*34.-time*14.+samplePhase);
        float core=1.-smoothstep(.02,.3,along);
        vec3 color=mix(vec3(.24,.62,1.),vec3(1.,.59,.19),nitro);
        gl_FragColor=vec4(mix(color,vec3(.90,.95,1.),core*.55),power*root*tip*ripple*.63);
      }`,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, profile.procedural.centers.length);
  mesh.name = 'Roadster four lower outlet jets';
  mesh.visible = false;
  parent.add(mesh);
  const pos = new THREE.Vector3(), scale = new THREE.Vector3(1, 1, 1), direction = new THREE.Vector3(), uniform = new THREE.Vector3();
  const matrix = new THREE.Matrix4(), rotation = new THREE.Quaternion();
  let compatible = true;

  function reset(): void {
    power.value = nitro.value = time.value = 0;
    mesh.visible = false;
  }
  function fit(model?: THREE.Object3D): void {
    compatible = !model || model.userData.garageModel === ROADSTER;
    reset();
    if (!compatible) return;
    // fitToRoadsterSize() has already applied the parent GLB's display scale at this lifecycle hook.
    scale.set(1, 1, 1);
    if (model) scale.copy(model.scale);
    const centers = (model ? profile.authored : profile.procedural).centers;
    direction.copy(DIRECTION).multiply(scale).normalize();
    rotation.setFromUnitVectors(FORWARD, direction);
    uniform.set(Math.min(scale.x, scale.y), Math.min(scale.x, scale.y), scale.z);
    centers.forEach((center, i) => {
      pos.fromArray(center).multiply(scale).addScaledVector(direction, .006); // a small outward step past the clipped lip
      mesh.setMatrixAt(i, matrix.compose(pos, rotation, uniform));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }
  fit();

  return {
    mesh, fit, reset,
    update(dt: number, allowed: boolean, boost: boolean, firingNitro: boolean): void {
      if (!allowed || !compatible) { if (power.value !== 0) reset(); return; }
      if (!boost && !firingNitro && !mesh.visible) return;
      const firing = boost || firingNitro;
      power.value = THREE.MathUtils.damp(power.value, firingNitro ? 1 : boost ? .74 : 0, firing ? 18 : 9, dt);
      nitro.value = THREE.MathUtils.damp(nitro.value, firingNitro ? 1 : 0, 13, dt);
      mesh.visible = power.value > .008;
      if (mesh.visible) time.value = (time.value + dt) % 180;
      else if (!firing) reset();
    },
  };
}
