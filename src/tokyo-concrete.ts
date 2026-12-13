// Tokyo's cast-concrete look (material set `tokyo-concrete`) on geometry that has no UVs: the tunnel lining's unit
// boxes and the kit's rail deck. The vertex shader lays the set out in metres, so a 24 m lining segment and a 28 m
// rail span both tile without a seam. The textures belong to the asset host (coast-assets.ts); this module owns
// only the materials it derives from them.
import { Color, MeshStandardMaterial, type Texture } from 'three';

/** Metres one repeat of the set covers; it divides the 24 m lining segment and the 28 m rail span. */
export const TOKYO_CONCRETE_TILE = 4;
const UV = '#include <uv_vertex>';
const METRE_UV = `${UV}
vec3 concreteSize = vec3( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ), length( modelMatrix[ 2 ].xyz ) );
#ifdef USE_INSTANCING
concreteSize *= vec3( length( instanceMatrix[ 0 ].xyz ), length( instanceMatrix[ 1 ].xyz ), length( instanceMatrix[ 2 ].xyz ) );
#endif
vec3 concreteAt = position * concreteSize, concreteFace = abs( normal );
vec2 concreteUv = ( concreteFace.x > max( concreteFace.y, concreteFace.z ) ? concreteAt.zy
  : concreteFace.y > concreteFace.z ? concreteAt.xz : concreteAt.xy ) / ${TOKYO_CONCRETE_TILE.toFixed(1)};
#ifdef USE_MAP
vMapUv = concreteUv;
#endif
#ifdef USE_NORMALMAP
vNormalMapUv = concreteUv;
#endif
#ifdef USE_ROUGHNESSMAP
vRoughnessMapUv = concreteUv;
#endif
#ifdef USE_AOMAP
vAoMapUv = concreteUv;
#endif`;

/** Maps of a loaded `tokyo-concrete` set, as the asset host's road material carries them. */
export interface ConcreteMaps { map: Texture | null; normalMap: Texture | null; roughnessMap: Texture | null; aoMap: Texture | null }

function inMetres<T extends MeshStandardMaterial>(material: T, key: string): T {
  material.onBeforeCompile = shader => {
    if (!shader.vertexShader.includes(UV)) throw new Error('tokyo concrete: three shader chunks moved; update the metre UVs');
    shader.vertexShader = shader.vertexShader.replace(UV, METRE_UV);
  };
  material.customProgramCacheKey = () => key;
  return material;
}

// The baked albedo averages .198 (assets-src/tokyo-concrete/README.md); this keeps each lining colour near its kit value, lifted a little so the joints read.
const ALBEDO_GAIN = 6;

export function createTokyoConcrete({ map, normalMap, roughnessMap, aoMap }: ConcreteMaps) {
  const linings = new Map<string, MeshStandardMaterial>();
  const decks = new Map<MeshStandardMaterial, { material: MeshStandardMaterial; release: () => void }>();
  return {
    /** The lining material for one of the tunnel's flat colours: that colour as the tint of the concrete set. */
    material(hex: string): MeshStandardMaterial {
      let made = linings.get(hex);
      if (!made) {
        made = inMetres(new MeshStandardMaterial({ name: 'tokyo_concrete_lining', color: new Color(hex).multiplyScalar(ALBEDO_GAIN),
          map, normalMap, roughnessMap, aoMap, roughness: 1, metalness: 0 }), 'tokyo-concrete-lining-v1');
        made.normalScale.setScalar(2);
        linings.set(hex, made);
      }
      return made;
    },
    /** An owned copy of a kit material with the set's relief; its vertex colours stay the albedo. Never the shared one. */
    deck(base: MeshStandardMaterial): MeshStandardMaterial {
      let made = decks.get(base)?.material;
      if (!made) {
        made = inMetres(base.clone(), 'tokyo-concrete-deck-v1');
        made.name = 'tokyo_concrete_deck';
        Object.assign(made, { normalMap, roughnessMap, aoMap, roughness: 1 });
        made.normalScale.setScalar(1.6);
        const material = made;
        const release = () => {
          base.removeEventListener('dispose', release);
          decks.delete(base);
          material.dispose();
        };
        decks.set(base, { material, release });
        base.addEventListener('dispose', release);
      }
      return made;
    },
    dispose(): void {
      for (const material of linings.values()) material.dispose();
      linings.clear();
      for (const { release } of decks.values()) release();
    },
  };
}
export type TokyoConcrete = ReturnType<typeof createTokyoConcrete>;
