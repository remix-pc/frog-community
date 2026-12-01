import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join as joinPath } from 'node:path';
import { tmpdir } from 'node:os';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { io, type Socket } from 'socket.io-client';
import { createGameServer } from '../server/game';
import { FrogStore } from '../server/frog-store';
import { COLORS, DEFAULT_APPEARANCE, type CardPackResult, type ClientEvents, type MapId, type Player, type Reply, type ServerEvents } from '../shared/protocol';
import { CARD_MATCH, PACK, STARTER_DECK, type CardMatchView } from '../shared/cards';
import { ROOM_PORTALS } from '../shared/rooms';
import { GOLDEN_FLIES, GOLDEN_FLY } from '../shared/forest';
import type { Wallet } from '../shared/frogs';
type Client = Socket<ServerEvents, ClientEvents>;

describe('Cartas do Brejo e novos locais com clientes reais', () => {
  let dir: string, path: string, server: ReturnType<typeof createGameServer>, url: string, clock = 0;
  const clients: Client[] = [];
  beforeEach(async () => {
    dir = await mkdtemp(joinPath(tmpdir(), 'cards-')); path = joinPath(dir, 'frogs.json');
    await writeFile(path, JSON.stringify([
      { nickname: 'Ana', flies: 30, inventory: [], pet: null, friends: ['Bia'], toca: [] },
      { nickname: 'Bia', flies: 0, inventory: [], pet: null, friends: ['Ana'], toca: [], cards: ['fogo-2', 'fogo-3', 'fogo-5', 'fogo-7', 'fogo-9', 'fogo-11', 'fogo-12'] },
    ]), 'utf8');
    // A fixed roll makes packs and shuffles predictable.
    clock = 0;
    server = createGameServer({ frogPath: path, cardsRng: () => 0, cardsNow: () => Date.now() + clock }); url = `http://127.0.0.1:${await server.listen(0, '127.0.0.1')}`;
  });
  afterEach(async () => { clients.forEach(c => c.disconnect()); clients.length = 0; await server.close(); await rm(dir, { recursive: true, force: true }); });
  async function join(nickname: string) {
    const client: Client = io(url, { transports: ['websocket'], forceNew: true }); clients.push(client);
    await new Promise<void>((resolve, reject) => { client.once('connect', resolve); client.once('connect_error', reject); });
    const reply = await new Promise<Reply<unknown>>(resolve => client.emit('player:join', { nickname, color: COLORS[0].hex, appearance: DEFAULT_APPEARANCE }, resolve));
    expect(reply.ok).toBe(true);
    return client;
  }
  const ask = <T>(send: (done: (r: Reply<T>) => void) => void) => new Promise<Reply<T>>(resolve => send(resolve));
  const nextState = (c: Client, check: (v: CardMatchView) => boolean = () => true) => new Promise<CardMatchView>(resolve => {
    const handler = (view: CardMatchView) => { if (check(view)) { c.off('cards:state', handler); resolve(view); } };
    c.on('cards:state', handler);
  });
  const self = (c: Client, check: (p: Player) => boolean) => new Promise<Player>(resolve => {
    const handler = (ps: Player[]) => { const p = ps.find(p => p.id === c.id); if (p && check(p)) { c.off('world:positions', handler); resolve(p); } };
    c.on('world:positions', handler);
  });
  const travel = async (c: Client, destination: MapId) => {
    const arrived = new Promise<void>(resolve => c.on('world:state', state => { if (state.mapId === destination) resolve(); }));
    c.emit('player:move', ROOM_PORTALS.plaza.find(p => p.destination === destination)!.point);
    await arrived;
  };

  it('compra pacotes, devolve repetidas em moscas e salva a coleção', async () => {
    const ana = await join('Ana');
    expect(await ask<string[]>(done => ana.emit('cards:collection', done))).toEqual({ ok: true, data: expect.arrayContaining(STARTER_DECK) });
    const bought = await ask<CardPackResult>(done => ana.emit('cards:buyPack', done));
    expect(bought.ok).toBe(true);
    if (!bought.ok) return;
    // With a roll of 0 every card of the pack is agua-2, which the starter deck already has.
    expect(bought.data.got).toEqual(['agua-2', 'agua-2', 'agua-2']);
    expect(bought.data.refund).toBe(PACK.size * PACK.duplicateRefund);
    expect(bought.data.wallet.flies).toBe(30 - PACK.price + PACK.size * PACK.duplicateRefund);
    const bia = await join('Bia');
    expect(await ask<CardPackResult>(done => bia.emit('cards:buyPack', done))).toEqual({ ok: false, error: `Faltam ${PACK.price} moscas para comprar um pacote de cartas.` });
    await server.close();
    const saved = new FrogStore(path);
    expect((await saved.get('Ana')).cards).toEqual(expect.arrayContaining(STARTER_DECK));
    server = createGameServer({ frogPath: path }); url = `http://127.0.0.1:${await server.listen(0, '127.0.0.1')}`;
  });

  it('desafio entre amigos: aceitar, jogar até o fim e receber moscas', async () => {
    const ana = await join('Ana'), bia = await join('Bia');
    const invited = new Promise<{ id: string; nickname: string }>(resolve => bia.once('cards:invited', resolve));
    expect(await ask(done => ana.emit('cards:invite', 'Bia', done))).toEqual({ ok: true, data: undefined });
    const from = await invited; expect(from.nickname).toBe('Ana');
    const anaStart = nextState(ana), biaStart = nextState(bia);
    expect(await ask(done => bia.emit('cards:respond', from.id, true, done))).toEqual({ ok: true, data: undefined });
    let a = await anaStart, b = await biaStart;
    expect(a.rival.nickname).toBe('Bia'); expect(b.rival.nickname).toBe('Ana');
    // While dueling a frog cannot walk away.
    ana.emit('player:move', { x: 600, y: 490 });
    const wallet = new Promise<Wallet>(resolve => ana.on('wallet:state', w => { if (w.flies > 30) resolve(w); }));
    // Both always play their first card until someone completes a set.
    for (let i = 0; i < CARD_MATCH.maxRounds && a.status === 'playing'; i++) {
      // Skip the reveal pause instead of waiting for it.
      if (a.phase === 'reveal') { const next = nextState(ana, v => v.phase !== 'reveal'); clock += CARD_MATCH.revealMs; a = await next; }
      const done = nextState(ana, v => v.sequence > a.sequence && (v.phase !== 'choosing' || v.round > a.round));
      const playA = await ask<CardMatchView>(cb => ana.emit('cards:play', { id: a.id, sequence: a.sequence, index: 0 }, cb));
      expect(playA.ok).toBe(true);
      const playB = await ask<CardMatchView>(cb => bia.emit('cards:play', { id: a.id, sequence: 0, index: 0 }, cb));
      expect(playB.ok).toBe(true);
      a = await done;
    }
    expect(['won', 'lost', 'draw']).toContain(a.status);
    expect(a.reward).not.toBeNull();
    if (a.reward) expect((await wallet).flies).toBe(30 + a.reward);
    expect((await ask(done => ana.emit('cards:play', { id: a.id, sequence: a.sequence, index: 0 }, done))).ok).toBe(false);
  }, 60_000);

  it('duas almofadas da mesma mesa do dojo começam um duelo; sair conta como desistência', async () => {
    const ana = await join('Ana'), bia = await join('Bia');
    await Promise.all([travel(ana, 'dojo'), travel(bia, 'dojo')]);
    const anaStart = nextState(ana), biaStart = nextState(bia);
    expect(await ask(done => ana.emit('player:sit', 'dojo-1a', done))).toEqual({ ok: true, data: undefined });
    expect(await ask(done => bia.emit('player:sit', 'dojo-1a', done))).toEqual({ ok: false, error: 'Essa cadeira já está ocupada ou reservada.' });
    expect(await ask(done => bia.emit('player:sit', 'dojo-1b', done))).toEqual({ ok: true, data: undefined });
    const [a] = await Promise.all([anaStart, biaStart]);
    expect(a.status).toBe('playing');
    const seated = await self(ana, p => p.seatId === 'dojo-1a');
    expect(seated.facing).toBe(1);
    const end = nextState(bia, v => v.status !== 'playing');
    ana.disconnect();
    expect(await end).toMatchObject({ status: 'won', reason: 'forfeit', reward: CARD_MATCH.winReward });
    // The winner stands up so the table is free again.
    expect((await self(bia, p => p.seatId === null)).seatId).toBeNull();
  }, 60_000);

  it('moscas douradas da floresta pagam uma vez por dia', async () => {
    const ana = await join('Ana');
    const found = new Promise<string[]>(resolve => ana.once('forest:found', list => resolve(list)));
    await travel(ana, 'floresta');
    expect(await found).toEqual([]);
    const fly = GOLDEN_FLIES.find(f => f.id === 'g3')!;
    const caught = new Promise<[string[], string | null]>(resolve => ana.once('forest:found', (list, id) => resolve([list, id])));
    const paid = new Promise<Wallet>(resolve => ana.on('wallet:state', w => { if (w.flies === 30 + GOLDEN_FLY.reward) resolve(w); }));
    ana.emit('player:move', { x: fly.x, y: fly.y });
    expect(await caught).toEqual([['g3'], 'g3']);
    await paid;
    // Walking away and back does not pay again.
    ana.emit('player:move', { x: fly.x + 80, y: fly.y });
    await self(ana, p => !p.moving && p.x === fly.x + 80);
    ana.emit('player:move', { x: fly.x, y: fly.y });
    await self(ana, p => !p.moving && p.x === fly.x);
    await new Promise(resolve => setTimeout(resolve, 300));
    await server.close();
    expect((await new FrogStore(path).get('Ana')).flies).toBe(30 + GOLDEN_FLY.reward);
    server = createGameServer({ frogPath: path }); url = `http://127.0.0.1:${await server.listen(0, '127.0.0.1')}`;
  }, 60_000);
});
