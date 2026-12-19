import { Container, Graphics } from 'pixi.js';
import { getAttackAnimationPose, GUARD_SWORD_IDLE_ROTATION } from './characterAnimation';
import type { EquipmentVisualComponent } from '../core/components';
import { resolveCharacterRenderKind, VISUAL_RENDER_KINDS, type CharacterRenderKind } from './visualCatalog';

type AnimState = 'idle' | 'attack' | 'spell';

export const SUPPORTED_CHAR_TYPES = VISUAL_RENDER_KINDS;

export type CharType = CharacterRenderKind;

export function hasProceduralRenderer(charType: string): charType is CharType {
  return (VISUAL_RENDER_KINDS as readonly string[]).includes(charType);
}

export function resolveProceduralRendererKind(visualId: string | null | undefined): CharType {
  return resolveCharacterRenderKind(visualId);
}

export function shouldDrawArcherBaseRifle(equipmentVisual?: EquipmentVisualComponent): boolean {
  const weaponStyle = equipmentVisual?.weaponStyle;
  return weaponStyle !== 'bow' && weaponStyle !== 'crossbow';
}

interface Particle {
  gfx: Graphics;
  vx: number;
  vy: number;
}

export class CharacterRenderer {
  container: Container;
  private inner: Container;
  private legsGfx: Graphics;
  private offArmGfx: Graphics;
  private bodyGfx: Graphics;
  private armGfx: Graphics;
  private headGfx: Graphics;
  private particleContainer: Container;
  private particles: Particle[] = [];

  private state: AnimState = 'idle';
  private stateTime = 0;
  private globalTime = 0;

  private facing: number; // 1 = right (player), -1 = left (enemy)

  private hitFlash = false;
  private spellFlash = false;
  private baseArmX: number;
  private baseArmY: number;
  private baseOffArmX = 0;
  private baseOffArmY = 0;

  constructor(
    private w: number,
    private h: number,
    private charType: CharType,
    faction: 'player' | 'enemy',
    private equipmentVisual?: EquipmentVisualComponent,
  ) {
    this.facing = faction === 'player' ? 1 : -1;
    if (charType === 'frost_archer') this.equipmentVisual = { weaponStyle: 'bow' };

    this.container = new Container();
    this.inner = new Container();
    if (charType.startsWith('frost_')) this.inner.tint = 0xa2e9ff;
    this.container.addChild(this.inner);

    this.legsGfx = new Graphics();
    this.offArmGfx = new Graphics();
    this.bodyGfx = new Graphics();
    this.armGfx = new Graphics();
    this.headGfx = new Graphics();
    this.particleContainer = new Container();
    this.inner.addChild(this.legsGfx, this.offArmGfx, this.bodyGfx, this.armGfx, this.headGfx, this.particleContainer);

    this.baseArmX = w / 2 + this.facing * h * 0.24;
    this.baseArmY = h * 0.38;
    this.armGfx.x = this.baseArmX;
    this.armGfx.y = this.baseArmY;

    if (this.charType === 'guard') {
      this.baseOffArmX = w / 2 - this.facing * h * 0.12;
      this.baseOffArmY = h * 0.38;
      this.offArmGfx.x = this.baseOffArmX;
      this.offArmGfx.y = this.baseOffArmY;
    }

    this.drawCharacter();
  }

  private drawCharacter() {
    const flash = this.hitFlash || this.spellFlash;

    this.legsGfx.clear();
    this.offArmGfx.clear();
    this.bodyGfx.clear();
    this.armGfx.clear();
    this.headGfx.clear();

    switch (this.charType) {
      case 'frost_archer':
      case 'archer': this.drawArcher(flash); break;
      case 'healer': this.drawHealer(flash); break;
      case 'paladin': this.drawPaladin(flash); break;
      case 'zara': this.drawZara(flash); break;
      case 'frost_reaver':
      case 'kaios': this.drawKaios(flash); break;
      case 'grim': this.drawGrim(flash); break;
      case 'thug': this.drawThug(flash); break;
      case 'guard': this.drawGuard(flash); break;
      case 'enemy_healer': this.drawEnemyHealer(flash); break;
      case 'warlock': this.drawCaveSummoner(flash); break;
      case 'frost_oracle':
      case 'swamp_shaman': this.drawSwampShaman(flash); break;
      case 'cave_summoner': this.drawCaveSummoner(flash); break;
      case 'armor_breaker': this.drawArmorBreaker(flash); break;
      case 'frost_warden':
      case 'shield_bearer': this.drawShieldBearer(flash); break;
      case 'frost_queen':
      case 'chapter2_boss': this.drawChapter2Boss(flash); break;
      case 'cave_minion': this.drawCaveMinion(flash); break;
      case 'bone_guard_minion': this.drawBoneGuardMinion(flash); break;
      default: this.drawDefault(flash); break;
    }
  }

  private outline = { color: 0x222222, width: 1.5 };

  private drawArmorOverlay(cx: number, h: number, flash: boolean) {
    const armorWeight = this.equipmentVisual?.armorWeight;
    if (!armorWeight) return;

    const color = flash
      ? 0xffffff
      : armorWeight === 'heavy'
        ? 0xaeb9cb
        : armorWeight === 'medium'
          ? 0x6f839d
          : 0x6b4f2a;

    if (armorWeight === 'light') {
      this.bodyGfx.roundRect(cx - h * 0.16, h * 0.34, h * 0.06, h * 0.34, 2).fill({ color, alpha: 0.9 });
      this.bodyGfx.roundRect(cx + h * 0.1, h * 0.34, h * 0.06, h * 0.34, 2).fill({ color, alpha: 0.9 });
      return;
    }

    if (armorWeight === 'medium') {
      this.bodyGfx.roundRect(cx - h * 0.16, h * 0.42, h * 0.32, h * 0.12, 4).fill({ color, alpha: 0.92 }).stroke(this.outline);
      return;
    }

    this.bodyGfx.roundRect(cx - h * 0.24, h * 0.28, h * 0.48, h * 0.12, 5).fill({ color, alpha: 0.96 }).stroke(this.outline);
    this.bodyGfx.roundRect(cx - h * 0.22, h * 0.42, h * 0.44, h * 0.14, 4).fill({ color: color - 0x111111, alpha: 0.96 }).stroke(this.outline);
  }

  private drawArcherWeaponOverlay(h: number, flash: boolean) {
    const weaponStyle = this.equipmentVisual?.weaponStyle;
    if (!weaponStyle || (weaponStyle !== 'bow' && weaponStyle !== 'crossbow')) return;

    if (weaponStyle === 'bow') {
      const bowColor = flash ? 0xffffff : 0x7b4f24;
      this.armGfx.roundRect(h * 0.18, -h * 0.16, h * 0.04, h * 0.36, 4).fill({ color: bowColor }).stroke(this.outline);
      this.armGfx.rect(h * 0.195, -h * 0.14, h * 0.008, h * 0.32).fill({ color: 0xd8d8d8 });
      return;
    }

    const wood = flash ? 0xffffff : 0x5c3a18;
    this.armGfx.roundRect(h * 0.1, h * 0.01, h * 0.18, h * 0.08, 3).fill({ color: wood }).stroke(this.outline);
    this.armGfx.roundRect(h * 0.16, -h * 0.08, h * 0.04, h * 0.22, 2).fill({ color: wood }).stroke(this.outline);
  }

  private hasArcherWeaponOverride(): boolean {
    return !shouldDrawArcherBaseRifle(this.equipmentVisual);
  }

  private drawCasterWeaponOverlay(h: number, flash: boolean) {
    const weaponStyle = this.equipmentVisual?.weaponStyle;
    if (!weaponStyle || (weaponStyle !== 'wand' && weaponStyle !== 'staff')) return;

    const crystal = flash ? 0xffffff : weaponStyle === 'staff' ? 0x93d7ff : 0x5dd1c2;
    this.armGfx.circle(0, -h * 0.44, h * 0.06).fill({ color: crystal, alpha: 0.35 });
    this.armGfx.circle(0, -h * 0.44, h * 0.035).fill({ color: crystal }).stroke(this.outline);
  }

  private drawPaladinWeaponOverlay(cx: number, h: number, flash: boolean) {
    const weaponStyle = this.equipmentVisual?.weaponStyle;
    if (!weaponStyle || (weaponStyle !== 'blade' && weaponStyle !== 'shield_blade')) return;

    const blade = flash ? 0xffffff : 0x91a4ba;
    const hilt = flash ? 0xffffff : 0x584122;
    this.offArmGfx.roundRect(cx - h * 0.02, h * 0.14, h * 0.04, h * 0.3, 2).fill({ color: hilt }).stroke(this.outline);
    this.offArmGfx.roundRect(cx - h * 0.012, h * 0.02, h * 0.024, h * 0.18, 2).fill({ color: blade }).stroke(this.outline);
  }

