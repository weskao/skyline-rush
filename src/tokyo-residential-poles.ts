import { tokyoHomeGround } from './tokyo-homes.ts';
import { TOKYO_INFRA_BOXES, type TokyoInfraItem } from './tokyo-street-infra-plan.ts';

/** The first two authored poles along the 1.903 km lane kerb, with crossarms turned across the lane. */
export function tokyoResidentialPoles(): TokyoInfraItem[] {
  return [-23.5, -35.5].map(lateral => ({ piece: 'utility_pole', at: 1905, lateral, yaw: Math.PI / 2,
    height: tokyoHomeGround(Math.abs(lateral) + TOKYO_INFRA_BOXES.utility_pole[0]![5]) }));
}
