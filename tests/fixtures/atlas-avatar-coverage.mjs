import { Color, MeshBasicMaterial, Vector2 } from 'three';

export function countAvatarCoverage(isolated, a, b) {
  if (a.length !== isolated.length || b.length !== isolated.length || isolated.length % 4) {
    throw new RangeError('Avatar masks need equal RGBA dimensions');
  }
  let expected = 0, visible = 0;
  for (let i = 0; i < isolated.length; i += 4) {
    // Count the solid silhouette, not anti-aliased fringes or postprocess bleed.
    if (Math.min(isolated[i], isolated[i+1], isolated[i+2]) < 160) continue;
    expected++;
    const hueDelta = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i+1] - b[i+1]), Math.abs(a[i+2] - b[i+2]));
    if (hueDelta >= 80) visible++;
  }
  return { expected, visible, missing: expected - visible };
}

const solid = color => new MeshBasicMaterial({ color, fog: false, toneMapped: false });
const white = solid(0xffffff), green = solid(0x00ff00), magenta = solid(0xff00ff);
const BLACK = new Color(0x000000);

export function measureAvatarCoverage(composer, scene, avatar) {
  if (!composer || !scene || !avatar) return { expected:0, visible:0, missing:0 };
  const carNodes = new Set(), materials = [];
  avatar.traverseVisible(node => {
    carNodes.add(node);
    if (!node.isMesh || !node.material) return;
    const originals = Array.isArray(node.material) ? node.material : [node.material];
    // Grace fade precompiles blended materials even at opacity 1. Detect
    // the actual opaque-looking body, and leave glowing VFX out of the mask.
    if (originals.some(m => !m.visible || !m.depthTest || !m.depthWrite || m.opacity < .9 || m.isShaderMaterial)) return;
    materials.push([node, node.material]);
  });
  if (!materials.length) return { expected:0, visible:0, missing:0 };
  const off = [];
  scene.traverseVisible(node => {
    if (!carNodes.has(node) && (node.isMesh || node.isPoints || node.isSprite || node.isLine)) off.push(node);
  });
  const originalBackground = scene.background;
  const gl = composer.renderer.getContext();
  const { x:width, y:height } = composer.renderer.getDrawingBufferSize(new Vector2());
  const capture = (color) => {
    for (const [node, original] of materials) node.material = Array.isArray(original) ? original.map(() => color) : color;
    composer.render(0);
    const pixels = new Uint8Array(width * height * 4);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    return pixels;
  };
  try {
    scene.background = BLACK;
    for (const node of off) node.visible = false;
    const isolated = capture(white);
    for (const node of off) node.visible = true;
    scene.background = originalBackground;
    return countAvatarCoverage(isolated, capture(green), capture(magenta));
  } finally {
    for (const [node, material] of materials) node.material = material;
    for (const node of off) node.visible = true;
    scene.background = originalBackground;
  }
}

/** Optionally separate the static scenery gate from a traffic car legitimately passing the camera. */
export function withoutRaceTraffic(scene, measure) {
  const traffic = scene?.getObjectByName('Traffic');
  if (!traffic) return measure();
  const visible = traffic.visible;
  traffic.visible = false;
  try { return measure(); }
  finally { traffic.visible = visible; }
}

/**
 * Preserve the game's presentation pipeline for reliable framebuffer readback,
 * but exclude transient lens, bloom and non-depth VFX from the depth mask.
 */
export function measureOpaqueAvatarCoverage(composer, scene, avatar) {
  const lens = composer.passes.find(p=>p.uniforms?.pressure && p.uniforms?.boost && p.uniforms?.impact);
  const bloom = composer.passes.find(p=>Array.isArray(p.renderTargetsHorizontal));
  const post = [lens?.uniforms.boost, lens?.uniforms.impact, lens?.uniforms.pressure].filter(Boolean);
  const prior = post.map(u=>u.value), bloomWasEnabled = bloom?.enabled;
  const hidden = [];
  scene.traverseVisible(node => {
    if ((node.isMesh || node.isLine || node.isPoints || node.isSprite) &&
        [node.material].flat().every(m => !m || !m.visible || !m.depthWrite || m.opacity < .9)){
      hidden.push(node);
    }
  });
  try {
    for(const u of post)u.value=0;
    if(bloom)bloom.enabled=false;
    for(const node of hidden)node.visible=false;
    return measureAvatarCoverage(composer,scene,avatar);
  } finally {
    for(const node of hidden)node.visible=true;
    if(bloom)bloom.enabled=bloomWasEnabled;
    for(const [i,u] of post.entries())u.value=prior[i];
  }
}

/** Re-present a review screenshot after the mask replaces the framebuffer contents. */
export function measurePresentedAvatarCoverage(composer, scene, avatar) {
  const depth=measureOpaqueAvatarCoverage(composer,scene,avatar);
  composer.render(0);
  return depth;
}
