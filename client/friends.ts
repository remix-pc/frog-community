import type { Socket } from 'socket.io-client';
import type { ClientEvents, Player, ServerEvents } from '../shared/protocol';
import type { FriendStatus } from '../shared/frogs';
import { nicknameKey } from '../shared/arcade';
import './friends.css';

type Host = { toast: (text: string) => void; ready: () => boolean; challenge: (nickname: string) => void };

// Friend list panel, friend requests and the "add friend" buttons on the people list.
export class FriendsUI {
  private friends: FriendStatus[] = [];
  private sent = new Set<string>();
  private requests: { id: string; nickname: string }[] = [];
  private prompt = document.createElement('section');

  constructor(private socket: Socket<ServerEvents, ClientEvents>, private host: Host, private list: HTMLElement, private count: HTMLElement) {
    this.prompt.id = 'friend-request';
    this.prompt.className = 'friend-request';
    this.prompt.hidden = true;
    this.prompt.setAttribute('role', 'alertdialog');
    this.prompt.setAttribute('aria-label', 'Pedido de amizade');
    this.prompt.innerHTML = `<p data-text></p><div><button type="button" data-accept>Aceitar</button><button type="button" data-decline>Agora não</button></div>`;
    document.querySelector('.world-panel')!.append(this.prompt);
    this.prompt.querySelector<HTMLButtonElement>('[data-accept]')!.onclick = () => this.respond(true);
    this.prompt.querySelector<HTMLButtonElement>('[data-decline]')!.onclick = () => this.respond(false);
    socket.on('friends:state', friends => { this.friends = friends; this.sent.clear(); this.render(); });
    socket.on('friend:requested', from => { this.requests = [...this.requests.filter(r => r.id !== from.id), from]; this.showRequest(); });
    socket.on('friend:added', nickname => this.host.toast(`Você e ${nickname} agora são amigos!`));
    socket.on('player:left', id => { this.requests = this.requests.filter(r => r.id !== id); this.showRequest(); });
    this.render();
  }
  isFriend(nickname: string) { return this.friends.some(f => nicknameKey(f.nickname) === nicknameKey(nickname)); }
  reset() { this.friends = []; this.sent.clear(); this.requests = []; this.showRequest(); this.render(); }
  /** The button shown beside a frog in the people list. */
  addButton(player: Player) {
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'icon-button add-friend';
    const friend = this.isFriend(player.nickname), sent = this.sent.has(player.id);
    button.textContent = friend ? '♥' : sent ? '…' : '+';
    button.disabled = friend || sent;
    button.title = friend ? 'Vocês são amigos' : sent ? 'Pedido enviado' : 'Adicionar amigo';
    button.setAttribute('aria-label', friend ? `${player.nickname} é seu amigo` : sent ? `Pedido enviado para ${player.nickname}` : `Adicionar ${player.nickname} como amigo`);
    button.onclick = () => {
      if (!this.host.ready()) return;
      this.socket.timeout(6000).emit('friend:request', player.id, (error, reply) => {
        if (error || !reply?.ok) { this.host.toast(error ? 'Não conseguimos enviar o pedido.' : reply && !reply.ok ? reply.error : ''); return; }
        this.sent.add(player.id); this.host.toast(`Pedido de amizade enviado para ${player.nickname}.`); this.onChange();
      });
    };
    return button;
  }
  onChange = () => {};
  private showRequest() {
    const next = this.requests[0];
    this.prompt.hidden = !next;
    if (next) this.prompt.querySelector('[data-text]')!.textContent = `${next.nickname} quer ser seu amigo!`;
  }
  private respond(accept: boolean) {
    const request = this.requests.shift(); this.showRequest();
    if (!request) return;
    this.socket.timeout(6000).emit('friend:respond', request.id, accept, (error, reply) => {
      if (error || !reply?.ok) this.host.toast(error ? 'Não conseguimos responder o pedido.' : reply && !reply.ok ? reply.error : '');
    });
  }
  private act(event: 'friend:goto' | 'friend:remove', nickname: string, failure: string) {
    if (!this.host.ready()) return;
    this.socket.timeout(6000).emit(event, nickname, (error, reply) => { if (error || !reply?.ok) this.host.toast(error ? failure : reply && !reply.ok ? reply.error : ''); });
  }
  private visit(nickname: string) {
    if (!this.host.ready()) return;
    this.socket.timeout(6000).emit('toca:enter', nickname, (error, reply) => { if (error || !reply?.ok) this.host.toast(error ? 'Não conseguimos chegar à toca.' : reply && !reply.ok ? reply.error : ''); });
  }
  render() {
    this.count.textContent = String(this.friends.filter(f => f.online).length);
    this.list.replaceChildren();
    if (!this.friends.length) {
      const empty = document.createElement('li'); empty.className = 'friends-empty';
      empty.textContent = 'Ainda sem amigos. Use + na aba ao lado para chamar alguém.';
      this.list.append(empty); return;
    }
    for (const friend of [...this.friends].sort((a, b) => Number(b.online) - Number(a.online) || a.nickname.localeCompare(b.nickname))) {
      const row = document.createElement('li'); row.className = 'friend-row';
      const dot = document.createElement('i'); dot.className = friend.online ? 'online' : '';
      const text = document.createElement('div');
      const name = document.createElement('strong'); name.textContent = friend.nickname;
      const place = document.createElement('small'); place.textContent = friend.place ?? 'Fora do brejo';
      text.append(name, place);
      const go = document.createElement('button'); go.type = 'button'; go.className = 'icon-button'; go.textContent = '➜';
      go.disabled = !friend.online; go.title = 'Ir até'; go.setAttribute('aria-label', `Ir até ${friend.nickname}`);
      go.onclick = () => this.act('friend:goto', friend.nickname, 'Não conseguimos chegar até lá.');
      const home = document.createElement('button'); home.type = 'button'; home.className = 'icon-button'; home.textContent = '🏠';
      home.title = 'Visitar toca'; home.setAttribute('aria-label', `Visitar a toca de ${friend.nickname}`);
      home.onclick = () => this.visit(friend.nickname);
      const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'icon-button'; remove.textContent = '×';
      remove.title = 'Desfazer amizade'; remove.setAttribute('aria-label', `Desfazer amizade com ${friend.nickname}`);
      remove.onclick = () => { if (window.confirm(`Desfazer a amizade com ${friend.nickname}?`)) this.act('friend:remove', friend.nickname, 'Não conseguimos atualizar a lista.'); };
      const duel = document.createElement('button'); duel.type = 'button'; duel.className = 'icon-button'; duel.textContent = '⚔';
      duel.disabled = !friend.online; duel.title = 'Desafiar para Cartas do Brejo'; duel.setAttribute('aria-label', `Desafiar ${friend.nickname} para um duelo de cartas`);
      duel.onclick = () => this.host.challenge(friend.nickname);
      row.append(dot, text, go, duel, home, remove);
      this.list.append(row);
    }
  }
}