  private drawArcher(flash: boolean) {
    const cx = this.w / 2;
    const h = this.h;
    const f = this.facing;

    const jacket = flash ? 0xffffff : 0x1a3a6e;
    const shorts = flash ? 0xffffff : 0x5a4a2a;
    const boots = flash ? 0xffffff : 0x2a1a0a;
    const skin = flash ? 0xffffff : 0xf4c790;
    const hair = flash ? 0xffffff : 0x3d2510;
    const rifleBody = flash ? 0xffffff : 0x2a2a2a;
    const rifleScope = flash ? 0xffffff : 0x8ad0f0;
    const hasWeaponOverride = this.hasArcherWeaponOverride();

    // Legs
    this.legsGfx.roundRect(cx - h * 0.22, h * 0.66, h * 0.17, h * 0.2, 3).fill({ color: shorts }).stroke(this.outline);
    this.legsGfx.roundRect(cx + h * 0.05, h * 0.66, h * 0.17, h * 0.2, 3).fill({ color: shorts }).stroke(this.outline);
    this.legsGfx.roundRect(cx - h * 0.22, h * 0.84, h * 0.17, h * 0.16, 2).fill({ color: boots }).stroke(this.outline);
    this.legsGfx.roundRect(cx + h * 0.05, h * 0.84, h * 0.17, h * 0.16, 2).fill({ color: boots }).stroke(this.outline);

    // Off-arm: front hand grips foregrip — drawn FORWARD of body center
    const fgX = cx + f * h * 0.26;
    this.offArmGfx.roundRect(fgX - h * 0.05, h * 0.36, h * 0.11, h * 0.16, 3).fill({ color: jacket }).stroke(this.outline);

    // Body
    this.bodyGfx.roundRect(cx - h * 0.2, h * 0.34, h * 0.4, h * 0.34, 5).fill({ color: jacket }).stroke(this.outline);
    this.bodyGfx.roundRect(cx - h * 0.06, h * 0.33, h * 0.12, h * 0.08, 3).fill({ color: 0x9aabb5 }).stroke(this.outline);

    // Main arm: extends FORWARD (horizontal), back hand on grip
    // arm horizontal along rifle direction
    const armW = h * 0.2;
    const armX = f > 0 ? 0 : -armW;
    this.armGfx.roundRect(armX, 0, armW, h * 0.1, 3).fill({ color: jacket }).stroke(this.outline);
    if (!hasWeaponOverride) {
      // Rifle body: horizontal, extends from behind shoulder to forward
      const rifleW = h * 0.54;
      const rifleX = f > 0 ? -h * 0.08 : -h * 0.08 - rifleW + h * 0.08;
      this.armGfx.roundRect(rifleX, h * 0.02, rifleW, h * 0.07, 3).fill({ color: rifleBody }).stroke(this.outline);
      // Scope housing
      const scopeW = h * 0.14;
      const scopeX = f > 0 ? h * 0.06 : -(h * 0.06 + scopeW);
      this.armGfx.roundRect(scopeX, -h * 0.02, scopeW, h * 0.05, 2).fill({ color: 0x404040 }).stroke(this.outline);
      const glassW = h * 0.1;
      const glassX = f > 0 ? h * 0.08 : -(h * 0.08 + glassW);
      this.armGfx.roundRect(glassX, -h * 0.01, glassW, h * 0.03, 2).fill({ color: rifleScope });
    }
    this.drawArcherWeaponOverlay(h, flash);
    this.drawArmorOverlay(cx, h, flash);

    // Head
    this.headGfx.ellipse(cx, h * 0.18, h * 0.13, h * 0.16).fill({ color: skin }).stroke(this.outline);
    this.headGfx.roundRect(cx - h * 0.12, h * 0.04, h * 0.24, h * 0.1, 4).fill({ color: hair }).stroke(this.outline);
    const fringeX = f > 0 ? cx + h * 0.04 : cx - h * 0.12;
    this.headGfx.roundRect(fringeX, h * 0.1, h * 0.08, h * 0.06, 3).fill({ color: hair });
    this.headGfx.circle(cx - h * 0.04, h * 0.18, 2).fill({ color: 0x222222 });
    this.headGfx.circle(cx + h * 0.04, h * 0.18, 2).fill({ color: 0x222222 });
  }

  private drawHealer(flash: boolean) {
    const cx = this.w / 2;
    const h = this.h;
    const f = this.facing;

    const dress = flash ? 0xffffff : 0x2d7a3a;
    const dressEdge = flash ? 0xdddddd : 0x6abf5e;
    const skin = flash ? 0xffffff : 0xf4c790;
    const hair = flash ? 0xffffff : 0xd4a020;
    const staff = flash ? 0xffffff : 0x6b3a1a;
    const crystal = flash ? 0xffffff : 0x80d0ff;
    const shoes = flash ? 0xffffff : 0x3a2010;

    // Legs: just shoes peeking out
    this.legsGfx.ellipse(cx - h * 0.1, h * 0.9, h * 0.07, h * 0.05).fill({ color: shoes }).stroke(this.outline);
    this.legsGfx.ellipse(cx + h * 0.1, h * 0.9, h * 0.07, h * 0.05).fill({ color: shoes }).stroke(this.outline);

    // Off-arm: behind body, hanging down
    this.offArmGfx.roundRect(cx - f * h * 0.28, h * 0.38, h * 0.11, h * 0.22, 3).fill({ color: skin }).stroke(this.outline);

    // Body: long dress widening toward bottom
    this.bodyGfx.poly([
      cx - h * 0.18, h * 0.34,
      cx + h * 0.18, h * 0.34,
      cx + h * 0.26, h * 0.86,
      cx - h * 0.26, h * 0.86,
    ]).fill({ color: dress }).stroke(this.outline);
    // Dress hem
    this.bodyGfx.roundRect(cx - h * 0.26, h * 0.8, h * 0.52, h * 0.08, 4).fill({ color: dressEdge }).stroke(this.outline);

    // Main arm + staff
    this.armGfx.roundRect(-h * 0.055, 0, h * 0.11, h * 0.22, 3).fill({ color: skin }).stroke(this.outline);
    // Staff
    this.armGfx.roundRect(-h * 0.025, -h * 0.38, h * 0.05, h * 0.44, 3).fill({ color: staff }).stroke(this.outline);
    // Crystal glow (soft halo)
    this.armGfx.circle(0, -h * 0.4, h * 0.07).fill({ color: crystal, alpha: 0.3 });
    // Crystal bright center
    this.armGfx.circle(0, -h * 0.4, h * 0.045).fill({ color: crystal }).stroke(this.outline);
    this.drawCasterWeaponOverlay(h, flash);
    this.drawArmorOverlay(cx, h, flash);

    // Head
    this.headGfx.ellipse(cx, h * 0.19, h * 0.14, h * 0.16).fill({ color: skin }).stroke(this.outline);
    // Hair: top volume
    this.headGfx.roundRect(cx - h * 0.13, h * 0.04, h * 0.26, h * 0.1, 6).fill({ color: hair }).stroke(this.outline);
    // Side strands
    this.headGfx.roundRect(cx - h * 0.15, h * 0.14, h * 0.06, h * 0.2, 3).fill({ color: hair }).stroke(this.outline);
    this.headGfx.roundRect(cx + h * 0.09, h * 0.14, h * 0.06, h * 0.2, 3).fill({ color: hair }).stroke(this.outline);
    // Eyes
    this.headGfx.circle(cx - h * 0.05, h * 0.19, 2).fill({ color: 0x222222 });
    this.headGfx.circle(cx + h * 0.05, h * 0.19, 2).fill({ color: 0x222222 });
  }

  private drawPaladin(flash: boolean) {
    const cx = this.w / 2;
    const h = this.h;

    const armor = flash ? 0xffffff : 0xd4a820;
    const armorShadow = flash ? 0xcccccc : 0x9a7510;
    const shieldInner = flash ? 0xaaaaaa : 0x1a3a9e;
    const hammerHandle = flash ? 0xffffff : 0x555555;
    const hammerHead = flash ? 0xffffff : 0x3a3a3a;
    const skin = flash ? 0xffffff : 0xc8905a;
    const beard = flash ? 0xffffff : 0x5a2a10;
    const visor = flash ? 0x666666 : 0x222222;

    // Legs
    this.legsGfx.roundRect(cx - h * 0.22, h * 0.64, h * 0.18, h * 0.2, 4).fill({ color: armor }).stroke(this.outline);
    this.legsGfx.roundRect(cx + h * 0.04, h * 0.64, h * 0.18, h * 0.2, 4).fill({ color: armor }).stroke(this.outline);
    this.legsGfx.roundRect(cx - h * 0.22, h * 0.82, h * 0.18, h * 0.16, 3).fill({ color: armorShadow }).stroke(this.outline);
    this.legsGfx.roundRect(cx + h * 0.04, h * 0.82, h * 0.18, h * 0.16, 3).fill({ color: armorShadow }).stroke(this.outline);

    // offArmGfx: hammer raised at back, head visible above body
    const hammX = cx - this.facing * h * 0.1;
    this.offArmGfx.roundRect(hammX - h * 0.025, h * 0.1, h * 0.05, h * 0.3, 3).fill({ color: hammerHandle }).stroke(this.outline);
    this.offArmGfx.roundRect(hammX - h * 0.1, h * 0.06, h * 0.2, h * 0.1, 3).fill({ color: hammerHead }).stroke(this.outline);

    // Body: wide breastplate
    this.bodyGfx.roundRect(cx - h * 0.24, h * 0.32, h * 0.48, h * 0.34, 6).fill({ color: armor }).stroke(this.outline);
    this.bodyGfx.roundRect(cx - h * 0.22, h * 0.42, h * 0.44, h * 0.04, 2).fill({ color: armorShadow });
    this.bodyGfx.roundRect(cx - h * 0.22, h * 0.52, h * 0.44, h * 0.04, 2).fill({ color: armorShadow });
    this.bodyGfx.roundRect(cx - h * 0.3, h * 0.3, h * 0.12, h * 0.1, 4).fill({ color: armor }).stroke(this.outline);
    this.bodyGfx.roundRect(cx + h * 0.18, h * 0.3, h * 0.12, h * 0.1, 4).fill({ color: armor }).stroke(this.outline);

    // armGfx: shield arm (pivot is on FRONT side, toward enemies)
    // arm
    this.armGfx.roundRect(-h * 0.06, 0, h * 0.12, h * 0.18, 3).fill({ color: armor }).stroke(this.outline);
    // shield body: extends upward and forward from grip
    this.armGfx.roundRect(0, -h * 0.3, h * 0.22, h * 0.32, 5).fill({ color: armor }).stroke(this.outline);
    this.armGfx.roundRect(h * 0.03, -h * 0.26, h * 0.16, h * 0.24, 3).fill({ color: shieldInner });
    // cross
    this.armGfx.rect(h * 0.09, -h * 0.24, h * 0.03, h * 0.2).fill({ color: 0xffd700 });
    this.armGfx.rect(h * 0.03, -h * 0.16, h * 0.16, h * 0.03).fill({ color: 0xffd700 });
    this.drawPaladinWeaponOverlay(cx, h, flash);
    this.drawArmorOverlay(cx, h, flash);

    // Head: helmet
    this.headGfx.roundRect(cx - h * 0.16, h * 0.04, h * 0.32, h * 0.28, 6).fill({ color: armor }).stroke(this.outline);
    this.headGfx.roundRect(cx - h * 0.1, h * 0.12, h * 0.2, h * 0.12, 3).fill({ color: visor }).stroke(this.outline);
    this.headGfx.circle(cx - h * 0.04, h * 0.17, 2.5).fill({ color: 0xffff88 });
    this.headGfx.circle(cx + h * 0.04, h * 0.17, 2.5).fill({ color: 0xffff88 });
    this.headGfx.roundRect(cx - h * 0.08, h * 0.27, h * 0.16, h * 0.07, 3).fill({ color: beard }).stroke(this.outline);
    this.headGfx.roundRect(cx - h * 0.08, h * 0.24, h * 0.16, h * 0.05, 2).fill({ color: skin });
  }

