import { Container, Graphics, Text, TextStyle } from 'pixi.js';
import type { StatusEffect, StatusEffectInstance, TransformComponent } from '../core/components';

type SupportedStatus = 'marked' | 'shield' | 'burn' | 'rallied' | 'regeneration' | 'stun' | 'poison' | 'weakened';

interface StatusVisualSpec {
  color: number;
}

interface BadgeVisual {
  container: Container;
  background: Graphics;
  icon: Graphics;
  timer: Graphics;
  durationText: Text;
}

interface AuraVisual {
  graphics: Graphics;
  flashTime: number;
}

const BADGE_SIZE = 18;
const BADGE_GAP = 4;
const FLASH_DURATION = 0.35;
const BADGE_OUTLINE = { color: 0x222222, width: 1.2 };
const DURATION_STYLE = new TextStyle({
  fontFamily: 'Arial',
  fontSize: 8,
  fill: '#ffffff',
  fontWeight: 'bold',
  dropShadow: { color: '#000000', distance: 1 },
});

const STATUS_VISUALS: Record<SupportedStatus, StatusVisualSpec> = {
  marked: { color: 0xe04040 },
  shield: { color: 0x66ccff },
  burn: { color: 0xff7020 },
  rallied: { color: 0xffd040 },
  regeneration: { color: 0x50e070 },
  stun: { color: 0xffe060 },
  poison: { color: 0x60c040 },
  weakened: { color: 0x9050c0 },
};

const STATUS_ORDER: StatusEffect[] = [
  'shield',
  'marked',
  'burn',
  'rallied',
  'regeneration',
  'stun',
  'poison',
  'weakened',
];

function isSupportedStatus(status: StatusEffect): status is SupportedStatus {
  return status in STATUS_VISUALS;
}

