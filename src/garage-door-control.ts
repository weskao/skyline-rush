import { hasDoors } from './car-catalog.ts';
/** Keep a Home landing preview mounted long enough to see the door close. */
export function createGarageDoorControl(onRelease:()=>void,
  later:(fn:()=>void)=>unknown = fn=>setTimeout(fn,1050),
  cancel:(job:unknown)=>void = job=>clearTimeout(job as ReturnType<typeof setTimeout>),
){
  let car:string|undefined,allowed=false,open=false,homeStage=false,release:unknown;
  const cancelRelease=()=>{ if(release!==undefined)cancel(release);release=undefined; };
  const reset=()=>{cancelRelease();open=false;homeStage=false;};
  return {
    get open(){return open;},
    get homeStage(){return homeStage;},
    reset,
    enterHome(){if(open)homeStage=true;},
    sync(nextCar:string,ground:boolean) {
      if(car!==nextCar||!ground)reset();
      car=nextCar;allowed=ground&&hasDoors(nextCar);
    },
    toggle(home:boolean):boolean {
      if(!allowed)return false;
      cancelRelease();
      open=!open;
      if(home && open)homeStage=true;
      if(!open&&homeStage)release=later(()=>{release=undefined;homeStage=false;onRelease();});
      return true;
    },
  };
}
