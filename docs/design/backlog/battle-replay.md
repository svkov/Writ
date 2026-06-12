---
priority: P2
epic: endgame-10h
tags: [gameplay, ui]
size: L
status: draft
---

# battle-replay — Повтор боя

## Концепция

После боя (особенно проигранного) игрок может перемотать и посмотреть что произошло. Вместо чтения лога — визуальный просмотр. Увидел момент смерти → понял что не хватило в скрипте → пошёл исправлять.

## Запись

Бой записывается как последовательность событий с метками времени:

```ts
type ReplayEvent =
  | { t: number; type: 'attack'; from: string; to: string; dmg: number }
  | { t: number; type: 'skill'; who: string; skill: string; target: string }
  | { t: number; type: 'death'; who: string }
  | { t: number; type: 'rule_fired'; charId: string; ruleIndex: number }
  | { t: number; type: 'hp_change'; who: string; hp: number; maxHp: number }
```

Запись компактная — не снапшоты состояния, а дельты событий. Типичный бой ~200–500 событий.

## Управление воспроизведением

```
[◀◀]  [◀]  [▶/⏸]  [▶▶]    0:47 / 1:23
─────────────────────────────────────
         ↑ смерть Фреи
```

- Шкала времени с отметками ключевых событий (смерти, скиллы)
- Клик на отметку — перейти к этому моменту
- Скорость воспроизведения: 1x / 2x / 4x
- Рядом с боем — flow-вид скрипта с подсветкой какое правило сработало в этот момент

## Хранение

Последний бой хранится в памяти (не в localStorage — слишком тяжело). Доступен до начала следующего боя.

Опционально в будущем: сохранить «лучший бой» на уровне для шаринга.

## Что меняется в коде

- `src/core/replayRecorder.ts` — новый модуль: пишет события в массив; `startRecording()`, `record(event)`, `getReplay()`
- `src/core/battleSystem.ts` — вызывать `replayRecorder.record()` при каждом действии
- `src/core/replayPlayer.ts` — новый модуль: воспроизводит события, обновляет ECS-состояние
- `src/ui/replayScreen.ts` — новый модуль: шкала, кнопки, синхронизация с renderSystem и nodeEditor (flow-вид)
