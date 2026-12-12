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

export function parseAtlasOrbitAngle(text, fixed, camera) {
  if (text === undefined) return 0;
  if (!fixed || camera !== 'chase') throw Error('Orbit angle requires a fixed chase pose');
  if (!/^-?\d+(?:\.\d+)?$/.test(text) || Math.abs(Number(text))>180) {
    throw Error('ATLAS_FIXED_ORBIT_DEG requires an angle from -180 to 180');
  }
  return Number(text);
}
