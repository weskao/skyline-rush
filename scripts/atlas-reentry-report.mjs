// A cold pass warms caches; compare the next two passes at identical stations.
const ROUNDS = 3;

export function atlasReentryVisits(tracks) {
  if (new Set(tracks).size < 2 || new Set(tracks).size !== tracks.length) {
    throw Error('Choose at least two different tracks, without duplicates, for re-entry');
  }
  return Array.from({length: ROUNDS}, (_,round)=>tracks.map(id=>({id,round}))).flat();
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
      before.mounted && row.mounted && before.inFrustum && row.inFrustum &&
      !before.glError && !row.glError;
    return {id:row.id, previousMetres:before.metres, metres:row.metres,
      geometryDelta:matched?row.load.geometries-before.load.geometries:null,
      textureDelta:matched?row.load.textures-before.load.textures:null};
  });
}
