import * as THREE from 'three';
import { MAX_SPEED } from './game.js';
import { COUNTDOWN_SECONDS } from './frame-pacing.ts';

interface RearLightRace {
  phase: string;
  countdown: number;
  player: {
    braking: boolean;
    boosting: boolean;
    nitroTime: number;
    miniBoost: number;
    speed: number;
  };
}

export function createRearLight() {
  const group = new THREE.Group();
  group.name = 'Continuous rear LED';
  group.position.set(0, 0.965, 2.477);
  // A broad black inset and hairline LED sit ahead of the sculpted white rear shelf.
  // Keep the bar level while its depth follows the rear fascia's shallow curve.
  function strip(height: number) {
    const geometry = new THREE.PlaneGeometry(2.08, height, 32, 1);
    const vertices = geometry.attributes.position;
    for (let i = 0; i < vertices.count; i++) vertices.setZ(i, -0.024 * (vertices.getX(i) / 1.04) ** 2);
    geometry.computeVertexNormals();
    return geometry;
  }
  const panel = new THREE.Mesh(strip(0.17), new THREE.MeshStandardMaterial({ color: '#030405', metalness: 0.65, roughness: 0.12 }));
  panel.name = 'Rear LED black panel';
  panel.position.z = -0.03;
  group.add(panel);
  const lights = new THREE.Group();
  group.add(lights);
  const core = new THREE.Mesh(strip(0.017), new THREE.MeshStandardMaterial({
    color: '#c63b31', emissive: '#ff3030', emissiveIntensity: 1, metalness: 0.15, roughness: 0.22,
  }));
  core.name = 'Rear LED core';
  const glow = new THREE.Mesh(strip(0.17), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { power: { value: 1 } },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 vUv;uniform float power;
      void main(){float halo=exp(-abs(vUv.y-.5)*12.)*(1.-smoothstep(.43,.5,abs(vUv.y-.5)));
        float ends=smoothstep(0.,.025,vUv.x)*(1.-smoothstep(.975,1.,vUv.x));
        gl_FragColor=vec4(1.,.012,.012,halo*ends*power*.15);}`,
    toneMapped: false,
  }));
  glow.name = 'Rear LED glow';
  glow.position.z = 0.003;
  const flow = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.024), new THREE.MeshStandardMaterial({
    color: '#ff5555', emissive: '#ff5555', emissiveIntensity: 1.2, transparent: true, opacity: 0.35, depthWrite: false,
  }));
  flow.name = 'Rear LED flow';
  flow.visible = false;
  lights.add(core, glow, flow);
  let age = 0, time = 0;
  return {
    group,
    reset() { age = time = 0; },
    update(race: RearLightRace, dt: number, calm: boolean, night = false) {
      if (race.phase !== 'paused' && race.phase !== 'finished') { age += dt; time += dt; }
      // The count is the clock: it stands at 3 behind a loading cover or the pre-race film, so the scan waits with it.
      if (race.phase === 'countdown') age = COUNTDOWN_SECONDS - race.countdown;
      const car = race.player;
      const boost = car.boosting || car.nitroTime > 0 || car.miniBoost > 0;
      lights.scale.x = night || calm ? 1 : THREE.MathUtils.smoothstep(age, 0, 0.75) * 0.999 + 0.001;
      // Brake/boost stay clearly above cruising without washing the chase-camera view of the rear fascia.
      const power = car.braking ? 2.6 : boost ? 1.6 + (calm ? 0 : Math.sin(time * 22) * 0.3) : 1;
      core.material.emissiveIntensity = power;
      glow.material.uniforms.power.value = power + (night ? .44 : 0);
      flow.visible = !calm && !boost && !car.braking && car.speed >= MAX_SPEED && age >= 0.75;
      if (flow.visible) {
        const x = ((time * 0.45) % 1 * 2 - 1) * 0.9;
        flow.position.set(x, 0, 0.004 - 0.024 * (x / 1.04) ** 2);
      }
    },
  };
}
