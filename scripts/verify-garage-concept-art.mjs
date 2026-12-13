// Recompute the Garage concept package evidence from bytes: hashes, image
// headers, master PNGs, preview links and icon-inventory source paths.
// Usage: node scripts/verify-garage-concept-art.mjs  (exit 1 on any problem)
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PACKAGE = 'docs/designs/motorsport-ui-overhaul/concept-art/garage-brand-consistent-overhaul';
const PREVIEW = 'docs/designs/motorsport-ui-overhaul/visual-overhaul-preview.html';

/** Read format and pixel size from PNG IHDR or WebP VP8/VP8L/VP8X headers. */
export function imageHeader(bytes) {
  if (bytes.length >= 24 && bytes.readUInt32BE(0) === 0x89504e47 && bytes.toString('latin1', 12, 16) === 'IHDR')
    return { format: 'PNG', width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  if (bytes.length < 30 || bytes.toString('latin1', 0, 4) !== 'RIFF' || bytes.toString('latin1', 8, 12) !== 'WEBP') return null;
  const chunk = bytes.toString('latin1', 12, 16);
  if (chunk === 'VP8X') return { format: 'WebP', width: bytes.readUIntLE(24, 3) + 1, height: bytes.readUIntLE(27, 3) + 1 };
  if (chunk === 'VP8L' && bytes[20] === 0x2f) {
    const bits = bytes.readUInt32LE(21);
    return { format: 'WebP', width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  if (chunk === 'VP8 ' && bytes.readUIntBE(23, 3) === 0x9d012a)
    return { format: 'WebP', width: bytes.readUInt16LE(26) & 0x3fff, height: bytes.readUInt16LE(28) & 0x3fff };
  return null;
}

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const walk = dir => readdirSync(dir).flatMap(name => {
  const path = join(dir, name);
  return statSync(path).isDirectory() ? walk(path) : [path];
});

export function verifyGarageConceptArt(root = ROOT) {
  const read = path => readFileSync(join(root, path));
  const manifest = JSON.parse(read(`${PACKAGE}/manifest.json`));
  const inventory = JSON.parse(read(`${PACKAGE}/icon-inventory.json`));
  const preview = read(PREVIEW).toString('utf8');
  const problems = [];
  let webpVerified = 0;
  let mastersVerified = 0;
  const check = (path, expectedSha, expectedSize, label) => {
    if (!existsSync(join(root, path))) return problems.push(`${label} missing: ${path}`), false;
    const bytes = read(path);
    const header = imageHeader(bytes);
    if (!header) return problems.push(`${label} not a PNG/WebP: ${path}`), false;
    if (expectedSha && sha256(bytes) !== expectedSha) return problems.push(`${label} sha256 mismatch: ${path}`), false;
    if (expectedSize && (header.width !== expectedSize[0] || header.height !== expectedSize[1]))
      return problems.push(`${label} ${header.width}×${header.height} ≠ ${expectedSize.join('×')}: ${path}`), false;
    return header;
  };
  for (const entry of manifest.entries) {
    const header = check(entry.path, entry.sha256, entry.dimensionsPx, 'WebP');
    if (header && header.format !== 'WebP') problems.push(`expected WebP: ${entry.path}`);
    else if (header) webpVerified += 1;
    if (check(entry.masterPath, entry.masterSha256, null, 'master')) mastersVerified += 1;
  }
  const listed = new Set(manifest.entries.map(entry => entry.path));
  const packaged = walk(join(root, PACKAGE)).map(path => relative(root, path).split('\\').join('/')).filter(path => path.endsWith('.webp'));
  const unlisted = packaged.filter(path => !listed.has(path));
  const unlinked = [...listed].filter(path => !preview.includes(path.slice('docs/designs/motorsport-ui-overhaul/'.length)));
  const iconPathProblems = [];
  for (const item of inventory.items) {
    if (!item.sourcePath) continue;
    const header = existsSync(join(root, item.sourcePath)) ? imageHeader(read(item.sourcePath)) : null;
    if (!header) iconPathProblems.push(`missing or unreadable: ${item.sourcePath}`);
    else if (item.sourcePx && item.sourcePath.endsWith('.webp') && (header.width !== item.sourcePx[0] || header.height !== item.sourcePx[1]))
      iconPathProblems.push(`${item.semanticId} ${header.width}×${header.height} ≠ ${item.sourcePx.join('×')}`);
  }
  const supplements = manifest.entries.filter(entry => entry.supplement);
  return {
    entries: manifest.entries.length,
    baseline: manifest.entries.length - supplements.length,
    supplement: supplements.length,
    supplementHinge: supplements[0]?.hingeDirection ?? null,
    webpVerified, mastersVerified, problems, unlisted, unlinked,
    iconMissing: inventory.items.filter(item => item.classification === 'MISSING').length,
    iconPathProblems,
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const report = verifyGarageConceptArt();
  console.log(JSON.stringify(report, null, 2));
  const failed = report.problems.length + report.unlisted.length + report.unlinked.length + report.iconPathProblems.length;
  process.exitCode = failed ? 1 : 0;
}
