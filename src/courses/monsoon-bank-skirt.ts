import { Color } from 'three';
import { monsoonTerrainHeight, sampleMonsoonRoute } from './monsoon-ruins.ts';

// The drop eases in over the first stretch: a full one there would enlarge that chunk's bounds until a
// bank that is out of view is drawn again.
const LEAD = 4650, FULL = 4860, TAIL = 6000, EDGE = 184.5, STEP = 30;
// Share of the drop, and metres outward, at each break of the rock face.
const PROFILE = [[0, 0], [.13, 2.5], [.34, 5], [1, 9]] as const;
const DROP = 122;
const rock = ['#5a6f56', '#46574a', '#54614f', '#38463c'].map(tone => new Color(tone));

/** The upper leg's right bank ends 184.5 m out; from the lower bend at 2.9-3.2 km the sky showed under it.
 * Close that edge with a broken rock face in the same opaque bank, kept for distant chunks. */
export function appendMonsoonBankSkirt(from: number, to: number, side: -1 | 1,
  xyz: number[], rgb: number[], indices: number[], bank: Color) {
  if (side !== 1 || to <= LEAD || from >= TAIL) return;
  const firstVertex = xyz.length / 3, firstFace = indices.length / 3, rows = Math.ceil((to - from) / STEP);
  let last = -1;
  for (let row = 0; row <= rows; row++) {
    const s = from + (to - from) * row / rows;
    if (s < LEAD || s > TAIL) { last = -1; continue; }
    const { point, right } = sampleMonsoonRoute('ground', s), y = monsoonTerrainHeight(s, EDGE);
    const drop = DROP * Math.min(1, (s - LEAD) / (FULL - LEAD)), n = xyz.length / 3;
    for (const [i, [share, out]] of PROFILE.entries()) {
      const broken = i && i < 3 ? .05 * Math.sin(s * .071 + i * 2.6) : 0, d = EDGE + out + broken * 30;
      const light = .88 + .16 * Math.sin(s * .053 + i * 1.7) ** 2, tone = rock[i]!;
      xyz.push(point[0] + right[0] * d, y - drop * (share + broken), point[2] + right[2] * d);
      rgb.push(tone.r * light / bank.r, tone.g * light / bank.g, tone.b * light / bank.b);
      if (last >= 0 && i) indices.push(last + i - 1, last + i, n + i - 1, n + i - 1, last + i, n + i);
    }
    last = n;
  }
  return { station: from, firstVertex, vertices: xyz.length / 3 - firstVertex, firstFace, faces: indices.length / 3 - firstFace };
}
