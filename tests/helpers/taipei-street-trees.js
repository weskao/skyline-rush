/** `plan` with every street tree put back to the signal or shelter whose slot it took in `before` (same order and
 * length), so a test of another rule still compares every slot exactly. tests/track-atlas-taipei-street-trees.test.js
 * covers the trees themselves. */
export const withoutStreetTrees = (plan, before) => plan.map((item, i) =>
  item.kind === 'banyan' && ['traffic-light', 'bus-stop'].includes(before[i]?.kind) ? before[i] : item);
