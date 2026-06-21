# Активный спринт

Архив выполненных фаз (со всеми чек-листами тест-кейсов) — [docs/completed-phases.md](completed-phases.md)
Бэклог — [docs/backlog.md](backlog.md)

---

## ⚑ Перед стартом сессии

Запуск, бутстрап из файлов и Definition of Done — в [`docs/agent-workflow.md`](agent-workflow.md#модель-запуска-один-спринт--одна-сессия). **Один спринт = одна сессия.**

Этот файл — рабочий стол: только **текущий спринт** + «Roadmap». Завершённый спринт уезжает в [`completed-phases.md`](completed-phases.md), его блок отсюда удаляется.

---

## Текущий спринт

### Sprint 42 — arena-prep fixes v4: 9 багов из плейтеста после Sprint 41

**Тема:** закрыть 9 багов из owner dogfooding после merge Sprint 41: правая панель не адаптируется к `#bottom-bar` (resize + скролл), speed-кнопки запускают бой в planning, toggle состава не работает, canvas-click не проваливается в тактику, лишний блок «Угрозы и цели», `starter_focus` хардкодит `precise_shot`, плашка first-auto-win на L6 (системный фикс через инвариант), Натиск использует старый modal-prep.

**Эпик:** [core-loop-2](design/epics/core-loop-2.md) · **Дизайн-док:** [arena-prep-fixes-v4](design/active/arena-prep-fixes-v4.md) (status: ready, архитектурный план внутри)

**Порядок и зависимости.** Внутри одного worktree последовательно: F → E → B → C → D → A → G. F и E атомарны (чистая логика, юнит-тесты); B-C-D-A правят `uiManager`/`arenaPrepScreen`/`main.ts`; G (endless миграция) — последним, чтобы унаследовать все fixes.

| # | Группа | Приоритет | Задача | Файлы |
|---|--------|-----------|--------|-------|
| F | first-auto-win | P0 | `shouldCelebrateFirstAutoWin` принимает `levelId`, проверяет `=== AUTOMATION_UNLOCK_LEVEL_ID`; инвариант в decision-log | `src/core/firstAutoWin.ts`, `src/core/levelManager.ts`, unit-тест |
| E | starter_focus | P0 | `createTemplateScript('starter_focus', charId)` использует `getCharacterSkillDefs(charId)[0]` вместо хардкода `precise_shot` | `src/core/ruleTemplates.ts`, unit-тест |
| B | speed-buttons | P0 | `initSpeedControls` в planning меняет `timeScale` в settings, но не запускает game loop | `src/ui/uiManager.ts`, `src/main.ts` |
| C | toggle + canvas-click | P0 | toggle состава в `#tab-party` (повторный клик убирает); canvas-click по союзнику → `switchTab('script')` если automationUnlocked | `src/ui/uiManager.ts`, `src/ui/arenaPrepScreen.ts`, `src/main.ts` |
| D | threats removal | P1 | убрать стационарный блок «Угрозы и цели» из правой панели; canvas-hover остаётся | `src/ui/arenaPrepScreen.ts` |
| A | panel resize sync | P1 | `#bottom-bar` resize эмитит `panelLayoutChanged`; `#battle-script-panel` адаптирует `bottom`; handle sticky/fixed | `src/ui/uiManager.ts`, `index.html` |
| G | endless → arena-prep | P0 | `levelId === 999` → `showArenaPrepScreen` вместо `showPreparationScreen`; старый modal удалить или deprecated | `src/main.ts`, `src/ui/preparationScreen.ts` (deprecated/remove) |

**Общие файлы:** `src/ui/uiManager.ts` (B, C, A), `src/ui/arenaPrepScreen.ts` (C, D, G), `src/main.ts` (B, C, G). Ведёт один dev в одном worktree, последовательно.

### Тест-кейсы спринта 42

- [ ] Клик по `.speed-btn` в planning не запускает бой (game loop на паузе).
- [ ] Повторный клик по выбранному герою в `#tab-party` убирает его (`✓` → `○`), если `size > 1`.
- [ ] Canvas-click по союзнику во вкладке `E` в planning → `switchTab('script')` (если automationUnlocked).
- [ ] `[data-prep-threats]` в правой панели → `toHaveCount(0)`; canvas-hover работает.
- [ ] `starter_focus` для healer → skill_id ≠ `precise_shot`; для archer → `precise_shot`.
- [ ] Плашка first-auto-win НЕ на L6 (даже если `!firstAutoWinShown`); только после L3.
- [ ] Натиск (L999) → `#battle-script-panel.planning-mode` виден (аренa-prep, не modal).
- [ ] Drag `#bottom-bar` вверх → `#battle-script-panel` адаптирует `bottom` (нет наложения).
- [ ] `#right-panel-resize-handle` доступен при любом скролле.
- [ ] Полный `npm run test:e2e` зелёный; `npm run lint:process`/`lint:docs`/`lint:exports` зелёные.

**Ворота завершения.** Спринт закрыт, когда все 7 подзадач `[x]`, дизайн-док перенесён в `design/reference/arena-prep-fixes-v4.md` с «Исход:», и все 9 багов из плейтеста подтверждены повторным dogfooding-ом.





## Roadmap

Ближайший блок [Core loop 2.0](design/epics/core-loop-2.md) и стабилизационные спринты 38–41 закрыты функционально. Sprint 41 закрыл layout-блокеры аренa-prep (состав в `#tab-party`, правая панель = `#battle-script-panel.planning-mode` с drag-resize, персонажи подняты выше `#bottom-bar`, flow скрыт в planning). Следующий шаг — dogfooding 1–2 мин и/или ускоряющий техрефакторинг из бэклога.

После Sprint 41 не начинать новый продуктовый UX-слой вслепую: ближайшие два слота лучше отдать ускоряющему рефакторингу из [технического бэклога](backlog.md#технический-ускоряющий-бэклог--2026-06-21), если dogfooding Sprint 41 не обнаружит P0/P1 продуктовый разрыв.

### Ворота после Core loop 2.0

- **Dogfooding 10-15 минут** — проверить качественный сигнал «хочу ещё» после цикла бой -> награда -> апгрейд.
- **Внешние ворота валидации** — показ ≈20 RU-игрокам по воронке «открыл → редактор → первая авто-победа → закончил Гл.1» с порогами из [launch-plan.md](launch-plan.md): ≥50% ловят авто-победу · ≥30% доходят до конца Гл.1.
- **Спринт текстов для новичков** — отдельный pre-show спринт перед широким RU-показом: вынести пользовательские строки в registry по id и пройти copy без геймерского жаргона ([text-registry-and-plain-language](design/backlog/text-registry-and-plain-language.md), F-4).
- **Контент «10 часов»** остаётся за воротами: главы/экспедиции/глубокая прогрессия расконсервируются только если новая core loop подтверждает хук.
- **Эпик «Сообщество и сеть»** остаётся за горизонтом: шаринг стратегий → shared package → сервер → async PvP → гильдии.
