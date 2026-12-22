import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Desktop builds `/release` can offer. A new platform (Windows next) is one entry here plus its `desktop-<id>` make target. */
export const DESKTOP_TARGETS = {
  mac: { platform: 'darwin', arch: 'arm64', installer: 'dmg' },
};

/** `none`, or comma-separated target ids. Anything else throws, so a release cannot go out with the question unanswered. */
export function parseDesktopTargets(value, host = process.platform) {
  if (value === 'none') return [];
  const ids = (value ?? '').split(',');
  for (const id of ids) {
    if (!Object.hasOwn(DESKTOP_TARGETS, id)) {
      throw new Error(`Set RELEASE_DESKTOP to none or to a list of: ${Object.keys(DESKTOP_TARGETS).join(', ')}. Got "${value ?? ''}".`);
    }
    const { platform } = DESKTOP_TARGETS[id];
    if (platform !== host) throw new Error(`RELEASE_DESKTOP=${id} must run on ${platform}; this computer is ${host}.`);
  }
  return ids;
}

// scripts/release.sh reads the ids from stdout, one per line.
if (process.argv[1] && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) {
  try {
    for (const id of parseDesktopTargets(process.env.RELEASE_DESKTOP)) console.log(id);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
