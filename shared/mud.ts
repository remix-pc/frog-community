import type { Point } from './protocol.js';
import { WORLD } from './world.js';

export const MUD = { range: 420, cooldown: 900, flight: 650, launchHeight: 40 } as const;
export type MudThrow = { id: string; playerId: string; from: Point; to: Point };

export function parseMudTarget(value: unknown, from: Point): Point | null {
  if (!value || typeof value !== 'object') return null;
  const { x, y } = value as Record<string, unknown>;
  if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  if (x < 0 || y < 0 || x > WORLD.width || y > WORLD.height) return null;
  return Math.hypot(x - from.x, y - from.y) <= MUD.range ? { x, y } : null;
}
