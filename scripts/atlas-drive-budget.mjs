// Nearest-rank statistics over actual sampled game frames (not CPU or GPU time).
const KEYS=['drawCalls','triangles','textures','geometries'];
export function summariseAtlasDriveBudget(rows) {
  if(!rows.length)throw Error('Cannot summarise an empty drive budget');
  if(rows.some(row=>!Number.isFinite(row.metres)||row.metres<0||
      KEYS.some(key=>!Number.isInteger(row[key])||row[key]<0||(!row[key]&&(key==='drawCalls'||key==='triangles')))))
    throw Error('Drive budget contains invalid counters');
  const stats={sampled:rows.length};
  for(const key of KEYS){
    const values=rows.map(row=>row[key]).sort((a,b)=>a-b);
    const rank=p=>values[Math.ceil(p*values.length)-1];
    const peak=values.at(-1),at=rows.find(row=>row[key]===peak).metres;
    stats[key]={p50:rank(.5),p95:rank(.95),peak,peakMetres:at};
  }
  return stats;
}
