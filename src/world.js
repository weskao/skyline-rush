import { playerCarAssetQuality } from './player-car-appearance.ts';
import { inspectLandmarks } from './world-landmark-inspection.js';
import { createHomeShowroom } from './home-showroom.js';
import { createTaipeiDusk } from './taipei-boulevard-dusk.ts';
import { createClassicCliffs } from './classic-cliffs.ts';
import { updateAuroraIce } from './aurora-lakeshore-ice.ts';
import { updateSkyline, shadeSkylinePool, SKYLINE_TRIM } from './skyline-scenery.ts'; import { onNeonRoof, neonRoofVisualAltitude } from './neon-roof.ts';
import * as THREE from 'three';
import { normalizePhotoView, preserveCameraView } from './world-photo-view.ts';
import { capturePhoto } from './photo-capture.ts';
import { createRoomEnvironment } from './room-environment.ts';
import { createWeatherPoints, centerWeatherOn } from './weather-points.ts';
import { createSectionSignMaterials } from './section-sign-materials.ts';
import { createCoastLook } from './coast-look.ts';
import { tokyoSunny, tourLight, updateWorldTourLamps } from './world-tour-lighting.ts';
import { applyTrackLighting, configureBloom, configureRaceFilmBloom, configureStudioBloom, upcomingRaceLighting, upcomingRaceBloom, UPCOMING_BLOOM_THRESHOLD, UPCOMING_HOME_BLOOM } from './upcoming-lighting.ts'; import { createTrackDetailLook } from './track-detail-look.ts'; import { createTrackAtlasScene } from './track-atlas-scene.ts';
import { createClassicBackdrop } from './classic-backdrop.ts';
import { createBridgeTowers } from './bridge-towers.ts';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { createLensPass } from './lens-pass.ts';
import { roadRibbon, putInstance as put } from './geometry.ts';
import { classicRoadRoute, legacyClassicRoad } from './classic-road-routes.ts';
import { createClassicRoadRender } from './classic-road-render.ts'; import { setAtlasRoadSurface } from './track-atlas-surface.ts';
import { createEffects } from './effects.js';
import { createAeroVFX } from './aero-vfx.js';
import { vfxSettings, createSprintVfx, sprintBloomBoost, sprintFovOffset } from './vfx-settings.ts';
import { raceCameraView, rigBack, rigLook, rigHeight, rigFov, rigShake, rigKick, rigRumble, rigJolt, rumbleFloor, stepCameraSwing, frameChaseSightline, frameGraphChaseVisibility, preserveGraphChaseRadius } from './race-camera.ts';
import { observeRenderSize, renderPixelRatioForQuality, renderSamples } from './render-resolution.ts';
import { warmupShaders } from './shader-warmup.ts'; import { createGaragePaintWarmup } from './garage-paint-warmup.ts';
import { createRenderer } from './webgl-renderer.ts';
import { createWorldFrameReadiness, createWorldFrameDraw, worldCinematicLayout, noGarageCinematicView, createHomeArrivalEffects, createHomeArrivalLayers } from './world-frame-readiness.ts';
import { t, getLocale, onLocaleChange } from './i18n.ts';
import { createRearLight } from './rear-light.ts';
import { createRaceVisuals, blizzardLevel, weatherDrops } from './race-visuals.ts';
import { createPreparedGarageStage, GARAGE_LIGHTING } from './garage-stage.ts';
import { applyCarReflections, createCarEnvironment, outdoorCarRoughness } from './car-reflections.ts'; import { applyPaintFinish } from './appearance.ts';
import { createDeepPerf } from './deep-perf.ts';
import { createCarBounds } from './car-bounds.ts'; import { drawnTriangles } from './perf.ts';
import { currentFoldableLayout, foldScenePane, updateFoldableProjection } from './foldable-viewport.ts';
import { createUpcomingShowcase } from './upcoming-showcase.ts';
import { UPCOMING_ENVIRONMENTS } from './upcoming-scenes/index.ts';
import { createCircuitScene } from './circuit-scene.ts';
import { createFrostbiteRaceScene } from './frostbite-race-scene.ts'; import { fitText } from './sign-text.ts'; import { MEASURED_COURSE_IDS, createMeasuredCourseScenes } from './measured-course-scenes.ts';
import { courseModelLoader, createCourseRaceScene } from './course-race-scene.ts'; import { graphOrigin, graphCarVisual, graphLookAhead, graphFinishVisual, graphRenderTravel } from './course-render-pose.ts'; import { courseItemVisualFrame, courseItemVisualPoint } from './course-items.ts'; import { isCourseRuntime } from './course-runtimes.ts';
import { FROSTBITE_ID, FROSTBITE_SPAN, frostbiteObjectSpan } from './courses/frostbite-race.ts';
import { CIRCUIT_ID, physicalGap } from './circuit-track.ts';
import { instances, material, block, CAR_STYLES, makeCar, stepWing } from './car-model.js';
import { createTrafficFleet } from './traffic-fleet.ts';
import { createCoastScenery, COAST_LIGHTING } from './coast-visuals.ts';
import { createWorldCoastAssets } from './coast-assets.ts';
import { nearestLandmark } from './landmark-bounds.ts';
import { chooseShowcaseFraming, visibleShowcaseMeshes, isOpaqueShowcaseMesh } from './showcase-framing.ts';
import { createContactShadow } from './contact-shadow.ts';
import { isRaining, racePreset } from './board-effects.ts';
import { createClassicTrackScenery } from './classic-track-scenery.ts';
import { updateClassicRoadFurniture } from './classic-gap-furniture.ts';
import { TRACK_PALETTES, applyTrackSurfaceStyle } from './track-palettes.ts';
import { createSkyScene } from './sky-scene.js';
import { skyPosition as finiteSkyPosition, skyFrame as finiteSkyFrame } from './sky-track.ts';
import { orientCarOnRoad, placeGroundShadow } from './vehicle-pose.ts';
import { updateVehicleWheels, applySkyfallWheelContact } from './vehicle-wheel-visuals.ts';
import { createRoadRecoveryView, poseRoadRecovery, frameRoadRecovery } from './road-recovery-view.ts';
import { poseFor, smoothDriftYaw, squatPitch, rearAxleLift, renderTraffic } from './vehicle-render-motion.js';
import { tokyoDriverFrame } from './tokyo-shortcuts.ts';
import { trackPoint as finitePoint, trackFrame as finiteFrame, trackLocalPosition as finitePosition, lookAheadDistance, trackRunoutFrame } from './track-paths.ts'; import { roadLift, roadLookAhead } from './road-look-ahead.ts';
import { HERO_PREVIEWS,SHOWCASE_BACKS,previewDistance,previewPlayer,previewRival,showcaseCameraPose } from './track-preview.ts';
import { createHomeShowcaseCamera } from './home-showcase-camera.ts'; import { createHomeFraming } from './home-framing.ts';
import { sectionSignKey } from './section-signs.ts';
import { createWorldTourScene } from './world-tour-scene.js';
import { RACE_TRACKS, TRICK_ROLL_TIME, SHORTCUT_TOLERANCE, shortcutPylons } from './game.js';
import { createRampPool, drawRamps } from './ramp-view.ts'; import { createHazardRenderer } from './hazard-render.ts';
import { createWorldGarageModel } from './garage-model.ts';
import { createGhostPhase } from './grace-fade.ts'; import { createRivalFleet } from './rival-fleet.js';
/** @typedef {import('./game-types.js').RaceSnapshot} RaceSnapshot */
/** @typedef {import('./game-types.js').TrackConfig} TrackConfig */
const box = new THREE.BoxGeometry(1, 1, 1);
const TOUR_IDS = new Set(['taipei', 'tokyo', 'alpine', 'coastal', 'cosmic']);
const framedRoad = (id, endless = false) => TOUR_IDS.has(id) || id === CIRCUIT_ID || (!endless && (id === FROSTBITE_ID || MEASURED_COURSE_IDS.has(id) || isCourseRuntime(id)));
export function createWorld(canvas, visual = vfxSettings(), useDesktopHomeCamera = false, getGarageView = noGarageCinematicView) {
  // Scoped continuation: finite career/Ghost path API still clamps at the finish.
  let endlessActive=false, curvedClassic = false, classicRoute = legacyClassicRoad;
  const roadCenter = d => classicRoute.point(d)[0], roadHeading = d => classicRoute.heading(d);
  const classicPosition = (d, x, y, origin, _item, out = [0, 0, 0]) => { // also the effects worldPoint: `out` is reused per particle
    const [px, pz] = classicRoute.point(d, x), [ox, oz] = classicRoute.point(origin);
    out[0] = px - ox; out[1] = y + (classicRoute.elevation?.(d) ?? 0) - (classicRoute.elevation?.(origin) ?? 0); out[2] = pz - oz; return out;
  };
  const skyPosition=(d,x=0,y=0,o=0)=>finiteSkyPosition(d,x,y,o,endlessActive),skyFrame=d=>finiteSkyFrame(d,endlessActive),
    trackPoint=(id,d)=>finitePoint(id,d,endlessActive),trackFrame=(id,d,span=false,branch=undefined)=>tokyoDriverFrame(branch,d) ?? finiteFrame(id,d,endlessActive,span),
    trackLocalPosition=(id,d,x=0,y=0,o=0,out=undefined)=>finitePosition(id,d,x,y,o,endlessActive,out);
  const renderer = createRenderer(canvas);
  renderer.info.autoReset=false; // Combine scene and composer submissions per frame for QA.
  renderer.setPixelRatio(renderPixelRatioForQuality(visual.quality, devicePixelRatio, 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#946d87');
  scene.fog = new THREE.FogExp2('#94758a', 0.0013);
  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 3000);
  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)'), touchPreference = matchMedia('(pointer: coarse)');
  const updateHomeCamera = createHomeShowcaseCamera(canvas, camera, useDesktopHomeCamera), homeFraming = createHomeFraming(canvas, camera, () => showcaseLandmark());
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType, samples: renderSamples(visual.quality), resolveDepthBuffer: false, // nothing samples the scene depth
  }));
  const renderPass = new RenderPass(scene, camera); composer.addPass(renderPass);
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.42, 0.55, 1.1);
  // The bloom blur spreads one NaN/Inf scene texel into a screen-sized black rectangle (seen when a nozzle shader hit
  // 0*Inf at an MSAA sliver). Dropping non-finite texels at the high pass caps such a bug at a one-pixel speck.
  const highPass = bloom.materialHighPassFilter, texel = 'vec4 texel = texture2D( tDiffuse, vUv );';
  if (!highPass.fragmentShader.includes(texel)) throw new Error('UnrealBloomPass high pass changed: move the NaN guard');
  highPass.fragmentShader = highPass.fragmentShader.replace(texel, `${texel} if ( any( isnan( texel ) ) || any( isinf( texel ) ) ) texel = vec4( 0.0 );`);
  composer.addPass(bloom);
  const lens = createLensPass(bloom);
  composer.addPass(lens); // also tone-maps and encodes: see lens-pass.ts
  const deepPerf = createDeepPerf(location.search, renderer, composer, () => visual.quality);
  const environment = createRoomEnvironment(renderer);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.42; let garageStage = null, garagePaint = null, garagePreviewSkins = {};
  const carEnvironment = createCarEnvironment(renderer);
  const upcomingStage = createUpcomingShowcase(UPCOMING_ENVIRONMENTS, environment.texture, carEnvironment, host => garageModel?.release(host)); // runs after createWorld returns, so garageModel is initialised
  const ambient = new THREE.HemisphereLight('#90bcff', '#15273f', 1.7), detailLook = createTrackDetailLook(ambient);
  scene.add(ambient);
  const sunlight = new THREE.DirectionalLight('#ffb88a', 2.3);
  const tunnelLights = [-1,1].map(()=>new THREE.PointLight('#b5a27b',0,35,2));
  tunnelLights.forEach(light=>{light.visible=false;scene.add(light);});
  const roadsideLamps=[-1,1].map(()=>new THREE.PointLight('#d0bd9b',0,46,2));
  roadsideLamps.forEach(light=>{light.visible=false;scene.add(light);});
  sunlight.position.set(-170, 100, -190);
  scene.add(sunlight);
  const coastLook = createCoastLook({ scene, renderer, lens, room: environment.texture, roomIntensity: 0.42, baseUrl: import.meta.env.BASE_URL, sun: sunlight, cars: carEnvironment });
  const { sky, sun, sea, seaLines, mountains, auroraIce, taipeiDusk } = createClassicBackdrop(scene, box, put);
  const updateTaipeiDusk = createTaipeiDusk(taipeiDusk,sunlight.color);
  const city = new THREE.Group();
  scene.add(city);
  const buildingMat = material('#17344d', 0.5, 0.38);
  const buildings = shadeSkylinePool(instances(box, buildingMat, 160 * (1 + SKYLINE_TRIM), city), 160); // bodies, then trim
  const windows = instances(box, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 0.95, 0.45) }), 160 * 18, city);
  const buildingData = [];
  for (let i = 0; i < 160; i++) {
    const side = i % 2 ? -1 : 1;
    buildingData.push({ x: side * (110 + (i * 37 % 550)), d: i * 39 % 2200, w: 12 + i * 7 % 24, h: 18 + (i * 31 % 145) });
  }
  const segments = 120;
  const roadGeometry = roadRibbon(segments);
  const roadMaterial = material('#142534', 0.3, 0.5);
  roadMaterial.envMapIntensity = 0.25;
  const road = new THREE.Mesh(roadGeometry, roadMaterial);
  road.name = 'classic-road'; road.frustumCulled = false;
  scene.add(road);
  const laneLines = instances(box, new THREE.MeshBasicMaterial({ color: '#d9dcda' }), segments * 3, scene);
  const curbs = instances(box, material('#2b4359'), segments * 2, scene);
  const edgeLines = instances(box, new THREE.MeshBasicMaterial({ color: '#ffc174' }), segments * 2, scene);
  const pillars = instances(box, material('#657481'), 40, scene);
  const poles = instances(box, material('#465967', 0.65), 48, scene);
  const lamps = instances(box, new THREE.MeshBasicMaterial({ color: '#ffe5c1' }), 24, scene);
  const railLights = instances(box, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.12, 1.2, 1.7) }), segments * 2, scene);
  const tunnelRoofs = instances(box, new THREE.MeshStandardMaterial({ color: '#38526d', transparent: true, opacity: .4, depthWrite: false }), segments, scene);
  const tunnelWalls = instances(box, material('#23344b'), segments * 2, scene);
  // Shortcut floor sits at the corridor's lower edge, so the car visibly flies the band above it.
  const shortcutDeck = instances(box, new THREE.MeshBasicMaterial({ transparent: true, opacity: .28, depthWrite: false }), segments, scene);
  const shortcutPylonMeshes = instances(box, material('#d9dcda', .4, .5), 8, scene);
  const hazardMeshes = createHazardRenderer(scene, box, instances, put, (id, s, x, y, origin, center) => id === 'spiral' ? skyPosition(s, x, y, origin)
    : framedRoad(id, endlessActive) ? trackLocalPosition(id, s, x, y, origin) : classicPosition(s, x, y, origin),
    (_, s) => curvedClassic ? -roadHeading(s) : 0);
  const launchRamps = createRampPool(scene);
  // Neon uprights + beam for each timed checkpoint; pooled like the gauntlet barriers.
  const checkpointGates = instances(box, new THREE.MeshBasicMaterial({ color: '#54f3dd' }), 48, scene);
  checkpointGates.name = 'checkpoint-gates'; checkpointGates.count = 0;
  shortcutDeck.name = 'shortcut-deck'; shortcutPylonMeshes.name = 'shortcut-pylons';
  const surfaceMarks = instances(box, new THREE.MeshBasicMaterial({ color: '#9ae6ff', transparent: true, opacity: .3, depthWrite: false }), segments, scene);
  const classicCliffs = createClassicCliffs(scene);
  const cliffs = instances(new THREE.ConeGeometry(1, 1, 5), material('#a15339'), 40, scene);
  const { animate: animateWeather, geometry: weatherGeometry, points: weather } = createWeatherPoints();
  scene.add(weather);
  const { signs, signTextures, signPaints } = createSectionSignMaterials();
  const sectionSigns = Array.from({ length: Math.max(...Object.values(RACE_TRACKS).map(track => track.sections.length)) }, () => {
    const group = new THREE.Group();
    block(group, material('#637282'), 0, 2.5, 0, .2, 5, .2);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(8, 1.5), signs.gap); panel.position.y = 5; group.add(panel); scene.add(group);
    return { group, panel };
  });
  const towers = createBridgeTowers(scene);
  const finish = new THREE.Group();
  const finishMat = material('#d1d6d3');
  block(finish, finishMat, -13, 7, 0, 0.6, 14, 0.6);
  block(finish, finishMat, 13, 7, 0, 0.6, 14, 0.6);
  block(finish, finishMat, 0, 13, 0, 26, 1.2, 0.7);
  const checkBlack = material('#17232f');
  for (let i = 0; i < 20; i++) block(finish, i % 2 ? finishMat : checkBlack, i * 1.25 - 11.9, 0.035, 0, 1.25, 0.025, 3);
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 1024; signCanvas.height = 128;
  const ctx = signCanvas.getContext('2d');
  const signTexture = new THREE.CanvasTexture(signCanvas);
  signTexture.colorSpace = THREE.SRGBColorSpace;
  const paintFinish = locale => {
    ctx.fillStyle = '#182c39'; ctx.fillRect(0, 0, 1024, 128);
    ctx.fillStyle = '#f6f0e5'; ctx.textAlign = 'center';
    fitText(ctx, t('sign.finish', undefined, locale), 512, 88, 960, 64, locale);
    signTexture.needsUpdate = true;
  };
  const redrawAllSigns = locale => { signPaints.forEach(paint => paint(locale)); paintFinish(locale); };
  redrawAllSigns(getLocale());
  const stopLocaleSigns = onLocaleChange(redrawAllSigns);
  const finishSign = new THREE.Mesh(new THREE.PlaneGeometry(18, 2.25), new THREE.MeshBasicMaterial({ map: signTexture, side: THREE.DoubleSide }));
  finishSign.position.set(0, 12.9, 0.4);
  finish.add(finishSign);
  scene.add(finish);
  const player = makeCar(CAR_STYLES.roadster);
  scene.add(player);
  applyCarReflections(player, carEnvironment, 'outdoor');
  const ghostPhase = createGhostPhase(player); // before aero VFX attach to it
  const rearLight = player.userData.rearLight;
  const fleet = createRivalFleet(scene, carEnvironment), rivals = fleet.cars;
  const flightVehicles = [player, ...rivals];
  // ×2 covers the double-traffic daily modifier. Instanced (traffic-fleet.ts): `traffic` holds poses, not meshes.
  const trafficFleet = createTrafficFleet(scene, Math.max(...Object.values(RACE_TRACKS).map(track => Math.round(36 * track.trafficDensity * 2)))), traffic = trafficFleet.cars;
  applyCarReflections(trafficFleet.group, carEnvironment, 'outdoor'); trafficFleet.dress(carEnvironment);
  // Best-run ghost: the player's shape in one translucent material.
  const ghostCar = makeCar(CAR_STYLES.roadster);
  const ghostMaterial = new THREE.MeshBasicMaterial({ color: '#8fd3ff', transparent: true, opacity: 0.3, depthWrite: false });
  ghostCar.traverse(object => { if (object.material) { [].concat(object.material).forEach(mat => mat.dispose()); object.material = ghostMaterial; } });
  ghostCar.userData.jets.visible = ghostCar.visible = false; ghostCar.name = 'ghost-car';
  scene.add(ghostCar);
  const { shadow, update: updateContactShadow, dispose: disposeContactShadow } = createContactShadow(scene);
  const skyScene = createSkyScene(scene);
  const worldTourScene = createWorldTourScene(scene, trafficFleet.vehicles), atlasScene = createTrackAtlasScene(scene,{baseUrl:import.meta.env.BASE_URL});
  const coastScenery = createCoastScenery(scene), classicScenery = createClassicTrackScenery(scene, sea);
  const coastAssets = createWorldCoastAssets(renderer, { scene, scenery: coastScenery, road, sky, sun, sea, seaLines, mountains, city, towers, poles, replaced: [classicScenery.groups.neon, poles, lamps, pillars, tunnelRoofs, tunnelWalls], spiral: skyScene.parts, tour: worldTourScene }, canvas.dataset);
  // Inspect car occlusion only when the showroom angle changes.
  const showcaseOccluders = scene.getObjectByName('World Tour authored scenery');
  const showcaseRay = new THREE.Raycaster();
  const showcaseProbe = new THREE.PerspectiveCamera(50,1,.1,3000);
  const carSightPoints = [
    new THREE.Vector3(0,1.55,0),
    new THREE.Vector3(-.85,1.05,1.25),
    new THREE.Vector3(.85,1.05,1.25),
    new THREE.Vector3(-.85,1.05,-1.25),
    new THREE.Vector3(.85,1.05,-1.25),
  ];
  const sightTarget = new THREE.Vector3();
  const sightDirection = new THREE.Vector3();
  const projectedSight = new THREE.Vector3();
  let clearanceKey = '', clearancePlan = [0,0,0];
  // Orbit reuses eight fitted poses.
  const orbitTurns = [0,1,2,3,4,5,6,7].map(i=>i*Math.PI/4), spin = (v,a) => v.clone().sub(player.position).applyAxisAngle(camera.up,a).add(player.position);
  // Frame the full vehicle silhouette, including wheels.
  const { projectedCarBounds, carCorner } = createCarBounds(showcaseProbe, camera, player, () => aero.group);
  let framingKey = '', framing = { back: 0, down: 0, side: 0 };
  const framingAxis = new THREE.Vector3(), framingRight = new THREE.Vector3();
  const showcaseLandmarks = () => trackId === 'spiral' ? skyScene.landmarks()
    : trackId === CIRCUIT_ID ? circuitScene.landmarks() : TOUR_IDS.has(trackId) ? worldTourScene.landmarks() : [];
  const showcaseLandmark = (landmarks = showcaseLandmarks()) => landmarks.find(hero=>hero.visible&&hero.userData.landmarkKind===HERO_PREVIEWS[trackId]?.landmark) ?? nearestLandmark(landmarks,lookTarget); // the Home fit keeps it framed
  function frameShowcaseCar(distance, fov, view) {
    const tightPortrait = view === 'hero' && camera.aspect < .8;
    const key=[trackId,view,visual.airflow,visual.quality,camera.aspect.toFixed(3),garageHomePreview,fov,
      tightPortrait ? canvas.dataset.garageModelInstances : '', Math.round(player.userData.wheels[0].rotation.z*4)].join(':'); // Hovering wheels change the silhouette.
    if(view!=='drive') framingAxis.copy(desiredCamera).sub(player.position).setY(0).normalize();
    if(key!==framingKey) {
      framingKey=key;
      const frame=trackId==='spiral'?skyFrame(distance):
        curvedClassic||framedRoad(trackId, endlessActive)?trackFrame(trackId,distance):null;
      if(view==='drive') framingAxis.set(...(frame?frame.forward:[0,0,-1])).negate();
      framingRight.set(...(frame?frame.right:[1,0,0]));
      const landmark=view==='drive'?showcaseLandmark():null;
      const carBounds = (eye, look, measure) => projectedCarBounds(eye, look, measure, undefined, fov, tightPortrait);
      carBounds(desiredCamera, lookTarget, true);
      framing=chooseShowcaseFraming({
        eye:desiredCamera,look:lookTarget,axis:framingAxis,right:framingRight,landmark,
        probe:showcaseProbe,corner:carCorner,carBounds,spin,
        turns:view==='orbit'?orbitTurns:[0],backs:SHOWCASE_BACKS,
      });
    }
    desiredCamera.addScaledVector(framingAxis,framing.back);
    lookTarget.addScaledVector(framingRight,framing.side).y-=framing.down;
  }
  function showroomClearShare(eye, look, projection = null) {
    if(!showcaseOccluders?.visible) return 1;
    const probe=projection||showcaseProbe;
    if(!projection) {
      probe.aspect=camera.aspect;
      probe.position.copy(eye);
      probe.lookAt(look);
      probe.updateProjectionMatrix();
    }
    probe.updateMatrixWorld(true);
    showcaseOccluders.updateMatrixWorld(true);
    player.updateMatrixWorld(true);
    const visibleMeshes = visibleShowcaseMeshes(showcaseOccluders);
    let clear=0;
    for(const local of carSightPoints) {
      sightTarget.copy(local).applyMatrix4(player.matrixWorld);
      projectedSight.copy(sightTarget).project(probe);
      if(Math.abs(projectedSight.x)>.93 || Math.abs(projectedSight.y)>.93 ||
        projectedSight.z<=-1 || projectedSight.z>=1)continue;
      sightDirection.copy(sightTarget).sub(eye);
      const length=sightDirection.length();
      // Don't mistake the road just below the wheels for car occlusion.
      if(length<.5)continue;
      showcaseRay.set(eye,sightDirection.multiplyScalar(1/length));
      showcaseRay.far=length-.4;
      const obscured = showcaseRay.intersectObjects(visibleMeshes, false).some(hit => isOpaqueShowcaseMesh(hit.object));
      if(!obscured)clear++;
    }
    return clear/carSightPoints.length;
  }
  function avoidShowcaseObstruction(distance) {
    if(!showcaseOccluders?.visible)return;
    const frame=trackFrame(trackId,distance);
    const right=new THREE.Vector3(...frame.right);
    const forward=new THREE.Vector3(...frame.forward);
    // Offsets follow the chosen angle: "back" means away from the car, not along the road.
    if(visual.view!=='drive') right.crossVectors(forward.copy(player.position).sub(desiredCamera).setY(0).normalize(),camera.up);
    const offset=([side,up,back])=>right.clone().multiplyScalar(side).addScaledVector(forward,-back).add(new THREE.Vector3(0,up,0));
    // One decision per mode; orbit judges each move around its whole circle and re-aims it as it turns.
    const key=[trackId,visual.view,visual.airflow,visual.quality,camera.aspect.toFixed(3),garageHomePreview,garagePose?.mode].join(':');
    if(key!==clearanceKey) {
      clearanceKey=key;
      clearancePlan=[0,0,0];
      // Include road-relative bearings every 15° (and their midpoints) instead of eight samples tied to boot time.
      const delta=desiredCamera.clone().sub(player.position);
      const bearing=Math.atan2(delta.dot(new THREE.Vector3(...frame.right)),-delta.dot(new THREE.Vector3(...frame.forward)));
      const turns=visual.view==='orbit'?Array.from({length:48},(_,i)=>i*Math.PI/24-bearing):[0];
      const share=eye=>Math.min(...turns.map(a=>showroomClearShare(spin(eye,a),spin(lookTarget,a))));
      let best=share(desiredCamera);
      // Try a small dolly-back first: for a high landmark aim (Tokyo/Alpine),
      // a tall camera can actually push the car BELOW the screen. Alternative
      // lateral/height moves handle viaducts, facades and mountain shoulders;
      // orbit never sidesteps, so it keeps circling the car itself.
      // The per-track landmark target is never changed or removed.
      if(best<.8) for(const plan of [[0,0,3],[0,0,5],[-4,0,3],[4,0,3],
        [0,2.5,4],[-4,3,5],[4,3,5],[0,5,6],[-7,6,5],[7,6,5]]) {
        if(plan[0]&&turns.length>1)continue;
        const value=share(desiredCamera.clone().add(offset(plan)));
        if(value>best) { best=value; clearancePlan=plan; }
        if(value===1)break;
      }
    }
    desiredCamera.add(offset(clearancePlan));
  }
  const effectFrame = (s, item) => trackFrame(trackId, s, trackId === FROSTBITE_ID && !!item && frostbiteObjectSpan(s, item.x, item.altitude));
  const circuitScene = createCircuitScene(scene), frostbiteScene = createFrostbiteRaceScene(scene), courseScene = createCourseRaceScene(scene, courseModelLoader(renderer)), measuredScenes = createMeasuredCourseScenes(scene);
  const effects = createEffects(scene, (s) => trackId === CIRCUIT_ID ? 0 : framedRoad(trackId, endlessActive) ? trackPoint(trackId,s).x : trackId === 'spiral' ? skyPosition(s)[0] : roadCenter(s), { camera, renderer, pickupEnvironment: carEnvironment, player, roadShadow: shadow });
  const aero = createAeroVFX(scene, player, shadow), arrivalEffects = createHomeArrivalEffects(ids => { aero.setSkins(ids); effects.setDriftTrail(ids['drift-trail']); effects.setNitroTrail(ids); }), arrivalLayers = createHomeArrivalLayers(aero.worldEffects, effects.previewParticles, effects.previewMarks);
  const garageModel = createWorldGarageModel(canvas, renderer, camera), homeModelHost = { name: 'home', car: player, keep: aero.group, scene, fitAirflow: aero.fitAirflow };
  const sprintVisual = createSprintVfx();
  const sprintInput = { phase: 'ready', nitro: false, chain: 0, boost: false, speed: 0, cap: 110, dt: 0, enabled: true, quality: 'high', reducedMotion: false };
  let garageHomeVisual = { ...visual, airflow: true }, garageHiddenVisual = { ...visual, enabled: false };
  const projectedNozzle = new THREE.Vector3(), aeroOrigin = new THREE.Vector3(), arrivalFeedback = { nozzle: player.position, strength: 0, ignition: 0 };
  const desiredCamera = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();
  const smoothLook = new THREE.Vector3(0, 2, -25), rumble = new THREE.Vector3(), jolt = new THREE.Vector3(); // rumble: the world offset (rumble + jolt) added after lookAt last frame
  let cameraMode = 0, cameraSwing = 0;
  const recoveryView = createRoadRecoveryView(canvas);
  let initialized = false, lastRace = null, trackId, carBank = 0, spanLift = new THREE.Vector3(), nextLift = new THREE.Vector3(); const courseOriginPoint = [0, 0, 0];
  const graphPoint = (s, x, y, origin, item, out) => lastRace.course && item ? courseItemVisualPoint(lastRace.course, item, x, y, courseOriginPoint, out) : trackLocalPosition(trackId, s, x, y, origin, out), graphFrame = (s, item) => courseItemVisualFrame(lastRace.course, item);
  const classicEffects = { worldPoint: classicPosition, worldFrame: effectFrame }, framedEffects = { worldPoint: graphPoint }; // effects options, refreshed in place each frame
  const classicRoadRender = createClassicRoadRender({ road, laneLines, curbs, edgeLines, railLights, tunnelRoofs, tunnelWalls, shortcutDeck, surfaceMarks }, segments, put, SHORTCUT_TOLERANCE);
  let photoView = null, photoCapture = null, garageCamera = null, garageHomePreview = false, garagePose = null, garageLighting = 'bright'; const isRaceFilmView = () => !cameraMode && !photoView;
  const syncGarageLighting = () => { lens.uniforms.gain.value = garageCamera || garagePose ? GARAGE_LIGHTING[garageLighting] : 1; };
  const raceVisuals = createRaceVisuals({ scene, renderer, sky: sky.material.uniforms });
  let warmupPending = true, garageWarmupPending = true; const garagePaintWarmup = createGaragePaintWarmup(renderer, camera);
  function ensureGarageStage() {
    if (garageStage) return;
    garageStage = createPreparedGarageStage(environment.texture, carEnvironment, visual, garagePaint, garagePreviewSkins);
    garageWarmupPending = true;
  }
  const restoreWarmup = () => { warmupPending = garageWarmupPending = true; garagePaintWarmup.reset(); frames.invalidate(); };
  canvas.addEventListener('webglcontextrestored', restoreWarmup);
  const sizing = observeRenderSize(canvas, renderer, composer, camera, visual.quality);
  const frames = createWorldFrameReadiness(canvas);
  const drawFrame = createWorldFrameDraw(renderer, composer, frames, deepPerf, { canvas, camera, player, ...worldCinematicLayout(canvas, getGarageView), allowRaceMotion: () => visual.enabled && !visual.comfortable && visual.quality !== 'low' && !motionPreference.matches && !cameraMode && !document.body.dataset.tutorial, onHomeArrivalEnd: () => { if (arrivalEffects.stop()) { aero.reset(); effects.reset(); } } });
  const homeShowroom = createHomeShowroom(scene, camera, player, [ambient, sunlight], canvas);
  function updateCar(mesh, car, distance, center, time, dt, isPlayer = false, input = {}, pose = car, graphTravel = undefined) {
    const graphView = lastRace?.course && isCourseRuntime(trackId) ? graphCarVisual(lastRace.course, isPlayer ? 'YOU' : car.id, courseOriginPoint, graphTravel) : null;
    const relative = graphView ? graphView.separation : physicalGap(trackId, distance, pose.distance), rooftop = isPlayer && onNeonRoof(lastRace, car);
    const pastLine = !endlessActive && pose.distance > lastRace.length;
    const onRunout = pastLine && (car.finishTime != null || (isPlayer && lastRace.phase === 'finished') || (trackId === 'tokyo' && lastRace.traffic.includes(car)));
    const offRoad = car.finishTime == null && (graphView?.finished || (pastLine && !onRunout && trackId !== CIRCUIT_ID && (trackId === 'spiral' || framedRoad(trackId))));
    mesh.visible = isPlayer || (!offRoad && relative < 900 && (graphView != null || relative > -55));
    if (!mesh.visible) return; mesh.userData.roadDistance = pose.distance; mesh.userData.span = !!car.span; mesh.userData.altitude = rooftop ? 0 : (pose.altitude || 0) - (car.span ? FROSTBITE_SPAN.altitude - SHORTCUT_TOLERANCE : 0); // the pose the shadow sits under (a span car's on the deck)
    if (curvedClassic || trackId === 'spiral' || framedRoad(trackId, endlessActive)) {
      if (graphTravel) mesh.userData.altitude = graphTravel.altitude;
      if (graphView) mesh.userData.graphRoadFrame = graphView.frame;
      const frame = graphView?.frame ?? (onRunout ? trackRunoutFrame(trackId, pose.distance) : trackFrame(trackId, pose.distance, car.span, car.tokyoShortcut));
      if (curvedClassic) mesh.position.fromArray(classicPosition(pose.distance, pose.x, pose.altitude || 0, distance));
      else if (graphView) mesh.position.fromArray(graphView.position);
      else {
        const { point, right, up } = frame, origin = trackPoint(trackId, distance);
        mesh.position.set(point.x - origin.x + right[0] * pose.x + up[0] * (pose.altitude || 0),
          point.y - origin.y + right[1] * pose.x + up[1] * (pose.altitude || 0),
          point.z - origin.z + right[2] * pose.x + up[2] * (pose.altitude || 0));
      }
      // Compose every visual offset in local car axes, retaining the actual road pitch/bank.
      // Reading/writing Euler rotation after setting the track quaternion used to
      // overwrite its banking and snap near 90-degree spiral headings.
      const driftYaw = mesh.userData.driftYaw = smoothDriftYaw(mesh.userData.driftYaw ?? 0, car.drift, dt, car.heading);
      const bank = isPlayer ? -(pose.steering || 0) * (!rooftop && pose.altitude > 0.8 ? 0.12 : 0.045) : 0;
      const trick = !(motionPreference.matches || visual.comfortable) && car.trick;
      const trickRoll = trick ? trick.dir * Math.PI * 2 * THREE.MathUtils.smoothstep(trick.time, 0, TRICK_ROLL_TIME) : 0;
      const pitch = car.thrusting ? -0.06 : Math.min(0.08, -(pose.verticalSpeed || 0) * 0.006), squat = isPlayer ? squatPitch(sprintVisual.frame.squat) : 0, squatLift = rearAxleLift(mesh, squat);
      orientCarOnRoad(mesh, frame, bank + trickRoll, pitch + squat, driftYaw).translateY(squatLift); mesh.userData.altitude += squatLift; // NITRO/BOOST squat on the rear tyres; the shadow stays on the road
    } else {
      mesh.position.set(roadCenter(pose.distance) - center + pose.x, pose.altitude || 0, -relative);
      const driftYaw = mesh.userData.driftYaw = smoothDriftYaw(mesh.userData.driftYaw ?? 0, car.drift, dt, car.heading);
      mesh.rotation.y = -roadHeading(pose.distance) + driftYaw;
      const bank = isPlayer ? -(pose.steering || 0) * (!rooftop && pose.altitude > 0.8 ? 0.12 : 0.045) : 0;
      const trick = !(motionPreference.matches || visual.comfortable) && car.trick;
      const bankFrom = THREE.MathUtils.euclideanModulo(mesh.rotation.z + Math.PI, Math.PI * 2) - Math.PI;
      mesh.rotation.z = trick ? bank + trick.dir * Math.PI * 2 * THREE.MathUtils.smoothstep(trick.time, 0, TRICK_ROLL_TIME) : THREE.MathUtils.damp(bankFrom, bank, 8, dt);
      mesh.rotation.x = THREE.MathUtils.damp(mesh.rotation.x, car.thrusting ? -0.06 : Math.min(0.08, -(pose.verticalSpeed || 0) * 0.006), 7, dt);
    }
    if (!mesh.userData.jets) return; // a traffic pose: its instanced car has no moving parts
    if (mesh.userData.rivalFitOffset) mesh.translateZ(mesh.userData.rivalFitOffset);
    mesh.userData.jets.visible = !!car.thrusting;
    mesh.userData.brakeLight.color.copy(mesh.userData.lightColor).multiplyScalar(Math.max(car.braking ? 2.3 : 1, mesh.userData.driveCue?.update(car, visual, motionPreference.matches || visual.comfortable, time, distance) ?? 1)); // rivals only carry driveCue
    const { wing } = mesh.userData;
    const downforce = isPlayer && visual.enabled && visual.airflow && visual.aeroMode === 'downforce';
    const boosting = car.boosting || car.nitroTime > 0 || car.miniBoost > 0;
    if (wing.userData.lift) stepWing(wing, boosting || car.braking, downforce || !rooftop && pose.altitude > 0.8, dt);
    else wing.rotation.x = THREE.MathUtils.damp(wing.rotation.x, car.braking || downforce ? -0.35 : boosting ? 0.08 : 0, 8, dt);
    updateVehicleWheels(mesh, pose, rooftop, dt);
    if (graphTravel && graphView && !car.recovery) applySkyfallWheelContact(mesh, graphTravel, courseOriginPoint, graphView.frame);
  }
  return {
    deepPerf,
    resize: sizing.resize, invalidateFrame() { frames.invalidate(); }, preloadTrackAssets(id) { coastAssets.prefetch(id, visual.quality, visual.ultra); void coastLook.preload(id, 'track', visual.quality); }, setUpcomingTrack(id) { return upcomingStage.setTrack(id); }, setGarageCamera(snapshot) { if (!!garageCamera !== !!snapshot) initialized = false; garageCamera = snapshot; if (snapshot) ensureGarageStage(); if (!snapshot) { renderPass.scene = scene; camera.updateProjectionMatrix(); } syncGarageLighting(); }, setCosmeticSkins(ids) { arrivalEffects.setEquipped(ids ?? {}); upcomingStage.setAirflowSkin(ids?.airflow); }, setGaragePose(pose) { garagePose = pose; syncGarageLighting(); }, setGarageLighting(level) { garageLighting = level; syncGarageLighting(); },
    setGarageSkinPreview(ids, home = false, visible = true) {
      garagePreviewSkins = ids;
      garageHomePreview = home && !garageCamera;
      garageStage?.setSkins(ids);
      garageStage?.setEffectsVisible(visible);
      aero.setVisible(!garageHomePreview || visible);
      if (garageHomePreview) aero.setSkins(ids);
      upcomingStage.setGaragePreview(garageHomePreview ? ids : null, !garageHomePreview || visible);
    },
    getGarageCameraYaw() { return garageStage?.getCameraYaw(); },
    inspectCosmeticPreview() { return garageCamera && garageStage ? garageStage.inspectCosmetics() : upcomingStage.inspectCosmetics() ?? aero.inspectCosmetics(); },
        inspectGarageStudio() { if (garageStage && garageCamera) return garageStage.inspectBounds(camera); if (!garageHomePreview) return null; const { minX, maxX, minY, maxY } = projectedCarBounds(camera.position, camera.getWorldDirection(new THREE.Vector3()).add(camera.position), true, upcomingStage.modelHost ?? undefined); return { minX, maxX, minY, maxY, inFrame: minX > -.94 && maxX < .94 && minY > -.94 && maxY < .94, frame: renderer.info.render.frame }; }, // Home: QA reads how much of the showroom the car fills
    previewAppearance(paint) {
      garagePaint = paint; garageStage?.setPaint(paint); upcomingStage.setPaint(paint);
      applyPaintFinish(player.userData.body.material, paint, outdoorCarRoughness(paint.roughness));
      player.userData.lightColor.fromArray(paint.light);
    },
    setRenderScale: sizing.setScale,
    raceFramePending: frames.racePending,
    configureVFX(options) {
      visual=vfxSettings(options); garageHomeVisual = { ...visual, airflow: true }; garageHiddenVisual = { ...visual, enabled: false }; garageStage?.configureVFX(visual);
      sizing.setQuality(visual.quality);
    },
    cycleCamera() { cameraMode = (cameraMode + 1) % 2; return cameraMode; }, isRaceFilmView,
    resetRaceCamera() { initialized = false; cameraMode = cameraSwing = carBank = 0; },
    setPhotoView(options) { raceVisuals.photo(options ? options.sky : null); photoView = normalizePhotoView(options); },
    capturePhoto() {
      if (photoCapture) return Promise.reject(new Error('Photo capture already in progress'));
      return new Promise((resolve,reject) => { photoCapture = { resolve, reject }; });
    },
    renderSnapshot(race, time) { return this.render(race, 0, time, undefined, undefined, null, null, true); },
    render(race, dt, idleTime, input = {}, presentation = {}, ghost = null, motion = null, snapshot = false) {
      const opening = drawFrame.prepareOpening(race, snapshot, performance.now()), studioPose = garageCamera ?? opening?.studio, cinematicRoad = !!opening?.road;
      if (opening && opening.venue !== 'home') { if (opening.studio) ensureGarageStage(); if (opening.road) race = opening.road; snapshot = true; }
      const modelPending = garageModel.frame(playerCarAssetQuality(visual.quality), race.phase, garageHomePreview || !!studioPose, studioPose ? garageStage?.modelHost ?? null : null, race.phase === 'ready' ? upcomingStage.modelHost : null, homeModelHost, !frames.hasRaceFrame(race));
      const preview = race.phase === 'ready', foldable = currentFoldableLayout(), recovery = recoveryView.update(race.phase, race.player.recovery);
      // Garage has a live procedural replacement while the selected model downloads. Only the regular Home/race first frame waits.
      const modelBlocksScene = modelPending && !(preview && garageHomePreview);
      // Rehearsal uses a ready-state race, but its authored road lens must not inherit the Home panel crop.
      const { homeStage, homeFit, heroPose, showroom, homeFov, portraitShift } = updateHomeCamera(race.trackId, visual, preview, !!(garageCamera || garageHomePreview), !!foldable, snapshot, !!upcomingStage.scene, upcomingStage.authoredShot || cinematicRoad);
      updateFoldableProjection(camera, garageCamera || photoView ? null : foldable, preview, !cinematicRoad && homeStage && !framedRoad(race.trackId), portraitShift);
      if (!showroom && !snapshot) homeShowroom.clear();
      if (studioPose && garageStage && preview) { const stage = garageStage, drawStudio = () => { renderPass.scene = stage.scene; stage.update(camera, studioPose, idleTime, motionPreference.matches || visual.comfortable); lens.uniforms.boost.value = lens.uniforms.impact.value = lens.uniforms.pressure.value = 0; const hdrPractical = configureStudioBloom(bloom, visual.quality, !!opening?.ignition && visual.enabled && !visual.comfortable && !motionPreference.matches); if (garageWarmupPending && !opening && !modelPending) { garageWarmupPending = false; warmupShaders(renderer, stage.scene, camera, composer.readBuffer); } if (!opening && !snapshot && !modelPending) garagePaintWarmup.prepare(stage.scene, stage.modelHost.car, composer.readBuffer, 'studio'); return drawFrame(race, dt, snapshot, null, opening ? { ...opening, actor: stage.modelHost.car, hdrPractical } : undefined); };
        return opening ? preserveCameraView(camera, () => stage.drawOpeningStudio(drawStudio, opening.ignition === true)) : drawStudio(); } // Studio shares the renderer but an opening shot does not leave its camera behind.
      if (preview && upcomingStage.scene && (!opening || opening.venue === 'home')) {
        if (modelBlocksScene && !opening) return frames.wait(snapshot);
        renderPass.scene = upcomingStage.scene; const stageArrival = opening?.venue === 'home' && !motionPreference.matches && !visual.comfortable && visual.enabled;
        upcomingStage.update(camera, idleTime, visual, motionPreference.matches || visual.comfortable, heroPose, homeFov, stageArrival);
        homeFraming.fitStage(homeFit, snapshot, upcomingStage.activeTrack ?? '', foldable && foldScenePane(foldable) || undefined, projectedCarBounds, upcomingStage.modelHost);
        lens.uniforms.boost.value = lens.uniforms.impact.value = lens.uniforms.pressure.value = 0;
        configureBloom(bloom, visual.quality, UPCOMING_HOME_BLOOM, UPCOMING_BLOOM_THRESHOLD); if (garageHomePreview && !snapshot && !modelPending && upcomingStage.modelHost) garagePaintWarmup.prepare(upcomingStage.scene, upcomingStage.modelHost.car, composer.readBuffer, upcomingStage.activeTrack ?? 'showcase');
        return drawFrame(race, dt, snapshot, upcomingStage.activeTrack ?? race.trackId, opening ? { ...opening, actor: upcomingStage.modelHost?.car, onArrival: stageArrival ? cue => { upcomingStage.drawArrival(race, cue, dt, visual, false); return undefined; } : undefined } : undefined);
      }
      renderPass.scene = scene;
      endlessActive = !!race.endless;
      const authoredClassic = race.endless?.practice ? undefined : classicRoadRoute(race.trackId);
      curvedClassic = !!authoredClassic;
      classicRoute = authoredClassic ?? legacyClassicRoad;
      const lighting = upcomingRaceLighting(race.trackId);
      const car = race.player;
      const alpha = race.phase === 'racing' ? motion?.alpha ?? 1 : 1; let visualCar = poseFor(player, car, motion?.previous?.player, alpha);
      const reducedMotion = motionPreference.matches || visual.comfortable;
      const motionDt = preview || race.phase === 'racing' || race.phase === 'countdown' ? dt : 0;
      if (trackId !== race.trackId) {
        sprintVisual.reset();
        raceVisuals.reset();
        trackId = race.trackId;
        const palette = TRACK_PALETTES[trackId];
        hazardMeshes.setTrack(trackId);
        scene.background.set(palette.fog); scene.fog.color.set(palette.fog);
        sky.material.uniforms.top.value.set(palette.top); sky.material.uniforms.horizon.value.set(palette.horizon);
        sky.material.uniforms.warmth.value = palette.warmth; sky.material.uniforms.aurora.value = trackId === 'aurora' || trackId === FROSTBITE_ID ? 1 : 0;
        sky.material.uniforms.cloudOpacity.value = trackId==='cosmic'?0:trackId==='tokyo'?.96:trackId==='alpine'?.45:trackId==='coastal'?.32:trackId==='taipei'?.36:1;
        sky.material.uniforms.cloudTint.value.set(trackId==='alpine'?'#647575':trackId==='coastal'?'#82989a':trackId==='taipei'?'#77898b':trackId==='tokyo'?'#192b4a':trackId==='skyfall-archipelago'?'#b2d8e9':'#4d3d60');
        sky.material.uniforms.cloudSun.value = trackId === 'tokyo' ? .12 : 1;
        applyTrackLighting(trackId, lighting, TOUR_IDS.has(trackId), palette.sun, sunlight, ambient, renderer);
        sun.visible = trackId === 'coast' || trackId === 'canyon';
        sky.visible = trackId !== 'spiral'; // Sky Spiral draws its own dome.
        sea.material.uniforms.ground.value.set(palette.ground); sea.material.uniforms.fogColor.value.set(palette.fog);
        sea.material.uniforms.water.value = trackId === 'coast' || trackId === 'neon' ? 1 : 0;
        seaLines.visible = trackId === 'coast'; mountains.material.color.set(palette.rock);
        city.visible = trackId === 'coast' || trackId === 'neon';
        windows.material.color.set(trackId === 'neon' ? '#ff6dbc' : '#ffd394');
        applyTrackSurfaceStyle(trackId,roadMaterial,buildingMat,palette.road);
        railLights.material.color.set(palette.rail);
        cliffs.visible = trackId === 'canyon' || trackId === 'aurora'; cliffs.material.color.set(palette.rock);
        tunnelRoofs.visible = tunnelWalls.visible = trackId === 'neon';
        shortcutDeck.material.color.set(palette.rail);
        surfaceMarks.visible = trackId === 'aurora';
        weather.material.size = trackId === 'neon' ? .12 : .24;
        warmupPending = true; // track-specific props hidden until an event get their pipelines before racing
      }
      const visualPreset = racePreset(race), sunny = tokyoSunny(trackId, visualPreset);
      if (sunny) raceVisuals.apply(visualPreset); // first, so the HDRI's exposure is not saved as Tokyo's night default
      coastLook.update(trackId, visualPreset, visual.quality);
      raceVisuals.apply(visualPreset); const blizzard = preview ? 0 : blizzardLevel(trackId, visualCar.distance, !!race.config.themes); raceVisuals.blizzard(blizzard);
      const distance = preview && !opening?.road ? previewDistance(trackId, !!heroPose) : visualCar.distance;
      updateTaipeiDusk(trackId,visualPreset,distance,endlessActive);
      const time = race.elapsed + idleTime; detailLook(trackId, distance, visualPreset === 'track' && !endlessActive && !garageHomePreview);
      const sideTraffic = worldTourScene.detailedLook.traffic;
      if (!endlessActive) void sideTraffic.prefetch(trackId, visual.quality);
      if (coastAssets.update(trackId, visual.quality, race.phase === 'racing', visualPreset, visual.ultra, curvedClassic ? classicRoute : undefined, distance, race.endless ? race.seed : undefined, time, reducedMotion, opening?.venue === 'tokyo')) warmupPending = true; if (trackId === 'neon' && !preview && !car.recovery) { const y = neonRoofVisualAltitude(visualCar.distance, visualCar.altitude, tunnelRoofs.material.visible); if (y !== visualCar.altitude) visualCar = Object.assign(player.userData.roofPose ??= {}, visualCar, { altitude: y }); } // new materials compile before GO; only player pose adapts to original roof; the kits hide the fallback roof by material
      if (!opening && (modelBlocksScene || race.phase !== 'racing' && !garageHomePreview && (coastLook.pending
        || coastAssets.sceneryPending(trackId, visual.quality, visual.ultra) || courseScene.pending(trackId, visual.quality) || !endlessActive && sideTraffic.pending(trackId, visual.quality)
        || (race.pickups.length > 0 && effects.pickupsLoading)))) return frames.wait(snapshot);
      if (fleet.sync(race, visual.quality)) flightVehicles.splice(1, rivals.length, ...rivals);
      if (lastRace !== race) { effects.reset(); aero.reset(); sprintVisual.reset(); rearLight.reset(); lastRace = race; initialized = false; carBank = 0; for (const mesh of [player, ...rivals, ...traffic]) mesh.userData.driftYaw = 0; }
      if(trackId==='coast'){coastScenery.show();coastScenery.update(classicRoute,distance,visual.quality,race.endless ? race.seed : undefined,reducedMotion ? 0 : time);} else coastScenery.hide();
      if(trackId==='neon'||trackId==='canyon'||trackId==='aurora') classicScenery.update(trackId,classicRoute,distance,visual.quality); else classicScenery.hide();
      sea.visible = mountains.visible = sky.visible && (!lighting || endlessActive); // Finite courses own their rebased terrain.
      const graphPlayer = race.course ? graphRenderTravel(race.course, 'YOU', car.recovery ? undefined : motion?.previous?.player?.courseTravel, alpha) : undefined;
      const graphCentre = race.course ? graphOrigin(race.course, graphPlayer) : null;
      if (graphCentre) for (let axis = 0; axis < 3; axis++) courseOriginPoint[axis] = graphCentre[axis];
      const origin = graphCentre ? aeroOrigin.set(...graphCentre) : curvedClassic || trackId === 'spiral' || framedRoad(trackId, endlessActive) ? trackPoint(trackId,distance) : null, center = origin ? origin.x : roadCenter(distance);
      // Smooth mountain bore lighting over 38 m for road readability.
      const tour=TOUR_IDS.has(trackId);
      const bore=tour&&trackId==='alpine'?race.sections.find(s=>
        (s.type==='tunnel'||s.type==='boost-tunnel')&&distance>=s.from&&distance<=s.to):null;
      const tunnelFade=bore?Math.min(1,(distance-bore.from)/38,(bore.to-distance)/38):0;
      if(tour){
        const light=tourLight(trackId,sunny);
        ambient.intensity=light.fill*(1-.67*tunnelFade);
        sunlight.intensity=light.sun*(1-.88*tunnelFade);
        tunnelLights.forEach((light,i)=>{
          light.visible=trackId==='alpine'; // constant per track: a changing visible-light count recompiles every lit shader (black flash at the bore)
          light.intensity=.65*tunnelFade;
          light.color.set(i===0?'#ba9c74':'#9c9989');
          light.position.fromArray(trackLocalPosition(trackId,distance+21,(i===0?-1:1)*11.7,8,distance));
        });
      }else tunnelLights.forEach(light=>light.visible=false);
      updateWorldTourLamps(roadsideLamps, trackId, distance, reducedMotion, trackLocalPosition, sunny, opening?.venue === 'tokyo' && visual.enabled);
      sea.material.uniforms.time.value = reducedMotion ? 0 : time;
      updateAuroraIce(auroraIce, trackId, origin, distance, endlessActive, visual.quality);
      sky.material.uniforms.time.value = reducedMotion ? 0 : time;
      const touch = touchPreference.matches;
      const raining = isRaining(visualPreset, trackId);
      weather.visible = !reducedMotion && visual.enabled && (raining || visualPreset === 'snow' || blizzard > 0 || (visualPreset === 'track' && (trackId === 'aurora' || trackId === FROSTBITE_ID)));
      weather.material.size = raining ? .12 : .24;
      const flakes = weatherDrops(visual.quality, touch);
      weatherGeometry.setDrawRange(0, flakes);
      const snowWind = !raining && !endlessActive ? trackId === 'aurora' ? 2.7 : trackId === FROSTBITE_ID ? 3.6 : 0 : 0;
      if (weather.visible) animateWeather(time, flakes, raining, snowWind, trackId === 'stormline-megacity' && visual.quality !== 'low');
      if (trackId === CIRCUIT_ID) circuitScene.update(distance); else circuitScene.hide(); if (trackId === FROSTBITE_ID && !endlessActive) frostbiteScene.update(distance,visual.enabled?visual.quality:'low'); else frostbiteScene.hide(); if (!graphCentre) courseScene.hide(); else if (courseScene.update(race, visual.quality, time, reducedMotion, graphCentre)) warmupPending = true; measuredScenes.update(endlessActive ? '' : trackId, distance, time, reducedMotion, visual.enabled ? visual.quality : 'low');
      if (trackId === 'spiral' || framedRoad(trackId, endlessActive)) {
        if (trackId === CIRCUIT_ID || trackId === FROSTBITE_ID || MEASURED_COURSE_IDS.has(trackId) || isCourseRuntime(trackId) || graphCentre) { skyScene.hide(); worldTourScene.hide(); }
        else if (trackId === 'spiral') { skyScene.update(distance, visual.quality, !!race.endless); worldTourScene.hide(); }
        else { skyScene.hide(); worldTourScene.update(trackId,distance,visual.quality,race.sections,time,reducedMotion,!!race.endless,race.layoutSeed,race.phase === 'racing'); }
        road.visible = false;
        for (const m of [laneLines, curbs, edgeLines, railLights, pillars, poles, lamps, shortcutDeck, tunnelRoofs, tunnelWalls, cliffs, surfaceMarks]) m.visible = false;
        towers.forEach(t => { t.visible = false; });
        sectionSigns.forEach(({group}) => { group.visible = false; });
      } else {
        skyScene.hide(); worldTourScene.hide();
        road.visible = true;
        for (const m of [laneLines, curbs, edgeLines, railLights, pillars, poles, lamps, shortcutDeck, tunnelRoofs, tunnelWalls]) m.visible = true; if(trackId==='aurora'&&curvedClassic&&!endlessActive)tunnelWalls.visible=false;
        towers.forEach(t => { t.visible = true; });
      }
      if (setAtlasRoadSurface(roadMaterial, road.visible && !endlessActive ? trackId : '', visual.quality, visualPreset==='track' ? reducedMotion ? 0 : time : -1)) warmupPending = true; if (road.visible) classicRoadRender.update(trackId, classicRoute, distance, race.sections, touch || visual.quality === 'low', curvedClassic); atlasScene.update(trackId,distance,visual.quality,origin,!endlessActive&&!garageHomePreview);
      const pylons = race.sections.filter(section => section.type === 'shortcut').flatMap(shortcutPylons);
      for (let i = 0; i < shortcutPylonMeshes.count; i++) {
        const pylon = pylons[i], relative = pylon?.distance - distance;
        const shown = relative > -20 && relative < 900; // NaN without a pylon
        put(shortcutPylonMeshes, i, ...(shown ? (trackId === 'spiral' ? skyPosition : classicPosition)(pylon.distance, pylon.x, pylon.altitude, distance) : [0, -1000, 0]), .4, SHORTCUT_TOLERANCE * 2, .4);
      }
      shortcutPylonMeshes.instanceMatrix.needsUpdate = true;
      sectionSigns.forEach(({ group, panel }, i) => {
        const section = race.sections[i];
        const relative = section ? section.from - 65 - distance : 0;
        // Set while hidden too: warmup must compile each sign under the current point-light count (lamp-lit tour tracks).
        if (section) panel.material = signs[sectionSignKey(section.type)]; // Every section sign needs a valid material, including boost tunnels.
        group.visible = !!section && relative > -40 && relative < 850;
        if (!group.visible) return;
        if (trackId === 'spiral' || framedRoad(trackId, endlessActive)) {
          const signDistance = section.from - 65;
          group.position.fromArray(trackLocalPosition(trackId, signDistance, -17, 0, distance));
          const frame = trackFrame(trackId, signDistance);
          group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(
            new THREE.Vector3(...frame.right), new THREE.Vector3(...frame.up),
            new THREE.Vector3(...frame.forward).negate()));
        } else {
          group.position.fromArray(classicPosition(section.from - 65, -17, 0, distance));
          group.rotation.set(0, curvedClassic ? -roadHeading(section.from - 65) : 0, 0);
        }
      });
      classicCliffs.update(cliffs,trackId,classicRoute,distance,touch?'low':visual.quality,
        curvedClassic&&!endlessActive,classicPosition,atlasScene.classicBackdropOffset);
      towers.forEach((tower, i) => {
        const d = Math.floor(distance / 1100) * 1100 + (i + 1) * 1100 - 500;
        tower.position.fromArray(classicPosition(d, 0, 0, distance));
        tower.rotation.y = -roadHeading(d);
      });
      updateClassicRoadFurniture(pillars, poles, lamps, trackId, race.sections, distance, classicPosition, curvedClassic ? roadHeading : undefined, put);
      if (city.visible) updateSkyline(city, buildings, windows, buildingData, put, distance, center, race.endless ? race.seed : undefined, authoredClassic, buildings, 160);

      const at = (d, x, y) => trackId === 'spiral' ? skyPosition(d, x, y, distance) // one road frame for every authored object
        : framedRoad(trackId, endlessActive) ? trackLocalPosition(trackId, d, x, y, distance) : classicPosition(d, x, y, distance);
      hazardMeshes.update(race, trackId, distance, center, preview);

      let visibleGateParts = 0;
      if (!preview && race.checkpoint) for (const gate of race.checkpoint.gates) {
        if (gate.passed || gate.missed || gate.distance < distance - 16 || gate.distance > distance + 550) continue;
        if (visibleGateParts + 3 > checkpointGates.instanceMatrix.count) break;
        const yaw = curvedClassic ? -roadHeading(gate.distance) : 0;
        put(checkpointGates, visibleGateParts++, ...at(gate.distance, gate.x - 3.2, gate.altitude + 2.4), .32, 4.8, .44, yaw);
        put(checkpointGates, visibleGateParts++, ...at(gate.distance, gate.x + 3.2, gate.altitude + 2.4), .32, 4.8, .44, yaw);
        put(checkpointGates, visibleGateParts++, ...at(gate.distance, gate.x, gate.altitude + 4.8), 6.7, .34, .44, yaw);
      }
      checkpointGates.count = visibleGateParts;
      if (visibleGateParts) checkpointGates.instanceMatrix.needsUpdate = true;
      drawRamps(launchRamps, preview ? null : race.ramps, distance, at, curvedClassic ? roadHeading : undefined);

      if (preview) {
        // The automatic Coast introduction presents the car on the pavement.
        // Explicit views and race posing are unchanged; GARAGE poses still
        // take priority in previewPlayer.
        const groundedShowcase = visual.enabled && visual.airflow || !!heroPose;
        const curated=!!HERO_PREVIEWS[trackId];
        updateCar(player, opening?.road ? car : { ...previewPlayer(trackId,car,idleTime,reducedMotion,groundedShowcase,garagePose), distance },
          distance,center,time,dt,true);
        rivals.forEach((mesh,i) => {
          mesh.visible = i < 3; if (!mesh.visible) return; // Preserve Wave 1 showcase.
          const standIn = { x: [-7.5, -2.5, 7.5][i], distance: 0, speed: 0, altitude: 0, steering: 0 };
          updateCar(mesh, previewRival(trackId,i,race.rivals[i] ?? standIn,idleTime,reducedMotion,!!heroPose),distance,center,time,dt);
        });
        traffic.forEach((mesh,i)=>{
          mesh.visible=i<race.traffic.length;
          if(mesh.visible)updateCar(mesh,{...race.traffic[i],
            distance:distance+(curated?80:65)+i*32},distance,center,time,dt);
        });
      } else {
        const finishTravel = race.phase === 'finished' ? presentation.finishDistance || 0 : 0;
        const finishPose = finishTravel && !race.course ? Object.assign(player.userData.finishPose ??= {}, visualCar, { distance: visualCar.distance + finishTravel }) : visualCar;
        updateCar(player, car, distance, center, time, motionDt, true, input, finishPose, graphPlayer);
        if (finishTravel && race.course) player.position.addScaledVector(nextLift.fromArray((player.userData.graphRoadFrame ?? race.course.cars.get('YOU').pose).forward), finishTravel);
        if (recovery) poseRoadRecovery(player, recovery, visualCar.altitude, race.course?.cars.get('YOU').travel.altitude, reducedMotion);
        rivals.forEach((mesh, i) => {
          mesh.visible = i < race.rivals.length;
          if (mesh.visible) updateCar(mesh, race.rivals[i], distance, center, time, motionDt, false, {}, poseFor(mesh, race.rivals[i], motion?.previous?.rivals?.[i], alpha), race.course ? graphRenderTravel(race.course, race.rivals[i].id, race.rivals[i].recovery ? undefined : motion?.previous?.rivals?.[i]?.courseTravel, alpha) : undefined);
        });
        renderTraffic(updateCar, traffic, race, distance, center, time, motionDt, motion?.previous?.traffic, alpha, reducedMotion);
      }
      if (weather.visible) centerWeatherOn(weather, player);
      trafficFleet.sync(race.traffic, visual.quality, sideTraffic.draw, reducedMotion);
      ghostPhase.update(car, !preview && race.phase !== 'finished', reducedMotion);
      ghostCar.visible = !preview && !!ghost;
      rearLight.update(race, motionDt, reducedMotion || !visual.enabled);
      if (ghostCar.visible) { // samples carry no span flag: a Frostbite ghost inside the Rift corridor box is drawn on the span
        const ghostSpan = trackId === FROSTBITE_ID && frostbiteObjectSpan(ghost.distance, ghost.x, ghost.altitude);
        if (curvedClassic) {
          ghostCar.position.fromArray(classicPosition(ghost.distance, ghost.x, ghost.altitude, distance));
          ghostCar.rotation.set(classicRoute.pitch?.(ghost.distance) ?? 0, -roadHeading(ghost.distance), 0, 'YXZ');
        } else if (trackId === 'spiral' || framedRoad(trackId, endlessActive)) {
          if(trackId==='spiral')ghostCar.position.fromArray(skyPosition(ghost.distance,ghost.x,ghost.altitude,distance));
          else {const f=trackFrame(trackId,ghost.distance,ghostSpan,ghost.tokyoShortcut),p=f.point,o=trackPoint(trackId,distance);
            ghostCar.position.set(p.x-o.x+f.right[0]*ghost.x,p.y-o.y+f.up[1]*ghost.altitude,p.z-o.z+f.right[2]*ghost.x);}
          const frame = trackId==='spiral'?skyFrame(ghost.distance):trackFrame(trackId,ghost.distance,ghostSpan,ghost.tokyoShortcut);
          ghostCar.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...frame.right),new THREE.Vector3(...frame.up),new THREE.Vector3(...frame.forward).negate()));
        } else {
          ghostCar.position.set(roadCenter(ghost.distance) - center + ghost.x, ghost.altitude, distance - ghost.distance);
          ghostCar.rotation.y = -roadHeading(ghost.distance);
        }
      }
      const { roadDistance, altitude: lift, span } = player.userData; // Classic: equals player.position.y; banked/sloped roads: height above the road
      if (classicRoute.elevation || trackId === 'spiral' || framedRoad(trackId, endlessActive)) placeGroundShadow(shadow, graphCentre ? (player.userData.graphRoadFrame ?? race.course.cars.get('YOU').pose) : trackId === 'spiral' ? skyFrame(roadDistance) : trackFrame(trackId, roadDistance, span, car.tokyoShortcut), player.position, lift);
      else { shadow.position.set(player.position.x, onNeonRoof(race, car) && !preview ? visualCar.altitude + .03 : .03, player.position.z); shadow.rotation.set(-Math.PI / 2, 0, 0); }
      updateContactShadow(lift, visual.quality, !recovery || recovery.reseated);
      const graphFinish = graphCentre ? graphFinishVisual(race.course, courseOriginPoint) : null;
      if (trackId === 'spiral' || framedRoad(trackId, endlessActive)) {
        if (graphFinish) finish.position.fromArray(graphFinish.position);
        else if(trackId==='spiral')finish.position.fromArray(skyPosition(race.length,0,0,distance));
        else {const p=trackPoint(trackId,race.length),o=trackPoint(trackId,distance);finish.position.set(p.x-o.x,p.y-o.y,p.z-o.z);}
        const frame=graphFinish?.frame ?? (trackId==='spiral'?skyFrame(race.length):trackFrame(trackId,race.length));
        finish.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...frame.right), new THREE.Vector3(...frame.up), new THREE.Vector3(...frame.forward).negate()));
      } else { finish.position.fromArray(classicPosition(race.length, 0, 0, distance)); finish.rotation.set(0, curvedClassic ? -roadHeading(race.length) : 0, 0); }
      finish.visible = graphFinish ? graphFinish.separation < 1400 : trackId === CIRCUIT_ID || (!race.endless && race.length - distance < 1400);
      const effectsVisual = garageHomePreview && !aero.group.visible ? garageHiddenVisual : visual, framedEffect = framedRoad(trackId, endlessActive) || trackId === 'spiral';
      if (curvedClassic) { Object.assign(classicEffects, effectsVisual); classicEffects.classicRoute = classicRoute; classicEffects.roadDistance = distance; }
      else if (framedEffect) { Object.assign(framedEffects, effectsVisual); framedEffects.worldFrame = race.course ? graphFrame : effectFrame; }
      const frameEffects = curvedClassic ? classicEffects : framedEffect ? framedEffects : effectsVisual; if (opening?.venue !== 'home' && effects.update(race, motionDt, center, preview, reducedMotion, flightVehicles, frameEffects, origin, !!heroPose, cinematicRoad)) warmupPending = true; // loaded pickup models compile before GO
      Object.assign(sprintInput, {
        phase: cinematicRoad && !visual.comfortable && !reducedMotion ? 'racing' : race.phase, nitro: car.nitroTime > 0, chain: car.nitroTime > 0 ? car.nitroBurst : 0, boost: !!(car.boosting || car.miniBoost > 0),
        speed: visualCar.speed, dt: motionDt, enabled: visual.enabled, quality: visual.quality, reducedMotion, ultra: visual.ultra,
      });
      const portrait = camera.aspect < 0.8, first = cameraMode === 1 && (!recovery || reducedMotion), view = raceCameraView(first ? 1 : 0, portrait), sprintFrame = sprintVisual.update(sprintInput), chaseFov = reducedMotion ? 64 : rigFov(view, visualCar.speed) + sprintFovOffset(sprintFrame, visual); // chaseFov drives the dolly: no impact pinch
      const feedback = opening?.venue === 'home' ? arrivalFeedback : aero.update(race, race.phase === 'paused' ? 0 : dt, origin ?? aeroOrigin.set(center, 0, -distance), garageHomePreview ? garageHomeVisual : visual, reducedMotion, sprintFrame, garageHomePreview, false, cinematicRoad);
      const sprintActive = race.phase === 'racing' && !reducedMotion && visual.enabled;
      if (photoView && race.phase === 'paused') {
        desiredCamera.set(player.position.x + Math.sin(photoView.angle) * 14,
          player.position.y + 5, player.position.z + Math.cos(photoView.angle) * 14);
        lookTarget.copy(player.position); lookTarget.y += 1;
      } else if (race.phase === 'finished' && !reducedMotion) {
        desiredCamera.set(player.position.x + (portrait ? 10 : 8), player.position.y + 3.2, player.position.z + 6);
        lookTarget.copy(player.position); lookTarget.y += 0.8;
      } else if (preview && (visual.view !== 'drive' || heroPose)) {
        const pose = heroPose || showcaseCameraPose(trackId,visual.view,time,portrait||garageHomePreview||visual.enabled&&visual.airflow); // centred unless the landscape home panel shows
        const frame = curvedClassic || framedRoad(trackId, endlessActive) ? trackFrame(trackId,distance)
          : trackId === 'spiral' ? skyFrame(distance) : null;
        if (frame) {
          const right = new THREE.Vector3(...frame.right);
          const forward = new THREE.Vector3(...frame.forward);
          desiredCamera.copy(player.position).addScaledVector(right,pose.cameraSide)
            .addScaledVector(forward,-pose.cameraBack)
            .add(new THREE.Vector3(0,pose.cameraHeight,0));
          lookTarget.copy(player.position).addScaledVector(right,pose.lookSide)
            .addScaledVector(forward,pose.lookAhead)
            .add(new THREE.Vector3(0,pose.lookHeight-1.6,0));
        } else {
          desiredCamera.set(player.position.x+pose.cameraSide,
            player.position.y+pose.cameraHeight,player.position.z+pose.cameraBack);
          lookTarget.copy(player.position).add(new THREE.Vector3(pose.lookSide,pose.lookHeight-1.6,-pose.lookAhead));
        }
      } else if (preview && HERO_PREVIEWS[trackId]) {
        const pose=showcaseCameraPose(trackId,'drive',time,portrait),frame=trackFrame(trackId,distance);
        const right=new THREE.Vector3(...frame.right),forward=new THREE.Vector3(...frame.forward);
        desiredCamera.copy(player.position)
          .addScaledVector(right,pose.cameraSide).addScaledVector(forward,-pose.cameraBack).y+=pose.cameraHeight;
        lookTarget.copy(player.position)
          .addScaledVector(right,pose.lookSide).addScaledVector(forward,pose.lookAhead).y+=pose.lookHeight-1.6;
      } else if (preview) {
        desiredCamera.fromArray(classicPosition(distance - (portrait ? 13.8 : 11.8), portrait ? 7.8 : 8.3, portrait ? 5.9 : 5.1, distance));
        lookTarget.fromArray(classicPosition(distance + 3.5, portrait ? 1 : -1.4, 1.4, distance));
      } else {
        const back = rigBack(view, chaseFov), look = rigLook(view, chaseFov, sprintFrame.fov), height = rigHeight(view, visualCar.altitude);
        cameraSwing = reducedMotion ? 0 : stepCameraSwing(cameraSwing, player.userData.driftYaw ?? 0, view, dt);
        if (curvedClassic) {
          const heading = roadHeading(distance);
          desiredCamera.fromArray(classicPosition(distance, visualCar.x * view.follow, visualCar.altitude + height, distance));
          desiredCamera.x += Math.sin(cameraSwing - heading) * back;
          desiredCamera.z += Math.cos(cameraSwing - heading) * back;
          const ahead = lookAheadDistance(trackId, distance, view.ahead, endlessActive);
          lookTarget.fromArray(classicPosition(distance + ahead, visualCar.x * view.follow, visualCar.altitude + look, distance));
        } else if (trackId === 'spiral' || framedRoad(trackId, endlessActive)) {
          const frame = race.course ? (player.userData.graphRoadFrame ?? race.course.cars.get('YOU').pose) : trackId === 'spiral' ? skyFrame(distance) : trackFrame(trackId,distance,car.span,car.tokyoShortcut);
          desiredCamera.fromArray(frame.forward).multiplyScalar(-back).applyAxisAngle(camera.up, cameraSwing).add(player.position).y += height;
          const f=race.course?graphLookAhead(race.course,visualCar.x,view.ahead,graphPlayer):roadLookAhead(trackId, distance, view.ahead, endlessActive, car.span, car.tokyoShortcut),p=f.point,o=race.course?courseOriginPoint:trackPoint(trackId,distance);
          lookTarget.set((race.course?p[0]-o[0]:p.x-o.x)+f.right[0]*visualCar.x,(race.course?p[1]-o[1]:p.y-o.y)+visualCar.altitude+look,(race.course?p[2]-o[2]:p.z-o.z)+f.right[2]*visualCar.x);
          if ((trackId === 'volcanic-crown' || trackId === 'skyfall-archipelago') && portrait && !first) frameChaseSightline(desiredCamera, lookTarget, player.position, camera.aspect, view.fov);
        } else if (first) {
          desiredCamera.set(visualCar.x * view.follow, visualCar.altitude + height, back);
          lookTarget.set(visualCar.x + roadCenter(distance + view.ahead) - center, visualCar.altitude + look, -view.ahead);
        } else {
          desiredCamera.set(visualCar.x * view.follow + Math.sin(cameraSwing) * back, visualCar.altitude * 0.85 + height, Math.cos(cameraSwing) * back);
          lookTarget.set(visualCar.x * 0.7 + (roadCenter(distance + 30) - center) * 0.35, visualCar.altitude * 0.85 + look, -25);
        }
      }
      frameRoadRecovery(desiredCamera, lookTarget, player, recovery, visualCar.altitude, reducedMotion);
      desiredCamera.z -= reducedMotion ? 0 : (presentation.goPush || 0) * 1.4;
      const impactAge = car.impact ? race.elapsed - car.impact.time : 10; const impact = !preview && impactAge < 0.65 ? (1 - impactAge / 0.65) ** 2 * car.impact.intensity : 0;
      const landingAge = car.landing ? race.elapsed - car.landing.time : 10; const landing = landingAge < 0.55 ? Math.exp(-landingAge * 8) * Math.min(1, car.landing.speed / 14) : 0;
      if (!reducedMotion && race.phase === 'racing') { desiredCamera.y -= landing * 0.3; desiredCamera.z += impact * 0.65; } // smooth sink and recoil; the shake is rigJolt, after the lerp
      if(preview && !garageCamera) {
        if(TOUR_IDS.has(trackId))avoidShowcaseObstruction(distance);
        frameShowcaseCar(distance, homeFov, heroPose ? 'hero' : visual.view); // Fit the silhouette in the same lens that renders it.
      }
      const smoothing = !initialized && !preview ? 1 : 1 - Math.exp(-dt * 7); camera.position.sub(rumble); nextLift.fromArray(roadLift(trackId, distance, endlessActive, !!car.span, car.tokyoShortcut)); camera.position.add(nextLift).sub(spanLift); smoothLook.add(nextLift).sub(spanLift); spanLift.copy(nextLift); // a span or branch car moves fast in road-local space: no lerp lag
      const resizeCut = homeFraming.prepare(homeFit, snapshot);
      const snap = !initialized || resizeCut || recoveryView.cut || (photoView && race.phase === 'paused');
      camera.position.lerp(desiredCamera, snap ? 1 : smoothing); smoothLook.lerp(lookTarget, snap ? 1 : smoothing);
      initialized = true;
      if (race.course && !first && !preview && !photoView && race.phase !== 'finished') { preserveGraphChaseRadius(camera.position, player.position, desiredCamera); frameGraphChaseVisibility(camera.position, lookTarget.copy(smoothLook), player.position, camera.aspect, view.fov); camera.lookAt(lookTarget); } else camera.lookAt(smoothLook);
      carBank = THREE.MathUtils.damp(carBank, !reducedMotion && first && visualCar.altitude > 1 ? -(input.steer || 0) * 0.025 : 0, 5, dt); // flight banks first person only: the chase horizon stays level
      camera.rotation.z += carBank;
      // Applied after lookAt, so the shake never feeds the smoothed camera position.
      const shakeSetting = reducedMotion || race.phase !== 'racing' || !visual.enabled ? 0 : visual.shake, shake = rigShake(view, visualCar.speed, shakeSetting);
      camera.rotateX(Math.sin(time * 53) * shake + rigKick(view, sprintFrame.kick, shakeSetting, car.pickup, race.elapsed));
      if (shake) camera.rotateY(Math.sin(time * 37) * shake * 0.6);
      const floor = rumbleFloor(camera.position.distanceTo(player.position), camera.fov, canvas.height); // one rendered row at the car
      camera.position.add(rigRumble(view, visualCar.speed, sprintFrame.fov, shakeSetting, time, rumble, floor, dt).add(rigJolt(view, impact, landing, shakeSetting, time, jolt)).applyQuaternion(camera.quaternion)); // translations: the view never turns
      const targetFov = preview ? homeFov : chaseFov - (reducedMotion ? 0 : impact * 4);
      homeFraming.project(targetFov, preview && snap ? 1 : smoothing, race.phase === 'paused' ? photoView?.fov : undefined, desiredCamera, lookTarget, trackId, canvas.dataset.garageModelInstances, Math.round(player.userData.wheels[0].rotation.z*4), foldable && foldScenePane(foldable) || undefined, projectedCarBounds, snapshot ? homeFit : undefined);
      lens.uniforms.boost.value = reducedMotion || !visual.enabled ? 0 : sprintFrame.blur * visual.motionBlur;
      lens.uniforms.impact.value = reducedMotion ? 0 : impact;
      projectedNozzle.copy(feedback.nozzle).project(camera);
      lens.uniforms.nozzle.value.set(projectedNozzle.x * 0.5 + 0.5, projectedNozzle.y * 0.5 + 0.5);
      lens.uniforms.pressure.value = reducedMotion || visual.quality === 'low' || projectedNozzle.z > 1 ? 0 : feedback.strength * 0.6;
      lens.uniforms.time.value = time;
      const boostGlow = sprintActive ? sprintBloomBoost(sprintFrame, visual.bloom, feedback.ignition) : 0;
      const bloomStrength = lighting ? upcomingRaceBloom(boostGlow) : TOUR_IDS.has(trackId) ? .085 : coastLook.bloomStrength(trackId === 'coast' ? COAST_LIGHTING.bloom : .42) + boostGlow;
      const finishFilm = configureRaceFilmBloom(bloom, visual.quality, bloomStrength, lighting ? UPCOMING_BLOOM_THRESHOLD : coastLook.bloomThreshold(1.1), !!opening?.protectHighlights, presentation, !isRaceFilmView());
      if (warmupPending && !opening) { warmupPending = false; warmupShaders(renderer, scene, camera, composer.readBuffer); } if (garageHomePreview && !modelPending && !snapshot) garagePaintWarmup.prepare(scene, player, composer.readBuffer, trackId);
      const showroomFrame = homeShowroom.begin(showroom && (!opening || opening.venue === 'home'), snapshot);
      try { if (!drawFrame(race, dt, snapshot, garageHomePreview ? null : race.trackId, opening?.venue === 'home' && !reducedMotion && visual.enabled ? { ...opening, onArrival: cue => { const standIn = arrivalEffects.begin(race, cue); effects.update(standIn, motionDt, center, true, reducedMotion, flightVehicles, frameEffects, origin, true, true); aero.update(standIn, motionDt, origin ?? aeroOrigin.set(center, 0, -distance), visual, reducedMotion, null, false, false, true); return showroomFrame ? arrivalLayers() : undefined; } } : opening ?? undefined, finishFilm, isRaceFilmView() ? presentation.preRaceCameraMs : null)) return false; }
      finally { if (showroomFrame) homeShowroom.end(); }
      if (photoCapture) {
        const request = photoCapture;
        photoCapture = null;
        void capturePhoto(renderer).then(request.resolve, request.reject);
      }
      return true;
    },
    inspectRenderLoad() { return {drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,carTriangles:flightVehicles.reduce((sum,car)=>sum+drawnTriangles(car,camera),0),textures:renderer.info.memory.textures,geometries:renderer.info.memory.geometries}; },
    inspectPrograms() { return renderer.info.programs.length; }, // QA only: shader programs compiled so far
    inspectShowcase() {
      camera.updateMatrixWorld(true);
      return [player,...rivals].map((mesh,i)=>{
        const projected=mesh.getWorldPosition(new THREE.Vector3()).project(camera);
        const body=mesh.userData.body,vertices=body.geometry.attributes.position;
        const point=new THREE.Vector3();
        let minX=Infinity,maxX=-Infinity;
        for(let j=0;j<vertices.count;j++) {
          point.fromBufferAttribute(vertices,j).applyMatrix4(body.matrixWorld).project(camera);
          minX=Math.min(minX,point.x);maxX=Math.max(maxX,point.x);
        }
        return {name:i===0?'YOU':'RIVAL '+i,visible:mesh.visible,
          x:projected.x,y:projected.y,z:projected.z,
          screenWidth:maxX-minX,jetsVisible:mesh.userData.jets.visible,
          worldY:mesh.position.y,
          ...(i===0?{bodyClearShare:showroomClearShare(camera.position,smoothLook,camera),
            carBounds:(() => {
              const bounds=projectedCarBounds(camera.position,smoothLook,true,undefined,camera.fov);
              return bounds;
            })()}:{})};
      });
    },
    inspectLandmarks() { return inspectLandmarks(scene, camera, showcaseLandmarks()); },
    dispose() {
      homeFraming.dispose(); homeShowroom.dispose(); sizing.dispose(); coastLook.dispose(); garageModel?.dispose(); upcomingStage.dispose(); garageStage?.dispose(); stopLocaleSigns(); // the GLB leaves the cars before their materials are disposed
      canvas.removeEventListener('webglcontextrestored', restoreWarmup);
      atlasScene.dispose(); coastAssets.dispose(); circuitScene.dispose(); frostbiteScene.dispose(); courseScene.dispose(); measuredScenes.dispose(); skyScene.dispose(); worldTourScene.dispose(); coastScenery.dispose(); classicScenery.dispose(); classicCliffs.dispose();
      effects.dispose(); fleet.dispose(); trafficFleet.dispose();
      scene.traverse(object => {
        if (object.geometry) object.geometry.dispose();
        if (object.material) for (const mat of [].concat(object.material)) mat.dispose();
      });
      environment.dispose();
      signTexture.dispose();
      signTextures.forEach(texture => texture.dispose());
      Object.values(signs).forEach(mat => mat.dispose());
      disposeContactShadow();
      deepPerf?.dispose();
      composer.passes.forEach(pass => pass.dispose());
      composer.dispose();
      renderer.dispose();
    },
  };
}
