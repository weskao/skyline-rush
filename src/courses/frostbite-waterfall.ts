import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { frostbiteFrame } from './frostbite-race.ts';

type Ground = (x: number, z: number, fallbackY: number) => number;
type Batch = { positions: number[]; colors: number[]; indices: number[]; uv: number[]; supports: number };
type CourseLocalRing = readonly [offset: number, along: number, width: number, depth: number, height: number];
const facets = ['#83d5f3','#bcecf9','#4b9dcb','#66b4dd','#397ba7'].map(hex => new THREE.Color(hex));
const cap = new THREE.Color('#e7f4fc');
const stone = ['#53636f','#768591','#435463','#607584','#374959'].map(hex => new THREE.Color(hex));

/** Baked once: irregular spill curtains, hanging ice spears and grounded talus in the existing terrain batches. */
export function buildFrostbiteWaterfall(tileMetres: number, ground: Ground) {
  const tiles = new Map<string, Batch>();
  for (const [cluster, centre] of [3350, 3555, 3805].entries()) {
    const anchor = frostbiteFrame(centre);
    const ax = anchor.point.x - anchor.right[0] * 60, az = anchor.point.z - anchor.right[2] * 60;
    const key = Math.floor(ax / tileMetres) + ',' + Math.floor(az / tileMetres);
    const batch = tiles.get(key) ?? { positions: [], colors: [], indices: [], uv: [], supports: 0 };
    tiles.set(key, batch);

    // Each ring is a five-sided asymmetric cut. A negative ring height embeds the footing into terrain.
    function icemass(metres: number, rings: readonly CourseLocalRing[], style: number, palette = facets, strata = 0): void {
      const { point: p, right, forward } = frostbiteFrame(metres);
      const base = batch.positions.length / 3, sides = 5;
      const bed = ground(p.x - right[0] * rings[0][0], p.z - right[2] * rings[0][0], p.y);
      const color = new THREE.Color();
      for (const [row, [offset, along, width, depth, lift]] of rings.entries()) {
        for (let side = 0; side < sides; side++) {
          const angle = (side + row * .075 + style * .112) * Math.PI * 2 / sides;
          const lateral = -offset + Math.cos(angle) * depth, length = along + Math.sin(angle) * width;
          const x = p.x + right[0] * lateral + forward[0] * length;
          const z = p.z + right[2] * lateral + forward[2] * length;
          const y = lift < 0 ? ground(x,z,p.y) + lift : bed + lift;
          batch.positions.push(x,y,z);
          // The shared terrain uses the ordinary 0–1 UV domain. The ice mass
          // goes above it, encoding strength and rise without another attribute.
          batch.uv.push(strata ? 2 + strata : 0, strata ? row / (rings.length - 1) : 0);
          color.copy(palette[(side+style)%palette.length]!);
          color.lerp(cap, lift < 0 || row === rings.length - 1 ? .42 : .07);
          color.toArray(batch.colors, batch.colors.length);
        }
      }
      for (let row = 0; row < rings.length - 1; row++) for (let side = 0; side < sides; side++) {
        const a = base + row * sides + side, b = base + row * sides + (side + 1) % sides;
        batch.indices.push(a,b,b+sides,a,b+sides,a+sides);
      }
      const top = base + sides * (rings.length - 1);
      for (let i = 1; i < sides - 1; i++) batch.indices.push(top,top+i,top+i+1);
    }

    // Two grounded, dark headwalls anchor the top of each blue curtain. Bury
    // their heels and lean the stepped snowy cap behind the existing ice.
    for(const i of [1,4]){
      const s=centre-48+i*13, h=37+18*Math.sin(i*.47+.55)+cluster*5;
      icemass(s,[
        [66,0,17,13,-6], [69,1,16,13,h*.33],
        [72,0,15,12,h*.76], [76,-1,17,13,h+5.6],
      ],cluster+i,stone);
      batch.supports++;
    }
    for (let i = 0; i < 8; i++) {
      const metres = centre - 48 + i * 13, stagger = Math.sin(i * 6.4 + cluster * 3);
      const h = 37 + 18 * Math.sin(i * .47 + .55) + cluster * 5;
      icemass(metres, [
        [52 + stagger * 3, 0, 10, 7, -3], [54 + stagger * 3, 1, 8.7, 6, h * .30],
        [59 + stagger * 3, -1, 8, 5.8, h * .72], [64 + stagger * 3, 2, 10, 9, h],
      ], i + cluster, facets, 1);
      if (i % 2 === 0) {
        // Forward tier: narrow suspended teeth overlap the back curtain at the frozen lip.
        icemass(metres + 4, [
          [49 + stagger * 3, 1, .24, .2, h * .28], [51 + stagger * 3, 1, 1.4, .9, h * .57],
          [56 + stagger * 3, 0, 2.9, 2.8, h * .81], [62 + stagger * 3, -2, 4.2, 5, h * .97],
        ], i + 2, facets, .72);
      } else {
        icemass(metres - 2, [
          [43 + stagger * 2, 1, 5.4, 5.5, -2], [44 + stagger * 2, -1, 4.6, 4.1, 2.7],
          [46 + stagger * 2, -2, 2.1, 1.6, 6 + cluster * 2],
        ], i + 1);
      }
    }
  }
  return new Map([...tiles].map(([key, batch]) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(batch.positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(batch.colors, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(batch.uv, 2));
    geo.setIndex(batch.indices);
    geo.userData.waterfallSupportCount=batch.supports;
    geo.computeVertexNormals();
    return [key, geo] as const;
  }));
}

