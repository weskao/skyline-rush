import { raceTrack } from './race-tracks.ts';
import { trackFrame, trackOverviewProjection } from './track-paths.ts';
import { sampleRoadSpan, spanPath } from './navigation-road-progress.ts';

export const SHORTCUT_DASH = '2 1.5';

const paths = new Map<string, readonly {id:string; d:string}[]>();
/** Classic flight corridors follow the authored lane, grade and bank; never draw a chord through a bend. */
export function classicMinimapShortcuts(id:string, nearby:boolean) {
  const key=id+':'+nearby;
  let result=paths.get(key);
  if(result)return result;
  const project=nearby?null:trackOverviewProjection(id,id==='spiral'?256:128).project;
  result=(raceTrack(id)?.sections ?? []).filter(s=>s.type==='shortcut').map(({from,to,x=0,altitude=0})=>{
    const at=(d:number)=>{
      const f=trackFrame(id,d);
      const px=f.point.x+f.right[0]*x+f.up[0]*altitude;
      const pz=f.point.z+f.right[2]*x+f.up[2]*altitude;
      if(!project)return {x:px,y:pz};
      const p=project({x:px,y:-pz});
      return {x:p.x*100,y:p.y*100};
    };
    const shortcutId=String(from);
    return {id:shortcutId,d:spanPath(sampleRoadSpan(at,from,to,shortcutId))};
  });
  paths.set(key,result);
  return result;
}
