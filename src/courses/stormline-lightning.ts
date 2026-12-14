import * as THREE from 'three';

const noise = (value: number) => {
  const sample = Math.sin(value * 127.1 + 51.7) * 43758.5453;
  return sample - Math.floor(sample);
};

/** One distant decay per 17-second window, staggered without timers, random state or strobing. */
export function stormlineLightningEnvelope(time: number): number {
  if (!Number.isFinite(time) || time < 0) return 0;
  const cycle = Math.floor(time / 17);
  const age = time - (cycle * 17 + 2.4 + 5.2 * noise(cycle + 1));
  if (age <= 0 || age >= .54) return 0;
  return Math.min(1, age / .065) * Math.pow(1 - Math.max(0, age - .065) / .475, 2);
}

/** Fixed crooked silhouette backed by normal scene depth and fog, not a fullscreen flash. */
export function createStormlineDistantLightning(x: number, z: number, sideX: number, sideZ: number) {
  const positions: number[] = [], colors: number[] = [];
  const core = new THREE.Color(0xc4dcff), tip = new THREE.Color(0x789fdf);
  const world = (u: number, y: number) => [x + sideX * u, y, z + sideZ * u];
  const segment = (a: number[], b: number[], tone: THREE.Color) => {
    positions.push(...world(a[0], a[1]), ...world(b[0], b[1]));
    colors.push(tone.r, tone.g, tone.b, tone.r, tone.g, tone.b);
  };
  const trunk = Array.from({ length: 15 }, (_, i) => [i * 2.4 + (noise(i + 12) - .5) * 23, 323 - i * 11]);
  for (let i = 1; i < trunk.length; i++) segment(trunk[i - 1], trunk[i], core);
  for (const [index, reach] of [[2, -108], [4, 94], [7, -72], [10, 62]]) {
    let from = trunk[index];
    for (let i = 1; i <= 5; i++) {
      const next = [trunk[index][0] + reach * i / 5 + (noise(index + i * 3) - .5) * 12,
        trunk[index][1] - i * 10];
      segment(from, next, tip);
      from = next;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeBoundingBox();
  const material = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false });
  const bolt = new THREE.LineSegments(geometry, material);
  bolt.name = 'stormline:distant-lightning';
  bolt.visible = false;
  return bolt;
}
