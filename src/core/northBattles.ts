import type { AttackType, BossPhaseDef, SkillComponent } from './components';
import { buildEncounterViewModel } from './enemyViewModel';
import type { EnemyConfig, LevelDef } from './levelManager';
import type { WorldNode } from './worldMapCatalog';

type Skill = NonNullable<EnemyConfig['skill']>;
type Windup = NonNullable<SkillComponent['windup']>;
type Biome = LevelDef['biome'];

function wave(
  id: string,
  value: number,
  radius: number,
  seconds: number,
  cooldown: number,
  extra: Partial<Windup> = {},
  status?: Skill['appliesStatus'],
): Skill {
  return {
    id,
    value,
    type: 'attack',
    cooldown,
    initialCooldown: 1.2,
    targetType: 'enemy',
    tags: ['aoe'],
    windup: { seconds, radius, ...extra },
    appliesStatus: status,
  };
}

function fighter(
  charKind: string,
  name: string,
  attackType: AttackType,
  hp: number,
  atk: number,
  def: number,
  roleLabel: string,
  summary: string,
  focusHint: string,
  extra: Partial<EnemyConfig> = {},
): EnemyConfig {
  const melee = attackType === 'melee',
    ranged = attackType === 'ranged';
  return {
    charKind,
    name,
    attackType,
    hp,
    atk,
    def,
    x: 0,
    y: 0,
    width: 100,
    height: 100,
    characterClass: melee ? 'warrior' : ranged ? 'archer' : 'mage',
    cdSec: ranged ? 1.35 : 1.65,
    color: melee ? 0xb83f36 : ranged ? 0xdb9040 : 0x9183eb,
    damageAffinity: { vulnerableTo: melee ? 'magic' : ranged ? 'melee' : 'ranged', multiplier: 1.55 },
    preview: { roleLabel, summary, focusHint },
    ...extra,
  };
}

function phase(
  thresholdHpRatio: number,
  label: string,
  vulnerableTo: AttackType,
  skill: Skill,
  extra: Partial<BossPhaseDef> = {},
): BossPhaseDef {
  return {
    thresholdHpRatio,
    label,
    vulnerableTo,
    skill,
    attackType: 'magic',
    vulnerabilityMultiplier: 1.8,
    fallbackMultiplier: 0.88,
    ...extra,
  };
}

function boss(
  kind: string,
  name: string,
  hp: number,
  atk: number,
  phases: BossPhaseDef[],
  summary: string,
  hint: string,
) {
  const first = phases[0];
  return fighter(kind, name, first.attackType, hp, atk, 18, 'Босс', summary, hint, {
    height: 112,
    width: 112,
    bossPhases: phases,
    skill: { ...first.skill, initialCooldown: 0.9 },
    damageAffinity: {
      vulnerableTo: first.vulnerableTo,
      multiplier: first.vulnerabilityMultiplier,
      fallbackMultiplier: first.fallbackMultiplier,
    },
    aiCard: { rank: 'boss', tactics: [summary], weaknesses: [hint] },
  });
}

function strength(enemy: EnemyConfig, factor: number): EnemyConfig {
  return { ...enemy, hp: Math.round(enemy.hp * factor), atk: Math.round(enemy.atk * factor) };
}

const fire = { type: 'burn' as const, power: 12, duration: 4 };
const roots = wave(
  'amber_roots',
  142,
  168,
  3.4,
  4,
  { displacement: -140 },
  { type: 'weakened', duration: 4 },
);
const hammer = wave('breach', 188, 151, 3.4, 3.2, { centeredOnCaster: true, staggerOnMiss: 2 });
const hail = wave('shards', 124, 152, 3.3, 3.6, {}, { type: 'stun', duration: 1.6 });
const blast = wave('thunderhead', 147, 177, 3.6, 4.3, { displacement: 150 });
const ash = wave('ash_fall', 156, 164, 3.5, 4.2, {}, fire);

