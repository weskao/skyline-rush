import type { QualityTier } from './vfx-settings.ts';
import * as THREE from 'three';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { CAR_STYLES, makeCar } from './car-model.js';
import { createSkidMarks } from './skid-marks.js';
import { CARS, type CarId } from './car-catalog.ts';
import { createModelCache, type ModelHandle } from './asset-model-loader.ts';
import { bindGarageRig, type GarageRig } from './garage-model-rig.ts';
import { fitToRoadsterSize } from './car-display-size.ts';
import { applyPaintFinish, type PaintPreset } from './appearance.ts';

const DRIFT_DURATION = 1.66;
const LOOP = 3.8;
const STEP = 1 / 60;

/** The preview's procedural car, on its own material copies; a dressed GLB copies its body paint. */
export function driftPreviewCar(paint: PaintPreset) {
  const car = makeCar(CAR_STYLES.roadster, paint.paint);
  // makeCar reuses module-level materials (nozzles, fascia trim) with the game's cars, and dispose() reaches every
  // renderer: this second renderer draws its own copies so disposing them never releases a game program.
  const ownedMaterials = new Map<THREE.Material, THREE.Material>();
  const own = (material: THREE.Material) => {
    if (!ownedMaterials.has(material)) ownedMaterials.set(material, material.clone());
    return ownedMaterials.get(material)!;
  };
  car.traverse(object => {
    if (object instanceof THREE.Mesh) object.material = Array.isArray(object.material) ? object.material.map(own) : own(object.material);
  });
  applyPaintFinish(car.userData.body.material, paint); // metalness, roughness and a matte paint's clearcoat-off too
  return { car, ownedMaterials };
}

export function createGarageDriftPreview(canvas: HTMLCanvasElement, carId: CarId, paint: PaintPreset) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#121b28');
  scene.fog = new THREE.FogExp2(scene.background, .034);
  const { car, ownedMaterials } = driftPreviewCar(paint);
  scene.add(car, new THREE.HemisphereLight('#d7e9ff', '#63566b', 2.65));
  const light = new THREE.DirectionalLight('#ede9ff', 2.7);
  light.position.set(-4, 9, -2);
  scene.add(light);
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(44, 44),
    new THREE.MeshStandardMaterial({ color: '#29343e', roughness: .93 }));
  pad.rotation.x = -Math.PI / 2;
  scene.add(pad);
  const grid = new THREE.GridHelper(40, 20, '#283745', '#24313c');
  grid.position.y = .002;
  scene.add(grid);
  const ground = new THREE.Object3D(), origin = new THREE.Vector3();
  ground.rotation.copy(pad.rotation);
  ground.position.y = .03;
  const skids = createSkidMarks(scene, car, ground);
  const camera = new THREE.PerspectiveCamera(36, 1, .1, 70);
  const aim = new THREE.Vector3(), cameraOffset = new THREE.Vector3(5.8, 5.4, 9.4);
  let previous = -STEP, still = false, tier: QualityTier = 'high';
  const abort = new AbortController();
  const gl = renderer.getContext();
  const parallel = gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null;
  async function warm(object: THREE.Object3D) {
    await renderer.compileAsync(object, camera, scene);
    if (abort.signal.aborted || gl.isContextLost()) return;
    // Three waits for each material's current program. Double-sided blending also needs its back pass.
    const programs = renderer.info.programs ?? [];
    if (!parallel) {
      // Without KHR, Three assumes linking is done. LINK_STATUS synchronizes with the driver while
      // the poster (or procedural car during the GLB swap) is still showing, not on the first draw.
      // Leave Three's normal diagnostics in place if any program actually failed to link.
      for (const { program } of programs) gl.getProgramParameter(program as WebGLProgram, gl.LINK_STATUS);
      return;
    }
    while (!abort.signal.aborted && !gl.isContextLost() && programs.some(({ program }) =>
      !gl.getProgramParameter(program as WebGLProgram, parallel.COMPLETION_STATUS_KHR))) {
      await new Promise<void>(resolve => setTimeout(resolve, 10));
    }
  }
  // Three's first draw reads shader diagnostics synchronously. Let linking finish while the poster is visible.
  const warmed = warm(scene);

  // Show the selected production model when present, using the same-size procedural rig as the race fallback.
  const baseUrl = import.meta.env.BASE_URL;
  let ktx2: KTX2Loader | undefined;
  const cache = createModelCache({ baseUrl, loadKtx2: async () => {
    ktx2 ??= new KTX2Loader().setTranscoderPath(`${baseUrl}basis/`).setWorkerLimit(1).detectSupport(renderer);
    return ktx2;
  } });
  let model: ModelHandle | undefined, rig: GarageRig | undefined;
  const loaded = cache.load(CARS[carId].model, { quality: 'low', signal: abort.signal }).then(async result => {
    if (result.kind !== 'model') return null;
    if (abort.signal.aborted) { result.release(); return null; }
    model = result;
    const body = result.instance();
    fitToRoadsterSize(body);
    rig = bindGarageRig(car, body);
    rig.update(); // Apply the paint's shader variant before compiling the model in the scene's lighting.
    await warm(body);
    if (abort.signal.aborted) return null;
    for (const part of car.children) part.traverse(object => object.layers.set(31));
    car.add(body);
    return result.id;
  }).catch(() => null); // The procedural car still gives the same wheel-contact preview.

  function place(time: number) {
    const progress = Math.min(1, time / 2.35), angle = progress * 1.63 - .38;
    car.position.set(7.1 * (1 - Math.cos(angle)), 0, 4.1 - Math.sin(angle) * 7.1);
    car.rotation.y = -angle + .58 * Math.sin(Math.PI * progress) * (1 - THREE.MathUtils.smoothstep(time, 1.55, 2.03));
  }

  function restart() {
    previous = -STEP;
    skids.reset();
  }
  function draw(elapsed: number, reduced: boolean, quality: QualityTier) {
    const time = reduced ? 1.21 : elapsed % LOOP;
    if (time < previous || reduced !== still || quality !== tier) restart();
    tier = quality;
    still = reduced;
    // A fixed sample rate keeps the preview's tread continuous when the canvas is drawn at 30 fps.
    while (previous + STEP <= time) {
      previous += STEP;
      place(previous);
      skids.update(previous < DRIFT_DURATION ? { time: previous, dir: 1, nitro: 0, grace: 0 } : null,
        origin, STEP, reduced, quality);
    }
    aim.set(car.position.x * .64, .20, car.position.z * .72 + 1.62);
    const widthRatio = Math.max(1, 1.65 / camera.aspect);
    camera.position.copy(aim).addScaledVector(cameraOffset, widthRatio);
    camera.lookAt(aim);
    for (const wheel of car.userData.wheels as THREE.Object3D[]) {
      const spin = wheel.getObjectByName('Roadster wheel spin');
      if (spin) spin.rotation.x = -Math.min(time, 2.35) * 9;
    }
    rig?.update();
    renderer.render(scene, camera);
  }
  return {
    loaded, warmed,
    resize(width: number, height: number) {
      if (!width || !height) return;
      renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    },
    setSkin(id: string) { skids.setSkin(id); restart(); },
    draw,
    dispose() {
      abort.abort();
      rig?.dispose();
      model?.release();
      cache.dispose();
      ktx2?.dispose();
      skids.dispose();
      for (const material of ownedMaterials.values()) material.dispose();
      for (const object of [grid, pad]) { object.geometry.dispose(); object.material.dispose(); }
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
