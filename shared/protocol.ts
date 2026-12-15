import type { ArcadeJump, ArcadeRanking, ArcadeState } from './arcade.js';
import type { FireflyHit, FireflyState } from './firefly.js';
import type { MudThrow } from './mud.js';
import type { FriendStatus, Furniture, Wallet } from './frogs.js';
import type { FishingAction, FishingState } from './fishing.js';
import type { PetId } from './shop.js';
import type { RoomId } from './rooms.js';
import type { CardMatchView, CardPlay } from './cards.js';
import type { GardenStages } from './garden.js';
export const COLORS = [
  { name: 'Folha', hex: '#80b85c' }, { name: 'Menta', hex: '#65b79b' },
  { name: 'Lago', hex: '#66b6cd' }, { name: 'Lavanda', hex: '#aa91c9' },
  { name: 'Pitanga', hex: '#d9898b' }, { name: 'Pêssego', hex: '#e5a265' },
  { name: 'Sol', hex: '#d7bf58' }, { name: 'Musgo', hex: '#678b5c' }
] as const;
// Items with a price are sold in the Mercadinho do Brejo and must be owned to be worn.
export const OUTFITS = [
  { id: null, name: 'Nenhuma', price: 0 }, { id: 'tshirt', name: 'Camiseta', price: 0 },
  { id: 'hoodie', name: 'Moletom', price: 0 }, { id: 'jacket', name: 'Jaqueta', price: 0 },
  { id: 'cape', name: 'Capa', price: 0 },
  { id: 'overalls', name: 'Macacão', price: 40 }, { id: 'floral', name: 'Camisa florida', price: 60 }
] as const;
export const GLASSES = [
  { id: null, name: 'Nenhum', price: 0 }, { id: 'round', name: 'Redondos', price: 0 },
  { id: 'sunglasses', name: 'Escuros', price: 0 }, { id: 'square', name: 'Quadrados', price: 0 },
  { id: 'heart', name: 'Coração', price: 0 },
  { id: 'star', name: 'Estrela', price: 45 }
] as const;
export const HATS = [
  { id: null, name: 'Nenhum', price: 0 }, { id: 'cap', name: 'Boné', price: 0 },
  { id: 'bucket', name: 'Pescador', price: 0 }, { id: 'tophat', name: 'Cartola', price: 0 },
  { id: 'crown', name: 'Coroa', price: 0 },
  { id: 'lilypad', name: 'Vitória-régia', price: 30 }, { id: 'beanie', name: 'Gorro', price: 35 },
  { id: 'flowers', name: 'Coroa de flores', price: 50 }
] as const;
export type Appearance = {
  outfit: (typeof OUTFITS)[number]['id'];
  glasses: (typeof GLASSES)[number]['id'];
  hat: (typeof HATS)[number]['id'];
};
export const DEFAULT_APPEARANCE: Appearance = { outfit: null, glasses: null, hat: null };
export const EMOTES = [
  { id: 'smile', emoji: '😀', name: 'Sorriso' }, { id: 'laugh', emoji: '😂', name: 'Risada' },
  { id: 'love', emoji: '😍', name: 'Apaixonado' }, { id: 'wow', emoji: '😮', name: 'Surpresa' },
  { id: 'sad', emoji: '😢', name: 'Triste' }, { id: 'angry', emoji: '😡', name: 'Bravo' },
  { id: 'hi', emoji: '👋', name: 'Oi' }, { id: 'heart', emoji: '❤️', name: 'Coração' },
  { id: 'frog', emoji: '🐸', name: 'Sapo' }, { id: 'fly', emoji: '🪰', name: 'Mosca' }
] as const;
export type EmoteId = (typeof EMOTES)[number]['id'];
export const ACTIONS = [
  { id: 'dance', name: 'Dançar', key: 'd' }, { id: 'wave', name: 'Acenar', key: 'w' }, { id: 'sit', name: 'Sentar', key: 's' }
] as const;
export type Action = (typeof ACTIONS)[number]['id'];
export const EMOTE_COOLDOWN = 700;
export const WAVE_DURATION = 2500;
export type Point = { x: number; y: number };
export type MapId = RoomId | `toca:${string}`;
export type MapKind = RoomId | 'toca';
export const mapKind = (mapId: MapId): MapKind => mapId.startsWith('toca:') ? 'toca' : mapId as MapKind;
export type Profile = { nickname: string; color: string; appearance: Appearance };
export type Player = Profile & Point & { id: string; moving: boolean; facing: number; mapId: MapId; seatId: string | null; action: Action | null; pet: PetId | null };
export type ChatMessage = { id: string; playerId: string; nickname: string; color: string; appearance: Appearance; text: string; sentAt: number; mapId: MapId };
export type TocaState = { owner: string; furniture: Furniture[] };
export type WorldState = { mapId: MapId; players: Player[]; messages: ChatMessage[]; toca?: TocaState };
export type Reply<T = undefined> = { ok: true; data: T } | { ok: false; error: string };
export interface ClientEvents {
  'firefly:start': (reply: (result: Reply<FireflyState>) => void) => void;
  'firefly:hit': (hit: FireflyHit, reply: (result: Reply<FireflyState>) => void) => void;
  'firefly:leave': () => void;
  'fishing:start': (reply: (result: Reply<FishingState>) => void) => void;
  'fishing:act': (action: FishingAction, reply: (result: Reply<FishingState>) => void) => void;
  'fishing:leave': () => void;
  'arcade:start': (reply: (result: Reply<ArcadeState>) => void) => void;
  'arcade:jump': (jump: ArcadeJump, reply: (result: Reply<ArcadeState>) => void) => void;
  'arcade:leave': () => void;
  'arcade:ranking': (reply: (result: Reply<ArcadeRanking>) => void) => void;
  'player:join': (profile: Profile, reply: (result: Reply<{ selfId: string; state: WorldState }>) => void) => void;
  'player:appearance': (appearance: Appearance, reply: (result: Reply<Appearance>) => void) => void;
  'player:move': (destination: Point) => void;
  'player:sit': (seatId: string, reply: (result: Reply) => void) => void;
  'player:emote': (emoteId: EmoteId) => void;
  'player:action': (action: Action | null) => void;
  'mud:throw': (target: Point) => void;
  'shop:buy': (itemId: string, reply: (result: Reply<Wallet>) => void) => void;
  'pet:set': (pet: PetId | null, reply: (result: Reply<PetId | null>) => void) => void;
  'friend:request': (playerId: string, reply: (result: Reply) => void) => void;
  'friend:respond': (playerId: string, accept: boolean, reply: (result: Reply) => void) => void;
  'friend:remove': (nickname: string, reply: (result: Reply) => void) => void;
  'friend:goto': (nickname: string, reply: (result: Reply) => void) => void;
  'toca:enter': (owner: string | null, reply: (result: Reply) => void) => void;
  'toca:layout': (layout: Furniture[], reply: (result: Reply<Furniture[]>) => void) => void;
  'chat:send': (text: string, reply: (result: Reply) => void) => void;
  'cards:collection': (reply: (result: Reply<string[]>) => void) => void;
  'cards:buyPack': (reply: (result: Reply<CardPackResult>) => void) => void;
  'cards:invite': (nickname: string, reply: (result: Reply) => void) => void;
  'cards:respond': (playerId: string, accept: boolean, reply: (result: Reply) => void) => void;
  'cards:play': (play: CardPlay, reply: (result: Reply<CardMatchView>) => void) => void;
  'cards:forfeit': () => void;
  'player:leave': () => void;
}
export type CardPackResult = { got: string[]; refund: number; collection: string[]; wallet: Wallet };
export interface ServerEvents {
  'world:state': (state: WorldState) => void;
  'firefly:state': (state: FireflyState) => void;
  'fishing:state': (state: FishingState) => void;
  'arcade:state': (state: ArcadeState) => void;
  'arcade:ranking': (ranking: ArcadeRanking) => void;
  'world:positions': (players: Player[]) => void;
  'player:joined': (player: Player) => void;
  'player:appearance': (id: string, appearance: Appearance) => void;
  'player:left': (id: string) => void;
  'player:emote': (id: string, emoteId: EmoteId) => void;
  'mud:thrown': (mud: MudThrow) => void;
  'wallet:state': (wallet: Wallet) => void;
  'friends:state': (friends: FriendStatus[]) => void;
  'friend:requested': (from: { id: string; nickname: string }) => void;
  'friend:added': (nickname: string) => void;
  'toca:furniture': (furniture: Furniture[]) => void;
  'chat:message': (message: ChatMessage) => void;
  'game:error': (message: string) => void;
  'cards:invited': (from: { id: string; nickname: string }) => void;
  'cards:declined': (nickname: string) => void;
  'cards:state': (match: CardMatchView) => void;
  'forest:found': (found: string[], caught: string | null) => void;
  'garden:state': (stages: GardenStages, wateredBy: string | null) => void;
}
export function parseProfile(value: unknown): Profile | null {
  if (!value || typeof value !== 'object') return null;
  const { nickname, color } = value as Record<string, unknown>;
  if (typeof nickname !== 'string' || typeof color !== 'string') return null;
  const name = nickname.trim().normalize('NFC');
  if (name.length < 3 || name.length > 20 || !/^[\p{L}\p{N}_ -]+$/u.test(name)) return null;
  if (!COLORS.some(c => c.hex === color)) return null;
  const appearance = 'appearance' in value ? parseAppearance(value.appearance) : { ...DEFAULT_APPEARANCE };
  if (!appearance) return null;
  return { nickname: name, color, appearance };
}
export function parseAppearance(value: unknown): Appearance | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const { outfit, glasses, hat } = value as Record<string, unknown>;
  if (!OUTFITS.some(option => option.id === outfit)) return null;
  if (!GLASSES.some(option => option.id === glasses)) return null;
  if (!HATS.some(option => option.id === hat)) return null;
  return { outfit: outfit as Appearance['outfit'], glasses: glasses as Appearance['glasses'], hat: hat as Appearance['hat'] };
}
export const parseEmote = (value: unknown): EmoteId | null => EMOTES.find(e => e.id === value)?.id ?? null;
// undefined means invalid; null clears the current action.
export const parseAction = (value: unknown): Action | null | undefined => value === null ? null : ACTIONS.find(a => a.id === value)?.id;
export function parseMessage(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  return text.length > 0 && text.length <= 200 && !/[\u0000-\u0008\u000b-\u001f\u007f]/.test(text) ? text : null;
}
