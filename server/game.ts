import express from 'express';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { Server } from 'socket.io';
import { EMOTE_COOLDOWN, parseAction, parseAppearance, parseEmote, parseMessage, parseProfile, WAVE_DURATION, type ClientEvents, type ServerEvents, type Player, type Point, type ChatMessage, type MapId, type WorldState } from '../shared/protocol.js';
import { findPath, SPAWN, WORLD } from '../shared/world.js';
import { atPortal, CINEMA_SEATS, PORTALS } from '../shared/cinema.js';
import { ARCADE, arcadeDistance } from '../shared/arcade.js';
import { FIREFLY } from '../shared/firefly.js';
import { MUD, parseMudTarget } from '../shared/mud.js';
import { ArcadeRound, ArcadeScoreStore } from './arcade.js';
import { FireflyRound } from './firefly.js';
import { FrogStore } from './frog-store.js';
import { FishingRound } from './fishing.js';
import { FISHING } from '../shared/fishing.js';
import { canWear, ownsPet, parsePet, PETS, shopItem, wearableOnly } from '../shared/shop.js';
import { fliesForScore, walletOf } from '../shared/frogs.js';

export function createGameServer(options: { scorePath?: string; frogPath?: string; arcadeNow?: () => number } = {}) {
  const app = express();
  const http = createServer(app);
  const io = new Server<ClientEvents, ServerEvents>(http, { maxHttpBufferSize: 8192 });
  const players = new Map<string, Player>();
  const paths = new Map<string, Point[]>();
  const histories: Record<MapId, ChatMessage[]> = { plaza: [], cinema: [] };
  // Includes both occupied seats and reservations made while walking to a seat.
  const seatOwners = new Map<string, string>();
  const pendingSeats = new Map<string, string>();
  // A wave is a short gesture; other actions last until the frog moves.
  const waveEnds = new Map<string, number>();
  const occupants = (mapId: MapId) => [...players.values()].filter(p => p.mapId === mapId);
  const snapshot = (mapId: MapId): WorldState => ({ mapId, players: occupants(mapId), messages: [...histories[mapId]] });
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
      const player = players.get(socket.id);
      if (player) {
        releaseSeat(player);
        players.delete(socket.id);
        io.to(player.mapId).emit('player:left', socket.id);
        void socket.leave(player.mapId);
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
      const messages = histories[player.mapId];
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
        const socket = io.sockets.sockets.get(player.id);
        if (!socket) continue;
        const previousMap = player.mapId, portal = PORTALS[previousMap];
        paths.delete(player.id);
        releaseSeat(player);
        player.action = null;
        void socket.leave(previousMap);
        io.to(previousMap).emit('player:left', player.id);
        player.mapId = portal.destination;
        player.x = portal.arrival.x; player.y = portal.arrival.y; player.moving = false;
        void socket.join(player.mapId);
        socket.emit('world:state', snapshot(player.mapId));
        socket.to(player.mapId).emit('player:joined', player);
      }
    }
    for (const mapId of ['plaza', 'cinema'] as const) {
      const current = occupants(mapId);
      if (current.length) io.to(mapId).emit('world:positions', current);
    }
  }, 100);
  return {
    http, io,
    close: async () => { clearInterval(timer); await new Promise<void>(done => io.close(() => done())); await scores.flush(); await frogs.flush(); },
    listen: (port = 3000, host = '0.0.0.0') => new Promise<number>(done => http.listen(port, host, () => { const address = http.address(); done(typeof address === 'object' && address ? address.port : port); }))
  };
}
