---
priority: P1
epic: core-loop-2
tags: [ui, editor, gameplay, tech-debt]
size: M
status: done
---

# plain-russian-copy-audit — вычитка игры на понятный русский язык

Активный скоуп: Sprint 78.

## Проблема

Сигнал [F-4](../../feedback-log.md) снова усилен в
[PT 2026-06-29 owner](../../playtests/2026-06-29-owner-pm-followup.md) #2:
даже после Text/Copy domain registry в игре остаются слова и формулировки,
которые не помогают не-геймеру. Примеры: `Ростер`, необъясненные нерусские или
геймерские слова, грамматические ошибки и подозрительные формы термина
`Лекарь`.

[text-copy-domain-registry](../reference/text-copy-domain-registry.md) уже дал
технический контракт (`src/content/texts.ts`, `lint:texts`,
`domain:text-copy-report`). Теперь нужен редакторский pass по всем
player-facing strings, а не новая архитектура.

## Гипотеза и success-метрика

Верим, что единый plain-Russian audit снизит входное трение до редактора и
уменьшит ощущение "я попал в техническую игру для своих".

Проверим:

- на title/map/prep/battle/editor/post-battle/workshop нет `Ростер` и других
  необъясненных англицизмов/геймерских слов;
- игровые термины употребляются консистентно: `отряд`/`герой`/`рекрут`,
  `прием`, `здоровье`, `урон`, `защита`, `восстановление`;
- формы `Лекарь` проверены отдельно: нет ошибочного `Лёкарь`/`лёкарь` и
  странных падежных форм в диалогах;
- `domain:text-copy-report` triaged: найденные active-looking strings либо
  перенесены/исправлены, либо имеют owner note как dev/debug/deprecated;
- E2E не ломаются от редакторских замен там, где смысл теста не в точной фразе.

## Решение

### 1. Инвентаризация через Text/Copy tools

Запустить:

- `npm run domain:text-copy-report` как широкий inventory;
- `npm run lint:texts` как enforce gate;
- targeted search по `Ростер`, `roster`, `v3`, `arbitration`, `skill`, `скилл`,
  raw ids/status names and suspicious `ё` forms around `лекар`.

Результат не должен быть просто "перенести строки": нужно отредактировать
термины для игрока.

### 2. Терминологический словарь для RU-среза

Предлагаемые replacements:

- `Ростер` -> `Отряд` or `Герои` depending on surface.
- `Рекрут` allowed only where это найм; otherwise `новый герой`.
- `Скилл`/`skill` -> `прием`.
- `КД`/`CD` -> `восстановление`.
- `arbitration`, `v3`, raw ids -> скрыть from normal player UI.
- `uncommon` -> `Необычный`; English rarity terms are not player-facing.

Если слово остается, рядом должен быть контекст, понятный не-геймеру.

### 3. Редакторский pass по player path

Проверить минимум:

1. title and continue/new-game hints;
2. world map node labels/hints;
3. arena prep and enemy cards;
4. script editor, analyzer warnings, quick-fixes and flow reasons;
5. battle hints, combat log, status names;
6. post-battle reward slides;
7. Workshop tabs, hero header, equipment, recruits.

## Feel Contract

**Intended feel.** Игра говорит с игроком простым русским языком: термины
помогают понять действие сейчас, а не демонстрируют внутреннюю модель кода или
жанровый жаргон.

**Anti-goals.**

- Не обеднять характерные реплики персонажей до сухого tutorial-copy.
- Не заменять все RPG-слова на длинные объяснения в компактных местах.
- Не оставлять `Ростер` как player-facing термин без отдельного решения.
- Не считать зеленый `lint:texts` доказательством полной редакторской вычитки.

**Tuning surface.**

- Словарь RU-терминов.
- Длина подсказок на компактных surfaces.
- Tooltip/help copy for terms that stay.
- Allowlist/comment policy for dev/debug/deprecated strings.

**Feel regression scenarios.**

- Новичок открывает Мастерскую и понимает, что слева список героев/отряд, а не
  "ростер".
- Analyzer warning explains failed rule without `arbitration`, ids or English.
- Reward slide names rarity and item fit in Russian.
- Dialogue lines with `Лекарь` read grammatically and do not contain typo with
  `ё` in the root.

**Playtest brief.** Попросить игрока вслух объяснить три слова: где его отряд,
что делает прием, и что значит текущая подсказка редактора. Если он спрашивает
"что такое roster/skill/arbitration", audit не завершен.

## Реализация

- `src/content/texts.ts`: primary editing surface.
- `scripts/domain-text-copy-report.mjs` output: triage before edits.
- `src/core/hotkeys.ts` and display adapters: only if copy still leaks through
  fallback strings.
- Existing E2E: replace exact phrase assertions with `data-text-id`/semantic
  selectors where phrase is not the tested contract.
- No new i18n architecture in this slice.

## Тест-кейсы

- [ ] `npm run domain:text-copy-report` triaged; no unowned active player-facing
      strings remain in report.
- [ ] `npm run lint:texts` stays green.
- [ ] Search for `Ростер`/`roster` finds no normal player-facing runtime copy.
- [ ] Search around `лекар` confirms no typo with `ё` in the root and no awkward
      dialogue form on the player path.
- [ ] Manual smoke through title -> map -> prep -> battle -> editor ->
      post-battle -> Workshop finds no unexplained English/internal terms.

## Открытые вопросы

- Final replacement for `Ростер`: `Отряд` is better in most player-facing
  places, but `Герои` may be clearer for the Workshop left rail.
- Whether to preserve `Рекруты` as a tab name or rename to `Найм героев` before
  RU external validation.

## Исход

Delivered in Sprint 78.

- Fresh L1 hotkey copy no longer shows the full hero/skill/speed legend before
  the player understands the first order.
- Workshop roster-facing copy now uses `Отряд` / `новый герой` wording instead
  of player-facing `Ростер`.
- Editor arbitration note no longer exposes `v3` in visible copy.
- New onboarding copy uses `приказ`, `приоритет`, `Лекарь`, `Громила`,
  `Лечение`, `приём` and avoids raw ids on the onboarding path.

Verification:

- `hotkeys.test.ts` protects the new manual-lite first hint.
- Targeted search was run for `Ростер`, `roster`, `v3`, `arbitration`, `skill`,
  `скилл` and suspicious `лекар` forms; remaining matches are code/text ids,
  test fixtures or explained Russian player labels.
- `domain:text-copy-report` and `lint:texts` remain part of Sprint 78 gate.
