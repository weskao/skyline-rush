import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene, ShaderLib } from 'three';
import { createCircuitScene } from '../src/circuit-scene.ts';
import { CIRCUIT_RADIUS } from '../src/circuit-track.ts';

const compile = (material) => {
  const shader = { uniforms:{}, vertexShader:ShaderLib.basic.vertexShader, fragmentShader:ShaderLib.basic.fragmentShader };
  material.onBeforeCompile(shader);
  return shader;
};
test('Harbor shore wave phase holds in reduced motion, resumes without a jump, and leaves Low stock', () => {
  const scene = new Scene(), harbor = createCircuitScene(scene);
  try {
    harbor.update(980, 'high', 29);
    const sea = scene.getObjectByName('Harbor rocky waterfront sea');
    const geometry = sea.geometry, color = geometry.getAttribute('color');
    const high = compile(sea.material);
    const clock = high.uniforms.harborSurfTime;
    assert.ok(clock, 'native existing opaque sea must have a working surf clock');
    assert.match(high.fragmentShader, /vHarborShore/);
    assert.equal(sea.material.transparent,false);
    const edge = geometry.getAttribute('harborShoreOffset');
    assert.equal(edge.count, geometry.getAttribute('position').count);
    assert.ok(edge.array[0] < 0 && edge.array.at(-1) > 3000);
    const start = clock.value;
    harbor.update(980,'high',32);
    assert.equal(clock.value,start+3);
    harbor.update(980,'medium',35,true);
    assert.equal(clock.value,start+3, 'the visible authored phase does not jump on entry to reduced motion');
    harbor.update(980,'medium',42,true);
    assert.equal(clock.value,start+3);
    harbor.update(980,'medium',42,false);
    assert.equal(clock.value,start+3);
    harbor.update(980,'medium',45,false);
    assert.equal(clock.value,start+6);
    harbor.update(980,'low',50);
    assert.equal(compile(sea.material).uniforms.harborSurfTime,undefined);
    assert.equal(sea.geometry,geometry);
    assert.equal(sea.geometry.getAttribute('color'),color);
  } finally { harbor.dispose(); }
});

/** Runs the sea's injected GLSL in JS: how far (0..1) one spot of water is tinted toward foam. */
function foamField(source) {
  const js = glsl => glsl.replace(/dot\(vHarborSea,vec2\(([^,]+),([^)]+)\)\)/g, '(x*($1)+z*($2))')
    .replaceAll('vHarborSea.x', 'x').replaceAll('vHarborSea.y', 'z').replaceAll('fwidth(vHarborShore)', 'pixel')
    .replaceAll('vHarborShore', 'offset').replaceAll('harborSurfTime', 'time').replace(/\bfloat (\w+)=/g, 'let $1=');
  const helpers = [...source.matchAll(/float (harbor\w+)\(([^)]*)\)\{([^}]*)\}/g)]
    .map(([, name, args, body]) => `function ${name}(${args.replaceAll('float ', '')}){${js(body)}}`);
  const block = source.split('#include <color_fragment>')[1].split('#include')[0]
    .replace(/diffuseColor\.rgb=mix\(diffuseColor\.rgb,vec3\([^)]*\),(.*)\);/, 'return $1;');
  assert.match(block, /return /, 'the sea still mixes its colour toward foam');
  return new Function(`const {sin,max,min,floor}=Math,fract=v=>v-floor(v),mix=(a,b,t)=>a+(b-a)*t,
    smoothstep=(a,b,v)=>{const t=min(1,max(0,(v-a)/(b-a)));return t*t*(3-2*t);};
    ${helpers.join('')}return (x,z,offset,time,pixel)=>{${js(block)}}`)();
}

test('Harbor surf reads as broken white water that rolls onto the rocks', () => {
  const scene = new Scene(), harbor = createCircuitScene(scene);
  try {
    harbor.update(1466, 'high', 29);
    const foam = foamField(compile(scene.getObjectByName('Harbor rocky waterfront sea').material).fragmentShader);
    // `along` is a circuit station beside the second rocky shore, `off` metres from the waterline.
    const at = (along, off, time, pixel = .05) => {
      const angle = Math.PI - along / CIRCUIT_RADIUS, r = CIRCUIT_RADIUS + 25.5 + off;
      return foam(CIRCUIT_RADIUS + Math.cos(angle) * r, -Math.sin(angle) * r, off, time, pixel);
    };
    const FROM = 1380, TO = 1670;
    for (const time of [0, 32, 40]) {
      const share = (near, far, level) => {
        let hit = 0, n = 0;
        for (let along = FROM; along <= TO; along += .7) for (let off = near; off <= far; off += .5) { n++; hit += at(along, off, time) >= level; }
        return hit / n;
      };
      // The gaps between the boulders show the wash; the chase camera sees the breakers over their tops.
      const wash = share(0, 3, .4), breakers = share(8, 26, .4), open = share(48, 115, .15);
      assert.ok(wash > .25 && wash < .75, `wash covers ${wash.toFixed(3)} at ${time} s`);
      assert.ok(breakers > .08 && breakers < .35, `breakers cover ${breakers.toFixed(3)} at ${time} s`);
      assert.equal(open, 0, 'open water keeps only its faint glint');
      // Never a painted strip: every foam line is broken along the shore.
      for (const off of [1.5, 6, 12, 18, 24]) {
        let run = 0, longest = 0;
        for (let along = FROM; along <= TO; along += .2) longest = Math.max(longest, run = at(along, off, time) >= .3 ? run + .2 : 0);
        assert.ok(longest < 30, `one unbroken ${longest.toFixed(1)} m line ${off} m off at ${time} s`);
      }
    }
    // Crests travel toward the shore, and no spot blinks between two 60 Hz frames.
    let ashore = 0, away = 0, step = 0;
    for (let along = FROM; along <= TO; along += 1.3) for (let off = 8; off < 24; off += .7) {
      const now = at(along, off, 32);
      ashore += Math.abs(at(along, off - .4, 32.25) - now);
      away += Math.abs(at(along, off + .4, 32.25) - now);
      step = Math.max(step, Math.abs(at(along, off, 32 + 1 / 60) - now));
    }
    assert.ok(ashore < .6 * away, `crest error ashore ${ashore.toFixed(1)}, away ${away.toFixed(1)}`);
    assert.ok(step < .05, `largest change in one frame ${step.toFixed(3)}`);
    // Far water spans metres per pixel: thin lines would shimmer there, so an even, still tone replaces them.
    let low = 1, high = 0;
    for (const time of [32, 34]) for (let along = FROM; along <= TO; along += 1.3) {
      const v = at(along, 3, time, 14); low = Math.min(low, v); high = Math.max(high, v);
    }
    assert.ok(high - low < .02 && low > .15 && high < .4, `distant shoreline tone ${low.toFixed(3)}..${high.toFixed(3)}`);
  } finally { harbor.dispose(); }
});
