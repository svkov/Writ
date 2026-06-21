---
priority: P1
epic: core-loop-2
tags: [architecture, dx, tech-debt]
size: L
status: draft
---

# level-session-orchestration-split — Разгрузить levelManager

## Контекст

Аудит 2026-06-21 отметил `src/core/levelManager.ts` как один из главных bottleneck-ов: файл хранит static level data, preview helpers, materialization, rewards, result overlays, replay entrypoints, story/sandbox/endless flow и часть UI orchestration. Любая правка post-battle или dogfooding flow требует заходить в большой смешанный файл.

## Цель

Сделать первый безопасный split без big-bang переписывания:

- static level catalog и preview helpers живут отдельно и тестируются чисто;
- session/result orchestration начинает переезжать в app-level coordinator;
- внешний пользовательский flow не меняется.

## Решение

1. Вынести `LEVELS`, lookup helpers, enemy preview/objective helpers в `src/core/levelCatalog.ts`.
2. Оставить в `levelManager` materialization и runtime state на первом шаге, но заменить прямые обращения к локальному `LEVELS` на catalog API.
3. Ввести `src/app/battleFlow.ts` только если есть реальная первая ответственность: например result entrypoint selection или post-battle/replay routing. Без DI-фреймворка, простыми функциями и callbacks.
4. Добавить unit-тесты на catalog API и перенести существующие assertions из `levelManager.test.ts`, где это возможно.
5. Обновить `docs/ARCHITECTURE.md` после появления новых файлов.

## Что НЕ делаем

- Не меняем структуру сохранений, награды, баланс уровней или ECS materialization.
- Не переносим весь `levelManager` за один спринт.
- Не трогаем `battleSystem` и script editor UI в этом спринте.
- Не вводим dependency injection framework.

## Тест-кейсы

- [ ] `levelCatalog` возвращает те же уровни, objectives, enemy names и preview data, что до split.
- [ ] Story, sandbox, endless и replay entrypoints сохраняют текущее поведение.
- [ ] `npm test` зелёный, включая `levelManager.test.ts`.
- [ ] Relevant E2E проход от карты до боя и post-battle остаётся зелёным.
