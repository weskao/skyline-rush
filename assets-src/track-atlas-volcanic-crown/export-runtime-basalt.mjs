// Export the actual post-batching terrain buffers from the two opening edges.
import { volcanicEdgeLength } from '../../src/courses/volcanic-crown.ts';
import { createVolcanicCrownChunk, VOLCANIC_CHUNK_METERS } from '../../src/courses/volcanic-crown-scene.ts';

const terrain = [];
for (const edge of ['ground-0', 'ground-1']) {
  for (let index = 0; index * VOLCANIC_CHUNK_METERS < volcanicEdgeLength(edge); index++) {
    const chunk = createVolcanicCrownChunk(edge, index, 'low');
    try {
      for (const side of ['left', 'right']) {
        const {geometry} = chunk.group.getObjectByName(`${side}-terrain`);
        terrain.push({ edge, index, side,
          points: Array.from(geometry.getAttribute('position').array),
          colors: Array.from(geometry.getAttribute('color').array),
          faces: Array.from(geometry.index.array),
        });
      }
    } finally { chunk.dispose(); }
  }
}
process.stdout.write(JSON.stringify(terrain));
