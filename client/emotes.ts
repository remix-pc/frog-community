import type { Socket } from 'socket.io-client';
import { ACTIONS, EMOTES, type Action, type ClientEvents, type EmoteId, type ServerEvents } from '../shared/protocol';
import './emotes.css';

const isTyping = (target: EventTarget | null) => target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement;

// Emotes and frog actions, opened from the self card or with keyboard shortcuts.
export class EmoteUI {
  readonly button = document.createElement('button');
  private menu = document.createElement('section');

  constructor(private socket: Socket<ServerEvents, ClientEvents>, private ready: () => boolean) {
    this.button.id = 'emote-button';
    this.button.type = 'button';
    this.button.className = 'icon-button';
    this.button.setAttribute('aria-label', 'Emotes e ações');
    this.button.title = 'Emotes e ações (E)';
    this.button.setAttribute('aria-expanded', 'false');
    this.button.setAttribute('aria-controls', 'emote-menu');
    this.button.textContent = '😀';
    this.button.onclick = () => this.toggle();

    this.menu.id = 'emote-menu';
    this.menu.className = 'emote-menu';
    this.menu.hidden = true;
    this.menu.setAttribute('aria-label', 'Emotes e ações');
    const emotes = document.createElement('div'); emotes.className = 'emote-grid'; emotes.setAttribute('role', 'group'); emotes.setAttribute('aria-label', 'Emotes');
    EMOTES.forEach((emote, index) => {
      const choice = document.createElement('button'); choice.type = 'button';
      choice.textContent = emote.emoji; choice.title = `${emote.name} (${(index + 1) % 10})`;
      choice.setAttribute('aria-label', `Emote: ${emote.name}`);
      choice.onclick = () => { this.emote(emote.id); this.close(); };
      emotes.append(choice);
    });
    const actions = document.createElement('div'); actions.className = 'emote-actions'; actions.setAttribute('role', 'group'); actions.setAttribute('aria-label', 'Ações');
    for (const action of ACTIONS) {
      const choice = document.createElement('button'); choice.type = 'button';
      choice.dataset.action = action.id;
      choice.innerHTML = `<span></span><kbd>${action.key.toUpperCase()}</kbd>`;
      choice.querySelector('span')!.textContent = action.name;
      choice.onclick = () => { this.act(action.id); this.close(); };
      actions.append(choice);
    }
    const hint = document.createElement('p'); hint.textContent = 'Atalhos: E abre, 1–0 emotes. Ande para parar.';
    this.menu.append(emotes, actions, hint);
    document.querySelector('.world-panel')!.append(this.menu);

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !this.menu.hidden) { this.close(); this.button.focus(); return; }
      if (!this.ready() || isTyping(event.target) || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      const key = event.key.toLowerCase();
      const action = ACTIONS.find(a => a.key === key);
      if (key === 'e') { event.preventDefault(); this.toggle(); }
      else if (action) { event.preventDefault(); this.act(action.id); }
      else if (!this.menu.hidden && /^[0-9]$/.test(key)) { event.preventDefault(); this.emote(EMOTES[(Number(key) + 9) % 10].id); this.close(); }
    });
    document.addEventListener('pointerdown', event => {
      if (!this.menu.hidden && !this.menu.contains(event.target as Node) && event.target !== this.button) this.close();
    });
  }
  emote(id: EmoteId) { if (this.ready()) this.socket.emit('player:emote', id); }
  act(action: Action) { if (this.ready()) this.socket.emit('player:action', action); }
  toggle() { if (this.menu.hidden) this.open(); else this.close(); }
  open() {
    if (!this.ready()) return;
    this.menu.hidden = false; this.button.setAttribute('aria-expanded', 'true');
    this.menu.querySelector<HTMLButtonElement>('button')?.focus();
  }
  close() { this.menu.hidden = true; this.button.setAttribute('aria-expanded', 'false'); }
  setEnabled(enabled: boolean) { this.button.disabled = !enabled; if (!enabled) this.close(); }
}
