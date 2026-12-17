// The rear exhaust shown on NITRO/BOOST: per rear port an additive jet and a nozzle flare, plus one glow
// on the road behind the car. Every part is a child of the `Rear ports` group, so
// garage-model.ts keeps placing it on each car's nozzles, and sits in the scene (hidden) from creation so the world
// warm-up compiles it. Per frame: uniforms only, from the one PlumeFrame aero-vfx.js reuses.
import * as THREE from 'three';
import { nitroFlame } from './nitro-flame-texture.ts';
import { CHAIN_FLOW, THRUSTER_BEAMS, THRUSTER_LOOKS, THRUSTER_SHAPE, TIER_LOOKS } from './sprint-plume-looks.ts';
import type { SprintTierId } from './sprint-tier.ts';

import type { RearPort as Port } from './rear-ports.ts';
import { SPRINT_TIERS } from './sprint-tier.ts';
/** `reach`: jet length (m). `quality`: 0.25 Low, 0.5 Medium, 1 High. `calm`: Reduced Motion or Comfortable.
 *  `tier`: the sprint tier the caller is in (never derived here). `chain`: NITRO chain motion, 0 to 0.4: flow speed only. */
export interface PlumeFrame { time: number; power: number; nitroMix: number; reach: number; brightness: number; diamonds: number;
  extreme: number; tail: number; quality: number; enabled: boolean; calm: boolean; racing: boolean; grounded: boolean; showroom?: boolean;
  tier?: SprintTierId; chain?: number }

/** The flame in metres behind the nozzle. Fixed: as fat and as bright on Low + Realistic as on High + Extreme, whatever the tail length. */
export const PLUME = { nozzle: 0.065, fat: 0.3, half: 0.12, flare: 0.45, glowWidth: 2.4, glowLength: 7 } as const;
/** Showrooms (Garage/Home, Preview Studio): the plume loops with the 2.2 s ignition demo between `idle` and the length
 *  Preview Studio's `speed` driver gets; `idlePower` is the old showroom floor. */
export const SHOWROOM = { speed: 105, idle: 0.25, idlePower: 0.32 } as const;
/** 0 idle to 1 full over one demo loop, `clock` s since the ignition: up in 0.35 s, held, back to idle by the next one. */
export function showroomPulse(clock: number): number {
  return THREE.MathUtils.smoothstep(clock, 0, 0.35) * (1 - THREE.MathUtils.smoothstep(clock, 1.5, 2.2));
}
/** Radius of a jet's glow `metres` behind its nozzle. */
export function plumeRadius(metres: number): number { return PLUME.nozzle + (PLUME.fat - PLUME.nozzle) * metres / (metres + PLUME.half); }

const FORWARD = new THREE.Vector3(0, 0, 1), UP = new THREE.Vector3(0, 1, 0);
const FLAT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2); // a plane laid on the road
const glsl = (n: number) => Number.isInteger(n) ? `${n}.` : String(n); // a GLSL float literal
const NOZZLE = glsl(PLUME.nozzle);
/** Second and third arguments of `mix(base, …)`: NITRO turns the flame --nitro gold (style.css), or the trail skin's colour. */
const NITRO_TINT = 'mix(vec3(1.,.82,.4),trailAccent.rgb,trailAccent.a),clamp(nitroMix,0.,1.)*(.65+.27*trailAccent.a)';
/** Unit-radius open tube along +z, 0 to 1: the vertex shaders give it its radius in metres. */
const TINT_UNIFORMS = 'uniform float time,nitroMix;uniform vec3 skinTint;uniform vec4 trailAccent;';
const FLAME = `mix(vec3(.45,.75,1.)*skinTint,${NITRO_TINT})`; // the thruster tint on blue
const tube = (around: number, along: number) => new THREE.CylinderGeometry(1, 1, 1, around, along, true).rotateX(-Math.PI / 2).translate(0, 0, 0.5);

