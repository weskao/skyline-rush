import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('quality-gate reports upstream test failure before downloading WebGL evidence', () => {
  const workflow = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
  const start = workflow.indexOf('\n  quality-gate:\n');
  const end = workflow.indexOf('\n  release-verified:\n', start);
  assert.ok(start >= 0 && end > start, 'quality-gate job exists');
  const gate = workflow.slice(start, end);
  assert.match(gate, /needs: \[changes, unit-tests, browser-tests, cloud-save, world-tour-mid-race\]/);
  // A superseded push cancels the run (cancel-in-progress); always() would still run the gate and paint it red.
  // !cancelled() reports the gate as cancelled instead, which never satisfies the required check.
  assert.match(gate, /if: "\$\{\{ !cancelled\(\) && /);
  assert.doesNotMatch(gate, /always\(\)/, 'a cancelled run must not report quality-gate as a failure');
  const upstream = gate.indexOf('- name: Require every verification suite to pass');
  const artifacts = gate.indexOf('- uses: actions/download-artifact@v4');
  const evidence = gate.indexOf('- name: Verify software-WebGL evidence coverage and rendering budgets');
  assert.ok(upstream >= 0 && artifacts > upstream && evidence > artifacts,
    'check upstream suites before reading artifacts; preserve performance verification');
  assert.ok(gate.includes('for result in "$UNIT" "$BROWSER" "$CLOUD" "$WORLD_TOUR"; do'),
    'all four mandatory suites remain required');
  assert.ok(gate.includes('if [ "$result" != success ]; then'),
    'cancelled, skipped and failed mandatory suites cannot pass');
});

// A production hotfix starts on main. It must trigger its own push CI before merging back.
test('hotfix branch pushes are included in CI triggers', () => {
  const workflow = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
  const push = workflow.split('\n  pull_request:')[0];
  assert.match(push, /^\s+- 'hotfix\/\*\*'$/m);
});

test('Pages reruns upload and deploy the same attempt-specific artifact', () => {
  const workflow = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
  const deploy = workflow.slice(workflow.indexOf('\n  deploy:\n'), workflow.indexOf('\n  notify-telegram:\n'));
  const name = 'github-pages-${{ github.run_attempt }}';
  assert.ok(deploy.includes('name: ' + name), 'upload a uniquely named archive for this attempt');
  assert.ok(deploy.includes('artifact_name: ' + name), 'deploy the archive from this same attempt');
  assert.match(deploy, /actions\/upload-pages-artifact@v3/);
  assert.match(deploy, /actions\/deploy-pages@v4/);
  assert.ok(deploy.includes("github.event_name == 'workflow_dispatch' && (github.ref == 'refs/heads/main' || startsWith(github.ref, 'refs/tags/v'))"),
    'publish only when dispatched on main or on a release tag');
});

test('release publishing defaults to Vercel and keeps Pages opt-in', () => {
  const workflow = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
  const makefile = readFileSync(new URL('../Makefile', import.meta.url), 'utf8');
  const release = readFileSync(new URL('../scripts/release.sh', import.meta.url), 'utf8');
  assert.match(workflow, /options: \[vercel, github-pages\]\n\s+default: vercel/);
  assert.match(workflow, /if: inputs.platform == 'vercel'\n\s+env:[\s\S]*?vercel@68 deploy --prebuilt --prod/);
  assert.match(workflow, /actions\/deploy-pages@v4\n\s+if: inputs.platform == 'github-pages'/);
  assert.match(workflow, /needs\.release-verified\.result == 'success'/);
  assert.match(makefile, /^deploy: publish-vercel/m);
  assert.match(makefile, /workflow run ci\.yml .* -f platform=github-pages/);
  assert.match(release, /RELEASE_PLATFORM:-vercel/);
  assert.match(release, /RELEASE_REF="v\$\{1#v\}"/);
});
