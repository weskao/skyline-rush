import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../src/GaragePanel.vue', import.meta.url), 'utf8');
const markup = source.slice(source.indexOf('<template>'), source.lastIndexOf('</template>'));

test('Garage Home consumes the full safe viewport without a capped content width', () => {
  const header = markup.match(/<header class="garage-heading">([\s\S]*?)<\/header>/)?.[1] ?? '';
  assert.match(header, /id="garage-studio-open"/, 'put Studio entry in the header, not in its own full-width row');
  assert.doesNotMatch(source, /max-width:\s*1150px/, 'do not waste desktop width with a hard-coded cap');
  assert.match(source, /\[data-page="home"\] \.garage-layout \{[^}]*margin:\s*0/s);
});

test('Studio gives the car the freed-up room but preserves accessible controls', () => {
  const preview = markup.match(/<div id="garage-preview"[^>]*>/)?.[0] ?? '';
  assert.match(preview, /tabindex="0"[^>]*:aria-label="copy\.hint"[^>]*aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown \+ -"/);
  assert.match(markup, /<p v-show="garageStudioView\.page === 'studio'" class="garage-hint">\{\{ copy\.hint \}\}<\/p>/);
  const controlsCss = readFileSync(new URL('../src/garage-preview-controls.css', import.meta.url), 'utf8');
  assert.match(source, /<style src="\.\/garage-preview-controls\.css"><\/style>/);
  assert.match(controlsCss, /\.garage-camera-angles \{[^}]*overflow-x:\s*auto/,
    'let extra angles scroll so primary actions stay visible on narrow phones');
  assert.match(markup, /id="garage-pose-action"/);
  // Rotate left/right repeated the angle stepper, drag and the arrow keys; see garage-control-consolidation.test.js.
  for (const id of ['garage-reset', 'garage-zoom-in', 'garage-zoom-out', 'garage-angle-prev', 'garage-angle-next'])
    assert.ok(markup.includes('id="' + id + '"'), id + ' must remain available');
});