  private drawZara(flash: boolean) {
    const cx = this.w / 2;
    const h = this.h;
    const f = this.facing;

    const robe = flash ? 0xffffff : 0x92343b;
    const lining = flash ? 0xdddddd : 0xffd48c;
    const sash = flash ? 0xffffff : 0x5dd1c2;
    const boots = flash ? 0xffffff : 0x2b1820;
    const skin = flash ? 0xffffff : 0xe7b385;
    const hair = flash ? 0xffffff : 0x2c1724;
    const staff = flash ? 0xffffff : 0x5f311c;
    const ember = flash ? 0xffffff : 0xffd95c;
    const poison = flash ? 0xffffff : 0x69e3b4;

    this.legsGfx.roundRect(cx - h * 0.17, h * 0.7, h * 0.11, h * 0.2, 3).fill({ color: robe }).stroke(this.outline);
    this.legsGfx.roundRect(cx + h * 0.06, h * 0.7, h * 0.11, h * 0.2, 3).fill({ color: robe }).stroke(this.outline);
    this.legsGfx.roundRect(cx - h * 0.18, h * 0.87, h * 0.12, h * 0.11, 2).fill({ color: boots }).stroke(this.outline);
    this.legsGfx.roundRect(cx + h * 0.06, h * 0.87, h * 0.12, h * 0.11, 2).fill({ color: boots }).stroke(this.outline);

    this.offArmGfx.roundRect(cx - f * h * 0.31, h * 0.39, h * 0.11, h * 0.2, 3).fill({ color: skin }).stroke(this.outline);
    this.offArmGfx.roundRect(cx - f * h * 0.38, h * 0.3, h * 0.08, h * 0.13, 3).fill({ color: poison }).stroke(this.outline);
    this.offArmGfx.roundRect(cx - f * h * 0.355, h * 0.25, h * 0.03, h * 0.05, 2).fill({ color: lining }).stroke(this.outline);

    this.bodyGfx.roundRect(cx - h * 0.18, h * 0.33, h * 0.36, h * 0.38, 6).fill({ color: robe }).stroke(this.outline);
    this.bodyGfx.roundRect(cx - h * 0.07, h * 0.31, h * 0.14, h * 0.08, 4).fill({ color: lining }).stroke(this.outline);
    this.bodyGfx.roundRect(cx - h * 0.19, h * 0.6, h * 0.38, h * 0.1, 4).fill({ color: lining, alpha: 0.85 }).stroke(this.outline);
    this.bodyGfx.roundRect(cx - h * 0.03, h * 0.41, h * 0.06, h * 0.23, 4).fill({ color: sash }).stroke(this.outline);

    this.armGfx.roundRect(-h * 0.055, 0, h * 0.11, h * 0.22, 3).fill({ color: skin }).stroke(this.outline);
    this.armGfx.roundRect(-h * 0.02, -h * 0.38, h * 0.04, h * 0.42, 3).fill({ color: staff }).stroke(this.outline);
    this.armGfx.circle(0, -h * 0.4, h * 0.07).fill({ color: ember, alpha: 0.35 });
    this.armGfx.circle(0, -h * 0.4, h * 0.04).fill({ color: ember }).stroke(this.outline);
    this.armGfx.circle(h * 0.08 * f, -h * 0.12, h * 0.032).fill({ color: poison }).stroke(this.outline);
    this.drawCasterWeaponOverlay(h, flash);

    this.headGfx.ellipse(cx, h * 0.18, h * 0.13, h * 0.15).fill({ color: skin }).stroke(this.outline);
    this.headGfx.roundRect(cx - h * 0.12, h * 0.03, h * 0.24, h * 0.1, 4).fill({ color: hair }).stroke(this.outline);
    this.headGfx.roundRect(cx - h * 0.08, h * 0.12, h * 0.16, h * 0.09, 4).fill({ color: hair }).stroke(this.outline);
    this.headGfx.roundRect(cx - h * 0.17 * f, h * 0.09, h * 0.07, h * 0.18, 3).fill({ color: hair }).stroke(this.outline);
    this.headGfx.circle(cx - h * 0.04, h * 0.18, 2).fill({ color: 0x222222 });
    this.headGfx.circle(cx + h * 0.04, h * 0.18, 2).fill({ color: 0x222222 });
  }

  private drawKaios(flash: boolean) {
    const cx = this.w / 2;
    const h = this.h;
    const f = this.facing;

    const leather = flash ? 0xffffff : 0x5b2119;
    const pants = flash ? 0xdddddd : 0x2a1b18;
    const bandage = flash ? 0xffffff : 0xd8c3a4;
    const skin = flash ? 0xffffff : 0xb86d45;
    const hair = flash ? 0xffffff : 0x1d0e0d;
    const blade = flash ? 0xffffff : 0xa8a39b;
    const edge = flash ? 0xdddddd : 0x7b1f16;
    const boots = flash ? 0xffffff : 0x1d100d;
    const handle = flash ? 0xffffff : 0x3a2118;
    const grip = flash ? 0xffffff : 0x22110c;

    this.legsGfx.roundRect(cx - h * 0.27, h * 0.64, h * 0.19, h * 0.22, 3).fill({ color: pants }).stroke(this.outline);
    this.legsGfx.roundRect(cx + h * 0.04, h * 0.62, h * 0.19, h * 0.22, 3).fill({ color: pants }).stroke(this.outline);
    this.legsGfx.roundRect(cx - h * 0.24, h * 0.84, h * 0.18, h * 0.14, 2).fill({ color: boots }).stroke(this.outline);
    this.legsGfx.roundRect(cx + h * 0.05, h * 0.84, h * 0.18, h * 0.14, 2).fill({ color: boots }).stroke(this.outline);

    const offArmX = f > 0 ? cx - h * 0.28 : cx + h * 0.14;
    this.offArmGfx.roundRect(offArmX, h * 0.4, h * 0.16, h * 0.16, 4).fill({ color: skin }).stroke(this.outline);
    this.offArmGfx.roundRect(offArmX + h * 0.03, h * 0.52, h * 0.11, h * 0.08, 3).fill({ color: leather }).stroke(this.outline);

    this.bodyGfx.roundRect(cx - h * 0.24, h * 0.31, h * 0.48, h * 0.32, 5).fill({ color: leather }).stroke(this.outline);
    this.bodyGfx.roundRect(cx - h * 0.07, h * 0.29, h * 0.14, h * 0.08, 3).fill({ color: bandage }).stroke(this.outline);
    this.bodyGfx.rect(cx - h * 0.2, h * 0.47, h * 0.4, h * 0.025).fill({ color: edge });
    this.bodyGfx.roundRect(cx - h * 0.11, h * 0.54, h * 0.22, h * 0.08, 3).fill({ color: bandage }).stroke(this.outline);

    this.armGfx.roundRect(-h * 0.08, -h * 0.02, h * 0.16, h * 0.2, 4).fill({ color: skin }).stroke(this.outline);
    this.armGfx.roundRect(-h * 0.06, h * 0.11, h * 0.12, h * 0.08, 3).fill({ color: leather }).stroke(this.outline);

    const handleX = f > 0 ? -h * 0.28 : -h * 0.54;
    this.armGfx.roundRect(handleX, h * 0.05, h * 0.82, h * 0.055, 3).fill({ color: handle }).stroke(this.outline);
    this.armGfx.roundRect(f > 0 ? -h * 0.12 : h * 0.07, h * 0.035, h * 0.06, h * 0.085, 2).fill({ color: grip }).stroke(this.outline);
    this.armGfx.roundRect(f > 0 ? h * 0.12 : -h * 0.16, h * 0.035, h * 0.06, h * 0.085, 2).fill({ color: grip }).stroke(this.outline);

    const headBackX = f > 0 ? h * 0.32 : -h * 0.57;
    this.armGfx.roundRect(headBackX, -h * 0.02, h * 0.25, h * 0.19, 4).fill({ color: blade }).stroke(this.outline);
    const bladeTipX = f > 0 ? h * 0.48 : -h * 0.63;
    this.armGfx.roundRect(bladeTipX, -h * 0.08, h * 0.19, h * 0.15, 4).fill({ color: edge }).stroke(this.outline);
    this.armGfx.roundRect(bladeTipX, h * 0.1, h * 0.18, h * 0.14, 4).fill({ color: edge }).stroke(this.outline);
    this.armGfx.circle(f > 0 ? h * 0.35 : -h * 0.3, h * 0.08, h * 0.026).fill({ color: grip }).stroke(this.outline);
    this.armGfx.circle(f > 0 ? h * 0.12 : -h * 0.12, h * 0.08, h * 0.033).fill({ color: skin }).stroke(this.outline);
    this.armGfx.circle(f > 0 ? -h * 0.08 : h * 0.11, h * 0.08, h * 0.033).fill({ color: skin }).stroke(this.outline);

    this.headGfx.roundRect(cx - h * 0.16, h * 0.05, h * 0.32, h * 0.25, 5).fill({ color: skin }).stroke(this.outline);
    this.headGfx.roundRect(cx - h * 0.07, h * 0.0, h * 0.14, h * 0.11, 4).fill({ color: hair }).stroke(this.outline);
    this.headGfx.roundRect(cx - h * 0.14, h * 0.06, h * 0.28, h * 0.055, 3).fill({ color: hair });
    this.headGfx.rect(cx - h * 0.11, h * 0.14, h * 0.08, h * 0.022).fill({ color: 0x111111 });
    this.headGfx.rect(cx + h * 0.03, h * 0.14, h * 0.08, h * 0.022).fill({ color: 0x111111 });
    this.headGfx.rect(cx - h * 0.045, h * 0.2, h * 0.09, h * 0.02).fill({ color: edge });
    this.headGfx.circle(cx - h * 0.045, h * 0.18, 2).fill({ color: 0x222222 });
    this.headGfx.circle(cx + h * 0.045, h * 0.18, 2).fill({ color: 0x222222 });
  }