function polarPoints(cx: number, cy: number, count: number, outerRadius: number, innerRadius: number, rotation = -Math.PI / 2): number[] {
  const points: number[] = [];
  for (let index = 0; index < count * 2; index += 1) {
    const radius = index % 2 === 0 ? outerRadius : innerRadius;
    const angle = rotation + (Math.PI * index) / count;
    points.push(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
  }
  return points;
}

function drawCrosshair(g: Graphics, size: number, color: number) {
  const center = size / 2;
  const radius = size * 0.28;
  g.circle(center, center, radius).stroke({ color, width: 1.6 });
  g.circle(center, center, radius * 0.5).stroke({ color, width: 1.2 });
  g.moveTo(center - radius - 2, center).lineTo(center + radius + 2, center).stroke({ color, width: 1.2 });
  g.moveTo(center, center - radius - 2).lineTo(center, center + radius + 2).stroke({ color, width: 1.2 });
}

function drawHex(g: Graphics, size: number, color: number) {
  const center = size / 2;
  g.poly(polarPoints(center, center, 3, size * 0.34, size * 0.34, Math.PI / 6))
    .fill({ color, alpha: 0.15 })
    .stroke({ color, width: 1.6 });
}

function drawFlame(g: Graphics, size: number, color: number) {
  const center = size / 2;
  g.poly([
    center,
    size * 0.1,
    size * 0.72,
    size * 0.38,
    size * 0.58,
    size * 0.86,
    center,
    size * 0.72,
    size * 0.42,
    size * 0.88,
    size * 0.28,
    size * 0.46,
  ]).fill({ color, alpha: 0.9 }).stroke({ color: 0xffd6b5, width: 1 });
}

function drawArrowUp(g: Graphics, size: number, color: number) {
  const center = size / 2;
  g.moveTo(center, size * 0.14)
    .lineTo(size * 0.74, size * 0.5)
    .lineTo(size * 0.58, size * 0.5)
    .lineTo(size * 0.58, size * 0.82)
    .lineTo(size * 0.42, size * 0.82)
    .lineTo(size * 0.42, size * 0.5)
    .lineTo(size * 0.26, size * 0.5)
    .closePath()
    .fill({ color, alpha: 0.92 })
    .stroke({ color: 0xfff1aa, width: 1 });
}

function drawPlus(g: Graphics, size: number, color: number) {
  const center = size / 2;
  g.rect(center - 1.5, size * 0.18, 3, size * 0.64).fill({ color });
  g.rect(size * 0.18, center - 1.5, size * 0.64, 3).fill({ color });
}

function drawStars(g: Graphics, size: number, color: number) {
  g.poly(polarPoints(size * 0.38, size * 0.42, 5, size * 0.18, size * 0.08))
    .fill({ color, alpha: 0.95 })
    .stroke({ color: 0xfff7cc, width: 1 });
  g.poly(polarPoints(size * 0.68, size * 0.64, 5, size * 0.12, size * 0.05))
    .fill({ color, alpha: 0.8 })
    .stroke({ color: 0xfff7cc, width: 0.8 });
}

function drawDroplet(g: Graphics, size: number, color: number) {
  g.poly([
    size * 0.5,
    size * 0.12,
    size * 0.74,
    size * 0.46,
    size * 0.64,
    size * 0.82,
    size * 0.36,
    size * 0.82,
    size * 0.26,
    size * 0.46,
  ]).fill({ color, alpha: 0.92 }).stroke({ color: 0xd7ffd0, width: 1 });
}

function drawArrowDown(g: Graphics, size: number, color: number) {
  const center = size / 2;
  g.moveTo(center, size * 0.86)
    .lineTo(size * 0.74, size * 0.5)
    .lineTo(size * 0.58, size * 0.5)
    .lineTo(size * 0.58, size * 0.18)
    .lineTo(size * 0.42, size * 0.18)
    .lineTo(size * 0.42, size * 0.5)
    .lineTo(size * 0.26, size * 0.5)
    .closePath()
    .fill({ color, alpha: 0.92 })
    .stroke({ color: 0xe7d7ff, width: 1 });
}

function drawBadgeIcon(g: Graphics, status: SupportedStatus, color: number) {
  g.clear();
  switch (status) {
    case 'marked':
      drawCrosshair(g, BADGE_SIZE, color);
      break;
    case 'shield':
      drawHex(g, BADGE_SIZE, color);
      break;
    case 'burn':
      drawFlame(g, BADGE_SIZE, color);
      break;
    case 'rallied':
      drawArrowUp(g, BADGE_SIZE, color);
      break;
    case 'regeneration':
      drawPlus(g, BADGE_SIZE, color);
      break;
    case 'stun':
      drawStars(g, BADGE_SIZE, color);
      break;
    case 'poison':
      drawDroplet(g, BADGE_SIZE, color);
      break;
    case 'weakened':
      drawArrowDown(g, BADGE_SIZE, color);
      break;
  }
}

function drawOrbitalStar(g: Graphics, x: number, y: number, radius: number, color: number) {
  g.poly(polarPoints(x, y, 5, radius, radius * 0.45))
    .fill({ color, alpha: 0.95 })
    .stroke({ color: 0xfff7cc, width: 1 });
}

function createBadgeVisual(): BadgeVisual {
  const container = new Container();
  const background = new Graphics();
  const icon = new Graphics();
  const timer = new Graphics();
  const durationText = new Text({ text: '', style: DURATION_STYLE });
  durationText.anchor.set(1, 1);
  durationText.x = BADGE_SIZE - 1;
  durationText.y = BADGE_SIZE - 1;
  container.addChild(background, timer, icon, durationText);
  return { container, background, icon, timer, durationText };
}

function createAuraVisual(): AuraVisual {
  return { graphics: new Graphics(), flashTime: 0 };
}

export class EntityStatusLayer {
  readonly container = new Container();
  private readonly auraLayer = new Container();
  private readonly badgeRow = new Container();
  private readonly badgeEntries = new Map<StatusEffect, BadgeVisual>();
  private readonly auraEntries = new Map<StatusEffect, AuraVisual>();
  private readonly maxDurations = new Map<StatusEffect, number>();
  private time = 0;

  constructor() {
    this.container.addChild(this.auraLayer, this.badgeRow);
  }

  update(transform: TransformComponent, effects: StatusEffectInstance[], deltaTime: number) {
    this.time += deltaTime;
    this.container.x = transform.x;
    this.container.y = transform.y;
    this.badgeRow.y = -54;
    this.syncEffects(effects);

    const renderableEffects = effects
      .filter(effect => isSupportedStatus(effect.type))
      .sort((left, right) => STATUS_ORDER.indexOf(left.type) - STATUS_ORDER.indexOf(right.type));
    const totalWidth = renderableEffects.length * BADGE_SIZE + Math.max(0, renderableEffects.length - 1) * BADGE_GAP;
    this.badgeRow.x = transform.width / 2 - totalWidth / 2;

    renderableEffects.forEach((effect, index) => {
      const spec = STATUS_VISUALS[effect.type];
      const badge = this.badgeEntries.get(effect.type)!;
      const aura = this.auraEntries.get(effect.type)!;
      const maxDuration = Math.max(this.maxDurations.get(effect.type) ?? effect.duration, effect.duration);
      this.maxDurations.set(effect.type, maxDuration);
      const progress = Math.max(0, Math.min(1, maxDuration > 0 ? effect.duration / maxDuration : 0));
      const blink = effect.duration <= 0.5 ? 0.55 + Math.abs(Math.sin(this.time * 18)) * 0.45 : 1;

      badge.container.x = index * (BADGE_SIZE + BADGE_GAP);
      badge.container.alpha = blink;
      badge.background.clear();
      badge.background.roundRect(0, 0, BADGE_SIZE, BADGE_SIZE, 5)
        .fill({ color: 0x0d121d, alpha: 0.88 })
        .stroke(BADGE_OUTLINE);
      drawBadgeIcon(badge.icon, effect.type, spec.color);
      badge.timer.clear();
      badge.timer.arc(BADGE_SIZE / 2, BADGE_SIZE / 2, BADGE_SIZE * 0.44, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress)
        .stroke({ color: spec.color, width: 2 });
      badge.durationText.text = String(Math.max(1, Math.ceil(effect.duration)));

      aura.flashTime = Math.max(0, aura.flashTime - deltaTime);
      this.drawAura(aura.graphics, effect.type, spec.color, transform, aura.flashTime);
    });
  }

  flash(status: StatusEffect) {
    const aura = this.auraEntries.get(status);
    if (aura) aura.flashTime = FLASH_DURATION;
  }

  destroy() {
    this.container.destroy({ children: true });
    this.badgeEntries.clear();
    this.auraEntries.clear();
    this.maxDurations.clear();
  }

  private syncEffects(effects: StatusEffectInstance[]) {
    const active = new Set(effects.filter(effect => isSupportedStatus(effect.type)).map(effect => effect.type));

    for (const [status, badge] of this.badgeEntries.entries()) {
      if (active.has(status)) continue;
      badge.container.destroy({ children: true });
      this.badgeEntries.delete(status);
      this.maxDurations.delete(status);
    }
    for (const [status, aura] of this.auraEntries.entries()) {
      if (active.has(status)) continue;
      aura.graphics.destroy();
      this.auraEntries.delete(status);
    }

    for (const effect of effects) {
      if (!isSupportedStatus(effect.type)) continue;
      if (!this.badgeEntries.has(effect.type)) {
        const badge = createBadgeVisual();
        this.badgeEntries.set(effect.type, badge);
        this.badgeRow.addChild(badge.container);
      }
      if (!this.auraEntries.has(effect.type)) {
        const aura = createAuraVisual();
        this.auraEntries.set(effect.type, aura);
        this.auraLayer.addChild(aura.graphics);
      }
    }
  }

  private drawAura(
    g: Graphics,
    status: SupportedStatus,
    color: number,
    transform: TransformComponent,
    flashTime: number,
  ) {
    const width = transform.width;
    const height = transform.height;
    const pulse = 0.75 + Math.sin(this.time * 5) * 0.15 + (flashTime > 0 ? flashTime * 1.8 : 0);
    g.clear();

    switch (status) {
      case 'marked': {
        const y = -8 + Math.sin(this.time * 6) * 2;
        g.circle(width / 2, y, 10).stroke({ color, width: 2 });
        g.circle(width / 2, y, 4).stroke({ color, width: 1.2 });
        g.moveTo(width / 2 - 14, y).lineTo(width / 2 + 14, y).stroke({ color, width: 1.3 });
        g.moveTo(width / 2, y - 14).lineTo(width / 2, y + 14).stroke({ color, width: 1.3 });
        break;
      }
      case 'shield': {
        g.circle(width / 2, height * 0.46, Math.max(width, height) * 0.34)
          .fill({ color, alpha: 0.1 + pulse * 0.08 })
          .stroke({ color, width: 2, alpha: 0.45 + flashTime * 2 });
        break;
      }
      case 'burn': {
        for (let index = 0; index < 4; index += 1) {
          const offset = (this.time * 1.4 + index * 0.21) % 1;
          const particleX = width * (0.26 + index * 0.16) + Math.sin(this.time * 5 + index) * 3;
          const particleY = height * 0.86 - offset * 26;
          g.circle(particleX, particleY, 3 + (1 - offset) * 2).fill({ color, alpha: 0.3 + (1 - offset) * 0.45 });
        }
        g.ellipse(width / 2, height * 0.8, width * 0.24, 7).fill({ color, alpha: 0.12 + pulse * 0.06 });
        break;
      }
      case 'rallied': {
        g.ellipse(width / 2, height * 0.92, width * 0.26, 8).fill({ color, alpha: 0.12 + pulse * 0.08 });
        for (let index = 0; index < 3; index += 1) {
          const x = width * (0.34 + index * 0.16);
          const y = height * 0.78 - Math.sin(this.time * 4 + index) * 4;
          g.moveTo(x, y).lineTo(x, y - 12).stroke({ color, width: 2 });
          g.moveTo(x, y - 12).lineTo(x - 3, y - 8).stroke({ color, width: 2 });
          g.moveTo(x, y - 12).lineTo(x + 3, y - 8).stroke({ color, width: 2 });
        }
        break;
      }
      case 'regeneration': {
        for (let index = 0; index < 3; index += 1) {
          const offset = (this.time * 1.2 + index * 0.27) % 1;
          const x = width * (0.32 + index * 0.18);
          const y = height * 0.76 - offset * 20;
          g.rect(x - 1, y - 4, 2, 8).fill({ color, alpha: 0.45 + (1 - offset) * 0.35 });
          g.rect(x - 4, y - 1, 8, 2).fill({ color, alpha: 0.45 + (1 - offset) * 0.35 });
        }
        break;
      }
      case 'stun': {
        for (let index = 0; index < 3; index += 1) {
          const angle = this.time * 3.2 + (Math.PI * 2 * index) / 3;
          drawOrbitalStar(g, width / 2 + Math.cos(angle) * 16, -6 + Math.sin(angle) * 5, 4.5, color);
        }
        break;
      }
      case 'poison': {
        for (let index = 0; index < 4; index += 1) {
          const offset = (this.time * 1.05 + index * 0.19) % 1;
          const x = width * (0.3 + index * 0.14);
          const y = height * 0.82 - offset * 22;
          g.circle(x, y, 2.5 + offset * 2).fill({ color, alpha: 0.25 + (1 - offset) * 0.3 });
        }
        break;
      }
      case 'weakened': {
        g.ellipse(width / 2, height * 0.54, width * 0.2, 6).fill({ color, alpha: 0.08 + pulse * 0.05 });
        for (let index = 0; index < 3; index += 1) {
          const x = width * (0.36 + index * 0.14);
          const y = height * 0.32 + Math.sin(this.time * 4 + index) * 4;
          g.moveTo(x, y).lineTo(x, y + 12).stroke({ color, width: 1.6 });
          g.moveTo(x, y + 12).lineTo(x - 3, y + 8).stroke({ color, width: 1.6 });
          g.moveTo(x, y + 12).lineTo(x + 3, y + 8).stroke({ color, width: 1.6 });
        }
        break;
      }
    }
  }
}