/** Align both NITRO reflections to the contact-shadow plane through the car, even when the rear ports are refitted. */
export function createSprintRoadPlacement(parent: THREE.Object3D, vehicle?: THREE.Object3D, ground?: THREE.Object3D) {
  const roadUp = new THREE.Vector3(), spot = new THREE.Vector3(), carFrame = new THREE.Quaternion();
  return (glow: THREE.Object3D, distance: number): void => {
    glow.position.set(0, -parent.position.y, distance);
    if (ground && vehicle) {
      roadUp.set(0, 0, 1).applyQuaternion(ground.quaternion).applyQuaternion(carFrame.copy(vehicle.quaternion).invert());
      glow.quaternion.setFromUnitVectors(UP, roadUp).multiply(FLAT);
      glow.position.addScaledVector(roadUp, -roadUp.dot(spot.copy(glow.position).add(parent.position)));
    } else roadUp.copy(UP);
    glow.position.addScaledVector(roadUp, .04);
  };
}

/** `ground`: the car's contact-shadow plane (+z is the road's up), so the road glow stays on the road while `vehicle` leans. */
export function createSprintPlume(parent: THREE.Object3D, ports: readonly Port[], vehicle?: THREE.Object3D, ground?: THREE.Object3D) {
  const jetGeometry = tube(20, 24);
  const rowOf = (row: (typeof THRUSTER_LOOKS)[number], into: THREE.Vector4) => into.set(row.tear, row.hair, row.tiles, row.stretch);
  const tierOf = (id: SprintTierId, into: THREE.Vector4) => into.set(TIER_LOOKS[id].core, TIER_LOOKS[id].tongues, TIER_LOOKS[id].sheath, TIER_LOOKS[id].taper);
  const look = { value: rowOf(THRUSTER_LOOKS[0]!, new THREE.Vector4()) }, tier = { value: tierOf('idle', new THREE.Vector4()) }, tierGoal = new THREE.Vector4();
  let clock = 0, last = Infinity; // the flame clock: frame time, slowed per tier
  const beam = { value: new THREE.Vector4(...THRUSTER_BEAMS[0]) };
  const jetMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { time: { value: 0 }, clock: { value: 0 }, power: { value: 0 }, brightness: { value: 1 }, diamonds: { value: 0.5 }, extreme: { value: 0 }, nitroMix: { value: 0 }, tail: { value: 0 }, skinTint: { value: new THREE.Vector3(1, 1, 1) }, skinPattern: { value: 0 }, trailAccent: { value: new THREE.Vector4(1, 1, 1, 0) }, reach: { value: 1 }, thick: { value: 1 }, glare: { value: 1 }, fan: { value: 0 },
      flame: nitroFlame.uniform, look, tier, beam }, // shared objects: put back on every clone below
    // `thick` 0 is the old cone (nozzle radius widening 4.8x over the whole length); 1 never draws thinner than plumeRadius.
    vertexShader: `varying vec2 vUv;varying float vD,vSpread,vFacing,vAxis;uniform float reach,thick,fan;uniform vec4 beam;
      void main(){vUv=uv;float d=position.z*reach;vD=d;float cone=${NOZZLE}*(1.+3.8*position.z);
        float radius=mix(cone,max(cone,${NOZZLE}+(${glsl(PLUME.fat)}-${NOZZLE})*d/(d+${glsl(PLUME.half)})),thick);
        vSpread=cone*cone/(radius*radius); // the chase camera sees the jet end-on: the thin cone's light spread over the fat disc
        vec2 crossSection=position.xy*radius;
        crossSection.x+=fan*beam.w*d*smoothstep(0.,.45,d)*thick;
        vec4 local=vec4(crossSection,position.z,1.);
        #ifdef USE_INSTANCING
          local=instanceMatrix*local;
          // The mesh scales along Z with reach. Keep the secondary mouth fixed in car space.
          local.z+=instanceMatrix[3].z*(1./max(reach,.001)-1.);
        #endif
        vec4 view=modelViewMatrix*local;
        vec3 viewRay=normalize(-view.xyz+vec3(0.,0.,1e-5));
        vFacing=abs(dot(normalize(mat3(modelViewMatrix)*vec3(position.xy,0.)),viewRay));
        float axial=dot(normalize(modelViewMatrix[2].xyz),viewRay);
        vAxis=sqrt(max(0.,1.-axial*axial));
        gl_Position=projectionMatrix*view;}`,
    // `flame` (src/nitro-flame-texture.ts): R tongues, G turbulence, B filaments, read in metres (the chase camera sees
    // the first 3 m) and scrolled by `clock`. On its neutral texel: lick 1, hair 0, tip = t, the smooth whole flame.
    // `look` = the skin's row (tear, hair, tiles, stretch), `tier` = the tier's row (core, tongues, sheath, taper).
    fragmentShader: `varying vec2 vUv;varying float vD,vSpread,vFacing,vAxis;uniform float time,clock,power,brightness,diamonds,extreme,nitroMix,skinPattern,tail,thick,glare;uniform vec3 skinTint;uniform vec4 trailAccent,look,tier,beam;uniform sampler2D flame;
      float flow(float x){return 1.+.18*sin(x);}
      void main(){float t=clamp(1.-vUv.y,0.,1.),d=clamp(vD,0.,40.); // MSAA slivers extrapolate vUv far past the rim; unclamped, the core overflows to Inf and a zero fade makes NaN
        float tongue=texture2D(flame,vec2(vUv.x*look.z,d*look.w-clock*1.)).r;
        vec2 fine=texture2D(flame,vec2(vUv.x*2.+tongue*.1,d*.3-clock*.27)).gb;
        float tear=look.x*tier.y*smoothstep(0.,.3,t); // the nozzle stays whole and steady: a small white-hot point
        float lick=mix(1.,.25+1.5*smoothstep(.2,.8,tongue),tear);
        float hair=smoothstep(.55,.9,fine.y)*look.y*tier.y*flow(d*9.-clock*60.); // thin filaments race back: speed without glow
        float tip=clamp(t+(.5-tongue)*tear*.5,0.,1.); // tongues reach further back than the gaps between them
        float cells=pow(max(0.,.5+.5*cos(t*48.)),5.)*diamonds;
        float heat=clamp(t*tier.x,0.,40.),core=exp(-heat);
        float fade=pow(max(0.,1.-tip),tier.w)*smoothstep(0.,.025,t);
        vec3 color=mix(vec3(.62,.84,1.),vec3(1.),core*core+cells*.5); // white only at the nozzle: the body keeps the skin's colour
        color=mix(color,vec3(.6,.38,1.),extreme*t*.25);
        color=mix(color,vec3(1.,.38,.78),tail*smoothstep(.2,1.,t)); // board plume (Medium+): the blue-white core fades to magenta
        color=mix(color*skinTint,${NITRO_TINT}); // skin tints the base
        color=mix(color,vec3(1.,.5,.25),tier.z*.85*smoothstep(.08,.4,tip+(fine.x-.5)*.25)); // NITRO with BOOST held: a --boost sheath around the gold core
        float body=thick*(1.-smoothstep(0.,3.,clamp(vD,0.,3.))); // the first 3 m stay dense whatever the tail length
        ${THRUSTER_SHAPE}
        // Narrow soft centre and interrupted shoulders on the same tube. No new light, draw call or wide flash.
        float rim=clamp(vFacing/max(vAxis,.10),0.,1.);
        float beamCore=pow(max(0.,rim),beam.x+4.2);
        float shoulder=pow(max(0.,rim),1.75)*mix(1.,.42+1.16*smoothstep(.20,.80,tongue),beam.z);
        float rooted=(1.-smoothstep(.10,.67,d))*core;
        float shaftDecay=1.-.47*smoothstep(1.15,4.8,d);
        float chaseShoulder=mix(.64,1.,smoothstep(.28,.78,vAxis)); // reduce overlapping halos only along the jet axis
        float beamAlpha=beamCore*(beam.y+hair*.18)*shaftDecay+shoulder*chaseShoulder*(.105+body*.15+cells*.08)+rooted*.22;
        float spread=mix(.77,clamp(.43+vSpread*.97,.43,.78),glare);
        vec3 hue=mix(color,mix(color,vec3(.76,.91,1.),.35),beamCore*(1.-clamp(nitroMix,0.,1.)));
        vec3 light=hue*brightness;
        light*=.86/max(.86,max(light.r,max(light.g,light.b)));
        gl_FragColor=vec4(light,min(.49,fade*beamAlpha*spread*(.5+.5*fine.x)*lick*power*shape));}`,
  });
  nitroFlame.request(); // once per page, 293 KB; until it arrives the jets draw on the neutral texel
  const jets = ports.map((_, i) => {
    const jet = new THREE.InstancedMesh(jetGeometry, jetMaterial.clone(), 2);
    jet.count = 1;
    jet.frustumCulled = false;
    Object.assign(jet.material.uniforms, { flame: nitroFlame.uniform, look, tier, beam }); // clone() copied them: the image swap and the rows must reach every jet
    jet.name = `Cold gas nozzle ${i + 1}`;
    jet.visible = false;
    parent.add(jet);
    return jet;
  });
  jetMaterial.dispose();
  const shared = { time: { value: 0 }, nitroMix: { value: 0 }, skinTint: { value: new THREE.Vector3(1, 1, 1) }, trailAccent: { value: new THREE.Vector4(1, 1, 1, 0) } };
  // Flare and road glow say "sprinting" on every skin. Depth-tested: scenery and rivals in front still hide them.
  const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  const flareSize = { value: 0 }, flareFade = { value: 0 }, glowFade = { value: 0 };
  const flare = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    ...additive, uniforms: { ...shared, size: flareSize, fade: flareFade },
    vertexShader: `varying vec2 vUv;uniform float size;
      void main(){vUv=uv;vec4 centre=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        float span=size*length(modelViewMatrix[0].xyz); // metres on the car, a scaled showroom car too
        centre.xyz-=normalize(centre.xyz)*span*.5; // towards the eye by its own radius: the tail must not cut the disc in half
        gl_Position=projectionMatrix*(centre+vec4(position.xy*span,0.,0.));}`,
    fragmentShader: `varying vec2 vUv;${TINT_UNIFORMS}uniform float fade;
      void main(){float disc=clamp(1.-length(vUv-.5)*2.,0.,1.);disc*=disc;
        gl_FragColor=vec4(mix(${FLAME},vec3(1.),disc),disc*fade*(.96+.04*(1.-clamp(nitroMix,0.,1.))*sin(time*10.)));}`,
  }), ports.length);
  flare.name = 'Sprint nozzle flare';
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(PLUME.glowWidth, PLUME.glowLength), new THREE.ShaderMaterial({
    ...additive, uniforms: { ...shared, fade: glowFade },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 vUv;${TINT_UNIFORMS}uniform float fade;
      void main(){float across=clamp(1.-abs(vUv.x-.5)*2.,0.,1.),t=clamp(1.-vUv.y,0.,1.); // t: 0 under the tail, 1 at the far end
        gl_FragColor=vec4(${FLAME},across*across*smoothstep(0.,.1,t)*(1.-t)*(1.-t)*fade*(.9+.1*sin(t*9.-time*14.)));}`,
  }));
  glow.name = 'Sprint road glow'; glow.renderOrder = 1; glow.quaternion.copy(FLAT);
  let glowZ = 0, active = 0;
  // Pair each shorter side flame with a primary jet, retaining the same four draws.
  const auxiliaryTier = new Uint8Array(jets.length);
  const place = new THREE.Matrix4();
  /** Event-driven (rear-ports.ts): the shown car's nozzles, up to the jets built here; the rest stay hidden. */
  function setPorts(next: readonly Port[]): void {
    active = Math.min(next.length, jets.length);
    for (let i = 0; i < active; i++) {
      const port = next[i]!, jet = jets[i]!, [x, y, z] = port.position as [number, number, number];
      jet.position.set(x, y, z);
      jet.count = 1;
      auxiliaryTier[i] = 255;
      if (port.auxiliary) {
        const [dx, dy, dz] = port.auxiliary as [number, number, number];
        const outer = i === 0 || i === active - 1;
        auxiliaryTier[i] = SPRINT_TIERS[outer ? 'nitro-boost' : 'nitro'].level;
        jet.setMatrixAt(1, place.makeScale(.6, .6, outer ? .21 : .34).setPosition(dx, dy, dz));
        jet.instanceMatrix.needsUpdate = true;
      }
      jet.material.uniforms.fan!.value = x;
      jet.quaternion.setFromUnitVectors(FORWARD, new THREE.Vector3(...port.direction));
      flare.setMatrixAt(i, place.makeTranslation(x, y, z));
    }
    for (let i = active; i < jets.length; i++) jets[i]!.visible = false;
    flare.count = active; flare.instanceMatrix.needsUpdate = true;
    glowZ = next[0]!.position[2]! + PLUME.glowLength / 2 - 0.5; // starts under the tail
  }
  setPorts(ports);
  for (const mesh of [flare, glow]) { mesh.visible = false; parent.add(mesh); }
  const placeRoadGlow = createSprintRoadPlacement(parent, vehicle, ground);
  let trail = 0;
  return {
    jets,
    setPorts,
    /** Event-driven: a skin swap writes uniforms only. `accent` is the NITRO trail colour (w 1 when a trail skin is equipped). */
    setSkin(tint: readonly number[], pattern: number, accent: THREE.Vector4, trailStyle: number): void {
      for (const jet of jets) {
        const u = jet.material.uniforms;
        u.skinTint!.value.fromArray(tint); u.skinPattern!.value = pattern; u.trailAccent!.value.copy(accent);
      }
      shared.skinTint.value.fromArray(tint); shared.trailAccent.value.copy(accent); trail = trailStyle;
      const [width, core, gaps, fan] = THRUSTER_BEAMS[pattern] ?? THRUSTER_BEAMS[0];
      beam.value.set(width, core, gaps, fan);
      rowOf(THRUSTER_LOOKS[pattern] ?? THRUSTER_LOOKS[0]!, look.value); // a skin with no row yet burns as the first
    },
    update(frame: PlumeFrame): void {
      const lit = frame.enabled && frame.power > 0.005, on = lit, power = Math.min(1, frame.power), dim = frame.calm ? 0.6 : 1; // a x3 chain is no bigger
      const skinFade = trail > 0 && !frame.calm ? THREE.MathUtils.clamp(frame.nitroMix, 0, 1) : 0; // a trail skin draws its own NITRO flame
      const step = THREE.MathUtils.clamp(frame.time - last, 0, 0.1), id = frame.tier ?? 'idle'; // 0 on the first frame and while `time` is frozen (calm)
      last = frame.time;
      clock += step * Math.min(1, TIER_LOOKS[id].flow + CHAIN_FLOW * (frame.chain ?? 0)); // never faster than real time: the scroll is a flicker frequency
      tier.value.lerp(tierOf(id, tierGoal), step > 0 ? 1 - Math.exp(-step * 18) : 1); // a tier change eases in over ~0.15 s; a frozen clock snaps
      jets.forEach((jet, i) => {
        jet.visible = on && i < active;
        jet.count = SPRINT_TIERS[id].level >= auxiliaryTier[i]! ? 2 : 1;
        jet.scale.z = frame.reach;
        const u = jet.material.uniforms;
        u.clock!.value = clock + i * 0.37; // each jet reads its own stretch of the texture
        u.reach!.value = frame.reach; u.thick!.value = 1 - skinFade;
        u.glare!.value = Number(frame.quality > 0.25 || frame.showroom === true); // the dark showroom also needs the overlap cap on Low
        u.time!.value = frame.time + i * 0.13; u.tail!.value = frame.tail;
        u.power!.value = Math.sqrt(power); // clamped like the flare; a held BOOST (power ~0.65) still reads as a sprint
        u.brightness!.value = frame.brightness; u.diamonds!.value = frame.diamonds; u.extreme!.value = frame.extreme; u.nitroMix!.value = frame.nitroMix;
      });
      flare.visible = lit;
      glow.visible = lit && frame.quality > 0.25 && frame.racing && frame.grounded && !(frame.calm && frame.nitroMix > 0);
      const nitroHalo = frame.quality > .25 ? frame.nitroMix : 0;
      shared.time.value = frame.time; shared.nitroMix.value = frame.nitroMix;
      flareSize.value = PLUME.flare * (0.55 + 0.45 * power) * (1 - .23 * nitroHalo);
      flareFade.value = power * dim * (1 - .19 * nitroHalo);
      glowFade.value = 0.6 * power * (1 - skinFade) * dim * (1 - .25 * nitroHalo);
      if (glow.visible) placeRoadGlow(glow, glowZ);
    },
    reset(): void { for (const jet of jets) jet.visible = false; flare.visible = glow.visible = false; },
  };
}
