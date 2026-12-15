import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { io, type Socket } from 'socket.io-client';
import { createGameServer } from '../server/game';
import { COLORS, DEFAULT_APPEARANCE, type ClientEvents, type MapId, type Point, type Reply, type ServerEvents, type WorldState } from '../shared/protocol';
import { Garden, GARDEN, gardenBedAt, type GardenStages } from '../shared/garden';
import { JARDIM, ROOM_PORTALS } from '../shared/rooms';

describe('canteiros do jardim', () => {
  it('cresce um estágio por rega, até florir', () => {
    const garden = new Garden(0);
    expect(garden.stages(0).b1).toBe(1);
    garden.water('b1', 1000); garden.water('b1', 2000); garden.water('b1', 3000);
    expect(garden.stages(3000).b1).toBe(GARDEN.stages - 1);
    expect(garden.water('nope', 3000)).toBe(false);
  });
  it('murcha um estágio a cada intervalo sem rega, sem passar de terra', () => {
    const garden = new Garden(0);
    garden.water('b2', 0); garden.water('b2', 0);
    expect(garden.stages(GARDEN.wiltMs - 1).b2).toBe(3);
    expect(garden.stages(GARDEN.wiltMs).b2).toBe(2);
    expect(garden.stages(GARDEN.wiltMs * 10).b2).toBe(0);
    garden.water('b2', GARDEN.wiltMs * 10);
    expect(garden.stages(GARDEN.wiltMs * 10).b2).toBe(1);
  });
  it('reconhece o canteiro só perto do ponto de rega', () => {
    const bed = JARDIM.beds[0];
    expect(gardenBedAt(bed.access)?.id).toBe(bed.id);
    expect(gardenBedAt({ x: bed.access.x, y: bed.access.y + GARDEN.reach + 5 })).toBeUndefined();
  });
});

type Client = Socket<ServerEvents, ClientEvents>;
describe('jardim multiplayer', () => {
  let server: ReturnType<typeof createGameServer>, url: string;
  const clients: Client[] = [];
  beforeEach(async () => { server = createGameServer(); url = `http://127.0.0.1:${await server.listen(0, '127.0.0.1')}`; });
  afterEach(async () => { clients.forEach(c => c.disconnect()); clients.length = 0; await server.close(); });

  it('rega um canteiro ao parar ao lado dele e avisa quem está no jardim', async () => {
    const client: Client = io(url, { transports: ['websocket'], forceNew: true }); clients.push(client);
    await new Promise<void>(resolve => client.once('connect', resolve));
    let mapId: MapId = 'plaza', garden: GardenStages = {}, wateredBy: string | null = null;
    client.on('world:state', state => { mapId = state.mapId; });
    client.on('garden:state', (stages, by) => { garden = stages; wateredBy = by; });
    const joined = await new Promise<Reply<{ selfId: string; state: WorldState }>>(resolve => client.emit('player:join', { nickname: 'Jardineira', color: COLORS[0].hex, appearance: DEFAULT_APPEARANCE }, resolve));
    expect(joined.ok).toBe(true);
    const walk = async (to: Point) => { await new Promise(resolve => setTimeout(resolve, 120)); client.emit('player:move', to); };
    await walk(ROOM_PORTALS.plaza.find(p => p.destination === 'lagoa')!.point);
    await expect.poll(() => mapId, { timeout: 10_000 }).toBe('lagoa');
    await walk(ROOM_PORTALS.lagoa.find(p => p.destination === 'jardim')!.point);
    await expect.poll(() => mapId, { timeout: 12_000 }).toBe('jardim'); // the lagoa arrival is on the far left
    await expect.poll(() => garden.b1, { timeout: 2000 }).toBe(1);
    await walk(JARDIM.beds[0].access);
    await expect.poll(() => garden.b1, { timeout: 6000 }).toBe(2);
    expect(wateredBy).toBe(client.id);
  }, 45_000);
});
