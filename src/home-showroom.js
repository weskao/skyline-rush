import * as THREE from 'three';

// A cosmetic opening shot using the live car/world and existing composer.
// The world still warms normally before the first race; an unavailable plate uses the road.
const HOME_SHOWROOM_LAYER = 29;
const SHOWROOM_MEDIA = '(min-width: 360px) and (max-width: 418px) and (min-height: 800px) and (orientation: portrait) and (forced-colors: none)';

export function createHomeShowroom(scene, camera, player, lamps, canvas) {
  const viewport = matchMedia(SHOWROOM_MEDIA);
  let plate, texture, requested = false, disposed = false;
  let known, mask;
  function clear() {
    if (canvas.hasAttribute('data-home-showroom')) canvas.removeAttribute('data-home-showroom');
  }
  function load() {
    requested = true;
    new THREE.TextureLoader().load(import.meta.env.BASE_URL + 'feature-assets/race-lobby/home-showroom@3x.webp', image => {
      if (disposed) { image.dispose(); return; }
      if (image.image.naturalWidth !== 1254 || image.image.naturalHeight !== 1254) { image.dispose(); return; }
      texture = image; texture.colorSpace = THREE.SRGBColorSpace;
      texture.generateMipmaps = false; texture.minFilter = THREE.LinearFilter;
      const material = new THREE.ShaderMaterial({
        uniforms: { image: { value: texture }, viewAspect: { value: 1 } },
        vertexShader: 'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy, .999, 1.);}',
        fragmentShader: `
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
          }`,
        depthTest: false, depthWrite: false, toneMapped: false,
      });
      plate = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
      plate.name = 'home-showroom-architecture'; plate.frustumCulled = false; plate.renderOrder = -1000;
      plate.layers.set(HOME_SHOWROOM_LAYER);
      scene.add(plate);
      for (const lamp of lamps) lamp.layers.enable(HOME_SHOWROOM_LAYER);
    }, undefined, () => {}); // Leave the road visible on a network or decode failure.
  }
  return {
    clear,
    begin(eligible) {
      if (!eligible || !viewport.matches || navigator.connection?.saveData) { clear(); return false; }
      if (!requested) load();
      if (!plate) return false;
      const current = canvas.dataset.garageModelInstances;
      if (current !== known || !canvas.hasAttribute('data-home-showroom')) {
        known = current;
        player.traverse(node => node.layers.enable(HOME_SHOWROOM_LAYER));
      }
      plate.material.uniforms.viewAspect.value = camera.aspect;
      if (!canvas.hasAttribute('data-home-showroom')) canvas.dataset.homeShowroom = 'active';
      mask = camera.layers.mask;
      camera.layers.set(HOME_SHOWROOM_LAYER);
      return true;
    },
    end() { camera.layers.mask = mask; },
    dispose() {
      disposed = true; clear();
      if (!plate) return;
      plate.removeFromParent(); plate.geometry.dispose(); plate.material.dispose(); texture.dispose();
    },
  };
}
