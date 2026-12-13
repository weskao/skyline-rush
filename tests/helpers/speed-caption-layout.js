import { expect } from '@playwright/test';
import { CATALOGS } from '../../src/i18n.ts';

const captions = Object.fromEntries(Object.entries(CATALOGS).map(([locale, catalog]) => [locale,
  ['hud.tagline', 'hud.autoOverride', 'hud.tier.boost', 'hud.tier.nitro-boost'].map(key => catalog[key]),
]));

export async function expectStableSpeedCaption(page) {
  const { visible, samples, localized } = await page.locator('#live-speedometer').evaluate(async (gauge, captions) => {
    await document.fonts.ready;
    const face = gauge.querySelector('#speedometer-face');
    const caption = gauge.querySelector('#speed-caption');
    const visible = caption.getClientRects().length > 0;
    const original = [...caption.childNodes];
    const sample = () => {
      const range = document.createRange();
      range.selectNodeContents(caption);
      const lines = new Set([...range.getClientRects()].filter(rect => rect.width > 0).map(rect => rect.top));
      const { top, bottom } = gauge.getBoundingClientRect();
      return { lines: lines.size, top, bottom, faceTop: face.getBoundingClientRect().top };
    };
    try {
      caption.replaceChildren('READY');
      const one = sample();
      caption.append(document.createElement('br'), 'BOOST');
      const two = sample();
      const localized = (captions[document.documentElement.lang] ?? captions.en).map(text => {
        caption.textContent = text;
        const { lines, ...geometry } = sample();
        return { text, geometry };
      });
      return { visible, samples: [one, two], localized };
    } finally {
      caption.replaceChildren(...original);
    }
  }, captions);
  const [{ lines: first, ...one }, { lines: second, ...two }] = samples;
  expect([first, second]).toEqual(visible ? [1, 2] : [0, 0]);
  expect(two).toEqual(one);
  for (const { text, geometry } of localized) expect(geometry, text).toEqual(one);
}
