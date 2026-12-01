// Everything a frog keeps between visits. There are no accounts: data belongs to the nickname.
export type Furniture = { id: string; itemId: string; x: number; y: number };
// `cards` and `forest` came later: older records simply lack them.
export type FrogRecord = { nickname: string; flies: number; inventory: string[]; pet: string | null; friends: string[]; toca: Furniture[]; cards?: string[]; forest?: { day: string; found: string[] } };
export type Wallet = { available: boolean; flies: number; inventory: string[] };

export const fliesForScore = (score: number) => Math.max(0, Math.floor(score / 10));
export const emptyRecord = (nickname: string): FrogRecord => ({ nickname, flies: 0, inventory: [], pet: null, friends: [], toca: [] });
export const walletOf = (record: FrogRecord, available = true): Wallet => ({ available, flies: available ? record.flies : 0, inventory: available ? [...record.inventory] : [] });

const ID = /^[a-z0-9-]{1,40}$/;
const NICKNAME = /^[\p{L}\p{N}_ -]{3,20}$/u;
const isFurniture = (value: unknown): value is Furniture => {
  if (!value || typeof value !== 'object') return false;
  const { id, itemId, x, y } = value as Record<string, unknown>;
  return typeof id === 'string' && ID.test(id) && typeof itemId === 'string' && ID.test(itemId) && Number.isFinite(x) && Number.isFinite(y);
};
export function parseFrogRecord(value: unknown): FrogRecord | null {
  if (!value || typeof value !== 'object') return null;
  const item = value as Record<string, unknown>;
  if (typeof item.nickname !== 'string' || !NICKNAME.test(item.nickname)) return null;
  if (!Number.isSafeInteger(item.flies) || (item.flies as number) < 0) return null;
  const strings = (list: unknown, pattern: RegExp) => Array.isArray(list) && list.every(entry => typeof entry === 'string' && pattern.test(entry));
  if (!strings(item.inventory, ID) || !strings(item.friends, NICKNAME)) return null;
  if (item.pet !== null && (typeof item.pet !== 'string' || !ID.test(item.pet))) return null;
  if (!Array.isArray(item.toca) || !item.toca.every(isFurniture)) return null;
  if (item.cards !== undefined && !strings(item.cards, ID)) return null;
  const forest = item.forest as Record<string, unknown> | undefined;
  if (forest !== undefined && (!forest || typeof forest !== 'object' || typeof forest.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(forest.day) || !strings(forest.found, ID))) return null;
  const record: FrogRecord = {
    nickname: item.nickname, flies: item.flies as number, inventory: [...item.inventory as string[]], pet: item.pet as string | null,
    friends: [...item.friends as string[]], toca: (item.toca as Furniture[]).map(({ id, itemId, x, y }) => ({ id, itemId, x, y }))
  };
  if (item.cards !== undefined) record.cards = [...item.cards as string[]];
  if (forest !== undefined) record.forest = { day: forest.day as string, found: [...forest.found as string[]] };
  return record;
}
export function earnedFliesText(score: number) {
  const flies = fliesForScore(score);
  return flies ? ` e ganhou ${flies} ${flies === 1 ? 'mosca' : 'moscas'}` : '';
}
export type FriendStatus = { nickname: string; online: boolean; place: string | null };
export const MAX_FRIENDS = 100;
