import { GLASSES, HATS, OUTFITS, type Appearance } from './protocol.js';

// The Mercadinho do Brejo stall, on the south lawn.
export const SHOP = { x: 660, y: 700, interaction: { x: 660, y: 750 }, enterRadius: 70, exitRadius: 115 } as const;

export type ShopKind = keyof Appearance | 'pet' | 'furniture';
export type ShopItem = { id: string; kind: ShopKind; ref: string; name: string; price: number };

const wearables = (kind: keyof Appearance, options: readonly { id: string | null; name: string; price: number }[]): ShopItem[] =>
  options.filter(option => option.id && option.price > 0).map(option => ({ id: `${kind}-${option.id}`, kind, ref: option.id!, name: option.name, price: option.price }));

export const SHOP_ITEMS: ShopItem[] = [
  ...wearables('outfit', OUTFITS), ...wearables('glasses', GLASSES), ...wearables('hat', HATS),
];
export const shopItem = (id: unknown) => SHOP_ITEMS.find(item => item.id === id);
export const appearanceItem = (kind: keyof Appearance, ref: string | null) => ref ? SHOP_ITEMS.find(item => item.kind === kind && item.ref === ref) : undefined;

/** Free pieces are always allowed; paid ones need their shop item in the inventory. */
export function canWear(appearance: Appearance, inventory: readonly string[]) {
  return (['outfit', 'glasses', 'hat'] as const).every(kind => { const item = appearanceItem(kind, appearance[kind]); return !item || inventory.includes(item.id); });
}
export function wearableOnly(appearance: Appearance, inventory: readonly string[]): Appearance {
  const next = { ...appearance };
  for (const kind of ['outfit', 'glasses', 'hat'] as const) {
    const item = appearanceItem(kind, next[kind]);
    if (item && !inventory.includes(item.id)) (next as Record<string, unknown>)[kind] = null;
  }
  return next;
}
