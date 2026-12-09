import { Color, type HemisphereLight } from 'three';

type Station = readonly [metres: number, bouncedLight: string];

// Art stations follow docs/designs/3d-pipeline/track-profiles/detail-atlas.md.
// Use the race's existing diffuse light: no new light, scene layer or GPU pass.
export const TRACK_DETAIL_STATIONS: Readonly<Record<string, readonly Station[]>> = {
  'canyon': [[0, '#f2d7bc'], [3400, '#ecd1ad'], [5200, '#d5b5a0'], [7550, '#f3d7ac']],
  'aurora': [[0, '#c2d9e3'], [1990, '#b8d9dd'], [4000, '#d5e2ed'], [5900, '#c1d9f0']],
  'taipei': [[0, '#ffe0c4'], [1700, '#f9d8ca'], [5000, '#ffcfaa'], [6610, '#e0dceb']],
  'alpine': [[0, '#e3edf4'], [3060, '#d4e4ec'], [5800, '#eaf0f4'], [7880, '#d4e5e9']],
  'coastal': [[0, '#f6e5cd'], [2900, '#e3e9e5'], [4700, '#d1e3e9'], [6650, '#f4ebd5']],
  'cosmic': [[0, '#d9d3f9'], [3410, '#cbc5f7'], [5000, '#cfc1f3'], [8520, '#dddaf0']],
  'dune-tempest': [[0, '#ffd9aa'], [3186, '#eecaad'], [4999, '#f4ce98'], [9861, '#f1dba8']],
  'monsoon-ruins': [[0, '#d0e8d5'], [2613, '#d5e1cb'], [5678, '#d6e9df'], [9246, '#d3e4ce']],
  'skyfall-archipelago': [[0, '#e7eff5'], [2284, '#dee8ef'], [7142, '#dbedf6'], [11856, '#d9e8e2']],
  'volcanic-crown': [[0, '#f3d4bc'], [2909, '#e2d5c8'], [6285, '#f2c19f'], [11321, '#ecd3c4']],
  'stormline-megacity': [[0, '#c5d8fd'], [1996, '#c2dff1'], [6388, '#d2d5f9'], [10293, '#d4d0f8']],
  'frostbite-canyon': [[0, '#d5e7f9'], [3204, '#c9e2ff'], [4075, '#cde4f3'], [9837, '#e2edf7']],
};

export function createTrackDetailLook(light: HemisphereLight): (id: string, metres: number, active: boolean) => void {
  const neutral = light.color.clone(), mixed = new Color();
  const colors = new Map(Object.entries(TRACK_DETAIL_STATIONS).map(([id, stations]) =>
    [id, stations.map(([metres, hex]) => ({ metres, color: neutral.clone().lerp(new Color(hex), .25) }))]));
  let lastId = '', lastCell = -1;
  return (id, metres, active) => {
    const stations = active && Number.isFinite(metres) ? colors.get(id) : undefined;
    const frameId = stations ? id : '';
    const cell = stations ? Math.max(0, Math.floor(metres / 4)) : -1;
    if (lastId === frameId && lastCell === cell) return;
    lastId = frameId; lastCell = cell;
    if (!stations) { light.color.copy(neutral); return; }
    const position = cell * 4;
    const index = stations.findIndex(({ metres }, i) => i > 0 && position < metres + 130);
    if (index < 0) { light.color.copy(stations[stations.length - 1].color); return; }
    const next = stations[index], previous = stations[index - 1];
    const fraction = Math.min(1, Math.max(0, (position - next.metres + 130) / 260));
    light.color.copy(mixed.copy(previous.color).lerp(next.color, fraction * fraction * (3 - 2 * fraction)));
  };
}
