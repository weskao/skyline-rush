import { TOKYO_SHORTCUTS, tokyoShortcutFrame } from './tokyo-shortcuts.ts';

/** The neon asphalt textures have separate material/cache slots; Tokyo owns the tour slot. */
export function usesTokyoBPool(id: string, key: string): boolean {
  return id === 'neon-asphalt' && /^neon-asphalt:(?:medium|high|ultra):tour$/.test(key);
}

const VIA_B = TOKYO_SHORTCUTS[1], UV_METRES = 24;
// The viaduct generator puts lamps at each third segment, between i-.50 and i-.44.
// Let the short repeated pools sit just inside the actual left and right lamp pair.
// Route sampling and GLSL source are lazy and shared by Tokyo's wet tiers only.
type LampPair = { s: number; x: number; z: number; rx: number; rz: number };
let cached: { pairs: LampPair[]; west: number; north: number; east: number; south: number } | undefined;
function poolLayout() {
  if (cached) return cached;
  const pairs = [90, 93, 96, 99].map(i => {
    const s = VIA_B.from + (i - .47) * (VIA_B.to - VIA_B.from) / 144;
    const { point, right } = tokyoShortcutFrame(VIA_B, s);
    return { s, x: point.x, z: point.z, rx: right[0], rz: right[2] };
  });
  const [x0,z0,x1,z1] = pairs.reduce(([w,n,e,s], p) =>
    [Math.min(w,p.x),Math.min(n,p.z),Math.max(e,p.x),Math.max(s,p.z)] as const,
    [Infinity,Infinity,-Infinity,-Infinity] as readonly [number,number,number,number]);
  return cached = { pairs, west:x0-6, north:z0-6, east:x1+6, south:z1+6 };
}
export const tokyoBPoolPairs = (): readonly LampPair[] => poolLayout().pairs;
const fixed=(v:number)=>v.toFixed(6);
const smooth=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};

/** CPU mirror of the finite shader support, for evidence and leakage regression. */
export function tokyoBPoolAtUV(u: number, v: number, wet: number) {
  if (!(wet > .05 && u < -2)) return 0;
  const {pairs,west,north,east,south}=poolLayout();
  const x=u*UV_METRES,z=-v*UV_METRES;
  if (x<west||x>east||z<north||z>south) return 0;
  let local=0;
  for (const p of pairs) {
    const dx=x-p.x,dz=z-p.z, across=Math.abs(dx*p.rx+dz*p.rz), along=Math.abs(dx*p.rz-dz*p.rx);
    local=Math.max(local,smooth(2.25,3.75,across)*(1-smooth(4.18,4.45,across))*(1-smooth(.35,2.8,along)));
  }
  return local;
}

let opaque: string | undefined;
export function tokyoBPoolOpaque() {
  if (opaque) return opaque;
  const {pairs,west,north,east,south}=poolLayout();
  return opaque = `
if (wetness > .05 && tokyoBDeckUv.x < -2.) {
  // Main-road u is normalized [0,1]. Only the actual B world-space label
  // crosses this small lamp rectangle; the distant A deck shares the material.
  vec2 xz = tokyoBDeckUv * vec2(${fixed(UV_METRES)},-${fixed(UV_METRES)});
  if (all(greaterThanEqual(xz, vec2(${fixed(west)},${fixed(north)}))) &&
      all(lessThanEqual(xz, vec2(${fixed(east)},${fixed(south)})))) {
    float spill=0.;
    ${pairs.map(p=>`{
      vec2 d=xz-vec2(${fixed(p.x)},${fixed(p.z)});
      float x=abs(dot(d,vec2(${fixed(p.rx)},${fixed(p.rz)})));
      float s=abs(dot(d,vec2(${fixed(p.rz)},${fixed(-p.rx)})));
      spill=max(spill,smoothstep(2.25,3.75,x)*(1.-smoothstep(4.18,4.45,x))*(1.-smoothstep(.35,2.8,s)));
    }`).join('\n    ')}
    vec3 tokyoBDeckWarm = vec3(.100,.048,.017);
    outgoingLight += tokyoBDeckWarm * spill * wetness * (.66 + .34 * puddle);
  }
}
`;
}
