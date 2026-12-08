type PaintCatalog = Record<string, { stars: number }>;
type GarageState = 'equipped' | 'owned' | 'locked';

export function garagePresentation(
  id: string, equipped: string, _stars: number, paints: PaintCatalog, available: string[],
) {
  const owned = available.includes(id);
  const state: GarageState = id === equipped ? 'equipped' : owned ? 'owned' : 'locked';
  return { state, owned, canEquip: owned && id !== equipped, need: paints[id]?.stars ?? 0 };
}
