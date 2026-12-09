import { test } from 'node:test';
import assert from 'node:assert/strict';
import { syncTrackTeaser } from '../src/track-teaser.ts';
const image = () => ({ src: null, writes: 0, getAttribute() { return this.src; }, setAttribute(_name, value) { this.src = value; this.writes++; }, removeAttribute() { this.src = null; this.writes++; } });
test('same teaser uses existing source without redundant writes', () => {
  const node = image(); syncTrackTeaser(node, 'coast.jpg'); syncTrackTeaser(node, 'coast.jpg');
  assert.equal(node.src, 'coast.jpg'); assert.equal(node.writes, 1);
});
test('staged change replaces source and closing releases the reference once', () => {
  const node = image(); syncTrackTeaser(node, 'coast.jpg'); syncTrackTeaser(node, 'neon.jpg'); syncTrackTeaser(node, null); syncTrackTeaser(node, null);
  assert.equal(node.src, null); assert.equal(node.writes, 3);
});
