import type { Socket } from 'socket.io-client';
import type { ClientEvents, ServerEvents } from '../shared/protocol';
import { CARD_MATCH, cardById, CARDS, ELEMENT_INFO, ELEMENTS, PACK, type CardMatchView } from '../shared/cards';
import './cards.css';

type Host = { toast: (text: string) => void; ready: () => boolean; changed: () => void; flies: () => number | null; beforeDuel: () => void };

/** One card as a small HTML tile: element colour, number, emoji and name. */
export function cardElement(id: string, tag: 'div' | 'button' = 'div') {
  const card = cardById(id)!, info = ELEMENT_INFO[card.element];
  const node = document.createElement(tag);
  node.className = 'brejo-card';
  node.dataset.element = card.element; node.dataset.card = id;
  node.style.setProperty('--card', info.color); node.style.setProperty('--card-dark', info.dark);
  node.setAttribute('aria-label', `${info.name} ${card.value}: ${card.name}`);
  node.innerHTML = `<span class="card-value">${card.value}</span><span class="card-emoji" aria-hidden="true">${info.emoji}</span><span class="card-name"></span>`;
  node.querySelector('.card-name')!.textContent = card.name;
  return node;
}
const cardBack = () => { const node = document.createElement('div'); node.className = 'brejo-card card-back'; node.setAttribute('aria-hidden', 'true'); node.textContent = '🐸'; return node; };

/** Won cards grouped by element, so it is easy to see who is close to a set. */
function wonPiles(won: string[]) {
  const box = document.createElement('div'); box.className = 'won-piles';
  for (const element of ELEMENTS) {
    const ids = won.filter(id => cardById(id)?.element === element);
    const pile = document.createElement('span'); pile.className = 'won-pile'; pile.dataset.element = element;
    pile.style.setProperty('--card', ELEMENT_INFO[element].color);
    pile.textContent = `${ELEMENT_INFO[element].emoji} ${ids.length}`;
    pile.title = `${ELEMENT_INFO[element].name}: ${ids.map(id => cardById(id)!.value).join(', ') || 'nenhuma'}`;
    box.append(pile);
  }
  return box;
}

export class CardsUI {
  readonly button = document.createElement('button');
  private dialog = document.createElement('dialog');
  private collection = document.createElement('dialog');
  private invite = document.createElement('section');
  private match: CardMatchView | null = null;
  private invites: { id: string; nickname: string }[] = [];
  private deadline = 0;
  private busy = false;
  private buying = false;
  private owned: string[] = [];
  private tick?: ReturnType<typeof setInterval>;

