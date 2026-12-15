import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene } from 'three';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import { AURORA_GALLERY_NAME, createAuroraGallery, createAuroraGalleryGeometry } from '../src/aurora-gallery.ts';

test('Aurora detailed gallery adds only an outboard contiguous ridge after the original buffer', () => {
  const route = classicRoadRoute('aurora');
  const original = createAuroraGalleryGeometry(route), detailed = createAuroraGalleryGeometry(route, true);
  try {
    assert.equal(detailed.userData.outerRidgeIndexStart, original.index.count);
    assert.equal(detailed.index.count - original.index.count, 248 * 3);
    for (const key of ['position','color','normal','galleryConcrete']) {
      const a = original.getAttribute(key).array, b = detailed.getAttribute(key).array;
      assert.deepEqual(b.slice(0,a.length), a, key);
    }
    assert.deepEqual(Array.from(detailed.index.array.slice(0, original.index.count)), Array.from(original.index.array));
    const end = original.attributes.position.count, v = detailed.attributes.position;
    const road = [];
    for (let s=3820;s<=4660;s+=2) road.push(route.point(s));
    for(let i=end; i<v.count; i++){
      assert.ok(road.every(([x,z]) => Math.hypot(v.getX(i)-x,v.getZ(i)-z)>48), 'ridge beyond the driving corridor');
      assert.equal(detailed.getAttribute('galleryConcrete').getX(i),0);
    }
    assert.ok(v.count-end<=160);
  } finally { original.dispose(); detailed.dispose(); }
});

test('Aurora shares the same buffers and renders only the original prefix in Low', () => {
  const scene = new Scene(), route = classicRoadRoute('aurora'), gallery = createAuroraGallery(scene);
  try {
    gallery.update(route, 4090, 'low');
    const mesh = scene.getObjectByName(AURORA_GALLERY_NAME), geometry = mesh.geometry, material = mesh.material;
    assert.equal(geometry.drawRange.count, 4476);
    const version = geometry.attributes.position.version;
    gallery.update(route, 4218, 'medium');
    assert.strictEqual(mesh.geometry, geometry);
    assert.strictEqual(mesh.material, material);
    assert.equal(geometry.drawRange.count,geometry.index.count);
    assert.ok(geometry.drawRange.count>4476);
    gallery.update(route, 4220, 'high');
    assert.equal(geometry.drawRange.count,geometry.index.count);
    gallery.update(route, 4222, 'low');
    assert.strictEqual(mesh.geometry,geometry);
    assert.equal(geometry.drawRange.count,4476);
    assert.equal(geometry.attributes.position.version,version);
    assert.equal(scene.children.length,1);
  } finally { gallery.dispose(); }
});
