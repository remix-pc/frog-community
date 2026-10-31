import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { io, type Socket } from 'socket.io-client';
import { FrogStore } from '../server/frog-store';
import { createGameServer } from '../server/game';
import { earnedFliesText, fliesForScore, parseFrogRecord, type Wallet } from '../shared/frogs';
import { COLORS, DEFAULT_APPEARANCE, type ClientEvents, type Reply, type ServerEvents, type WorldState } from '../shared/protocol';
import type { FireflyState } from '../shared/firefly';
type Client = Socket<ServerEvents, ClientEvents>;

describe('armazenamento dos sapos', () => {
  let dir: string;
  beforeEach(async () => { dir = await mkdtemp(join(tmpdir(), 'frogs-')); });
  afterEach(async () => { await rm(dir, { recursive: true, force: true }); });

  it('converte pontos em moscas', () => {
    expect(fliesForScore(0)).toBe(0);
    expect(fliesForScore(95)).toBe(9);
    expect(earnedFliesText(10)).toBe(' e ganhou 1 mosca');
    expect(earnedFliesText(0)).toBe('');
  });

  it('guarda por apelido sem diferenciar maiúsculas e sobrevive ao reinício', async () => {
    const path = join(dir, 'frogs.json');
    const store = new FrogStore(path);
    expect(await store.get('Sapão')).toMatchObject({ flies: 0, inventory: [] });
    await Promise.all([1, 2, 3].map(() => store.update('Sapão', r => ({ ...r, flies: r.flies + 5 }))));
    expect((await store.get('SAPÃO')).flies).toBe(15);
    expect(await store.update('Sapão', () => 'Sem moscas suficientes.')).toEqual({ ok: false, error: 'Sem moscas suficientes.' });
    const reopened = new FrogStore(path);
    expect(await reopened.get('sapão')).toMatchObject({ nickname: 'Sapão', flies: 15 });
  });

  it('fica indisponível com arquivo inválido e não o sobrescreve', async () => {
    const path = join(dir, 'frogs.json');
    await writeFile(path, '[{"nickname":"Sapão","flies":-3}]', 'utf8');
    const store = new FrogStore(path);
    expect((await store.update('Sapão', r => ({ ...r, flies: 1 }))).ok).toBe(false);
    expect(store.available).toBe(false);
    expect(await readFile(path, 'utf8')).toBe('[{"nickname":"Sapão","flies":-3}]');
  });

  it('rejeita registros malformados', () => {
    const valid = { nickname: 'Lili', flies: 3, inventory: ['hat-leaf'], pet: null, friends: ['Sapão'], toca: [{ id: 'a1', itemId: 'rug', x: 10, y: 20 }] };
    expect(parseFrogRecord(valid)).toEqual(valid);
    expect(parseFrogRecord({ ...valid, inventory: ['<b>'] })).toBeNull();
    expect(parseFrogRecord({ ...valid, toca: [{ id: 'a1', itemId: 'rug', x: 'x', y: 0 }] })).toBeNull();
  });

  it('paga moscas ao fim de uma partida e envia a carteira ao entrar', async () => {
    let now = 0;
    const server = createGameServer({ frogPath: join(dir, 'frogs.json'), arcadeNow: () => now });
    const url = `http://127.0.0.1:${await server.listen(0, '127.0.0.1')}`;
    const client: Client = io(url, { transports: ['websocket'], forceNew: true });
    try {
      await new Promise<void>(resolve => client.once('connect', resolve));
      const firstWallet = new Promise<Wallet>(resolve => client.once('wallet:state', resolve));
      const joined = await new Promise<Reply<{ selfId: string; state: WorldState }>>(resolve => client.emit('player:join', { nickname: 'Pescador', color: COLORS[0].hex, appearance: DEFAULT_APPEARANCE }, resolve));
      expect(joined.ok).toBe(true);
      expect(await firstWallet).toEqual({ available: true, flies: 0, inventory: [] });
      // Walk to the firefly console, then score twice.
      client.emit('player:move', { x: 390, y: 625 });
      await new Promise(resolve => setTimeout(resolve, 2500));
      const started = await new Promise<Reply<FireflyState>>(resolve => client.emit('firefly:start', resolve));
      expect(started.ok).toBe(true);
      let state = (started as { ok: true; data: FireflyState }).data;
      for (let i = 0; i < 2; i++) {
        now += 300;
        const hit = await new Promise<Reply<FireflyState>>(resolve => client.emit('firefly:hit', { id: state.id, sequence: state.sequence, cell: state.target }, resolve));
        state = (hit as { ok: true; data: FireflyState }).data;
      }
      expect(state.score).toBe(20);
      const paid = new Promise<Wallet>(resolve => client.once('wallet:state', resolve));
      now += 60_000;
      expect(await paid).toEqual({ available: true, flies: 2, inventory: [] });
    } finally { client.disconnect(); await server.close(); }
  }, 10_000);
});
