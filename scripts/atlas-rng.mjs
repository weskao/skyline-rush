export function parseAtlasRngSeed(raw) {
  if (raw === undefined) return null;
  if (!/^\d{1,10}$/.test(raw) || Number(raw) > 0xffffffff)
    throw Error('ATLAS_RNG_SEED requires an unsigned 32-bit decimal integer');
  return Number(raw);
}

// Playwright serializes this initializer into a disposable QA page.
export function seedAtlasPageRng(seed) {
  let state = seed;
  Math.random = () => {
    state = (Math.imul(state,1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
