import type { MapId, Point } from './protocol.js';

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
// The plaza ↔ cinema passage. Every other portal lives in rooms.ts.
export const PORTALS: Record<'plaza' | 'cinema', { point: Point; arrival: Point; destination: MapId }> = {
  plaza: { point: { x: 490, y: 105 }, arrival: { x: 720, y: 700 }, destination: 'cinema' },
  cinema: { point: { x: 720, y: 755 }, arrival: { x: 490, y: 160 }, destination: 'plaza' }
};
const inEllipse = (p: Point, x: number, y: number, rx: number, ry: number) => ((p.x - x) / rx) ** 2 + ((p.y - y) / ry) ** 2 <= 1;
export function cinemaWalkable(p: Point) {
  if (Math.abs(p.x - CINEMA_SCREEN.x) < CINEMA_SCREEN.width / 2 + 20 && p.y < CINEMA_SCREEN.y + 25) return false;
  if (CINEMA_SEATS.some(s => Math.abs(p.x - s.x) < 35 && Math.abs(p.y - s.y) < 21)) return false;
  if (CINEMA_TREES.some(t => inEllipse(p, t.x, t.y, 36 * t.scale, 25 * t.scale))) return false;
  return !CINEMA_LAMPS.some(l => Math.hypot(p.x - l.x, p.y - l.y) < 13);
}