const warden = fighter(
  'iron_guard',
  'Гвардеец',
  'melee',
  960,
  58,
  24,
  'Молот',
  'Бьёт по кругу вокруг себя. Промах оглушит его на две секунды.',
  'Отойди от молота и ударь магией.',
  { skill: hammer, parryCloseShots: true },
);
const hunter = fighter(
  'iron_archer',
  'Арбалетчик',
  'ranged',
  620,
  69,
  13,
  'Дальний бой',
  'Быстро стреляет в одну цель.',
  'Отправь бойца ближнего боя в тыл.',
);
const bomber = fighter(
  'powder_mage',
  'Поджигатель',
  'magic',
  1180,
  51,
  14,
  'Поджог',
  'Обстреливает группу и поджигает на четыре секунды.',
  'Разведи бойцов. Стрелки быстрее убьют Поджигателя.',
  { skill: ash },
);
const cantor = fighter(
  'banner_mage',
  'Полковой лекарь',
  'magic',
  780,
  38,
  13,
  'Лечение',
  'Лечит самого израненного союзника раз в четыре секунды.',
  'Убери его первым.',
  { characterClass: 'support', heal: { value: 0.16, cooldown: 4 } },
);
const bone = fighter(
  'skeleton',
  'Костяной страж',
  'melee',
  430,
  42,
  14,
  'Страж гробницы',
  'Поднимает клинок перед круговым ударом. Если не заденет никого, на две секунды застынет.',
  'Выведи бойцов из круга, затем вернись в ближний бой.',
  { skill: wave('bone_sweep', 104, 152, 3.4, 3.5, { centeredOnCaster: true, staggerOnMiss: 2 }) },
);
const skull = fighter(
  'skeleton_archer',
  'Костяной стрелок',
  'ranged',
  320,
  49,
  8,
  'Стрелок гробницы',
  'Бьёт из укрытия за спиной стража.',
  'Зайди за спину стражу и разбери стрелка первым.',
);

const veir = boss(
  'veir',
  'Верден Вейр',
  1480,
  50,
  [
    phase(
      1,
      'Королевская сталь',
      'magic',
      wave('usurper', 138, 158, 3.7, 3.2, { centeredOnCaster: true, staggerOnMiss: 2 }),
      { attackType: 'melee' },
    ),
    phase(0.52, 'Последний приказ', 'ranged', wave('iron_rain', 142, 154, 3.1, 3.5, {}, fire), {
      grantStatuses: [{ type: 'shield', power: 110, duration: 10 }],
    }),
  ],
  'Бьёт вокруг себя. Потеряв половину здоровья, закрывается щитом и вызывает огненный дождь.',
  'Дай Вейру промахнуться. Побереги прерывание для дождя и атакуй издалека.',
);

const amber = fighter(
  'sap_mage',
  'Смолокур',
  'magic',
  1250,
  56,
  14,
  'Корни',
  'Тянет бойцов к себе и ослабляет их удары.',
  'Не подпускай его к лекарю. Атакуй стрелами.',
  { skill: roots },
);
const thorn = fighter(
  'briar_archer',
  'Шиповник',
  'ranged',
  735,
  66,
  17,
  'Яд',
  'Стрелы отравляют на четыре секунды.',
  'Яд проходит сквозь щиты. Зайди стрелку в тыл.',
  { statusSkill: { type: 'poison', power: 9, duration: 4, cooldown: 5.2 } },
);
const giant = fighter(
  'cinder_guard',
  'Плавильщик',
  'melee',
  1420,
  76,
  25,
  'Раскалённая броня',
  'Начинает со щитом. Размахивается для удара с отбрасыванием.',
  'Выйди из круга. После промаха он оглушён.',
  {
    skill: wave('forge_slam', 198, 180, 3.4, 3.3, {
      centeredOnCaster: true,
      displacement: 190,
      staggerOnMiss: 2,
    }),
    startStatuses: [{ type: 'shield', duration: 15, power: 165 }],
  },
);
const glass = fighter(
  'mirror',
  'Ледяное зеркало',
  'magic',
  1230,
  57,
  14,
  'Заморозка',
  'Осколки оглушают всех в круге. Питает заклинания Зеркальницы.',
  'В бою с Зеркальницей разбей зеркало первым.',
  { skill: hail },
);
const ice = fighter(
  'white_hunter',
  'Снежный ловчий',
  'ranged',
  890,
  72,
  14,
  'Охота',
  'Помечает жертву, усиливая урон по ней.',
  'Вымани первый выстрел на рыцаря и атакуй вблизи.',
  { statusSkill: { type: 'marked', duration: 4, cooldown: 5 } },
);
const cloud = fighter(
  'squall_mage',
  'Громовержец',
  'magic',
  1370,
  61,
  14,
  'Гроза',
  'Раскидывает отряд ударной волной.',
  'Выведи лекаря из круга до разряда.',
  { skill: blast },
);
const beacon = fighter(
  'storm_chime',
  'Громовой колокол',
  'magic',
  950,
  48,
  14,
  'Проводник',
  'Дублирует удар Гласа бури или Арката по всему отряду, даже за пределами круга.',
  'Уничтожь колокол до конца замаха босса.',
  { skill: { ...blast, initialCooldown: 0.4 } },
);

