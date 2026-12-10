import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCourseDistanceHud } from '../src/race-course-progress.ts';

test('the landscape readout is drawn only in the active dock from the same finite course distance', () => {
  const distance = { textContent: '' }, length = { textContent: '' }, label = { textContent: '' };
  let value = 0, assignments = 0;
  const meter = {
    get value() { return value; },
    set value(next) { value = next; assignments++; },
  };
  const map = {
    dataset: {},
    parentElement: { querySelector: () => ({ querySelector: key => key === 'progress' ? meter : label }) },
  };
  const update = createCourseDistanceHud(distance, length, map);
  update(2100, 5000, false);
  assert.deepEqual([distance.textContent, length.textContent, value, label.textContent], ['2.10', '5.00', 0, '']);
  map.dataset.referenceDock = 'right';
  update(2100, 5000, false);
  update(2101, 5000, false);
  assert.deepEqual([assignments, value, label.textContent], [1, 42, '42%']);
  update(7000, 5000, false);
  assert.deepEqual([distance.textContent, value, label.textContent], ['7.00', 100, '100%']);
  update(8000, 5000, true);
  assert.deepEqual([length.textContent, assignments], ['∞', 2]);
});
