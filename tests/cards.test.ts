import { describe, expect, it } from 'vitest';
import { CARD_MATCH, CARDS, cardById, collectionOf, hasWinningSet, parseCardPlay, roundWinner, STARTER_DECK } from '../shared/cards';
import { CardMatch } from '../server/cards';

const card = (id: string) => cardById(id)!;

describe('regras das Cartas do Brejo', () => {
  it('tem um catálogo único e um baralho inicial de 15 cartas', () => {
    expect(new Set(CARDS.map(c => c.id)).size).toBe(CARDS.length);
    expect(CARDS).toHaveLength(33);
    expect(STARTER_DECK).toHaveLength(15);
    expect(STARTER_DECK.every(id => cardById(id))).toBe(true);
    expect(collectionOf({})).toEqual(STARTER_DECK);
    expect(collectionOf({ cards: ['agua-2', 'nada'] })).toEqual(['agua-2']);
  });
  it('água vence fogo, fogo vence planta, planta vence água', () => {
    expect(roundWinner(card('agua-2'), card('fogo-12'))).toBe('a');
    expect(roundWinner(card('fogo-2'), card('planta-12'))).toBe('a');
    expect(roundWinner(card('planta-2'), card('agua-12'))).toBe('a');
    expect(roundWinner(card('fogo-12'), card('agua-2'))).toBe('b');
  });
  it('no mesmo elemento vence o maior número, e números iguais empatam', () => {
    expect(roundWinner(card('agua-9'), card('agua-4'))).toBe('a');
    expect(roundWinner(card('agua-4'), card('agua-9'))).toBe('b');
    expect(roundWinner(card('planta-6'), card('planta-6'))).toBe('tie');
  });
  it('vence com três elementos diferentes ou três do mesmo elemento', () => {
    expect(hasWinningSet(['agua-2', 'fogo-3'])).toBe(false);
    expect(hasWinningSet(['agua-2', 'agua-3', 'fogo-3', 'fogo-4'])).toBe(false);
    expect(hasWinningSet(['agua-2', 'fogo-3', 'planta-4'])).toBe(true);
    expect(hasWinningSet(['fogo-2', 'fogo-3', 'fogo-4'])).toBe(true);
  });
  it('valida jogadas recebidas', () => {
    expect(parseCardPlay({ id: 'x', sequence: 1, index: 4 })).toEqual({ id: 'x', sequence: 1, index: 4 });
    for (const bad of [null, {}, { id: 'x', sequence: 1, index: 5 }, { id: 'x', sequence: 1, index: -1 }, { id: 1, sequence: 1, index: 0 }]) expect(parseCardPlay(bad)).toBeNull();
  });
});

describe('partida de cartas no servidor', () => {
  const water = ['agua-2', 'agua-3', 'agua-4', 'agua-5', 'agua-6', 'agua-7', 'agua-8'];
  const fire = ['fogo-2', 'fogo-3', 'fogo-4', 'fogo-5', 'fogo-6', 'fogo-7', 'fogo-8'];
  const make = (now = { t: 0 }) => new CardMatch({ id: 'a', nickname: 'Ana', collection: water }, { id: 'b', nickname: 'Bia', collection: fire }, () => now.t, () => 0.3);

  it('esconde a mão e a escolha do rival até a revelação', () => {
    const match = make();
    const view = match.view('a');
    expect(view.you.hand).toHaveLength(CARD_MATCH.hand);
    expect(view.rival).toEqual({ nickname: 'Bia', handSize: CARD_MATCH.hand, chosen: false, won: [] });
    expect(JSON.stringify(view)).not.toMatch(/fogo/);
    expect(match.play('b', 0)).toBe(true);
    const after = match.view('a');
    expect(after.rival.chosen).toBe(true);
    expect(JSON.stringify(after)).not.toMatch(/fogo/);
    expect(match.play('b', 1)).toBe(false);
  });
  it('água sempre vence fogo: três vitórias de água encerram a partida', () => {
    const now = { t: 0 }, match = make(now);
    for (let round = 0; round < 3; round++) {
      expect(match.play('a', 0)).toBe(true); expect(match.play('b', 0)).toBe(true);
      const view = match.view('a');
      expect(view.reveal?.result).toBe('win');
      if (round < 2) { expect(view.phase).toBe('reveal'); expect(match.play('a', 0)).toBe(false); now.t += CARD_MATCH.revealMs; expect(match.advance()).toBe(true); }
    }
    expect(match.over).toBe(true);
    expect(match.view('a')).toMatchObject({ status: 'won', reason: 'set', phase: 'over' });
    expect(match.view('b')).toMatchObject({ status: 'lost', reason: 'set' });
    expect(match.view('a').you.won).toHaveLength(3);
    expect(match.view('a').you.hand).toHaveLength(CARD_MATCH.hand);
  });
  it('escolhe uma carta sozinha quando o tempo acaba', () => {
    const now = { t: 0 }, match = make(now);
    match.play('a', 2);
    now.t = CARD_MATCH.turnMs - 1; expect(match.advance()).toBe(false);
    now.t = CARD_MATCH.turnMs; expect(match.advance()).toBe(true);
    expect(match.view('b').reveal?.result).toBe('lose');
    expect(match.round).toBe(2);
  });
  it('desistência dá a vitória ao rival', () => {
    const match = make();
    expect(match.forfeit('a')).toBe(true);
    expect(match.view('b')).toMatchObject({ status: 'won', reason: 'forfeit' });
    expect(match.forfeit('b')).toBe(false);
  });
  it('empata ao atingir o limite de rodadas sem vencedor', () => {
    const same = ['planta-6', 'planta-6b'].slice(0, 1);
    const now = { t: 0 };
    const match = new CardMatch({ id: 'a', nickname: 'Ana', collection: same }, { id: 'b', nickname: 'Bia', collection: same }, () => now.t, () => 0);
    for (let i = 0; i < CARD_MATCH.maxRounds; i++) {
      expect(match.play('a', 0)).toBe(true); expect(match.play('b', 0)).toBe(true);
      if (!match.over) { now.t += CARD_MATCH.revealMs; match.advance(); }
    }
    expect(match.view('a')).toMatchObject({ status: 'draw', reason: 'limit' });
  });
});
