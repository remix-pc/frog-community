import type { Point } from './protocol.js';
import { JARDIM } from './rooms.js';

// Flower beds in the Jardim de Flores. Watering grows a bed one stage (sprout → bud → flower → full bloom);
// a bed nobody waters wilts back one stage every `wiltMs`. The garden is shared by everyone and lives in memory.
export const GARDEN = { stages: 4, wiltMs: 10 * 60_000, reach: 30 } as const;
export type GardenStages = Record<string, number>;

export const gardenBedAt = (p: Point) => JARDIM.beds.find(b => Math.hypot(p.x - b.access.x, p.y - b.access.y) <= GARDEN.reach);

export class Garden {
  private beds = new Map<string, { stage: number; since: number }>();
  constructor(now: number) { for (const bed of JARDIM.beds) this.beds.set(bed.id, { stage: 1, since: now }); }
  /** Applies wilting up to `now`, then reports each bed's stage (0 = bare soil). */
  stages(now: number): GardenStages {
    const out: GardenStages = {};
    for (const [id, bed] of this.beds) {
      const wilted = Math.floor((now - bed.since) / GARDEN.wiltMs);
      if (wilted > 0 && bed.stage > 0) { bed.stage = Math.max(0, bed.stage - wilted); bed.since += wilted * GARDEN.wiltMs; }
      if (bed.stage === 0) bed.since = now;
      out[id] = bed.stage;
    }
    return out;
  }
  /** Waters a bed; returns false for unknown beds. */
  water(bedId: string, now: number): boolean {
    const bed = this.beds.get(bedId);
    if (!bed) return false;
    this.stages(now);
    bed.stage = Math.min(GARDEN.stages - 1, bed.stage + 1);
    bed.since = now;
    return true;
  }
}
