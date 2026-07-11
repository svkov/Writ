# Лог трения (friction log)

Append-only журнал проблем, с которыми сталкиваются агенты при работе: флапающие тесты, кривой код, среда/авторизация, неточные инструкции, проблемы со скриншотами/e2e и прочее. Цель — чтобы следующий дев спотыкался меньше.

**Кто пишет:** дев возвращает трение в «Контракте возврата» ([tech-lead.md](agents/tech-lead.md)); обрабатывает тимлид после приёмки (в соло-режиме — сам дев). Правила обработки и маршрутизации — [agent-workflow.md](agent-workflow.md#трение-и-обновление-доков-из-работы).

**Правила:**
- Пиши только проверенное; непроверенное помечай `проверено: нет`.
- Разовый шум остаётся здесь строкой; повторяющееся/блокирующее → действие (правка дока / backlog `dx`/`tech-debt` / эскалация).
- Записи не удалять — помечать статусом: `open` / `fixed` / `backlog` / `escalated` / `wontfix`.

**Формат записи** (новые — сверху):

```
## YYYY-MM-DD · Спринт N
- **[тип]** описание · воспроизв.: всегда/иногда/раз · где: <файл/шаг> · проверено: да/нет · статус: <…> · действие: <что сделано / ссылка>
```

Типы: `test-flaky` · `code-smell` · `env/auth` · `doc-inaccuracy` · `design-gap` · `tooling/screenshot` · `other`

---

## 2026-06-30 · Спринт 76

- **[test-flaky]** полный `npm run test:e2e -- --workers=1` на fresh Vite прошёл 144/145, но один раз упал `src/tests/e2e/sprint21.spec.ts:61` с `page.evaluate: Execution context was destroyed, most likely because of a navigation` при программном переходе WorldMap → Workshop. Изолированный rerun того же теста и весь `sprint21.spec.ts` прошли без правок · воспроизв.: раз · где: `src/tests/e2e/sprint21.spec.ts:70`, `npm run test:e2e -- --workers=1` · проверено: да · статус: open · действие: не чинить в Sprint 76 report slice; если повторится, стабилизировать helper opening flow вместо добавления retries.

## 2026-06-28 · Спринт 64

- **[test-flaky]** полный `npm run test:e2e` нестабилен как единый gate в текущей среде: при ручном fresh Vite (`pkill -f vite` → `npm run dev` → `npm run test:e2e`) dev-server получил SIGTERM во время прогона, после чего пачка тестов падала `ERR_CONNECTION_REFUSED`; при Playwright-managed webServer сервер держался дольше, но full-suite всё равно завершился 96/135 PASS с 39 failures в старых arena-prep/post-battle/manual/editor flow сценариях. Релевантный Sprint 64 grep-срез `Combat log|Debug indicators|Sprint 49|Sprint 53|target priority|Sprint 56 text copy` проходит 19/19 PASS в Playwright-managed режиме · воспроизв.: два полных прогона в Sprint 64 worktree · где: `npm run test:e2e`, `playwright.config.ts` webServer/reuseExistingServer and long cross-flow suite · проверено: да · статус: open · действие: не чинить в battle-flow спринте; нужен отдельный DX follow-up по стабильному full-suite режиму и/или разбиению long cross-flow tests.

## 2026-06-26 · Спринт 50-52

- **[test-stale]** sprint25 E2E ожидал `Убийство лечит носителя на 10 HP`, но Sprint 51 (F-4 copy pass) изменил описание bloodstone на `на 10 Здоровья`. Тест упал на полном прогоне после merge 50+51+52. Починено обновлением ожидания. Корень: copy-pass меняет player-facing текст, а E2E привязан к конкретной строке, а не к `data-text-id` · воспроизв.: всегда после copy-pass · где: `src/tests/e2e/sprint25.spec.ts:131` · проверено: да · статус: fixed · действие: коммит `0ed28a2 fix: sprint25 E2E — update bloodstone description to Russian`; повторяет известный паттерн рассинхрона тест↔copy. Полный E2E 121/121 PASS
- **[test-stale]** sprint46 E2E ожидал `Compat v2`, но Sprint 51 копировка изменила текст compat-banner на `Старый формат: правила выполняются по очереди`. Починено dev-агентом Sprint 52 в коммите `b70afec` · воспроизв.: всегда после copy-pass · где: `src/tests/e2e/sprint46.spec.ts:110` · проверено: да · статус: fixed · действие: тот же корень, что sprint25. Подтверждает, что E2E на конкретных строках — хрупкие перед text-registry (F-4 backlog)
- **[tooling]** lefthook pre-commit design-docs check блокирует коммит при `git mv active → reference`, если frontmatter `status: ready` ещё не изменён на `done` в том же staged-изменении · воспроизв.: всегда при переносе · где: lefthook + `scripts/check-design-docs.mjs` · проверено: да · статус: wontfix · действие: известное правило — stage frontmatter-правку в том же коммите, что и `git mv`. Не требует новых инструкций

## 2026-06-24 · Спринт 46

- **[code-smell]** L2 prep path не всегда давал стабильный `characterClass` metadata в `enemyCards` для guided priority lesson, хотя mission summary уже содержал `Лекарь`/`Громила`; lesson мог не появиться в focused E2E. Добавлен локальный fallback по mission summary только для explanatory copy, без изменения боевой модели врагов · воспроизв.: раз · где: `src/ui/arenaPrepScreen.ts`, `src/tests/e2e/sprint46.spec.ts` · проверено: да · статус: fixed · действие: коммит `32d3efa feat: guided target priorities`, после него full E2E 106/106 PASS

## 2026-06-24 · Спринт 45

- **[code-smell]** analyzer feedback из Sprint 45 рендерился и в read-only `NodeEditor`, который используется в battle flow, из-за чего полный E2E на throttled/low-battery машине резко замедлялся без продуктовой пользы. Feedback теперь добавляется только в редактируемом редакторе · воспроизв.: иногда, сильнее на throttled машине · где: `src/ui/nodeEditor.ts` · проверено: да · статус: fixed · действие: коммит `3878c3a fix: skip analyzer feedback in read-only editor`, после него full E2E 103/103 PASS
- **[doc-inaccuracy]** промежуточный docs-коммит Sprint 45 упал на `lint:docs`, когда design-doc уже получил `status: done`, но ещё лежал в `docs/design/active/`; guardrail сработал корректно, порядок closeout был поправлен на "move active->reference вместе со status done" · воспроизв.: раз · где: `npm run lint:docs`, `docs/design/active/first-skill-automation-no-presets.md` · проверено: да · статус: fixed · действие: постоянное правило не менялось, потому что существующий `lint:docs` уже ловит ошибку
- **[env/auth]** sandboxed `git status/log/diff` продолжает печатать `xcrun_db ... Operation not permitted`, не влияя на результат команд; write-шаги и проверки выполнялись с escalated permissions · воспроизв.: всегда в managed sandbox · где: git-команды в worktree · проверено: да · статус: wontfix · действие: повтор известного ограничения среды, новых инструкций не требуется

## 2026-06-22 · Спринт 44

- **[code-smell]** обработчик `KeyQ/KeyW/KeyE` в `uiManager` вызывал `.matches(...)` на `e.target` без проверки, что target является `Element`; во время E2E это иногда логировало `TypeError: e.target.matches is not a function`, хотя suite не падал. Guard заменён на `e.target instanceof Element && e.target.matches(...)` · воспроизв.: иногда/серией во время E2E · где: `src/ui/uiManager.ts:295` · проверено: да · статус: fixed · действие: коммит `1ac3bb4 fix: guard tab hotkeys event target`, после него full E2E 102/102 PASS без повторения TypeError
- **[env/auth]** полный Playwright прогон снова шумит proxy error `/e -> 127.0.0.1:4001`, когда локальный telemetry endpoint не поднят, но suite остаётся зелёным · воспроизв.: всегда в текущей среде · где: `npm run test:e2e`, Vite dev server log · проверено: да · статус: wontfix · действие: не блокирует приёмку; Sprint 44 e2e прошёл 102/102, повторяет известный неблокирующий шум Sprint 37/39/40/41/42

## 2026-06-21 · Спринт 42

- **[doc-inaccuracy]** док и techlead-спека говорили «`AUTOMATION_UNLOCK_LEVEL_ID` (L3=3)», но в коде `AUTOMATION_UNLOCK_LEVEL_ID = 2` (L2 — уровень, где ручная победа разблокирует автоматизацию). Первый auto-win возможен только на L3 = `AUTOMATION_UNLOCK_LEVEL_ID + 1`. Если следовать доку буквально (`levelId === AUTOMATION_UNLOCK_LEVEL_ID`), celebration никогда бы не срабатывал (на L2 старт без скрипта). Реализовано через `+ 1` для соответствия тест-контракту (L3 → true, L6 → false). Инвариант в decision-log отражает реальную семантику · воспроизв.: всегда · где: `src/core/firstAutoWin.ts`, `src/core/levelManager.ts:183` · проверено: да · статус: fixed · действие: decision-log запись уточняет, что L3 = `AUTOMATION_UNLOCK_LEVEL_ID + 1`, а не `AUTOMATION_UNLOCK_LEVEL_ID`
- **[code-smell]** `onPartyCreated` (main.ts:345) всегда перефокусировал на 'archer' после reload, затирая фокус пользователя при toggle состава. Добавлен `planningFocusedCharId` в main.ts, который сохраняется через `onFocusCharacter` и используется в `onPartyCreated` для preserve-фокуса · воспроизв.: всегда при toggle · где: `src/main.ts:331-356` · проверено: да · статус: fixed · действие: `planningFocusedCharId` проброшен через callbacks
- **[design-gap]** `data-prep-threats="true"` использовался как sync-сигнал "prep-экран открыт" в helpers/main.ts/titleScreen + 5 E2E-файлах. Удаление threats-блока (D) сломало бы все эти проверки. Решение: атрибут перенесён на `#battle-script-flow` (на сам элемент, не descendant), выставляется в `render()` и снимается в `cleanup()`. Spec E2E check `#battle-script-flow [data-prep-threats]` (descendant) = 0 проходит · воспроизв.: всегда · где: `src/ui/arenaPrepScreen.ts`, `src/tests/e2e/helpers.ts` · проверено: да · статус: fixed · действие: атрибут liveёт на flow element
- **[test-flaky]** Sprint 27 first-auto-win E2E-тест использовал `levelId: 1` с solo archer. После F-инварианта (celebrate только на L3) пришлось migrировать на `levelId: 3` + boost героев (level 5, 3-hero party) — solo level-1 archer не выживал на L3 (Громила+Страж+Лекарь) · воспроизв.: всегда · где: `src/tests/e2e/sprint27.spec.ts:96` · проверено: да · статус: fixed · действие: тест обновлён на levelId 3 с усиленной пачкой
- **[other]** `showPreparationScreen` (старый modal) не удалён полностью — используется как E2E testing entrypoint в `target-priority-and-actions.spec.ts` (4 теста). Импорт удалён из `main.ts`; файл помечен DEPRECATED в ARCHITECTURE.md. Миграция этих E2E на arena-prep — отдельный tech-debt · воспроизв.: всегда · где: `src/ui/preparationScreen.ts`, `src/tests/e2e/target-priority-and-actions.spec.ts` · проверено: да · статус: backlog · действие: tech-debt "migrate target-priority-and-actions E2E to arena-prep"
- **[other]** полный Playwright прогон шумит proxy error `/e -> 127.0.0.1:4001` — повтор известного неблокирующего шума Sprint 37/39/40/41 · воспроизв.: всегда · где: `npm run test:e2e`, Vite dev server log · проверено: да · статус: wontfix · действие: не блокирует приёмку; Sprint 42 e2e прошёл 96/96


---

## 2026-06-21 · Спринт 41

- **[test-flaky]** dev-субагент Sprint 41 вернул пустой отчёт после L4 (L5+E2E+docs close-out остались в working tree), но `npm run build` падал на TS-ошибках в новом E2E-файле: `offsetWidth` на `HTMLElement | SVGElement` (3 места), неиспользуемые `levelManager`/`scaleX`/`scaleY` в evaluate-блоке, неиспользуемый параметр `openScriptTab` в `focusPartyMember`. Таймлид починил как тривиальный unblock: сузил тип до `HTMLElement`, удалил неиспользуемые импорты/параметр. После追问 `npm run build` зелёный · воспроизв.: раз · где: `src/tests/e2e/arena-battle-prep.spec.ts:655,676,640`, `src/main.ts:54` · проверено: да · статус: fixed · действие: dev не прогнал `npm run build` перед возвратом; при下游ей приёмке всегда `npm run build` своими руками
- **[other]** полный Playwright прогон снова шумит proxy error `/e -> 127.0.0.1:4001` — повтор известного неблокирующего шума Sprint 37/39/40 · воспроизв.: всегда в текущей среде · где: `npm run test:e2e`, Vite dev server log · проверено: да · статус: wontfix · действие: не блокирует приёмку; Sprint 41 e2e прошёл 88/88



- **[tooling/screenshot]** `lint:exports` поймал неиспользуемый `BTN` export в новом `src/ui/prepSharedControls.ts` на pre-commit hook — первый коммит B3 упал, dev убрал export и повторил · воспроизв.: раз · где: `scripts/check-unused-exports.mjs`, pre-commit hook · проверено: да (тимлид подтвердил через `npm run lint:exports` зелёный) · статус: fixed · действие: при копировании helper-констант в новый UI-модуль проверять, какие из них реально нужны; разовый шум, в постоянные инструкции не поднимаем
- **[design-gap]** soft-gap по тест-кейсу «`pinnedEnemyId` после пере-выбора состава обновляется на первый враг нового состава»: после реального `loadLevel` `pinnedEnemyId` сбрасывается в `null`, но initial-hover блок сразу показывает первого врага через `updateInspectedEnemy` без пина — визуально эквивалентно, но строго по тексту тест-кейса не совпадает · воспроизв.: всегда при оправданном `loadLevel` из prep · где: `src/ui/arenaPrepScreen.ts` (обработка `onSelectionChanged`), `src/main.ts:229` · проверено: да · статус: backlog · действие: заведён как часть будущего `prep-model-unify` (backlog); не блокирует dogfooding, визуально карточка видна
- **[other]** полный Playwright прогон снова шумит proxy error `/e -> 127.0.0.1:4001`, когда локальный telemetry endpoint не поднят — повтор известного неблокирующего шума Sprint 37/39 · воспроизв.: всегда в текущей среде · где: `npm run test:e2e`, Vite dev server log · проверено: да · статус: wontfix · действие: не блокирует приёмку; Sprint 40 e2e прошёл 83/83


- **[env/auth]** свежий sprint-worktree стартовал без `node_modules`, из-за чего первый `npm run build` у dev-субагента упал на `tsc: command not found` до установки зависимостей · воспроизв.: всегда для свежего worktree без зависимостей · где: `/Users/svkov42/Documents/html_prototypes/automate_rpg_sprint39` · проверено: да · статус: wontfix · действие: dev выполнил `npm ci`, тимлид независимо прогнал `npm test`, `npm run build` и полный E2E
- **[other]** полный Playwright прогон снова шумит proxy error `/e -> 127.0.0.1:4001`, когда локальный telemetry endpoint не поднят, но suite остаётся зелёным · воспроизв.: всегда в текущей среде · где: `npm run test:e2e`, Vite dev server log · проверено: да · статус: wontfix · действие: не блокирует приёмку; Sprint 39 e2e прошёл 76/76, повторяет известный неблокирующий шум Sprint 37

---

## 2026-06-20 · Спринт 38

- **[env/auth]** свежий sprint-worktree снова стартовал без `node_modules`, из-за чего первый `npm test` у dev-субагента упал на `vitest: command not found` до установки зависимостей · воспроизв.: всегда для свежего worktree без зависимостей · где: `/Users/svkov42/Documents/html_prototypes/automate_rpg_sprint38` · проверено: да · статус: wontfix · действие: dev установил зависимости и выполнил DoD; постоянное правило worktree не менялось
- **[code-smell]** старый E2E-оракул считал вызовы `loadLevel` через Vite module graph и оказался слишком привязан к внутреннему механизму загрузки; проверка заменена на поведение planning/dialogue/battle state · воспроизв.: раз · где: `src/tests/e2e/arena-battle-prep.spec.ts` · проверено: да · статус: fixed · действие: полный `npm run test:e2e` прошёл 74/74

---

## 2026-06-20 · Спринт 37

- **[env/auth]** dev-субагент смог сделать продуктовый коммит, но не смог выполнить второй docs-коммит из-за отклонённых escalated `git add`/`git status`, поэтому closing-docs остались в worktree · воспроизв.: раз в этом прогоне · где: шаг коммита доков sprint 37 · проверено: да · статус: fixed · действие: тимлид проверил docs-diff, поправил stale-ссылки и закоммитил closing-docs отдельным коммитом
- **[env/auth]** полный Playwright прогон шумит proxy error `/e -> 127.0.0.1:4001`, когда локальный telemetry endpoint не поднят, но suite остаётся зелёным · воспроизв.: всегда в текущей среде · где: `npm run test:e2e` · проверено: да · статус: wontfix · действие: не блокирует приёмку; финальный e2e результат учитывается по exit code и числу passed tests
- **[doc-inaccuracy]** после закрытия Core loop 2.0 в эпике остались ссылки на `../active/post-battle-summary-redesign.md` и `../active/workshop-fast-upgrades.md`, а `active-sprint.md` содержал пустой заголовок «Следующие спринты» · воспроизв.: раз · где: `docs/design/epics/core-loop-2.md`, `docs/active-sprint.md` · проверено: да · статус: fixed · действие: ссылки обновлены на `reference`, пустой заголовок удалён

---

## 2026-06-20 · Спринт 36

- **[doc-inaccuracy]** после переноса `post-battle-summary-redesign` и `workshop-fast-upgrades` из `design/active` в `design/reference` ссылки в `docs/feedback-log.md` и `docs/backlog.md` должны обновляться в том же спринте, иначе pre-commit `lint:feedback`/ручная навигация указывают на старый путь · воспроизв.: всегда после переноса без обновления ссылок · где: `git commit`, `docs/feedback-log.md`, `docs/backlog.md` · проверено: да · статус: fixed · действие: ссылки обновлены на `design/reference/post-battle-summary-redesign.md` и `design/reference/workshop-fast-upgrades.md`
- **[test-flaky]** старый E2E smoke статусов иногда снимал слой до фактической отрисовки `stun`/`rallied`, из-за чего `guardHasStun` мог быть ложным отрицанием · воспроизв.: иногда · где: `src/tests/e2e/sprint23.spec.ts` · проверено: да · статус: fixed · действие: тест ждёт появления нужных badge перед freeze-проверкой; полный `npm run test:e2e` прошёл 66/66
- **[doc-inaccuracy]** после продвижения `active-sprint.md` на спринт 37 в roadmap остался текст о том, что «Спринт 36 продолжает...» · воспроизв.: раз · где: `docs/active-sprint.md` · проверено: да · статус: fixed · действие: roadmap-copy обновлён под текущий спринт 37

---

## 2026-06-20 · Спринт 35

- **[doc-inaccuracy]** после переноса `arena-battle-prep` из `design/active` в `design/reference` ссылки в `docs/feedback-log.md`, `docs/backlog.md` и `docs/design/epics/core-loop-2.md` должны обновляться в том же спринте, иначе pre-commit `lint:feedback`/ручная навигация указывают на старый путь · воспроизв.: всегда после переноса без обновления ссылок · где: `git commit`, `docs/feedback-log.md`, `docs/backlog.md`, `docs/design/epics/core-loop-2.md` · проверено: да · статус: fixed · действие: ссылки обновлены на `design/reference/arena-battle-prep.md`
- **[other]** `playwright.config.ts` может сам поднять `webServer`, но sprint-правило всё равно требует явный fresh Vite перед e2e · воспроизв.: всегда при запуске `npm run test:e2e` с конфигом webServer · где: шаг e2e · проверено: да · статус: wontfix · действие: независимая приёмка выполнена строгой последовательностью `pkill -f vite` -> `npm run dev` -> `npm run test:e2e`
- **[env/auth]** sandboxed `git status` / `git log` / `git diff` продолжают печатать `xcrun_db ... Operation not permitted` из-за недоступного cache path, хотя команды возвращают полезный результат · воспроизв.: всегда в managed sandbox · где: git-команды в worktree · проверено: да · статус: wontfix · действие: постоянный подводный камень уже описан в журнале; write-шаги выполняются с escalated permissions

---

## 2026-06-20 · Спринт 34

- **[doc-inaccuracy]** после переноса `target-priority-and-actions` из `design/active` в `design/reference` ссылки в `docs/feedback-log.md`, `docs/backlog.md`, `docs/design/epics/core-loop-2.md` и `docs/design/active/arena-battle-prep.md` должны обновляться в том же спринте, иначе pre-commit `lint:feedback`/ручная навигация указывают на несуществующий путь · воспроизв.: всегда после переноса без обновления ссылок · где: `git commit`, `docs/feedback-log.md`, `docs/backlog.md`, `docs/design/epics/core-loop-2.md`, `docs/design/active/arena-battle-prep.md` · проверено: да · статус: fixed · действие: ссылки обновлены на `design/reference/target-priority-and-actions.md`
- **[env/auth]** sandboxed `git status` / `git log` / `git diff` продолжают печатать `xcrun_db ... Operation not permitted` из-за недоступного cache path, хотя команды возвращают полезный результат · воспроизв.: всегда в managed sandbox · где: git-команды в worktree · проверено: да · статус: wontfix · действие: постоянный подводный камень уже описан в журнале; write-шаги выполняются с escalated permissions

---

## 2026-06-20 · Спринт 33

- **[env/auth]** новый sprint-worktree стартовал без `node_modules`, из-за чего `npm test` / `npm run build` / `npm run test:e2e` падают на отсутствующих `vitest`/`tsc` до подключения зависимостей · воспроизв.: всегда для свежего worktree без зависимостей · где: `/Users/svkov42/Documents/html_prototypes/automate_rpg_tl_33_37` · проверено: да · статус: wontfix · действие: для независимой приёмки подключён symlink на существующий `node_modules`; постоянное правило worktree не менялось
- **[doc-inaccuracy]** после переноса design-doc из `active` в `reference` `lint:feedback` блокирует коммит, если ссылки в `docs/feedback-log.md` продолжают указывать на старые `design/active/*` пути · воспроизв.: всегда после переноса спринтовых доков без обновления feedback-ссылок · где: `docs/feedback-log.md`, `git commit` · проверено: да · статус: fixed · действие: ссылки F-16/F-27/F-28/F-33/F-37/F-39 обновлены на `design/reference/*`

---

## 2026-06-14 · Спринт 31

- **[code-smell]** `RenderSystem` регистрирует `window.addEventListener('resize', this._onResize)` в конструкторе, но не имеет `destroy()`-метода с `removeEventListener` — при создании более одного экземпляра (тесты, hot-reload) листенеры накапливаются · воспроизв.: нет в текущем single-instance использовании · где: `src/render/renderSystem.ts:45` · проверено: да · статус: backlog · действие: tech-debt; при введении destroy-жизненного-цикла добавить `removeEventListener`
- **[code-smell]** `StorageLike` продублирован в `worldMap.ts` и `roster.ts` с расходящейся формой (у worldMap есть `removeItem`, у roster — нет); будущие save-системы будут брать одну из двух версий наугад · воспроизв.: всегда · где: `src/core/worldMap.ts:131`, `src/core/roster.ts:48` · проверено: да · статус: backlog · действие: при следующей задаче, касающейся storage, вынести в `src/core/storage.ts`
- **[test-flaky]** E2E sprint20 «экипировка меняет статы, один предмет нельзя надеть на двоих, состояние переживает reload» тайм-аутит на 3.0m — на main (cbb5491) он также не стабилен и считается pre-existing flake · воспроизв.: иногда · где: `npm run test:e2e`, `src/tests/e2e/sprint20.spec.ts` · проверено: да · статус: open · действие: требует отдельного разбора вне спринта 31
- **[code-smell]** ИСПРАВЛЕНО в переотправке. Запись "регрессия отсутствует" (коммит e88b76c) была НЕВЕРНОЙ. Реальная регрессия: 6 тестов (sprint21:90, sprint25:121,141, sprint28:38,58, sprint29:60) стабильно падали на ветке worktree-31 с ошибкой «subtree intercepts pointer events» — клик по `[data-workshop-roster=...]` блокировался оверлеем карты мира. Корневая причина: F-9 правка в `src/main.ts` добавила безусловный `await goToWorldMap()` в конце `init()`. Тесты открывают мастерскую программно (`showWorkshopScreen`), это триггерит MutationObserver в `titleScreen.ts` (срабатывает на `[data-workshop-hero]`/`[data-workshop-tab]`), который резолвит `showTitleScreen()`. После авто-резолва `goToWorldMap()` рендерит оверлей карты мира ПОВЕРХ уже открытой мастерской — её оверлей перехватывает клики. Починено: guard перед `goToWorldMap()` проверяет, активен ли уже экран мастерской/подготовки/боя (`data-prep-threats`, `data-workshop-hero`, `data-workshop-tab`, `battle-mode`); если да — `goToWorldMap()` не вызывается. Продуктовый флоу F-9 (титул первым, карта только после выбора в нормальной игре) сохранён · воспроизв.: всегда на ветке после e88b76c · где: `src/main.ts:357`, `src/ui/titleScreen.ts:207-215` · проверено: да · статус: fixed · действие: guard добавлен в `src/main.ts` в переотправке; полный `npm run test:e2e` зелёный

---

## 2026-06-14 · Спринт 30

- **[env/auth]** новый sprint-worktree стартовал без `node_modules`, из-за чего dev-субагент не мог выполнить `npm test` / `npm run build` / `npm run dev` / `npm run test:e2e` до `npm ci` · воспроизв.: всегда для свежего worktree без зависимостей · где: `/Users/svkov42/Documents/html_prototypes/automate_rpg_sprint30` · проверено: да · статус: wontfix · действие: тимлид выполнил `npm ci` и независимую приёмку; постоянное правило worktree не менялось
- **[env/auth]** sandboxed `git add` в worktree 30 не мог создать `.git/index.lock`, но та же операция проходит у тимлида с escalated permissions · воспроизв.: всегда в read-only sandbox · где: `git add` · проверено: да · статус: fixed · действие: коммиты сделаны тимлидом с escalated permissions
- **[test-flaky]** старый E2E `sprint23` проверял `marked` дважды: `waitForFunction` ловил badge+aura, а следующий мгновенный снимок иногда успевал увидеть уже снятый слой · воспроизв.: иногда · где: `src/tests/e2e/sprint23.spec.ts` · проверено: да · статус: fixed · действие: оставлена одна синхронная проверка появления badge+aura, полный E2E прошёл 50/50
- **[other]** расширение общего события `auto-rpg:funnel` добавило `editor_opened`, из-за чего старый тест спринта 27 ожидал, что канал содержит только `first_auto_win` · воспроизв.: всегда после спринта 30 · где: `src/tests/e2e/sprint27.spec.ts` · проверено: да · статус: fixed · действие: regression-тест фильтрует именно `first_auto_win`, полный E2E прошёл 50/50

## 2026-06-14 · Прогон тимлида спринтов 26–28

- **[other]** первая волна 26/27/28 была ошибочно запущена в одном checkout вместо отдельных `git worktree`, из-за чего незакоммиченные изменения смешали shared-файлы, pre-commit и отчёты девов стали `partial`, а чистые per-sprint commits для 27/28 пришлось восстанавливать вручную · воспроизв.: раз · где: `docs/active-sprint.md`, `src/core/levelManager.ts`, `src/tests/e2e/helpers.ts`, `git status` · проверено: да · статус: escalated · действие: волна 1 стабилизирована интеграционно; дальше не запускать параллельные спринты без реального worktree/fork
- **[env/auth]** sandbox без escalation продолжает давать ложные `EPERM` для Vite/Vitest cache и мешает dev-субагентам отличать проблему среды от регрессии · воспроизв.: всегда · где: `npm test`, `npm run build`, `npm run dev` · проверено: да · статус: fixed · действие: независимая приёмка выполнена с escalated permissions; постоянный подводный камень уже описан в AGENTS/CLAUDE
- **[test-flaky]** `sprint23.spec.ts` с `marked badge + aura` один раз упал у дева 26 и затем прошёл в полном ретрае без правок · воспроизв.: иногда · где: `npm run test:e2e` · проверено: да · статус: fixed · действие: устранён в спринте 30 (см. запись 2026-06-14 · Спринт 30) — оставлена одна синхронная проверка появления badge+aura, полный E2E 50/50
- **[doc-inaccuracy]** после переносов design-doc в `reference` часть ссылок в `active-sprint.md` и `feedback-log.md` продолжала указывать на `design/backlog/*` · воспроизв.: всегда после смешанного переноса · где: `docs/active-sprint.md`, `docs/feedback-log.md` · проверено: да · статус: fixed · действие: ссылки обновлены на `design/reference/*`

## 2026-06-14 · Спринт 25

- **[other]** `pkill -f vite` может оборвать `vite build` с exit 143, если запускать его параллельно с build, а не после завершения build · воспроизв.: раз · где: local validation order · проверено: да · статус: wontfix · действие: постоянный workflow уже задаёт последовательность проверок; дополнительных правок не требуется
- **[env/auth]** sandboxed `git status/log/diff` продолжает печатать `xcrun_db ... Operation not permitted` в managed sandbox · воспроизв.: всегда · где: локальные git-команды в sandbox · проверено: да · статус: wontfix · действие: уже описано в записях спринта 20 и постоянных подводных камнях; повторная правка инструкций не нужна

## 2026-06-13 · Спринт 24

- **[other]** старые E2E-сценарии были привязаны к pre-sprint24 UI-flow (auto на первом уровне, отдельные loot/level-up/stats overlays), поэтому фича потребовала синхронной адаптации regression suite · воспроизв.: всегда при смене post-battle/onboarding flow · где: `src/tests/e2e/helpers.ts`, `src/tests/e2e/*.spec.ts` · проверено: да · статус: fixed · действие: e2e helper и регрессии спринтов 16/17/20/22/23 обновлены, полный `npm run test:e2e` прошёл 35/35

## 2026-06-13 · Спринт 23

- **[other]** новый sprint-worktree стартовал без `node_modules`, из-за чего первый `npm test` у dev-субагента падал на `vitest: command not found` до `npm install` · воспроизв.: раз · где: старт dev-сессии в `/Users/svkov42/Documents/html_prototypes/automate_rpg_sprints_23_27` · проверено: да · статус: wontfix · действие: разовый шум worktree; постоянные инструкции не менялись
- **[doc-inaccuracy]** dev-инструкция требовала переносить дизайн-доки только `design/active/ -> design/reference/`, хотя спринт 23 брал ready-доки из `design/backlog/` · воспроизв.: всегда для backlog-ready задач · где: `docs/agents/dev.md`, `docs/active-sprint.md` · проверено: да · статус: fixed · действие: формулировка DoD уточнена до `design/active|backlog/ -> design/reference/`

## 2026-06-13 · Обработка трения после merge 18–22

- **[code-smell]** TypeScript/ESLint ловили unused imports/locals, но не ловили лишние named exports, из-за чего внутренние DTO/helper symbols выглядели как публичный контракт модулей · воспроизв.: всегда · где: `src/**/*.ts`, pre-commit · проверено: да · статус: fixed · действие: добавлен `scripts/check-unused-exports.mjs`, `npm run lint:exports`, pre-commit hook `exports`; лишние exports сняты
- **[other]** правило worktree уточнено: отдельный `git worktree` нужен не только при параллельном PM-агенте, а для каждого автономного прогона спринтов тимлидом · воспроизв.: всегда как процессный риск · где: `AGENTS.md`, `CLAUDE.md`, `docs/agents/tech-lead.md`, `docs/agent-workflow.md` · проверено: да · статус: fixed · действие: зафиксировано правило «один тимлид-прогон — один worktree»
- **[env/auth]** повторяющиеся sandbox-ограничения для `npm test/build/dev/e2e` и `git add/commit` теперь описаны как постоянный подводный камень для агентов · воспроизв.: всегда в managed/read-only sandbox · где: `AGENTS.md`, `CLAUDE.md` · проверено: да · статус: fixed · действие: добавлен раздел «Подводные камни для агентов»
- **[test-flaky]** риск stale Vite при E2E переведён из знания тимлида в постоянное правило · воспроизв.: иногда · где: `AGENTS.md`, `CLAUDE.md`, `docs/agent-workflow.md` · проверено: да · статус: fixed · действие: зафиксирована последовательность `pkill -f vite` → `npm run dev` → `npm run test:e2e`
- **[doc-inaccuracy]** нет автоматического стопа на `status: done` вне `reference/` и дубли design-doc между дорожками · воспроизв.: всегда до проверки · где: `docs/design/{active,backlog,reference}` · проверено: да · статус: fixed · действие: добавлен `scripts/check-design-docs.mjs`, `npm run lint:docs`, pre-commit hook `design-docs`
- **[code-smell]** Vite chunk warning >500 kB получил отдельную tech-debt карточку · воспроизв.: всегда · где: `npm run build` · проверено: да · статус: backlog · действие: [build-code-splitting](design/backlog/build-code-splitting.md)

## 2026-06-13 · Спринт 21

- **[env/auth]** `vitest` и `vite build` в read-only sandbox не являются надёжным способом проверки, потому что Vite/Vitest пишут временные файлы в `node_modules/.vite-temp` и смежные cache-директории · воспроизв.: всегда · где: `npm test`, `npm run build` · проверено: да · статус: fixed · действие: независимая приёмка запускала unit/build/e2e с escalated permissions
- **[test-flaky]** E2E чувствителен к stale dev-server state после правок и может проверять не тот bundle, если не поднять свежий Vite · воспроизв.: иногда · где: `npm run test:e2e` после активной разработки · проверено: да · статус: fixed · действие: перед e2e использовать последовательность `pkill -f vite` → `npm run dev` → `npm run test:e2e`
- **[code-smell]** после спринта 21 Vite chunk warning сохраняется и основной chunk вырос до ~555 kB minified · воспроизв.: всегда · где: `npm run build` · проверено: да · статус: backlog · действие: заведена карточка [build-code-splitting](design/backlog/build-code-splitting.md)

## 2026-06-13 · Спринт 20

- **[env/auth]** sandboxed git-команды продолжают печатать предупреждения о невозможности создать `/tmp/xcrun_db-*`, не влияя на результат команд · воспроизв.: всегда · где: `git status/log/diff` в managed sandbox · проверено: да · статус: wontfix · действие: приёмка и коммиты выполняются в отдельном worktree с escalated permissions при необходимости
- **[other]** Vitest/Node печатает `ExperimentalWarning` вокруг browser-like `localStorage`, тесты при этом проходят стабильно · воспроизв.: всегда · где: `npm test` / pre-commit hook · проверено: да · статус: wontfix · действие: задокументировано как неблокирующий шум в `AGENTS.md`/`CLAUDE.md`; вернуться при росте шума или падениях тестов
- **[code-smell]** production build после спринта 20 предупреждает о чанке больше 500 kB · воспроизв.: всегда · где: `npm run build` / Vite chunk size warning · проверено: да · статус: backlog · действие: заведена карточка [build-code-splitting](design/backlog/build-code-splitting.md)

## 2026-06-12 · Процесс: параллельные агенты

- **[other]** разработка и PM-реорганизация в одном рабочем дереве мешают приёмке: git status смешивает продуктовый diff, PM-перемещения дизайн-доков и записи friction-log, из-за чего возрастает риск случайно закоммитить чужой контекст · воспроизв.: всегда при параллельной работе dev/pm в одном checkout · где: root worktree `/Users/svkov42/Documents/html_prototypes/automate_rpg` · проверено: да · статус: fixed · действие: правило расширено до «один тимлид-прогон — один worktree»; PM-агент остаётся в основном checkout

## 2026-06-12 · PM-сессия (роадмап после 22)

- **[doc-inaccuracy]** 9 дизайн-доков доставленных фич (спринты 13–17) застряли в `design/active/`, а 5 из них дублировались в `design/backlog/` (байт-в-байт копии — артефакт реорганизации `md/ → docs/`). Доска `board.html` показывала сделанное как открытые P1/P2-задачи · воспроизв.: всегда · где: `docs/design/active/`, `docs/design/backlog/` · проверено: да · статус: fixed · действие: доставленные доки перемещены `active → reference`, дубли удалены, доска пересобрана (PM-сессия). **Корень:** шаг DoD «перенос active→reference» — единственный неавтоматизированный пункт, ничем не принуждается; спринты 13–17 шли в соло-режиме до ворот приёмки тимлида; дедупликация backlog вне маршрута workflow.
- **[design-gap]** нет автоматического стопа на гигиену доков: ни тест, ни линт не ловят «доставленная фича всё ещё в `active/`» или «одинаковое имя в `active/` и `backlog/`» · воспроизв.: всегда · где: процесс DoD · проверено: да · статус: fixed · действие: добавлен `npm run lint:docs` и pre-commit hook `design-docs`

## 2026-06-12 · Спринт 19

- **[env/auth]** read-only sandbox у dev-субагента блокировал Vite/Vitest temp files и staging/commit, хотя те же команды проходят у тимлида с escalated permissions · воспроизв.: всегда у dev-субагента · где: `npm test`, `npm run build`, `npm run dev`, `npm run test:e2e`, `git add` · проверено: да · статус: fixed · действие: приёмка и коммит выполнены тимлидом с явными staged-файлами; unit/build/e2e прошли
- **[other]** тест материализации `levelManager` вызвал браузерное обновление `#level-display` в node-среде · воспроизв.: всегда · где: `src/core/levelManager.ts:updateLevelDisplay` · проверено: да · статус: fixed · действие: добавлен no-op guard `typeof document === 'undefined'`

- **[other]** E2E спринта 16 ждал удалённую кнопку `.levelup-bonus-btn` после изменения level-up UI в спринте 17 · воспроизв.: всегда · где: `src/tests/e2e/sprint16.spec.ts` · проверено: да · статус: fixed · действие: селектор обновлён с fallback в коммите `3fd4587`
- **[doc-inaccuracy]** после реализации спринт 18 остался текущим, reference-доки сохранили `status: ready`, а новые render-модули не попали в архитектурную структуру · воспроизв.: всегда · где: `docs/active-sprint.md`, `docs/completed-phases.md`, `docs/ARCHITECTURE.md`, `docs/design/reference/` · проверено: да · статус: fixed · действие: спринт закрыт и документы синхронизированы в коммите `64c070a`
- **[tooling/screenshot]** Playwright из Node REPL не смог создать временную директорию (`mkdtemp`/`EPERM`), поэтому визуальный spot-check выполнялся только штатным `npm run test:e2e` · воспроизв.: всегда · где: запуск Playwright через `mcp__node_repl` · проверено: да · статус: wontfix · действие: задокументировано как подводный камень; для автоматики использовать штатный `npm run test:e2e`, визуальные кейсы оставлять в ручном долге
- **[env/auth]** sandboxed git-команды печатают предупреждения о невозможности создать `/tmp/xcrun_db-*`, не влияя на результат команд · воспроизв.: всегда · где: `git status/log/show` в managed sandbox · проверено: да · статус: wontfix · действие: неблокирующий шум среды, постоянные инструкции не менялись
