import test from 'node:test';
import assert from 'node:assert/strict';
import { remainingScrollEdges as edges } from '../src/scroll-cues.ts';

test('scroll edges appear only in the directions that have more content', () => {
  assert.deepEqual(edges(0, 0, 300, 150, 900, 650, true, true, false), [false, true, false, true]);
  assert.deepEqual(edges(280, 220, 300, 150, 900, 650, true, true, false), [true, true, true, true]);
  assert.deepEqual(edges(600, 500, 300, 150, 900, 650, true, true, false), [true, false, true, false]);
  assert.deepEqual(edges(0, 0, 300, 150, 300, 150, true, true, false), [false, false, false, false]);
  assert.deepEqual(edges(0, 0, 300, 150, 900, 650, false, true, false), [false, false, false, true]);
});

test('fractional layout, bounce and RTL scrolling do not suggest a dead end', () => {
  assert.deepEqual(edges(-4, -5, 300, 150, 900, 650, true, true, false), [false, true, false, true]);
  assert.deepEqual(edges(599.7, 499.2, 300, 150, 900, 650, true, true, false), [true, false, true, false]);
  assert.deepEqual(edges(0, 0, 300, 150, 900, 150, true, true, true), [true, false, false, false]);
  assert.deepEqual(edges(-600, 0, 300, 150, 900, 150, true, true, true), [false, true, false, false]);
});
