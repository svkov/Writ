export const TEXTS = {
  'title.hero.archer.name': 'Лира',
  'title.hero.archer.line': 'точный фокус',
  'title.hero.healer.name': 'Фрея',
  'title.hero.healer.line': 'лечит по правилу',
  'title.hero.paladin.name': 'Эйтан',
  'title.hero.paladin.line': 'держит строй',
  'title.eyebrow': 'AUTOMATION TACTICS RPG',
  'title.logo': 'WRIT',
  'title.oneLiner': 'Пиши своей пати приказы боя, а потом смотри, как она побеждает за тебя.',
  'title.subline': 'Сначала проживи цену ручного боя. Потом преврати её в работающий скрипт.',
  'title.action.continue.label': 'Продолжить',
  'title.action.continue.hint': 'Вернуться на карту мира и текущему ростеру.',
  'title.action.new.label': 'Новая игра',
  'title.action.new.hint': 'Сбросить профиль и начать путь заново.',
  'title.action.sandbox.label': 'Тест-стенд',
  'title.action.sandbox.hint': 'Быстрый бой без прогрессии, чтобы проверить идеи.',
  'worldmap.chapter.1.title': 'ГЛАВА 1 — Разрушенный тракт',
  'worldmap.chapter.2.title': 'ГЛАВА 2 — Пепел и болота',
  'worldmap.subtitle': 'Выбери миссию',
  'worldmap.action.workshop': '🔨 Мастерская',
  'worldmap.action.sandbox': '🧪 Тест-стенд',
  'worldmap.detail.empty': 'Нажми на миссию\nчтобы увидеть детали',
  'worldmap.optional.farm': 'Необязательная тренировка: основной путь к Крепости и Командиру её не требует.',
  'worldmap.optional.side': 'Необязательная ветка: основной путь не блокируется этим квестом.',
  'worldmap.nextMission': 'СЛЕДУЮЩАЯ МИССИЯ',
  'worldmap.enemiesLabel': 'ПРОТИВНИКИ',
  'worldmap.action.start': 'НАЧАТЬ',
} as const;

export type TextId = keyof typeof TEXTS;

const TEXT_FORMATTERS = {
  'worldmap.locked.complete': ({ missionName }: { missionName: string }) =>
    `Для разблокировки пройди «${missionName}»`,
} as const;

type TextFormatId = keyof typeof TEXT_FORMATTERS;

type TextFormatParams<TId extends TextFormatId> = Parameters<(typeof TEXT_FORMATTERS)[TId]>[0];

export function text(id: TextId): string {
  return TEXTS[id];
}

export function textf<TId extends TextFormatId>(id: TId, params: TextFormatParams<TId>): string {
  const formatter = TEXT_FORMATTERS[id] as (value: TextFormatParams<TId>) => string;
  return formatter(params);
}

export function setText(element: HTMLElement, id: TextId): void {
  element.textContent = text(id);
  element.dataset.textId = id;
}

export function setTextf<TId extends TextFormatId>(
  element: HTMLElement,
  id: TId,
  params: TextFormatParams<TId>,
): void {
  element.textContent = textf(id, params);
  element.dataset.textId = id;
}
