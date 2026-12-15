import Phaser from 'phaser';
import { COLORS, GLASSES, HATS, mapKind, OUTFITS, type Appearance, type MapId, type Player, type Point } from '../shared/protocol';
import type { Furniture } from '../shared/frogs';
import { FURNITURE, onTocaFloor } from '../shared/toca';
import { inEllipse, isWalkable, LAMPS, POND, TREES, WORLD } from '../shared/world';
import { MUD } from '../shared/mud';
import { arcadeSvg, dataSvg, fireflyConsoleSvg, fishingDockSvg, furnitureSvg, shopStallSvg, tadpoleSvg, tocaGroundSvg, frogSvg, glassesSvg, groundSvg, hatSvg, lampSvg, outfitSvg, treeSvg } from './art';
import { ARCADE } from '../shared/arcade';
import { FIREFLY } from '../shared/firefly';
import { fishingSpotIn } from '../shared/fishing';
import { PETS, SHOP } from '../shared/shop';
import { CINEMA_LAMPS, CINEMA_SCREEN, CINEMA_SEATS, CINEMA_TREES } from '../shared/cinema';
import { BIBLIOTECA, CAFE, CAVERNA, DOJO, FLORESTA, JARDIM, LAGOA, onStage, PALCO, portalsOf, ROOM_PORTALS, seatsOf } from '../shared/rooms';
import type { GardenStages } from '../shared/garden';
import { NightLighting, type Light } from './lighting';
import { benchSvg, bibliotecaGroundSvg, cavernaGroundSvg, crystalSvg, flowerBedSvg, fountainSvg, jardimGroundSvg, palcoGroundSvg, readingTableSvg, spotlightSvg, stalagmiteSvg, waterDropSvg } from './more-rooms-art';
import { GOLDEN_FLIES } from '../shared/forest';
import { cinemaChairSvg, cinemaGroundSvg, cinemaScreenSvg, seatedCapSvg, seatedFrogSvg, seatedGlassesSvg, seatedOutfitSvg } from './cinema-art';
import { cafeChairSvg, cafeGroundSvg, cafeTableSvg, cushionSvg, dojoGroundSvg, dojoTableSvg, florestaGroundSvg, goldenFlySvg, lagoaGroundSvg, lanternSvg, logSvg, palmSvg, portalSignSvg, pottedPlantSvg } from './rooms-art';

const GROUNDS: Record<ReturnType<typeof mapKind>, string> = { plaza: 'ground', cinema: 'cinema-ground', toca: 'toca-ground', dojo: 'dojo-ground', lagoa: 'lagoa-ground', floresta: 'floresta-ground', cafe: 'cafe-ground', caverna: 'caverna-ground', jardim: 'jardim-ground', biblioteca: 'biblioteca-ground', palco: 'palco-ground' };
// Low seats drawn under a sitting frog, per room.
const SEAT_TEXTURES: Partial<Record<ReturnType<typeof mapKind>, string>> = { dojo: 'cushion', palco: 'cushion', jardim: 'bench', cafe: 'cafe-chair', biblioteca: 'cafe-chair' };
const LABEL_DEPTH = 2600;
// Only the cinema shows a seated frog from behind; cushions and café chairs use the grass crouch.
const theaterSeat = (seatId: string | null) => seatId?.startsWith('seat-') ? seatId : null;
const SIGN_LABELS = [...new Set(Object.values(ROOM_PORTALS).flat().map(p => p.label))];