  private drawGrim(flash: boolean) {
    const cx = this.w / 2;
    const h = this.h;
    const f = this.facing;

    const robe = flash ? 0xffffff : 0x43306e;
    const trim = flash ? 0xdddddd : 0xb7abff;
    const glow = flash ? 0xffffff : 0x9ff7de;
    const bone = flash ? 0xffffff : 0xe7ebff;
    const skin = flash ? 0xffffff : 0xc8b5d4;
    const staff = flash ? 0xffffff : 0x4c3528;
    const boots = flash ? 0xffffff : 0x211a2f;

    this.legsGfx.roundRect(cx - h * 0.16, h * 0.72, h * 0.11, h * 0.19, 3).fill({ color: robe }).stroke(this.outline);
    this.legsGfx.roundRect(cx + h * 0.05, h * 0.72, h * 0.11, h * 0.19, 3).fill({ color: robe }).stroke(this.outline);
    this.legsGfx.roundRect(cx - h * 0.17, h * 0.88, h * 0.12, h * 0.1, 2).fill({ color: boots }).stroke(this.outline);
    this.legsGfx.roundRect(cx + h * 0.05, h * 0.88, h * 0.12, h * 0.1, 2).fill({ color: boots }).stroke(this.outline);

    this.offArmGfx.roundRect(cx - f * h * 0.29, h * 0.39, h * 0.1, h * 0.2, 3).fill({ color: skin }).stroke(this.outline);
    this.offArmGfx.circle(cx - f * h * 0.36, h * 0.32, h * 0.055).fill({ color: glow, alpha: 0.35 });
    this.offArmGfx.circle(cx - f * h * 0.36, h * 0.32, h * 0.03).fill({ color: glow }).stroke(this.outline);
    this.offArmGfx.roundRect(cx - f * h * 0.37, h * 0.34, h * 0.02, h * 0.08, 2).fill({ color: bone }).stroke(this.outline);

    this.bodyGfx.roundRect(cx - h * 0.18, h * 0.31, h * 0.36, h * 0.42, 5).fill({ color: robe }).stroke(this.outline);
    this.bodyGfx.roundRect(cx - h * 0.21, h * 0.33, h * 0.42, h * 0.11, 4).fill({ color: trim, alpha: 0.9 }).stroke(this.outline);
    this.bodyGfx.roundRect(cx - h * 0.14, h * 0.43, h * 0.28, h * 0.21, 4).fill({ color: trim, alpha: 0.18 });
    this.bodyGfx.roundRect(cx - h * 0.09, h * 0.55, h * 0.18, h * 0.1, 3).fill({ color: bone }).stroke(this.outline);

    this.armGfx.roundRect(-h * 0.055, 0, h * 0.11, h * 0.22, 3).fill({ color: skin }).stroke(this.outline);
    this.armGfx.roundRect(-h * 0.02, -h * 0.4, h * 0.04, h * 0.45, 3).fill({ color: staff }).stroke(this.outline);
    this.armGfx.roundRect(-h * 0.07, -h * 0.44, h * 0.14, h * 0.05, 3).fill({ color: bone }).stroke(this.outline);
    this.armGfx.circle(0, -h * 0.48, h * 0.055).fill({ color: glow, alpha: 0.4 });
    this.armGfx.circle(0, -h * 0.48, h * 0.028).fill({ color: glow }).stroke(this.outline);
    this.drawCasterWeaponOverlay(h, flash);

    this.headGfx.roundRect(cx - h * 0.15, h * 0.04, h * 0.3, h * 0.27, 6).fill({ color: robe }).stroke(this.outline);
    this.headGfx.ellipse(cx, h * 0.18, h * 0.1, h * 0.12).fill({ color: skin }).stroke(this.outline);
    this.headGfx.roundRect(cx - h * 0.11, h * 0.07, h * 0.22, h * 0.08, 4).fill({ color: trim }).stroke(this.outline);
    this.headGfx.circle(cx - h * 0.04, h * 0.18, 2).fill({ color: glow });
    this.headGfx.circle(cx + h * 0.04, h * 0.18, 2).fill({ color: glow });
  }

  private drawThug(flash: boolean) {
    const cx = this.w / 2;
    const h = this.h;
    const f = this.facing;

    const clothes = flash ? 0xffffff : 0x4a3520;
    const clothesDark = flash ? 0xdddddd : 0x2a1e10;
    const skin = flash ? 0xffffff : 0xa06030;
    const hair = flash ? 0xffffff : 0x1a1a1a;
    const stubble = flash ? 0xcccccc : 0x3a3030;
    const blade = flash ? 0xffffff : 0x7a8a9a;
    const hilt = flash ? 0xffffff : 0x4a2810;

    // Legs: wide pants + coarse boots
    this.legsGfx.roundRect(cx - h * 0.24, h * 0.62, h * 0.2, h * 0.22, 3).fill({ color: clothesDark }).stroke(this.outline);
    this.legsGfx.roundRect(cx + h * 0.04, h * 0.62, h * 0.2, h * 0.22, 3).fill({ color: clothesDark }).stroke(this.outline);
    this.legsGfx.roundRect(cx - h * 0.25, h * 0.82, h * 0.21, h * 0.16, 3).fill({ color: 0x1a1008 }).stroke(this.outline);
    this.legsGfx.roundRect(cx + h * 0.04, h * 0.82, h * 0.21, h * 0.16, 3).fill({ color: 0x1a1008 }).stroke(this.outline);

    // Off-arm: clenched behind body
    this.offArmGfx.roundRect(cx - f * h * 0.35, h * 0.4, h * 0.14, h * 0.2, 3).fill({ color: skin }).stroke(this.outline);
    this.offArmGfx.roundRect(cx - f * h * 0.37, h * 0.58, h * 0.11, h * 0.1, 3).fill({ color: skin }).stroke(this.outline);

    // Body: wide ragged shirt
    this.bodyGfx.roundRect(cx - h * 0.24, h * 0.32, h * 0.48, h * 0.32, 5).fill({ color: clothes }).stroke(this.outline);
    // Ragged bottom tears
    this.bodyGfx.rect(cx - h * 0.2, h * 0.61, h * 0.06, h * 0.04).fill({ color: clothesDark });
    this.bodyGfx.rect(cx - h * 0.06, h * 0.62, h * 0.08, h * 0.03).fill({ color: clothesDark });
    this.bodyGfx.rect(cx + h * 0.1, h * 0.61, h * 0.06, h * 0.04).fill({ color: clothesDark });

    // Main arm: thick arm + saber
    this.armGfx.roundRect(-h * 0.07, 0, h * 0.14, h * 0.26, 4).fill({ color: skin }).stroke(this.outline);
    // Hilt/guard
    this.armGfx.roundRect(-h * 0.07, h * 0.18, h * 0.14, h * 0.04, 2).fill({ color: hilt }).stroke(this.outline);
    // Blade: normalized x so width is always positive
    const bladeX = this.facing > 0 ? h * 0.02 : -(h * 0.02 + h * 0.28);
    this.armGfx.roundRect(bladeX, h * 0.2, h * 0.28, h * 0.05, 2).fill({ color: blade }).stroke(this.outline);
    const tipX = this.facing > 0 ? h * 0.2 : -(h * 0.2 + h * 0.16);
    this.armGfx.roundRect(tipX, h * 0.17, h * 0.16, h * 0.04, 2).fill({ color: blade });

    // Head: wide square head
    this.headGfx.roundRect(cx - h * 0.17, h * 0.05, h * 0.34, h * 0.26, 5).fill({ color: skin }).stroke(this.outline);
    // Wild hair: several uneven spikes
    this.headGfx.rect(cx - h * 0.15, h * 0.03, h * 0.06, h * 0.06).fill({ color: hair });
    this.headGfx.rect(cx - h * 0.07, h * 0.0, h * 0.07, h * 0.08).fill({ color: hair });
    this.headGfx.rect(cx + h * 0.02, h * 0.02, h * 0.06, h * 0.06).fill({ color: hair });
    this.headGfx.rect(cx + h * 0.1, h * 0.04, h * 0.05, h * 0.05).fill({ color: hair });
    // Frown brows
    this.headGfx.rect(cx - h * 0.12, h * 0.14, h * 0.08, h * 0.025).fill({ color: 0x111111 });
    this.headGfx.rect(cx + h * 0.04, h * 0.14, h * 0.08, h * 0.025).fill({ color: 0x111111 });
    // Stubble
    this.headGfx.roundRect(cx - h * 0.1, h * 0.23, h * 0.2, h * 0.07, 2).fill({ color: stubble });
    // Eyes
    this.headGfx.circle(cx - h * 0.06, h * 0.19, 2).fill({ color: 0x222222 });
    this.headGfx.circle(cx + h * 0.06, h * 0.19, 2).fill({ color: 0x222222 });
  }

