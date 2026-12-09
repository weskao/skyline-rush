// Explicit metres keep visual A/B cameras reproducible across scene revisions.
export function parseAtlasFixedMetres(text, label='ATLAS_FIXED_M') {
  if (text === undefined) return [];
  const input = text.split(',').map(part=>part.trim());
  const metres = input.map(Number);
  if (input.length>24 || input.some(part=>!/^\d+(?:\.\d+)?$/.test(part)) ||
      metres.some(n=>!Number.isFinite(n)||n>20000) || new Set(metres).size!==metres.length) {
    throw Error(`${label} requires up to 24 distinct metre positions from 0 to 20000`);
  }
  return metres;
}