/** A second finish only for the existing waterfall tiles; no texture or extra pass. */
/** Negative U marks the original terrain near a terrace without changing its positions. */
export function markFrostbiteSlopeStrata(ground: THREE.BufferGeometry): void {
  const uv = ground.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) - 2);
}

export function frostbiteWaterfallStrata(base: THREE.MeshStandardMaterial, slateBank = false): THREE.MeshStandardMaterial {
  const material = base.clone();
  material.customProgramCacheKey = () => slateBank ? 'frostbite-waterfall-slate-v1' : 'frostbite-waterfall-strata-v4';
  material.onBeforeCompile = shader => {
    const varyings = 'varying vec3 atlasCurtainPoint;\nvarying vec2 atlasCurtainUV;\nvarying float atlasSlopeUp;\n';
    shader.vertexShader = varyings + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\natlasCurtainPoint = position;\natlasCurtainUV = uv;\natlasSlopeUp = normal.y;',
    );
    shader.fragmentShader = varyings + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float exposedCurtain = clamp(atlasCurtainUV.x - 2.0, 0.0, 1.0);
      float polishedIce = 0.0;
      float exposedCliff = clamp(-atlasCurtainUV.y, 0.0, 1.0);
      // Split the vertical ice into thin, broken shear bands at world scale.
      // Screen-space smoothing keeps the lines stable on a moving road camera.
      vec3 cliffPoint = atlasCurtainPoint;
      float cliffShear = dot(cliffPoint.xz,vec2(.49,.37));
      float cliffFootprint = fwidth(cliffShear);
      // Broad crevasses sheared along the height of the blue ice, with broken,
      // narrower lips on one side. The derivatives are outside the UV branch.
      float crevasseField = dot(cliffPoint.xz,vec2(.093,.117))
        + .23*sin(cliffPoint.y*.19+cliffPoint.z*.042)
        + .09*sin(cliffPoint.y*.37-cliffPoint.x*.071);
      float crevasseFootprint = fwidth(crevasseField);
      // Streak the connected ground at the foot of a terrace too. The
      // snow crest, small props and horizontal floor keep their old finish.
      float slopeVein = dot(cliffPoint.xz,vec2(.074,.063)) + cliffPoint.y*.045;
      float slopeFootprint = fwidth(slopeVein);
      if (atlasCurtainUV.x < -.9) {
        float incline = 1.0-smoothstep(.70,.96,atlasSlopeUp);
        float field = slopeVein + .20*sin(cliffPoint.y*.12+cliffPoint.x*.022);
        float shelf = 1.0-smoothstep(.14,.44,abs(fract(field)-.5));
        float seam = (1.0-smoothstep(.019,.12,abs(fract(field+.13)-.5))) *
          (1.0-smoothstep(.075,.35,slopeFootprint));
        diffuseColor.rgb = diffuseColor.rgb*(1.0-.30*incline*shelf) +
          vec3(.016,.066,.089)*incline*(.42*shelf+.58*seam);
      }
      if (exposedCliff > 0.0) {
        float bentShear = cliffShear + .22*sin(cliffPoint.y*.29+cliffPoint.z*.11);
        float seam = abs(fract(bentShear)-.5);
        float sharp = 1.0-smoothstep(.075,.37,cliffFootprint);
        float crack = exposedCliff * sharp * (1.0-smoothstep(.023,.11,seam));
        float facet = exposedCliff * (1.0-smoothstep(.11,.33,abs(fract(bentShear+.18)-.5)));
        diffuseColor.rgb = diffuseColor.rgb*(1.0-.23*facet) + vec3(.060,.137,.186)*crack;
        float breakage = smoothstep(-.52,.44,sin(cliffPoint.y*.39-cliffPoint.x*.083+cliffPoint.z*.027));
        float phase = fract(crevasseField) - .5;
        float useful = 1.0 - smoothstep(.06,.32,crevasseFootprint);
        float recess = exposedCliff * useful * (.48+.52*breakage) * (1.0-smoothstep(.042,.21,abs(phase)));
        float tealLip = exposedCliff * useful * (.29+.71*breakage) * (1.0-smoothstep(.026,.12,abs(phase-.19)));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(.32,.57,.65), recess*.80);
        diffuseColor.rgb += vec3(.014,.103,.137)*tealLip;
        polishedIce = max(crack*.64,tealLip*.42);
      }
