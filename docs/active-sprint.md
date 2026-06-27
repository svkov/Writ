# Активный спринт

Архив выполненных фаз (со всеми чек-листами тест-кейсов) — [docs/completed-phases.md](completed-phases.md)
Бэклог — [docs/backlog.md](backlog.md)

---

## ⚑ Перед стартом сессии

Запуск, бутстрап из файлов и Definition of Done — в [`docs/agent-workflow.md`](agent-workflow.md#модель-запуска-один-спринт--одна-сессия). **Один спринт = одна сессия.**

Этот файл — рабочий стол: только **текущий спринт** + «Roadmap». Завершённый спринт уезжает в [`completed-phases.md`](completed-phases.md), его блок отсюда удаляется.

---

## Текущий спринт

Последний аудит — [codebase inventory 2026-06-27](audits/codebase-inventory/2026-06-27.md).
Sprint 54-57 Text/Copy package закрыт и переехал в
[completed-phases](completed-phases.md#sprint-54-57--textcopy-domain-registry).
Текущий пакет — follow-up после аудита: сначала code-fix planning, затем
последовательные dev-спринты.

## Codebase audit follow-up — planning

**Статус:** planning-only. Продуктовый код не менять, пока code-fix спринт не
получит отдельный worktree и dev/tech-lead запуск.

**Цель:** превратить findings аудита 2026-06-27 в безопасную очередь исправлений:
Text/Copy scope, storage E2E helpers, deprecated prep path и следующий узкий
`levelManager` slice. Docs closeout уже выполнен; этот раздел — рабочая доска
для следующей разработки.

### Planning tasks

- [x] **Docs closeout:** Sprint 54-57 удалён из текущего спринта, архивирован в
  `completed-phases`, а `text-copy-domain-registry` переведён в reference.
- [x] **Domain docs refresh:** `domain-inventory` и `domain-migration-roadmap`
  отделяют implemented baseline от remaining debt.
- [x] **Backlog refresh:** `text-registry-and-plain-language` помечен как
  superseded/delivered context, а не готовая dev-задача.
- [x] **Architecture refresh:** `ARCHITECTURE.md` отражает, что `lint:texts` уже
  enforce guardrail, а `domain:text-copy-report` остаётся inventory/report mode.
- [ ] **Code sprint handoff:** передать tech-lead один из спринтов ниже в
  отдельный worktree; не запускать несколько спринтов, если они трогают общие
  файлы.

### Sprint 58 — Text/Copy report scope and id leakage cleanup

**Цель:** закрыть разрыв между инвариантом Text/Copy и текущим enforce scope:
`lint:texts` уже зелёный, но `domain:text-copy-report` ещё находит active-looking
copy в поверхностях вне enforce list. Отдельный класс долга — technical runtime
ids как visible fallback: строка может приходить из `charId`/`skillId`/enum, а
не из hardcoded copy, и всё равно быть player-facing багом.

**Design-doc:** [text-copy-domain-registry](design/reference/text-copy-domain-registry.md) — `done`, follow-up from audit.

- [ ] **58.1: Report triage** — запустить `npm run domain:text-copy-report`,
  разбить найденные литералы на player-facing, dev/debug, deprecated/test и
  owner-noted exceptions.
- [ ] **58.2: Narrow owner notes** — для исключений добавить removal reason,
  owner и критерий перевода в registry; не расширять allowlist wildcard-ами.
- [ ] **58.3: Enforce scope expansion** — расширить `lint:texts` только на зоны,
  где triage доказал отсутствие шума.
- [ ] **58.4: Id leakage pass** — проверить visible fallbacks, где `charId`,
  `skillId`, status/enum ids или runtime ids попадают в `textContent`/labels.
  Seed-баг: `src/ui/uiManager.ts::renderActiveHeroIndicator(charId, entityId)`
  ищет имя через `partyMemberEls.get(entityId)`, а prep
  `fillPartyTabForPrep()` индексирует `partyMemberEls` по `card.charId`, поэтому
  fallback показывает `Активный герой archer` вместо `Лира`.
- [ ] **58.5: Display adapter contract** — завести или выбрать helper вроде
  `getCharacterDisplayName(charId)` / Text+Content adapter; `charId` допустим в
  `data-*`, saves, routing, tests and debug, но не как visible fallback.
- [ ] **58.6: Copy/id regression** — targeted E2E/semantic selector checks для
  затронутых title/world/prep/battle/result/workshop surfaces.

### Тест-кейсы Sprint 58

- [ ] `npm run domain:text-copy-report` выводит понятные categories и owner notes.
- [ ] `npm run lint:texts` остаётся зелёным после расширения scope.
- [ ] Новые player-facing строки не проходят мимо `src/content/texts.ts`.
- [ ] Prep/workshop skills screen показывает `Активный герой Лира`, а не
      `Активный герой archer`.
- [ ] Player-facing UI не использует `charId`, `skillId`, status/enum ids как
      fallback-текст; такие ids остаются только в `data-*`, storage, routing,
      tests или debug.
- [ ] `npm run lint:process`, `npm test`, `npm run build` зелёные; targeted E2E
      по изменённым surfaces зелёный на fresh Vite.

---

### Sprint 59 — Storage E2E helper migration

**Цель:** убрать второй owner storage literals из E2E и оставить raw
`localStorage` seeds только через registry-backed helpers/constants.

**Design-doc:** [persistence-registry](design/reference/persistence-registry.md) — `done`, follow-up from audit.

- [ ] **59.1: Seed inventory** — пройти `src/tests/e2e` и helpers по raw storage
  keys, сравнить с `domain:storage-report`.
- [ ] **59.2: Helper contract** — завести/расширить E2E helpers для profile,
  world map, script library, player settings, analytics/no-track и tooltip keys.
- [ ] **59.3: Legacy key cleanup** — обработать allowlisted
  `automate_rpg_world_v1`: удалить fixture или оставить narrow exception с
  owner/removal reason.
- [ ] **59.4: Reset/reload regression** — проверить New Game reset, corrupt save
  fallback и reload behavior без смены key names/payload schema.

### Тест-кейсы Sprint 59

- [ ] `npm run domain:storage-report` не показывает unknown production keys.
- [ ] E2E storage seeds используют registry constants/helpers.
- [ ] Legacy `automate_rpg_world_v1` либо удалён из тестов, либо документирован
      как временный E2E fixture.
- [ ] `npm test`, `npm run build`, targeted New Game/reset/reload E2E зелёные.

---

### Sprint 60 — Deprecated prep import guardrail

**Цель:** остановить рост deprecated `src/ui/preparationScreen.ts` как второй
behaviorful prep path и подготовить его removal/adaptation без потери E2E
coverage.

**Design-doc:** [prep-view-model](design/reference/prep-view-model.md) — `done`, follow-up from audit.

- [ ] **60.1: Direct import inventory** — зафиксировать все прямые imports
  `showPreparationScreen` / `preparationScreen.ts` из `src/tests` и runtime.
- [ ] **60.2: Guardrail/report** — добавить report или enforce-mode, который
  запрещает новые direct imports вне узкой allowlist.
- [ ] **60.3: Coverage migration plan** — для `target-priority-and-actions`,
  `rule-templates`, старых sprint specs определить замену: arena-prep E2E,
  nodeEditor/shared editor contract tests или pure analyzer tests.
- [ ] **60.4: First migration slice** — перенести один стабильный spec off
  deprecated prep и доказать, что coverage не просела.

### Тест-кейсы Sprint 60

- [ ] Новый direct import deprecated prep падает на guardrail/report check.
- [ ] Один migrated spec проходит через production arena-prep или shared
      contract path.
- [ ] `npm run lint:process`, targeted editor/prep E2E и `npm run build` зелёные.

---

### Sprint 61 — Level/session orchestration slice

**Цель:** начать следующий узкий `levelManager` cleanup только после 58-60:
выделить один owner-boundary, не делать broad refactor 1700+ строк.

**Design-doc:** [level-session-orchestration-split](design/backlog/level-session-orchestration-split.md) — `draft`, needs architect refresh before dev.

- [ ] **61.1: Pick one boundary** — выбрать только один slice: level catalog,
  replay/endless session payloads или progression/result orchestration.
- [ ] **61.2: Characterization first** — добавить regression/fixtures на текущее
  поведение выбранного boundary.
- [ ] **61.3: Thin extraction** — вынести минимальный pure module/adapter без
  изменения balance, rewards, world-map progression или save schema.
- [ ] **61.4: Docs sync** — обновить `ARCHITECTURE.md`, design-doc и при новом
  инварианте `decision-log.md`.

### Тест-кейсы Sprint 61

- [ ] Existing title -> world -> prep -> battle -> result flow не меняется.
- [ ] Replay/endless/sandbox smoke покрывают затронутый boundary, если он выбран.
- [ ] `npm test`, `npm run build`, `npm run lint:exports`, `npm run lint:process`
      зелёные; full E2E на fresh Vite, если меняются shell/session paths.

### Порядок и зависимости

| Спринт | Зависит от | Общие файлы | Worktree |
|--------|------------|-------------|----------|
| 58 | docs closeout | `scripts/domain-text-copy-*`, `src/content/texts.ts`, display adapters, `uiManager.ts`, affected UI/core surfaces | `codex/text-copy-report-scope` |
| 59 | Sprint H reference | `src/core/storageRegistry.ts`, `src/tests/e2e/helpers.ts`, storage specs | `codex/storage-e2e-helpers` |
| 60 | Sprint I reference; avoid overlap with 58 UI surfaces | `src/ui/preparationScreen.ts`, `src/tests/e2e/*`, possible guardrail script | `codex/deprecated-prep-guardrail` |
| 61 | 58-60 complete or explicitly paused | `src/core/levelManager.ts`, `src/main.ts`, selected boundary tests/docs | `codex/level-session-slice` |

58 и 59 можно готовить параллельно только если один tech-lead явно разделил
write scopes. 60 не параллелить с 58, если оба трогают editor/prep UI tests.
61 запускать строго отдельно: `levelManager`, `main.ts`, replay/endless/result
flow остаются high-conflict shared files.

## Roadmap

Доменная миграция A-K в основном закрыта и стала reference-контекстом:
[domain-migration-roadmap](architecture/domain-migration-roadmap.md) теперь
показывает implemented baseline и remaining debt. Ближайший технический пакет
после аудита 2026-06-27 — Sprint 58-61 выше.

Следующий продуктовый пакет перед внешним показом должен пройти PM/architect
gate после закрытия или явной паузы audit follow-up. Не запускать широкий
RU-показ, пока Text/Copy report scope и deprecated prep/storage follow-up не
получили хотя бы triage.

### PM prioritization snapshot — post-sprints 58-60 playtest 2026-06-28

**Статус:** PM scope captured, not a dev-ready sprint. Это приоритетный снимок
для следующего продуктового пакета после закрытия или явной паузы audit
follow-up. Не добавлять задачи в текущий спринт без отдельного решения
пользователя.

**Источник:** [PT 2026-06-27 lorwok](playtests/2026-06-27-lorwok.md),
[PT 2026-06-28 owner](playtests/2026-06-28-owner-post-sprints58-60.md) и весь
[feedback-log](feedback-log.md).

#### Порядок проблем

| Приоритет | Пункты | Решение PM |
|-----------|--------|------------|
| P1 | F-89, F-92 + старый кластер F-63/F-72/F-46/F-47 | Сначала закрыть editor surface contract: Workshop не должен открывать/вести `Скрипт` раньше unlock, а настройка скриптов в Workshop и prep должна быть одним embeddable UI/logic contract. Нужен новый active design-doc или reopen существующего shared-editor контекста; статус по умолчанию `needs-architecture`. |
| P1 | F-87, F-86, F-93, F-80, F-57/F-28 | Доверие к автоматизации: target priority должен выбирать ожидаемую цель, marker не должен моргать/дублироваться, analyzer обязан давать рабочий fallback quick-fix. Это важнее нового контента, потому что ломает шаг `→авто-победа`. |
| P1 | F-3, F-43, F-88, F-90, F-54 | Payoff победы: `post-battle-reward-slideshow` остаётся ближайшим готовым UX-slice. Уточнить scope: трофей auto-grant без fake-choice, XP animation медленнее, предмет с картинкой/rarity/ролью и понятный next step. |
| P1 | F-79, F-70, F-91, F-67/F-83/F-81 | First automation/readability: overlay должен показывать реальную видимую область, бой ставится на паузу перед tutorial по паузе/ускорению, player-facing copy не содержит stale hotkeys, `v3 script` и `arbitration`. |
| P2 | F-84, F-1, F-53, F-61, F-27 | Баланс и pacing: Chapter 2 всё ещё слишком лёгкая на full roster, но перед новым broad balance pass надо перепроверить уже доставленные Гл.1/Крепость фиксы и не смешивать с editor-contract работой. |
| P2 | F-85, F-7, F-44, F-18, F-20 | Мастерская/мета как build hub: важна для удержания после хука, но идёт после trust/payoff. `hero-progression-depth` остаётся XL и не должен попадать в тот же пакет с post-battle/editor UI. |
| P3 / отложить | F-82, F-25, F-34, F-35, F-45, F-6, F-17, F-24 | Не блокирует текущую валидацию хука. Копить до пост-валидации или брать как мелкий polish только если попадает в тот же touched surface. |
| Revalidate before reopening | F-8/F-9/F-19/F-22/F-23/F-26/F-33/F-40/F-41/F-42/F-52/F-55/F-56/F-60/F-62/F-66/F-71/F-73/F-74/F-75/F-76/F-77/F-78 | Эти пункты уже имеют reference/done контекст или могли быть затронуты последними спринтами. Перед новой dev-задачей нужен короткий replay/dogfood check; если не воспроизводится, переводить в `проверено`, а не плодить дубли. |

| Док | Приоритет | Зачем |
|-----|-----------|-------|
| [post-battle-reward-slideshow](design/active/post-battle-reward-slideshow.md) | P1 | Победа как понятная серия payoff-слайдов: XP пати, трофеи, итоги и следующий шаг. |
| [editor-surface-contract](design/active/editor-surface-contract.md) | P1 | Один embeddable editor contract для Workshop/prep и unlock gate; architect gate пройден, `ready`. |
| [combat-target-feedback-and-priority-regression](design/reference/combat-target-feedback-and-priority-regression.md) | P1 | Reopen/follow-up: стабильный marker без двойного выделения и regression на Эйтана `Лекарь -> минимум HP`. |
| [workshop-build-hub-followup](design/reference/workshop-build-hub-followup.md) | P2 | Мастерская как build hub остаётся важной, но `Скрипт`-gate/contract надо отделить от recruit/progression UI. |
| [chapter2-balance-progression-pass](design/reference/chapter2-balance-progression-pass.md) | P2 | Глава 2 должна стать сложнее, но проходимой, с плавной кривой вместо провала напряжения; брать после trust/payoff или отдельным targeted pass. |
| [hero-progression-depth](design/active/hero-progression-depth.md) | P2 | Ветки до глубины 5 и реальные билдовые решения; системный scope после архитектурного gate. |

**Рекомендуемая резка после архитектора:** сначала P1 editor-contract + trust
pair (`editor surface contract` + `combat-target-feedback`), затем
`post-battle` payoff, затем targeted Chapter 2 balance. Workshop build hub и
`hero-progression-depth` не смешивать с post-battle/editor UI: это другой
progression/storage/script unlock scope.

### Ворота после Core loop 2.0

- **Dogfooding 10-15 минут** — проверить качественный сигнал «хочу ещё» после цикла бой -> награда -> апгрейд.
- **Внешние ворота валидации** — показ ≈20 RU-игрокам по воронке «открыл → редактор → первая авто-победа → закончил Гл.1» с порогами из [launch-plan.md](launch-plan.md): ≥50% ловят авто-победу · ≥30% доходят до конца Гл.1.
- **Text/Copy follow-up** — registry уже реализован; перед широким RU-показом
  нужно пройти Sprint 58 triage/enforce expansion + id leakage pass и не
  принимать `lint:texts` за доказательство полного покрытия всех player-facing
  strings.
- **Контент «10 часов»** остаётся за воротами: главы/экспедиции/глубокая прогрессия расконсервируются только если новая core loop подтверждает хук.
- **Эпик «Сообщество и сеть»** остаётся за горизонтом: шаринг стратегий → shared package → сервер → async PvP → гильдии.
