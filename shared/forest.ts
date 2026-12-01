import type { Point } from './protocol.js';

// Golden flies hidden along the Trilha da Floresta. Each one pays once a day per frog.
export const GOLDEN_FLIES = [
  { id: 'g1', x: 250, y: 250 }, { id: 'g2', x: 700, y: 280 }, { id: 'g3', x: 1000, y: 560 },
  { id: 'g4', x: 420, y: 620 }, { id: 'g5', x: 860, y: 720 },
] as const;
export const GOLDEN_FLY = { radius: 34, reward: 2 } as const;
export type GoldenFlyId = (typeof GOLDEN_FLIES)[number]['id'];
export type ForestProgress = { day: string; found: string[] };
/** The calendar day in São Paulo, so the hunt resets at local midnight. */
export const forestDay = (now = Date.now()) => new Date(now).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
export const goldenFlyAt = (p: Point) => GOLDEN_FLIES.find(f => Math.hypot(p.x - f.x, p.y - f.y) <= GOLDEN_FLY.radius);
export const foundToday = (progress: ForestProgress | undefined, day: string) => progress?.day === day ? progress.found : [];
