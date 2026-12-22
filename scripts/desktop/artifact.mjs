// Where a desktop build ends up: shared by the build and by the test that plays the finished installer.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DESKTOP_TARGETS } from './targets.mjs';

export const repo = fileURLToPath(new URL('../..', import.meta.url));
export const OUTPUT = join(repo, 'dist-desktop');
export const VERSION = JSON.parse(readFileSync(join(repo, 'package.json'), 'utf8')).version;
export const APP_NAME = JSON.parse(readFileSync(join(repo, 'desktop/package.json'), 'utf8')).productName;

export function artifactPath(id) {
  const { arch, installer } = DESKTOP_TARGETS[id];
  return join(OUTPUT, `Skyline-Rush-${VERSION}-${id}-${arch}.${installer}`);
}
