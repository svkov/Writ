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

### PM/architect handoff — lorwok follow-up 2026-06-27

**Статус:** PM scope captured, `needs-architecture`. Это не dev-ready sprint:
архитектор должен заполнить технические планы, проверить shared boundaries и
только затем переводить отдельные docs в `ready`.

**Источник:** [PT 2026-06-27 lorwok](playtests/2026-06-27-lorwok.md) +
обновлённые пункты [feedback-log](feedback-log.md) F-3/F-7/F-18/F-43/F-84…F-88.

| Док | Приоритет | Зачем |
|-----|-----------|-------|
| [post-battle-reward-slideshow](design/active/post-battle-reward-slideshow.md) | P1 | Победа как понятная серия payoff-слайдов: XP пати, трофеи, итоги и следующий шаг. |
| [workshop-build-hub-followup](design/active/workshop-build-hub-followup.md) | P1 | Мастерская как build hub: recruit screen, графика рекрута, вкладка `Скрипт`, полный список действий героя. |
| [combat-target-feedback-and-priority-regression](design/active/combat-target-feedback-and-priority-regression.md) | P1 | Доверие к target priority: стабильный маркер цели и regression на Эйтана `Лекарь -> минимум HP`. |
| [chapter2-balance-progression-pass](design/reference/chapter2-balance-progression-pass.md) | P1 | Глава 2 должна стать сложнее, но проходимой, с плавной кривой вместо провала напряжения. |
| [hero-progression-depth](design/active/hero-progression-depth.md) | P2 | Ветки до глубины 5 и реальные билдовые решения; системный scope после архитектурного gate. |

**Рекомендуемая резка после архитектора:** сначала P1 trust/payoff pair
(`combat-target-feedback` + `post-battle`), затем `workshop`, затем Chapter 2
balance. `hero-progression-depth` не смешивать с post-battle/workshop UI: это
XL progression/storage/script unlock scope.

### Ворота после Core loop 2.0

- **Dogfooding 10-15 минут** — проверить качественный сигнал «хочу ещё» после цикла бой -> награда -> апгрейд.
- **Внешние ворота валидации** — показ ≈20 RU-игрокам по воронке «открыл → редактор → первая авто-победа → закончил Гл.1» с порогами из [launch-plan.md](launch-plan.md): ≥50% ловят авто-победу · ≥30% доходят до конца Гл.1.
- **Text/Copy follow-up** — registry уже реализован; перед широким RU-показом
  нужно пройти Sprint 58 triage/enforce expansion + id leakage pass и не
  принимать `lint:texts` за доказательство полного покрытия всех player-facing
  strings.
- **Контент «10 часов»** остаётся за воротами: главы/экспедиции/глубокая прогрессия расконсервируются только если новая core loop подтверждает хук.
- **Эпик «Сообщество и сеть»** остаётся за горизонтом: шаринг стратегий → shared package → сервер → async PvP → гильдии.
