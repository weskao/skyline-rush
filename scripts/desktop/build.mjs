// `make desktop-<id>`: the installer for one entry of DESKTOP_TARGETS, left in dist-desktop/. Nothing is uploaded.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, mkdirSync, readFileSync, renameSync, rmSync, statSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { packager } from '@electron/packager';
import { APP_NAME, OUTPUT, VERSION, artifactPath, repo } from './artifact.mjs';
import { DESKTOP_TARGETS, parseDesktopTargets } from './targets.mjs';

const [id] = parseDesktopTargets(process.argv[2]);
const { platform, arch } = DESKTOP_TARGETS[id];
const run = (command, args, env) => execFileSync(command, args, { cwd: repo, stdio: 'inherit', env: { ...process.env, ...env } });
const web = join(OUTPUT, 'web');

run('pnpm', ['exec', 'vite', 'build', '--config', 'vite.desktop.config.js']);
run(process.execPath, ['scripts/assert-production-locked.mjs', web], { GARAGE_VFX_RELEASE_MODE: 'trial', VITE_WAVE3_FIRESTORE_PREVIEW: '0' });

const [packaged] = await packager({
  dir: join(repo, 'desktop'), out: OUTPUT, overwrite: true, platform, arch, asar: true, extraResource: web,
  electronVersion: JSON.parse(readFileSync(join(repo, 'package.json'), 'utf8')).devDependencies.electron,
  appVersion: VERSION, icon: join(repo, 'desktop/icon.icns'),
  appBundleId: 'io.github.weskao.skyline-rush', appCategoryType: 'public.app-category.racing-games',
});

// The disk image shows the app beside a link to Applications.
const image = join(OUTPUT, id);
rmSync(image, { recursive: true, force: true });
mkdirSync(image);
const app = join(image, `${APP_NAME}.app`);
renameSync(join(packaged, `${APP_NAME}.app`), app);
rmSync(packaged, { recursive: true });
symlinkSync('/Applications', join(image, 'Applications'));

// shortcut: ad-hoc signature, runs on this Mac only; other Macs need a Developer ID signature and notarization.
run('codesign', ['--force', '--deep', '--sign', '-', app]);
run('codesign', ['--verify', '--deep', '--strict', app]);
const dmg = artifactPath(id);
run('hdiutil', ['create', '-volname', APP_NAME, '-srcfolder', image, '-format', 'ULFO', '-ov', dmg]);
rmSync(image, { recursive: true });

const hash = createHash('sha256');
await pipeline(createReadStream(dmg), hash);
console.log(`${dmg}\n${(statSync(dmg).size / 1e6).toFixed(0)} MB\nSHA-256 ${hash.digest('hex')}`);
