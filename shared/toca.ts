import type { MapId, Point } from './protocol.js';
import type { Furniture } from './frogs.js';
import { nicknameKey } from './arcade.js';

// Every frog has a burrow with the same room. It is reached from the self card and
// left through the door at the bottom, which leads back to the plaza.
export const TOCA = {
  floor: { left: 230, right: 970, top: 300, bottom: 762 },
  door: { x: 600, y: 752 }, arrival: { x: 600, y: 680 }, plazaArrival: { x: 550, y: 540 },
  maxFurniture: 15,
} as const;

export const FURNITURE = [
  { id: 'rug', name: 'Tapete de folhas', price: 30 },
  { id: 'mushroom', name: 'Mesa de cogumelo', price: 45 },
  { id: 'lamp', name: 'Luminária de vagalume', price: 40 },
  { id: 'sofa', name: 'Sofá de folha', price: 70 },
  { id: 'plant', name: 'Vaso de planta', price: 25 },
  { id: 'painting', name: 'Quadro do lago', price: 35 },
  { id: 'radio', name: 'Rádio de concha', price: 55 },
] as const;
export type FurnitureId = (typeof FURNITURE)[number]['id'];

export const isTocaMap = (mapId: MapId): mapId is `toca:${string}` => mapId.startsWith('toca:');
export const tocaMapId = (nickname: string): MapId => `toca:${nicknameKey(nickname)}`;
export const onTocaFloor = (p: Point) => p.x >= TOCA.floor.left && p.x <= TOCA.floor.right && p.y >= TOCA.floor.top && p.y <= TOCA.floor.bottom;

/** Validates a layout: owned pieces, each placed once, on the floor. */
export function parseLayout(value: unknown, inventory: readonly string[]): Furniture[] | null {
  if (!Array.isArray(value) || value.length > TOCA.maxFurniture) return null;
  const seen = new Set<string>(), layout: Furniture[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== 'object') return null;
    const { itemId, x, y } = entry as Record<string, unknown>;
    if (typeof itemId !== 'string' || !FURNITURE.some(f => f.id === itemId) || !inventory.includes(`furniture-${itemId}`) || seen.has(itemId)) return null;
    if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y) || !onTocaFloor({ x, y })) return null;
    seen.add(itemId);
    layout.push({ id: itemId, itemId, x: Math.round(x), y: Math.round(y) });
  }
  return layout;
}
