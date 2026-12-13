import { BoxGeometry, BufferAttribute, BufferGeometry, DoubleSide, MeshBasicMaterial } from 'three';

const markStyles = {
  rails: { color: 0x39d6ed },
  glow: { color: 0xb45beb, transparent: true, opacity: 0.65 },
  lane: { color: 0x9bcddb, side: DoubleSide },
};
type StormlineMarkKind = keyof typeof markStyles;
export type StormlineCachedMarkKind = Exclude<StormlineMarkKind, 'rails'>;
export const createStormlineMarkMaterial = (kind: StormlineMarkKind) => new MeshBasicMaterial(markStyles[kind]);

/** Borrow immutable geometry fields inside one race. The full race removes
 * its chunks together; isolated/evictable chunks do not borrow these buffers.
 * A tower still owns independent facade data, bounds and geometry identity.
 */
export function createStormlineSceneLattice() {
  let box: BoxGeometry | undefined;
  const strips = new Map<number, BufferAttribute>();
  const marks = new Map<StormlineCachedMarkKind, MeshBasicMaterial>();
  return {
    mark(kind: StormlineCachedMarkKind): MeshBasicMaterial {
      const existing = marks.get(kind);
      if (existing) return existing;
      const material = createStormlineMarkMaterial(kind);
      marks.set(kind, material);
      return material;
    },
    disposeMarks(): void {
      marks.forEach(material => material.dispose());
      marks.clear();
    },
    tower(): BufferGeometry {
      if (!box) return box = new BoxGeometry(1, 1, 1);
      const g = new BufferGeometry().setIndex(box.index!);
      // The first box may already have a private instance attribute.
      for (const name of ['position','normal','uv']) g.setAttribute(name, box.getAttribute(name));
      for (const { start, count, materialIndex } of box.groups) g.addGroup(start, count, materialIndex);
      return g;
    },
    road(steps: number): BufferAttribute {
      const previous = strips.get(steps);
      if (previous) return previous;
      const index = steps * 2 + 1 >= 65535 ? new Uint32Array(steps * 6) : new Uint16Array(steps * 6);
      for (let row = 0; row < steps; row++) {
        const a = row * 2, at = row * 6;
        index[at] = a; index[at + 1] = a + 1; index[at + 2] = a + 2;
        index[at + 3] = a + 1; index[at + 4] = a + 3; index[at + 5] = a + 2;
      }
      const lattice = new BufferAttribute(index, 1);
      strips.set(steps, lattice);
      return lattice;
    },
  };
}
export type StormlineSceneLattice = ReturnType<typeof createStormlineSceneLattice>;