  private drawGuard(flash: boolean) {
    const cx = this.w / 2;
    const h = this.h;
    const f = this.facing;

    const clothes = flash ? 0xffffff : 0x4a3520;
    const clothesDark = flash ? 0xdddddd : 0x2a1e10;
    const skin = flash ? 0xffffff : 0xa06030;
    const hair = flash ? 0xffffff : 0x1a1a1a;
    const stubble = flash ? 0xcccccc : 0x3a3030;
    const shieldMetal = flash ? 0xffffff : 0x5a6a7a;
    const shieldDark = flash ? 0xdddddd : 0x3a4a5a;
    const boss = flash ? 0xffffff : 0x8a9aaa;
    const blade = flash ? 0xffffff : 0x7a8a9a;
    const hilt = flash ? 0xffffff : 0x4a2810;

    // Legs (same as thug)
    this.legsGfx.roundRect(cx - h * 0.24, h * 0.62, h * 0.2, h * 0.22, 3).fill({ color: clothesDark }).stroke(this.outline);
    this.legsGfx.roundRect(cx + h * 0.04, h * 0.62, h * 0.2, h * 0.22, 3).fill({ color: clothesDark }).stroke(this.outline);
    this.legsGfx.roundRect(cx - h * 0.25, h * 0.82, h * 0.21, h * 0.16, 3).fill({ color: 0x1a1008 }).stroke(this.outline);
    this.legsGfx.roundRect(cx + h * 0.04, h * 0.82, h * 0.21, h * 0.16, 3).fill({ color: 0x1a1008 }).stroke(this.outline);

    // offArmGfx: back arm with sword, drawn around shoulder pivot
    this.offArmGfx.roundRect(-h * 0.06, 0, h * 0.12, h * 0.22, 3).fill({ color: clothes }).stroke(this.outline);
    const hiltX = f > 0 ? h * 0.01 : -(h * 0.01 + h * 0.14);
    this.offArmGfx.roundRect(hiltX, h * 0.18, h * 0.14, h * 0.04, 2).fill({ color: hilt }).stroke(this.outline);
    const bladeX = f > 0 ? h * 0.12 : -(h * 0.12 + h * 0.28);
    const tipX = f > 0 ? h * 0.29 : -(h * 0.29 + h * 0.16);
    this.offArmGfx.roundRect(bladeX, h * 0.18, h * 0.28, h * 0.05, 2).fill({ color: blade }).stroke(this.outline);
    this.offArmGfx.roundRect(tipX, h * 0.15, h * 0.16, h * 0.04, 2).fill({ color: blade });

    // Body (same as thug)
    this.bodyGfx.roundRect(cx - h * 0.24, h * 0.32, h * 0.48, h * 0.32, 5).fill({ color: clothes }).stroke(this.outline);
    this.bodyGfx.rect(cx - h * 0.2, h * 0.61, h * 0.06, h * 0.04).fill({ color: clothesDark });
    this.bodyGfx.rect(cx - h * 0.06, h * 0.62, h * 0.08, h * 0.03).fill({ color: clothesDark });
    this.bodyGfx.rect(cx + h * 0.1, h * 0.61, h * 0.06, h * 0.04).fill({ color: clothesDark });

    // armGfx: round dented shield (pivot on front side, toward enemies)
    this.armGfx.roundRect(-h * 0.06, 0, h * 0.12, h * 0.18, 3).fill({ color: skin }).stroke(this.outline);
    this.armGfx.circle(0, -h * 0.18, h * 0.2).fill({ color: shieldMetal }).stroke(this.outline);
    this.armGfx.circle(0, -h * 0.18, h * 0.14).fill({ color: shieldDark });
    this.armGfx.circle(0, -h * 0.18, h * 0.05).fill({ color: boss }).stroke(this.outline);

    // Head (same as thug)
    this.headGfx.roundRect(cx - h * 0.17, h * 0.05, h * 0.34, h * 0.26, 5).fill({ color: skin }).stroke(this.outline);
    this.headGfx.rect(cx - h * 0.15, h * 0.03, h * 0.06, h * 0.06).fill({ color: hair });
    this.headGfx.rect(cx - h * 0.07, h * 0.0, h * 0.07, h * 0.08).fill({ color: hair });
    this.headGfx.rect(cx + h * 0.02, h * 0.02, h * 0.06, h * 0.06).fill({ color: hair });
    this.headGfx.rect(cx + h * 0.1, h * 0.04, h * 0.05, h * 0.05).fill({ color: hair });
    this.headGfx.rect(cx - h * 0.12, h * 0.14, h * 0.08, h * 0.025).fill({ color: 0x111111 });
    this.headGfx.rect(cx + h * 0.04, h * 0.14, h * 0.08, h * 0.025).fill({ color: 0x111111 });
    this.headGfx.roundRect(cx - h * 0.1, h * 0.23, h * 0.2, h * 0.07, 2).fill({ color: stubble });
    this.headGfx.circle(cx - h * 0.06, h * 0.19, 2).fill({ color: 0x222222 });
    this.headGfx.circle(cx + h * 0.06, h * 0.19, 2).fill({ color: 0x222222 });
  }

  private drawEnemyHealer(flash: boolean) {
    const cx = this.w / 2;
    const h = this.h;
    const f = this.facing;

    const robe = flash ? 0xffffff : 0x5a1a2a;
    const patch1 = flash ? 0xdddddd : 0x6b3a1a;
    const patch2 = flash ? 0xeeeeee : 0xb05020;
    const skin = flash ? 0xffffff : 0x8a6030;
    const dreads = flash ? 0xffffff : 0xd0c8b0;
    const censer = flash ? 0xffffff : 0xa06820;
    const potion = flash ? 0xffffff : 0xcc2020;
    const potionCap = flash ? 0xcccccc : 0x2a1a10;

    // Legs: thin wrapped rags
    this.legsGfx.roundRect(cx - h * 0.14, h * 0.72, h * 0.1, h * 0.24, 2).fill({ color: patch1 }).stroke(this.outline);
    this.legsGfx.roundRect(cx + h * 0.04, h * 0.72, h * 0.1, h * 0.24, 2).fill({ color: patch1 }).stroke(this.outline);
    // Wrap strips
    this.legsGfx.rect(cx - h * 0.15, h * 0.76, h * 0.12, h * 0.025).fill({ color: patch2 });
    this.legsGfx.rect(cx - h * 0.15, h * 0.84, h * 0.12, h * 0.025).fill({ color: patch2 });
    this.legsGfx.rect(cx + h * 0.03, h * 0.77, h * 0.12, h * 0.025).fill({ color: patch2 });
    this.legsGfx.rect(cx + h * 0.03, h * 0.85, h * 0.12, h * 0.025).fill({ color: patch2 });

    // Off-arm: potion
    this.offArmGfx.roundRect(cx - f * h * 0.3, h * 0.36, h * 0.1, h * 0.2, 3).fill({ color: skin }).stroke(this.outline);
    // Potion flask
    this.offArmGfx.roundRect(cx - f * h * 0.38, h * 0.26, h * 0.08, h * 0.12, 3).fill({ color: potion }).stroke(this.outline);
    this.offArmGfx.roundRect(cx - f * h * 0.355, h * 0.22, h * 0.04, h * 0.05, 2).fill({ color: skin });
    this.offArmGfx.roundRect(cx - f * h * 0.35, h * 0.19, h * 0.03, h * 0.04, 1).fill({ color: potionCap });

    // Body: narrow robe with patches
    this.bodyGfx.roundRect(cx - h * 0.16, h * 0.32, h * 0.32, h * 0.42, 4).fill({ color: robe }).stroke(this.outline);
    // High collar
    this.bodyGfx.roundRect(cx - h * 0.1, h * 0.28, h * 0.2, h * 0.1, 4).fill({ color: robe }).stroke(this.outline);
    // Patches
    this.bodyGfx.roundRect(cx - h * 0.12, h * 0.38, h * 0.08, h * 0.07, 2).fill({ color: patch1 });
    this.bodyGfx.roundRect(cx + h * 0.04, h * 0.44, h * 0.09, h * 0.06, 2).fill({ color: patch2 });
    this.bodyGfx.roundRect(cx - h * 0.1, h * 0.56, h * 0.1, h * 0.08, 2).fill({ color: patch1 });

    // Main arm: raised with censer chain
    this.armGfx.roundRect(-h * 0.055, 0, h * 0.11, h * 0.2, 3).fill({ color: skin }).stroke(this.outline);
    // Chain links (3 small rects)
    this.armGfx.rect(-h * 0.015, -h * 0.08, h * 0.03, h * 0.03).fill({ color: 0x555544 });
    this.armGfx.rect(-h * 0.015, -h * 0.14, h * 0.03, h * 0.03).fill({ color: 0x555544 });
    this.armGfx.rect(-h * 0.015, -h * 0.2, h * 0.03, h * 0.03).fill({ color: 0x555544 });
    // Censer
    this.armGfx.roundRect(-h * 0.06, -h * 0.3, h * 0.12, h * 0.1, 4).fill({ color: censer }).stroke(this.outline);
    // Smoke holes
    this.armGfx.circle(-h * 0.02, -h * 0.25, h * 0.015).fill({ color: 0x221810 });
    this.armGfx.circle(h * 0.02, -h * 0.25, h * 0.015).fill({ color: 0x221810 });

    // Head: tall narrow
    this.headGfx.ellipse(cx, h * 0.17, h * 0.12, h * 0.15).fill({ color: skin }).stroke(this.outline);
    // Dreadlocks: uneven height spikes
    const dreadOffsets = [-h * 0.12, -h * 0.07, -h * 0.02, h * 0.03, h * 0.08];
    const dreadH = [h * 0.14, h * 0.18, h * 0.12, h * 0.17, h * 0.13];
    for (let i = 0; i < dreadOffsets.length; i++) {
      this.headGfx.roundRect(cx + dreadOffsets[i], h * 0.03 - dreadH[i], h * 0.04, dreadH[i], 3).fill({ color: dreads }).stroke({ color: 0x222222, width: 1 });
    }
    // Eyes: deep-set
    this.headGfx.circle(cx - h * 0.05, h * 0.17, 2).fill({ color: 0xffaa00 });
    this.headGfx.circle(cx + h * 0.05, h * 0.17, 2).fill({ color: 0xffaa00 });
  }