${slateBank ? `
      // The southeast bedrock bank owns V above 2. Snow, ice, original slopes
      // and props keep their old UV cases and lighting.
      float slate = clamp(atlasCurtainUV.y - 2.0, 0.0, 1.0);
      float bedding = cliffPoint.y*.29 + .19*sin(cliffPoint.z*.085) + cliffPoint.x*.035;
      float joint = dot(cliffPoint.xz,vec2(.17,.23)) + .18*sin(cliffPoint.y*.19);
      float stoneSoftness = max(.006, fwidth(bedding));
      float jointSoftness = max(.006, fwidth(joint));
      if (slate > 0.0) {
        float bed = 1.0 - smoothstep(.05,.19 + stoneSoftness,abs(fract(bedding)-.5));
        float split = 1.0 - smoothstep(.021,.09 + jointSoftness,abs(fract(joint)-.5));
        float breakup = smoothstep(-.35,.64,sin(cliffPoint.z*.24-cliffPoint.y*.34));
        float dark = slate*(.31*bed + .38*split*breakup);
        float grain = .5 + .5*sin(cliffPoint.x*.57 + cliffPoint.y*.49)*cos(cliffPoint.z*.61-cliffPoint.y*.42);
        diffuseColor.rgb = diffuseColor.rgb * (1.0-dark) + vec3(.019,.023,.027)*slate*grain;
      }
      ` : ''}
      if (exposedCurtain > 0.0) {
        vec3 p = atlasCurtainPoint;
        float rise = atlasCurtainUV.y;
        float flowMask = exposedCurtain * smoothstep(.02,.28,rise) * (1.0-smoothstep(.78,1.0,rise));
        // Long channels follow the direction in which the original ice fell.
        float curtainFlow = dot(p.xz,vec2(.13,.17)) + .29*sin(p.y*.064 + p.z*.071);
        float footprint = fwidth(curtainFlow);
        float strand = abs(fract(curtainFlow)-.5);
        float seam = abs(fract(curtainFlow+.13)-.5);
        float crisp = 1.0 - smoothstep(.11,.36,footprint);
        float furrow = flowMask*(1.0-smoothstep(.018,.27,strand))*(1.0-smoothstep(.16,.50,footprint));
        float litIce = flowMask*crisp*(1.0-smoothstep(.022,.096,seam));
        polishedIce = flowMask*(1.0-smoothstep(.16,.36,seam));
        diffuseColor.rgb = diffuseColor.rgb*(1.0-.37*furrow) + vec3(.040,.103,.145)*litIce;
      }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor,.55,polishedIce*.71);`);
  };
  return material;
}

export function bakeFrostbiteWaterfall(terrain: THREE.BufferGeometry, detail: THREE.BufferGeometry): THREE.BufferGeometry {
  const combined = mergeGeometries([terrain, detail])!;
  combined.userData.waterfallFirstVertex = terrain.getAttribute('position').count;
  combined.userData.waterfallSupportCount = detail.userData.waterfallSupportCount;
  terrain.dispose(); detail.dispose();
  return combined;
}