  constructor(private socket: Socket<ServerEvents, ClientEvents>, private host: Host) {
    this.button.id = 'cards-button'; this.button.type = 'button'; this.button.className = 'icon-button';
    this.button.textContent = '🃏'; this.button.title = 'Minhas cartas'; this.button.setAttribute('aria-label', 'Abrir minhas Cartas do Brejo');
    this.button.onclick = () => this.openCollection();

    this.invite.id = 'cards-invite'; this.invite.className = 'friend-request cards-invite'; this.invite.hidden = true;
    this.invite.setAttribute('role', 'alertdialog'); this.invite.setAttribute('aria-label', 'Desafio de cartas');
    this.invite.innerHTML = `<p data-text></p><div><button type="button" data-accept>Duelar</button><button type="button" data-decline>Agora não</button></div>`;
    document.querySelector('.world-panel')!.append(this.invite);
    this.invite.querySelector<HTMLButtonElement>('[data-accept]')!.onclick = () => this.respond(true);
    this.invite.querySelector<HTMLButtonElement>('[data-decline]')!.onclick = () => this.respond(false);

    this.dialog.id = 'cards-dialog'; this.dialog.className = 'arcade-dialog cards-dialog'; this.dialog.setAttribute('aria-labelledby', 'cards-title');
    this.dialog.innerHTML = `<div class="arcade-heading"><div><span class="arcade-eyebrow">DOJO DO BREJO</span><h2 id="cards-title">Cartas do Brejo</h2></div><button type="button" data-forfeit class="cards-forfeit">Desistir</button></div>
      <section class="cards-side rival"><div class="cards-who"><strong data-rival-name></strong><span data-rival-status></span></div><div class="cards-hand" data-rival-hand></div><div data-rival-won></div></section>
      <section class="cards-table" aria-live="polite"><div class="cards-slot" data-their-card></div><div class="cards-versus"><span data-round></span><strong data-timer></strong><span data-outcome></span></div><div class="cards-slot" data-your-card></div></section>
      <section class="cards-side you"><div data-your-won></div><div class="cards-hand" data-hand role="group" aria-label="Sua mão"></div><p class="arcade-status" data-status role="status"></p></section>
      <div class="arcade-actions" data-finished hidden><button type="button" data-close>Voltar ao brejo</button></div>
      <details class="cards-rules"><summary>Como jogar</summary><p>Escolha uma carta por rodada. <b>Água 💧 apaga Fogo 🔥</b>, <b>Fogo 🔥 queima Planta 🌿</b> e <b>Planta 🌿 bebe Água 💧</b>. Com o mesmo elemento, vence o número maior. Quem vence a rodada guarda a carta. Junte <b>três elementos diferentes</b> ou <b>três do mesmo elemento</b> para ganhar. Teclas <kbd>1</kbd>–<kbd>5</kbd> escolhem a carta.</p></details>`;
    document.body.append(this.dialog);
    this.get('[data-forfeit]').onclick = () => { if (window.confirm('Desistir do duelo? Seu rival fica com a vitória.')) this.socket.emit('cards:forfeit'); };
    this.get('[data-close]').onclick = () => this.closeMatch();
    this.dialog.addEventListener('cancel', event => { event.preventDefault(); if (this.match?.status !== 'playing') this.closeMatch(); });
    document.addEventListener('keydown', event => {
      if (!this.dialog.open || event.repeat || !/^[1-5]$/.test(event.key)) return;
      event.preventDefault(); this.play(Number(event.key) - 1);
    });

    this.collection.id = 'cards-collection'; this.collection.className = 'shop-dialog cards-collection'; this.collection.setAttribute('aria-labelledby', 'cards-collection-title');
    this.collection.innerHTML = `<div class="shop-head"><div><span class="eyebrow">SUA COLEÇÃO</span><h2 id="cards-collection-title">Minhas cartas</h2></div><span class="shop-wallet" data-wallet role="status"></span><button type="button" class="icon-button" data-close aria-label="Fechar coleção">×</button></div>
      <div class="cards-pack"><div><strong>Pacote de cartas</strong><p>${PACK.size} cartas surpresa por ${PACK.price} moscas. Repetidas voltam como ${PACK.duplicateRefund} moscas cada.</p></div><button type="button" class="primary-button" data-buy>Comprar pacote · 🪰 ${PACK.price}</button></div>
      <p class="cards-got" data-got role="status"></p>
      <p class="shop-note cards-count" data-count></p>
      <div class="cards-grid" data-grid></div>
      <p class="shop-note">Duele sentando numa almofada do Dojo do Brejo ou desafie um amigo pela lista de amigos (⚔).</p>`;
    document.body.append(this.collection);
    this.collection.querySelector<HTMLButtonElement>('[data-close]')!.onclick = () => this.collection.close();
    this.collection.querySelector<HTMLButtonElement>('[data-buy]')!.onclick = () => this.buy();
    this.collection.addEventListener('close', () => this.host.changed());

    socket.on('cards:invited', from => { this.invites = [...this.invites.filter(i => i.id !== from.id), from]; this.showInvite(); });
    socket.on('cards:declined', nickname => this.host.toast(`${nickname} não quis duelar agora.`));
    socket.on('player:left', id => { this.invites = this.invites.filter(i => i.id !== id); this.showInvite(); });
    socket.on('cards:state', view => this.receive(view));
  }
  private get<T extends HTMLElement = HTMLElement>(selector: string) { return this.dialog.querySelector<T>(selector)!; }
  /** A duel is on screen. */
  get active() { return this.dialog.open; }
  get collectionOpen() { return this.collection.open; }
  setEnabled(enabled: boolean) { this.button.disabled = !enabled; }
  reset() {
    this.invites = []; this.showInvite(); this.match = null;
    if (this.tick) clearInterval(this.tick);
    this.tick = undefined;
    if (this.dialog.open) this.dialog.close();
    if (this.collection.open) this.collection.close();
  }
  challenge(nickname: string) {
    if (!this.host.ready()) return;
    this.socket.timeout(6000).emit('cards:invite', nickname, (error, reply) => {
      if (error || !reply?.ok) { this.host.toast(error ? 'Não conseguimos enviar o desafio.' : reply && !reply.ok ? reply.error : ''); return; }
      this.host.toast(`Desafio enviado para ${nickname}. Aguardando…`);
    });
  }
  private showInvite() {
    const next = this.invites[0];
    this.invite.hidden = !next;
    if (next) this.invite.querySelector('[data-text]')!.textContent = `${next.nickname} te desafiou para um duelo de cartas!`;
  }
  private respond(accept: boolean) {
    const invite = this.invites.shift(); this.showInvite();
    if (!invite) return;
    this.socket.timeout(6000).emit('cards:respond', invite.id, accept, (error, reply) => {
      if (error || !reply?.ok) this.host.toast(error ? 'Não conseguimos responder o desafio.' : reply && !reply.ok ? reply.error : '');
    });
  }
  private receive(view: CardMatchView) {
    if (this.match && this.match.id === view.id && view.sequence < this.match.sequence) return;
    const fresh = !this.match || this.match.id !== view.id;
    this.match = view;
    this.deadline = performance.now() + view.remainingMs;
    if (fresh) {
      this.host.beforeDuel();
      if (this.collection.open) this.collection.close();
      this.invites = []; this.showInvite();
      if (!this.dialog.open) this.dialog.showModal();
      this.tick ??= setInterval(() => this.renderTimer(), 200);
      this.host.changed();
    }
    this.busy = false;
    this.render();
  }
  private play(index: number) {
    const match = this.match;
    if (!match || match.status !== 'playing' || match.phase !== 'choosing' || match.you.chosen !== null || this.busy || index >= match.you.hand.length) return;
    this.busy = true; this.render();
    this.socket.timeout(5000).emit('cards:play', { id: match.id, sequence: match.sequence, index }, (error, reply) => {
      this.busy = false;
      if (error || !reply?.ok) { if (!error && reply && !reply.ok) this.host.toast(reply.error); this.render(); return; }
      this.receive(reply.data);
    });
  }
  private closeMatch() {
    if (this.match?.status === 'playing') return;
    this.match = null;
    if (this.tick) clearInterval(this.tick);
    this.tick = undefined;
    this.dialog.close(); this.host.changed();
  }
  private renderTimer() {
    const match = this.match;
    if (!match) return;
    const seconds = Math.max(0, Math.ceil((this.deadline - performance.now()) / 1000));
    this.get('[data-timer]').textContent = match.status !== 'playing' ? '' : match.phase === 'choosing' ? `${seconds}s` : '…';
    this.get('[data-timer]').classList.toggle('hurry', match.phase === 'choosing' && seconds <= 5);
  }
  private render() {
    const match = this.match;
    if (!match) return;
    const playing = match.status === 'playing';
    this.get('[data-rival-name]').textContent = match.rival.nickname;
    this.get('[data-rival-status]').textContent = !playing ? '' : match.phase === 'choosing' ? (match.rival.chosen ? 'já escolheu ✓' : 'pensando…') : '';
    this.get('[data-rival-hand]').replaceChildren(...Array.from({ length: match.rival.handSize }, cardBack));
    this.get('[data-rival-won]').replaceChildren(wonPiles(match.rival.won));
    this.get('[data-your-won]').replaceChildren(wonPiles(match.you.won));
    this.get('[data-round]').textContent = `Rodada ${match.phase === 'reveal' ? match.round - 1 : match.round} de ${CARD_MATCH.maxRounds}`;
    // The table shows the revealed pair during the pause (and at the end), otherwise the picks so far.
    const showReveal = !!match.reveal && match.phase !== 'choosing';
    const yourSlot = this.get('[data-your-card]'), theirSlot = this.get('[data-their-card]');
    if (showReveal && match.reveal) {
      yourSlot.replaceChildren(cardElement(match.reveal.yours)); theirSlot.replaceChildren(cardElement(match.reveal.theirs));
      yourSlot.dataset.result = match.reveal.result; theirSlot.dataset.result = match.reveal.result === 'win' ? 'lose' : match.reveal.result === 'lose' ? 'win' : 'tie';
      this.get('[data-outcome]').textContent = match.reveal.result === 'win' ? 'Você venceu a rodada!' : match.reveal.result === 'lose' ? 'Rodada do rival' : 'Empate';
    } else {
      yourSlot.replaceChildren(match.you.chosen !== null ? cardElement(match.you.hand[match.you.chosen]) : '');
      theirSlot.replaceChildren(match.rival.chosen ? cardBack() : '');
      delete yourSlot.dataset.result; delete theirSlot.dataset.result;
      this.get('[data-outcome]').textContent = 'VS';
    }
    const hand = this.get('[data-hand]');
    hand.replaceChildren(...match.you.hand.map((id, index) => {
      const button = cardElement(id, 'button') as HTMLButtonElement;
      button.type = 'button';
      button.disabled = !playing || match.phase !== 'choosing' || match.you.chosen !== null || this.busy;
      button.classList.toggle('chosen', match.you.chosen === index);
      button.setAttribute('aria-label', `${index + 1}: ${button.getAttribute('aria-label')}`);
      button.onclick = () => this.play(index);
      return button;
    }));
    const reward = match.reward ? ` +${match.reward} ${match.reward === 1 ? 'mosca' : 'moscas'}!` : match.reward === 0 && match.status !== 'playing' ? ' (sem moscas: limite de duelos premiados de hoje ou desistência)' : '';
    this.get('[data-status]').textContent =
      match.status === 'won' ? (match.reason === 'forfeit' ? `${match.rival.nickname} desistiu. Vitória sua!` : 'Você completou o conjunto e venceu!') + reward
      : match.status === 'lost' ? (match.reason === 'forfeit' ? 'Você desistiu do duelo.' : `${match.rival.nickname} completou o conjunto.`) + reward
      : match.status === 'draw' ? 'Empate depois de muitas rodadas!' + reward
      : match.phase === 'reveal' ? 'Revelando…'
      : match.you.chosen !== null ? 'Carta escolhida. Esperando o rival…' : 'Escolha uma carta da sua mão.';
    this.get('[data-finished]').hidden = playing;
    this.get<HTMLButtonElement>('[data-forfeit]').hidden = !playing;
    this.dialog.dataset.status = match.status;
    this.renderTimer();
    if (!playing) this.get<HTMLButtonElement>('[data-close]').focus();
  }
  // ---- Collection and packs ----
  private openCollection() {
    if (!this.host.ready() || this.active) return;
    this.collection.querySelector('[data-got]')!.textContent = '';
    this.renderCollection();
    this.collection.showModal(); this.host.changed();
    this.socket.timeout(6000).emit('cards:collection', (error, reply) => {
      if (error || !reply?.ok) { this.host.toast(error ? 'Não conseguimos carregar suas cartas.' : reply && !reply.ok ? reply.error : ''); return; }
      this.owned = reply.data; this.renderCollection();
    });
  }
  renderCollection() {
    if (!this.collection.open) return;
    const flies = this.host.flies();
    this.collection.querySelector('[data-wallet]')!.textContent = flies === null ? '🪰 —' : `🪰 ${flies}`;
    const buy = this.collection.querySelector<HTMLButtonElement>('[data-buy]')!;
    buy.disabled = this.buying || flies === null || flies < PACK.price;
    this.collection.querySelector('[data-count]')!.textContent = `${this.owned.length} de ${CARDS.length} cartas`;
    this.collection.querySelector('[data-grid]')!.replaceChildren(...CARDS.map(card => {
      const node = cardElement(card.id);
      if (!this.owned.includes(card.id)) { node.classList.add('missing'); node.setAttribute('aria-label', `${node.getAttribute('aria-label')} (ainda não tem)`); }
      return node;
    }));
  }
  private buy() {
    if (this.buying) return;
    this.buying = true; this.renderCollection();
    this.socket.timeout(6000).emit('cards:buyPack', (error, reply) => {
      this.buying = false;
      if (error || !reply?.ok) { this.host.toast(error ? 'Não conseguimos comprar agora.' : reply && !reply.ok ? reply.error : ''); this.renderCollection(); return; }
      this.owned = reply.data.collection;
      const got = this.collection.querySelector('[data-got]')!;
      got.replaceChildren(...reply.data.got.map(id => cardElement(id)));
      if (reply.data.refund) { const note = document.createElement('span'); note.textContent = `Repetidas: +${reply.data.refund} moscas`; got.append(note); }
      this.renderCollection();
    });
  }
}