  private drawSwampShaman(flash: boolean) {
    const cx = this.w / 2;
    const h = this.h;
    const f = this.facing;

    const cloak = flash ? 0xffffff : 0x536d43;
    const reeds = flash ? 0xdddddd : 0x91af6a;
    const moss = flash ? 0xffffff : 0x314329;
    const skin = flash ? 0xffffff : 0x8a7246;
    const totem = flash ? 0xffffff : 0x6d4d29;
    const glow = flash ? 0xffffff : 0xa8f574;
    const bone = flash ? 0xffffff : 0xe8d9b3;

    this.legsGfx.roundRect(cx - h * 0.15, h * 0.7, h * 0.1, h * 0.22, 2).fill({ color: moss }).stroke(this.outline);
    this.legsGfx.roundRect(cx + h * 0.05, h * 0.7, h * 0.1, h * 0.22, 2).fill({ color: moss }).stroke(this.outline);
    this.legsGfx.rect(cx - h * 0.15, h * 0.77, h * 0.1, h * 0.02).fill({ color: reeds });
    this.legsGfx.rect(cx + h * 0.05, h * 0.83, h * 0.1, h * 0.02).fill({ color: reeds });

    this.offArmGfx.roundRect(cx - f * h * 0.31, h * 0.38, h * 0.1, h * 0.18, 3).fill({ color: skin }).stroke(this.outline);
    this.offArmGfx.circle(cx - f * h * 0.37, h * 0.31, h * 0.05).fill({ color: glow, alpha: 0.4 });
    this.offArmGfx.roundRect(cx - f * h * 0.385, h * 0.28, h * 0.03, h * 0.11, 2).fill({ color: bone }).stroke(this.outline);
    this.offArmGfx.circle(cx - f * h * 0.37, h * 0.29, h * 0.015).fill({ color: 0x223318 });

    this.bodyGfx.roundRect(cx - h * 0.17, h * 0.32, h * 0.34, h * 0.4, 5).fill({ color: cloak }).stroke(this.outline);
    this.bodyGfx.roundRect(cx - h * 0.22, h * 0.32, h * 0.44, h * 0.09, 4).fill({ color: reeds }).stroke(this.outline);
    this.bodyGfx.roundRect(cx - h * 0.13, h * 0.43, h * 0.26, h * 0.23, 4).fill({ color: moss, alpha: 0.35 });
    this.bodyGfx.rect(cx - h * 0.14, h * 0.58, h * 0.28, h * 0.024).fill({ color: glow });

    this.armGfx.roundRect(-h * 0.055, 0, h * 0.11, h * 0.22, 3).fill({ color: skin }).stroke(this.outline);
    this.armGfx.roundRect(-h * 0.02, -h * 0.36, h * 0.04, h * 0.4, 3).fill({ color: totem }).stroke(this.outline);
    this.armGfx.roundRect(-h * 0.08, -h * 0.39, h * 0.16, h * 0.06, 3).fill({ color: bone }).stroke(this.outline);
    this.armGfx.circle(0, -h * 0.45, h * 0.05).fill({ color: glow, alpha: 0.35 });
    this.armGfx.circle(0, -h * 0.45, h * 0.025).fill({ color: glow }).stroke(this.outline);

    this.headGfx.roundRect(cx - h * 0.14, h * 0.03, h * 0.28, h * 0.29, 6).fill({ color: reeds }).stroke(this.outline);
    this.headGfx.ellipse(cx, h * 0.18, h * 0.09, h * 0.11).fill({ color: skin }).stroke(this.outline);
    this.headGfx.rect(cx - h * 0.12, h * 0.08, h * 0.24, h * 0.03).fill({ color: moss });
    this.headGfx.circle(cx - h * 0.04, h * 0.18, 2).fill({ color: glow });
    this.headGfx.circle(cx + h * 0.04, h * 0.18, 2).fill({ color: glow });
  }

  private drawCaveSummoner(flash: boolean) {
    const cx = this.w / 2;
    const h = this.h;
    const f = this.facing;

    const coat = flash ? 0xffffff : 0x6c5848;
    const stone = flash ? 0xdddddd : 0x8c7964;
    const skin = flash ? 0xffffff : 0xb69e82;
    const crystal = flash ? 0xffffff : 0x6ec8ff;
    const rope = flash ? 0xffffff : 0x4a3622;
    const shadow = flash ? 0xffffff : 0x2c241d;

    this.legsGfx.roundRect(cx - h * 0.14, h * 0.71, h * 0.1, h * 0.21, 2).fill({ color: shadow }).stroke(this.outline);
    this.legsGfx.roundRect(cx + h * 0.04, h * 0.71, h * 0.1, h * 0.21, 2).fill({ color: shadow }).stroke(this.outline);
    this.legsGfx.rect(cx - h * 0.14, h * 0.79, h * 0.1, h * 0.02).fill({ color: stone });
    this.legsGfx.rect(cx + h * 0.04, h * 0.85, h * 0.1, h * 0.02).fill({ color: stone });

    this.offArmGfx.roundRect(cx - f * h * 0.31, h * 0.38, h * 0.1, h * 0.19, 3).fill({ color: skin }).stroke(this.outline);
    this.offArmGfx.roundRect(cx - f * h * 0.37, h * 0.3, h * 0.03, h * 0.11, 2).fill({ color: rope }).stroke(this.outline);
    this.offArmGfx.circle(cx - f * h * 0.355, h * 0.28, h * 0.045).fill({ color: crystal, alpha: 0.35 });
    this.offArmGfx.circle(cx - f * h * 0.355, h * 0.28, h * 0.024).fill({ color: crystal }).stroke(this.outline);

    this.bodyGfx.roundRect(cx - h * 0.17, h * 0.32, h * 0.34, h * 0.41, 5).fill({ color: coat }).stroke(this.outline);
    this.bodyGfx.roundRect(cx - h * 0.22, h * 0.31, h * 0.44, h * 0.1, 4).fill({ color: stone }).stroke(this.outline);
    this.bodyGfx.roundRect(cx - h * 0.11, h * 0.42, h * 0.22, h * 0.24, 4).fill({ color: shadow, alpha: 0.25 });
    this.bodyGfx.rect(cx - h * 0.12, h * 0.58, h * 0.24, h * 0.02).fill({ color: rope });

    this.armGfx.roundRect(-h * 0.055, 0, h * 0.11, h * 0.22, 3).fill({ color: skin }).stroke(this.outline);
    this.armGfx.roundRect(-h * 0.02, -h * 0.36, h * 0.04, h * 0.4, 3).fill({ color: rope }).stroke(this.outline);
    this.armGfx.circle(0, -h * 0.42, h * 0.06).fill({ color: crystal, alpha: 0.38 });
    this.armGfx.roundRect(-h * 0.06, -h * 0.41, h * 0.12, h * 0.08, 3).fill({ color: stone }).stroke(this.outline);
    this.armGfx.circle(0, -h * 0.44, h * 0.025).fill({ color: crystal }).stroke(this.outline);

    this.headGfx.roundRect(cx - h * 0.14, h * 0.03, h * 0.28, h * 0.29, 6).fill({ color: coat }).stroke(this.outline);
    this.headGfx.ellipse(cx, h * 0.18, h * 0.09, h * 0.11).fill({ color: skin }).stroke(this.outline);
    this.headGfx.roundRect(cx - h * 0.11, h * 0.07, h * 0.22, h * 0.07, 4).fill({ color: shadow }).stroke(this.outline);
    this.headGfx.circle(cx - h * 0.04, h * 0.18, 2).fill({ color: crystal });
    this.headGfx.circle(cx + h * 0.04, h * 0.18, 2).fill({ color: crystal });
  }

  private drawArmorBreaker(flash: boolean) {
    const cx = this.w / 2;
    const h = this.h;
    const f = this.facing;

    const armor = flash ? 0xffffff : 0xa53f16;
    const trim = flash ? 0xdddddd : 0x5a1f0d;
    const skin = flash ? 0xffffff : 0x9f6036;
    const metal = flash ? 0xffffff : 0x88929b;
    const ember = flash ? 0xffffff : 0xf4a24c;
    const boots = flash ? 0xffffff : 0x1c100c;

    this.legsGfx.roundRect(cx - h * 0.22, h * 0.64, h * 0.17, h * 0.22, 3).fill({ color: trim }).stroke(this.outline);
    this.legsGfx.roundRect(cx + h * 0.05, h * 0.64, h * 0.17, h * 0.22, 3).fill({ color: trim }).stroke(this.outline);
    this.legsGfx.roundRect(cx - h * 0.22, h * 0.84, h * 0.17, h * 0.14, 2).fill({ color: boots }).stroke(this.outline);
    this.legsGfx.roundRect(cx + h * 0.05, h * 0.84, h * 0.17, h * 0.14, 2).fill({ color: boots }).stroke(this.outline);

    this.offArmGfx.roundRect(cx - f * h * 0.34, h * 0.37, h * 0.13, h * 0.21, 3).fill({ color: skin }).stroke(this.outline);
    this.offArmGfx.roundRect(cx - f * h * 0.37, h * 0.55, h * 0.09, h * 0.08, 2).fill({ color: armor }).stroke(this.outline);
    this.offArmGfx.circle(cx - f * h * 0.33, h * 0.59, h * 0.014).fill({ color: ember });

    this.bodyGfx.roundRect(cx - h * 0.22, h * 0.31, h * 0.44, h * 0.33, 5).fill({ color: armor }).stroke(this.outline);
    this.bodyGfx.rect(cx - h * 0.18, h * 0.38, h * 0.36, h * 0.024).fill({ color: trim });
    this.bodyGfx.rect(cx - h * 0.12, h * 0.47, h * 0.24, h * 0.022).fill({ color: ember });
    this.bodyGfx.roundRect(cx - h * 0.05, h * 0.3, h * 0.1, h * 0.08, 3).fill({ color: metal }).stroke(this.outline);

    this.armGfx.roundRect(-h * 0.07, 0, h * 0.14, h * 0.24, 4).fill({ color: skin }).stroke(this.outline);
    this.armGfx.roundRect(-h * 0.02, h * 0.07, h * 0.04, h * 0.2, 2).fill({ color: trim }).stroke(this.outline);
    const spikeX = f > 0 ? h * 0.02 : -(h * 0.02 + h * 0.24);
    this.armGfx.roundRect(spikeX, h * 0.06, h * 0.24, h * 0.08, 3).fill({ color: metal }).stroke(this.outline);
    const tipX = f > 0 ? h * 0.2 : -(h * 0.2 + h * 0.12);
    this.armGfx.roundRect(tipX, h * 0.01, h * 0.12, h * 0.16, 3).fill({ color: ember }).stroke(this.outline);

    this.headGfx.roundRect(cx - h * 0.16, h * 0.05, h * 0.32, h * 0.25, 5).fill({ color: skin }).stroke(this.outline);
    this.headGfx.roundRect(cx - h * 0.12, h * 0.03, h * 0.24, h * 0.08, 4).fill({ color: trim }).stroke(this.outline);
    this.headGfx.rect(cx - h * 0.12, h * 0.09, h * 0.04, h * 0.05).fill({ color: ember });
    this.headGfx.rect(cx + h * 0.08, h * 0.09, h * 0.04, h * 0.05).fill({ color: ember });
    this.headGfx.circle(cx - h * 0.05, h * 0.18, 2).fill({ color: 0x111111 });
    this.headGfx.circle(cx + h * 0.05, h * 0.18, 2).fill({ color: 0x111111 });
  }

