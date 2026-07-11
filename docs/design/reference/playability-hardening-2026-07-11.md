---
priority: P1
epic: core-loop-2
tags: [playability, onboarding, ux, product, architecture]
size: M
status: done
---

# Playability hardening — 2026-07-11

## Цель

Свести обещание продукта и первый реальный игровой цикл: игрок сразу понимает, что ручной удар превращается в приказ, проходит обучение без штрафа за чтение и получает ясный payoff автоматизации.

## План по четырём направлениям

### 1. Repository / delivery hygiene

- Merge завершённых Sprint 67-79 в `main`, сохранив обе истории документов.
- Удалить только чистые и доказанно merged worktree.
- После интеграции прогнать full verification на едином состоянии.

### 2. Architecture / code

- Сейчас: добавить contract test для L1 pacing и не расширять orchestration.
- Следующий безопасный slice: pure `levelCatalog` из `levelManager`.
- Затем pure onboarding state machine из `main.ts`.
- После этого Workshop session commands и retirement deprecated prep.
- Не делать big-bang ECS/combat rewrite и не создавать второй runtime.

### 3. UI / UX

- Убрать противоречивую manual-first copy с title и locked automation panel.
- Переименовать developer-facing `Тест-стенд` в понятный игроку `Свободный бой`.
- Сделать счётчик reward slides явным: `Шаг N из M`.
- Дать tutorial L1 реальный временной бюджет вместо штрафа за чтение.
- После изменений проверить desktop и narrow viewport, title -> first victory.

### 4. Game design / product

- Product promise: один ручной удар -> один понятный приказ -> наблюдаемая авто-победа.
- Первый optional objective не должен конфликтовать с обязательным onboarding.
- Sandbox остаётся, но как вторичный режим, а не часть основного product vocabulary.
- Следующая content-валидация: L2 priority и L3 reactive rule должны проверять решение игрока, а не только completion.

## Acceptance

- Title и L1 не противоречат automation-first flow.
- L1 timed objective достижим при нормальном чтении tutorial.
- Первая победа ясно показывает шаг reward flow.
- Unit, build, process guardrails и full E2E зелёные.
- Fresh dev-server остаётся доступен для ручной проверки.

## Результат

- Все пять соседних worktree сведены в `main` и удалены после ancestry/clean checks.
- Title/L1 promise, player-facing sandbox naming, L1 pacing и reward slide counter исправлены.
- Двойной текст в title action cards удалён; desktop и narrow viewport проверены визуально.
- 478 unit-тестов, build/process guardrails и 148 E2E сценариев подтверждены; единственный stale Sprint 24 assertion обновлён и перепроверен отдельно.
