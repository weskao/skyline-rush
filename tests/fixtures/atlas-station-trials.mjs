/** Optional QA evidence. No effect on station selection or acceptance. */
export function atlasStationTrials(enabled) {
  const trials=[];
  return {
    record(trial){if(enabled)trials.push(structuredClone(trial));},
    finish(result){return enabled?{...result,trials}:result;},
  };
}
