import { BufferGeometry, PlaneGeometry } from 'three';

/** Reuse the immutable topology and UVs while each terrain tile keeps
 * independent world positions, heights and normals. Clone UVs before per-tile
 * strata marking; the race owns the shared buffers and all borrowing tiles.
 */
export function createFrostbiteTileLattice(span: number, subdivisions: number) {
  const grid = new PlaneGeometry(span, span, subdivisions, subdivisions).rotateX(-Math.PI / 2);
  const index = grid.index!;
  const uv = grid.getAttribute('uv');
  const position = grid.getAttribute('position');
  return (x: number, z: number): BufferGeometry => {
    const tile = new BufferGeometry();
    tile.setIndex(index);
    tile.setAttribute('position', position.clone());
    tile.setAttribute('uv', uv);
    return tile.translate(x, 0, z);
  };
}