const sap = wave('sap', 181, 190, 3.2, 3.5, { restorePerHit: 250 });
const eruption = wave('eruption', 266, 218, 3.2, 3.1, { displacement: 145, staggerOnMiss: 3 }, fire);
const lattice = wave('glass_prison', 175, 179, 3.1, 3.7, {}, { type: 'stun', duration: 2 });
const link = { allyCharId: 'storm_chime', power: 197, warning: 'Колокол ударит по всем' };
const tempest = wave('squall', 219, 180, 3.4, 3.4, { echo: link, displacement: -187 });
const frostBond = { allyCharId: 'mirror', seconds: 2 };
const crowns = [
  boss(
    'amber_keeper',
    'Корнеплёт',
    3300,
    73,
    [
      phase(1, 'Живица', 'ranged', sap),
      phase(
        0.55,
        'Сплетение',
        'magic',
        { ...sap, windup: { ...sap.windup!, displacement: -200, radius: 224 } },
        { grantStatuses: [{ type: 'regeneration', duration: 8, power: 6 }] },
      ),
    ],
    'Похищает по 250 здоровья за каждого раненого в круге. Во второй фазе стягивает отряд к корням.',
    'Сначала убей лекаря. Уходи из круга всем отрядом, иначе Корнеплёт залечит раны.',
  ),
  boss(
    'sulfur_guard',
    'Шлаковый великан',
    3650,
    85,
    [
      phase(
        1,
        'Каменная поступь',
        'magic',
        { ...eruption, windup: { ...eruption.windup!, centeredOnCaster: true } },
        { attackType: 'melee' },
      ),
      phase(0.52, 'Лопнувший свод', 'ranged', eruption, {
        grantStatuses: [{ type: 'shield', power: 245, duration: 10 }],
      }),
    ],
    'Сначала бьёт вокруг себя. На половине здоровья обрушивает свод над бойцами. Промах оглушит великана на три секунды.',
    'Дай удару пройти мимо. Пока великан без сил, сосредоточь огонь на нём.',
  ),
  boss(
    'pale_queen',
    'Зеркальница',
    3400,
    75,
    [
      phase(1, 'Белый полдень', 'melee', lattice),
      phase(0.7, 'Первый отблеск', 'ranged', hail, { freezeLink: frostBond }),
      phase(0.34, 'Последний отблеск', 'magic', lattice, { freezeLink: frostBond }),
    ],
    'При 70% и 34% здоровья замораживает отряд на две секунды. Если зеркало разбито, замерзает сама.',
    'Разбей Ледяное зеркало до первой смены фазы. Отложи массовые атаки.',
  ),
  boss(
    'storm_voice',
    'Глас бури',
    3560,
    79,
    [
      phase(1, 'Отлив', 'ranged', tempest),
      phase(0.47, 'Прилив', 'melee', {
        ...tempest,
        windup: { ...tempest.windup!, displacement: 224, seconds: 3 },
      }),
    ],
    'Притягивает, затем отбрасывает. Пока цел колокол, вторая волна накрывает весь отряд.',
    'Сначала разбей Громовой колокол. Если не успеваешь, прерви «Штормовой вал».',
  ),
];
const dragon = boss(
  'dragon',
  'Аркат',
  7300,
  92,
  [
    phase(1, 'Гром', 'ranged', wave('dragon_roar', 232, 200, 3.3, 3, { echo: { ...link, power: 232 } })),
    phase(0.77, 'Голод', 'magic', {
      ...sap,
      value: 230,
      windup: { ...sap.windup!, restorePerHit: 315, radius: 210 },
    }),
    phase(0.52, 'Иней', 'melee', lattice, { grantStatuses: [{ type: 'shield', duration: 9, power: 385 }] }),
    phase(0.28, 'Пламя', 'ranged', wave('dragon_breath', 322, 228, 3.2, 2.6, { staggerOnMiss: 2 }, fire)),
  ],
  'Рёв повторяет колокол. Затем Аркат крадёт здоровье, прикрывается льдом и выдыхает пламя.',
  'Разбей колокол. Разводи бойцов перед кражей здоровья. Если огонь никого не заденет, дракон на две секунды оглушён.',
);
dragon.height = 144;
dragon.width = 148;

