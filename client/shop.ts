import type { Socket } from 'socket.io-client';
import { DEFAULT_APPEARANCE, type Appearance, type ClientEvents, type Player, type ServerEvents } from '../shared/protocol';
import { ArcadeProximity } from '../shared/arcade';
import { SHOP, SHOP_ITEMS, type ShopItem, type ShopKind } from '../shared/shop';
import type { Wallet } from '../shared/frogs';
import { dataSvg, frogSvg } from './art';
import './shop.css';

const KINDS: { kind: ShopKind; title: string }[] = [
  { kind: 'outfit', title: 'Roupas' }, { kind: 'glasses', title: 'Óculos' }, { kind: 'hat', title: 'Chapéus' },
  { kind: 'pet', title: 'Girinos' }, { kind: 'furniture', title: 'Toca' }
];
const isWearable = (kind: ShopKind): kind is keyof Appearance => kind === 'outfit' || kind === 'glasses' || kind === 'hat';

export type ShopHost = {
  wallet: () => Wallet; color: () => string; appearance: () => Appearance;
  canOpen: () => boolean; changed: () => void; toast: (text: string) => void;
  /** Applies an owned item right away (wearing it, adopting the pet…). */
  use: (item: ShopItem) => void;
  /** Whether an owned item is currently in use. */
  inUse: (item: ShopItem) => boolean;
  /** Art for items that are not worn by the frog. */
  preview: (item: ShopItem) => string;
};

export class ShopUI {
  readonly button = document.createElement('button');
  private proximity = new ArcadeProximity(SHOP);
  private dialog = document.createElement('dialog');
  private prompt = document.createElement('section');
  private kind: ShopKind = 'outfit';
  private buying: string | null = null;
  private previousFocus: HTMLElement | null = null;

