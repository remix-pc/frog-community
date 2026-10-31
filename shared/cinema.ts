import type { MapId, Point } from './protocol.js';
import { isTocaMap, TOCA } from './toca.js';

export const CINEMA_SEATS = Array.from({ length: 24 }, (_, index) => {
  const row = Math.floor(index / 6), column = index % 6;
  const x = [450, 540, 630, 800, 890, 980][column], y = 520 + row * 60;
  return { id: `seat-${index + 1}`, x, y, access: { x, y: y + 32 } };
});
export const CINEMA_SCREEN = { x: 720, y: 450, width: 690, height: 450 };
export const CINEMA_SCREEN_VIEW = { x: 391, y: 15, width: 658, height: 420 };
export const CINEMA_TREES = [
  { x: 110, y: 200, scale: 1.05 }, { x: 220, y: 170, scale: 0.8 },
  { x: 1130, y: 220, scale: 0.95 }, { x: 1140, y: 510, scale: 1 },
  { x: 150, y: 650, scale: 1.1 }, { x: 1040, y: 745, scale: 0.8 }
];
export const CINEMA_LAMPS = [{ x: 340, y: 340 }, { x: 1080, y: 340 }, { x: 340, y: 640 }, { x: 1080, y: 640 }];
export type Portal = { point: Point; arrival: Point; destination: MapId };
export const PORTALS: Record<'plaza' | 'cinema', Portal> = {
  plaza: { point: { x: 490, y: 105 }, arrival: { x: 720, y: 700 }, destination: 'cinema' },
  cinema: { point: { x: 720, y: 755 }, arrival: { x: 490, y: 160 }, destination: 'plaza' }
};
// A burrow's door always leads back to the plaza.
export const portalOf = (mapId: MapId): Portal => isTocaMap(mapId) ? { point: TOCA.door, arrival: TOCA.plazaArrival, destination: 'plaza' } : PORTALS[mapId];
export const atPortal = (point: Point, mapId: MapId) => { const portal = portalOf(mapId); return Math.hypot(point.x - portal.point.x, point.y - portal.point.y) <= 16; };
