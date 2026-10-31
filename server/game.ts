import express from 'express';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { Server } from 'socket.io';
import { EMOTE_COOLDOWN, parseAction, parseAppearance, parseEmote, parseMessage, parseProfile, WAVE_DURATION, type ClientEvents, type ServerEvents, type Player, type Point, type ChatMessage, type MapId, type WorldState } from '../shared/protocol.js';
import { findPath, isWalkable, SPAWN, WORLD } from '../shared/world.js';
import { atPortal, CINEMA_SEATS, portalOf } from '../shared/cinema.js';
import { isTocaMap, parseLayout, TOCA, tocaMapId } from '../shared/toca.js';
import { ARCADE, arcadeDistance, nicknameKey } from '../shared/arcade.js';
import { FIREFLY } from '../shared/firefly.js';
import { MUD, parseMudTarget } from '../shared/mud.js';
import { ArcadeRound, ArcadeScoreStore } from './arcade.js';
import { FireflyRound } from './firefly.js';
import { FrogStore } from './frog-store.js';
import { FishingRound } from './fishing.js';
import { FISHING } from '../shared/fishing.js';
import { canWear, ownsPet, parsePet, PETS, shopItem, wearableOnly } from '../shared/shop.js';
import { fliesForScore, MAX_FRIENDS, walletOf } from '../shared/frogs.js';

