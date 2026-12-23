import assert from 'node:assert/strict';
import test from 'node:test';
import { MeshStandardMaterial, ShaderLib } from 'three';
import { shadeSkyfallTurf } from '../src/courses/skyfall-island-turf.ts';

/** The fragment the turf material really compiles; its scalar pattern terms also read as JavaScript. */
function pattern(name) {
  const material = new MeshStandardMaterial({ vertexColors: true });
  shadeSkyfallTurf(material);
  const shader = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader };
  material.onBeforeCompile(shader, undefined);
  material.dispose();
  const code = shader.fragmentShader;
  const term = new RegExp(`float ${name} = (.*?)(?: \\* \\(1\\.0 - smoothstep\\((.*?)\\)\\))?;`).exec(code);
  assert.ok(term, `the turf has a ${name} term`);
  const helpers = [...code.matchAll(/^float (turf\w+)\((.*?)\) \{\n([\s\S]*?)\n\}/gm)].map(([, id, args, body]) =>
    `const ${id} = (${args.replaceAll('float ', '')}) => {${body.replaceAll('float ', 'let ')}};`).join('\n');
  const value = term[1].replace(/dot\(turf, vec2\((.*?), (.*?)\)\)/g, '(x * ($1) + y * ($2))');
  return { fade: term[2], code, at: new Function('x', 'y', `
    const { sin, floor } = Math, fract = v => v - Math.floor(v), mix = (a, b, t) => a + (b - a) * t;
    ${helpers}
    return ${value};`) };
}

/** Strongest repeat of the pattern at any shift between near and far metres: 1 is a perfect copy of itself. */
function repeat(at, near, far) {
  const step = near / 5, cells = 44, field = (dx, dy) => Array.from({ length: cells * cells },
    (_, i) => at(700 + (i % cells) * step + dx, -900 + Math.floor(i / cells) * step + dy));
  const centred = v => { const mean = v.reduce((a, b) => a + b) / v.length; return v.map(a => a - mean); };
  const base = centred(field(0, 0)), power = v => Math.sqrt(v.reduce((a, b) => a + b * b, 0));
  let strongest = 0;
  for (let ring = near; ring <= far; ring += near / 8) for (let turn = 0; turn < 24; turn++) {
    const angle = turn / 24 * Math.PI, moved = centred(field(ring * Math.cos(angle), ring * Math.sin(angle)));
    strongest = Math.max(strongest, base.reduce((sum, a, i) => sum + a * moved[i], 0) / power(base) / power(moved));
  }
  return strongest;
}

test('the grass on the islands never repeats in evenly spaced stripes', () => {
  for (const [name, near, far] of [['tuft', 4, 9], ['clump', 18, 36], ['meadow', 75, 150]]) {
    const { at } = pattern(name), strongest = repeat(at, near, far);
    assert.ok(strongest < .6, `${name} repeats itself at ${near}-${far} m (${strongest.toFixed(2)})`);
  }
});

test('the grass pattern stands still and fades before it can shimmer', () => {
  for (const name of ['tuft', 'clump']) assert.match(pattern(name).fade ?? '', /footprint$/, `${name} is filtered by its footprint`);
  const { code } = pattern('tuft');
  const own = code.slice(code.indexOf('vec2 turf ='), code.indexOf('vSkyfallTurf.z);'));
  assert.doesNotMatch(own, /texture|time/i);
});
