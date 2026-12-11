// A cold pass warms caches; compare the next two passes at identical stations.
const ROUNDS = 3;

export function atlasReentryVisits(tracks) {
  if (new Set(tracks).size < 2 || new Set(tracks).size !== tracks.length) {
    throw Error('Choose at least two different tracks, without duplicates, for re-entry');
  }
  return Array.from({length: ROUNDS}, (_,round)=>tracks.map(id=>({id,round}))).flat();
}

export function usableAtlasBudgetRow(row) {
  const mountMatches = row.quality === 'low'
    ? row.mounted === false && row.inFrustum === false
    : row.mounted === true && row.inFrustum === true;
  const {drawCalls,geometries,textures} = row.load ?? {};
  return mountMatches && row.glError === 0 && Number.isFinite(row.metres) &&
    Number.isInteger(drawCalls) && drawCalls > 0 &&
    [geometries,textures].every(value=>Number.isInteger(value) && value>=0);
}

export function finishAtlasReentry(rows) {
  const plan = atlasReentryVisits(rows.filter(row=>row.round===0).map(row=>row.id));
  if (rows.length!==plan.length || rows.some((row,i)=>row.id!==plan[i].id || row.round!==plan[i].round)) {
    throw Error('An incomplete re-entry sequence cannot be compared');
  }
  const width = plan.length / ROUNDS;
  return rows.slice(-width).map((row,i)=>{
    const before=rows[width+i];
    const matched=before.metres===row.metres && before.quality===row.quality &&
      usableAtlasBudgetRow(before) && usableAtlasBudgetRow(row);
    return {id:row.id, previousMetres:before.metres, metres:row.metres,
      geometryDelta:matched?row.load.geometries-before.load.geometries:null,
      textureDelta:matched?row.load.textures-before.load.textures:null};
  });
}
