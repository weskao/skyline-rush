import * as THREE from 'three';
import { desktopShowroomFragment } from './desktop-showroom-shader.js';

// Cosmetic opening shots use the live car and existing composer. The world
// still warms normally before the first race; a missing asset leaves the road.
export const HOME_SHOWROOM_LAYER = 29;
const media = {
  active: '(min-width: 360px) and (max-width: 418px) and (min-height: 800px) and (orientation: portrait) and (forced-colors: none)',
  desktop: '(min-width: 1200px) and (min-height: 701px) and (min-aspect-ratio: 6/5) and (pointer: fine) and (forced-colors: none)',
};
const vertexShader = 'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy, .999, 1.);}';
const portraitFragment = `
  uniform sampler2D image;
  uniform float viewAspect;
  varying vec2 v;
  void main() {
    float row = (1. - v.y) / viewAspect;
    vec3 room = texture2D(image, vec2(v.x, clamp(1. - row, .0, 1.))).rgb;
    room = mix(room, vec3(.016, .028, .047), smoothstep(.83, 1., row));
    float shadow = 1. - smoothstep(.1, 1., length((vec2(v.x, row) - vec2(.53, .80)) / vec2(.38, .055)));
    gl_FragColor = vec4(room * (1. - shadow * .38), 1.);
    #include <colorspace_fragment>
  }`;
const sources = {
  active: { width:1254, height:1254, file:'home-showroom', name:'home-showroom-architecture', fragmentShader:portraitFragment },
  desktop: { width:2172, height:723, file:'home-showroom-skyline', name:'home-showroom-skyline', fragmentShader:desktopShowroomFragment },
};

/** Mirror only car parts that the normal scene camera would draw. */
export function syncHomeShowroomCarLayers(player) {
  player.traverse(node => {
    // The GLB dresser masks the procedural shell and wheels on a separate
    // layer. Enabling the showroom layer on them would draw a second car.
    if (node.layers.isEnabled(0)) node.layers.enable(HOME_SHOWROOM_LAYER);
    else node.layers.disable(HOME_SHOWROOM_LAYER);
  });
}

export function createHomeShowroom(scene, camera, player, lamps, canvas) {
  const portrait = matchMedia(media.active), desktop = matchMedia(media.desktop);
  const requested = new Set(), plates = new Map();
  let disposed = false, known, mask;
  function clear() {
    if (canvas.hasAttribute('data-home-showroom')) canvas.removeAttribute('data-home-showroom');
  }
  function load(key) {
    requested.add(key);
    const { width, height, file, name, fragmentShader } = sources[key];
    new THREE.TextureLoader().load(import.meta.env.BASE_URL + `feature-assets/race-lobby/${file}@3x.webp`, texture => {
      if (disposed || texture.image.naturalWidth !== width || texture.image.naturalHeight !== height) {
        texture.dispose(); return;
      }
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.generateMipmaps = false; texture.minFilter = THREE.LinearFilter;
      const material = new THREE.ShaderMaterial({
        uniforms: { image: { value: texture }, viewAspect: { value: 1 },
          viewCss: { value: new THREE.Vector2() }, windowCss: { value: new THREE.Vector2() } },
        vertexShader, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false,
      });
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
      plate.name = name; plate.frustumCulled = false; plate.renderOrder = -1000;
      plate.visible = false; plate.layers.set(HOME_SHOWROOM_LAYER);
      plates.set(key, plate); scene.add(plate);
      for (const lamp of lamps) lamp.layers.enable(HOME_SHOWROOM_LAYER);
    }, undefined, () => {}); // Leave the road visible on network or decode failure.
  }

  return {
    clear,
    begin(eligible, snapshot = false) {
      const key = portrait.matches ? 'active' : desktop.matches ? 'desktop' : null;
      if (!eligible || !key || navigator.connection?.saveData) { if (!snapshot) clear(); return false; }
      if (!requested.has(key)) load(key);
      const plate = plates.get(key);
      if (!plate) { if (!snapshot) clear(); return false; }
      for (const item of plates.values()) item.visible = item === plate;
      const current = canvas.dataset.garageModelInstances;
      if (current !== known || !canvas.hasAttribute('data-home-showroom')) {
        known = current;
        syncHomeShowroomCarLayers(player);
      }
      const { viewAspect, viewCss, windowCss } = plate.material.uniforms;
      viewAspect.value = camera.aspect;
      if (key === 'desktop') {
        viewCss.value.set(innerWidth, innerHeight);
        windowCss.value.set(Math.min(innerWidth * .455, 724), Math.min(innerHeight * .31, 241));
      }
      if (!snapshot && canvas.dataset.homeShowroom !== key) canvas.dataset.homeShowroom = key;
      mask = camera.layers.mask;
      camera.layers.set(HOME_SHOWROOM_LAYER);
      return true;
    },
    end() { camera.layers.mask = mask; },
    dispose() {
      disposed = true; clear();
      for (const plate of plates.values()) {
        plate.removeFromParent(); plate.geometry.dispose(); plate.material.uniforms.image.value.dispose(); plate.material.dispose();
      }
      plates.clear();
    },
  };
}
