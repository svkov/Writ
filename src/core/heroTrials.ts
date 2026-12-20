import { text } from '../content/texts';
import type { LevelDef } from './levelManager';

const duelist = 'Дуэлянт';
const sentry = 'Круговой страж';
const marksman = 'Застрельщик';

export const HERO_TRIALS = [
  {
    id: 'trial_lyra', levelId: 19, soloCharId: 'archer', rewardItemId: 'trial_bow',
    title: 'Испытание Лиры', after: 's6', row: 7,
    enemies: duelist,
    hint: 'Вблизи Дуэлянт отбивает стрелы. После его выпада отойди и следи за «Омутом».',
  },
  {
    id: 'trial_eitan', levelId: 20, soloCharId: 'paladin', rewardItemId: 'trial_aegis',
    title: 'Испытание Эйтана', after: 's10', row: 11,
    enemies: sentry + ' + ' + marksman,
    hint: 'Страж бьёт вокруг себя и сразу начинает новый замах. За его спиной Застрельщик спокойно выбирает цель.',
  },
] as const;

export function getHeroTrial(levelId: number) {
  return HERO_TRIALS.find(trial => trial.levelId === levelId);
}

export const TRIAL_LEVELS: LevelDef[] = [
  {
    id: HERO_TRIALS[0].levelId, biome: 'ruins', xpReward: 0, essenceReward: 0, objectives: [],
    enemies: [{
      name: duelist, charKind: 'thug', color: 0xbc5055, x: 470, y: 190, width: 108, height: 108,
      hp: 212, atk: 36, def: 8, cdSec: 2.2, characterClass: 'warrior', attackType: 'melee',
      parryCloseShots: true,
      skill: {
        id: 'storm_pull', type: 'attack', targetType: 'enemy', value: 30, cooldown: 6, initialCooldown: 3,
        windup: { seconds: 2.8, radius: 115, displacement: -220 },
      },
      preview: {
        roleLabel: 'Парирует стрелы',
        summary: 'Вблизи получает на 90% меньше урона от стрел. «Омут» притягивает Лиру.',
        focusHint: 'Дай Лире приказ «Держать дистанцию» и стреляй сразу после отхода.',
      },
    }],
    defeatHint: 'Когда Дуэлянт подходит, отойди и стреляй с расстояния. В скрипте добавь «Держать дистанцию».',
    victoryHint: 'Лира нашла на развалинах тетиву, которая не звенит после выстрела.',
  },
  {
    id: HERO_TRIALS[1].levelId, biome: 'glacier', xpReward: 0, essenceReward: 0, objectives: [],
    enemies: [
      {
        name: sentry, charKind: 'frost_reaver', color: 0x7577cd, x: 303, y: 136, width: 110, height: 110,
        hp: 99, atk: 14, def: 6, cdSec: 1.8, characterClass: 'warrior', attackType: 'melee',
        skill: {
          id: 'trial_sweep', type: 'attack', targetType: 'enemy', value: 20, cooldown: 0, initialCooldown: 0.3,
          windup: { seconds: 2.5, radius: 146, centeredOnCaster: true },
        },
        preview: {
          roleLabel: 'Круговой удар',
          summary: text('level.enemyPreview.circleGuard.summary'),
          focusHint: 'Страж бьёт слабо. Эйтан может принять удар на щит и ответить.',
        },
      },
      {
        name: marksman, charKind: 'frost_archer', color: 0x60b2cf, x: 551, y: 268, width: 100, height: 100,
        hp: 100, atk: 67, def: 5, cdSec: 1.6, characterClass: 'archer', attackType: 'ranged',
        damageAffinity: { vulnerableTo: 'melee', multiplier: 2 },
        preview: {
          roleLabel: 'Бронебойные стрелы',
          summary: 'Стреляет издалека, вблизи получает двойной урон.',
          focusHint: 'Пройди мимо Стража и атакуй Застрельщика первым.',
        },
      },
    ],
    defeatHint: 'Сосредоточь удары на Застрельщике. После его гибели Эйтан выдержит удары Стража и в круге.',
    victoryHint: 'Эйтан снял с древка знамени знак дозора и закрепил его на щите.',
  },
];
