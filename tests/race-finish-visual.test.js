import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene, SRGBColorSpace, NearestFilter, NearestMipmapLinearFilter } from 'three';
import { createRaceFinishVisual } from '../src/race-finish-visual.ts';

test('the world finish banner uses opaque black and white squares sized to the gantry', () => {
  const scene = new Scene();
  const { finish, disposeFinishTexture } = createRaceFinishVisual(scene);
  try {
    assert.equal(scene.getObjectByName('Race finish gantry'), finish);
    const banner = finish.getObjectByName('Race finish checker banner');
    assert.ok(banner);
    const map = banner.material.map;
    assert.equal(map.isDataTexture, true);
    assert.equal(banner.material.transparent, false);
    assert.equal(banner.material.depthWrite, true);
    assert.equal(map.colorSpace, SRGBColorSpace);
    assert.equal(map.magFilter, NearestFilter);
    assert.equal(map.minFilter, NearestMipmapLinearFilter);
    assert.equal(map.generateMipmaps, true, 'filter distant squares to avoid flicker');
    const { data, width, height } = map.image;
    assert.deepEqual([width, height], [16, 2]);
    const black = [20, 20, 20, 255], white = [235, 235, 235, 255];
    for (let row = 0; row < height; row++) {
      for (let col = 0; col < width; col++) {
        const offset = (row * width + col) * 4;
        assert.deepEqual([...data.slice(offset, offset + 4)], (row + col) % 2 ? white : black);
      }
    }
    assert.deepEqual(banner.position.toArray(), [0, 12.9, .4]);
    const { width: bannerWidth, height: bannerHeight } = banner.geometry.parameters;
    assert.deepEqual([bannerWidth, bannerHeight], [20, 2.5]);
    assert.equal(bannerWidth / width, bannerHeight / height, 'cells must be square in world space');
    assert.ok(bannerWidth < 26, 'the banner stays within the gantry posts');
    assert.equal(finish.children.filter(o => o.position.y === .035).length, 20, 'the timing stripe stays at its original position');
    let disposed = false;
    map.addEventListener('dispose', () => { disposed = true; });
    disposeFinishTexture();
    assert.equal(disposed, true);
  } finally {
    // Shared block geometry is owned by car-model; only release the banner created here.
    const banner = finish.getObjectByName('Race finish checker banner');
    banner?.geometry.dispose();
    banner?.material.dispose();
    for (const mesh of finish.children) if (mesh !== banner) mesh.material.dispose();
  }
});
