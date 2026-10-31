import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join as joinPath } from 'node:path';
import { tmpdir } from 'node:os';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { io, type Socket } from 'socket.io-client';
import { createGameServer } from '../server/game';
import { parsePet, type PetId } from '../shared/shop';
import { COLORS, DEFAULT_APPEARANCE, type ClientEvents, type Player, type Reply, type ServerEvents, type WorldState } from '../shared/protocol';
type Client = Socket<ServerEvents, ClientEvents>;

describe('girinos de estimação', () => {
  let dir: string, path: string, server: ReturnType<typeof createGameServer>, url: string;
  const clients: Client[] = [];
  beforeEach(async () => {
    dir = await mkdtemp(joinPath(tmpdir(), 'pets-')); path = joinPath(dir, 'frogs.json');
    await writeFile(path, JSON.stringify([{ nickname: 'Tutor', flies: 0, inventory: ['pet-azul'], pet: null, friends: [], toca: [] }]), 'utf8');
    server = createGameServer({ frogPath: path }); url = `http://127.0.0.1:${await server.listen(0, '127.0.0.1')}`;
  });
  afterEach(async () => { clients.forEach(c => c.disconnect()); clients.length = 0; await server.close(); await rm(dir, { recursive: true, force: true }); });
  async function connect() {
    const client: Client = io(url, { transports: ['websocket'], forceNew: true }); clients.push(client);
    await new Promise<void>((resolve, reject) => { client.once('connect', resolve); client.once('connect_error', reject); }); return client;
  }
  const enter = (c: Client, nickname: string) => new Promise<Reply<{ selfId: string; state: WorldState }>>(resolve => c.emit('player:join', { nickname, color: COLORS[0].hex, appearance: DEFAULT_APPEARANCE }, resolve));
  const setPet = (c: Client, pet: PetId | null) => new Promise<Reply<PetId | null>>(resolve => c.emit('pet:set', pet, resolve));
  const nextPositions = (c: Client) => new Promise<Player[]>(resolve => c.once('world:positions', resolve));

  it('valida o catálogo de girinos', () => {
    expect(parsePet('azul')).toBe('azul');
    expect(parsePet(null)).toBeNull();
    expect(parsePet('dragão')).toBeUndefined();
  });

  it('só chama girinos adotados, mostra a todos e lembra ao voltar', async () => {
    const a = await connect(), b = await connect();
    await enter(a, 'Tutor'); await enter(b, 'Vizinho');
    expect(await setPet(a, 'rosa')).toEqual({ ok: false, error: 'Adote esse girino no Mercadinho do Brejo primeiro.' });
    expect(await setPet(b, 'azul')).toEqual({ ok: false, error: 'Adote esse girino no Mercadinho do Brejo primeiro.' });
    expect(await setPet(a, 'azul')).toEqual({ ok: true, data: 'azul' });
    expect((await nextPositions(b)).find(p => p.id === a.id)?.pet).toBe('azul');
    const left = new Promise<void>(resolve => server.io.sockets.sockets.get(a.id!)!.once('disconnect', () => resolve()));
    a.disconnect(); await left;
    const again = await connect();
    const joined = await enter(again, 'Tutor');
    expect(joined.ok && joined.data.state.players.find(p => p.id === again.id)?.pet).toBe('azul');
    expect(await setPet(again, null)).toEqual({ ok: true, data: null });
  });
});
