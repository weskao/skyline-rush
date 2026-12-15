import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const shader = readFileSync(new URL('../src/coast-sea.ts', import.meta.url), 'utf8');
const previous = 'pow(max(0.,1.-dot(n,v)),5.)';
const bounded = 'pow(max(0.,1.-clamp(dot(n,v),0.,1.)),5.)';
const weight = (cos, fade, fixed) =>
  (.02+.98*Math.max(0,1-(fixed?Math.min(1,Math.max(0,cos)):cos))**5)*(1-.4*fade);
const blend = (a,b,w)=>a.map((v,i)=>v*(1-w)+b[i]*w);

test('Coast sea bounds the Schlick facing term before taking its fifth power', () => {
  assert.ok(shader.includes(bounded), 'clamp the facing dot, not only the lower end of the pow base');
  assert.ok(!shader.includes(previous));
  assert.equal((shader.match(new RegExp('clamp\\(dot\\(n,v\\),0\\.,1\\.\\)', 'g'))??[]).length,1);
});

test('bounded water blends remain convex and front-facing reflection is unchanged', () => {
  const teal=[.027,.51,.37], blueSky=[.22,.29,.52];
  const w0=weight(-.30,0,false), old=blend(teal,blueSky,w0);
  assert.ok(w0>1 && old[1]<0 && old[0]>0 && old[2]>0,
    'old grazing extrapolation subtracts the stronger green sunlit base');
  for(let i=0;i<=1000;i++){
    const cosine= i/500 - 1;
    for(const fade of [0,.25,.5,1]){
      const w=weight(cosine,fade,true), out=blend(teal,blueSky,w);
      assert.ok(w>=0&&w<=1);
      for(let k=0;k<3;k++)assert.ok(out[k]>=Math.min(teal[k],blueSky[k])-Number.EPSILON&&out[k]<=Math.max(teal[k],blueSky[k])+Number.EPSILON);
      if(cosine>=0)assert.equal(w,weight(cosine,fade,false));
    }
  }
  assert.equal(weight(-1,0,true),1);
  assert.equal(weight(1,1,true),.012);
  assert.equal(weight(1+Number.EPSILON,0,true),weight(1,0,true));
  assert.equal(weight(-Number.EPSILON,0,true),weight(0,0,true));
});