function battle(
  levelId: number,
  id: string,
  name: string,
  biome: Biome,
  squad: EnemyConfig[],
  first: EnemyConfig,
  hint?: string,
  repeatable = false,
) {
  const commander = squad.find((enemy) => enemy.aiCard?.rank === 'boss');
  const formation = [
    [324, 110],
    [555, 117],
    [330, 302],
    [556, 307],
  ];
  const enemies = squad.map((enemy, i) => {
    const place = squad.length === 2 ? i * 3 : squad.length === 3 && i > 0 ? 4 - i : i;
    const [x, y] = formation[place];
    if (enemy === dragon) return { ...enemy, x: 398, y: 82 };
    return { ...enemy, x, y };
  });
  const siege = levelId >= 24 && levelId <= 28;
  const level: LevelDef = {
    id: levelId,
    biome,
    enemies,
    defeatHint: hint ?? commander?.preview?.focusHint ?? first.preview!.focusHint!,
    xpReward: commander ? 1160 : repeatable ? 420 : siege ? 560 : 800,
    essenceReward: commander ? 135 : repeatable ? 45 : siege ? 56 : 82,
    objectives: [
      {
        id: 'first_kill',
        description: 'Первая цель — ' + first.name,
        criterion: { type: 'first_enemy_kill', enemyName: first.name },
        reward: { essence: 14, xpBonus: 75 },
      },
      {
        id: 'no_losses',
        description: 'Никто из союзников не погиб',
        criterion: { type: 'no_ally_deaths' },
        reward: { essence: 12, xpBonus: 70 },
      },
    ],
  };
  const node: WorldNode = {
    id,
    levelId,
    name,
    type: commander ? 'boss' : repeatable ? 'farm' : 'story',
    repeatable,
    enemies: buildEncounterViewModel(enemies).summary,
    col: 0,
    row: 0,
    unlockCondition: { type: 'always' },
  };
  return { level, node };
}