  private drawShieldBearer(flash: boolean) {
    const cx = this.w / 2;
    const h = this.h;
    const f = this.facing;

    const armor = flash ? 0xffffff : 0x8f5820;
    const dark = flash ? 0xdddddd : 0x4c2d12;
    const metal = flash ? 0xffffff : 0xd9a351;
    const lava = flash ? 0xffffff : 0xffb04d;
    const skin = flash ? 0xffffff : 0x8f653d;

    this.legsGfx.roundRect(cx - h * 0.22, h * 0.64, h * 0.18, h * 0.22, 4).fill({ color: dark }).stroke(this.outline);
    this.legsGfx.roundRect(cx + h * 0.04, h * 0.64, h * 0.18, h * 0.22, 4).fill({ color: dark }).stroke(this.outline);
    this.legsGfx.roundRect(cx - h * 0.22, h * 0.84, h * 0.18, h * 0.14, 2).fill({ color: 0x1f120b }).stroke(this.outline);
    this.legsGfx.roundRect(cx + h * 0.04, h * 0.84, h * 0.18, h * 0.14, 2).fill({ color: 0x1f120b }).stroke(this.outline);

    this.offArmGfx.roundRect(cx - f * h * 0.28, h * 0.35, h * 0.11, h * 0.22, 3).fill({ color: armor }).stroke(this.outline);
    this.offArmGfx.roundRect(cx - f * h * 0.3, h * 0.15, h * 0.04, h * 0.24, 2).fill({ color: dark }).stroke(this.outline);
    this.offArmGfx.roundRect(cx - f * h * 0.36, h * 0.08, h * 0.16, h * 0.1, 3).fill({ color: metal }).stroke(this.outline);

    this.bodyGfx.roundRect(cx - h * 0.24, h * 0.31, h * 0.48, h * 0.34, 6).fill({ color: armor }).stroke(this.outline);
    this.bodyGfx.roundRect(cx - h * 0.2, h * 0.41, h * 0.4, h * 0.12, 4).fill({ color: dark }).stroke(this.outline);
    this.bodyGfx.rect(cx - h * 0.16, h * 0.45, h * 0.32, h * 0.018).fill({ color: lava });
    this.bodyGfx.rect(cx - h * 0.16, h * 0.52, h * 0.32, h * 0.018).fill({ color: lava });

    this.armGfx.roundRect(-h * 0.06, 0, h * 0.12, h * 0.18, 3).fill({ color: armor }).stroke(this.outline);
    this.armGfx.roundRect(f > 0 ? 0 : -h * 0.22, -h * 0.32, h * 0.22, h * 0.38, 6).fill({ color: metal }).stroke(this.outline);
    this.armGfx.roundRect(f > 0 ? h * 0.03 : -(h * 0.03 + h * 0.16), -h * 0.26, h * 0.16, h * 0.26, 4).fill({ color: dark }).stroke(this.outline);
    this.armGfx.rect(f > 0 ? h * 0.09 : -(h * 0.09 + h * 0.04), -h * 0.24, h * 0.04, h * 0.22).fill({ color: lava });
    this.armGfx.rect(f > 0 ? h * 0.04 : -(h * 0.04 + h * 0.14), -h * 0.15, h * 0.14, h * 0.03).fill({ color: lava });

    this.headGfx.roundRect(cx - h * 0.16, h * 0.04, h * 0.32, h * 0.28, 6).fill({ color: metal }).stroke(this.outline);
    this.headGfx.roundRect(cx - h * 0.09, h * 0.11, h * 0.18, h * 0.12, 3).fill({ color: dark }).stroke(this.outline);
    this.headGfx.circle(cx - h * 0.04, h * 0.17, 2).fill({ color: lava });
    this.headGfx.circle(cx + h * 0.04, h * 0.17, 2).fill({ color: lava });
    this.headGfx.roundRect(cx - h * 0.07, h * 0.24, h * 0.14, h * 0.06, 2).fill({ color: skin });
  }

  private drawChapter2Boss(flash: boolean) {
    const cx = this.w / 2;
    const h = this.h;
    const f = this.facing;

    const mantle = flash ? 0xffffff : 0x4b3b6b;
    const plate = flash ? 0xdddddd : 0x7b65a8;
    const ember = flash ? 0xffffff : 0xff8d5d;
    const acid = flash ? 0xffffff : 0x87f0b3;
    const bone = flash ? 0xffffff : 0xe7dcf5;
    const weapon = flash ? 0xffffff : 0x57412f;
    const mask = flash ? 0xffffff : 0x1a1326;

    this.legsGfx.roundRect(cx - h * 0.2, h * 0.68, h * 0.13, h * 0.22, 3).fill({ color: mantle }).stroke(this.outline);
    this.legsGfx.roundRect(cx + h * 0.07, h * 0.68, h * 0.13, h * 0.22, 3).fill({ color: mantle }).stroke(this.outline);
    this.legsGfx.roundRect(cx - h * 0.2, h * 0.88, h * 0.13, h * 0.1, 2).fill({ color: mask }).stroke(this.outline);
    this.legsGfx.roundRect(cx + h * 0.07, h * 0.88, h * 0.13, h * 0.1, 2).fill({ color: mask }).stroke(this.outline);

    this.offArmGfx.roundRect(cx - f * h * 0.28, h * 0.36, h * 0.11, h * 0.23, 3).fill({ color: plate }).stroke(this.outline);
    this.offArmGfx.circle(cx - f * h * 0.38, h * 0.26, h * 0.06).fill({ color: acid, alpha: 0.35 });
    this.offArmGfx.circle(cx - f * h * 0.38, h * 0.26, h * 0.03).fill({ color: acid }).stroke(this.outline);
    this.offArmGfx.rect(cx - f * h * 0.39, h * 0.32, h * 0.02, h * 0.06).fill({ color: ember });

    this.bodyGfx.roundRect(cx - h * 0.22, h * 0.28, h * 0.44, h * 0.42, 8).fill({ color: mantle }).stroke(this.outline);
    this.bodyGfx.roundRect(cx - h * 0.28, h * 0.27, h * 0.56, h * 0.12, 6).fill({ color: plate }).stroke(this.outline);
    this.bodyGfx.rect(cx - h * 0.18, h * 0.42, h * 0.36, h * 0.026).fill({ color: ember });
    this.bodyGfx.rect(cx - h * 0.16, h * 0.52, h * 0.32, h * 0.022).fill({ color: acid });
    this.bodyGfx.roundRect(cx - h * 0.08, h * 0.58, h * 0.16, h * 0.09, 4).fill({ color: bone }).stroke(this.outline);

    this.armGfx.roundRect(-h * 0.06, 0, h * 0.12, h * 0.22, 3).fill({ color: plate }).stroke(this.outline);
    this.armGfx.roundRect(-h * 0.02, -h * 0.43, h * 0.04, h * 0.48, 3).fill({ color: weapon }).stroke(this.outline);
    this.armGfx.roundRect(-h * 0.08, -h * 0.48, h * 0.16, h * 0.06, 3).fill({ color: bone }).stroke(this.outline);
    this.armGfx.circle(0, -h * 0.52, h * 0.035).fill({ color: ember }).stroke(this.outline);
    this.armGfx.circle(h * 0.08 * f, -h * 0.46, h * 0.03).fill({ color: acid }).stroke(this.outline);

    this.headGfx.roundRect(cx - h * 0.17, h * 0.02, h * 0.34, h * 0.3, 8).fill({ color: plate }).stroke(this.outline);
    this.headGfx.roundRect(cx - h * 0.11, h * 0.11, h * 0.22, h * 0.11, 3).fill({ color: mask }).stroke(this.outline);
    this.headGfx.rect(cx - h * 0.17, h * 0.0, h * 0.05, h * 0.08).fill({ color: bone });
    this.headGfx.rect(cx + h * 0.12, h * 0.0, h * 0.05, h * 0.08).fill({ color: bone });
    this.headGfx.circle(cx - h * 0.04, h * 0.17, 2).fill({ color: ember });
    this.headGfx.circle(cx + h * 0.04, h * 0.17, 2).fill({ color: acid });
  }

  private drawCaveMinion(flash: boolean) {
    const cx = this.w / 2;
    const h = this.h;
    const f = this.facing;

    const stone = flash ? 0xffffff : 0x6f6960;
    const stoneLight = flash ? 0xffffff : 0x8a8175;
    const glow = flash ? 0xffffff : 0x7fd0ff;
    const dark = flash ? 0xdddddd : 0x3a3632;

    this.legsGfx.roundRect(cx - h * 0.22, h * 0.76, h * 0.15, h * 0.13, 3).fill({ color: stone }).stroke(this.outline);
    this.legsGfx.roundRect(cx + h * 0.07, h * 0.75, h * 0.13, h * 0.13, 3).fill({ color: stoneLight }).stroke(this.outline);
    this.legsGfx.roundRect(cx - h * 0.25, h * 0.87, h * 0.17, h * 0.08, 2).fill({ color: dark }).stroke(this.outline);
    this.legsGfx.roundRect(cx + h * 0.07, h * 0.86, h * 0.17, h * 0.08, 2).fill({ color: dark }).stroke(this.outline);

    this.bodyGfx.roundRect(cx - h * 0.25, h * 0.43, h * 0.5, h * 0.28, 6).fill({ color: dark }).stroke(this.outline);
    this.bodyGfx.roundRect(cx - h * 0.18, h * 0.37, h * 0.2, h * 0.16, 4).fill({ color: stone }).stroke(this.outline);
    this.bodyGfx.roundRect(cx + h * 0.01, h * 0.39, h * 0.19, h * 0.17, 4).fill({ color: stoneLight }).stroke(this.outline);
    this.bodyGfx.rect(cx - h * 0.16, h * 0.56, h * 0.32, h * 0.026).fill({ color: glow });
    this.bodyGfx.circle(cx, h * 0.57, h * 0.05).fill({ color: glow, alpha: 0.28 });

    this.offArmGfx.roundRect(cx - f * h * 0.34, h * 0.5, h * 0.11, h * 0.11, 3).fill({ color: stone }).stroke(this.outline);
    this.offArmGfx.roundRect(cx - f * h * 0.39, h * 0.57, h * 0.14, h * 0.07, 2).fill({ color: dark }).stroke(this.outline);
    this.armGfx.roundRect(-h * 0.055, 0, h * 0.11, h * 0.13, 3).fill({ color: stoneLight }).stroke(this.outline);
    const shardX = f > 0 ? h * 0.02 : -(h * 0.02 + h * 0.2);
    this.armGfx.roundRect(shardX, h * 0.07, h * 0.2, h * 0.07, 3).fill({ color: stone }).stroke(this.outline);
    this.armGfx.circle(f > 0 ? h * 0.16 : -h * 0.16, h * 0.1, h * 0.027).fill({ color: glow }).stroke(this.outline);

    this.headGfx.roundRect(cx - h * 0.16, h * 0.17, h * 0.32, h * 0.16, 5).fill({ color: stone }).stroke(this.outline);
    this.headGfx.rect(cx - h * 0.12, h * 0.14, h * 0.07, h * 0.05).fill({ color: stoneLight });
    this.headGfx.rect(cx + h * 0.05, h * 0.13, h * 0.08, h * 0.06).fill({ color: dark });
    this.headGfx.circle(cx - h * 0.045, h * 0.24, 2.2).fill({ color: glow });
    this.headGfx.circle(cx + h * 0.045, h * 0.24, 2.2).fill({ color: glow });
  }

