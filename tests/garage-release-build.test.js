import { test } from 'node:test';
import assert from 'node:assert/strict';
import { selectGarageReleaseBuild } from '../scripts/garage-release-build.mjs';

test('production defaults to coming-soon with a safe locked UI and runtime (not hidden trial code)', () => {
  const result = selectGarageReleaseBuild('production', undefined);
  assert.equal(result.mode, 'coming-soon');
  assert.match(result.aliases['#garage-skin-ui'], /GarageSkinComingSoon\.vue$/);
  assert.match(result.aliases['#garage-skin-runtime'], /garage-skin-runtime-locked\.ts$/);
  assert.match(result.aliases['#garage-skin-palette'], /garage-skin-palette-locked\.ts$/);
  assert.match(result.aliases['#garage-void-beams'], /garage-void-beams-locked\.js$/);
  assert.match(result.aliases['#garage-launch-flare'], /garage-launch-flare-locked\.js$/);
  assert.match(result.aliases['#garage-drift-trail'], /garage-drift-trail-locked\.js$/);
  assert.match(result.aliases['#garage-nitro-trail'], /garage-nitro-trail-locked\.js$/);
});

test('development and preview can select trial; release uses a separate strategy with no trial grants', () => {
  assert.equal(selectGarageReleaseBuild('development', undefined).mode, 'trial');
  for (const mode of ['trial', 'released']) {
    const config = selectGarageReleaseBuild('production', mode);
    assert.equal(config.mode, mode);
    assert.match(config.aliases['#garage-skin-runtime'], /garage-skin-runtime\.ts$/);
    assert.match(config.aliases['#garage-skin-ui'], /GarageSkinCatalog\.vue$/);
    assert.match(config.aliases['#garage-void-beams'], /garage-void-beams\.js$/);
    assert.match(config.aliases['#garage-launch-flare'], /garage-launch-flare\.js$/);
    assert.match(config.aliases['#garage-drift-trail'], /garage-drift-trail\.js$/);
    assert.match(config.aliases['#garage-nitro-trail'], /garage-nitro-trail\.js$/);
  }
});

test('fail closed for typos and attempts to toggle unsupported modes at build time', () => {
  for (const value of ['enabled', 'all', 'debug', '__proto__', 'TRUE', '']) {
    assert.throws(() => selectGarageReleaseBuild('production', value), /Invalid GARAGE_VFX_RELEASE_MODE/);
  }
});

