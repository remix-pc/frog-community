import Phaser from 'phaser';
import type { MapKind } from '../shared/protocol';
import { WORLD } from '../shared/world';

/** A light cuts a soft hole in the darkness; with `glow` it also adds a coloured halo on top. */
export type Light = { x: number; y: number; radius: number; intensity?: number; color?: number; glow?: number; flicker?: boolean };
type Profile = { color: number; day: number; night: number };

// Darkness per place. Outdoor places get a deep indigo night; indoor rooms keep their lamps on, so they only
// dim a little and stay warm. The cave is dark even during the day.
const OUTDOOR: Profile = { color: 0x141a46, day: 0, night: 0.6 };
const INDOOR: Profile = { color: 0x2a1708, day: 0, night: 0.32 };
export const NIGHT_PROFILES: Record<MapKind, Profile> = {
  plaza: OUTDOOR, cinema: OUTDOOR, lagoa: { color: 0x121a48, day: 0, night: 0.56 }, jardim: OUTDOOR,
  floresta: { color: 0x0c1a2a, day: 0, night: 0.66 },
  dojo: INDOOR, cafe: INDOOR, toca: { color: 0x24140a, day: 0, night: 0.4 }, biblioteca: INDOOR, palco: { color: 0x1c0f1c, day: 0, night: 0.45 },
  caverna: { color: 0x0c0a1e, day: 0.58, night: 0.7 },
};
const BRUSH = 'light-brush', BRUSH_SIZE = 256;
const WARM = 0xffc977;

export class NightLighting {
  private darkness?: Phaser.GameObjects.RenderTexture;
  private stamp?: Phaser.GameObjects.Image;
  private glows: Phaser.GameObjects.Image[] = [];
  private lights: Light[] = [];
  private profile: Profile = OUTDOOR;
  private level = 0;
  private tween?: Phaser.Tweens.Tween;
  private readonly calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  constructor(private scene: Phaser.Scene) {}

  /** A white radial gradient: the eraser for the darkness and, tinted, the glow. */
  private ensureBrush() {
    if (this.scene.textures.exists(BRUSH)) return;
    const canvas = this.scene.textures.createCanvas(BRUSH, BRUSH_SIZE, BRUSH_SIZE)!;
    const ctx = canvas.getContext(), half = BRUSH_SIZE / 2;
    const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.35, 'rgba(255,255,255,.85)');
    gradient.addColorStop(0.7, 'rgba(255,255,255,.3)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, BRUSH_SIZE, BRUSH_SIZE);
    canvas.refresh();
  }
  /** Recreates the layers for a freshly drawn map (the scene clears every object on map change). */
  build(kind: MapKind, lights: Light[], night: boolean) {
    this.ensureBrush();
    this.tween?.stop();
    this.profile = NIGHT_PROFILES[kind];
    this.lights = lights;
    this.glows = [];
    this.darkness = this.scene.add.renderTexture(0, 0, WORLD.width, WORLD.height).setOrigin(0).setDepth(2500);
    this.stamp = this.scene.make.image({ key: BRUSH, add: false });
    this.level = night ? 1 : 0;
    this.scene.game.canvas.dataset.darkness = String(this.alpha());
  }
  setLights(lights: Light[]) { this.lights = lights; }
  setNight(night: boolean, animate: boolean) {
    this.tween?.stop();
    const to = night ? 1 : 0;
    if (!animate || this.calm) { this.level = to; return; }
    const state = { level: this.level };
    this.tween = this.scene.tweens.add({ targets: state, level: to, duration: 900, onUpdate: () => { this.level = state.level; } });
  }
  /** Current darkness, for tests and the browser checks. */
  alpha() { return this.profile.day + (this.profile.night - this.profile.day) * this.level; }

  /** Redraws the darkness with the room's lights plus the moving ones (frogs, fireflies, spotlights). */
  update(time: number, moving: Light[]) {
    const darkness = this.darkness, stamp = this.stamp;
    if (!darkness || !stamp) return;
    const alpha = this.alpha();
    darkness.setVisible(alpha > 0.01);
    let used = 0;
    if (alpha > 0.01) {
      darkness.clear().fill(this.profile.color, alpha);
      const strength = alpha / this.profile.night;
      for (const light of [...this.lights, ...moving]) {
        const wobble = light.flicker && !this.calm ? 0.94 + Math.sin(time / 130 + light.x) * 0.04 + Math.sin(time / 57 + light.y) * 0.02 : 1;
        const radius = light.radius * wobble;
        stamp.setPosition(light.x, light.y).setScale(radius * 2 / BRUSH_SIZE).setAlpha(Math.min(1, (light.intensity ?? 0.9) * wobble));
        darkness.erase(stamp);
        if (light.glow) {
          const glow = this.glows[used] ?? (this.glows[used] = this.scene.add.image(0, 0, BRUSH).setDepth(2501).setBlendMode(Phaser.BlendModes.ADD));
          glow.setVisible(true).setPosition(light.x, light.y).setScale(radius * 1.3 / BRUSH_SIZE).setTint(light.color ?? WARM).setAlpha(light.glow * strength * wobble);
          used++;
        }
      }
    }
    for (let i = used; i < this.glows.length; i++) this.glows[i].setVisible(false);
    this.scene.game.canvas.dataset.darkness = alpha.toFixed(2);
  }
}
