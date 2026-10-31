import Phaser from 'phaser';
import { COLORS, GLASSES, HATS, mapKind, OUTFITS, type Appearance, type MapId, type Player, type Point } from '../shared/protocol';
import type { Furniture } from '../shared/frogs';
import { FURNITURE, onTocaFloor } from '../shared/toca';
import { inEllipse, isWalkable, LAMPS, POND, TREES, WORLD } from '../shared/world';
import { MUD } from '../shared/mud';
import { arcadeSvg, dataSvg, fireflyConsoleSvg, fishingDockSvg, furnitureSvg, shopStallSvg, tadpoleSvg, tocaGroundSvg, frogSvg, glassesSvg, groundSvg, hatSvg, lampGlowSvg, lampSvg, nightOverlaySvg, outfitSvg, treeSvg } from './art';
import { ARCADE } from '../shared/arcade';
import { FIREFLY } from '../shared/firefly';
import { FISHING } from '../shared/fishing';
import { PETS, SHOP } from '../shared/shop';
import { CINEMA_LAMPS, CINEMA_SCREEN, CINEMA_SEATS, CINEMA_TREES, portalOf } from '../shared/cinema';
import { cinemaChairSvg, cinemaGroundSvg, cinemaScreenSvg, seatedCapSvg, seatedFrogSvg, seatedGlassesSvg, seatedOutfitSvg } from './cinema-art';

