import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { io, type Socket } from 'socket.io-client';
import { createGameServer } from '../server/game';
import { COLORS, DEFAULT_APPEARANCE, parseAction, parseEmote, WAVE_DURATION, type ClientEvents, type EmoteId, type Player, type Reply, type ServerEvents, type WorldState } from '../shared/protocol';
type Client = Socket<ServerEvents, ClientEvents>;
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

describe('emotes e ações', () => {
  let server: ReturnType<typeof createGameServer>, url: string;
  const clients: Client[] = [];
  beforeEach(async () => { server = createGameServer(); url = `http://127.0.0.1:${await server.listen(0, '127.0.0.1')}`; });
  afterEach(async () => { clients.forEach(c => c.disconnect()); clients.length = 0; await server.close(); });
  async function connect() {
    const client: Client = io(url, { transports: ['websocket'], forceNew: true }); clients.push(client);
    await new Promise<void>((resolve, reject) => { client.once('connect', resolve); client.once('connect_error', reject); }); return client;
  }
  const join = (c: Client, nickname: string) => new Promise<Reply<{ selfId: string; state: WorldState }>>(resolve => c.emit('player:join', { nickname, color: COLORS[0].hex, appearance: DEFAULT_APPEARANCE }, resolve));
  const nextPositions = (c: Client) => new Promise<Player[]>(resolve => c.once('world:positions', resolve));
  async function actionOf(c: Client, id: string) { await nextPositions(c); return (await nextPositions(c)).find(p => p.id === id)?.action; }

  it('valida a lista fechada de emotes e ações', () => {
    expect(parseEmote('frog')).toBe('frog');
    expect(parseEmote('<b>')).toBeNull();
    expect(parseAction('dance')).toBe('dance');
    expect(parseAction(null)).toBeNull();
    expect(parseAction('fly')).toBeUndefined();
  });

  it('difunde emotes no mapa com intervalo mínimo', async () => {
    const a = await connect(), b = await connect();
    await join(a, 'Sapão'); await join(b, 'Lili');
    const received: EmoteId[] = [];
    b.on('player:emote', (id, emote) => { expect(id).toBe(a.id); received.push(emote); });
    a.emit('player:emote', 'heart'); a.emit('player:emote', 'frog'); a.emit('player:emote', 'invalid' as EmoteId);
    await delay(300);
    expect(received).toEqual(['heart']);
    await delay(500); a.emit('player:emote', 'fly'); await delay(200);
    expect(received).toEqual(['heart', 'fly']);
  });

  it('mantém dança até andar e encerra o aceno sozinho', async () => {
    const a = await connect(), b = await connect();
    await join(a, 'Sapão'); await join(b, 'Lili');
    a.emit('player:action', 'dance');
    expect(await actionOf(b, a.id!)).toBe('dance');
    a.emit('player:move', { x: 520, y: 520 });
    expect(await actionOf(b, a.id!)).toBeNull();
    await delay(300);
    a.emit('player:action', 'wave');
    expect(await actionOf(b, a.id!)).toBe('wave');
    await delay(WAVE_DURATION + 200);
    expect(await actionOf(b, a.id!)).toBeNull();
    a.emit('player:action', 'sit');
    expect(await actionOf(b, a.id!)).toBe('sit');
    a.emit('player:action', null);
    expect(await actionOf(b, a.id!)).toBeNull();
  }, 10_000);
});
