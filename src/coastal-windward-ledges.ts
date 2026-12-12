import { Color, type Vector3 } from 'three';
import { coastalInlandBankSampler } from './coastal-bank-sample.ts';

const STATIONS=[2970,3062,3310,3446,3652,3760,4035,4142,4265,4494,4599];
const OUTLINE=[0,2,4,5,3,1] as const;
const TOP=[[6,8,7],[7,8,9],[8,10,9],[9,10,11]] as const;
const STONE=['#676558','#766e5f','#6d6858','#81725f','#716c5a','#786b57'].map(hex=>new Color(hex));
const SHADE=['#625a4b','#6d6150','#615d4d'].map(hex=>new Color(hex));
const HOST_BANK=new Color('#747461');

interface LedgeParts {
  points:number[]; indices:number[]; colors:number[]; relief:number[]; stations:number[];
  feet:{station:number;across:number;embed:number}[];
}

/** Truncated sedimentary shelves run along the face rather than jutting out
 * as isolated boulders. Tapered ends and embedded feet tie them into the bank. */
export function coastalWindwardLedges(start:number,end:number,rows:number,base:ArrayLike<number>):LedgeParts{
  const parts:LedgeParts={points:[],indices:[],colors:[],relief:[],stations:[],feet:[]};
  const sample=coastalInlandBankSampler(start,end,rows,base);
  for(const station of STATIONS){
    if(station-start<18||end-station<18)continue;
    parts.stations.push(station);
    for(let band=0;band<3;band++){
      const center=19.95+band*8.42+.34*Math.sin(station*.117+band*3.7);
      const across=2.28+band*.36, longitudinal=9.2+band*.76+1.32*Math.sin(station*.059+band);
      const z=station-3.7+band*3.5, embed=-.38-.05*band;
      const nodes:Vector3[]=[], crest:Vector3[]=[];
      for(let row=0;row<3;row++){
        const at=z+(row-1)*longitudinal, end=row===1?1:(row===0?.48:.72);
        const drift=.42*Math.sin(station*.073+band*1.35+row*2.4)+(row-1)*.45;
        const throat=1.24+.33*band+.47*(1+Math.sin(station*.083+band*2.9+row*.87));
        for(let side=0;side<2;side++){
          const rear=side===1, lat=center+(rear?1:-1)*across*end+drift,
            fault=at+(rear?(row-1)*1.14+.53:0);
          parts.feet.push({station:fault,across:lat,embed});
          nodes.push(sample(fault,lat,embed));
          const height=row===1?throat*(rear?.24:.88):(rear?-.12:.29+.19*Math.sin(station*.087+band+row));
          crest.push(sample(fault+(row-1)*-.34,lat+(rear?-.36:.51),height));
        }
      }
      nodes.push(...crest);
      const toneOffset=Math.round(station/120)+band;
      const emit=(a:number,b:number,c:number,paint:Color)=>{
        for(const i of [a,b,c]){
          const p=nodes[i]!;
          parts.indices.push(parts.points.length/3);
          parts.points.push(p.x,p.y,p.z);
          const centerCrest=i===8||i===9, crestPoint=i>=6;
          const mix=centerCrest?.12:crestPoint?.39:.71;
          parts.colors.push(paint.r+(HOST_BANK.r-paint.r)*mix,paint.g+(HOST_BANK.g-paint.g)*mix,
            paint.b+(HOST_BANK.b-paint.b)*mix);
          parts.relief.push(centerCrest?-.72:crestPoint?-.46:-.34);
        }
      };
      for(const [face,[a,b,c]] of TOP.entries()){
        emit(a,b,c,STONE[(toneOffset+face)%STONE.length]!);
        emit(a-6,c-6,b-6,SHADE[0]!);
      }
      for(let i=0;i<OUTLINE.length;i++){
        const a=OUTLINE[i]!, b=OUTLINE[(i+1)%OUTLINE.length]!;
        const paint=SHADE[(toneOffset+(i===0||i===5?1:0))%SHADE.length]!;
        emit(b+6,a+6,a,paint);
        emit(b+6,a,b,paint);
      }
    }
  }
  return parts;
}