type Avatar = { root: Phaser.GameObjects.Container; visual: Phaser.GameObjects.Container; base: Phaser.GameObjects.Image; label: Phaser.GameObjects.Text; shadow: Phaser.GameObjects.Ellipse; layers: Record<keyof Appearance, Phaser.GameObjects.Image>; hand: Phaser.GameObjects.Text; pet?: Phaser.GameObjects.Image; rendered: string; target: Player; phase: number };
export class PlazaScene extends Phaser.Scene {
  private avatars = new Map<string, Avatar>();
  private pending: Player[] = [];
  private ready = false;
  private mapId: MapId = 'plaza';
  private selfId = '';
  private enabled = false;
  private focusRing?: Phaser.GameObjects.Ellipse;
  private destination?: Phaser.GameObjects.Arc;
  private bubbles = new Map<string, { object: Phaser.GameObjects.Container; expires: number }>();
  private night = false;
  private nightOverlay?: Phaser.GameObjects.Image;
  private lampGlows: Phaser.GameObjects.Image[] = [];
  onMove: (point: Point) => void = () => {};
  onSit: (seatId: string) => void = () => {};
  onInvalid: () => void = () => {};
  onThrow: (point: Point) => void = () => {};
  onPlaceFurniture: (point: Point) => void = () => {};
  onRemoveFurniture: (itemId: string) => void = () => {};
  private aiming = false;
  private decorating = false;
  private layout: Furniture[] = [];
  private furniture: Phaser.GameObjects.Image[] = [];
  constructor() { super('plaza'); }
  preload() {
    this.load.svg('cinema-ground', dataSvg(cinemaGroundSvg()));
    this.load.svg('cinema-screen', dataSvg(cinemaScreenSvg()));
    this.load.svg('chair', dataSvg(cinemaChairSvg()));
    this.load.svg('chair-back', dataSvg(cinemaChairSvg(true)));
    this.load.svg('seated-glasses', dataSvg(seatedGlassesSvg()));
    this.load.svg('seated-cap', dataSvg(seatedCapSvg()));
    COLORS.forEach(c => this.load.svg(`seated:${c.hex}`, dataSvg(seatedFrogSvg(c.hex))));
    OUTFITS.forEach(item => { if (item.id) this.load.svg(`seated-outfit:${item.id}`, dataSvg(seatedOutfitSvg(item.id))); });
    this.load.svg('arcade', dataSvg(arcadeSvg()));
    this.load.svg('firefly-console', dataSvg(fireflyConsoleSvg()));
    this.load.svg('fishing-dock', dataSvg(fishingDockSvg()));
    this.load.svg('shop-stall', dataSvg(shopStallSvg()));
    this.load.svg('toca-ground', dataSvg(tocaGroundSvg()));
    FURNITURE.forEach(f => this.load.svg(`furniture:${f.id}`, dataSvg(furnitureSvg(f.id))));
    this.load.svg('lamp', dataSvg(lampSvg()));
    this.load.svg('lamp-glow', dataSvg(lampGlowSvg()));
    this.load.svg('night-overlay', dataSvg(nightOverlaySvg()));
    this.load.svg('ground', dataSvg(groundSvg()));
    this.load.svg('tree', dataSvg(treeSvg()));
    COLORS.forEach(c => this.load.svg(c.hex, dataSvg(frogSvg(c.hex))));
    PETS.forEach(p => this.load.svg(`pet:${p.id}`, dataSvg(tadpoleSvg(p.color))));
    OUTFITS.forEach(item => { if (item.id) this.load.svg(`outfit:${item.id}`, dataSvg(outfitSvg(item.id))); });
    GLASSES.forEach(item => { if (item.id) this.load.svg(`glasses:${item.id}`, dataSvg(glassesSvg(item.id))); });
    HATS.forEach(item => { if (item.id) this.load.svg(`hat:${item.id}`, dataSvg(hatSvg(item.id))); });
  }
  private drawMap() {
    const kind = mapKind(this.mapId), cinema = kind === 'cinema';
    const lamps = cinema ? CINEMA_LAMPS : kind === 'toca' ? [] : LAMPS, trees = cinema ? CINEMA_TREES : kind === 'toca' ? [] : TREES;
    this.add.image(0, 0, cinema ? 'cinema-ground' : kind === 'toca' ? 'toca-ground' : 'ground').setOrigin(0);
    this.furniture = [];
    if (kind === 'toca') this.setFurniture(this.layout);
    else if (!cinema) {
      this.add.graphics().lineStyle(100, 0xe2d6a8).lineBetween(490, 0, 490, 167);
      this.add.image(ARCADE.x, ARCADE.y + 12, 'arcade').setOrigin(0.5, 1).setDepth(ARCADE.y);
      this.add.image(FIREFLY.x, FIREFLY.y + 6, 'firefly-console').setOrigin(0.5, 1).setDepth(FIREFLY.y);
      this.add.image(FISHING.x, FISHING.y + 6, 'fishing-dock').setOrigin(0.5, 1).setScale(1.1).setDepth(FISHING.y - 40);
      this.add.image(SHOP.x, SHOP.y + 26, 'shop-stall').setOrigin(0.5, 1).setDepth(SHOP.y);
      // Subtle glints drift across the pond; everything remains readable at rest.
      for (let i = 0; i < 7; i++) {
        const ripple = this.add.ellipse(800 + (i * 43) % 260, 240 + (i * 53) % 160, 28 + i * 3, 7).setStrokeStyle(2, 0xe9f3d3, 0.4);
        this.tweens.add({ targets: ripple, x: ripple.x + 15, alpha: 0.1, scaleX: 1.4, duration: 2200 + i * 320, yoyo: true, repeat: -1, delay: i * 430 });
      }
    } else {
      this.add.image(CINEMA_SCREEN.x, CINEMA_SCREEN.y, 'cinema-screen').setOrigin(0.5, 1).setDepth(2502);
      for (const seat of CINEMA_SEATS) {
        this.add.image(seat.x, seat.y + 28, 'chair').setOrigin(0.5, 1).setDepth(seat.y - 30);
        this.add.image(seat.x, seat.y + 28, 'chair-back').setOrigin(0.5, 1).setDepth(seat.access.y + 0.5);
      }
    }
    lamps.forEach(lamp => this.add.image(lamp.x, lamp.y + 5, 'lamp').setOrigin(0.5, 1).setDepth(lamp.y));
    trees.forEach(t => this.add.image(t.x, t.y + 17 * t.scale, 'tree').setOrigin(0.5, 1).setScale(t.scale).setDepth(t.y));
    this.focusRing = this.add.ellipse(0, 0, 64, 27).setStrokeStyle(2.5, 0xfff6d7).setVisible(false);
    this.destination = this.add.circle(0, 0, 10).setStrokeStyle(2, 0x54744b).setVisible(false);
    this.nightOverlay = this.add.image(0, 0, 'night-overlay').setOrigin(0).setDepth(2500).setAlpha(0);
    this.lampGlows = lamps.map(lamp => this.add.image(lamp.x, lamp.y - 83, 'lamp-glow').setDepth(2501).setAlpha(0));
    if (cinema) this.lampGlows.push(this.add.image(720, 215, 'lamp-glow').setScale(1.8, 1).setDepth(2501).setAlpha(0));
    this.game.canvas.dataset.mapId = this.mapId;
    this.game.canvas.dataset.seatId = '';
    this.applyNight(false);
  }
  create() {
    this.drawMap();
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (!this.enabled || pointer.rightButtonDown()) return;
      const clicked = { x: pointer.worldX, y: pointer.worldY };
      if (this.aiming) { this.onThrow(clicked); return; }
      if (this.decorating && mapKind(this.mapId) === 'toca') {
        const placed = [...this.layout].reverse().find(f => Math.abs(clicked.x - f.x) <= 45 && clicked.y >= f.y - 80 && clicked.y <= f.y + 10);
        if (placed) this.onRemoveFurniture(placed.itemId);
        else if (onTocaFloor(clicked)) this.onPlaceFurniture(clicked);
        return;
      }
      // The cabinet is an obstacle. Clicking its art should lead to the playable side.
      const portal = portalOf(this.mapId);
      const portalClicked = Math.abs(clicked.x - portal.point.x) <= 90 && Math.abs(clicked.y - portal.point.y) <= 28;
      if (this.mapId === 'cinema' && !portalClicked) {
        const seat = CINEMA_SEATS.find(s => Math.abs(clicked.x - s.x) <= 38 && clicked.y >= s.y - 42 && clicked.y <= s.y + 28);
        if (seat) { this.onSit(seat.id); return; }
      }
      const cabinetClicked = this.mapId === 'plaza' && Math.abs(clicked.x - ARCADE.x) <= 60 &&
        clicked.y >= ARCADE.y - 158 && clicked.y <= ARCADE.y + 12;
      const fireflyClicked = this.mapId === 'plaza' && Math.abs(clicked.x - FIREFLY.x) <= 42 &&
        clicked.y >= FIREFLY.y - 82 && clicked.y <= FIREFLY.y + 6;
      const shopClicked = this.mapId === 'plaza' && Math.abs(clicked.x - SHOP.x) <= 70 && clicked.y >= SHOP.y - 124 && clicked.y <= SHOP.y + 26;
      const dockClicked = this.mapId === 'plaza' && Math.abs(clicked.x - FISHING.x) <= 44 &&
        clicked.y >= FISHING.y - 118 && clicked.y <= FISHING.y + 6;
      const point = portalClicked ? portal.point : cabinetClicked ? ARCADE.interaction : fireflyClicked ? FIREFLY.interaction
        : dockClicked ? FISHING.interaction : shopClicked ? SHOP.interaction : clicked;
      if (!isWalkable(point, this.mapId)) { this.onInvalid(); return; }
      this.onMove(point);
      this.destination!.setPosition(point.x, point.y).setVisible(true).setAlpha(1).setScale(0.5);
      this.tweens.killTweensOf(this.destination!);
      this.tweens.add({ targets: this.destination, scale: 1.7, alpha: 0, duration: 700 });
    });
    this.ready = true;
    this.applyNight(false);
    this.setPlayers(this.pending);
    this.game.canvas.dataset.ready = 'true';
  }
  setMap(mapId: MapId) {
    if (this.mapId === mapId) return;
    this.mapId = mapId;
    this.pending = [];
    if (!this.ready) return;
    this.clearBubbles();
    this.tweens.killAll();
    this.avatars.clear();
    this.children.removeAll(true);
    this.drawMap();
  }
  setFurniture(layout: Furniture[]) {
    this.layout = layout;
    if (!this.ready || mapKind(this.mapId) !== 'toca') return;
    this.furniture.forEach(image => image.destroy());
    // Rugs lie flat under everyone; other pieces sort by their base like the frogs.
    this.furniture = layout.map(f => this.add.image(f.x, f.y, `furniture:${f.itemId}`).setOrigin(0.5, f.itemId === 'rug' ? 0.6 : 1).setDepth(f.itemId === 'rug' ? 1 : f.y));
  }
  setDecorating(decorating: boolean) {
    this.decorating = decorating;
    this.game.canvas.style.cursor = decorating ? 'copy' : '';
    this.game.canvas.dataset.decorating = String(decorating);
  }
  setAiming(aiming: boolean) {
    this.aiming = aiming;
    this.game.canvas.style.cursor = aiming ? 'crosshair' : '';
    this.game.canvas.dataset.aiming = String(aiming);
  }
  throwMud(from: Point, to: Point) {
    if (!this.ready) return;
    const ball = this.add.circle(from.x, from.y, 7, 0x7a5a3a).setStrokeStyle(2, 0x4f3a27).setDepth(2900);
    const arc = Math.min(130, 30 + Math.hypot(to.x - from.x, to.y - from.y) * 0.35);
    const splash = () => {
      ball.destroy();
      const water = this.mapId === 'plaza' && inEllipse(to, POND.x, POND.y, POND.rx, POND.ry);
      if (water) {
        const ring = this.add.ellipse(to.x, to.y, 14, 6).setStrokeStyle(2, 0xe9f3d3, 0.9).setDepth(to.y);
        this.tweens.add({ targets: ring, scaleX: 4, scaleY: 4, alpha: 0, duration: 900, onComplete: () => ring.destroy() });
        return;
      }
      const blot = this.add.graphics().setDepth(to.y - 1).setPosition(to.x, to.y);
      blot.fillStyle(0x6e5136, 0.85).fillEllipse(0, 0, 34, 13);
      for (let i = 0; i < 6; i++) { const angle = i * 1.05 + 0.3; blot.fillCircle(Math.cos(angle) * 22, Math.sin(angle) * 9, 3 + (i % 3)); }
      blot.setScale(0.3);
      this.tweens.add({ targets: blot, scale: 1, duration: 140, ease: 'Back.Out' });
      this.tweens.add({ targets: blot, alpha: 0, delay: 900, duration: 600, onComplete: () => blot.destroy() });
      // A frog standing where the mud lands gives a little shake.
      for (const avatar of this.avatars.values()) {
        if (Math.hypot(avatar.root.x - to.x, avatar.root.y - to.y) > 30) continue;
        this.tweens.add({ targets: avatar.visual, angle: { from: -12, to: 12 }, duration: 70, yoyo: true, repeat: 2, onComplete: () => avatar.visual.setAngle(0) });
      }
    };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { splash(); return; }
    this.tweens.addCounter({ from: 0, to: 1, duration: MUD.flight, onUpdate: tween => {
      const t = tween.getValue() ?? 0;
      ball.setPosition(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t - Math.sin(Math.PI * t) * arc);
    }, onComplete: splash });
  }
  setSelf(id: string) { this.selfId = id; }
  setEnabled(enabled: boolean) { this.enabled = enabled; }
  setNight(night: boolean) {
    if (this.night === night) return;
    this.night = night;
    if (this.ready) this.applyNight(true);
  }
  private applyNight(animate: boolean) {
    if (!this.nightOverlay) return;
    const targets = [this.nightOverlay, ...this.lampGlows];
    this.tweens.killTweensOf(targets);
    if (animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.tweens.add({ targets, alpha: this.night ? 1 : 0, duration: 900 });
    } else targets.forEach(target => target.setAlpha(this.night ? 1 : 0));
    this.game.canvas.dataset.timeOfDay = this.night ? 'night' : 'day';
  }
  setPlayers(players: Player[]) {
    this.pending = players;
    if (!this.ready) return;
    const ids = new Set(players.map(p => p.id));
    for (const [id, avatar] of this.avatars) if (!ids.has(id)) { avatar.root.destroy(); avatar.pet?.destroy(); this.avatars.delete(id); this.removeBubble(id); }
    for (const player of players) {
      const existing = this.avatars.get(player.id);
      if (existing) { existing.target = player; this.applyAppearance(existing); continue; }
      const shadow = this.add.ellipse(0, 1, 48, 16, 0x3b6546, 0.2);
      const base = this.add.image(0, 0, player.color).setDisplaySize(73, 67);
      const layers = {
        outfit: this.add.image(0, 0, player.color).setDisplaySize(73, 67).setVisible(false),
        glasses: this.add.image(0, 0, player.color).setDisplaySize(73, 67).setVisible(false),
        hat: this.add.image(0, 0, player.color).setDisplaySize(73, 67).setVisible(false)
      };
      const hand = this.add.text(30, -14, '👋', { fontFamily: 'Segoe UI Emoji, sans-serif', fontSize: '24px', padding: { y: 4 } }).setOrigin(0.3, 0.9).setVisible(false);
      const visual = this.add.container(0, -29, [base, layers.outfit, layers.glasses, layers.hat, hand]);
      const label = this.add.text(0, 18, player.nickname, {
        fontFamily: 'Trebuchet MS, sans-serif', fontSize: '14px', fontStyle: 'bold', color: '#294a36', backgroundColor: '#fff9e5', padding: { x: 8, y: 4 }
      }).setOrigin(0.5, 0);
      const root = this.add.container(player.x, player.y, [shadow, visual, label]);
      const avatar = { root, visual, base, layers, hand, label, shadow, rendered: '', target: player, phase: this.avatars.size * 2.1 };
      this.avatars.set(player.id, avatar);
      this.applyAppearance(avatar);
    }
    if (!ids.has(this.selfId)) this.focusRing?.setVisible(false);
  }
  private applyAppearance(avatar: Avatar) {
    const { color, appearance, seatId } = avatar.target;
    const key = `${color}:${appearance.outfit}:${appearance.glasses}:${appearance.hat}:${seatId}`;
    if (avatar.rendered === key) return;
    avatar.base.setTexture(seatId ? `seated:${color}` : color);
    for (const category of ['outfit', 'glasses', 'hat'] as const) {
      const id = appearance[category];
      avatar.layers[category].setVisible(!!id);
      if (id) {
        const texture = seatId && category === 'outfit' ? `seated-outfit:${id}`
          : seatId && category === 'glasses' ? 'seated-glasses'
          : seatId && category === 'hat' && id === 'cap' ? 'seated-cap' : `${category}:${id}`;
        avatar.layers[category].setTexture(texture);
      }
    }
    avatar.rendered = key;
  }
  showBubble(id: string, text: string, emote = false) {
    if (!this.ready || !this.avatars.has(id)) return;
    this.removeBubble(id);
    const label = this.add.text(0, 0, text.replace(/\s+/g, ' '), { fontFamily: 'Trebuchet MS, Segoe UI Emoji, sans-serif', fontSize: emote ? '30px' : '17px', color: '#294a36', wordWrap: { width: 225, useAdvancedWrap: true }, align: 'center', lineSpacing: 3, padding: emote ? { y: 4 } : undefined }).setOrigin(0.5, 1);
    const w = Math.max(label.width + 24, 45), h = label.height + (emote ? 14 : 21);
    const panel = this.add.graphics().fillStyle(0xfffef5, 1).lineStyle(2, 0x729768, 0.75);
    panel.fillRoundedRect(-w / 2, -h + 8, w, h, 12).strokeRoundedRect(-w / 2, -h + 8, w, h, 12);
    panel.fillTriangle(-6, 8, 6, 8, 0, 16);
    const object = this.add.container(0, 0, [panel, label]).setDepth(3000);
    if (emote && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) { object.setScale(0.4); this.tweens.add({ targets: object, scale: 1, duration: 260, ease: 'Back.Out' }); }
    this.bubbles.set(id, { object, expires: this.time.now + (emote ? 3000 : 6000) });
  }
  showEmote(id: string, emoji: string) { this.showBubble(id, emoji, true); }
  removeBubble(id: string) { this.bubbles.get(id)?.object.destroy(); this.bubbles.delete(id); }
  clearBubbles() { for (const id of this.bubbles.keys()) this.removeBubble(id); }
  update(time: number, delta: number) {
    for (const [id, avatar] of this.avatars) {
      const { root, visual, target } = avatar;
      const blend = 1 - Math.exp(-delta / 70);
      root.x += (target.x - root.x) * blend; root.y += (target.y - root.y) * blend;
      root.setDepth(root.y);
      const action = target.seatId || target.moving ? null : target.action;
      const grounded = action === 'sit';
      const hopping = target.seatId || grounded ? 0 : target.moving ? Math.abs(Math.sin(time / 105 + avatar.phase)) * 8
        : action === 'dance' ? Math.abs(Math.sin(time / 160)) * 13 : Math.sin(time / 420 + avatar.phase) * 1.2;
      visual.y = (target.seatId ? -58 : grounded ? -24 : -29) - hopping;
      avatar.label.y = target.seatId ? -8 : 18;
      avatar.shadow.y = target.seatId ? -16 : 1;
      const facing = action === 'dance' ? (Math.floor(time / 480) % 2 ? -1 : 1) : target.facing;
      // Sitting on the grass is a front-facing crouch; the cinema art shows the frog from behind.
      visual.setScale(!target.seatId && facing < 0 ? -1 : 1, target.seatId ? 0.9 : grounded ? 0.84 : 1);
      visual.setAngle(target.moving ? Math.sin(time / 105 + avatar.phase) * 3 : action === 'dance' ? Math.sin(time / 160) * 9 : action === 'wave' ? Math.sin(time / 110) * 6 : 0);
      avatar.hand.setVisible(action === 'wave').setAngle(Math.sin(time / 110) * 28);
      this.updatePet(avatar, time, delta);
      if (id === this.selfId) {
        this.focusRing?.setVisible(true).setPosition(root.x, root.y + (target.seatId ? -16 : 1)).setDepth(root.y - 0.5);
        this.game.canvas.dataset.seatId = target.seatId ?? '';
      }
      const bubble = this.bubbles.get(id);
      if (bubble) {
        if (time > bubble.expires) this.removeBubble(id);
        else {
          const label = bubble.object.list[1] as Phaser.GameObjects.Text;
          bubble.object.setPosition(Phaser.Math.Clamp(root.x, 140, WORLD.width - 140), Math.max(root.y - 83, label.height + 24));
        }
      }
    }
  }
  // The tadpole trails behind its frog and wiggles; it waits beside the chair while the frog sits.
  private updatePet(avatar: Avatar, time: number, delta: number) {
    const { target, root } = avatar;
    if (!target.pet) { avatar.pet?.destroy(); avatar.pet = undefined; return; }
    const behind = { x: root.x - target.facing * 40, y: root.y + 6 };
    if (!avatar.pet) avatar.pet = this.add.image(behind.x, behind.y, `pet:${target.pet}`).setOrigin(0.5, 0.85).setDisplaySize(42, 28);
    const pet = avatar.pet;
    if (pet.texture.key !== `pet:${target.pet}`) pet.setTexture(`pet:${target.pet}`).setDisplaySize(42, 28);
    const blend = 1 - Math.exp(-delta / 260);
    pet.x += (behind.x - pet.x) * blend; pet.y += (behind.y - pet.y) * blend;
    const swimming = Math.hypot(behind.x - pet.x, behind.y - pet.y) > 4;
    pet.setFlipX(behind.x - pet.x > 1 || (!swimming && target.facing > 0));
    pet.setAngle(Math.sin(time / (swimming ? 70 : 260) + avatar.phase) * (swimming ? 9 : 4));
    pet.setDepth(pet.y);
  }
}
export function createPlaza(parent: HTMLElement) {
  const scene = new PlazaScene();
  const game = new Phaser.Game({ type: Phaser.AUTO, parent, width: WORLD.width, height: WORLD.height, backgroundColor: '#adc98a', scene, scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH }, render: { antialias: true }, audio: { noAudio: true } });
  const observer = new ResizeObserver(() => game.scale.refresh()); observer.observe(parent);
  return { scene, game };
}
