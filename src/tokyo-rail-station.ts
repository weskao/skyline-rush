// Tokyo station forecourt positions for the street species another kit owns (vending machine, menu board, potted plant:
// built once, attached by whoever places that species). Road-frame data only: nothing here is drawn or loaded.
// The viaduct trim and the bicycle shelters themselves are kit pieces placed in tokyo-layout.ts.
export interface StationDressing { species: 'vending_machine' | 'menu_board' | 'potted_plant'; at: number; lateral: number; yaw: number }

const row = (species: StationDressing['species'], at: number, lateral: number): StationDressing =>
  ({ species, at, lateral, yaw: -Math.sign(lateral) * Math.PI / 2 }); // facing the road, as the station pieces do

/** Free-standing dressing by the two stair canopies, kiosks and shopfronts (station-underpass.png). */
export const TOKYO_STATION_DRESSING: readonly StationDressing[] = [
  row('vending_machine', 4835, -22.5), row('vending_machine', 4836.4, -22.5),
  row('vending_machine', 5351, 22.5), row('vending_machine', 5352.4, 22.5),
  row('potted_plant', 4843, -21.5), row('potted_plant', 4853, -21.5),
  row('potted_plant', 5367, 18.4), row('potted_plant', 5373, 18.4),
  row('menu_board', 4774, -20.5), row('menu_board', 5370, 18.4),
];
