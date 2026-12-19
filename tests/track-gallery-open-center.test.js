import { test } from 'node:test';
import assert from 'node:assert/strict';
import { centeredScrollOffset, setupTrackGalleryFocus } from '../src/track-gallery-focus.ts';

test('centeredScrollOffset centers a middle item and clamps items near either end', () => {
  // 300 px item at 1000 px in a 800 px viewport with 2000 px of scroll range.
  assert.equal(centeredScrollOffset(1000, 300, 800, 2000), 750);
  // First item cannot be centered: rest against the start, never a negative offset.
  assert.equal(centeredScrollOffset(14, 300, 800, 2000), 0);
  // Last item cannot be centered: rest against the end, never past the range.
  assert.equal(centeredScrollOffset(2400, 300, 800, 2000), 2000);
  // Everything fits: nothing to scroll.
  assert.equal(centeredScrollOffset(400, 300, 800, 0), 0);
  assert.equal(centeredScrollOffset(400, 300, 800, -5), 0);
  // Integer offsets so the first painted frame is not a sub-pixel off.
  assert.equal(centeredScrollOffset(1000.4, 300, 800, 2000), 750);
});

/** A minimal DOM stand-in: enough for the chooser's focus controller, with layout numbers we control. */
function fakeGallery({ wide, desktop, listSize, scrollSize, items }) {
  const media = query => ({
    matches: query.includes('prefers-reduced-motion') || query.includes('forced-colors') ? false
      : query.includes('hover: hover') ? desktop : wide,
    addEventListener() {},
  });
  const frames = [];
  globalThis.window = {
    matchMedia: media,
    addEventListener() {},
    requestAnimationFrame: callback => frames.push(callback),
    cancelAnimationFrame() {},
  };
  globalThis.document = { body: { hasAttribute: () => false, dataset: {}, classList: { contains: () => false } } };
  const attributes = new Set();
  const writes = [];
  const list = {
    inert: false, scrollLeft: 0, scrollTop: 0,
    clientWidth: wide ? listSize : 390, clientHeight: wide ? 300 : listSize,
    scrollWidth: wide ? scrollSize : 390, scrollHeight: wide ? 300 : scrollSize,
    addEventListener() {},
    setAttribute: name => attributes.add(name),
    removeAttribute: name => attributes.delete(name),
    scrollTo(options) {
      writes.push(options);
      if ('left' in options) this.scrollLeft = options.left;
      if ('top' in options) this.scrollTop = options.top;
    },
  };
  const dialog = { open: true, hasAttribute: () => false };
  const cards = items.map(([start, length]) => {
    const shell = { hidden: false, offsetLeft: wide ? start : 0, offsetTop: wide ? 0 : start,
      offsetWidth: wide ? length : 180, offsetHeight: wide ? 300 : length, dataset: {} };
    const card = { parentElement: shell, focused: null, focus(options) { this.focused = options ?? {}; } };
    shell.removeAttribute = () => {};
    return card;
  });
  const focus = setupTrackGalleryFocus(dialog, list, media('shelf'));
  return { focus, list, cards, writes, frames, attributes };
}

for (const [label, wide, desktop] of [
  ['desktop poster shelf', true, true],
  ['touch landscape poster shelf', true, false],
  ['phone portrait card grid', false, false],
]) {
  test(`opening on a ${label} centers the staged track instantly and focuses it`, () => {
    const g = fakeGallery({ wide, desktop, listSize: 800, scrollSize: 2800, items: [[14, 300], [1000, 300], [2486, 300]] });
    const axis = wide ? 'left' : 'top';
    const offset = () => wide ? g.list.scrollLeft : g.list.scrollTop;

    assert.equal(g.focus.present(g.cards[1]), true);
    assert.equal(offset(), 750, 'middle track sits in the center');
    assert.deepEqual(g.writes.at(-1), { [axis]: 750, behavior: 'instant' });
    assert.deepEqual(g.cards[1].focused, { preventScroll: true }, 'focus never triggers a native focus scroll');
    assert.equal(g.frames.length, 0, 'no glide is scheduled');
    assert.equal(g.attributes.has('data-track-gliding'), false);

    assert.equal(g.focus.present(g.cards[0]), true);
    assert.equal(offset(), 0, 'first track rests against the start');
    assert.equal(g.focus.present(g.cards[2]), true);
    assert.equal(offset(), 2000, 'last track rests against the end');
    assert.equal(g.frames.length, 0);
  });
}

test('opening interrupts a glide left over from the previous visit', () => {
  const g = fakeGallery({ wide: true, desktop: true, listSize: 800, scrollSize: 2800, items: [[14, 300], [1000, 300]] });
  g.focus.browse(1);
  assert.equal(g.attributes.has('data-track-gliding'), true);
  g.focus.present(g.cards[1]);
  assert.equal(g.attributes.has('data-track-gliding'), false);
  assert.equal(g.list.scrollLeft, 750);
});

test('a hidden (filtered out) poster is not presented', () => {
  const g = fakeGallery({ wide: true, desktop: true, listSize: 800, scrollSize: 2800, items: [[1000, 300]] });
  g.cards[0].parentElement.hidden = true;
  assert.equal(g.focus.present(g.cards[0]), false);
  assert.equal(g.writes.length, 0);
});