type Avatar = { root: Phaser.GameObjects.Container; visual: Phaser.GameObjects.Container; base: Phaser.GameObjects.Image; label: Phaser.GameObjects.Text; shadow: Phaser.GameObjects.Ellipse; layers: Record<keyof Appearance, Phaser.GameObjects.Image>; hand: Phaser.GameObjects.Text; pet?: Phaser.GameObjects.Image; spot?: Phaser.GameObjects.Ellipse; rendered: string; target: Player; phase: number };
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
  private lighting = new NightLighting(this);
  private crystals = new Map<string, { image: Phaser.GameObjects.Image; litUntil: number }>();
  private caveBloomUntil = 0;
  private beds = new Map<string, Phaser.GameObjects.Image>();
  private garden: GardenStages = {};
  onBookshelf: (index: number) => void = () => {};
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
  private goldenFlies = new Map<string, Phaser.GameObjects.Image>();
  private foundFlies = new Set<string>();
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
    this.load.svg('dojo-ground', dataSvg(dojoGroundSvg()));
    this.load.svg('dojo-table', dataSvg(dojoTableSvg()));
    this.load.svg('cushion', dataSvg(cushionSvg()));
    this.load.svg('lantern', dataSvg(lanternSvg()));
    this.load.svg('lagoa-ground', dataSvg(lagoaGroundSvg()));
    this.load.svg('palm', dataSvg(palmSvg()));
    this.load.svg('floresta-ground', dataSvg(florestaGroundSvg()));
    this.load.svg('log', dataSvg(logSvg()));
    this.load.svg('golden-fly', dataSvg(goldenFlySvg()));
    this.load.svg('cafe-ground', dataSvg(cafeGroundSvg()));
    this.load.svg('cafe-table', dataSvg(cafeTableSvg()));
    this.load.svg('cafe-chair', dataSvg(cafeChairSvg()));
    this.load.svg('potted-plant', dataSvg(pottedPlantSvg()));
    SIGN_LABELS.forEach(label => this.load.svg(`sign:${label}`, dataSvg(portalSignSvg(label))));
    FURNITURE.forEach(f => this.load.svg(`furniture:${f.id}`, dataSvg(furnitureSvg(f.id))));
    this.load.svg('lamp', dataSvg(lampSvg()));
    this.load.svg('caverna-ground', dataSvg(cavernaGroundSvg()));
    this.load.svg('stalagmite', dataSvg(stalagmiteSvg()));
    CAVERNA.crystals.forEach(c => { this.load.svg(`crystal:${c.id}:off`, dataSvg(crystalSvg(c.color, false))); this.load.svg(`crystal:${c.id}:on`, dataSvg(crystalSvg(c.color, true))); });
    this.load.svg('jardim-ground', dataSvg(jardimGroundSvg()));
    this.load.svg('fountain', dataSvg(fountainSvg()));
    this.load.svg('bench', dataSvg(benchSvg()));
    this.load.svg('water-drop', dataSvg(waterDropSvg()));
    for (let stage = 0; stage < 4; stage++) for (let variant = 0; variant < 4; variant++) this.load.svg(`bed:${stage}:${variant}`, dataSvg(flowerBedSvg(stage, variant)));
    this.load.svg('biblioteca-ground', dataSvg(bibliotecaGroundSvg()));
    this.load.svg('reading-table', dataSvg(readingTableSvg()));
    this.load.svg('palco-ground', dataSvg(palcoGroundSvg()));
    this.load.svg('spotlight', dataSvg(spotlightSvg()));
    this.load.svg('ground', dataSvg(groundSvg()));
    this.load.svg('tree', dataSvg(treeSvg()));
    COLORS.forEach(c => this.load.svg(c.hex, dataSvg(frogSvg(c.hex))));
    PETS.forEach(p => this.load.svg(`pet:${p.id}`, dataSvg(tadpoleSvg(p.color))));
    OUTFITS.forEach(item => { if (item.id) this.load.svg(`outfit:${item.id}`, dataSvg(outfitSvg(item.id))); });
    GLASSES.forEach(item => { if (item.id) this.load.svg(`glasses:${item.id}`, dataSvg(glassesSvg(item.id))); });
    HATS.forEach(item => { if (item.id) this.load.svg(`hat:${item.id}`, dataSvg(hatSvg(item.id))); });
  }
  private ripples(area: { x: number; y: number; width: number; height: number }, count: number) {
    // Subtle glints drift across the water; everything remains readable at rest.
    for (let i = 0; i < count; i++) {
      const ripple = this.add.ellipse(area.x + (i * 97) % area.width, area.y + (i * 53) % area.height, 28 + (i % 7) * 3, 7).setStrokeStyle(2, 0xe9f3d3, 0.4);
      this.tweens.add({ targets: ripple, x: ripple.x + 15, alpha: 0.1, scaleX: 1.4, duration: 2200 + (i % 7) * 320, yoyo: true, repeat: -1, delay: i * 430 });
    }
  }
  private drawMap() {
    const kind = mapKind(this.mapId);
    let lamps: readonly Point[] = [], trees: readonly { x: number; y: number; scale: number }[] = [], lampTexture = 'lamp';
    this.add.image(0, 0, GROUNDS[kind]).setOrigin(0);
    this.furniture = [];
    this.goldenFlies.clear();
    switch (kind) {
      case 'toca': this.setFurniture(this.layout); break;
      case 'plaza':
        lamps = LAMPS; trees = TREES;
        this.add.graphics().lineStyle(100, 0xe2d6a8).lineBetween(490, 0, 490, 167).lineStyle(76, 0xe2d6a8).lineBetween(800, 0, 770, 150).lineStyle(64, 0xe2d6a8).lineBetween(1200, 555, 1110, 585);
        this.add.image(ARCADE.x, ARCADE.y + 12, 'arcade').setOrigin(0.5, 1).setDepth(ARCADE.y);
        this.add.image(FIREFLY.x, FIREFLY.y + 6, 'firefly-console').setOrigin(0.5, 1).setDepth(FIREFLY.y);
        this.add.image(SHOP.x, SHOP.y + 26, 'shop-stall').setOrigin(0.5, 1).setDepth(SHOP.y);
        this.ripples({ x: 800, y: 240, width: 260, height: 160 }, 7);
        break;
      case 'cinema':
        lamps = CINEMA_LAMPS; trees = CINEMA_TREES;
        this.add.image(CINEMA_SCREEN.x, CINEMA_SCREEN.y, 'cinema-screen').setOrigin(0.5, 1).setDepth(2502);
        for (const seat of CINEMA_SEATS) {
          this.add.image(seat.x, seat.y + 28, 'chair').setOrigin(0.5, 1).setDepth(seat.y - 30);
          this.add.image(seat.x, seat.y + 28, 'chair-back').setOrigin(0.5, 1).setDepth(seat.access.y + 0.5);
        }
        break;
      case 'dojo':
        lamps = DOJO.lanterns; lampTexture = 'lantern';
        DOJO.tables.forEach(t => this.add.image(t.x, t.y + 34, 'dojo-table').setOrigin(0.5, 1).setDepth(t.y));
        break;
      case 'lagoa':
        LAGOA.palms.forEach(t => this.add.image(t.x, t.y + 12 * t.scale, 'palm').setOrigin(0.5, 1).setScale(t.scale).setDepth(t.y));
        this.ripples({ x: 120, y: 120, width: 960, height: 220 }, 12);
        break;
      case 'floresta':
        trees = FLORESTA.trees;
        FLORESTA.logs.forEach(l => this.add.image(l.x, l.y + 20, 'log').setOrigin(0.5, 1).setDepth(l.y));
        for (const fly of GOLDEN_FLIES) {
          const image = this.add.image(fly.x, fly.y - 18, 'golden-fly').setDepth(fly.y).setVisible(!this.foundFlies.has(fly.id));
          this.tweens.add({ targets: image, y: fly.y - 26, alpha: 0.65, duration: 1300 + fly.x % 500, yoyo: true, repeat: -1 });
          this.goldenFlies.set(fly.id, image);
        }
        break;
      case 'cafe':
        CAFE.tables.forEach(t => this.add.image(t.x, t.y + 34, 'cafe-table').setOrigin(0.5, 1).setDepth(t.y));
        CAFE.plants.forEach(p => this.add.image(p.x, p.y + 10, 'potted-plant').setOrigin(0.5, 1).setDepth(p.y));
        break;
      case 'caverna':
        CAVERNA.stalagmites.forEach(s => this.add.image(s.x, s.y + 12 * s.scale, 'stalagmite').setOrigin(0.5, 1).setScale(s.scale).setDepth(s.y));
        this.crystals.clear();
        for (const c of CAVERNA.crystals) this.crystals.set(c.id, { image: this.add.image(c.x, c.y + 14, `crystal:${c.id}:off`).setOrigin(0.5, 1).setDepth(c.y), litUntil: 0 });
        this.caveBloomUntil = 0;
        break;
      case 'jardim': {
        const f = JARDIM.fountain;
        this.add.image(f.x, f.y + f.ry + 20, 'fountain').setOrigin(0.5, 1).setDepth(f.y);
        lamps = JARDIM.lanterns;
        this.beds.clear();
        JARDIM.beds.forEach((b, i) => this.beds.set(b.id, this.add.image(b.x, b.y + 24, this.bedTexture(b.id, i)).setOrigin(0.5, 1).setDepth(b.y)));
        break;
      }
      case 'biblioteca':
        BIBLIOTECA.tables.forEach(t => this.add.image(t.x, t.y + 34, 'reading-table').setOrigin(0.5, 1).setDepth(t.y));
        break;
      case 'palco':
        PALCO.spotlights.forEach(s => this.add.image(s.x, s.y + 6, 'spotlight').setOrigin(0.5, 1).setFlipX(s.x > 600).setDepth(s.y));
        break;
    }
    // Low seats (cushions, chairs, benches) sit under the frog; theater seats are drawn above.
    const seatTexture = SEAT_TEXTURES[kind] ?? 'cafe-chair';
    if (kind === 'jardim') JARDIM.benches.forEach(b => this.add.image(b.x, b.y + 14, 'bench').setOrigin(0.5, 1).setDepth(b.y - 20));
    else for (const seat of seatsOf(this.mapId)) if (!seat.theater) this.add.image(seat.x, seat.y + 12, seatTexture).setOrigin(0.5, 1).setDepth(seat.y - 20);
    const spot = fishingSpotIn(this.mapId);
    if (spot) this.add.image(spot.x, spot.y + 6, 'fishing-dock').setOrigin(0.5, 1).setScale(1.1).setDepth(spot.y - 40);
    if (kind !== 'toca') for (const portal of portalsOf(this.mapId)) {
      const { x, y } = portal.point, offset = y < 200 ? { x: 0, y: 70 } : y > 700 ? { x: 100, y: 8 } : x < 200 ? { x: 70, y: -10 } : { x: -70, y: -10 };
      // Signs stay readable above trees; only the night overlay covers them.
      this.add.image(x + offset.x, y + offset.y, `sign:${portal.label}`).setOrigin(0.5, 1).setDepth(2400);
    }
    lamps.forEach(lamp => this.add.image(lamp.x, lamp.y + 5, lampTexture).setOrigin(0.5, 1).setDepth(lamp.y));
    trees.forEach(t => this.add.image(t.x, t.y + 17 * t.scale, 'tree').setOrigin(0.5, 1).setScale(t.scale).setDepth(t.y));
    this.focusRing = this.add.ellipse(0, 0, 64, 27).setStrokeStyle(2.5, 0xfff6d7).setVisible(false);
    this.destination = this.add.circle(0, 0, 10).setStrokeStyle(2, 0x54744b).setVisible(false);
    this.lighting.build(kind, this.roomLights(), this.night);
    this.game.canvas.dataset.mapId = this.mapId;
    this.game.canvas.dataset.seatId = '';
    this.applyNight(false);
  }
  private bedTexture(bedId: string, index = JARDIM.beds.findIndex(b => b.id === bedId)) { return `bed:${this.garden[bedId] ?? 1}:${index % 4}`; }
  /** The lights that stay put in the current room. Moving ones (frogs, fireflies, crystals) are added each frame. */
  private roomLights(): Light[] {
    const lamp = (p: Point, radius = 175): Light[] => [{ x: p.x, y: p.y - 30, radius, intensity: 0.95 }, { x: p.x, y: p.y - 80, radius: 80, intensity: 0.6, glow: 0.75, flicker: true }];
    switch (mapKind(this.mapId)) {
      case 'plaza': return LAMPS.flatMap(l => lamp(l));
      case 'cinema': return [...CINEMA_LAMPS.flatMap(l => lamp(l)), { x: 720, y: 250, radius: 420, intensity: 0.85, color: 0xb8ceff, glow: 0.35 }];
      case 'dojo': return [{ x: 600, y: 480, radius: 520, intensity: 0.45 }, ...DOJO.lanterns.flatMap(l => [{ x: l.x, y: l.y - 20, radius: 210, intensity: 0.95 }, { x: l.x, y: l.y - 70, radius: 70, glow: 0.8, color: 0xff8a5a, flicker: true }])];
      case 'lagoa': return [
        { x: LAGOA.water.x, y: LAGOA.water.y + 20, radius: 300, intensity: 0.55, color: 0xcfdcff, glow: 0.35 },
        { x: LAGOA.pier.x, y: LAGOA.pier.y + 10, radius: 190, intensity: 0.9 },
      ];
      case 'floresta': return FLORESTA.mushrooms.map(m => ({ x: m.x, y: m.y - 6, radius: 85, intensity: 0.75, color: 0x9dffd6, glow: 0.7 }));
      case 'cafe': return [
        { x: 600, y: 470, radius: 560, intensity: 0.4 }, { x: 1080, y: 330, radius: 240, intensity: 0.9 },
        ...CAFE.tables.flatMap(t => [{ x: t.x, y: t.y - 10, radius: 160, intensity: 0.9 }, { x: t.x, y: t.y - 24, radius: 44, glow: 0.8, flicker: true }]),
      ];
      case 'toca': return [{ x: 600, y: 520, radius: 420, intensity: 0.5 },
        ...this.layout.filter(f => f.itemId === 'lamp').flatMap(f => [{ x: f.x, y: f.y - 30, radius: 220, intensity: 1 }, { x: f.x, y: f.y - 70, radius: 70, glow: 0.85, color: 0xfff0a0, flicker: true }])];
      case 'caverna': return [{ x: 1200, y: 455, radius: 220, intensity: 0.65, color: 0xb8e0a0, glow: 0.25 }, { x: CAVERNA.pool.x, y: CAVERNA.pool.y, radius: 150, intensity: 0.35, color: 0x5fb8c9, glow: 0.4 }];
      case 'jardim': return [...JARDIM.lanterns.flatMap(l => lamp(l, 160)), { x: JARDIM.fountain.x, y: JARDIM.fountain.y, radius: 200, intensity: 0.6, color: 0xa8e6ff, glow: 0.35 }];
      case 'biblioteca': return [{ x: 600, y: 470, radius: 560, intensity: 0.35 },
        ...BIBLIOTECA.tables.flatMap(t => [{ x: t.x, y: t.y - 10, radius: 180, intensity: 0.95 }, { x: t.x + 39, y: t.y - 52, radius: 50, glow: 0.85, flicker: true }])];
      case 'palco': return [{ x: 600, y: 260, radius: 360, intensity: 0.75, color: 0xffe2a8, glow: 0.25 },
        ...PALCO.spotlights.map(s => ({ x: s.x + (s.x < 600 ? 14 : -14), y: s.y - 120, radius: 50, glow: 0.9, color: 0xfff3b0 }))];
    }
  }
  /** Lights that move or change: frog halos, fireflies, lit crystals, the performer's spotlight. */
  private movingLights(time: number): Light[] {
    const lights: Light[] = [];
    const kind = mapKind(this.mapId);
    for (const [id, avatar] of this.avatars) {
      const self = id === this.selfId, { x, y } = avatar.root;
      lights.push({ x, y: y - 26, radius: self ? 120 : 80, intensity: self ? 0.75 : 0.55 });
      if (kind === 'palco' && onStage(avatar.root)) lights.push({ x, y: y - 30, radius: 150, intensity: 1, color: 0xfff0c0, glow: 0.22 });
    }
    if (kind === 'floresta') for (let i = 0; i < 14; i++) {
      lights.push({ x: 80 + (i * 263) % 1040 + Math.sin(time / 1700 + i * 1.7) * 70, y: 170 + (i * 149) % 560 + Math.cos(time / 1300 + i * 2.3) * 45,
        radius: 34, intensity: 0.5 + Math.sin(time / 300 + i) * 0.3, color: 0xf6ff8a, glow: 0.9 });
    }
    if (kind === 'floresta') for (const [, fly] of this.goldenFlies) if (fly.visible) lights.push({ x: fly.x, y: fly.y, radius: 60, intensity: 0.8, color: 0xffe98a, glow: 0.6 });
    if (kind === 'caverna') {
      for (const c of CAVERNA.crystals) {
        const lit = (this.crystals.get(c.id)?.litUntil ?? 0) > time, color = Phaser.Display.Color.HexStringToColor(c.color).color;
        lights.push(lit ? { x: c.x, y: c.y - 30, radius: 200, intensity: 0.95, color, glow: 0.6, flicker: true } : { x: c.x, y: c.y - 30, radius: 60, intensity: 0.35, color, glow: 0.3 });
      }
      if (this.caveBloomUntil > time) lights.push({ x: 600, y: 450, radius: 700, intensity: 0.8, color: 0xd9c8ff, glow: 0.25 });
    }
    return lights;
  }
  /** Crystals light up while any frog stands close and stay lit for a while; all six at once make the cave glow. */
  private updateCrystals(time: number) {
    if (mapKind(this.mapId) !== 'caverna') return;
    let allLit = true;
    for (const c of CAVERNA.crystals) {
      const crystal = this.crystals.get(c.id)!;
      const touched = [...this.avatars.values()].some(a => Math.hypot(a.target.x - c.x, a.target.y - c.y) <= CAVERNA.touch);
      const wasLit = crystal.litUntil > time;
      if (touched) crystal.litUntil = time + CAVERNA.glowMs;
      const lit = crystal.litUntil > time;
      if (lit !== wasLit) {
        crystal.image.setTexture(`crystal:${c.id}:${lit ? 'on' : 'off'}`);
        if (lit && !this.calm()) { this.tweens.killTweensOf(crystal.image); crystal.image.setScale(1.15); this.tweens.add({ targets: crystal.image, scale: 1, duration: 300, ease: 'Back.Out' }); }
      }
      allLit &&= lit;
    }
    this.game.canvas.dataset.crystalsLit = String(CAVERNA.crystals.filter(c => this.crystals.get(c.id)!.litUntil > time).length);
    if (allLit && this.caveBloomUntil < time - 8000) { this.caveBloomUntil = time + 4000; this.onCaveBloom(); }
  }
  onCaveBloom: () => void = () => {};
  private calm() { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
  /** Updates the flower beds; a freshly watered bed pops and gets a few drops. */
  setGarden(stages: GardenStages, wateredBy: string | null = null) {
    const previous = this.garden;
    this.garden = stages;
    if (!this.ready || mapKind(this.mapId) !== 'jardim') return;
    for (const [id, image] of this.beds) {
      image.setTexture(this.bedTexture(id));
      if (wateredBy && (stages[id] ?? 0) > (previous[id] ?? 0) && !this.calm()) {
        image.setScale(0.9); this.tweens.add({ targets: image, scale: 1, duration: 280, ease: 'Back.Out' });
        for (let i = 0; i < 4; i++) {
          const drop = this.add.image(image.x - 24 + i * 16, image.y - 70, 'water-drop').setDepth(image.depth + 1);
          this.tweens.add({ targets: drop, y: image.y - 20, alpha: 0, delay: i * 80, duration: 450, onComplete: () => drop.destroy() });
        }
      }
    }
    this.game.canvas.dataset.garden = JSON.stringify(stages);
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
      const portal = portalsOf(this.mapId).find(p => Math.abs(clicked.x - p.point.x) <= (p.point.y < 200 || p.point.y > 700 ? 90 : 40) && Math.abs(clicked.y - p.point.y) <= (p.point.y < 200 || p.point.y > 700 ? 28 : 60));
      const portalClicked = !!portal;
      if (!portalClicked) {
        const seat = seatsOf(this.mapId).find(s => s.theater
          ? Math.abs(clicked.x - s.x) <= 38 && clicked.y >= s.y - 42 && clicked.y <= s.y + 28
          : Math.abs(clicked.x - s.x) <= 36 && clicked.y >= s.y - 60 && clicked.y <= s.y + 18);
        if (seat) { this.onSit(seat.id); return; }
      }
      const spot = fishingSpotIn(this.mapId);
      const cabinetClicked = this.mapId === 'plaza' && Math.abs(clicked.x - ARCADE.x) <= 60 &&
        clicked.y >= ARCADE.y - 158 && clicked.y <= ARCADE.y + 12;
      const fireflyClicked = this.mapId === 'plaza' && Math.abs(clicked.x - FIREFLY.x) <= 42 &&
        clicked.y >= FIREFLY.y - 82 && clicked.y <= FIREFLY.y + 6;
      const shopClicked = this.mapId === 'plaza' && Math.abs(clicked.x - SHOP.x) <= 70 && clicked.y >= SHOP.y - 124 && clicked.y <= SHOP.y + 26;
      const dockClicked = !!spot && Math.abs(clicked.x - spot.x) <= 44 &&
        clicked.y >= spot.y - 118 && clicked.y <= spot.y + 6;
      const bed = this.mapId === 'jardim' ? JARDIM.beds.find(b => Math.abs(clicked.x - b.x) <= 66 && clicked.y >= b.y - 50 && clicked.y <= b.y + 26) : undefined;
      const shelf = this.mapId === 'biblioteca' && clicked.y < BIBLIOTECA.wallBottom ? BIBLIOTECA.shelves.findIndex(sh => Math.abs(clicked.x - sh.x) <= 104) : -1;
      const point = portal ? portal.point : cabinetClicked ? ARCADE.interaction : fireflyClicked ? FIREFLY.interaction
        : dockClicked ? spot!.interaction : shopClicked ? SHOP.interaction : bed ? bed.access : shelf >= 0 ? BIBLIOTECA.shelves[shelf].access : clicked;
      if (shelf >= 0) this.onBookshelf(shelf);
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
    this.lighting.setLights(this.roomLights());
  }
  /** Golden flies already caught today disappear from the trail. */
  setFoundFlies(found: readonly string[], caught?: string) {
    this.foundFlies = new Set(found);
    if (!this.ready) return;
    for (const [id, image] of this.goldenFlies) {
      if (id === caught && image.visible) {
        this.tweens.killTweensOf(image);
        this.tweens.add({ targets: image, y: image.y - 60, scale: 1.6, alpha: 0, duration: 700, onComplete: () => image.setVisible(false) });
      } else image.setVisible(!this.foundFlies.has(id));
    }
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
      const water = (this.mapId === 'plaza' && inEllipse(to, POND.x, POND.y, POND.rx, POND.ry))
        || (this.mapId === 'lagoa' && inEllipse(to, LAGOA.water.x, LAGOA.water.y, LAGOA.water.rx, LAGOA.water.ry));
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
    this.lighting.setNight(this.night, animate);
    this.game.canvas.dataset.timeOfDay = this.night ? 'night' : 'day';
  }
  setPlayers(players: Player[]) {
    this.pending = players;
    if (!this.ready) return;
    const ids = new Set(players.map(p => p.id));
    for (const [id, avatar] of this.avatars) if (!ids.has(id)) { avatar.root.destroy(); avatar.label.destroy(); avatar.pet?.destroy(); avatar.spot?.destroy(); this.avatars.delete(id); this.removeBubble(id); }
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
      }).setOrigin(0.5, 0).setPosition(player.x, player.y + 18).setDepth(LABEL_DEPTH);
      // Name tags float above the night so everyone stays easy to find.
      const root = this.add.container(player.x, player.y, [shadow, visual]);
      const avatar = { root, visual, base, layers, hand, label, shadow, rendered: '', target: player, phase: this.avatars.size * 2.1 };
      this.avatars.set(player.id, avatar);
      this.applyAppearance(avatar);
    }
    if (!ids.has(this.selfId)) this.focusRing?.setVisible(false);
  }
  private applyAppearance(avatar: Avatar) {
    const { color, appearance } = avatar.target, seatId = theaterSeat(avatar.target.seatId);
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
    const avatar = this.avatars.get(id);
    if (!this.ready || !avatar) return;
    this.removeBubble(id);
    // On the stage, speech gets the microphone: bigger letters and a golden frame.
    const mic = !emote && this.mapId === 'palco' && onStage(avatar.target);
    const label = this.add.text(0, 0, (mic ? '🎤 ' : '') + text.replace(/\s+/g, ' '), { fontFamily: 'Trebuchet MS, Segoe UI Emoji, sans-serif', fontSize: emote ? '30px' : mic ? '22px' : '17px', color: '#294a36', wordWrap: { width: 225, useAdvancedWrap: true }, align: 'center', lineSpacing: 3, padding: emote ? { y: 4 } : undefined }).setOrigin(0.5, 1);
    const w = Math.max(label.width + 24, 45), h = label.height + (emote ? 14 : 21);
    const panel = this.add.graphics().fillStyle(mic ? 0xfff6d8 : 0xfffef5, 1).lineStyle(mic ? 3.5 : 2, mic ? 0xd9a02b : 0x729768, mic ? 1 : 0.75);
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
    this.updateCrystals(time);
    this.lighting.update(time, this.movingLights(time));
    for (const [id, avatar] of this.avatars) {
      const { root, visual, target } = avatar;
      const blend = 1 - Math.exp(-delta / 70);
      root.x += (target.x - root.x) * blend; root.y += (target.y - root.y) * blend;
      root.setDepth(root.y);
      const theater = theaterSeat(target.seatId), action = target.seatId || target.moving ? null : target.action;
      const grounded = action === 'sit' || (!!target.seatId && !theater);
      const hopping = theater || grounded ? 0 : target.moving ? Math.abs(Math.sin(time / 105 + avatar.phase)) * 8
        : action === 'dance' ? Math.abs(Math.sin(time / 160)) * 13 : Math.sin(time / 420 + avatar.phase) * 1.2;
      visual.y = (theater ? -58 : grounded ? -24 : -29) - hopping;
      avatar.label.setPosition(root.x, root.y + (theater ? -8 : 18));
      avatar.shadow.y = theater ? -16 : 1;
      const facing = action === 'dance' ? (Math.floor(time / 480) % 2 ? -1 : 1) : target.facing;
      // Sitting on the grass is a front-facing crouch; the cinema art shows the frog from behind.
      visual.setScale(!theater && facing < 0 ? -1 : 1, theater ? 0.9 : grounded ? 0.84 : 1);
      visual.setAngle(target.moving ? Math.sin(time / 105 + avatar.phase) * 3 : action === 'dance' ? Math.sin(time / 160) * 9 : action === 'wave' ? Math.sin(time / 110) * 6 : 0);
      avatar.hand.setVisible(action === 'wave').setAngle(Math.sin(time / 110) * 28);
      this.updatePet(avatar, time, delta);
      this.updateSpot(avatar, time);
      if (id === this.selfId) {
        this.focusRing?.setVisible(true).setPosition(root.x, root.y + (theater ? -16 : 1)).setDepth(root.y - 0.5);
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
  /** A frog on the stage stands in a warm circle of light, day or night. */
  private updateSpot(avatar: Avatar, time: number) {
    const lit = this.mapId === 'palco' && onStage(avatar.root);
    if (!lit) { avatar.spot?.setVisible(false); return; }
    avatar.spot ??= this.add.ellipse(0, 0, 110, 38, 0xfff3b0, 0.4).setBlendMode(Phaser.BlendModes.ADD);
    avatar.spot.setVisible(true).setPosition(avatar.root.x, avatar.root.y + 2).setDepth(avatar.root.y - 1).setAlpha(0.35 + Math.sin(time / 400) * 0.05);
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
