import * as THREE from 'three';
import { skinVfxPalette, skinVfxPattern } from '#garage-skin-palette';
import { createVoidPulseBeams } from '#garage-void-beams';
import { createLaunchFlare } from '#garage-launch-flare';
import { createNitroTrail } from '#garage-nitro-trail';
import { TRICK_ROLL_TIME } from './game.js';
import { plumeLook, thrusterGlow } from './board-effects.ts';
import { createThrusterGlow } from './thruster-glow.ts';
import { createAeroWakeMeshes } from './aero-wake-meshes.js';
import { createLiveSpan } from './effects-particle-upload.js';
import { createSprintPlume, SHOWROOM, showroomPulse } from './sprint-plume.ts';
import { createRoadsterRearEffects, showsRoadsterRear } from './roadster-diffuser-gate.js';
import { sprintTier } from './sprint-tier.ts';
import { airflowFrame, measureAirflowPoses, measureAirflowProfile, streamGeometry } from './airflow-geometry.ts';
import { createAirflowMaterial, createPressureMaterial } from './airflow-shaders.js';
import { REAR_PORTS, rearPortsOf } from './rear-ports.ts';

export { REAR_PORTS };
const MAX_PARTICLES = 512, MAX_GHOSTS = 8;
const clamp = THREE.MathUtils.clamp;

/** The airflow strength a parked showroom demonstrates (no race, no NITRO input). */
export const SHOWCASE_AIRFLOW_STRENGTH = 0.32;
/** How fast the streamlines travel. Racing (and a driving film) follows the car's speed and sprint lines.
 *  Every parked showcase (Garage with or without 展示間, Studio, Home and upcoming-track stages) runs at one
 *  rate: the race formula at standstill with the demonstration strength, the Garage's own non-showroom speed.
 *  A stage's stand-in driver speed or sprint tier never changes it. */
export function airflowTravelSpeed(airflowSpeed, carSpeed, lines, showcase) {
  return showcase ? airflowTravelSpeed(airflowSpeed, 0, SHOWCASE_AIRFLOW_STRENGTH, false)
    : airflowSpeed * (0.45 + carSpeed / 90 + lines * 0.6);
}

// Sample only the observed, collision-resolved path; cap both span and work after a long frame.
export function dashSamples(from, to, spacing, limit, visit) {
  const length = from.distanceTo(to);
  const count = Math.min(limit, Math.max(1, Math.ceil(length / spacing)));
  const start = Math.max(0, 1 - 60 / Math.max(length, 0.001));
  for (let i = 1; i <= count; i++) visit(start + (1 - start) * i / count);
}

