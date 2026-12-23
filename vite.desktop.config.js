import { defineConfig, mergeConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { createViteConfig } from './vite.config.js';
import { selectGarageReleaseBuild } from './scripts/garage-release-build.mjs';

const source = path => fileURLToPath(new URL(path, import.meta.url));

// The game inside the desktop apps (scripts/desktop/build.mjs): same race, no Firebase, no track downloads.
export default defineConfig(({ mode }) => mergeConfig(createViteConfig(mode, selectGarageReleaseBuild(mode, 'trial', '0')), {
  plugins: [{
    name: 'desktop-offline', apply: 'build',
    generateBundle(_, bundle) {
      const online = Object.values(bundle).flatMap(chunk => chunk.moduleIds ?? []).find(id => /node_modules\/@?firebase\//.test(id));
      if (online) this.error(`The desktop build must not include Firebase: ${online}`);
    },
  }],
  resolve: { alias: {
    '#host': source('./src/host-desktop.ts'),
    '#cloud-services': source('./src/cloud-save-local.ts'),
  } },
  build: { outDir: 'dist-desktop/web', emptyOutDir: true },
}));
