import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { io, type Socket } from 'socket.io-client';
import { createGameServer } from '../server/game';
import { COLORS, DEFAULT_APPEARANCE, type ClientEvents, type Reply, type ServerEvents, type WorldState } from '../shared/protocol';
import { MUD, parseMudTarget, type MudThrow } from '../shared/mud';
type Client = Socket<ServerEvents, ClientEvents>;
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

describe('bolinhas de lama', () => {
  let server: ReturnType<typeof createGameServer>, url: string;
  const clients: Client[] = [];
  beforeEach(async () => { server = createGameServer(); url = `http://127.0.0.1:${await server.listen(0, '127.0.0.1')}`; });
  afterEach(async () => { clients.forEach(c => c.disconnect()); clients.length = 0; await server.close(); });
  async function connect() {
    const client: Client = io(url, { transports: ['websocket'], forceNew: true }); clients.push(client);
    await new Promise<void>((resolve, reject) => { client.once('connect', resolve); client.once('connect_error', reject); }); return client;
  }
  const join = (c: Client, nickname: string) => new Promise<Reply<{ selfId: string; state: WorldState }>>(resolve => c.emit('player:join', { nickname, color: COLORS[0].hex, appearance: DEFAULT_APPEARANCE }, resolve));

  it('valida alvo dentro do mundo e do alcance', () => {
    const from = { x: 500, y: 500 };
    expect(parseMudTarget({ x: 600, y: 520 }, from)).toEqual({ x: 600, y: 520 });
    expect(parseMudTarget({ x: 500 + MUD.range + 1, y: 500 }, from)).toBeNull();
    expect(parseMudTarget({ x: -5, y: 500 }, { x: 10, y: 500 })).toBeNull();
    expect(parseMudTarget({ x: Number.NaN, y: 1 }, from)).toBeNull();
    expect(parseMudTarget('600,520', from)).toBeNull();
  });

  it('difunde o arremesso a todos do mapa e respeita o intervalo', async () => {
    const a = await connect(), b = await connect();
    const joined = await join(a, 'Sapão'); await join(b, 'Lili');
    const self = joined.ok ? joined.data.state.players[0] : null;
    const received: MudThrow[] = [];
    b.on('mud:thrown', mud => received.push(mud));
    a.emit('mud:throw', { x: self!.x + 100, y: self!.y }); a.emit('mud:throw', { x: self!.x + 50, y: self!.y });
    await delay(250);
    expect(received).toHaveLength(1);
    expect(received[0]).toMatchObject({ playerId: a.id, to: { x: self!.x + 100, y: self!.y }, from: { x: self!.x, y: self!.y - MUD.launchHeight } });
    await delay(MUD.cooldown);
    a.emit('mud:throw', { x: self!.x + MUD.range + 50, y: self!.y });
    await delay(200);
    expect(received).toHaveLength(1);
  });
});
