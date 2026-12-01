// The wooden dock on the south shore of the plaza pond.
export const FISHING = {
  x: 930, y: 492, interaction: { x: 930, y: 518 },
  enterRadius: 70, exitRadius: 115,
  duration: 60_000, biteMin: 1_500, biteMax: 4_000, biteWindow: 800, attemptDuration: 250,
} as const;

// The plaza dock and the pier on the Lagoa Grande share the same rules.
export const FISHING_SPOTS = [
  { mapId: 'plaza', ...FISHING },
  { mapId: 'lagoa', ...FISHING, x: 600, y: 432, interaction: { x: 600, y: 470 } },
] as const;
export type FishingSpot = (typeof FISHING_SPOTS)[number];
export const fishingSpotIn = (mapId: string): FishingSpot | undefined => FISHING_SPOTS.find(spot => spot.mapId === mapId);

export const FISH = [
  { id: 'lambari', name: 'Lambari', points: 10, weight: 50 },
  { id: 'tilapia', name: 'Tilápia', points: 20, weight: 30 },
  { id: 'bagre', name: 'Bagre', points: 30, weight: 15 },
  { id: 'dourado', name: 'Peixe-dourado', points: 60, weight: 5 },
] as const;
export type FishId = (typeof FISH)[number]['id'];

export type FishingState = {
  id: string; sequence: number; score: number; catches: number;
  phase: 'idle' | 'waiting' | 'bite';
  lastResult: { kind: 'caught'; fish: FishId } | { kind: 'escaped' | 'early' } | null;
  remainingMs: number; status: 'playing' | 'timeout';
};
export type FishingAction = { id: string; sequence: number; action: 'cast' | 'reel' };

/** Picks a fish from a roll in [0, 1), weighted by rarity. */
export function fishForRoll(roll: number): (typeof FISH)[number] {
  const total = FISH.reduce((sum, fish) => sum + fish.weight, 0);
  let threshold = roll * total;
  for (const fish of FISH) { if (threshold < fish.weight) return fish; threshold -= fish.weight; }
  return FISH[0];
}