const battles = [
  battle(21, 'chase1', 'Следы у причала', 'swamp', [warden, hunter, bomber], hunter),
  battle(22, 'chase2', 'Перехваченный обоз', 'dark_forest', [warden, cantor, hunter, bomber], cantor),
  battle(
    23,
    'chase3',
    'Арьергард Вейра',
    'ruins',
    [giant, bomber, warden, hunter],
    hunter,
    'После смерти стрелка выведи отряд из-под молотов. Прерывание сбереги для огня.',
  ),
  battle(
    24,
    'gate1',
    'Западный пролом',
    'fortress',
    [strength(warden, 0.53), strength(hunter, 0.56)],
    hunter,
  ),
  battle(
    25,
    'gate2',
    'Восточная звонница',
    'fortress',
    [strength(warden, 0.61), strength(bomber, 0.48)],
    bomber,
  ),
  battle(
    26,
    'gate3',
    'Караул у решётки',
    'fortress',
    [strength(giant, 0.51), strength(cantor, 0.49), strength(hunter, 0.51)],
    cantor,
  ),
  battle(27, 'crypt', 'Стражи усыпальницы', 'cave', [bone, skull], skull),
  battle(28, 'veir', 'Двор Крома', 'fortress', [veir, strength(hunter, 0.5)], hunter),
  battle(29, 'engineer', 'Захваченная кузня', 'volcano', [giant, hunter, bomber], hunter, undefined, true),
  battle(
    30,
    'mage',
    'Затопленная обсерватория',
    'ruins',
    [bone, cloud, skull, glass],
    glass,
    undefined,
    true,
  ),
  battle(31, 'front1_1', 'Тропой смолокуров', 'dark_forest', [warden, amber, thorn], thorn),
  battle(32, 'front1_2', 'Под корнями', 'cave', [bone, cantor, amber, thorn], cantor),
  battle(33, 'front1_3', 'Дубовая засека', 'meadow', [giant, thorn, amber, hunter], hunter),
  battle(34, 'front1_4', 'Соляной брод', 'swamp', [warden, amber, bomber, cantor], cantor),
  battle(35, 'front1_5', 'Янтарное сердце', 'dark_forest', [crowns[0], thorn, amber, cantor], cantor),
  battle(36, 'front2_1', 'Угольная дорога', 'volcano', [giant, bomber, hunter], hunter),
  battle(37, 'front2_2', 'Обвал в штольне', 'cave', [giant, skull, bone, bomber], bomber),
  battle(38, 'front2_3', 'Воздушные мехи', 'fortress', [warden, cloud, giant, hunter], cloud),
  battle(39, 'front2_4', 'Кипящий ров', 'volcano', [giant, bomber, amber, cantor], cantor),
  battle(40, 'front2_5', 'Горнило', 'volcano', [crowns[1], bomber, giant, hunter], hunter),
  battle(41, 'front3_1', 'Застывший караван', 'frost', [warden, glass, ice], ice),
  battle(42, 'front3_2', 'Под толщей льда', 'glacier', [bone, glass, skull, ice], glass),
  battle(43, 'front3_3', 'Снежное эхо', 'glacier', [warden, cloud, glass, ice], ice),
  battle(44, 'front3_4', 'Галерея отражений', 'ice_palace', [giant, ice, glass, cantor], cantor),
  battle(45, 'front3_5', 'Озеро без дна', 'ice_palace', [crowns[2], glass, warden, ice], glass),
  battle(46, 'front4_1', 'Залив разбитых судов', 'swamp', [warden, cloud, hunter, ice], cloud),
  battle(47, 'front4_2', 'Мачтовый лес', 'dark_forest', [giant, amber, cloud, thorn], thorn),
  battle(48, 'front4_3', 'Звонница на скале', 'ruins', [warden, cloud, glass, hunter], glass),
  battle(49, 'front4_4', 'Грозовой мол', 'fortress', [giant, cloud, bomber, cantor], cantor),
  battle(50, 'front4_5', 'Под расколотым небом', 'ruins', [crowns[3], beacon, cloud, hunter], beacon),
  battle(51, 'dragon', 'Последний полёт Арката', 'volcano', [dragon, beacon, giant], beacon),
];

export const NORTH_LEVELS = battles.map(({ level }) => level);

export function northNode(id: string) {
  return battles.find(({ node }) => node.id === id)?.node;
}

export function northEnemies(id: string) {
  return battles.find(({ node }) => node.id === id)?.level.enemies.map((enemy) => enemy.charKind!) ?? [];
}
