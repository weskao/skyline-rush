import { expect } from '@playwright/test';

export async function expectNativeActionArt(button, name, cssSize) {
  await button.scrollIntoViewIfNeeded();
  const icon = button.locator(`[data-art-icon="${name}"]`);
  const image = icon.locator('img');
  await expect(icon).toHaveAttribute('aria-hidden', 'true');
  await expect(image).toHaveAttribute('data-loaded', 'true');
  await expect(image).toBeVisible();
  const { dimensions, margins, fits } = await image.evaluate(img => {
    const frame = img.parentElement;
    const button = frame.closest('button');
    const box = button.getBoundingClientRect();
    const artBox = frame.getBoundingClientRect();
    const labelBox = frame.nextElementSibling.getBoundingClientRect();
    const canvas = document.createElement('canvas');
    const { naturalWidth: width, naturalHeight: height } = img;
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    context.drawImage(img, 0, 0);
    const data = context.getImageData(0, 0, width, height).data;
    let xMin = width, yMin = height, xMax = -1, yMax = -1;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] <= 16) continue;
      xMin = Math.min(xMin, x); xMax = Math.max(xMax, x);
      yMin = Math.min(yMin, y); yMax = Math.max(yMax, y);
    }
    return {
      dimensions: [width, height, artBox.width, artBox.height],
      margins: xMax < 0 ? [] : [xMin, yMin, width - xMax - 1, height - yMax - 1],
      fits: box.height >= 44 && artBox.left >= box.left && artBox.right <= labelBox.left &&
        artBox.top >= box.top && artBox.bottom <= box.bottom && labelBox.right <= box.right,
    };
  });
  expect(dimensions).toEqual([cssSize * 3, cssSize * 3, cssSize, cssSize]);
  expect(margins).toHaveLength(4);
  expect(Math.min(...margins)).toBeGreaterThanOrEqual(Math.floor(cssSize * 3 * .07));
  expect(fits).toBe(true);
}