export function createAeroVFX(scene, vehicle, ground, roadsterStudio = false) { // ground: the car's contact-shadow plane, when the scene has one
  const proceduralProfile = measureAirflowProfile(vehicle);
  const local = new THREE.Group();
  local.name = 'Airflow showcase';
  vehicle.add(local);
  const flow = new THREE.Mesh(streamGeometry(proceduralProfile), createAirflowMaterial());
  let shapes = { 0: flow.geometry }; // fitAirflow: streams per pose of a moving body part
  local.add(flow);
  const pressure = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), createPressureMaterial());
  pressure.name = 'Underbody low-pressure zone';
  pressure.rotation.x = -Math.PI / 2; pressure.position.y = 0.11;
  local.add(pressure);
  function placeAirflow(profile) {
    Object.assign(vehicle.userData, { visualBounds: profile.bounds, pickupProfile: profile }); // also fits the pickup VFX
    const frame = airflowFrame(profile), { wakeRange, rippleScale } = flow.material.uniforms;
    pressure.position.x = frame.pressure.x;
    pressure.position.z = frame.pressure.z;
    pressure.scale.set(frame.pressure.width, frame.pressure.length, 1);
    wakeRange.value.fromArray(frame.wakeRange);
    rippleScale.value.fromArray(frame.motionScale);
    trailAnchor.set(frame.trail.x, frame.trail.y, frame.trail.z);
    return frame.trail.halfWidth;
  }
  const trailAnchor = new THREE.Vector3();
  let trailHalfWidth = placeAirflow(proceduralProfile);
  const rear = new THREE.Group(); rear.name = 'Rear ports'; local.add(rear); // garage-model.ts moves it onto a dressed GLB's nozzles
  const plume = createSprintPlume(rear, REAR_PORTS, vehicle, ground); // the four jets (src/sprint-plume.ts)
  const voidBeams = createVoidPulseBeams(rear, REAR_PORTS);
  const nitroTrail = createNitroTrail(rear, REAR_PORTS, vehicle, ground);
  const glow = createThrusterGlow(rear, REAR_PORTS);
  let ports = rear.userData.ports = REAR_PORTS; // the shown car's nozzles (rear-ports.ts); nitro-sparks.ts reads them here
  function fitRearPorts(model) { // event-driven, with the airflow fit: moves and counts the prebuilt per-port drawables
    const next = rearPortsOf(model);
    if (next === ports) return;
    ports = rear.userData.ports = next;
    for (const part of [plume, voidBeams, nitroTrail, glow]) part.setPorts(next);
  }
  const lowerJets = ground || roadsterStudio ? createRoadsterRearEffects(vehicle, local) : null;
  const particles = Array.from({ length: MAX_PARTICLES }, () => ({ life: 0, roll: false, pos: new THREE.Vector3(), velocity: new THREE.Vector3() }));
  const positions = new Float32Array(MAX_PARTICLES * 3), alphas = new Float32Array(MAX_PARTICLES), sizes = new Float32Array(MAX_PARTICLES);
  const segments = Array.from({ length: 64 }, () => ({ life: 0, roll: false, a: new THREE.Vector3(), b: new THREE.Vector3(), left: new THREE.Vector3(), right: new THREE.Vector3() }));
  const { vapor, particleGeo, ribbon, ribbonGeo, ribbonPositions, ribbonAlpha, ribbonKinds } =
    createAeroWakeMeshes(positions, alphas, sizes, segments.length);
  // The wake's draw range stays its quality budget (dead points are clipped in its vertex shader); uploads use the span.
  const wakeSpan = createLiveSpan(MAX_PARTICLES, ['position', 'alpha', 'size'].map(name => particleGeo.attributes[name]));
  const ribbonSpan = createLiveSpan(segments.length, [ribbonGeo.attributes.position, ribbonGeo.attributes.alpha], { geometry: ribbonGeo, vertices: 6 });
  // Keep world-space drawables under one visibility gate, separate from the car-local rig.
  const worldEffects = new THREE.Group();
  scene.add(worldEffects);
  worldEffects.add(vapor, ribbon);
  let segmentCursor = 0;
  const ribbonFrom = new THREE.Vector3(), ribbonSide = new THREE.Vector3(), corner = new THREE.Vector3();
  const ghostGeometry = new THREE.EdgesGeometry(vehicle.userData.body.geometry, 24);
  const ghosts = Array.from({ length: MAX_GHOSTS }, () => {
    const mesh = new THREE.LineSegments(ghostGeometry, new THREE.LineBasicMaterial({ color: '#85cfff', transparent: true, opacity: 0, depthWrite: false }));
    mesh.visible = false; worldEffects.add(mesh);
    return { mesh, position: new THREE.Vector3(), life: 0 };
  });
  const shock = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 64), new THREE.MeshBasicMaterial({ color: '#bdeeff', transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0 }));
  shock.name = 'Ignition shockwave'; shock.visible = false; worldEffects.add(shock);
  const flare = createLaunchFlare(local, vehicle, ground); // premium launch flares: badge-matched burst + body glow
  const shockPosition = new THREE.Vector3();
  const previous = new THREE.Vector3(), current = new THREE.Vector3(), sample = new THREE.Vector3(), direction = new THREE.Vector3();
  const previousRotation = new THREE.Quaternion(), sampleRotation = new THREE.Quaternion();
  const shockColor = new THREE.Color('#bdeeff'), nitroShockColor = new THREE.Color('#ffd166'); // --nitro (style.css)
  let hadPosition = false, wasBoosting = false, wasNitro = false, time = 0, reveal = 0, strength = 0, rollStrength = 0, wakeStrength = 0, shockAge = 1, cursor = 0, ghostCursor = 0, emission = 0, ghostDistance = 0, lastImpact = null;
  const plumeFrame = { time: 0, power: 0, nitroMix: 0, reach: 0, brightness: 1, diamonds: 0, extreme: 0, tail: 0, quality: 1, enabled: false, calm: false, racing: false, grounded: true, showroom: false, tier: 'idle', chain: 0 }; // reused: no object per frame
  let quality = 1, settings, delta, launchSkinActive = false, launchPattern = 0, voidPulse = false, lastPhase = 'ready', demoPulseClock = 2.2;
  function emitAt(t) {
    sample.lerpVectors(previous, current, t);
    sampleRotation.slerpQuaternions(previousRotation, vehicle.quaternion, t);
    for (const port of ports) {
      const p = particles[cursor]; wakeSpan.add(cursor); cursor = (cursor + 1) % particleGeo.drawRange.count;
      p.pos.fromArray(port.position).add(rear.position).applyQuaternion(sampleRotation).add(sample);
      p.roll = rollStrength * .7 > strength;
      // shortcut: still-air frozen-convection markers; use a validated flow solver for pressure or swirl predictions.
      if (p.roll) p.velocity.set(0, 0, 0);
      else {
        p.velocity.fromArray(port.direction).applyQuaternion(sampleRotation).multiplyScalar(18 + strength * 20);
        p.velocity.x += Math.sin(cursor * 2.4) * 1.5; p.velocity.y += Math.cos(cursor * 1.7) * 0.7;
      }
      p.life = p.maxLife = Math.min(1.1, settings.trailLength / Math.max(30, delta));
      p.size = 0.22; p.opacity = (p.roll ? rollStrength * settings.airflowDensity * settings.airflowOpacity * .6 : strength * .35) * settings.vaporDensity;
    }
  }
  function reset() {
    particles.forEach(p => { p.life = 0; }); alphas.fill(0); wakeSpan.clear(particleGeo.attributes.alpha);
    segments.forEach(s => { s.life = 0; }); ribbonAlpha.fill(0); ribbonSpan.clear(ribbonGeo.attributes.alpha);
    ghosts.forEach(g => { g.life = 0; g.mesh.visible = false; });
    glow.update(0);
    lowerJets?.reset(); plume.reset(); flow.visible = pressure.visible = shock.visible = false;
    voidBeams.update(time, 0, 0, false); nitroTrail.update(time, 0, 0, false); flare.reset(); demoPulseClock = 2.2;
    hadPosition = wasBoosting = wasNitro = false; strength = rollStrength = wakeStrength = reveal = emission = ghostDistance = 0; shockAge = 1; lastImpact = null; lastPhase = 'ready';
  }
  return {
    reset,
    worldEffects,
    setVisible(visible) {
      if (local.visible === visible) return;
      if (!visible) reset(); // also hides the launch flare's glow attached directly to the car body
      local.visible = worldEffects.visible = visible;
    },
    setSkins(ids) {
      // Event-driven cosmetic updates reuse existing materials, geometries and GPU buffers.
      const palette = skinVfxPalette(ids ?? {}), patterns = skinVfxPattern(ids ?? {});
      if (launchPattern !== patterns['launch-flare']) demoPulseClock = 2.2;
      launchPattern = patterns['launch-flare'];
      launchSkinActive = launchPattern > 0;
      voidPulse = patterns.thruster === 3; // its rays draw over the nozzle jets
      voidBeams.setSelected(voidPulse);
      flow.material.uniforms.skinTint.value.fromArray(palette.airflow);
      pressure.material.uniforms.skinTint.value.fromArray(palette.airflow);
      flow.material.uniforms.skinPattern.value = patterns.airflow;
      glow.tint.fromArray(palette.thruster);
      vapor.material.uniforms.skinTint.value.fromArray(palette['nitro-trail']);
      vapor.material.uniforms.thrusterTint.value.fromArray(palette.thruster);
      ribbon.material.uniforms.skinTint.value.fromArray(palette['nitro-trail']);
      ribbon.material.uniforms.skinPattern.value = patterns['nitro-trail'];
      shock.userData.skinPattern = launchPattern;
      flare.setSkin(ids?.['launch-flare']);
      const trail = palette['nitro-trail'], skinned = trail.some(v => v !== 1);
      flow.material.uniforms.trailAccent.value.set(.5 * trail[0], .8 * trail[1], trail[2], skinned ? 1 : 0); // the ribbon's colour
      plume.setSkin(palette.thruster, patterns.thruster, flow.material.uniforms.trailAccent.value, patterns['nitro-trail']);
      nitroTrail.setStyle(patterns['nitro-trail'], [.5 * trail[0], .8 * trail[1], trail[2]]);
      if (skinned) nitroShockColor.setRGB(.5 * trail[0], .8 * trail[1], trail[2]);
      else nitroShockColor.set('#ffd166');
      if (launchSkinActive) shockColor.setRGB(...palette['launch-flare']);
      else shockColor.set('#bdeeff');
      shock.material.color.copy(shockColor);
    },
    group: local, // effects riding on the vehicle; not part of its silhouette
    /** motion: a body part that moves for good (airflow-geometry.ts AirflowMotion). Its settled ends and its whole
     *  travel each get their own streams now, so showAirflow only swaps a prebuilt geometry when it moves. */
    fitAirflow(model, motion) {
      lowerJets?.fit(model);
      fitRearPorts(model);
      const poses = model && motion ? measureAirflowPoses(model, vehicle, motion) : undefined;
      const profile = poses?.[0] ?? (model ? measureAirflowProfile(model, vehicle) : proceduralProfile);
      for (const geometry of new Set(Object.values(shapes))) geometry.dispose();
      shapes = { 0: streamGeometry(profile) };
      if (poses) Object.assign(shapes, { 1: streamGeometry(poses[1]), sweep: streamGeometry(poses.sweep) });
      flow.geometry = shapes[0];
      trailHalfWidth = placeAirflow(profile);
      return profile.bounds;
    },
    /** 0 or 1: the moving part settled at that end; 'sweep': it is on its way. */
    showAirflow(shape) { flow.geometry = shapes[shape] ?? shapes[0]; },
    inspectCosmetics() {
      return { effectsVisible: local.visible, voidBeams: voidBeams.mesh.visible, launchPattern,
        launchPreviewActive: flare.active || (shock.visible && shock.material.opacity > 0),
        thrusterPattern: plume.jets[0].material.uniforms.skinPattern.value,
        airflowPattern: flow.material.uniforms.skinPattern.value,
        trailPattern: ribbon.material.uniforms.skinPattern.value };
    },
    update(race, dt, origin, options, reducedMotion, sprintFrame = null, studioDemo = false, explicitLowerDemo = false, cinematicRoad = false, preRaceMs = 0) {
      if (!local.visible) return { strength: 0, ignition: 0, nozzle: direction, reveal: 0 };
      settings = options;
      dt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
      const car = race.player, active = race.phase === 'racing' || cinematicRoad && !reducedMotion && !settings.comfortable, preview = race.phase === 'ready' && !cinematicRoad;
      const enabled = settings.enabled;
      const boost = active && (car.boosting || car.nitroTime > 0 || car.miniBoost > 0) && enabled;
      const nitroActive = boost && car.nitroTime > 0;
      const sprintPower = sprintFrame ? sprintFrame.power : boost ? 1 : 0;
      const lightPower = sprintFrame?.lightPower ?? sprintPower;
      const chainMotion = Math.max(0, sprintPower - lightPower);
      const nitroMix = sprintFrame ? sprintFrame.nitroMix : nitroActive ? 1 : 0;
      const calm = reducedMotion || settings.comfortable;
      quality = settings.quality === 'low' ? 0.25 : settings.quality === 'medium' ? 0.5 : 1;
      if (calm) quality = Math.min(quality, 0.5);
      const detail = enabled && !calm && settings.quality === 'high' ? settings.ultra ? 1 : .55 : 0;
      const wakeCount = Math.round(MAX_PARTICLES * quality);
      if (particleGeo.drawRange.count !== wakeCount) { // slots beyond a shrunk pool die; the span loop uploads their alpha 0
        for (let i = wakeCount; i < MAX_PARTICLES; i++) particles[i].life = 0;
        particleGeo.setDrawRange(0, wakeCount); cursor %= wakeCount;
      }
      vapor.visible = enabled;
      vapor.material.uniforms.sparkShare.value = detail > 0 && (boost || studioDemo && preview) ? settings.ultra ? .32 : .18 : 0;
      vapor.material.uniforms.nitroMix.value = nitroMix;
      if (!calm) time += dt; // Reduced Motion/Comfortable: shader clocks and the showroom emission sweep hold still
      const rollEnabled = enabled && !calm && settings.quality !== 'low' && settings.airflowDensity > 0 && settings.airflowOpacity > 0;
      const rolling = active && car.altitude > 0 && car.trick && !car.trick.done && car.trick.time < TRICK_ROLL_TIME;
      rollStrength = rollEnabled ? THREE.MathUtils.damp(rollStrength, rolling ? 1 : 0, rolling ? 35 : 8, dt) : 0;
      let ribbonKindDirty = false;
      const show = settings.airflow && enabled; // V/AIRFLOW alone owns the streamlines; sprint keeps jets, ribbon and screen streaks
      const stillStudio = calm && studioDemo; // a still model must not fade its airflow on each startup frame
      reveal = !enabled ? 0 : stillStudio ? Number(show) : THREE.MathUtils.damp(reveal, show ? 1 : 0, show ? 3 : 6, dt);
      const demonstration = show && preview ? SHOWCASE_AIRFLOW_STRENGTH * THREE.MathUtils.smoothstep(reveal, 0.85, 0.99) : 0;
      strength = !enabled ? 0 : stillStudio ? (boost ? lightPower : demonstration) : THREE.MathUtils.damp(strength, boost ? lightPower : demonstration, boost ? 55 : 7, dt);
      // A selected showroom skin must be visible without requiring racing or NITRO input.
      // This presentation-only floor never changes race physics or Reduced Motion.
      if (studioDemo && preview && enabled && !calm) strength = Math.max(strength, SHOWCASE_AIRFLOW_STRENGTH);
      wakeStrength = Math.max(strength, rollStrength * .7);
      vehicle.updateWorldMatrix(true, false);
      current.copy(vehicle.position).add(origin);
      // Home showroom remains stationary: animate an emission sample, not the car or race state.
      if (studioDemo && preview) current.z += Math.sin(time * 2) * 0.65;
      // Studio (including Garage Home) loops ignition events; live racing never repeats them.
      if (studioDemo && enabled && !calm && (demoPulseClock += dt) >= 2.2) {
        demoPulseClock = 0;
        flare.trigger(current, vehicle.quaternion, 1.6); // Studio previews premium flares only: no standard ring loop
      }
      if (!hadPosition || car.impact !== lastImpact || !enabled) {
        previous.copy(current); previousRotation.copy(vehicle.quaternion); hadPosition = true;
      }
      // Play on the first race frame; GO is not another launch. A direct start may skip countdown.
      const launching = !cinematicRoad && launchSkinActive && (race.phase === 'countdown' || active) && lastPhase === 'ready';
      // The film animates the flare on its own clock while the actual 3-2-1 stays at three.
      const countdownFlare = launchSkinActive && (race.phase === 'countdown' || lastPhase === 'countdown' && (race.phase === 'paused' || active && race.countdown === 0)) ? race.countdown - preRaceMs / 1000 : undefined;
      const flared = launching && flare.trigger(current, vehicle.quaternion, 1.1); // reference direct-start burst; countdown renderer uses 1.4 s
      if (!flared && ((boost && !wasBoosting) || (nitroActive && !wasNitro) || launching)) {
        shockAge = 0; shockPosition.copy(current); shock.quaternion.copy(vehicle.quaternion);
      }
      wasBoosting = boost; wasNitro = nitroActive; lastPhase = race.phase === 'paused' ? lastPhase : race.phase; lastImpact = car.impact;
      shock.material.color.copy(nitroActive && !studioDemo ? nitroShockColor : shockColor);
      shockAge += dt;
      const fu = flow.material.uniforms;
      const lines = Math.max(strength, sprintFrame?.lines ?? sprintPower); // the sprint ladder's speed lines: travel and density, never light
      fu.time.value = time; fu.speed.value = airflowTravelSpeed(settings.airflowSpeed, car.speed, lines, studioDemo && !cinematicRoad || preview);
      fu.nitroMix.value = nitroMix; fu.edgeDetail.value = detail;
      fu.power.value = calm ? reveal * settings.airflowOpacity * 0.15 : Math.max(reveal * settings.airflowOpacity * (1 + strength * 0.35), lightPower * settings.speedLines * 0.65);
      fu.density.value = Math.max(settings.airflowDensity * (0.5 + quality * 0.5), lines * settings.speedLines * (0.5 + quality * 0.5));
      fu.length.value = Math.min(0.85, settings.streamlineLength + car.speed / 600);
      // Race altitude is relative to the road; the render position includes the course elevation.
      // A showroom pose has no race clearance, so use its actual local display height instead.
      const clearance = Math.max(0, (preview ? vehicle.position.y : car.altitude) || 0);
      fu.suction.value = settings.suction * (1 - THREE.MathUtils.smoothstep(clearance, .06, .6));
      fu.turbulence.value = settings.turbulence * (calm ? 0.3 : 1);
      fu.downforce.value = settings.aeroMode === 'downforce' ? 1 : 0;
      flow.visible = reveal > 0.005;
      const pressurePower = reveal * fu.suction.value * (settings.aeroMode === 'downforce' ? 1 : .35);
      pressure.visible = flow.visible && pressurePower > .005;
      pressure.material.uniforms.power.value = pressurePower;
      pressure.material.uniforms.time.value = time;
      const showroom = studioDemo && preview, grounded = car.altitude <= 0;
      nitroTrail.update(time, showroom ? 0.85 : strength * nitroMix, quality, enabled && !calm,
        showroom ? Infinity : car.speed, grounded, chainMotion); // Studio previews the trail without NITRO, fully stretched
      ribbon.material.uniforms.time.value = time;
      const look = plumeLook(settings.quality), jet = plumeFrame;
      glow.update(enabled ? thrusterGlow(settings.quality, active, car.altitude > 0, strength) : 0);
      const pulse = studioDemo && enabled && !calm ? showroomPulse(demoPulseClock) : -1; // showrooms loop the plume with the ignition
      voidBeams.update(time, strength, quality, enabled && !calm,
        pulse < 0 ? car.speed : THREE.MathUtils.lerp(SHOWROOM.idle, 1, pulse) * SHOWROOM.speed); // showrooms build the rays up with the ignition loop
      jet.time = time; jet.nitroMix = showroom && flow.material.uniforms.trailAccent.value.w > 0 ? 1 : nitroMix; jet.tail = look.tail; jet.enabled = enabled;
      jet.power = pulse < 0 ? strength : THREE.MathUtils.lerp(SHOWROOM.idlePower, 1, pulse);
      jet.reach = settings.exhaustLength * look.stretch * (pulse < 0 ? (strength + (calm ? 0 : chainMotion)) * (0.65 + car.speed / 200)
        : THREE.MathUtils.lerp(SHOWROOM.idle, 1, pulse) * (0.65 + SHOWROOM.speed / 200));
      jet.brightness = Math.min(settings.coreBrightness, calm ? (jet.nitroMix > 0 ? 0.65 : 0.9) : 3) * (nitroTrail.streaks.visible ? 1 - 0.8 * Math.min(1, jet.nitroMix) : 1); // under a trail skin's flame the cone stays faint: its flat fill hid the tongues
      jet.diamonds = settings.machDiamonds; jet.extreme = settings.preset === 'extreme' ? 1 : 0;
      jet.quality = quality; jet.calm = calm; jet.showroom = studioDemo; jet.racing = active; jet.grounded = grounded;
      const boostHeld = boost && (car.boosting || car.miniBoost > 0); // a parked showroom burns as BOOST, or as NITRO when it previews a trail skin; one that drives a racing car reads the driver
      jet.tier = sprintTier(pulse < 0 || active ? nitroActive : jet.nitroMix > 0, pulse < 0 || active ? boostHeld : jet.nitroMix <= 0); jet.chain = calm ? 0 : chainMotion;
      plume.update(jet);
      const roadsterActive = active && (!studioDemo || explicitLowerDemo) && showsRoadsterRear(studioDemo);
      lowerJets?.update(dt, roadsterActive && enabled && !calm && settings.quality !== 'low', roadsterActive, studioDemo ? 0 : car.speed, calm, !!car.boosting, car.nitroTime > 0);
      delta = car.speed;
      if (wakeStrength > 0.01 && enabled && dt > 0) {
        emission += dt * 35 * quality * settings.vaporDensity;
        if (emission >= 1) {
          dashSamples(previous, current, 0.6 / quality, Math.min(32, Math.ceil(emission) + Math.ceil(previous.distanceTo(current) * quality)), emitAt);
          emission %= 1;
        }
      }
      if (boost && !calm && settings.afterimages > 0 && dt > 0) {
        ghostDistance += previous.distanceTo(current);
        if (ghostDistance > 2.4) {
          dashSamples(previous, current, 2.4, Math.min(settings.afterimages, Math.ceil(MAX_GHOSTS * quality)), t => {
            const ghost = ghosts[ghostCursor]; ghostCursor = (ghostCursor + 1) % settings.afterimages;
            ghost.position.lerpVectors(previous, current, t);
            ghost.mesh.quaternion.slerpQuaternions(previousRotation, vehicle.quaternion, t);
            ghost.life = 0.45;
          });
          ghostDistance %= 2.4;
        }
      }
      const showcaseRibbon = studioDemo && preview && enabled && !calm;
      if ((boost || rollStrength > .1 || showcaseRibbon) && dt > 0 && previous.distanceToSquared(current) > 0.0001) {
        const start = Math.max(0, 1 - 60 / previous.distanceTo(current));
        sample.lerpVectors(previous, current, start);
        sampleRotation.slerpQuaternions(previousRotation, vehicle.quaternion, start);
        ribbonFrom.copy(trailAnchor).applyQuaternion(sampleRotation).add(sample);
        ribbonSide.set(trailHalfWidth, 0, 0).applyQuaternion(sampleRotation);
        dashSamples(previous, current, 0.8 / quality, 16, t => {
          const slot = segmentCursor, s = segments[slot]; ribbonSpan.add(slot); segmentCursor = (slot + 1) % segments.length;
          s.roll = !boost && !showcaseRibbon;
          const kind = s.roll ? 1 : 0;
          if (ribbonKinds[slot * 6] !== kind) { ribbonKinds.fill(kind, slot * 6, slot * 6 + 6); ribbonKindDirty = true; }
          s.a.copy(ribbonFrom); s.left.copy(ribbonSide);
          sampleRotation.slerpQuaternions(previousRotation, vehicle.quaternion, t);
          sample.lerpVectors(previous, current, t);
          s.b.copy(trailAnchor).applyQuaternion(sampleRotation).add(sample);
          s.right.set(trailHalfWidth, 0, 0).applyQuaternion(sampleRotation);
          s.life = s.maxLife = Math.min(0.6, settings.trailLength / Math.max(30, car.speed));
          ribbonFrom.copy(s.b); ribbonSide.copy(s.right);
        });
      }
      for (let i = ribbonSpan.first, last = ribbonSpan.last; i <= last; i = ribbonSpan.next(i)) { // outside the span: dead, alpha 0 on the GPU
        const s = segments[i]; s.life = s.roll && !rollEnabled ? 0 : Math.max(0, s.life - dt);
        if (s.life === 0) { ribbonAlpha.fill(0, i * 6, i * 6 + 6); continue; }
        ribbonSpan.live(i);
        for (let j = 0; j < 6; j++) {
          const end = j === 2 || j === 4 || j === 5, side = j === 1 || j === 3 || j === 4 ? 1 : -1;
          corner.copy(end ? s.b : s.a).addScaledVector(end ? s.right : s.left, side);
          const offset = i * 18 + j * 3;
          ribbonPositions[offset] = corner.x - origin.x; ribbonPositions[offset + 1] = corner.y - origin.y; ribbonPositions[offset + 2] = corner.z - origin.z;
          ribbonAlpha[i * 6 + j] = enabled && s.life > 0 ? s.life / s.maxLife * (s.roll ? settings.airflowDensity * settings.airflowOpacity * .3 : calm ? 0.04 : 0.12) : 0;
        }
      }
      ribbonSpan.commit();
      if (ribbonKindDirty) ribbonGeo.attributes.rollWake.needsUpdate = true;
      for (let i = wakeSpan.first, last = wakeSpan.last; i <= last; i = wakeSpan.next(i)) {
        const p = particles[i]; p.life = p.roll && !rollEnabled ? 0 : Math.max(0, p.life - dt);
        alphas[i] = 0;
        if (p.life === 0) continue;
        wakeSpan.live(i);
        if (!p.roll) {
          p.pos.addScaledVector(p.velocity, dt); p.velocity.multiplyScalar(Math.exp(-dt * 2));
          if (p.pos.y < 0.09) { p.pos.y = 0.09; p.velocity.y = Math.abs(p.velocity.y) * 0.1; p.velocity.x *= 1 + dt; }
        }
        const age = p.maxLife - p.life;
        positions[i * 3] = p.pos.x - origin.x; positions[i * 3 + 1] = p.pos.y - origin.y; positions[i * 3 + 2] = p.pos.z - origin.z;
        sizes[i] = p.roll ? p.size : p.size + age * 2;
        alphas[i] = p.opacity * Math.min(1, age * 25) * (p.life / p.maxLife) ** 1.5;
      }
      wakeSpan.commit();
      for (let i = 0; i < ghosts.length; i++) {
        const g = ghosts[i]; g.life = Math.max(0, g.life - dt);
        g.mesh.visible = enabled && !calm && !cinematicRoad && g.life > 0 && i < settings.afterimages;
        g.mesh.position.copy(g.position).sub(origin);
        g.mesh.material.opacity = g.life / 0.45 * 0.14;
      }
      const shockDuration = studioDemo ? 0.82 : 0.23;
      shock.visible = enabled && !calm && shockAge < shockDuration;
      shock.position.copy(shockPosition).sub(origin);
      shock.scale.setScalar(studioDemo ? 0.7 + shockAge * 4.5 : 0.5 + shockAge * 20);
      shock.material.opacity = Math.max(0, 1 - shockAge / shockDuration) ** 2
        * settings.shockwave * (studioDemo ? 0.95 : nitroActive ? 0.3 : 0.45);
      flare.update(dt, time, origin, enabled && !calm, quality, Math.min(1, settings.shockwave * (studioDemo ? 2 : 1.4)), detail, countdownFlare); // default 0.5 → full in Studio, 0.7 racing
      previous.copy(current); previousRotation.copy(vehicle.quaternion);
      direction.set(0, 0.64, 3).applyMatrix4(vehicle.matrixWorld);
      return { strength, ignition: boost ? Math.max(0, 1 - shockAge / 0.25) : 0, nozzle: direction, reveal };
    },
  };
}
