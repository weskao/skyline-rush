// Measure the rendered text, not just the grid items: a long unbroken clock
// can paint outside a perfectly sized cell without affecting its bounding box.
export async function circuitResultBounds(page) {
  return page.locator('#race-overlay').evaluate(overlay => {
    const stats = overlay.querySelector('#result-stats');
    const frame = stats.getBoundingClientRect();
    const outside = (text, rect) => text.left < rect.left - 1 || text.right > rect.right + 1 ||
      text.top < rect.top - 1 || text.bottom > rect.bottom + 1;
    const cells = [...stats.querySelectorAll(':scope > div')].map(cell => {
      const rect = cell.getBoundingClientRect();
      const label = cell.querySelector('span');
      const clock = cell.querySelector('strong');
      const textRects = [...cell.children].map(node => {
        const range = document.createRange();
        range.selectNodeContents(node);
        return [...range.getClientRects()];
      });
      const [labels = [], clocks = []] = textRects;
      const values = clocks.filter(text => text.width > 0 && text.height > 0);
      return {
        label: label.textContent, clock: clock.textContent,
        fits: rect.width > 0 && rect.height > 0 && !outside(rect, frame) &&
          [...labels, ...values].every(text => !outside(text, rect)),
        unbroken: values.length > 0 && values.every(text => Math.abs(text.top - values[0].top) < 1),
      };
    });
    return {
      clocks: cells.map(cell => cell.clock),
      overflowing: cells.filter(cell => !cell.fits || !cell.unbroken).map(cell => `${cell.label}: ${cell.clock}`),
      horizontalOverflow: overlay.scrollWidth - overlay.clientWidth,
    };
  });
}
