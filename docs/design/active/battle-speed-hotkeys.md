---
priority: P1
epic: pre-show-validation
tags: [ui, combat, onboarding]
size: M
status: ready
---

# battle-speed-hotkeys — Хоткеи паузы/скорости и онбординг

## Проблема

Бой можно поставить на паузу или ускорить только кликом по кнопкам `.speed-btn`. Для игры, где игрок смотрит за автоматизацией и часто пересматривает бой, это трение — руки уже на клавиатуре для ручных действий, но пауза/ускорение требуют перехода к мышке. Хоткеи Z/X/C свободны (подтверждено: `inputSystem.ts` заняты только `Digit1-5`, `KeyQ-T`, `Space`, `Tab`).

Сигнал: owner PT 2026-06-24 sprint49 (#1 — «flow прыгает, хочется шире») + общая эргономика просмотра боя.

## Гипотеза и success-метрика

Верим, что хоткеи паузы/скорости сделают просмотр боя удобнее → игрок чаще пересматривает и анализирует работу скрипта → лучше понимает логику → выше доверие к автоматизации. Проверим: на dogfooding owner использует хоткеи вместо кликов; качественно «удобнее» без измерений.

## Решение

### 1. Хоткеи паузы/скорости

Назначения (согл. запросу пользователя):
- **KeyZ** — пауза/продолжение: toggle между паузой (`0`) и последней выбранной скоростью (`playerSettings.getBattleSpeed()`).
- **KeyX** — замедление: цикл назад по `[8, 4, 2, 1, 0]` (если `0` — остаётся `0`, пауза отдельно).
- **KeyC** — ускорение: цикл вперёд по `[0, 1, 2, 4, 8]`.

Семантика toggle для Z:
- Если `timeScale === 0` → `setTimeScale(playerSettings.getBattleSpeed())` (возврат к сохранённой скорости).
- Если `timeScale > 0` → `setTimeScale(0)` (пауза).

Семантика цикла для X/C:
- X (замедление): `0 → 0` (стоп), `1 → 0`, `2 → 1`, `4 → 2`, `8 → 4`.
- C (ускорение): `0 → 1`, `1 → 2`, `2 → 4`, `4 → 8`, `8 → 8` (максимум).

Реализация:
- `src/core/inputSystem.ts:7-10` — добавить константы `PAUSE_HOTKEY = 'KeyZ'`, `SLOWDOWN_HOTKEY = 'KeyX'`, `SPEEDUP_HOTKEY = 'KeyC'`.
- `src/core/inputSystem.ts:77-106` — в существующий `keydown`-listener добавить ветки. Важно: эти хоткеи работают **только в бою** (`this.battleMode`), но НЕ требуют `manualActionsEnabled` — пауза/скорость нужна и в авто-режиме.
- Вызов: `uiManager.setTimeScale(...)` — нужен импорт `uiManager` в `inputSystem`. Проверить на цикл: `uiManager` не импортирует `inputSystem`, цикла нет.
- `setTimeScale` уже обрабатывает planning-mode guard и persist — переиспользуем как есть.

### 2. Копи в hotkeys.ts

- `HotkeyActionId` (стр. 10-15) — добавить `'battle.pause'`, `'battle.slowdown'`, `'battle.speedup'`.
- `HOTKEY_ACTION_COPY` (стр. 34-60) — добавить записи с `bindings: [PAUSE_HOTKEY]` и т.д.
- `getBattleHotkeyHintCopy()` (стр. 117-124) — расширить hint: добавить `Z — пауза | X — медленнее | C — быстрее` к существующей строке.
- `index.html:#battle-hotkey-hint` (стр. 723-725) — уже placeholder, `syncHotkeyCopy` обновит.

### 3. Онбординг на L3

Триггер: при старте уровня 3 (`levelManager.currentLevel === 3`) и флаг `!roster.hasSeenSpeedHotkeysLesson()` — показать guided overlay (затемнение + pointer) на `.speed-controls` с текстом:

> ⏯ Пауза и скорость боя
> 
> Z — пауза/продолжить (на прежней скорости)
> X — медленнее, C — быстрее
> 
> Удобно пересматривать, как работает твой скрипт.

Реализация:
- `src/core/roster.ts` — новое поле `speedHotkeysLessonSeen: boolean` (по аналогии с `skillAutomationLessonSeen`), persist в `automate_rpg_roster_v1`, reset в `reset()`, migration старых сейвов → `true` (не навязывать).
- `src/ui/arenaPrepScreen.ts` — **не здесь**: этот overlay показывается **в бою**, не в prep. Использовать `uiManager` или отдельный helper.
- `src/ui/uiManager.ts` — новая функция `showSpeedHotkeysLesson()` по аналогии с `syncSkillAutomationLesson`, но проще: один шаг, target = `.speed-controls` (index.html:747-753), `scrollIntoView` не нужен (всегда видна), затемнение + pointer + card.
- Триггер: `src/main.ts` в игровом цикле или `src/core/levelManager.ts` после `loadLevel` — если `currentLevel === 3 && !roster.hasSeenSpeedHotkeysLesson()`, вызвать `uiManager.showSpeedHotkeysLesson()` один раз при входе в бой.
- Закрытие: клик по card или нажатие любой из Z/X/C → `roster.markSpeedHotkeysLessonSeen()`, убрать overlay.

## Реализация

- `src/core/inputSystem.ts` — константы + keydown-ветки.
- `src/core/hotkeys.ts` — action ids, copy, hint.
- `src/core/roster.ts` — `speedHotkeysLessonSeen` field + persist + migration.
- `src/ui/uiManager.ts` — `showSpeedHotkeysLesson()` overlay.
- `src/main.ts` — триггер на L3.
- `index.html` — без изменений (placeholder уже есть, `.speed-controls` уже есть).
- `src/tests/hotkeys.test.ts` — assertions на новые action labels и hint.
- `src/tests/inputSystem.test.ts` — маппинг-тесты (если нужны).
- `src/tests/roster.test.ts` — persist/reset/migration нового флага.

## Архитектурный план

- **Затронутые системы:** Input System (`inputSystem.ts`), Text/Copy (`hotkeys.ts`), Progression/Profile (`roster.ts`), Presentation (`uiManager.ts`), Application Shell (`main.ts`).
- **Границы:** не создаём второй input listener — расширяем существующий `inputSystem.init()`. Не создаём второй overlay system — переиспользуем паттерн `syncSkillAutomationLesson` из `arenaPrepScreen.ts`, но в `uiManager.ts` (боевой контекст, не prep). Не меняем `battleSystem` — пауза уже через `timeScale === 0`.
- **Новые/общие модули:** новых `src/`-файлов нет. `PAUSE_HOTKEY`/`SLOWDOWN_HOTKEY`/`SPEEDUP_HOTKEY` — в `inputSystem.ts` рядом с существующими константами. `speedHotkeysLessonSeen` — в `roster.ts` рядом с `skillAutomationLessonSeen`.
- **Последовательность:** 53.1 (константы + копи) → 53.2 (keydown-ветки) → 53.3 (roster флаг) → 53.4 (overlay + триггер). 53.1 и 53.3 параллельны; 53.2 зависит от 53.1; 53.4 зависит от 53.2 и 53.3.
- **Параллелить можно:** 53.1 и 53.3 (разные файлы, нет конфликта).
- **Нельзя делать:** не менять существующие хоткеи (`Digit1-5`, `KeyQ-T`, `Space`, `Tab`). Не добавлять skip-хоткей (skip — отдельная фича F-65/draft). Не показывать overlay в prep — только в бою. Не блокировать бой overlay-ом (`pointer-events:none` на затемнении, `auto` только на card).
- **Документация:** `ARCHITECTURE.md` — без изменений (новых `src/`-файлов нет). `decision-log` — без новой записи (инвариант «e.code routing» уже зафиксирован, расширяем список кодов в его рамках).
- **Архитектурные тесты/guardrails:** `hotkeys.test.ts` — проверить новые action labels и отсутствие `arbitration`/`v3` в copy (Sprint 51 regression). `domain:hotkey-copy` scanner — должен пропустить новые `KeyZ`/`KeyX`/`KeyC` в `inputSystem.ts` (технический файл, не production copy). E2E: targeted spec на L3 + speed hotkeys.

## Что НЕ делаем

- Не меняем существующие хоткеи или routing.
- Не добавляем skip-хоткей (отдельная фича).
- Не строим общую систему guided overlays — переиспользуем паттерн.
- Не меняем `battleSystem` — пауза уже работает через `timeScale`.
- Не настраиваем скорости в опциях (хардкод `[0, 1, 2, 4, 8]`).

## Тест-кейсы

- [ ] KeyZ в бою: если скорость > 0 → пауза; если пауза → возврат к сохранённой скорости.
- [ ] KeyX в бою: цикл замедления `8→4→2→1→0`, на `0` остаётся `0`.
- [ ] KeyC в бою: цикл ускорения `0→1→2→4→8`, на `8` остаётся `8`.
- [ ] Хоткеи работают в авто-режиме (без `manualActionsEnabled`).
- [ ] Хоткеи не срабатывают вне боя (`!battleMode`).
- [ ] `#battle-hotkey-hint` показывает `Z — пауза | X — медленнее | C — быстрее`.
- [ ] На L3 при первом входе в бой — guided overlay на `.speed-controls`.
- [ ] Overlay закрывается по клику или нажатию Z/X/C.
- [ ] Повторный вход на L3 — overlay не показывается (флаг seen).
- [ ] Старый сейв — флаг мигрирует в `true` (не навязывать).
- [ ] New Game — флаг сбрасывается.

## Открытые вопросы

- Показывать overlay в prep или только в бою? Решение: только в бою — там контекст скорости актуален, prep на паузе по умолчанию.
- Триггер на L3 или при первом открытии `.speed-controls`? Решение: L3 — это первый бой после L1-L2, где игрок уже освоился и готов к новому.
