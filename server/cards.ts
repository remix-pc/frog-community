import { randomUUID } from 'node:crypto';
import { CARD_MATCH, cardById, hasWinningSet, roundWinner, type CardMatchView } from '../shared/cards.js';

type Side = { id: string; nickname: string; collection: string[]; pile: string[]; hand: string[]; chosen: number | null; won: string[] };
export type Duelist = { id: string; nickname: string; collection: string[] };

/**
 * One duel between two frogs, run by the server. Hands are dealt from each frog's own
 * collection; the draw pile reshuffles the collection when it runs out.
 */
export class CardMatch {
  readonly id = randomUUID();
  sequence = 0;
  round = 1;
  phase: 'choosing' | 'reveal' | 'over' = 'choosing';
  winner: 0 | 1 | null = null;
  reason: 'set' | 'forfeit' | 'limit' | null = null;
  rewards: [number | null, number | null] = [null, null];
  private sides: [Side, Side];
  private deadline: number;
  private lastReveal: { cards: [string, string]; winner: 0 | 1 | null } | null = null;

  constructor(a: Duelist, b: Duelist, private now: () => number = Date.now, private rng: () => number = Math.random) {
    const side = (d: Duelist): Side => ({ id: d.id, nickname: d.nickname, collection: [...d.collection], pile: [], hand: [], chosen: null, won: [] });
    this.sides = [side(a), side(b)];
    for (const side of this.sides) this.refill(side);
    this.deadline = now() + CARD_MATCH.turnMs;
  }
  get playerIds() { return this.sides.map(s => s.id) as [string, string]; }
  get over() { return this.phase === 'over'; }
  private sideOf(playerId: string) { const index = this.sides.findIndex(s => s.id === playerId); return index < 0 ? null : index as 0 | 1; }
  private shuffle(cards: string[]) {
    for (let i = cards.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]]; }
    return cards;
  }
  private refill(side: Side) {
    while (side.hand.length < CARD_MATCH.hand) {
      if (!side.pile.length) side.pile = this.shuffle(side.collection.filter(id => !side.hand.includes(id)));
      const next = side.pile.pop();
      if (!next) break;
      side.hand.push(next);
    }
  }
  /** A secret pick. Returns false when the pick is not allowed right now. */
  play(playerId: string, index: number): boolean {
    const at = this.sideOf(playerId);
    if (at === null || this.phase !== 'choosing') return false;
    const side = this.sides[at];
    if (side.chosen !== null || !Number.isInteger(index) || index < 0 || index >= side.hand.length) return false;
    side.chosen = index; this.sequence++;
    if (this.sides.every(s => s.chosen !== null)) this.resolve();
    return true;
  }
  private resolve() {
    const [a, b] = this.sides;
    const cards = [a.hand[a.chosen!], b.hand[b.chosen!]] as [string, string];
    const result = roundWinner(cardById(cards[0])!, cardById(cards[1])!);
    const winner = result === 'tie' ? null : result === 'a' ? 0 : 1;
    if (winner !== null) this.sides[winner].won.push(cards[winner]);
    for (const side of this.sides) { side.hand.splice(side.chosen!, 1); side.chosen = null; this.refill(side); }
    this.lastReveal = { cards, winner };
    this.sequence++;
    if (winner !== null && hasWinningSet(this.sides[winner].won)) return this.finish(winner, 'set');
    if (this.round >= CARD_MATCH.maxRounds) return this.finish(null, 'limit');
    this.round++;
    this.phase = 'reveal';
    this.deadline = this.now() + CARD_MATCH.revealMs;
  }
  private finish(winner: 0 | 1 | null, reason: 'set' | 'forfeit' | 'limit') {
    this.phase = 'over'; this.winner = winner; this.reason = reason; this.sequence++;
  }
  forfeit(playerId: string) {
    const at = this.sideOf(playerId);
    if (at === null || this.over) return false;
    this.finish(at === 0 ? 1 : 0, 'forfeit');
    return true;
  }
  /** Moves time forward: ends the reveal pause, or picks a random card for whoever ran out of time. */
  advance(): boolean {
    if (this.over || this.now() < this.deadline) return false;
    if (this.phase === 'reveal') {
      this.phase = 'choosing'; this.deadline = this.now() + CARD_MATCH.turnMs; this.sequence++;
      return true;
    }
    for (const side of this.sides) if (side.chosen === null) side.chosen = Math.floor(this.rng() * side.hand.length);
    this.resolve();
    return true;
  }
  view(playerId: string): CardMatchView {
    const at = this.sideOf(playerId) ?? 0, you = this.sides[at], rival = this.sides[at === 0 ? 1 : 0];
    const reveal = this.lastReveal && {
      yours: this.lastReveal.cards[at], theirs: this.lastReveal.cards[at === 0 ? 1 : 0],
      result: this.lastReveal.winner === null ? 'tie' as const : this.lastReveal.winner === at ? 'win' as const : 'lose' as const,
    };
    return {
      id: this.id, sequence: this.sequence, round: this.round, phase: this.phase,
      you: { nickname: you.nickname, hand: [...you.hand], chosen: you.chosen, won: [...you.won] },
      // The rival's hand and pick stay secret until both cards are on the table.
      rival: { nickname: rival.nickname, handSize: rival.hand.length, chosen: rival.chosen !== null, won: [...rival.won] },
      reveal,
      remainingMs: this.over ? 0 : Math.max(0, this.deadline - this.now()),
      status: !this.over ? 'playing' : this.winner === null ? 'draw' : this.winner === at ? 'won' : 'lost',
      reason: this.reason,
      reward: this.rewards[at],
    };
  }
}
