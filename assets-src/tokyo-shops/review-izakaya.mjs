// node assets-src/tokyo-shops/review-izakaya.mjs <shops.glb> <output-dir> [<vendors.glb>]
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const [input, output, vendors] = process.argv.slice(2);
if (!input || !output) throw new Error('Pass the GLB path and an output directory');
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({ viewport: { width: 1152, height: 800 } });
  await page.route('http://tokyo-shop-model.invalid/**', async route => {
    const { pathname } = new URL(route.request().url());
    const path = pathname === '/model.glb' ? input : pathname === '/vendors.glb' ? vendors
      : pathname.startsWith('/three/') ? resolve('node_modules', '.' + pathname) : null;
    if (path) await route.fulfill({ body: await readFile(path), contentType: pathname.endsWith('.glb')
      ? 'model/gltf-binary' : 'application/javascript' });
    else await route.fulfill({ contentType: 'text/html', body: `<!doctype html>
      <style>body{margin:0}canvas{display:block}</style>
      <script type="importmap">{"imports":{"three":"/three/build/three.module.js"}}</script>` });
  });
  await page.goto('http://tokyo-shop-model.invalid/');
  await page.evaluate(async hasVendors => {
    const T = await import('three');
    const { GLTFLoader } = await import('/three/examples/jsm/loaders/GLTFLoader.js');
    const { MeshoptDecoder } = await import('/three/examples/jsm/libs/meshopt_decoder.module.js');
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const { scene: kit } = await loader.loadAsync('/model.glb');
    const scene = new T.Scene();
    const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(innerWidth, innerHeight);
    renderer.toneMapping = T.ACESFilmicToneMapping;
    document.body.append(renderer.domElement);
    const ground = new T.Mesh(new T.PlaneGeometry(200, 200), new T.MeshStandardMaterial());
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -.01;
    scene.add(ground);
    const sky = new T.HemisphereLight(0xffffff, 0xffffff, 1);
    const key = new T.DirectionalLight(0xffffff, 2);
    key.position.set(-8, 12, 9);
    scene.add(key, sky);
    const high = kit.getObjectByName('shop_izakaya');
    const medium = kit.getObjectByName('shop_izakaya_lod1');
    scene.add(high, medium);
    if (hasVendors) {
      const { scene: fixtures } = await loader.loadAsync('/vendors.glb');
      const sockets = [
        ['paper_lantern_izakaya', 'paper_lantern', [-3.05, 2.5, 3.03]],
        ['paper_lantern_izakaya', 'paper_lantern', [3.05, 2.5, 3.03]],
        ['noren_curtain_izakaya', 'noren_curtain_short', [-2.3, 2.25, 2.93]],
      ];
      for (const [preferred, fallback, at] of sockets) {
        const fixture = (fixtures.getObjectByName(preferred) ?? fixtures.getObjectByName(fallback)).clone();
        const socket = new T.Group();
        socket.position.set(...at);
        socket.add(fixture);
        scene.add(socket);
      }
    }
    const emitters = [];
    scene.traverse(mesh => {
      if (!mesh.isMesh || !mesh.material.emissive?.getHex()) return;
      const source = mesh.material;
      mesh.material = new T.MeshBasicMaterial({ vertexColors: true, side: source.side });
      emitters.push([mesh.material, source]);
    });
    window.capture = ({ position, target, fov = 36, night = false, lod1 = false }) => {
      high.visible = !lod1;
      medium.visible = lod1;
      scene.background = new T.Color(night ? 0x161e30 : 0x8d959c);
      ground.material.color.set(night ? 0x293447 : 0x767e85);
      ground.material.roughness = night ? .35 : .87;
      sky.color.set(night ? 0x91a9f0 : 0xe4edff);
      sky.groundColor.set(night ? 0x963f18 : 0xbfb2a4);
      sky.intensity = night ? 1.05 : 1.6;
      key.color.set(night ? 0xc2d2ff : 0xffead5);
      key.intensity = night ? .9 : 2.45;
      for (const [material, source] of emitters) {
        material.color.copy(source.emissive).multiplyScalar(source.emissiveIntensity * (night ? 1 : .64));
      }
      const camera = new T.PerspectiveCamera(fov, innerWidth / innerHeight, .05, 250);
      camera.position.set(...position);
      camera.lookAt(...target);
      renderer.render(scene, camera);
      const { calls, triangles } = renderer.info.render;
      return { drawsWithoutGround: calls - 1, trianglesWithoutGround: triangles - 2 };
    };
  }, Boolean(vendors));
  const views = {
    front: { position: [0, 3.1, 16], target: [0, 3.15, 0] },
    rear: { position: [0, 3.1, -16], target: [0, 3.15, 0] },
    'left-side': { position: [-16, 3.15, 0], target: [0, 3.15, 0] },
    'right-side': { position: [16, 3.15, 0], target: [0, 3.15, 0] },
    'three-quarter': { position: [10, 7.5, 13], target: [0, 3.05, 0] },
    'reverse-three-quarter': { position: [-10, 6.8, -13], target: [0, 3.05, 0] },
    interior: { position: [-1.85, 1.58, 5.95], target: [-1.73, 1.44, .74], fov: 44 },
    'race-angle': { position: [-10.85, 1.72, 13.6], target: [-.5, 2.55, 1.5], fov: 30 },
  };
  const stats = {};
  for (const [view, camera] of Object.entries(views)) {
    stats[view] = await page.evaluate(spec => window.capture(spec), camera);
    await page.screenshot({ path: resolve(output, view + '.png') });
    if (['front', 'interior', 'race-angle'].includes(view)) {
      stats[view + '-night'] = await page.evaluate(spec => window.capture(spec), { ...camera, night: true });
      await page.screenshot({ path: resolve(output, view + '-night.png') });
    }
  }
  stats.medium = await page.evaluate(spec => window.capture(spec), { ...views['race-angle'], night: true, lod1: true });
  await page.screenshot({ path: resolve(output, 'medium-race-angle-night.png') });
  await writeFile(resolve(output, 'draws.json'), JSON.stringify(stats, null, 2) + '\n');
} finally {
  await browser.close();
}
