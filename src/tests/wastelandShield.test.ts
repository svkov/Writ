import { afterEach, expect, it, vi } from 'vitest';
import { battleSystem } from '../core/battleSystem';
import type {
  CooldownComponent,
  FactionComponent,
  HealthComponent,
  StatsComponent,
  StatusEffectsComponent,
} from '../core/components';
import { ecs } from '../core/ecs';
import { getEquipmentItem } from '../core/equipment';
import { levelManager } from '../core/levelManager';
import { roster } from '../core/roster';

vi.mock('../editionMode', () => ({ is3D: true }));

afterEach(() => {
  battleSystem.reset();
  ecs.reset();
  roster.reset();
  vi.restoreAllMocks();
});

function duel() {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  roster.unlock('paladin');
  roster.addItem('wasteland_shield');
  expect(roster.setEquipment('paladin', 'weapon', 'wasteland_shield')).toBe(true);
  levelManager.loadLevel(1, ['paladin']);
  const fighter = (side: string) =>
    ecs.getEntities().find((e) => ecs.getComponent<FactionComponent>(e, 'faction')?.side === side)!;
  const hero = fighter('player');
  const enemy = fighter('enemy');
  const hp = ecs.getComponent<HealthComponent>(hero, 'health')!;
  const barrier = () =>
    ecs.getComponent<StatusEffectsComponent>(hero, 'statusEffects')?.effects.find((e) => e.type === 'shield');
  return { hero, enemy, hp, barrier };
}

it('Щит пустоши уступает Щиту дозорного в постоянной защите и даёт барьер один раз', () => {
  const shield = getEquipmentItem('wasteland_shield')!;
  const prize = getEquipmentItem('trial_aegis')!;
  expect(shield.stats.atk).toBe(prize.stats.atk);
  expect(shield.stats.def).toBeLessThan(prize.stats.def!);
  expect(shield.startStatus?.power).toBe(3 * prize.relicEffect!.selfHealOnSkillUse!);
  expect(shield.description.join(' ')).toContain('5 с боя поглощает до 24 урона');
});

it('два удара тратят общий запас щита, лишний урон снимает здоровье Эйтана', () => {
  const { hero, enemy, hp, barrier } = duel();
  expect(barrier()).toMatchObject({ power: 24, duration: 5 });
  ecs.getComponent<StatsComponent>(enemy, 'stats')!.atk = 21;
  const incoming = () => battleSystem.getDamageCalculationTraces().filter((t) => t.targetEntityId === hero.id);
  for (let i = 0; i < 49 && incoming().length < 2; i++) battleSystem.update(0.1, i / 10);
  const hits = incoming();
  expect(hits).toHaveLength(2);
  expect(hits[0].appliedAmount).toBe(0);
  expect(hits[1].shield?.capacityBefore).toBe(24 - hits[0].shield!.absorbedAmount);
  expect(hits[1].appliedAmount).toBeGreaterThan(0);
  expect(hp.current).toBe(hp.max - hits[1].appliedAmount);
  expect(barrier()).toBeUndefined();
});

it('неизрасходованная защита заканчивается через пять секунд игрового времени', () => {
  const { enemy, hp, barrier } = duel();
  ecs.getComponent<CooldownComponent>(enemy, 'cooldown')!.current = 10;
  battleSystem.update(4.9, 4.9);
  expect(barrier()?.power).toBe(24);
  battleSystem.update(0.1, 5);
  expect(barrier()).toBeUndefined();
  expect(hp.current).toBe(hp.max);
});
