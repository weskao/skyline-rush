// Probes for the decoded tokyo-shops GLB (glTF frame: x across, y up, street front +z).
// Blender (x, y, z) maps to glTF (x, z, -y).
import { Color, Raycaster, Vector3 } from 'three';

/** Linear vertex colour of a hex sRGB build colour, as Piece.save writes it. */
export const linear = hex => new Color(Number.parseInt(hex, 16)).toArray(); // three's Color() converts sRGB hex to linear

function hitColour(hit) {
  const colour = hit.object.geometry.attributes.color;
  return [colour.getX(hit.face.a), colour.getY(hit.face.a), colour.getZ(hit.face.a)];
}

export const near = (a, b, tolerance = .03) => a.every((value, i) => Math.abs(value - b[i]) <= tolerance);

/** Nearest hit of a ray toward -z at (x, y), from z = `from`. */
export function frontHit(root, x, y, from = 6) {
  const hit = new Raycaster(new Vector3(x, y, from), new Vector3(0, 0, -1)).intersectObject(root, true)[0];
  return hit && { point: hit.point, colour: hitColour(hit), glow: hit.object.material.name === 'Shop glow' };
}

/**
 * Scan a sign from the street on an x/y grid. `board` and `ink` are hex build colours. Returns the vertical
 * extents (glTF y) of the board (board or ink hits) and of the ink alone, plus the glow share of board hits.
 * Give each sign an ink colour used nowhere else in front of it, and `depth` (glTF z range) to skip other planes.
 */
export function signExtent(root, { x0, x1, y0, y1, board, ink, step = .01, depth = [-Infinity, Infinity] }) {
  const boardColour = linear(board), inkColour = linear(ink);
  let boardLow = Infinity, boardHigh = -Infinity, inkLow = Infinity, inkHigh = -Infinity, lit = 0, hits = 0;
  for (let y = y0; y <= y1; y += step) {
    for (let x = x0; x <= x1; x += step * 4) {
      const hit = frontHit(root, x, y);
      if (!hit || hit.point.z < depth[0] || hit.point.z > depth[1]) continue;
      const isInk = near(hit.colour, inkColour), isBoard = near(hit.colour, boardColour);
      if (isInk) [inkLow, inkHigh] = [Math.min(inkLow, y), Math.max(inkHigh, y)];
      if (isInk || isBoard) {
        [boardLow, boardHigh] = [Math.min(boardLow, y), Math.max(boardHigh, y)];
        hits++;
        if (isBoard && hit.glow) lit++;
      }
    }
  }
  return { board: boardHigh - boardLow, ink: inkHigh - inkLow, boardLow, boardHigh, inkLow, inkHigh, litShare: hits ? lit / hits : 0 };
}

/** Glow-batch vertices of `root` inside an axis-aligned glTF box [min, max]. */
export function glowVertices(root, min, max) {
  const found = [];
  const point = new Vector3();
  root.updateMatrixWorld(true);
  root.traverse(mesh => {
    if (!mesh.isMesh || mesh.material.name !== 'Shop glow') return;
    const position = mesh.geometry.attributes.position;
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
      if (point.x >= min[0] && point.x <= max[0] && point.y >= min[1] && point.y <= max[1] &&
        point.z >= min[2] && point.z <= max[2]) found.push(point.clone());
    }
  });
  return found;
}

/** Heights (glTF y) where rays from above at (x, z) first meet the model. */
export function topHeights(root, points, from = 20) {
  return points.map(([x, z]) =>
    new Raycaster(new Vector3(x, from, z), new Vector3(0, -1, 0)).intersectObject(root, true)[0]?.point.y);
}
