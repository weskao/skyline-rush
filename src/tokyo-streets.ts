import { GRID_APPROACH_METRES } from './grid-road-approach.ts';
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial } from 'three';
import { TOKYO_SIDE_STREETS } from './tokyo-layout.ts';
import { type SpillQuads, tokyoSpillQuads } from './tokyo-light-spill.ts';
import { tokyoRoadsideQuads } from './tokyo-roadside.ts';
import { tokyoPlazaQuads } from './tokyo-plaza.ts';
import { TOKYO_WORKSITE, tokyoWorksiteSection } from './tokyo-worksite.ts';
import { trackFrame } from './track-paths.ts';

/** `-kit`: the roadside blocks are drawn by the Blender kit (tokyo-roadside-kit.ts), so the facades are left out. */
export type TokyoStreetQuality = 'medium' | 'high' | 'medium-kit' | 'high-kit';
const NO_FACADES = { wall: { positions: [], colors: [] }, lit: { positions: [], colors: [] } };

const paving = new MeshStandardMaterial({
  name: 'Tokyo street paving',
  roughness: .91,
  vertexColors: true,
  side: DoubleSide,
});

// Lit windows of the roadside blocks (tokyo-roadside.ts): one unlit mesh per chunk, both sides.
const windows = new MeshBasicMaterial({ name: 'Tokyo roadside windows', vertexColors: true, side: DoubleSide });

// The upper edges stay below the branch decks where the roads cross the verge.
// Road edge, gutter dish falling to the kerb, kerb upstand, chamfer, kerb top, then the pavement.
const bands = [
  [15, 15.7, -.12, -.12],
  [15.7, 16.08, -.12, -.15],
  [16.08, 16.13, -.15, -.045],
  [16.13, 16.21, -.045, -.025],
  [16.21, 16.35, -.025, -.025],
  [16.35, 17.35, -.025, -.025],
  [17.35, 17.68, -.025, -.025],
  [17.68, 21.9, -.025, -.025],
  [21.9, 24.6, -.025, -.115],
  [24.6, 48, -.115, -.12],
  [48, 123, -.12, -.12],
] as const;
// Each palette lists road edge, kerb stone, then the pavement bands; the gutter and kerb faces are spliced in.
const KERB_BANDS = 3;
const kerbed = (hexes: string[]) => [hexes[0]!, '2a3239', hexes[1]!, hexes[1]!, hexes[1]!, ...hexes.slice(2)]
  .map(hex => new Color('#' + hex));
const city = kerbed(['34414e', '75766e', '565953', 'b49556', '565953', '44504e', '38414b', '263041']);
const homes = kerbed(['373c42', '847b68', '655d50', 'ac8c50', '655d50', '4c5046', '3e4547', '263041']);
const station = kerbed(['313d49', '747a78', '606767', 'c6a252', '606767', '4c5c5e', '3a4953', '263041']);
const park = kerbed(['34414e', '75766e', '565953', 'b49556', '565953', '394e3e', '314638', '273d37']);
const alley = new Color('#323d49');
// Drainage channel, course face, cap, upper face, cap, planted bank, site platform.
const worksite = ['2b3338', '6f716b', '8e8d85', '676963', '8e8d85', '34483a', '4b4841'].map(hex => new Color('#' + hex));

type Band = readonly [near: number, far: number, nearY: number, farY: number];
const profile = (station: number, graded: boolean): readonly Band[] =>
  graded ? [...bands.slice(0, 5 + KERB_BANDS), ...tokyoWorksiteSection(station)] : bands;

function streetPalette(distance: number, side: number) {
  if (distance >= 1376 && distance < 3120) return homes;
  if (side < 0 && distance >= 3370 && distance < 4520) return park;
  if (distance >= 4630 && distance < 5450) return station;
  return city;
}

const PAVEMENT = 7; // the 17.68-21.9 m band the light spill lies on
// The segment holding a station; a cell running past the chunk's ends takes the colour of its last segment.
const segmentAt = (sorted: number[], station: number) => {
  const next = sorted.findIndex(edge => edge > station);
  return Math.min(Math.max(next < 0 ? sorted.length - 2 : next - 1, 0), sorted.length - 2);
};

function appendSpill(spill: SpillQuads, positions: number[], colors: number[], indices: number[]) {
  const offset = positions.length / 3;
  for (const index of spill.indices) indices.push(offset + index);
  for (const value of spill.positions) positions.push(value);
  for (const value of spill.colors) colors.push(value);
}

