import type { Socket } from 'socket.io-client';
import type { ClientEvents, MapId, Point, ServerEvents } from '../shared/protocol';
import type { Furniture, Wallet } from '../shared/frogs';
import { FURNITURE, tocaMapId } from '../shared/toca';
import type { PlazaScene } from './scene';
import { dataSvg, furnitureSvg } from './art';
import './toca.css';

type Host = { toast: (text: string) => void; ready: () => boolean; wallet: () => Wallet; nickname: () => string | null; changed: () => void };

// "Minha toca" button, and the decorating panel the owner uses inside their own burrow.
export class TocaUI {
  readonly homeButton = document.createElement('button');
  readonly decorateButton = document.createElement('button');
  private panel = document.createElement('section');
  private layout: Furniture[] = [];
  private mapId: MapId = 'plaza';
  private selected: string | null = null;
  private saving = false;

  constructor(private socket: Socket<ServerEvents, ClientEvents>, private scene: PlazaScene, private host: Host) {
    this.homeButton.id = 'toca-button'; this.homeButton.type = 'button'; this.homeButton.className = 'icon-button';
    this.homeButton.textContent = '🏠'; this.homeButton.title = 'Ir para a minha toca';
    this.homeButton.setAttribute('aria-label', 'Ir para a minha toca');
    this.homeButton.onclick = () => this.goHome();
    this.decorateButton.id = 'decorate-button'; this.decorateButton.type = 'button'; this.decorateButton.className = 'icon-button';
    this.decorateButton.textContent = '🪑'; this.decorateButton.title = 'Decorar a toca';
    this.decorateButton.setAttribute('aria-label', 'Decorar a toca'); this.decorateButton.setAttribute('aria-pressed', 'false');
    this.decorateButton.hidden = true;
    this.decorateButton.onclick = () => this.setDecorating(this.panel.hidden);

    this.panel.id = 'decorate-panel'; this.panel.className = 'decorate-panel'; this.panel.hidden = true;
    this.panel.setAttribute('aria-label', 'Decorar a toca');
    this.panel.innerHTML = `<div class="decorate-head"><strong>Decorar a toca</strong><button type="button" data-done>Concluir</button></div>
      <p>Escolha um móvel e clique no chão para colocá-lo. Clique num móvel para tirá-lo.</p><div class="decorate-items" role="group" aria-label="Seus móveis"></div>`;
    document.querySelector('.world-panel')!.append(this.panel);
    this.panel.querySelector<HTMLButtonElement>('[data-done]')!.onclick = () => this.setDecorating(false);
    socket.on('toca:furniture', furniture => { this.layout = furniture; this.scene.setFurniture(furniture); });
    socket.on('wallet:state', () => { if (!this.panel.hidden) this.render(); });
    scene.onPlaceFurniture = point => this.place(point);
    scene.onRemoveFurniture = itemId => this.save(this.layout.filter(f => f.itemId !== itemId));
  }
  private get ownToca() { const nickname = this.host.nickname(); return !!nickname && this.mapId === tocaMapId(nickname); }
  get decorating() { return !this.panel.hidden; }
  enterMap(mapId: MapId, layout: Furniture[]) {
    this.mapId = mapId; this.layout = layout;
    this.setDecorating(false);
    this.refresh();
  }
  refresh() {
    const ready = this.host.ready();
    this.homeButton.disabled = !ready || this.ownToca;
    this.decorateButton.hidden = !this.ownToca;
    this.decorateButton.disabled = !ready;
    if (!ready && this.decorating) this.setDecorating(false);
  }
  private goHome() {
    if (!this.host.ready()) return;
    this.socket.timeout(6000).emit('toca:enter', null, (error, reply) => {
      if (error || !reply?.ok) this.host.toast(error ? 'Não conseguimos ir para a toca.' : reply && !reply.ok ? reply.error : '');
    });
  }
  setDecorating(on: boolean) {
    const active = on && this.ownToca && this.host.ready();
    this.panel.hidden = !active;
    this.decorateButton.setAttribute('aria-pressed', String(active));
    this.scene.setDecorating(active);
    if (active) this.render();
    this.host.changed();
  }
  private owned() { return FURNITURE.filter(f => this.host.wallet().inventory.includes(`furniture-${f.id}`)); }
  private render() {
    const items = this.panel.querySelector('.decorate-items')!; items.replaceChildren();
    const owned = this.owned();
    if (!this.selected || !owned.some(f => f.id === this.selected)) this.selected = owned[0]?.id ?? null;
    if (!owned.length) {
      const empty = document.createElement('p'); empty.textContent = 'Você ainda não tem móveis. Compre no Mercadinho do Brejo, aba Toca.';
      items.append(empty); return;
    }
    for (const piece of owned) {
      const button = document.createElement('button'); button.type = 'button';
      button.setAttribute('aria-pressed', String(piece.id === this.selected));
      const placed = this.layout.some(f => f.itemId === piece.id);
      button.setAttribute('aria-label', `${piece.name}${placed ? ' (na toca)' : ''}`); button.title = piece.name;
      const image = document.createElement('img'); image.alt = ''; image.src = dataSvg(furnitureSvg(piece.id));
      button.append(image);
      if (placed) { const mark = document.createElement('span'); mark.textContent = '✓'; button.append(mark); }
      button.onclick = () => { this.selected = piece.id; this.render(); };
      items.append(button);
    }
  }
  private place(point: Point) {
    if (!this.selected) { this.host.toast('Compre móveis no Mercadinho do Brejo para decorar.'); return; }
    // Each piece exists once, so placing it again moves it.
    this.save([...this.layout.filter(f => f.itemId !== this.selected), { id: this.selected, itemId: this.selected, x: Math.round(point.x), y: Math.round(point.y) }]);
  }
  private save(layout: Furniture[]) {
    if (this.saving || !this.host.ready()) return;
    this.saving = true;
    this.socket.timeout(6000).emit('toca:layout', layout, (error, reply) => {
      this.saving = false;
      if (error || !reply?.ok) { this.host.toast(error ? 'Não conseguimos salvar a decoração.' : reply && !reply.ok ? reply.error : ''); return; }
      this.layout = reply.data; this.scene.setFurniture(reply.data);
      if (this.decorating) this.render();
    });
  }
}
