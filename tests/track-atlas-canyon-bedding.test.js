import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { MeshStandardMaterial } from 'three';
import { applyCanyonLithicPatina, applyCanyonRockPatina, setCanyonRoadsidePatina } from '../src/canyon-rock-patina.ts';

const patina = apply => {
  const material = new MeshStandardMaterial();
  apply(material);
  const shader = { uniforms:{}, vertexShader:'', fragmentShader:'#include <common>\n#include <color_fragment>' };
  material.onBeforeCompile(shader);
  material.dispose();
  return shader.fragmentShader;
};
const near = {
  escarpment: patina(m=>applyCanyonLithicPatina(m,{value:1})),
  ledges: patina(m=>setCanyonRoadsidePatina([{material:m}],{value:1},true,false)),
  ravine: patina(m=>applyCanyonRockPatina(m,{value:1},true)),
};

/** Run one float from the shipped GLSL, with everything it is built from, at a world position. */
function shaderFloat(source, name) {
  const lines = new Map();
  const need = key => {
    const expression = source.match(new RegExp(`float ${key}\\s*=\\s*([^;]+);`))?.[1];
    if (!expression || lines.has(key)) return;
    for (const [word] of expression.matchAll(/[A-Za-z_]\w*/g)) if (word !== key) need(word);
    lines.set(key, `const ${key} = ${expression};`);
  };
  need(name);
  return new Function('p', `const {sin}=Math, vec3=(...v)=>v, dot=(a,v)=>a.x*v[0]+a.y*v[1]+a.z*v[2];
    ${[...lines.values()].join('\n')} return ${name};`);
}

// Near rock spans both sides of the crossing, from the ravine floor to the cliff tops.
const samples = Array.from({length:4000},(_,i)=>({x:(i*37.17)%400-200, y:(i*11.31)%70-28, z:-((i*53.77)%9000)}));
const slope = (f, p, axis) => (f({...p,[axis]:p[axis]+.01})-f({...p,[axis]:p[axis]-.01}))/.02;

test('near Canyon beds lie close to level and never fold back over themselves',()=>{
  for (const [name,source] of Object.entries(near)) {
    const phase = shaderFloat(source,'phase');
    const rise = Math.min(...samples.map(p=>slope(phase,p,'y')));
    assert.ok(rise>0,`${name}: a bed folds over itself (${rise.toFixed(2)} rad/m)`);
    const dip = Math.max(...samples.map(p=>Math.hypot(slope(phase,p,'x'),slope(phase,p,'z'))/slope(phase,p,'y')));
    assert.ok(dip<.08,`${name}: beds dip ${dip.toFixed(2)} m per metre`);
  }
});

test('near Canyon beds keep an uneven thickness',()=>{
  for (const [name,source] of Object.entries(near)) {
    const phase = shaderFloat(source,'phase'), tops=[];
    for (let y=-28;y<42;y+=.02) if (Math.floor(phase({x:40,y:y+.02,z:-3700})/(2*Math.PI))>Math.floor(phase({x:40,y,z:-3700})/(2*Math.PI))) tops.push(y);
    const beds = tops.slice(1).map((y,i)=>y-tops[i]);
    assert.ok(beds.length>=10 && Math.max(...beds)>1.6*Math.min(...beds),`${name}: ${beds.map(b=>b.toFixed(1))}`);
  }
});

test('near Canyon grain is not a repeating dot lattice',()=>{
  // One step along both of the grain's wave directions: a plain product of the two repeats exactly.
  const a=[2.86,.93,-2.11], b=[.88,2.35,1.51], dot=(u,v)=>u.reduce((s,n,i)=>s+n*v[i],0);
  const aa=dot(a,a), ab=dot(a,b), bb=dot(b,b), k=2*Math.PI/(aa*bb-ab*ab);
  const step=a.map((n,i)=>k*((bb-ab)*n+(aa-ab)*b[i]));
  for (const [name,source] of Object.entries(near)) {
    const grit = shaderFloat(source,'canyonStoneGrit');
    const change = samples.reduce((s,p)=>s+Math.abs(grit(p)-grit({x:p.x+step[0],y:p.y+step[1],z:p.z+step[2]})),0)/samples.length;
    assert.ok(change>.2,`${name}: grain repeats (${change.toFixed(3)})`);
  }
});

test('the plain patina shared with Dune keeps its exact shader',()=>{
  const plain = patina(m=>applyCanyonRockPatina(m,{value:1}));
  assert.equal(createHash('sha256').update(plain).digest('hex').slice(0,16),'030716f273aaa472');
});