export function createTokyoStreets(start: number, end: number, streets: TokyoStreetQuality, openingApron = false) {
  const kitted = streets.endsWith('-kit'), quality = kitted ? streets.slice(0, -4) : streets;
  const root = new Group();
  root.name = 'Tokyo curbs and sidewalks';
  const segments = Math.ceil((end - start) / (quality === 'high' ? 8 : 12));
  const stations = Array.from({ length: segments + 1 }, (_, i) => start + (end - start) * i / segments);
  for (const { from, to } of TOKYO_SIDE_STREETS) {
    for (const edge of [from, to]) if (start < edge && edge < end) stations.push(edge);
  }
  const sorted = [...new Set(stations)].sort((a, b) => a - b);
  const frames = sorted.map(station => trackFrame('tokyo', station, true));
  const color = new Color();
  const lamps: number[] = [], lampColors: number[] = [], lampIndices: number[] = [];
  for (const side of [-1, 1]) {
    const positions: number[] = [], colors: number[] = [], indices: number[] = [];
    const pavement: number[][] = []; // each segment's pavement-band colour, which the light spill fades back to
    for (let i = 0; i < sorted.length - 1; i++) {
      const centre = (sorted[i]! + sorted[i + 1]!) / 2;
      const palette = streetPalette(centre, side);
      const open = TOKYO_SIDE_STREETS.some(link => link.side === side && link.from <= centre && centre < link.to);
      const graded = side > 0 && TOKYO_WORKSITE.from <= centre && centre < TOKYO_WORKSITE.to;
      const sections = [profile(sorted[i]!, graded), profile(sorted[i + 1]!, graded)] as const;
      for (const [column, [near, far]] of sections[0].entries()) {
        const pave = column - KERB_BANDS; // the band's index in the pavement and worksite tables
        const shade = quality === 'high' && pave >= 2 && pave <= 6
          ? .975 + .065 * Math.sin((start + i) * 2.5 + side)
          : 1;
        const useAlley = open && far <= 48;
        // Alternate the concrete bays of the retaining courses so their joints read on every segment.
        const joint = graded && pave >= 6 && pave <= 9 ? (i % 2 ? .93 : 1.04) : 1;
        color.copy(useAlley ? alley : graded && pave >= 5 ? worksite[pave - 5]! : palette[column]!)
          .multiplyScalar(shade * joint);
        if (column === PAVEMENT) pavement.push([color.r, color.g, color.b]);
        const base = positions.length / 3;
        for (const [end, { point, right, up }] of [frames[i]!, frames[i + 1]!].entries()) {
          const [, , nearY, farY] = sections[end]![column]!;
          for (const [lateral, elevation] of [[near, nearY], [far, farY]] as const) {
            const height = useAlley ? -.12 : elevation;
            positions.push(point.x + right[0] * side * lateral + up[0] * height,
              point.y + right[1] * side * lateral + up[1] * height,
              point.z + right[2] * side * lateral + up[2] * height);
            colors.push(color.r, color.g, color.b);
          }
        }
        if (side > 0) indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
        else indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
      }
    }
    const { wall, lit } = kitted ? NO_FACADES : tokyoRoadsideQuads(start, end, side);
    const plaza = tokyoPlazaQuads(quality === 'high' ? start : end, end, side); // High only: Medium asks an empty range
    for (const [quads, to, tint, list] of [[wall, positions, colors, indices], [lit, lamps, lampColors, lampIndices],
      [plaza.wall, positions, colors, indices], [plaza.lit, lamps, lampColors, lampIndices]] as const) {
      for (let base = to.length / 3, last = base + quads.positions.length / 3; base < last; base += 4) {
        list.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
      }
      for (const value of quads.positions) to.push(value);
      for (const value of quads.colors) tint.push(value);
    }
    appendSpill(tokyoSpillQuads(start, end, side, station => pavement[segmentAt(sorted, station)]!), positions, colors, indices);
    // Carry the actual first kerb, sidewalk and street bands through the entrance film.
    // Reuse the same vertex colours and draw; don't invent another district or ground plane.
    if(openingApron&&start===0){
      const {forward}=frames[0]!;
      for(let band=0;band<bands.length-1;band++){
        const seam=band*12, base=positions.length/3;
        for(const distance of [-GRID_APPROACH_METRES,0])for(let edge=0;edge<2;edge++){
          const i=seam+edge*3;
          for(let k=0;k<3;k++){
            positions.push(positions[i+k]!+forward[k]!*distance);colors.push(colors[i+k]!);
          }
        }
        if(side>0)indices.push(base,base+1,base+2,base+1,base+3,base+2);
        else indices.push(base,base+2,base+1,base+1,base+2,base+3);
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const surface = new Mesh(geometry, paving);
    surface.userData.ownGeometry = true;
    root.add(surface);
  }
  if (lampIndices.length) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(lamps, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(lampColors, 3));
    geometry.setIndex(lampIndices);
    const glow = new Mesh(geometry, windows);
    glow.name = windows.name;
    glow.userData.ownGeometry = true;
    root.add(glow);
  }
  return root;
}
