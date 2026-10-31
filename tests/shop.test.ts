import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join as joinPath } from 'node:path';
import { tmpdir } from 'node:os';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { io, type Socket } from 'socket.io-client';
import { createGameServer } from '../server/game';
import { FrogStore } from '../server/frog-store';
import { canWear, SHOP, SHOP_ITEMS, wearableOnly } from '../shared/shop';
import { COLORS, DEFAULT_APPEARANCE, type Appearance, type ClientEvents, type Reply, type ServerEvents, type WorldState } from '../shared/protocol';
import type { Wallet } from '../shared/frogs';
import { isWalkable } from '../shared/world';
type Client = Socket<ServerEvents, ClientEvents>;

describe('catálogo da loja', () => {
  it('vende só peças pagas e fica num lugar alcançável', () => {
    expect(SHOP_ITEMS.every(item => item.price > 0)).toBe(true);
    expect(SHOP_ITEMS.map(item => item.id)).toContain('hat-lilypad');
    expect(isWalkable(SHOP.interaction)).toBe(true);
    expect(isWalkable({ x: SHOP.x, y: SHOP.y })).toBe(false);
  });
  it('permite peças grátis e exige posse das pagas', () => {
    const look: Appearance = { outfit: 'tshirt', glasses: 'star', hat: 'lilypad' };
    expect(canWear(look, [])).toBe(false);
    expect(canWear(look, ['glasses-star', 'hat-lilypad'])).toBe(true);
    expect(wearableOnly(look, ['hat-lilypad'])).toEqual({ outfit: 'tshirt', glasses: null, hat: 'lilypad' });
  });
});

describe('compras com clientes reais', () => {
  let dir: string, path: string, server: ReturnType<typeof createGameServer>, url: string;
  const clients: Client[] = [];
  beforeEach(async () => {
    dir = await mkdtemp(joinPath(tmpdir(), 'shop-')); path = joinPath(dir, 'frogs.json');
    await writeFile(path, JSON.stringify([{ nickname: 'Rico', flies: 70, inventory: [], pet: null, friends: [], toca: [] }]), 'utf8');
    server = createGameServer({ frogPath: path }); url = `http://127.0.0.1:${await server.listen(0, '127.0.0.1')}`;
  });
  afterEach(async () => { clients.forEach(c => c.disconnect()); clients.length = 0; await server.close(); await rm(dir, { recursive: true, force: true }); });
  async function connect() {
    const client: Client = io(url, { transports: ['websocket'], forceNew: true }); clients.push(client);
    await new Promise<void>((resolve, reject) => { client.once('connect', resolve); client.once('connect_error', reject); }); return client;
  }
  async function join(c: Client, nickname: string, appearance: Appearance = DEFAULT_APPEARANCE) {
    const wallet = new Promise<Wallet>(resolve => c.once('wallet:state', resolve));
    const reply = await new Promise<Reply<{ selfId: string; state: WorldState }>>(resolve => c.emit('player:join', { nickname, color: COLORS[0].hex, appearance }, resolve));
    return { reply, wallet: await wallet };
  }
  const buy = (c: Client, id: string) => new Promise<Reply<Wallet>>(resolve => c.emit('shop:buy', id, resolve));
  const wear = (c: Client, look: Appearance) => new Promise<Reply<Appearance>>(resolve => c.emit('player:appearance', look, resolve));

  it('compra com moscas, recusa repetição e falta de saldo, e libera a peça', async () => {
    const a = await connect();
    const { reply, wallet } = await join(a, 'Rico', { outfit: null, glasses: null, hat: 'lilypad' });
    expect(wallet).toEqual({ available: true, flies: 70, inventory: [] });
    expect(reply.ok && reply.data.state.players[0].appearance.hat).toBeNull();
    expect((await wear(a, { ...DEFAULT_APPEARANCE, hat: 'lilypad' })).ok).toBe(false);
    expect(await buy(a, 'hat-lilypad')).toEqual({ ok: true, data: { available: true, flies: 40, inventory: ['hat-lilypad'] } });
    expect(await buy(a, 'hat-lilypad')).toEqual({ ok: false, error: 'Você já tem esse item.' });
    expect(await buy(a, 'outfit-floral')).toEqual({ ok: false, error: 'Faltam 20 moscas para comprar Camisa florida.' });
    expect(await buy(a, 'nada')).toEqual({ ok: false, error: 'Esse item não está à venda.' });
    expect(await wear(a, { ...DEFAULT_APPEARANCE, hat: 'lilypad' })).toEqual({ ok: true, data: { ...DEFAULT_APPEARANCE, hat: 'lilypad' } });
    expect((await new FrogStore(path).get('rico')).inventory).toEqual(['hat-lilypad']);
  });

  it('quem não tem moscas não compra', async () => {
    const a = await connect();
    await join(a, 'Pobre');
    expect(await buy(a, 'hat-lilypad')).toEqual({ ok: false, error: 'Faltam 30 moscas para comprar Vitória-régia.' });
  });
});
