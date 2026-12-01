// Cartas do Brejo: a two-player duel. Each round both frogs secretly pick a card.
// Água beats Fogo, Fogo beats Planta, Planta beats Água; the same element compares numbers.
// The round winner keeps their card; three won cards of different elements, or three of
// the same element, win the match.
export const ELEMENTS = ['agua', 'fogo', 'planta'] as const;
export type CardElement = (typeof ELEMENTS)[number];
export const ELEMENT_INFO: Record<CardElement, { name: string; emoji: string; color: string; dark: string; beats: CardElement }> = {
  agua: { name: 'Água', emoji: '💧', color: '#5fa8cf', dark: '#2f6f8f', beats: 'fogo' },
  fogo: { name: 'Fogo', emoji: '🔥', color: '#e27a4f', dark: '#9b3f22', beats: 'planta' },
  planta: { name: 'Planta', emoji: '🌿', color: '#79ad5e', dark: '#406f34', beats: 'agua' },
};
const NAMES: Record<CardElement, string[]> = {
  agua: ['Gota', 'Garoa', 'Poça', 'Chuvisco', 'Riacho', 'Orvalho', 'Cascata', 'Correnteza', 'Tempestade', 'Maré Alta', 'Tromba-d’água'],
  fogo: ['Faísca', 'Brasa', 'Fósforo', 'Fogueirinha', 'Lamparina', 'Tocha', 'Chama', 'Fornalha', 'Labareda', 'Vulcãozinho', 'Sol do Meio-dia'],
  planta: ['Broto', 'Musgo', 'Trevo', 'Samambaia', 'Junco', 'Lírio', 'Vitória-régia', 'Bambu', 'Cipó', 'Ipê', 'Árvore Anciã'],
};
export const CARD_VALUES = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;
export type Card = { id: string; element: CardElement; value: number; name: string };
export const CARDS: Card[] = ELEMENTS.flatMap(element => CARD_VALUES.map((value, i) => ({ id: `${element}-${value}`, element, value, name: NAMES[element][i] })));
const BY_ID = new Map(CARDS.map(card => [card.id, card]));
export const cardById = (id: string) => BY_ID.get(id);
export const isCardId = (value: unknown): value is string => typeof value === 'string' && BY_ID.has(value);

/** Every frog starts with these 15 cards, five of each element. */
export const STARTER_DECK: string[] = ELEMENTS.flatMap(element => [2, 3, 4, 6, 8].map(value => `${element}-${value}`));
export const PACK = { price: 25, size: 3, duplicateRefund: 5 } as const;
/** A frog's collection; frogs saved before the card game get the starter deck. */
export const collectionOf = (record: { cards?: string[] }) => record.cards?.filter(isCardId) ?? [...STARTER_DECK];
export const sortCards = (ids: readonly string[]) => [...ids].sort((a, b) => {
  const x = cardById(a)!, y = cardById(b)!;
  return ELEMENTS.indexOf(x.element) - ELEMENTS.indexOf(y.element) || x.value - y.value;
});

export function roundWinner(a: Card, b: Card): 'a' | 'b' | 'tie' {
  if (a.element === b.element) return a.value === b.value ? 'tie' : a.value > b.value ? 'a' : 'b';
  return ELEMENT_INFO[a.element].beats === b.element ? 'a' : 'b';
}
export function hasWinningSet(won: readonly string[]): boolean {
  const counts = new Map<CardElement, number>();
  for (const id of won) { const card = cardById(id); if (card) counts.set(card.element, (counts.get(card.element) ?? 0) + 1); }
  return counts.size === ELEMENTS.length || [...counts.values()].some(count => count >= 3);
}

export const CARD_MATCH = { hand: 5, turnMs: 20_000, revealMs: 2_200, maxRounds: 25, winReward: 10, loseReward: 3, drawReward: 5, rewardedPerDay: 10 } as const;
export type CardPlay = { id: string; sequence: number; index: number };
export type CardMatchView = {
  id: string; sequence: number; round: number; phase: 'choosing' | 'reveal' | 'over';
  you: { nickname: string; hand: string[]; chosen: number | null; won: string[] };
  rival: { nickname: string; handSize: number; chosen: boolean; won: string[] };
  reveal: { yours: string; theirs: string; result: 'win' | 'lose' | 'tie' } | null;
  remainingMs: number;
  status: 'playing' | 'won' | 'lost' | 'draw';
  reason: 'set' | 'forfeit' | 'limit' | null;
  reward: number | null;
};
export function parseCardPlay(value: unknown): CardPlay | null {
  if (!value || typeof value !== 'object') return null;
  const { id, sequence, index } = value as Record<string, unknown>;
  if (typeof id !== 'string' || id.length > 64 || !Number.isSafeInteger(sequence) || !Number.isSafeInteger(index)) return null;
  if ((index as number) < 0 || (index as number) >= CARD_MATCH.hand) return null;
  return { id, sequence: sequence as number, index: index as number };
}
