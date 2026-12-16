import { expect } from './test.js';

// The browse-card artwork is 96 logical pixels with 8px clear space on all sides.
// The image should use as much of that size as the current card can hold.
export async function expectVfxOfferArtwork(image) {
  const layout = await image.evaluate(img => {
    const art = img.getBoundingClientRect();
    const frame = img.parentElement.getBoundingClientRect();
    const preview = img.closest('.garage-skin-preview-hitarea');
    const caption = preview.querySelector('.garage-skin-card-name').getBoundingClientRect();
    return {
      art: [art.width, art.height], frame: [frame.width, frame.height],
      previewWidth: preview.clientWidth,
      insets: [art.left - frame.left, art.top - frame.top, frame.right - art.right, frame.bottom - art.bottom],
      captionGap: caption.top - frame.bottom,
      fit: getComputedStyle(img).objectFit,
    };
  });
  const expectedFrame = Math.min(112, layout.previewWidth);
  const expectedArt = expectedFrame - 16;
  // A card can be fractionally wider than clientWidth, which is integer-rounded.
  for (const side of layout.frame) expect(Math.abs(side - expectedFrame), 'frame fits the available width').toBeLessThanOrEqual(0.5);
  for (const side of layout.art) expect(Math.abs(side - expectedArt), 'art fills the largest safe square').toBeLessThanOrEqual(0.5);
  for (const inset of layout.insets) expect(inset, 'art is centered with an 8px safe inset').toBeGreaterThanOrEqual(8 - 0.015625);
  expect(layout.captionGap, 'art never overlaps its caption').toBeGreaterThanOrEqual(0);
  expect(layout.fit).toBe('contain');
}
