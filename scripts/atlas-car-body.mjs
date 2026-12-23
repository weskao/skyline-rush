// World box of the car's own body, for the atlas drives' occlusion probes. Runs in the page (injected as source).
// Effects (BOOST cage, exhaust, airflow) never write depth; the body does. `transparent` cannot tell them apart:
// createGhostPhase sets it on every car material before the first frame.
export function carBodyBox(player, box, part) {
  box.makeEmpty();
  player.traverseVisible(o => {
    if (!o.isMesh || ![o.material].flat().every(m => m?.depthWrite)) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    box.union(part.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld));
  });
  if (box.isEmpty()) throw Error('the car has no measurable body');
  return box;
}
