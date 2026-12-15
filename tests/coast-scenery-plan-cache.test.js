import assert from 'node:assert/strict';
import * as nodeModule from 'node:module';
import { test } from 'node:test';
import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import { classicRoadRoute } from '../src/classic-road-routes.ts';

test('the Coast model layer only regenerates plans entering its active near/far windows', {
  skip: typeof nodeModule.registerHooks !== 'function' ? 'planner call instrumentation requires Node >=22.15' : false,
}, async () => {
  const url = new URL('../src/coast-scenery-glb.ts', import.meta.url);
  url.search = '?coast-plan-count';
  const hook = nodeModule.registerHooks({
    load(id, context, next) {
      const loaded = next(id, context);
      if (id !== url.href) return loaded;
      const source = typeof loaded.source === 'string' ? loaded.source : Buffer.from(loaded.source).toString();
      const keys = ['coastChunkPlan', 'coastFarPlan'];
      const instrumented = keys.reduce((text, name, index) => {
        const signature = new RegExp(`(export function ${name}\\(.*?\\): Placement\\[\\] \\{)`);
        assert.match(text, signature);
        return text.replace(signature, `$1 __qaCalls[${index}]++; `);
      }, source);
      return {...loaded, source: `export const __qaCalls=[0,0];\n${instrumented}`};
    },
  });
  try {
    const {COAST_PIECES, COAST_FAR_LOD, coastChunkWindow, coastFarWindow, createCoastModelLayer, __qaCalls} = await import(url.href);
    const source = new Group(), stamps = [];
    const geometry = new BoxGeometry(), material = new MeshStandardMaterial();
    for (const name of [...COAST_PIECES, ...Object.values(COAST_FAR_LOD)]) {
      const mesh = new Mesh(geometry, material); mesh.name = name; source.add(mesh);
    }
    const layer = createCoastModelLayer(source, {
      begin(...p) { stamps.push(['begin', ...p]); },
      stamp(...p) { stamps.push(['stamp', ...p]); },
      end() { stamps.push(['end']); },
    });
    const route = classicRoadRoute('coast');
    const distinctRoute = {point:(s, x) => route.point(s, x), heading:s => route.heading(s)};
    const place = (m, expected, {seed, origin=0, tier='high', far=true, owner=route, writes=true} = {}) => {
      __qaCalls.fill(0); stamps.length=0;
      const versions=layer.meshes.map(mesh=>mesh.instanceMatrix.version);
      const near=coastChunkWindow(m, tier);
      if (near) layer.place(owner, near, origin, seed, far ? coastFarWindow(m, tier) : null);
      assert.deepEqual(__qaCalls, expected, `plan work at ${m}m, origin ${origin}, tier ${tier}, seed ${seed}`);
      assert.deepEqual(layer.meshes.map(mesh=>mesh.instanceMatrix.version),versions.map(n=>n+Number(writes)));
      if (writes) { assert.equal(stamps.at(0)[0],'begin'); assert.equal(stamps.at(-1)[0],'end'); }
      else assert.deepEqual(stamps,[]);
    };
    try {
      place(4985,[8,4]);
      place(4995,[0,0],{writes:false});
      place(5040,[1,1]);
      place(5040,[0,0],{origin:200}); // origin always rewrites geometry/shore, never RNG plans
      place(5040,[0,0],{origin:200,owner:distinctRoute}); // route changes redo world placement only
      place(5040,[0,0],{tier:'medium'});
      place(5040,[2,0]); // higher tier re-enters evicted near indices
      place(5040,[0,0],{far:false});
      place(5040,[0,4]); // missing far window was evicted without mixing far/near keys
      place(5040,[0,0],{tier:'low',writes:false});
      place(5040,[0,0],{writes:false});
      place(5040,[8,4],{seed:0}); // same RNG stream as undefined; still a separate key
      place(5040,[8,4],{seed:83});
      place(5040,[8,4]);
      place(4920,[1,1]); // rearward crossing must miss on the discarded end
      place(384000,[8,4]); // disjoint slot sets; old track cannot accumulate indefinitely
      place(4920,[8,4]);
    } finally { layer.dispose(); geometry.dispose(); material.dispose(); }
  } finally { hook.deregister(); }
});
