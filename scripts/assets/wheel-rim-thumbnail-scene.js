// Browser module served with Vite's standard module resolution for the thumbnail generator.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export async function renderWheelRimThumbs({ files, dir }) {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(216, 216);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  const room = new RoomEnvironment(), pmrem = new T.PMREMGenerator(renderer), env = pmrem.fromScene(room, .2);
  const camera = new T.OrthographicCamera(-1.2, 1.2, 1.2, -1.2, .01, 30);
  camera.position.set(2.4, 1.2, 8);
  camera.lookAt(0, 0, -.19);
  try {
    const images = [];
    for (const file of files) {
      const { scene } = await new GLTFLoader().loadAsync('/' + dir + file + '.glb');
      scene.environment = env.texture;
      scene.environmentIntensity = 1.15;
      const light = new T.DirectionalLight('white', 2.1);
      light.position.set(-3, 5, 6);
      const fill = new T.DirectionalLight('#b9dcff', 1.35);
      fill.position.set(3, -1, 6);
      scene.add(light, fill, new T.HemisphereLight('#d4edff', '#826b57', .7));
      renderer.render(scene, camera);
      images.push(renderer.domElement.toDataURL('image/webp', .88).split(',')[1]);
      const rim = scene.getObjectByName('rim_finish');
      rim.geometry.dispose(); rim.material.dispose();
    }
    return images;
  } finally { env.dispose(); pmrem.dispose(); room.dispose(); renderer.dispose(); }
}
