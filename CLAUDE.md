# Automate RPG

Браузерная RPG с механикой автоматизации боя. Игрок начинает с ручного управления, а затем постепенно автоматизирует действия через визуальный нодовый редактор.

## Цикл работы над задачей

```
1. Написать код
2. npm test — убедиться что тесты проходят
3. Запустить сервер (npm run dev), проверить функциональность в браузере
4. Код-ревью (/code-review)
5. Правки по результатам ревью
6. Подтверждение → git commit → отметить в PLAN.md → обновить CLAUDE.md если изменилась архитектура → следующая задача
```

После каждой завершённой фичи — **обязательный коммит**:
```bash
git add -p   # или git add <конкретные файлы>
git commit -m "feat: <название фичи>"
```

---

## Команды

```bash
npm run dev        # dev-сервер на http://localhost:5173/
npm run build      # tsc + vite build
npm run preview    # превью production-сборки
npm test           # запуск тестов (vitest)
npm run test:watch # тесты в watch-режиме
```

Нет линтера. Рендер и ввод проверяются вручную в браузере.

## Архитектура

```
src/
  core/
    ecs.ts           # ECS (Entity-Component-System) — синглтон `ecs`
    components.ts    # интерфейсы компонентов (Transform, Health, Stats, Target, ...)
    battleSystem.ts  # логика боя: урон, кулдауны, скиллы, авто-цель при смерти врага; интеграция scriptEngine
    inputSystem.ts   # ввод: Tab — цель, 1/2 — скиллы, клик мышью по Canvas
    levelManager.ts  # менеджер уровней: 4 сценария, победа/поражение, оверлеи, переходы
    scriptEngine.ts  # движок скриптов: правила ЕСЛИ→ТО, evaluateScript() → ScriptAction | null
  render/
    renderSystem.ts  # Pixi.js: синхронизация ECS → Graphics, HP-бары, имена
  ui/
    uiManager.ts     # DOM-интерфейс: скорость времени, вкладки, слоты кулдаунов
    nodeEditor.ts    # нодовый редактор: список правил, кнопки запуска/остановки, подсветка активной ноды
  main.ts            # точка входа: инициализирует системы, запускает game loop
```

## ECS

Синглтон `ecs` из `core/ecs.ts`. Компоненты — простые plain objects, добавляются и читаются по строковому ключу.

Ключевые компоненты:
- `transform` — позиция и размер на Canvas (x, y, width, height, color)
- `health` — current / max HP
- `stats` — atk, def, attackCooldown (в секундах)
- `cooldown` — текущий и максимальный кулдаун базовой атаки
- `skill` — навык врага (тип `attack` или `heal`, значение, кулдаун)
- `activeSkills` — список активных скиллов игрока (`ActiveSkillEntry[]`): id, name, cooldown, currentCd
- `target` — `targetId: string | null` — кого атакует/лечит сущность
- `faction` — `side: 'player' | 'enemy'`
- `name` — отображаемое имя

## Формула урона

```
DMG = ATK * 100 / (100 + DEF)
```

Тик логики боя: 0.1с (10 Hz). Рендер: 60 FPS через Pixi.js ticker.

## Canvas и координаты

Canvas занимает `#game-container` (flex: 1), а Pixi инициализирован с `resizeTo: window`. Это означает, что логические координаты Pixi равны `window.innerWidth × window.innerHeight`, хотя canvas CSS-размер меньше (минус top-bar 50px и bottom-bar 120px).

**При hit-testing кликов** необходимо учитывать масштаб:
```ts
const dpr = window.devicePixelRatio || 1;
const scaleX = (canvas.width / dpr) / rect.width;
const scaleY = (canvas.height / dpr) / rect.height;
const x = (e.clientX - rect.left) * scaleX;
const y = (e.clientY - rect.top) * scaleY;
```

## Управление временем

`uiManager.timeScale` — множитель времени (0 = пауза, 1x, 2x). `deltaTime` в game loop уже умножен на него. При `timeScale === 0` тик пропускается целиком.

## Дизайн-документы

Перед реализацией каждой фичи — файл в `md/`. Содержит: проблему, решение, затронутые файлы.

| Файл | Что описывает |
|------|---------------|
| [md/balance.md](md/balance.md) | Цифры баланса — HP/ATK/DEF/КД |
| [md/levels.md](md/levels.md) | Уровни 1–4, экраны победы/поражения |
| [md/visual-feedback.md](md/visual-feedback.md) | Числа урона, мигание, подсветка цели |
| [md/skills.md](md/skills.md) | Активные скиллы игрока, исправление клавиш |
| [md/node-editor.md](md/node-editor.md) | Нодовый редактор автоматизации (MVP) |

## Тесты

Покрыта чистая логика без DOM-зависимостей. Файлы в `src/tests/`.

| Файл | Что тестируется |
|------|-----------------|
| `ecs.test.ts` | Создание/удаление сущностей, добавление/чтение/перезапись компонентов, `reset` |
| `battleSystem.test.ts` | Формула урона, базовая атака, кулдауны, авто-цель при смерти, лечение, activateSkill |
| `scriptEngine.test.ts` | Все условия (7 типов), evaluateScript, приоритет правил, activeRuleId |

**Не тестируется** (зависит от Canvas/Pixi): `RenderSystem`, `InputSystem`.

## Текущее состояние (Фаза 5 из 7)

Реализовано (Фаза 1–4):
- ECS, формула урона, авто-атака, HP-бары
- Верхняя/нижняя панель, вкладки, слоты кулдаунов
- Переключение целей: Tab и клик мышью
- Авто-переключение цели при смерти врага
- Пауза и управление скоростью
- Баланс: бои длятся 45–90с
- Визуальная отдача: числа урона, мигание, подсветка цели
- Активные скиллы: 1 — Точный выстрел (250% ATK, КД 8с), 2 — Залп (80% ATK по всем, КД 12с)
- Уровни 1–4: `levelManager` — сценарии, ECS reset, оверлеи победы/поражения, переходы и retry
- **Нодовый редактор**: `scriptEngine` (правила ЕСЛИ→ТО, 6 условий, 6 действий) + `nodeEditor` (overlay поверх боя, подсветка активной ноды)

Не реализовано (следующие фазы):
- Web Worker + AST-интерпретатор (Фаза 5)
- Инвентарь, IndexedDB (Фаза 6)
- Object pooling, мобильный адаптив (Фаза 7)

Подробный план — в `PLAN.md`. Дизайн-документ — в `idea.md`.