test('no runtime mode switching: production source entry is resolved through distinct Vite aliases', async () => {
  const { readFileSync } = await import('node:fs');
  const vite = readFileSync(new URL('../vite.config.js', import.meta.url), 'utf8');
  const ui = readFileSync(new URL('../src/GaragePanel.vue', import.meta.url), 'utf8');
  const garage = readFileSync(new URL('../src/garage-ui.ts', import.meta.url), 'utf8');
  assert.match(vite, /selectGarageReleaseBuild/);
  assert.match(ui, /#garage-skin-ui/);
  assert.match(garage, /#garage-skin-runtime/);
  assert.doesNotMatch(ui, /import GarageSkinCatalog from '\.\/GarageSkinCatalog\.vue'/);
  assert.doesNotMatch(garage, /from '\.\/garage-skin-runtime\.ts'/);
});

test('the production build asserts that unpublished skin code and artwork are excluded', async () => {
  const { readFileSync } = await import('node:fs');
  const gate = readFileSync(new URL('../scripts/assert-production-locked.mjs', import.meta.url), 'utf8');
  assert.match(gate, /GARAGE_VFX_RELEASE_MODE/);
  assert.match(gate, /thruster-ion/);
  assert.match(gate, /feature-assets\/garage-vfx-skins/);
});

test('CI unit gate executes the locked production build and refuses unpublished bundle leaks', async () => {
  const { readFileSync } = await import('node:fs');
  const ci = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
  const unit = ci.slice(ci.indexOf('  unit-tests:'), ci.indexOf('  browser-tests:'));
  assert.match(unit, /- run: pnpm run build/);
  const locked = readFileSync(new URL('../src/GarageSkinComingSoon.vue', import.meta.url), 'utf8');
  assert.doesNotMatch(locked, /GarageSkinCatalog|@click|equipGarageSkin|thruster-ion|nitro-trail-cyan/);
});

test('Pages deploy pins a reviewed garage release mode instead of inheriting mutable repo environment', async () => {
  const { readFileSync } = await import('node:fs');
  const workflow = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
  const deploy = workflow.slice(workflow.indexOf('  deploy:'), workflow.indexOf('  # Failure-only pager'));
  assert.match(deploy, /GARAGE_VFX_RELEASE_MODE: (?:coming-soon|trial|released)/);
  assert.match(deploy, /node scripts\/assert-production-locked\.mjs/);
});

test('unpublished skin IDs must be absent from shared race shader and covered by production leak markers', async () => {
  const { readFileSync } = await import('node:fs');
  const shader = ['aero-vfx.js', 'airflow-shaders.js', 'sprint-plume.ts'].map(file => readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8')).join('\n'); // the jets' shader lives in sprint-plume.ts
  const gate = readFileSync(new URL('../scripts/assert-production-locked.mjs', import.meta.url), 'utf8');
  for (const id of ['thruster-ion', 'airflow-slipstream', 'nitro-trail-cyan', 'launch-flare-blue']) {
    assert.doesNotMatch(shader, new RegExp(id));
    assert.ok(gate.includes(id), `missing locked-bundle leak marker: ${id}`);
  }
});

// The locked strategy must match the shared shader ABI but reveal no new IDs.
test('locked release returns neutral color and shape patterns', async () => {
  const { skinVfxPattern, skinVfxPalette } = await import('../src/garage-skin-palette-locked.ts');
  const expected = { thruster: 0, airflow: 0, 'nitro-trail': 0, 'launch-flare': 0 };
  assert.deepEqual(skinVfxPattern({}), expected);
  assert.deepEqual(skinVfxPattern({ thruster: 'thruster-plasma' }), expected);
  assert.deepEqual(skinVfxPalette({}), Object.fromEntries(Object.keys(expected).map(k => [k, [1, 1, 1]])));
  const { readFileSync } = await import('node:fs');
  const gate = readFileSync(new URL('../scripts/assert-production-locked.mjs', import.meta.url), 'utf8');
  for (const id of ['thruster-plasma', 'airflow-vortex', 'nitro-trail-gold', 'launch-flare-pulse']) assert.ok(gate.includes(id));
});

test('public Pages deploy opts in to free trial, while local production builds remain fail closed', async () => {
  const { readFileSync } = await import('node:fs');
  const workflow = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url),'utf8');
  const deploy = workflow.slice(workflow.indexOf('  deploy:'), workflow.indexOf('  # Failure-only pager'));
  assert.match(deploy, /GARAGE_VFX_RELEASE_MODE:\s*trial(?:\s|$)/m);
  assert.match(deploy, /node scripts\/assert-production-locked\.mjs/);
  assert.equal(selectGarageReleaseBuild('production', undefined).mode, 'coming-soon');
  assert.equal(selectGarageReleaseBuild('production', 'trial').mode, 'trial');
});

test('public deploys sync the Wave 3 preview store to Firestore until the public release', async () => {
  const { readFileSync } = await import('node:fs');
  const workflow = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
  const deploy = workflow.slice(workflow.indexOf('  deploy:'), workflow.indexOf('  # Failure-only pager'));
  assert.match(deploy, /VITE_WAVE3_FIRESTORE_PREVIEW:\s*'1'/);
  const makefile = readFileSync(new URL('../Makefile', import.meta.url), 'utf8');
  assert.match(makefile, /GARAGE_VFX_RELEASE_MODE=trial VITE_WAVE3_FIRESTORE_PREVIEW=1 \$\(PNPM\) run build/);
  assert.equal(selectGarageReleaseBuild('production', 'trial', '1').wave3FirestoreEnabled, true);
});

test('free-trial deployment bundle is checked for real published artwork, not just absent debug markers', async () => {
  const { readFileSync } = await import('node:fs');
  const audit = readFileSync(new URL('../scripts/assert-production-locked.mjs', import.meta.url),'utf8');
  assert.match(audit, /mode === 'trial'/);
  assert.match(audit, /thruster-ion@3x\.webp/);
  assert.match(audit, /airflow-vortex@3x\.svg/);
  assert.match(audit, /GARAGE_VFX_RELEASE_MODE/);
});

test('release policy explains opt-in public session trial without permanent ownership', async () => {
  const { readFileSync } = await import('node:fs');
  const policy=readFileSync(new URL('../docs/garage-release-policy.md', import.meta.url),'utf8');
  assert.match(policy, /Public trial rollout/);
  assert.match(policy, /session-only/i);
  assert.match(policy, /reload|重新載入/i);
  assert.match(policy, /remembers the last pick, which is not ownership/i);
  assert.doesNotMatch(policy, /temporary equipment resets on reload/i);
  assert.match(policy, /no (?:purchase|checkout|payment)/i);
});

test('locked bundle audit refuses the skin pick storage key, other modes allow it', async t => {
  const { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { spawnSync } = await import('node:child_process');
  const { fileURLToPath } = await import('node:url');
  const { SKIN_PICK_STORAGE_KEY } = await import('../src/garage-skin-preference.ts');
  const script = fileURLToPath(new URL('../scripts/assert-production-locked.mjs', import.meta.url));
  const root = mkdtempSync(join(tmpdir(), 'garage-pick-leak-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'dist'));
  mkdirSync(join(root, 'dist', 'feature-assets'));
  for (const directory of ['garage-public', 'garage-rewards-and-missions']) {
    symlinkSync(fileURLToPath(new URL(`../public/feature-assets/${directory}`, import.meta.url)),
      join(root, 'dist', 'feature-assets', directory), 'junction');
  }
  writeFileSync(join(root, 'dist', 'index.js'), `localStorage.getItem("${SKIN_PICK_STORAGE_KEY}:"+id)`);
  const run = mode => spawnSync(process.execPath, [script], { cwd: root, env: { ...process.env, GARAGE_VFX_RELEASE_MODE: mode }, encoding: 'utf8' });
  const locked = run('coming-soon');
  assert.equal(locked.status, 1, locked.stdout);
  assert.match(locked.stderr, /skin pick/i);
  assert.equal(run('released').status, 0, 'key is scoped to the locked build only');
});

test('Wave 3 demo and race modules are build-time locked out of coming-soon bundles', () => {
  const locked = selectGarageReleaseBuild('production', undefined);
  assert.match(locked.aliases['#wave3-demo-race'], /wave3-demo-race-locked\.ts$/);
  assert.match(locked.aliases['#wave3-demo-ui'], /Wave3DemoLocked\.vue$/);
  const trial = selectGarageReleaseBuild('production', 'trial');
  assert.match(trial.aliases['#wave3-demo-race'], /wave3-race-events\.ts$/);
  assert.match(trial.aliases['#wave3-demo-ui'], /Wave3DemoEntry\.vue$/);
});

test('coming-soon race acquisitions omit the unpublished Garage skin catalog', async () => {
  const { fileURLToPath } = await import('node:url');
  const { build } = await import('vite');
  const { aliases } = selectGarageReleaseBuild('production');
  const bundle = await build({
    configFile: false,
    logLevel: 'silent',
    resolve: { alias: aliases },
    build: {
      write: false,
      copyPublicDir: false,
      lib: {
        entry: fileURLToPath(new URL('../src/acquisition-race-reveal.ts', import.meta.url)),
        formats: ['es'],
      },
    },
  });
  const js = bundle.flatMap(result => result.output)
    .filter(output => output.type === 'chunk').map(chunk => chunk.code).join('\n');
  assert.ok(js.includes('presentRaceAcquisitions'), 'the race acquisition entry should be bundled');
  assert.ok(!js.includes('thruster-ion'), 'the locked race bundle contains the unpublished skin catalog');
});

test('released builds with the Wave 3 flag off omit its rewards and UI', () => {
  const aliases = selectGarageReleaseBuild('production', 'released', '0').aliases;
  assert.match(aliases['#wave3-demo-race'], /wave3-demo-race-locked\.ts$/);
  assert.match(aliases['#wave3-demo-ui'], /Wave3DemoLocked\.vue$/);
});

test('trial-only live mission UI and race port cannot leak into locked releases', () => {
  for (const mode of ['coming-soon', 'released']) {
    const aliases = selectGarageReleaseBuild('production', mode, '0').aliases;
    assert.match(aliases['#wave3-demo-mission-ui'], /GarageMissionBoardLocked\.vue$/);
    assert.match(aliases['#wave3-demo-race'], /wave3-demo-race-locked\.ts$/);
  }
  const trial = selectGarageReleaseBuild('production', 'trial').aliases;
  assert.match(trial['#wave3-demo-mission-ui'], /GarageMissionBoard\.vue$/);
  assert.match(trial['#wave3-demo-race'], /wave3-race-events\.ts$/);
});

test('production audit rejects missing public Garage artwork in locked and Pages trial bundles', async t => {
  const { copyFileSync, mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { spawnSync } = await import('node:child_process');
  const root = mkdtempSync(join(tmpdir(), 'garage-public-artwork-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const directory of ['dist', 'scripts', 'src']) mkdirSync(join(root, directory));
  const script = join(root, 'scripts', 'assert-production-locked.mjs');
  copyFileSync(new URL('../scripts/assert-production-locked.mjs', import.meta.url), script);
  copyFileSync(new URL('../src/wheel-rim-catalog.ts', import.meta.url), join(root, 'src', 'wheel-rim-catalog.ts'));
  copyFileSync(new URL('../src/car-release-availability.ts', import.meta.url), join(root, 'src', 'car-release-availability.ts'));
  // Resolve Three.js from the real module while the fixture edits its own paint catalog.
  symlinkSync(new URL('../src/solar-livery.ts', import.meta.url), join(root, 'src', 'solar-livery.ts'));
  const catalog = readFileSync(new URL('../src/appearance.ts', import.meta.url), 'utf8');
  writeFileSync(join(root, 'package.json'), '{"type":"module"}');
  writeFileSync(join(root, 'src', 'appearance.ts'), catalog + '\nPAINTS["test-violet"] = { ...PAINTS.pearl };\n');

  for (const mode of ['coming-soon', 'trial']) {
    const result = spawnSync(process.execPath, [script], {
      cwd: root, env: { ...process.env, GARAGE_VFX_RELEASE_MODE: mode }, encoding: 'utf8',
    });
    assert.match(result.stderr, /public Garage artwork missing: .*roadster@3x\.webp/, mode);
    assert.match(result.stderr, /public Garage artwork missing: .*paint-cards\/test-violet@3x\.webp/, mode);
    assert.match(result.stderr, /public Garage artwork missing: .*crimson@3x\.webp/, mode);
    assert.match(result.stderr, /public Garage artwork missing: .*mission-race@3x\.webp/, mode);
    assert.match(result.stderr, /public Garage artwork missing: .*trophy-gold@3x\.webp/, mode);
    if (mode === 'trial') assert.match(result.stderr, /demo wheel rim asset missing: .*arc-3\.glb/);
    else assert.doesNotMatch(result.stderr, /demo wheel rim asset missing/);
    assert.equal(result.status, 1, mode);
  }
});

test('the build switch is strictly opt-in: only an explicit 1 selects Firestore preview storage', () => {
  for (const [viteMode, garageMode, flag, enabled] of [
    ['development', 'trial', undefined, false],
    ['development', 'released', undefined, false],
    ['development', 'released', '1', true],
    ['production', 'trial', undefined, false],
    ['production', 'released', undefined, false],
    ['production', 'trial', '1', true],
    ['production', 'released', '1', true],
    ['production', 'trial', '0', false],
    ['production', 'released', '0', false],
    ['production', 'coming-soon', undefined, false],
  ]) {
    const build = selectGarageReleaseBuild(viteMode, garageMode, flag);
    assert.equal(build.wave3FirestoreEnabled, enabled, `${viteMode} ${garageMode} ${flag}`);
    assert.match(build.aliases['#wave3-preview-store'], enabled ? /wave3-preview-firestore\.ts$/ : /wave3-preview-disabled\.ts$/);
    if (enabled) assert.match(build.aliases['#wave3-demo-race'], /wave3-race-events\.ts$/);
  }
});

test('invalid Wave 3 settings fail the build before Firebase preview code is bundled', () => {
  for (const flag of ['', 'true', '01']) {
    assert.throws(() => selectGarageReleaseBuild('production', 'released', flag), /Invalid VITE_WAVE3_FIRESTORE_PREVIEW/);
  }
  assert.throws(() => selectGarageReleaseBuild('production', 'coming-soon', '1'), /coming-soon/);
});

test('the bundle fence marker is unique to the Firestore preview store, not the always-on cleanup', async () => {
  const { WAVE3_PREVIEW_STORE_MARKER } = await import('../scripts/garage-release-build.mjs');
  assert.equal(typeof WAVE3_PREVIEW_STORE_MARKER, 'string');
  const { readFileSync, readdirSync } = await import('node:fs');
  const dir = new URL('../src/', import.meta.url);
  const holders = readdirSync(dir).filter(name => /\.(ts|js|vue)$/.test(name)
    && readFileSync(new URL(name, dir), 'utf8').includes(WAVE3_PREVIEW_STORE_MARKER));
  assert.deepEqual(holders, ['wave3-preview-firestore.ts']);
  const vite = readFileSync(new URL('../vite.config.js', import.meta.url), 'utf8');
  assert.match(vite, /includes\(WAVE3_PREVIEW_STORE_MARKER\)/);
});

test('locked jet effects accept a different car’s ports without allocating effects', async () => {
  const { pathToFileURL } = await import('node:url');
  const { Group, Object3D } = await import('three');
  const { rearPortsOf } = await import('../src/rear-ports.ts');
  const car = new Group();
  for (const [index, x] of [[1, -.44], [2, .44]]) {
    const nozzle = new Object3D();
    nozzle.name = 'nozzle_rear_0' + index;
    nozzle.position.set(x, .52, 2.39);
    car.add(nozzle);
  }
  const ports = rearPortsOf(car);
  assert.equal(ports.length, 2);
  const { aliases } = selectGarageReleaseBuild('production');
  const { createVoidPulseBeams } = await import(pathToFileURL(aliases['#garage-void-beams']).href);
  const { createNitroTrail } = await import(pathToFileURL(aliases['#garage-nitro-trail']).href);
  const beams = createVoidPulseBeams();
  const trail = createNitroTrail();
  for (const effect of [beams, trail]) effect.setPorts(ports);
  assert.deepEqual([beams.mesh, trail.streaks, trail.halo, trail.pool].map(part => part.visible), [false, false, false, false]);
});

test('only the trial car picker contains the points purchase action when the Wave 3 switch is off', async () => {
  const { build } = await import('vite');
  const { default: vue } = await import('@vitejs/plugin-vue');
  for (const mode of ['coming-soon', 'released', 'trial']) {
    const bundle = await build({
      configFile: false, plugins: [vue()], logLevel: 'silent',
      resolve: { alias: selectGarageReleaseBuild('production', mode, '0').aliases },
      build: { write: false, copyPublicDir: false, lib: { entry: 'src/GarageCarPicker.vue', formats: ['es'] } },
    });
    const code = bundle.flatMap(result => result.output).filter(o => o.type === 'chunk').map(o => o.code).join('');
    assert.equal(code.includes('data-car-buy'), mode === 'trial', mode);
    assert.equal(code.includes('Preview only in this version.'), mode !== 'trial', mode);
  }
});
