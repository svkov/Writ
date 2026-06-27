---
priority: P1
epic: core-loop-2
tags: [ui, post-battle, progression]
size: L
status: ready
---

# post-battle-reward-slideshow — победа как серия наградных слайдов

## Проблема

Сигналы [F-3](../../feedback-log.md), [F-43](../../feedback-log.md), [F-54](../../feedback-log.md), [F-90](../../feedback-log.md) и [PT 2026-06-27 lorwok](../../playtests/2026-06-27-lorwok.md) #2/#7 + [PT 2026-06-28 owner](../../playtests/2026-06-28-owner-post-sprints58-60.md) #2/#6: после победы игрок не всегда понимает, какие именно награды пришли, кто получил опыт, кто повысил уровень, какой предмет выпал и кому он подходит.

Текущий post-battle summary уже лучше старых вкладок, но свежий плейтест показывает новый уровень ожидания: победа должна быть читаемой мини-церемонией, а не плотным экраном результата. Особенно важно показать рост всей пати с графикой героев и предмет как отдельный трофейный момент.

## Гипотеза и success-метрика

Верим, что post-battle flow из нескольких коротких слайдов усилит payoff и быстрее вернёт игрока в петлю `победа -> понял награду -> усилил билд -> следующий бой`.

Проверим:

- игрок без подсказок называет, кто получил XP/level up и какой предмет получен;
- игрок успевает глазами заметить рост XP/level-up до перехода к следующему слайду;
- трофей не воспринимается как "надо выбрать непонятно что", если выбора нет;
- на трофее видно, для какого класса/роли он подходит;
- главный CTA после последнего слайда ведёт к правильному следующему шагу: Мастерская, следующий бой или повтор;
- Space/Enter не пропускает критичную награду до того, как игрок увидел слайд.

## Решение

### Слайд 1: рост пати

Показывает каждого героя партии не только именем, но и портретом/боевым силуэтом:

- текущий уровень;
- полученный XP;
- анимированная полоска опыта;
- level up как отдельный визуальный акцент;
- новые очки навыков/открытые возможности компактно рядом с героем.

Если герой не получил XP, он всё равно остаётся в списке, но без сильного акцента. Цель — игрок видит рост всей пати как результат боя.

### Слайд 2: полученные предметы

Трофеи показываются как auto-grant payoff:

- "Получен предмет", редкость, иконка/карточка;
- статы и эффект;
- класс/роль, кому подходит трофей;
- если предметов несколько — список полученных, но без fake-choice;
- если нужен настоящий выбор из нескольких трофеев, он должен быть явно отличим от обычного получения и иметь понятную причину выбора.

MVP-политика: одиночный трофей не требует выбора. Он сразу получен и показан отдельным слайдом.

### Слайд 3: итоги уровня и следующий шаг

Показывает:

- победа/поражение;
- выполненные задачи;
- короткая статистика уровня, без длинной таблицы;
- следующий рекомендуемый шаг;
- secondary entry к подробной статистике.

CTA выбирается по actionable-состоянию:

- есть очки навыков, предметы или новый рекрут -> `В мастерскую`;
- всё применено или нечего улучшать -> `Следующий бой`;
- поражение -> `Попробовать снова` + hint, где усилиться.

## Реализация

- `src/core/postBattleRewards.ts` / reward summary contract — расширить view-model так, чтобы UI получал данные для XP slide, trophy slide and next-step slide без пересчёта в DOM.
- `src/ui/postBattleOverlay.ts` — заменить единый summary layout на slide flow с явными состояниями.
- `src/ui/lootScreen.ts` — сохранить только если он станет renderer-ом trophy slide; не держать второй путь выбора трофеев.
- Character renderer / existing portrait helpers — переиспользовать графику героев, не заводить отдельные текстовые аватары.
- `src/tests/e2e/post-battle-summary.spec.ts` — обновить golden path под слайды.

## Архитектурный план

- **Затронутые системы:** Rewards/Post-Battle
  (`src/core/postBattleRewards.ts`, existing `RewardSummaryViewModel`),
  Combat Runtime input contract (`src/core/battleSummary.ts` только как
  read-only source через reward pipeline), Progression/Profile consumers
  (`roster` application result уже учтён в reward summary), post-battle
  presentation (`src/ui/postBattleOverlay.ts`, `src/ui/lootScreen.ts` only as
  trophy-slide renderer if reused), Graphics / Visual Assets
  (`src/render/visualCatalog.ts`, `src/ui/heroPortraits.ts` or existing battle
  silhouette path), Text/Copy registry for new player-facing copy, E2E
  `post-battle-summary` coverage.
