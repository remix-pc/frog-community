import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join as joinPath } from 'node:path';
import { tmpdir } from 'node:os';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { io, type Socket } from 'socket.io-client';
import { createGameServer } from '../server/game';
import { FrogStore } from '../server/frog-store';
import { parseLayout, TOCA, tocaMapId } from '../shared/toca';
import { findPath, isWalkable } from '../shared/world';
import type { FriendStatus, Furniture } from '../shared/frogs';
import { COLORS, DEFAULT_APPEARANCE, type ClientEvents, type Reply, type ServerEvents, type WorldState } from '../shared/protocol';
type Client = Socket<ServerEvents, ClientEvents>;

describe('regras da toca', () => {
  it('tem piso, porta e caminho próprios', () => {
    const toca = tocaMapId('Lili');
    expect(toca).toBe('toca:lili');
    expect(isWalkable(TOCA.arrival, toca)).toBe(true);
    expect(isWalkable({ x: 100, y: 200 }, toca)).toBe(false);
    expect(findPath(TOCA.arrival, { x: 300, y: 320 }, toca)).not.toBeNull();
  });
  it('aceita só móveis próprios, uma vez cada, no piso', () => {
    const inventory = ['furniture-rug', 'furniture-plant'];
    expect(parseLayout([{ itemId: 'rug', x: 500.4, y: 500 }], inventory)).toEqual([{ id: 'rug', itemId: 'rug', x: 500, y: 500 }]);
    expect(parseLayout([{ itemId: 'sofa', x: 500, y: 500 }], inventory)).toBeNull();
    expect(parseLayout([{ itemId: 'rug', x: 500, y: 500 }, { itemId: 'rug', x: 600, y: 500 }], inventory)).toBeNull();
    expect(parseLayout([{ itemId: 'plant', x: 50, y: 500 }], inventory)).toBeNull();
  });
});

describe('amigos e tocas com clientes reais', () => {
  let dir: string, path: string, server: ReturnType<typeof createGameServer>, url: string;
  const clients: Client[] = [];
  beforeEach(async () => {
    dir = await mkdtemp(joinPath(tmpdir(), 'toca-')); path = joinPath(dir, 'frogs.json');
    await writeFile(path, JSON.stringify([{ nickname: 'Lili', flies: 0, inventory: ['furniture-rug'], pet: null, friends: [], toca: [] }]), 'utf8');
    server = createGameServer({ frogPath: path }); url = `http://127.0.0.1:${await server.listen(0, '127.0.0.1')}`;
  });
  afterEach(async () => { clients.forEach(c => c.disconnect()); clients.length = 0; await server.close(); await rm(dir, { recursive: true, force: true }); });
  async function enter(nickname: string) {
    const client: Client = io(url, { transports: ['websocket'], forceNew: true }); clients.push(client);
    await new Promise<void>((resolve, reject) => { client.once('connect', resolve); client.once('connect_error', reject); });
    const reply = await new Promise<Reply<{ selfId: string; state: WorldState }>>(resolve => client.emit('player:join', { nickname, color: COLORS[0].hex, appearance: DEFAULT_APPEARANCE }, resolve));
    expect(reply.ok).toBe(true);
    return client;
  }
  const ask = <T = undefined>(emit: (done: (r: Reply<T>) => void) => void) => new Promise<Reply<T>>(emit);
  const nextFriends = (c: Client) => new Promise<FriendStatus[]>(resolve => c.once('friends:state', resolve));
  const nextWorld = (c: Client) => new Promise<WorldState>(resolve => c.once('world:state', resolve));

  it('faz amizade com pedido e aceite, mostra onde o amigo está e lembra depois', async () => {
    const lili = await enter('Lili'), sapao = await enter('Sapão');
    const requested = new Promise<{ id: string; nickname: string }>(resolve => sapao.once('friend:requested', resolve));
    expect(await ask(done => lili.emit('friend:request', sapao.id!, done))).toEqual({ ok: true, data: undefined });
    expect(await ask(done => lili.emit('friend:request', sapao.id!, done))).toMatchObject({ ok: false });
    expect(await requested).toEqual({ id: lili.id, nickname: 'Lili' });
    const liliFriends = nextFriends(lili);
    expect(await ask(done => sapao.emit('friend:respond', lili.id!, true, done))).toEqual({ ok: true, data: undefined });
    expect(await liliFriends).toEqual([{ nickname: 'Sapão', online: true, place: 'Na praça' }]);
    expect((await new FrogStore(path).get('sapão')).friends).toEqual(['Lili']);
    expect(await ask(done => sapao.emit('friend:respond', lili.id!, true, done))).toEqual({ ok: false, error: 'Esse pedido de amizade expirou.' });
    // Leaving updates the friend's list.
    const offline = nextFriends(lili);
    sapao.disconnect();
    expect(await offline).toEqual([{ nickname: 'Sapão', online: false, place: null }]);
  });

  it('abre a toca para o dono e amigos, decora e isola a conversa', async () => {
    const lili = await enter('Lili'), sapao = await enter('Sapão'), estranho = await enter('Estranho');
    const own = nextWorld(lili);
    expect(await ask(done => lili.emit('toca:enter', null, done))).toEqual({ ok: true, data: undefined });
    expect(await own).toMatchObject({ mapId: 'toca:lili', toca: { owner: 'Lili', furniture: [] } });
    expect(await ask(done => estranho.emit('toca:enter', 'Lili', done))).toEqual({ ok: false, error: 'Só amigos de Lili podem visitar essa toca.' });
    expect(await ask(done => estranho.emit('friend:goto', 'Lili', done))).toMatchObject({ ok: false });

    const requested = new Promise(resolve => sapao.once('friend:requested', resolve));
    await ask(done => lili.emit('friend:request', sapao.id!, done)); await requested;
    await ask(done => sapao.emit('friend:respond', lili.id!, true, done));

    const visit = nextWorld(sapao);
    expect(await ask(done => sapao.emit('friend:goto', 'Lili', done))).toEqual({ ok: true, data: undefined });
    expect((await visit).mapId).toBe('toca:lili');

    const furniture = new Promise(resolve => sapao.once('toca:furniture', resolve));
    expect(await ask<Furniture[]>(done => sapao.emit('toca:layout', [], done))).toMatchObject({ ok: false });
    expect(await ask<Furniture[]>(done => lili.emit('toca:layout', [{ id: 'rug', itemId: 'sofa', x: 500, y: 500 }], done))).toMatchObject({ ok: false });
    expect(await ask<Furniture[]>(done => lili.emit('toca:layout', [{ id: 'rug', itemId: 'rug', x: 500, y: 500 }], done))).toMatchObject({ ok: true });
    expect(await furniture).toEqual([{ id: 'rug', itemId: 'rug', x: 500, y: 500 }]);

    const outside: string[] = [];
    estranho.on('chat:message', message => outside.push(message.text));
    const heard = new Promise<string>(resolve => sapao.once('chat:message', message => resolve(message.text)));
    await ask(done => lili.emit('chat:send', 'Bem-vindo à minha toca!', done));
    expect(await heard).toBe('Bem-vindo à minha toca!');
    expect(outside).toEqual([]);

    // Walking out through the door returns to the plaza.
    const back = nextWorld(lili);
    lili.emit('player:move', TOCA.door);
    expect((await back).mapId).toBe('plaza');
  }, 15_000);
});
