import { profileRoad } from './track-profile-road.ts';

/**
 * The S/U worksite island keeps the S-bend's level while the main road descends round the 180-degree
 * return, so its inner (right, +1) side reads as a stepped retaining wall below a planted bank and platform.
 */
export const TOKYO_WORKSITE = { from: 3720, to: 4600, ramp: [70, 150], reference: 3760, courses: [1.5, 3] } as const;
const GROUND = -.12;
const smooth = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

/** Platform height above the main road at a station; the plain street ground outside the worksite. */
export function tokyoWorksiteGrade(at: number): number {
  const road = profileRoad('tokyo')!;
  const { from, to, ramp: [rise, fall], reference } = TOKYO_WORKSITE;
  // The exit lets the island fall back to the street over a longer, gentler slope towards the station.
  const fade = smooth((at - from) / rise) * smooth((to - at) / fall);
  return GROUND + fade * (.82 + Math.max(0, road.elevation!(reference) - road.elevation!(at)));
}

/**
 * Inner-side bands beyond the sidewalk as [near, far, nearY, farY]: pitched drainage channel, two retaining
 * courses with caps, the planted bank and the site platform. Equal near/far bands are vertical faces.
 */
export function tokyoWorksiteSection(at: number) {
  const grade = tokyoWorksiteGrade(at);
  const [first, second] = TOKYO_WORKSITE.courses;
  const low = Math.min(grade, first), high = Math.min(grade, second);
  return [
    [21.9, 22.3, -.025, -.09], [22.3, 22.3, -.09, low], [22.3, 23, low, low],
    [23, 23, low, high], [23, 23.6, high, high], [23.6, 31, high, grade], [31, 123, grade, grade],
  ] as const;
}

/** Ground height of the inner side at a lateral offset, for placements that stand on the graded site. */
export function tokyoWorksiteGround(at: number, lateral: number): number {
  const section = tokyoWorksiteSection(at);
  for (const [near, far, nearY, farY] of section) {
    if (far > near && lateral >= near && lateral <= far) return nearY + (farY - nearY) * (lateral - near) / (far - near);
  }
  // The island platform carries on behind the drawn street band.
  return lateral > 31 ? section[section.length - 1]![3] : GROUND;
}
