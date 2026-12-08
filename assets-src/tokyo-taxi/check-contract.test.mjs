import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, rmdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { glbJson } from '../../scripts/assets/check-glb.mjs';

const shipped = readFileSync(new URL('../../public/models/tokyo-taxi/tokyo-taxi.glb', import.meta.url));
const checker = fileURLToPath(new URL('./check-contract.mjs', import.meta.url));

function checkMutated(mutate) {
  const json = glbJson(shipped);
  mutate(json);
  const source = JSON.stringify(json);
  const chunk = Buffer.from(source.padEnd(Math.ceil(Buffer.byteLength(source) / 4) * 4));
  const head = Buffer.from(shipped.subarray(0, 20));
  const bin = shipped.subarray(20 + shipped.readUInt32LE(12));
  head.writeUInt32LE(head.length + chunk.length + bin.length, 8);
  head.writeUInt32LE(chunk.length, 12);
  const dir = mkdtempSync(join(tmpdir(), 'taxi-contract-'));
  const path = join(dir, 'mutation.glb');
  try {
    writeFileSync(path, Buffer.concat([head, chunk, bin]));
    return spawnSync(process.execPath, [checker, '--glb', path], { encoding: 'utf8' });
  } finally {
    rmSync(path, { force: true });
    rmdirSync(dir);
  }
}

test('rejects a disconnected wheel spin pivot even at the correct world position', () => {
  const result = checkMutated(json => {
    const spin = json.nodes.findIndex(n => n.name === 'wheel_fl_spin');
    const axle = json.nodes.find(n => n.name === 'wheel_fl_axle');
    axle.children = axle.children.filter(i => i !== spin);
    json.nodes[spin].translation = [-0.741, 0.33, -1.35];
    json.scenes[json.scene].nodes.push(spin);
  });
  assert.equal(result.status, 1, result.stdout);
  assert.match(result.stderr, /wheel_fl_spin.*parent/);
});

test('rejects an axle scale that moves the wheel geometry off its authored centre', () => {
  const result = checkMutated(json => {
    json.nodes.find(n => n.name === 'wheel_fl_axle').scale = [1.5, 1, 1];
  });
  assert.equal(result.status, 1, result.stdout);
  assert.match(result.stderr, /wheel_fl_axle.*scale/);
});