  private drawBoneGuardMinion(flash: boolean) {
    const cx = this.w / 2;
    const h = this.h;
    const f = this.facing;

    const bone = flash ? 0xffffff : 0xd6dde7;
    const cloth = flash ? 0xdddddd : 0x4f5966;
    const glow = flash ? 0xffffff : 0x91f2d1;
    const weapon = flash ? 0xffffff : 0x6a4d34;

    this.legsGfx.roundRect(cx - h * 0.15, h * 0.72, h * 0.07, h * 0.18, 2).fill({ color: bone }).stroke(this.outline);
    this.legsGfx.roundRect(cx + h * 0.06, h * 0.72, h * 0.07, h * 0.18, 2).fill({ color: bone }).stroke(this.outline);
    this.legsGfx.roundRect(cx - h * 0.18, h * 0.88, h * 0.12, h * 0.06, 2).fill({ color: cloth }).stroke(this.outline);
    this.legsGfx.roundRect(cx + h * 0.04, h * 0.88, h * 0.12, h * 0.06, 2).fill({ color: cloth }).stroke(this.outline);

    this.bodyGfx.roundRect(cx - h * 0.15, h * 0.42, h * 0.3, h * 0.24, 4).fill({ color: cloth }).stroke(this.outline);
    this.bodyGfx.roundRect(cx - h * 0.1, h * 0.46, h * 0.2, h * 0.05, 3).fill({ color: bone }).stroke(this.outline);
    this.bodyGfx.roundRect(cx - h * 0.08, h * 0.54, h * 0.16, h * 0.05, 3).fill({ color: bone }).stroke(this.outline);
    this.bodyGfx.circle(cx, h * 0.5, h * 0.04).fill({ color: glow, alpha: 0.28 });

    this.offArmGfx.roundRect(cx - f * h * 0.27, h * 0.45, h * 0.08, h * 0.13, 2).fill({ color: bone }).stroke(this.outline);
    this.offArmGfx.roundRect(cx - f * h * 0.39, h * 0.37, h * 0.16, h * 0.16, 4).fill({ color: cloth }).stroke(this.outline);
    this.offArmGfx.circle(cx - f * h * 0.31, h * 0.45, h * 0.052).fill({ color: glow, alpha: 0.4 });
    this.offArmGfx.rect(cx - f * h * 0.37, h * 0.43, h * 0.12, h * 0.018).fill({ color: bone });

    this.armGfx.roundRect(-h * 0.045, 0, h * 0.09, h * 0.14, 2).fill({ color: bone }).stroke(this.outline);
    this.armGfx.roundRect(-h * 0.012, -h * 0.24, h * 0.024, h * 0.42, 1).fill({ color: weapon }).stroke(this.outline);
    this.armGfx.roundRect(f > 0 ? h * 0.0 : -h * 0.16, -h * 0.28, h * 0.16, h * 0.045, 2).fill({ color: bone }).stroke(this.outline);
    this.armGfx.circle(f > 0 ? h * 0.13 : -h * 0.13, -h * 0.255, h * 0.026).fill({ color: glow }).stroke(this.outline);

    this.headGfx.roundRect(cx - h * 0.12, h * 0.14, h * 0.24, h * 0.16, 4).fill({ color: bone }).stroke(this.outline);
    this.headGfx.rect(cx - h * 0.07, h * 0.25, h * 0.14, h * 0.018).fill({ color: cloth });
    this.headGfx.circle(cx - h * 0.04, h * 0.21, 2.2).fill({ color: glow });
    this.headGfx.circle(cx + h * 0.04, h * 0.21, 2.2).fill({ color: glow });
  }

  private drawDefault(flash: boolean) {
    const cx = this.w / 2;
    const h = this.h;
    const color = flash ? 0xffffff : 0x7f8c8d;
    const skin = flash ? 0xffffff : 0xf4c790;

    this.legsGfx.roundRect(cx - h * 0.22, h * 0.66, h * 0.17, h * 0.32, 3).fill({ color }).stroke(this.outline);
    this.legsGfx.roundRect(cx + h * 0.05, h * 0.66, h * 0.17, h * 0.32, 3).fill({ color }).stroke(this.outline);
    this.bodyGfx.roundRect(cx - h * 0.2, h * 0.34, h * 0.4, h * 0.34, 5).fill({ color }).stroke(this.outline);
    this.armGfx.roundRect(-h * 0.06, 0, h * 0.12, h * 0.26, 3).fill({ color }).stroke(this.outline);
    this.headGfx.circle(cx, h * 0.18, h * 0.14).fill({ color: skin }).stroke(this.outline);
    this.headGfx.circle(cx - h * 0.04, h * 0.18, 2).fill({ color: 0x222222 });
    this.headGfx.circle(cx + h * 0.04, h * 0.18, 2).fill({ color: 0x222222 });
  }

  setHitFlash(active: boolean) {
    if (active === this.hitFlash) return;
    this.hitFlash = active;
    this.drawCharacter();
  }

  setState(state: 'attack' | 'spell') {
    this.state = state;
    this.stateTime = 0;
    if (state === 'spell') this.spawnParticles();
  }

  private spawnParticles() {
    this.clearParticles();
    const cx = this.w / 2;
    const cy = this.h * 0.5;
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const speed = 35 + Math.random() * 25;
      const gfx = new Graphics();
      gfx.circle(0, 0, 3).fill({ color: 0xffffaa });
      gfx.x = cx;
      gfx.y = cy;
      this.particleContainer.addChild(gfx);
      this.particles.push({ gfx, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed });
    }
  }

  private clearParticles() {
    for (const p of this.particles) {
      this.particleContainer.removeChild(p.gfx);
      p.gfx.destroy();
    }
    this.particles = [];
  }

  update(delta: number) {
    this.globalTime += delta;
    this.stateTime += delta;
    const bob = Math.sin(this.globalTime * 2) * 2;

    switch (this.state) {
      case 'idle':
        this.inner.x = 0;
        this.inner.y = bob;
        this.inner.scale.y = 1;
        this.armGfx.x = this.baseArmX;
        this.armGfx.rotation = 0;
        this.offArmGfx.x = this.baseOffArmX;
        this.offArmGfx.y = this.baseOffArmY;
        this.offArmGfx.rotation = this.charType === 'guard' ? GUARD_SWORD_IDLE_ROTATION * this.facing : 0;
        if (this.spellFlash) { this.spellFlash = false; this.drawCharacter(); }
        break;

      case 'attack': {
        const t = Math.min(this.stateTime / 0.3, 1);
        const pose = getAttackAnimationPose(this.charType, this.facing, t);
        this.inner.x = pose.innerX;
        this.inner.y = bob;
        this.armGfx.x = this.baseArmX + pose.shieldOffsetX;
        this.armGfx.rotation = pose.armRotation;
        this.offArmGfx.rotation = pose.offArmRotation;
        if (t >= 1) {
          this.state = 'idle';
          this.inner.x = 0;
          this.armGfx.x = this.baseArmX;
          this.armGfx.rotation = 0;
          this.offArmGfx.rotation = this.charType === 'guard' ? GUARD_SWORD_IDLE_ROTATION * this.facing : 0;
        }
        break;
      }

      case 'spell': {
        const t = Math.min(this.stateTime / 0.5, 1);
        const shouldFlash = t < 0.3;
        if (shouldFlash !== this.spellFlash) {
          this.spellFlash = shouldFlash;
          this.drawCharacter();
        }
        this.inner.scale.y = t < 0.25 ? 1 + (t / 0.25) * 0.12 : 1.12 - ((t - 0.25) / 0.75) * 0.12;
        this.inner.x = 0;
        this.inner.y = bob;
        this.armGfx.x = this.baseArmX;
        this.offArmGfx.x = this.baseOffArmX;
        this.offArmGfx.y = this.baseOffArmY;
        this.offArmGfx.rotation = this.charType === 'guard' ? GUARD_SWORD_IDLE_ROTATION * this.facing : 0;

        // Pure caster/support silhouettes read better if their focus-hand moves during spell.
        if (
          this.charType === 'enemy_healer' ||
          this.charType === 'zara' ||
          this.charType === 'grim' ||
          this.charType === 'swamp_shaman' ||
          this.charType === 'cave_summoner' ||
          this.charType === 'frost_oracle' ||
          this.charType === 'frost_queen' ||
          this.charType === 'chapter2_boss'
        ) {
          this.armGfx.rotation = Math.sin(this.stateTime * 12) * 0.3 * this.facing;
        }

        for (const p of this.particles) {
          p.gfx.x += p.vx * delta;
          p.gfx.y += p.vy * delta;
          p.gfx.alpha = Math.max(0, 1 - t * 2);
        }
        if (t >= 1) {
          this.state = 'idle';
          this.inner.scale.y = 1;
          this.armGfx.rotation = 0;
          this.clearParticles();
        }
        break;
      }
    }
  }

  destroy() {
    this.clearParticles();
    this.container.destroy({ children: true });
  }
}