export function createGameServer(options: { scorePath?: string; frogPath?: string; arcadeNow?: () => number } = {}) {
  const app = express();
  const http = createServer(app);
  const io = new Server<ClientEvents, ServerEvents>(http, { maxHttpBufferSize: 8192 });
  const players = new Map<string, Player>();
  const paths = new Map<string, Point[]>();
  // Burrow histories exist only while someone is inside.
  const histories = new Map<MapId, ChatMessage[]>([['plaza', []], ['cinema', []]]);
  const tocaOwnerNames = new Map<MapId, string>();
  const pendingFriends = new Map<string, Set<string>>();
  // Includes both occupied seats and reservations made while walking to a seat.
  const seatOwners = new Map<string, string>();
  const pendingSeats = new Map<string, string>();
  // A wave is a short gesture; other actions last until the frog moves.
  const waveEnds = new Map<string, number>();
  const occupants = (mapId: MapId) => [...players.values()].filter(p => p.mapId === mapId);
  const snapshot = (mapId: MapId): WorldState => {
    const state: WorldState = { mapId, players: occupants(mapId), messages: [...histories.get(mapId) ?? []] };
    if (isTocaMap(mapId)) state.toca = { owner: tocaOwnerNames.get(mapId) ?? '', furniture: frogs.peek(mapId.slice(5))?.toca ?? [] };
    return state;
  };
  const forgetIfEmpty = (mapId: MapId) => {
    if (!isTocaMap(mapId) || occupants(mapId).length) return;
    histories.delete(mapId); tocaOwnerNames.delete(mapId);
  };
  const online = (nickname: string) => [...players.values()].find(p => nicknameKey(p.nickname) === nicknameKey(nickname));
  const friendsOf = (nickname: string) => frogs.peek(nickname)?.friends ?? [];
  const areFriends = (a: string, b: string) => friendsOf(a).some(name => nicknameKey(name) === nicknameKey(b));
  const placeLabel = (mapId: MapId) => mapId === 'plaza' ? 'Na praça' : mapId === 'cinema' ? 'No cinema' : `Na toca de ${tocaOwnerNames.get(mapId) ?? 'alguém'}`;
  const sendFriends = (player: Player) => io.to(player.id).emit('friends:state', friendsOf(player.nickname).map(name => {
    const friend = online(name);
    return { nickname: friend?.nickname ?? name, online: !!friend, place: friend ? placeLabel(friend.mapId) : null };
  }));
  const notifyFriendsOf = (player: Player) => { for (const name of friendsOf(player.nickname)) { const friend = online(name); if (friend) sendFriends(friend); } };
  // Owners always enter their own burrow; everyone else must be on the owner's friend list.
  const canVisit = (player: Player, mapId: MapId) => !isTocaMap(mapId) || mapId === tocaMapId(player.nickname) || areFriends(mapId.slice(5), player.nickname);
  const releaseSeat = (player: Player) => {
    for (const [seatId, owner] of seatOwners) if (owner === player.id) seatOwners.delete(seatId);
    pendingSeats.delete(player.id);
    player.seatId = null;
  };
  const rounds = new Map<string, ArcadeRound>();
  const fireflyRounds = new Map<string, FireflyRound>();
  const fishingRounds = new Map<string, FishingRound>();
  const playing = (id: string) => rounds.has(id) || fireflyRounds.has(id) || fishingRounds.has(id);
  const scores = new ArcadeScoreStore(options.scorePath);
  const frogs = new FrogStore(options.frogPath);
  const sendWallet = async (player: Player) => {
    const record = await frogs.get(player.nickname);
    if (players.get(player.id) === player) io.to(player.id).emit('wallet:state', walletOf(record, frogs.available));
  };
  // Every finished minigame counts for the shared ranking and pays one fly per 10 points.
  const reward = (player: Player | undefined, score: number) => {
    if (!player) return;
    void scores.record(player.nickname, score).then(async () => {
      for (const current of players.values()) io.to(current.id).emit('arcade:ranking', await scores.ranking(current.nickname));
    });
    const flies = fliesForScore(score);
    if (flies) void frogs.update(player.nickname, record => ({ ...record, flies: record.flies + flies })).then(() => sendWallet(player));
  };
  const finishRound = (id: string, round: ArcadeRound) => {
    if (rounds.get(id) !== round || round.status === 'playing') return;
    rounds.delete(id);
    io.to(id).emit('arcade:state', round.snapshot());
    reward(players.get(id), round.score);
  };
  const finishFirefly = (id: string, round: FireflyRound) => {
    if (fireflyRounds.get(id) !== round || round.status === 'playing') return;
    fireflyRounds.delete(id);
    io.to(id).emit('firefly:state', round.snapshot());
    reward(players.get(id), round.score);
  };
  const finishFishing = (id: string, round: FishingRound) => {
    if (fishingRounds.get(id) !== round || round.status === 'playing') return;
    fishingRounds.delete(id);
    io.to(id).emit('fishing:state', round.snapshot());
    reward(players.get(id), round.score);
  };
  const moveTo = (player: Player, destination: MapId, at: Point) => {
    const socket = io.sockets.sockets.get(player.id);
    if (!socket) return;
    const previousMap = player.mapId;
    paths.delete(player.id);
    releaseSeat(player);
    player.action = null; waveEnds.delete(player.id);
    void socket.leave(previousMap);
    io.to(previousMap).emit('player:left', player.id);
    player.mapId = destination;
    player.x = at.x; player.y = at.y; player.moving = false;
    forgetIfEmpty(previousMap);
    if (!histories.has(destination)) histories.set(destination, []);
    void socket.join(destination);
    socket.emit('world:state', snapshot(destination));
    socket.to(destination).emit('player:joined', player);
    notifyFriendsOf(player);
  };
  const befriend = async (a: Player, b: Player) => {
    const result = await frogs.transaction([a.nickname, b.nickname], records => {
      if (records.some(r => r.friends.length >= MAX_FRIENDS)) return 'A lista de amigos está cheia.';
      const add = (list: string[], name: string) => list.some(n => nicknameKey(n) === nicknameKey(name)) ? list : [...list, name];
      return [{ ...records[0], friends: add(records[0].friends, b.nickname) }, { ...records[1], friends: add(records[1].friends, a.nickname) }];
    });
    if (!result.ok) return result;
    for (const [player, other] of [[a, b], [b, a]] as const) {
      if (players.get(player.id) !== player) continue;
      sendFriends(player); io.to(player.id).emit('friend:added', other.nickname);
    }
    return { ok: true as const, data: undefined };
  };
  app.get('/health', (_req, res) => res.json({ status: 'ok', players: players.size }));
  app.use(express.static(resolve('dist')));
  io.on('connection', socket => {
    let lastMessage = 0, lastMove = 0, lastEmote = 0, lastMud = 0;
    const leave = () => {
      rounds.delete(socket.id);
      fireflyRounds.delete(socket.id);
      fishingRounds.delete(socket.id);
      paths.delete(socket.id);
      waveEnds.delete(socket.id);
      pendingFriends.delete(socket.id);
      for (const requests of pendingFriends.values()) requests.delete(socket.id);
      const player = players.get(socket.id);
      if (player) {
        releaseSeat(player);
        players.delete(socket.id);
        io.to(player.mapId).emit('player:left', socket.id);
        void socket.leave(player.mapId);
        forgetIfEmpty(player.mapId);
        notifyFriendsOf(player);
      }
    };
    socket.on('player:join', (input, reply) => {
      if (typeof reply !== 'function') return;
      const profile = parseProfile(input);
      if (!profile) return reply({ ok: false, error: 'Use um apelido de 3 a 20 letras, números, espaços, _ ou - e escolha uma cor.' });
      if (players.has(socket.id)) return reply({ ok: false, error: 'Você já está na praça.' });
      if (players.size >= 20) return reply({ ok: false, error: 'A praça está cheia! Tente novamente em instantes.' });
      if ([...players.values()].some(p => p.nickname.toLocaleLowerCase('pt-BR') === profile.nickname.toLocaleLowerCase('pt-BR'))) return reply({ ok: false, error: 'Esse apelido já está no brejo. Escolha outro.' });
      const index = players.size;
      const saved = frogs.peek(profile.nickname), inventory = saved?.inventory ?? [];
      const pet = PETS.find(p => p.id === saved?.pet && ownsPet(p.id, inventory))?.id ?? null;
      const player: Player = { ...profile, appearance: wearableOnly(profile.appearance, inventory), pet, id: socket.id, x: SPAWN.x + (index % 5) * 28 - 56, y: SPAWN.y + Math.floor(index / 5) * 24, moving: false, facing: 1, mapId: 'plaza', seatId: null, action: null };
      players.set(socket.id, player);
      void socket.join('plaza');
      reply({ ok: true, data: { selfId: socket.id, state: snapshot('plaza') } });
      socket.to('plaza').emit('player:joined', player);
      void sendWallet(player);
      sendFriends(player); notifyFriendsOf(player);
    });
    socket.on('friend:request', (targetId, reply) => {
      if (typeof reply !== 'function') return;
      const player = players.get(socket.id), target = typeof targetId === 'string' ? players.get(targetId) : undefined;
      if (!player) return reply({ ok: false, error: 'Entre na praça para fazer amigos.' });
      if (!target || target === player) return reply({ ok: false, error: 'Esse sapo não está mais por aqui.' });
      if (!frogs.available) return reply({ ok: false, error: 'Os dados do brejo estão indisponíveis agora.' });
      if (areFriends(player.nickname, target.nickname)) return reply({ ok: false, error: `Você e ${target.nickname} já são amigos.` });
      // Two frogs asking each other become friends right away.
      if (pendingFriends.get(player.id)?.delete(target.id)) { void befriend(player, target).then(reply); return; }
      const requests = pendingFriends.get(target.id) ?? new Set<string>();
      if (requests.has(player.id)) return reply({ ok: false, error: 'Pedido já enviado. Aguarde a resposta.' });
      pendingFriends.set(target.id, requests.add(player.id));
      io.to(target.id).emit('friend:requested', { id: player.id, nickname: player.nickname });
      reply({ ok: true, data: undefined });
    });
    socket.on('friend:respond', (requesterId, accept, reply) => {
      if (typeof reply !== 'function') return;
      const player = players.get(socket.id), requester = typeof requesterId === 'string' ? players.get(requesterId) : undefined;
      if (!player || !requester || !pendingFriends.get(player.id)?.delete(requester.id)) return reply({ ok: false, error: 'Esse pedido de amizade expirou.' });
      if (accept !== true) return reply({ ok: true, data: undefined });
      void befriend(player, requester).then(reply);
    });
    socket.on('friend:remove', (nickname, reply) => {
      if (typeof reply !== 'function') return;
      const player = players.get(socket.id);
      if (!player || typeof nickname !== 'string' || !areFriends(player.nickname, nickname)) return reply({ ok: false, error: 'Esse sapo não está na sua lista.' });
      const other = frogs.peek(nickname)?.nickname ?? nickname;
      void frogs.transaction([player.nickname, other], records => records.map((record, index) => ({
        ...record, friends: record.friends.filter(name => nicknameKey(name) !== nicknameKey(index ? player.nickname : other))
      }))).then(result => {
        if (!result.ok) return reply(result);
        sendFriends(player);
        const friend = online(other); if (friend) sendFriends(friend);
        reply({ ok: true, data: undefined });
      });
    });
    socket.on('friend:goto', (nickname, reply) => {
      if (typeof reply !== 'function') return;
      const player = players.get(socket.id), friend = typeof nickname === 'string' ? online(nickname) : undefined;
      if (!player) return reply({ ok: false, error: 'Entre na praça primeiro.' });
      if (!friend || !areFriends(player.nickname, friend.nickname)) return reply({ ok: false, error: 'Esse amigo não está online.' });
      if (playing(socket.id)) return reply({ ok: false, error: 'Termine a partida antes de sair daqui.' });
      if (!canVisit(player, friend.mapId)) return reply({ ok: false, error: `${friend.nickname} está numa toca onde você não é amigo do dono.` });
      const beside = [{ x: friend.x + 40, y: friend.y }, { x: friend.x - 40, y: friend.y }, { x: friend.x, y: friend.y + 30 }].find(p => isWalkable(p, friend.mapId)) ?? { x: friend.x, y: friend.y };
      if (friend.mapId === player.mapId) {
        const path = findPath(player, beside, player.mapId);
        if (!path) return reply({ ok: false, error: 'Não foi possível chegar até lá.' });
        releaseSeat(player); player.action = null; paths.set(player.id, path);
      } else moveTo(player, friend.mapId, beside);
      reply({ ok: true, data: undefined });
    });
    socket.on('toca:enter', (owner, reply) => {
      if (typeof reply !== 'function') return;
      const player = players.get(socket.id);
      if (!player) return reply({ ok: false, error: 'Entre na praça primeiro.' });
      if (playing(socket.id)) return reply({ ok: false, error: 'Termine a partida antes de ir para a toca.' });
      if (owner !== null && typeof owner !== 'string') return reply({ ok: false, error: 'Toca desconhecida.' });
      const own = owner === null || nicknameKey(owner) === nicknameKey(player.nickname);
      const ownerName = own ? player.nickname : frogs.peek(owner!)?.nickname;
      if (!ownerName) return reply({ ok: false, error: 'Essa toca não existe.' });
      const mapId = tocaMapId(ownerName);
      if (!canVisit(player, mapId)) return reply({ ok: false, error: `Só amigos de ${ownerName} podem visitar essa toca.` });
      if (player.mapId !== mapId) {
        if (!tocaOwnerNames.has(mapId)) tocaOwnerNames.set(mapId, ownerName);
        moveTo(player, mapId, TOCA.arrival);
      }
      reply({ ok: true, data: undefined });
    });
    socket.on('toca:layout', (input, reply) => {
      if (typeof reply !== 'function') return;
      const player = players.get(socket.id);
      if (!player || player.mapId !== tocaMapId(player.nickname)) return reply({ ok: false, error: 'Decore a sua toca estando dentro dela.' });
      const layout = parseLayout(input, frogs.inventory(player.nickname));
      if (!layout) return reply({ ok: false, error: 'Use móveis que você tem, cada um uma vez, dentro da toca.' });
      void frogs.update(player.nickname, record => ({ ...record, toca: layout })).then(result => {
        if (!result.ok) return reply(result);
        io.to(tocaMapId(player.nickname)).emit('toca:furniture', layout);
        reply({ ok: true, data: layout });
      });
    });
    socket.on('player:appearance', (input, reply) => {
      if (typeof reply !== 'function') return;
      const player = players.get(socket.id);
      if (!player) return reply({ ok: false, error: 'Entre na praça para personalizar seu sapo.' });
      if (playing(socket.id)) return reply({ ok: false, error: 'Termine a partida antes de personalizar seu sapo.' });
      const appearance = parseAppearance(input);
      if (!appearance) return reply({ ok: false, error: 'Escolha roupas e acessórios disponíveis.' });
      if (!canWear(appearance, frogs.inventory(player.nickname))) return reply({ ok: false, error: 'Compre essa peça no Mercadinho do Brejo primeiro.' });
      player.appearance = appearance;
      reply({ ok: true, data: appearance });
      io.to(player.mapId).emit('player:appearance', player.id, appearance);
    });
    socket.on('shop:buy', (itemId, reply) => {
      if (typeof reply !== 'function') return;
      const player = players.get(socket.id), item = shopItem(itemId);
      if (!player) return reply({ ok: false, error: 'Entre na praça para fazer compras.' });
      if (!item) return reply({ ok: false, error: 'Esse item não está à venda.' });
      void frogs.update(player.nickname, record => {
        if (record.inventory.includes(item.id)) return 'Você já tem esse item.';
        const missing = item.price - record.flies;
        if (missing > 0) return `Faltam ${missing} ${missing === 1 ? 'mosca' : 'moscas'} para comprar ${item.name}.`;
        return { ...record, flies: record.flies - item.price, inventory: [...record.inventory, item.id] };
      }).then(result => {
        if (!result.ok) return reply(result);
        const wallet = walletOf(result.record);
        reply({ ok: true, data: wallet });
        if (players.get(socket.id) === player) socket.emit('wallet:state', wallet);
      });
    });
    socket.on('pet:set', (input, reply) => {
      if (typeof reply !== 'function') return;
      const player = players.get(socket.id), pet = parsePet(input);
      if (!player) return reply({ ok: false, error: 'Entre na praça para chamar seu girino.' });
      if (pet === undefined) return reply({ ok: false, error: 'Esse girino não existe.' });
      void frogs.update(player.nickname, record => ownsPet(pet, record.inventory) ? { ...record, pet } : 'Adote esse girino no Mercadinho do Brejo primeiro.').then(result => {
        if (!result.ok) return reply(result);
        // Positions snapshots carry the pet to everyone on the map.
        if (players.get(socket.id) === player) player.pet = pet;
        reply({ ok: true, data: pet });
      });
    });
    socket.on('player:move', destination => {
      const player = players.get(socket.id), now = Date.now();
      if (!player || playing(socket.id) || now - lastMove < 80) return;
      lastMove = now;
      if (!destination || typeof destination.x !== 'number' || typeof destination.y !== 'number') return;
      const path = findPath(player, destination, player.mapId);
      if (!path) { socket.emit('game:error', 'Escolha um ponto no caminho ou na grama.'); return; }
      releaseSeat(player);
      player.action = null;
      paths.set(socket.id, path);
    });
    socket.on('player:emote', input => {
      const player = players.get(socket.id), emote = parseEmote(input), now = Date.now();
      if (!player || !emote || now - lastEmote < EMOTE_COOLDOWN) return;
      lastEmote = now;
      io.to(player.mapId).emit('player:emote', player.id, emote);
    });
    socket.on('mud:throw', input => {
      const player = players.get(socket.id), now = Date.now();
      if (!player || player.seatId || playing(socket.id) || now - lastMud < MUD.cooldown) return;
      const to = parseMudTarget(input, player);
      if (!to) return;
      lastMud = now;
      if (Math.abs(to.x - player.x) > 0.1) player.facing = to.x >= player.x ? 1 : -1;
      io.to(player.mapId).emit('mud:thrown', { id: randomUUID(), playerId: player.id, from: { x: player.x, y: player.y - MUD.launchHeight }, to });
    });
    socket.on('player:action', input => {
      const player = players.get(socket.id), action = parseAction(input);
      if (!player || action === undefined || player.seatId || pendingSeats.has(player.id) || playing(socket.id)) return;
      paths.delete(socket.id); player.moving = false;
      player.action = action;
      if (action === 'wave') waveEnds.set(player.id, Date.now() + WAVE_DURATION); else waveEnds.delete(player.id);
    });
    socket.on('player:sit', (seatId, reply) => {
      if (typeof reply !== 'function') return;
      const player = players.get(socket.id);
      if (!player || player.mapId !== 'cinema') return reply({ ok: false, error: 'Entre no cinema para sentar.' });
      if (playing(socket.id)) return reply({ ok: false, error: 'Termine a partida antes de sentar.' });
      const seat = CINEMA_SEATS.find(s => s.id === seatId);
      if (!seat) return reply({ ok: false, error: 'Escolha uma cadeira do cinema.' });
      const owner = seatOwners.get(seat.id);
      if (owner && owner !== player.id) return reply({ ok: false, error: 'Essa cadeira já está ocupada ou reservada.' });
      if (player.seatId === seat.id || pendingSeats.get(player.id) === seat.id) return reply({ ok: true, data: undefined });
      const now = Date.now();
      if (now - lastMove < 80) return reply({ ok: false, error: 'Aguarde um instante para escolher outra cadeira.' });
      lastMove = now;
      const path = findPath(player, seat.access, 'cinema');
      if (!path) return reply({ ok: false, error: 'Não foi possível chegar a essa cadeira.' });
      releaseSeat(player);
      player.action = null;
      seatOwners.set(seat.id, player.id);
      pendingSeats.set(player.id, seat.id);
      paths.set(player.id, path);
      reply({ ok: true, data: undefined });
    });
    socket.on('arcade:start', reply => {
      if (typeof reply !== 'function') return;
      const player = players.get(socket.id);
      if (playing(socket.id)) return reply({ ok: false, error: 'Você já está jogando.' });
      if (!player || player.mapId !== 'plaza' || arcadeDistance(player) > ARCADE.enterRadius) return reply({ ok: false, error: 'Chegue perto do fliperama para jogar.' });
      paths.delete(socket.id); player.moving = false; player.action = null;
      const round = new ArcadeRound(options.arcadeNow); rounds.set(socket.id, round);
      reply({ ok: true, data: round.snapshot() });
    });
    socket.on('arcade:jump', (input, reply) => {
      if (typeof reply !== 'function') return;
      const round = rounds.get(socket.id);
      if (!round) return reply({ ok: false, error: 'Esta partida já terminou.' });
      const accepted = round.jump(input);
      finishRound(socket.id, round);
      if (!accepted) return reply({ ok: false, error: 'Aguarde o próximo salto.' });
      reply({ ok: true, data: round.snapshot() });
    });
    socket.on('arcade:leave', () => { rounds.delete(socket.id); });
    socket.on('firefly:start', reply => {
      if (typeof reply !== 'function') return;
      const player = players.get(socket.id);
      if (playing(socket.id)) return reply({ ok: false, error: 'Você já está jogando.' });
      if (!player || player.mapId !== 'plaza' || arcadeDistance(player, FIREFLY) > FIREFLY.enterRadius) return reply({ ok: false, error: 'Chegue perto do fliperama para jogar.' });
      paths.delete(socket.id); player.moving = false; player.action = null;
      const round = new FireflyRound(options.arcadeNow); fireflyRounds.set(socket.id, round);
      reply({ ok: true, data: round.snapshot() });
    });
    socket.on('firefly:hit', (input, reply) => {
      if (typeof reply !== 'function') return;
      const round = fireflyRounds.get(socket.id);
      if (!round) return reply({ ok: false, error: 'Esta partida já terminou.' });
      const accepted = round.hit(input);
      finishFirefly(socket.id, round);
      if (!accepted) {
        if (round.status === 'playing') socket.emit('firefly:state', round.snapshot());
        return reply({ ok: false, error: 'Aguarde o próximo vagalume.' });
      }
      reply({ ok: true, data: round.snapshot() });
    });
    socket.on('firefly:leave', () => { fireflyRounds.delete(socket.id); });
    socket.on('fishing:start', reply => {
      if (typeof reply !== 'function') return;
      const player = players.get(socket.id);
      if (playing(socket.id)) return reply({ ok: false, error: 'Você já está jogando.' });
      if (!player || player.mapId !== 'plaza' || arcadeDistance(player, FISHING) > FISHING.enterRadius) return reply({ ok: false, error: 'Chegue perto do píer para pescar.' });
      paths.delete(socket.id); player.moving = false; player.action = null;
      const round = new FishingRound(options.arcadeNow); fishingRounds.set(socket.id, round);
      reply({ ok: true, data: round.snapshot() });
    });
    socket.on('fishing:act', (input, reply) => {
      if (typeof reply !== 'function') return;
      const round = fishingRounds.get(socket.id);
      if (!round) return reply({ ok: false, error: 'Esta pescaria já terminou.' });
      const accepted = round.act(input);
      finishFishing(socket.id, round);
      if (!accepted) {
        if (round.status === 'playing') socket.emit('fishing:state', round.snapshot());
        return reply({ ok: false, error: 'Calma, pescador!' });
      }
      reply({ ok: true, data: round.snapshot() });
    });
    socket.on('fishing:leave', () => { fishingRounds.delete(socket.id); });
    socket.on('arcade:ranking', reply => {
      const player = players.get(socket.id);
      if (typeof reply !== 'function') return;
      if (!player) return reply({ ok: false, error: 'Entre na praça para ver o ranking.' });
      void scores.ranking(player.nickname).then(data => reply({ ok: true, data }));
    });
    socket.on('chat:send', (input, reply) => {
      if (typeof reply !== 'function') return;
      const player = players.get(socket.id), text = parseMessage(input), now = Date.now();
      if (!player) return reply({ ok: false, error: 'Entre na praça para conversar.' });
      if (!text) return reply({ ok: false, error: 'Escreva uma mensagem de até 200 caracteres.' });
      if (now - lastMessage < 1000) return reply({ ok: false, error: 'Um pulinho de cada vez! Espere um segundo para enviar.' });
      lastMessage = now;
      const message: ChatMessage = { id: randomUUID(), playerId: player.id, nickname: player.nickname, color: player.color, appearance: { ...player.appearance }, text, sentAt: now, mapId: player.mapId };
      const messages = histories.get(player.mapId) ?? [];
      histories.set(player.mapId, messages);
      messages.push(message);
      if (messages.length > 50) messages.shift();
      io.to(player.mapId).emit('chat:message', message);
      reply({ ok: true, data: undefined });
    });
    socket.on('player:leave', leave);
    socket.on('disconnect', leave);
  });
  let previous = performance.now();
  const timer = setInterval(() => {
    for (const [id, round] of rounds) { round.expire(); finishRound(id, round); }
    for (const [id, round] of fishingRounds) {
      if (round.advance()) {
        if (round.status === 'playing') io.to(id).emit('fishing:state', round.snapshot());
        else finishFishing(id, round);
      }
    }
    for (const [id, round] of fireflyRounds) {
      if (round.advance()) {
        if (round.status === 'playing') io.to(id).emit('firefly:state', round.snapshot());
        else finishFirefly(id, round);
      }
    }
    const now = performance.now(), delta = Math.min((now - previous) / 1000, 0.2); previous = now;
    for (const [id, end] of waveEnds) {
      if (Date.now() < end) continue;
      waveEnds.delete(id);
      const player = players.get(id);
      if (player?.action === 'wave') player.action = null;
    }
    for (const player of players.values()) {
      const path = paths.get(player.id);
      let budget = WORLD.speed * delta;
      player.moving = !!path?.length;
      while (path?.length && budget > 0) {
        const target = path[0], dx = target.x - player.x, dy = target.y - player.y, distance = Math.hypot(dx, dy);
        if (Math.abs(dx) > 0.1) player.facing = dx >= 0 ? 1 : -1;
        if (distance <= budget) { player.x = target.x; player.y = target.y; path.shift(); budget -= distance; }
        else { player.x += dx / distance * budget; player.y += dy / distance * budget; budget = 0; }
      }
      player.moving = !!path?.length;
      if (!player.moving && pendingSeats.has(player.id)) {
        player.seatId = pendingSeats.get(player.id)!;
        pendingSeats.delete(player.id);
      }
      if (atPortal(player, player.mapId) && !playing(player.id)) {
        const portal = portalOf(player.mapId);
        moveTo(player, portal.destination, portal.arrival);
      }
    }
    for (const mapId of new Set([...players.values()].map(p => p.mapId))) io.to(mapId).emit('world:positions', occupants(mapId));
  }, 100);
  return {
    http, io,
    close: async () => { clearInterval(timer); await new Promise<void>(done => io.close(() => done())); await scores.flush(); await frogs.flush(); },
    listen: (port = 3000, host = '0.0.0.0') => new Promise<number>(done => http.listen(port, host, () => { const address = http.address(); done(typeof address === 'object' && address ? address.port : port); }))
  };
}
