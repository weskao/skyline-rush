import assert from 'node:assert/strict';
import test from 'node:test';
import { MeshStandardMaterial } from 'three';
import { RACE_TRACKS } from '../src/race-tracks.ts';
import { setAtlasRoadSurface } from '../src/track-atlas-surface.ts';

const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Evaluate the shipped GLSL mask itself: one ice sector, one point across the road. */
function glazeOf(source) {
  const rag = source.match(/float glazeRag = ([^;]+);/)?.[1] ?? '0.';
  const span = source.match(/vec2 glazeSpan = ([^;]+);/)[1].replaceAll('vec2(station)', 'station');
  return new Function('smoothstep', 'sin', 'atlasUV', 'starts', 'ends', 'station',
    `const glazeRag = ${rag}; return ${span};`).bind(null, smoothstep, Math.sin);
}

test('Aurora black ice starts and ends in ragged frost, not in a ruled line across the lanes', () => {
  const material = new MeshStandardMaterial();
  try {
    setAtlasRoadSurface(material, 'aurora', 'high', -1, 7700);
    const shader = { uniforms: {}, vertexShader: '#include <uv_vertex>', fragmentShader: '#include <color_fragment>' };
    material.onBeforeCompile(shader, undefined);
    const glaze = glazeOf(shader.fragmentShader), across = Array.from({ length: 61 }, (_, i) => i / 60);
    for (const { from, to } of RACE_TRACKS.aurora.sections.filter(section => section.type === 'ice')) {
      for (const [edge, out] of [[from, -1], [to, 1]]) {
        const at = (x, metres) => glaze({ x }, from, to, edge + out * metres);
        const reach = across.map(x => { let m = 0; while (at(x, m) > .5) m += .1; return m; });
        assert.ok(Math.max(...reach) - Math.min(...reach) > 5, `edge at ${edge} m is ruled: ${Math.min(...reach)}-${Math.max(...reach)} m`);
        for (const x of across) {
          assert.ok(at(x, 0) > .99, `grip changes at ${edge} m, so the ice is fully drawn there`);
          assert.equal(at(x, 25), 0, `clear road 25 m outside ${edge} m`);
        }
      }
    }
  } finally { material.dispose(); }
});
