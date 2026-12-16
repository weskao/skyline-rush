#!/usr/bin/env node
// Compares two folders of `make garage-perf` results (A, then B): per-profile medians and the B minus A change.
// Usage: node scripts/garage-perf-compare.mjs <A folder> <B folder> [A label] [B label]
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const METRICS = [
  ['rounds', 'Rounds'],
  ['frames', 'Frames'],
  ['frameP95Ms', 'Frame p95 (ms)'],
  ['longTasks', 'Long tasks'],
  ['totalBlockingMs', 'Total blocking (ms)'],
  ['longestTaskMs', 'Longest task (ms)'],
  ['heapAfterMB', 'JS heap after GC (MB)'],
  ['heapGrowthMB', 'Heap growth (MB)'],
];

function median(values) {
  const sorted = values.filter(value => typeof value === 'number').sort((a, b) => a - b);
  if (!sorted.length) return null;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** Every `garage-interaction-perf-*.json` at or below `folder`. */
export function readRuns(folder) {
  return readdirSync(folder, { recursive: true })
    .filter(path => /(^|[\\/])garage-interaction-perf-[^\\/]*\.json$/.test(path))
    .map(path => JSON.parse(readFileSync(join(folder, path), 'utf8')));
}

export function medianRuns(runs) {
  const byProfile = Object.groupBy(runs, run => run.profile);
  return Object.fromEntries(Object.entries(byProfile).map(([profile, list]) => [profile, {
    rounds: list.length,
    ...Object.fromEntries(METRICS.slice(1).map(([key]) => [key, median(list.map(run => run[key]))])),
  }]));
}

const show = value => value === null || value === undefined ? '–' : String(Number(value.toFixed(1)));
const change = (a, b) => {
  if (typeof a !== 'number' || typeof b !== 'number') return '–';
  const delta = Number((b - a).toFixed(1));
  return delta > 0 ? `+${delta}` : String(delta);
};

export function compareTable(a, b, [labelA, labelB] = ['A', 'B']) {
  const rows = [`| Profile | Metric | ${labelA} | ${labelB} | Change |`, '| --- | --- | --- | --- | --- |'];
  for (const profile of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) {
    for (const [key, label] of METRICS) {
      rows.push(`| ${profile} | ${label} | ${show(a[profile]?.[key])} | ${show(b[profile]?.[key])} | ${change(a[profile]?.[key], b[profile]?.[key])} |`);
    }
  }
  return rows.join('\n');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [folderA, folderB, labelA = folderA, labelB = folderB] = process.argv.slice(2);
  if (!folderA || !folderB) {
    console.error('usage: node scripts/garage-perf-compare.mjs <A folder> <B folder> [A label] [B label]');
    process.exit(2);
  }
  const runsA = readRuns(folderA), runsB = readRuns(folderB);
  for (const [folder, runs] of [[folderA, runsA], [folderB, runsB]]) {
    if (!runs.length) { console.error(`no garage-interaction-perf-*.json under ${folder}`); process.exit(1); }
  }
  console.log(compareTable(medianRuns(runsA), medianRuns(runsB), [labelA, labelB]));
}
