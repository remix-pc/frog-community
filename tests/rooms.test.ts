import { describe, expect, it } from 'vitest';
import { atPortal, BIBLIOTECA, CAVERNA, crystalNear, JARDIM, onStage, portalAt, ROOM_IDS, ROOM_PORTALS, ROOM_SEATS, dojoTableOf, DOJO_SEATS } from '../shared/rooms';
import { findPath, isWalkable, segmentWalkable, SPAWN } from '../shared/world';
import { FISHING_SPOTS } from '../shared/fishing';
import { GOLDEN_FLIES } from '../shared/forest';
import { TOCA } from '../shared/toca';

const expectPath = (from: { x: number; y: number }, to: { x: number; y: number }, mapId: (typeof ROOM_IDS)[number], label: string) => {
  const path = findPath(from, to, mapId);
  expect(path, label).not.toBeNull();
  let previous = from;
  for (const point of path!) { expect(segmentWalkable(previous, point, mapId), label).toBe(true); previous = point; }
};

describe('locais do brejo', () => {
  it('todas as saídas da praça são alcançáveis a partir do spawn e da chegada da toca', () => {
    for (const portal of ROOM_PORTALS.plaza) {
      expectPath(SPAWN, portal.point, 'plaza', `praça → ${portal.label}`);
      expectPath(TOCA.plazaArrival, portal.point, 'plaza', `toca → ${portal.label}`);
    }
  });
  it('cada portal leva a uma chegada caminhável, fora de outro portal, e dá para voltar', () => {
    for (const mapId of ROOM_IDS) for (const portal of ROOM_PORTALS[mapId]) {
      const label = `${mapId} → ${portal.destination}`;
      expect(isWalkable(portal.point, mapId), label).toBe(true);
      expect(atPortal(portal.point, mapId), label).toBe(true);
      expect(isWalkable(portal.arrival, portal.destination), label).toBe(true);
      expect(atPortal(portal.arrival, portal.destination), label).toBe(false);
      const destination = portal.destination as (typeof ROOM_IDS)[number];
      for (const back of ROOM_PORTALS[destination]) expectPath(portal.arrival, back.point, destination, `${label} → ${back.label}`);
    }
    expect(portalAt({ x: 600, y: 500 }, 'plaza')).toBeNull();
  });
  it('alcança todos os assentos do dojo e do café', () => {
    for (const mapId of ['dojo', 'cafe'] as const) {
      const arrival = ROOM_PORTALS.plaza.find(p => p.destination === mapId)!.arrival;
      expect(ROOM_SEATS[mapId]).toHaveLength(8);
      for (const seat of ROOM_SEATS[mapId]) expectPath(arrival, seat.access, mapId, seat.id);
    }
  });
  it('alcança assentos, cristais, canteiros e estantes das salas novas', () => {
    const arrivalIn = (mapId: (typeof ROOM_IDS)[number]) => ROOM_IDS.flatMap(id => ROOM_PORTALS[id]).find(p => p.destination === mapId)!.arrival;
    for (const mapId of ['jardim', 'biblioteca', 'palco'] as const) {
      expect(ROOM_SEATS[mapId].length).toBeGreaterThan(0);
      for (const seat of ROOM_SEATS[mapId]) expectPath(arrivalIn(mapId), seat.access, mapId, seat.id);
    }
    for (const c of CAVERNA.crystals) {
      const near = [0, 1, 2, 3, 4, 5, 6, 7].map(i => ({ x: c.x + Math.cos(i * Math.PI / 4) * (CAVERNA.touch - 12), y: c.y + Math.sin(i * Math.PI / 4) * (CAVERNA.touch - 12) }))
        .find(p => isWalkable(p, 'caverna'));
      expect(near, c.id).toBeDefined();
      expect(crystalNear(near!)?.id).toBe(c.id);
      expectPath(arrivalIn('caverna'), near!, 'caverna', c.id);
    }
    for (const bed of JARDIM.beds) expectPath(arrivalIn('jardim'), bed.access, 'jardim', bed.id);
    for (const shelf of BIBLIOTECA.shelves) expectPath(arrivalIn('biblioteca'), shelf.access, 'biblioteca', `estante ${shelf.x}`);
    expect(onStage({ x: 600, y: 250 })).toBe(true);
    expectPath(arrivalIn('palco'), { x: 600, y: 250 }, 'palco', 'palco');
  });
  it('agrupa os assentos do dojo em mesas de dois', () => {
    expect(dojoTableOf('dojo-3b')).toEqual(['dojo-3a', 'dojo-3b']);
    expect(dojoTableOf('seat-1')).toBeUndefined();
    expect(new Set(DOJO_SEATS.map(s => dojoTableOf(s.id)!.join())).size).toBe(4);
  });
  it('os píeres e as moscas douradas ficam em lugares alcançáveis', () => {
    for (const spot of FISHING_SPOTS) {
      const mapId = spot.mapId;
      const arrival = mapId === 'plaza' ? SPAWN : ROOM_PORTALS.plaza.find(p => p.destination === mapId)!.arrival;
      expectPath(arrival, spot.interaction, mapId, `píer ${mapId}`);
    }
    const forest = ROOM_PORTALS.plaza.find(p => p.destination === 'floresta')!.arrival;
    for (const fly of GOLDEN_FLIES) expectPath(forest, fly, 'floresta', fly.id);
  });
  it('bloqueia água, mesas e balcão', () => {
    expect(isWalkable({ x: 600, y: 240 }, 'lagoa')).toBe(false);
    expect(isWalkable({ x: 330, y: 380 }, 'dojo')).toBe(false);
    expect(isWalkable({ x: 1080, y: 300 }, 'cafe')).toBe(false);
    expect(isWalkable({ x: 600, y: 120 }, 'dojo')).toBe(false);
  });
});
