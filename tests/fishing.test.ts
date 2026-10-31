import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { io, type Socket } from 'socket.io-client';
import { FishingRound } from '../server/fishing';
import { createGameServer } from '../server/game';
import { FISH, FISHING, fishForRoll, type FishingState } from '../shared/fishing';
import { COLORS, DEFAULT_APPEARANCE, type ClientEvents, type Reply, type ServerEvents, type WorldState } from '../shared/protocol';
import { isWalkable } from '../shared/world';
type Client = Socket<ServerEvents, ClientEvents>;

describe('regras da pescaria', () => {
  it('fica num ponto alcançável da margem', () => {
    expect(isWalkable(FISHING.interaction)).toBe(true);
  });

  it('sorteia peixes pela raridade', () => {
    expect(fishForRoll(0).id).toBe('lambari');
    expect(fishForRoll(0.6).id).toBe('tilapia');
    expect(fishForRoll(0.9).id).toBe('bagre');
    expect(fishForRoll(0.99).id).toBe('dourado');
  });

  it('lança, espera a mordida e só pontua dentro da janela', () => {
    let now = 0;
    const rolls = [0, 0.99, 0, 0.6, 0, 0];
    const round = new FishingRound(() => now, () => rolls.shift() ?? 0);
    const act = (action: 'cast' | 'reel') => round.act({ id: round.id, sequence: round.sequence, action });
    expect(act('reel')).toBe(false);
    expect(act('cast')).toBe(true);
    expect(round.phase).toBe('waiting');
    now += FISHING.biteMin - 1;
    expect(round.advance()).toBe(false);
    now += 1;
    expect(round.advance()).toBe(true);
    expect(round.phase).toBe('bite');
    now += 300;
    expect(act('reel')).toBe(true);
    expect(round.snapshot()).toMatchObject({ score: FISH[3].points, catches: 1, phase: 'idle', lastResult: { kind: 'caught', fish: 'dourado' } });
    now += 300;
    act('cast'); now += FISHING.biteMin; round.advance();
    now += FISHING.biteWindow;
    expect(round.advance()).toBe(true);
    expect(round.snapshot()).toMatchObject({ score: 60, phase: 'idle', lastResult: { kind: 'escaped' } });
    now += 300;
    act('cast'); now += 300;
    expect(act('reel')).toBe(true);
    expect(round.snapshot().lastResult).toEqual({ kind: 'early' });
    expect(act('cast')).toBe(false); // too soon after the previous attempt
    now = FISHING.duration;
    expect(round.snapshot().status).toBe('timeout');
  });

  it('recusa sequência desatualizada', () => {
    const round = new FishingRound(() => 0, () => 0);
    expect(round.act({ id: round.id, sequence: 5, action: 'cast' })).toBe(false);
    expect(round.act({ id: 'outro', sequence: 0, action: 'cast' })).toBe(false);
  });
});

describe('pescaria com clientes reais', () => {
  let server: ReturnType<typeof createGameServer>, url: string;
  const clients: Client[] = [];
  beforeEach(async () => { server = createGameServer(); url = `http://127.0.0.1:${await server.listen(0, '127.0.0.1')}`; });
  afterEach(async () => { clients.forEach(c => c.disconnect()); clients.length = 0; await server.close(); });
  async function connect() {
    const client: Client = io(url, { transports: ['websocket'], forceNew: true }); clients.push(client);
    await new Promise<void>((resolve, reject) => { client.once('connect', resolve); client.once('connect_error', reject); }); return client;
  }
  const join = (c: Client, nickname: string) => new Promise<Reply<{ selfId: string; state: WorldState }>>(resolve => c.emit('player:join', { nickname, color: COLORS[0].hex, appearance: DEFAULT_APPEARANCE }, resolve));
  const start = (c: Client) => new Promise<Reply<FishingState>>(resolve => c.emit('fishing:start', resolve));

  it('exige estar no píer e impede outro jogo ao mesmo tempo', async () => {
    const a = await connect();
    await join(a, 'Pescador');
    expect(await start(a)).toEqual({ ok: false, error: 'Chegue perto do píer para pescar.' });
    const arrived = new Promise<void>(resolve => a.on('world:positions', players => {
      const self = players.find(p => p.id === a.id);
      if (self && !self.moving && Math.hypot(self.x - FISHING.interaction.x, self.y - FISHING.interaction.y) < 1) resolve();
    }));
    a.emit('player:move', FISHING.interaction);
    await arrived;
    const started = await start(a);
    expect(started.ok).toBe(true);
    expect((await start(a)).ok).toBe(false);
    expect((await new Promise<Reply>(resolve => a.emit('firefly:start', resolve as never))).ok).toBe(false);
    const state = (started as { ok: true; data: FishingState }).data;
    const cast = await new Promise<Reply<FishingState>>(resolve => a.emit('fishing:act', { id: state.id, sequence: state.sequence, action: 'cast' }, resolve));
    expect(cast.ok && cast.data.phase).toBe('waiting');
    const bite = await new Promise<FishingState>(resolve => a.on('fishing:state', s => { if (s.phase === 'bite') resolve(s); }));
    const reel = await new Promise<Reply<FishingState>>(resolve => a.emit('fishing:act', { id: bite.id, sequence: bite.sequence, action: 'reel' }, resolve));
    expect(reel.ok && reel.data.catches).toBe(1);
    a.emit('fishing:leave');
    await new Promise(resolve => setTimeout(resolve, 100));
    expect((await start(a)).ok).toBe(true);
  }, 10_000);
});