  constructor(private socket: Socket<ServerEvents, ClientEvents>, private host: ShopHost) {
    this.button.id = 'shop-button'; this.button.type = 'button'; this.button.className = 'icon-button';
    this.button.setAttribute('aria-label', 'Abrir o Mercadinho do Brejo'); this.button.title = 'Mercadinho do Brejo';
    this.button.textContent = '🛒';
    this.button.onclick = () => this.open();

    this.prompt.id = 'shop-invite';
    this.prompt.className = 'arcade-invite shop-invite';
    this.prompt.hidden = true;
    this.prompt.setAttribute('aria-label', 'Convite do Mercadinho');
    this.prompt.innerHTML = `<span class="arcade-eyebrow">MERCADINHO DO BREJO</span><p role="status">Quer dar uma olhada?</p>
      <div class="arcade-actions"><button type="button" data-play>Ver produtos</button><button type="button" data-decline>Agora não</button></div>`;
    document.querySelector('.world-panel')!.append(this.prompt);
    this.prompt.querySelector<HTMLButtonElement>('[data-play]')!.onclick = () => this.open();
    this.prompt.querySelector<HTMLButtonElement>('[data-decline]')!.onclick = () => { this.prompt.hidden = true; };

    this.dialog.id = 'shop-dialog';
    this.dialog.className = 'shop-dialog';
    this.dialog.setAttribute('aria-labelledby', 'shop-title');
    this.dialog.innerHTML = `<div class="shop-head"><div><span class="eyebrow">TROQUE SUAS MOSCAS</span><h2 id="shop-title">Mercadinho do Brejo</h2></div><span class="shop-wallet" data-wallet role="status"></span><button type="button" class="icon-button" data-close aria-label="Fechar o mercadinho">×</button></div>
      <div class="shop-tabs" role="tablist" aria-label="Seções do mercadinho"></div>
      <div class="shop-grid" role="tabpanel" id="shop-panel"></div>
      <p class="shop-note">Ganhe moscas nos fliperamas e na pescaria: 1 mosca a cada 10 pontos.</p>`;
    document.body.append(this.dialog);
    this.get<HTMLButtonElement>('[data-close]').onclick = () => this.close();
    this.dialog.addEventListener('close', () => { this.host.changed(); this.previousFocus?.focus(); });
    socket.on('wallet:state', () => { if (this.active) this.render(); });
  }
  private get<T extends HTMLElement = HTMLElement>(selector: string) { return this.dialog.querySelector<T>(selector)!; }
  get active() { return this.dialog.open; }
  update(player: Player) {
    if (player.mapId !== 'plaza') { this.proximity.reset(); this.prompt.hidden = true; return; }
    if (this.active) return;
    const action = this.proximity.update(player);
    if (action === 'open') this.prompt.hidden = false;
    if (action === 'close') this.prompt.hidden = true;
  }
  reset() { this.close(); this.proximity.reset(); this.prompt.hidden = true; }
  setEnabled(enabled: boolean) { this.button.disabled = !enabled; }
  open() {
    if (this.active || !this.socket.connected || !this.host.canOpen()) return;
    this.previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.prompt.hidden = true;
    this.render();
    this.dialog.showModal(); this.host.changed();
    this.get<HTMLButtonElement>('.shop-tabs [aria-selected="true"]').focus();
  }
  close() { if (this.active) this.dialog.close(); }
  render() {
    const wallet = this.host.wallet();
    this.get('[data-wallet]').textContent = wallet.available ? `🪰 ${wallet.flies} moscas` : '🪰 indisponível';
    const tabs = this.get('.shop-tabs'); tabs.replaceChildren();
    const kinds = KINDS.filter(k => SHOP_ITEMS.some(item => item.kind === k.kind));
    kinds.forEach((entry, index) => {
      const tab = document.createElement('button'); tab.type = 'button'; tab.setAttribute('role', 'tab');
      tab.id = `shop-tab-${entry.kind}`; tab.setAttribute('aria-controls', 'shop-panel');
      tab.setAttribute('aria-selected', String(entry.kind === this.kind)); tab.tabIndex = entry.kind === this.kind ? 0 : -1;
      tab.textContent = entry.title;
      tab.onclick = () => { this.kind = entry.kind; this.render(); this.get<HTMLButtonElement>(`#shop-tab-${entry.kind}`).focus(); };
      tab.onkeydown = event => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        this.kind = kinds[(index + (event.key === 'ArrowRight' ? 1 : -1) + kinds.length) % kinds.length].kind;
        this.render(); this.get<HTMLButtonElement>(`#shop-tab-${this.kind}`).focus();
      };
      tabs.append(tab);
    });
    this.get('.shop-grid').setAttribute('aria-labelledby', `shop-tab-${this.kind}`);
    const grid = this.get('.shop-grid'); grid.replaceChildren();
    for (const item of SHOP_ITEMS.filter(i => i.kind === this.kind)) grid.append(this.card(item, wallet));
  }
  private card(item: ShopItem, wallet: Wallet) {
    const owned = wallet.inventory.includes(item.id), inUse = owned && this.host.inUse(item);
    const card = document.createElement('article'); card.className = 'shop-card'; card.dataset.item = item.id;
    const image = document.createElement('img'); image.alt = '';
    image.src = isWearable(item.kind) ? dataSvg(frogSvg(this.host.color(), { ...DEFAULT_APPEARANCE, [item.kind]: item.ref } as Appearance)) : this.host.preview(item);
    const name = document.createElement('strong'); name.textContent = item.name;
    const price = document.createElement('span'); price.className = 'shop-price'; price.textContent = owned ? 'Já é seu' : `🪰 ${item.price}`;
    const button = document.createElement('button'); button.type = 'button';
    if (owned) {
      const pet = item.kind === 'pet';
      button.textContent = pet ? (inUse ? 'Guardar' : 'Levar junto') : inUse ? 'Em uso' : isWearable(item.kind) ? 'Vestir' : 'Na sua toca';
      button.disabled = (inUse && !pet) || item.kind === 'furniture';
      button.setAttribute('aria-label', `${button.textContent}: ${item.name}`);
      button.onclick = () => { this.host.use(item); };
    } else {
      button.className = 'buy';
      button.textContent = this.buying === item.id ? 'Comprando…' : 'Comprar';
      button.disabled = !wallet.available || !!this.buying || wallet.flies < item.price;
      button.setAttribute('aria-label', `Comprar ${item.name} por ${item.price} moscas`);
      if (wallet.available && wallet.flies < item.price) button.title = `Faltam ${item.price - wallet.flies} moscas`;
      button.onclick = () => this.buy(item);
    }
    card.append(image, name, price, button);
    return card;
  }
  private buy(item: ShopItem) {
    if (this.buying || !this.socket.connected) return;
    this.buying = item.id; this.render();
    this.socket.timeout(6000).emit('shop:buy', item.id, (error, reply) => {
      this.buying = null;
      if (error || !reply?.ok) this.host.toast(error ? 'Não conseguimos confirmar a compra. Confira seu saldo.' : reply && !reply.ok ? reply.error : '');
      else this.host.toast(`${item.name} agora é seu!`);
      if (this.active) { this.render(); this.dialog.querySelector<HTMLButtonElement>(`[data-item="${item.id}"] button`)?.focus(); }
    });
  }
}