- **Границы:** slideshow is a presentation state machine over the existing
  `RewardSummaryViewModel`. UI may group facts into slides and hold local
  `currentSlide/seenCriticalSlides` state, but must not recalculate XP,
  essence, objective rewards, loot auto-grant/choice, level-up, unlocks,
  loss-streak next step, workshop actionable state or defeat zero-reward state.
  `BattleSummary` remains Combat-owned input; reward facts remain
  Rewards/Post-Battle; profile mutation remains Progression/Profile. The
  slideshow must support victory, defeat, replay entrypoint and endless/story
  compatibility without introducing a second result route.
- **Новые/общие модули:** prefer extending `RewardSummaryViewModel` with
  presentation-ready grouped fields only if existing data is insufficient:
  `partyGrowth[]`, `trophies`, `objectives`, `nextStep`, `statsSummary`.
  If the slide model becomes non-trivial, add one pure builder near
  `postBattleRewards.ts`, for example `buildPostBattleSlides(summaryVm)`, but
  it must accept the reward view-model and return render models only. No
  `rewardSlideshowEngine`, no new reward application path, no workshop-specific
  reward helper. Hero visuals come from existing portrait/silhouette/visual
  catalog helpers, not a local text-avatar map.
- **Последовательность:** first add/adjust pure reward view-model tests that
  prove the current summary contains all facts required by the three slides.
  Then add the slide presentation model/state in `postBattleOverlay` without
  changing reward math. Then render slide 1 growth, slide 2 trophy/choice,
  slide 3 objectives/summary/next step. Then wire keyboard handling so
  `Space`/`Enter` advances only after the current critical slide is visible and
  cannot close before XP/trophy slides are acknowledged. Finish with defeat and
  no-loot compatibility, E2E order checks and docs updates.
- **Параллелить можно:** visual polish for hero portraits/trophy cards can run
  after the slide data contract is fixed. Keyboard/slide-state work and reward
  view-model changes must be sequential because they share
  `postBattleOverlay.ts` and E2E expectations. Do not run in parallel with
  `rewards-postbattle-view-model`, result/replay orchestration, or
  `levelManager` cleanup slices touching the same result flow.
- **Нельзя делать:** do not change XP amounts, essence amounts, loot tables,
  reward selection policy, unlock rules, save schema, replay schema, enemy or
  level balance. Do not make `lootScreen` a second mandatory screen. Do not
  read raw roster/level/combat state from DOM code to fill slides. Do not add
  new localStorage flags for slideshow completion unless a separate product
  decision introduces "skip after first view"; per-run slide state is enough
  for this scope.
- **Документация:** if dev adds a new `src/core/*Slides*` or visual helper
  module, update `docs/ARCHITECTURE.md`. After implementation, move this doc to
  `docs/design/reference/` with `status: done` and an `Исход:` section.
  `decision-log.md` does not need a new entry for this slice: existing
  Rewards/Post-Battle and Domain Map invariants already state that UI consumes
  reward view-models and does not own reward facts.
- **Архитектурные тесты/guardrails:** unit/contract tests must cover slide model
  generation from `RewardSummaryViewModel`: victory with party XP/level-up,
  victory with single auto-granted loot, victory with real loot choice,
  no-loot victory, defeat zero rewards and next-step CTA. E2E must assert the
  order `growth -> trophy/choice if present -> summary`, that
  `Space`/`Enter` advances rather than closes before critical slides, and that
  the final CTA still follows existing next-step policy. Existing
  `postBattleRewards.test.ts`, `battleSummary.test.ts`,
  `post-battle-summary.spec.ts`, loot-choice paths and replay/result smoke must
  stay green.

## Тест-кейсы

- [ ] После победы первым показывается слайд XP всей пати с портретами/силуэтами героев.
- [ ] XP полоски анимируются от старого значения к новому достаточно медленно, чтобы рост и level up были заметны.
- [ ] Одиночный трофей сразу показывается как полученный предмет, без выбора.
- [ ] На карточке трофея указано, какому классу/роли он подходит.
- [ ] Итоговый слайд показывает задачи уровня, короткую статистику и primary CTA.
- [ ] Подробная статистика доступна вторично и не конкурирует с reward slides.
- [ ] Space/Enter не закрывает flow до просмотра критичных reward slides.

## Открытые вопросы

- Нужен ли игроку skip-all после первого просмотра или лучше только пошаговое подтверждение?
- Как показывать несколько предметов: один слайд со списком или отдельные мини-карточки внутри trophy slide?
