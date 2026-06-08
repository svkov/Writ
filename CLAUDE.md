# Automate RPG

Браузерная RPG с механикой автоматизации боя. Игрок начинает с ручного управления, а затем постепенно автоматизирует действия через визуальный нодовый редактор.

## Цикл работы над задачей

```
1. Написать код
2. npm test — убедиться что тесты проходят
3. Запустить сервер: `pkill -f vite; npm run dev` — убить старые инстансы перед запуском
4. Проверить функциональность в браузере, затем остановить сервер (Ctrl+C или `pkill -f vite`)
5. Код-ревью (/code-review)
6. Правки по результатам ревью
7. Подтверждение → git commit
8. Отметить задачу в PLAN.md как [x]
9. Обновить CLAUDE.md: новые файлы/модули в архитектуре, неочевидные паттерны и решения, текущее состояние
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

## Деплой

Продакшн: **http://51.250.89.126** (VM `vspominashka`, id `fhmu9277irq2s7mdku3j` в Yandex Cloud).  
Статика лежит в `/var/www/automate_rpg`, раздаётся nginx.

```bash
# Обычный деплой (обновить статику + reload nginx):
bash deploy.sh fhmu9277irq2s7mdku3j

# Первый деплой на чистый сервер (установить nginx, создать конфиг):
bash deploy.sh --bootstrap fhmu9277irq2s7mdku3j
```

Скрипт делает: `npm ci && npm run build` → tar-пайп dist/ на сервер → `systemctl reload nginx`.

**Требования**: `yc` CLI аутентифицирован (`yc init`), `jq` установлен локально.

**Известный подводный камень**: внутренний heredoc nginx-конфига должен быть `<<'EOF'` (quoted), иначе `$uri` в конфиге раскрывается bash с `set -u` → ошибка `uri: unbound variable`. В deploy.sh это уже исправлено.

Полезные команды для диагностики:
```bash
yc compute ssh --id fhmu9277irq2s7mdku3j -- sudo systemctl status nginx
yc compute ssh --id fhmu9277irq2s7mdku3j -- sudo tail -f /var/log/nginx/automate_rpg_error.log
```

## Архитектура

```
src/
  core/
    ecs.ts              # ECS (Entity-Component-System) — синглтон `ecs`
    components.ts       # интерфейсы компонентов (Transform, Health, Stats, Target, ...)
    battleSystem.ts     # логика боя: урон, кулдауны, скиллы, авто-цель при смерти врага; интеграция scriptEngine; onAllyDefeated callback (не сбрасывается в reset — устанавливается один раз в main.ts)
    inputSystem.ts      # ввод: Tab — цель, 1/2 — скиллы, клик мышью по Canvas
    levelManager.ts     # менеджер уровней: пачка из roster, победа/поражение, прогрессия
    scriptEngine.ts     # движок скриптов: блочная грамматика Rule (ConditionBlock/ActionBlock), evaluateScript() → ScriptAction | null; двухпроходная логика: pass1 применяет switch_target (с кэшем результатов для path), pass2 возвращает первое action-правило; lastEvaluatedPath (EvalStep[]) — path включает switch-правила; CHAR_SKILL_DEFS — статические определения скиллов по charId; SWITCH_TARGET_PARAM_OPTIONS с полем key для стабильной сериализации
    roster.ts           # ростер: CharacterDef/State, XP, level-up, бонусы; синглтон `roster`
  render/
    renderSystem.ts     # Pixi.js: синхронизация ECS → Graphics, HP-бары, имена
  ui/
    uiManager.ts        # DOM-интерфейс: скорость времени, вкладки Q/W/E, слоты кулдаунов, party-tab
    nodeEditor.ts       # нодовый редактор: вставляется в #tab-script, правила, запуск/стоп, подсветка ноды; два вида: «≡ Список» (редактирование) / «⤷ Поток» (flow-диаграмма); в бою read-only, по умолчанию Поток
    flowRenderer.ts     # общая функция renderFlowDiagram(rules, container, charId?) — используется nodeEditor и preparationScreen; charId нужен для отображения имён скиллов
    levelUpScreen.ts    # оверлей выбора бонуса при level-up
    unlockScreen.ts     # оверлей разблокировки нового персонажа
    tooltipSystem.ts    # одноразовые контекстные подсказки; show(id, text, anchorEl?) — fade-in, 6с, клик; seen-state в localStorage (tip_seen_<id>)
  main.ts               # точка входа: инициализирует системы, запускает game loop
```

## ECS

Синглтон `ecs` из `core/ecs.ts`. Компоненты — простые plain objects, добавляются и читаются по строковому ключу.

Ключевые компоненты:
- `transform` — позиция и размер на Canvas (x, y, width, height, color)
- `health` — current / max HP
- `stats` — atk, def, attackCooldown (в секундах)
- `cooldown` — текущий и максимальный кулдаун базовой атаки
- `skill` — навык (тип `attack`, `heal` или `taunt`, значение, кулдаун); используется врагами и союзными Лекарём/Паладином
- `activeSkills` — список активных скиллов игрока (`ActiveSkillEntry[]`): id, name, icon, cooldown, currentCd; только у Стрелка
- `target` — `targetId: string | null` — кого атакует/лечит сущность
- `faction` — `side: 'player' | 'enemy'`
- `name` — отображаемое имя

## Формула урона

```
DMG = ATK * 100 / (100 + DEF)
```

Тик логики боя: 0.1с (10 Hz). Рендер: 60 FPS через Pixi.js ticker.

## Нижняя панель

`#bottom-bar` имеет `position: fixed; bottom: 0` — **перекрывает** игровую область, а не сжимает её. Это позволяет тянуть панель вверх без потери места под бой. Canvas при этом занимает всё пространство ниже top-bar.

Три вкладки (горячие клавиши по физической позиции через `e.code`):
- `KeyQ` → `#tab-skills` — слоты скиллов текущего персонажа
- `KeyW` → `#tab-script` — нодовый редактор (вставляется туда из `nodeEditor.init()`)
- `KeyE` → `#tab-party` — список союзников с HP-барами, клик переключает персонажа

**Конвенция хоткеев**: всегда использовать `e.code` (не `e.key`) — не зависит от раскладки клавиатуры.

## Canvas и координаты

Canvas занимает `#game-container` (flex: 1), а Pixi инициализирован с `resizeTo: window`. Это означает, что логические координаты Pixi равны `window.innerWidth × window.innerHeight`, хотя canvas CSS-размер меньше (минус top-bar 50px; bottom-bar перекрывает, не сжимает).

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
| `scriptEngine.test.ts` | Все условия нового формата (subject/predicate), evaluateScript, двухпроходная логика switch+action, activeRuleId, switch_target в path |
| `roster.test.ts` | CharacterState, XP, level-up, бонусы, разблокировка |

**Не тестируется** (зависит от Canvas/Pixi): `RenderSystem`, `InputSystem`.

## Ростер персонажей

| Персонаж | HP | ATK | DEF | КД | Скилл | Разблокировка |
|----------|----|-----|-----|----|-------|---------------|
| Стрелок | 200 | 12 | 8 | 1.2с | Точный выстрел, Залп | с начала |
| Лекарь | 80 | 5 | 3 | 2.0с | Лечение 20% HP союзника, КД 4с | после ур.2 |
| Паладин | 300 | 8 | 20 | 1.8с | Провокация (все враги на него), КД 6с | после ур.3 |

Пороги XP: `100 * level^1.5` (100 / 282 / 519 / …). XP за победу: уровень × 50.

Только Стрелок имеет `activeSkills` и управляется игроком/scriptEngine.
Лекарь и Паладин действуют автономно через `skill` компонент.

**Ручной режим** (скрипт не запущен): все сущности с компонентом `charId` + `side === 'player'` полностью пассивны. Атака Лиры — только по Space или клику слота ⚔️. Тестовые сущности `charId` не имеют → продолжают авто-атаковать (тесты не ломаются).

**Режим автозапуска**: `PrepResult.autoMode` передаётся через `pendingAutoMode` в `main.ts`. В `onPartyCreated` если `pendingAutoMode === true` → `scriptEngine.start()` + `nodeEditor.syncUI()`. В `onBeforeLoad` всегда вызывается `scriptEngine.stop()` чтобы сбросить состояние между уровнями.

## Паттерн tooltipSystem

Триггеры привязаны к **контексту**, а не к общим UI-событиям:
- `open_editor` — только в `preparationScreen` (не в `uiManager.switchTab`) — иначе срабатывает в бою в режиме read-only
- `first_battle` / `first_win` — только в ручном режиме: проверять `!pendingAutoMode` / `!scriptEngine.isRunning()` перед вызовом, иначе текст «жать Пробел» противоречит авто-режиму
- Тултипы, привязанные к событиям боя (`first_death`, `healer_unlock`), устанавливаются через callbacks battleSystem / вызываются из levelManager

## Блочная грамматика скриптов (Фаза 10, задача 1)

Типы данных в `scriptEngine.ts`:
- `Rule { id, enabled, condition: ConditionBlock, action: ActionBlock }`
- `ConditionBlock { subject: ConditionSubject, predicate: ConditionPredicate, param: ConditionParam | null }`
- `ActionBlock { type: ActionType, param: ActionParam | null }`
- `ScriptAction { type, param, ruleId }` — возвращается из `evaluateScript`

`ConditionSubject`: `skill | current_enemy | any_enemy | ally | self`  
`ConditionPredicate`: `is_ready | exists | has_class | hp_below | hp_above`  
`ActionType`: `attack | use_skill | switch_target | wait`

**Двухпроходная логика `evaluateScript`**: pass 1 находит все switch-правила → применяет `applyTargetSwitch` + кэширует результаты условий в `switchResults`. Pass 2 строит `path[]` в порядке правил (switch-правила берут результат из кэша, не пересчитывают), возвращает первое сработавшее action-правило.

**CHAR_SKILL_DEFS**: статический `Record<string, SkillDef[]>` по charId — используется в UI до создания ECS-сущностей.

**SWITCH_TARGET_PARAM_OPTIONS**: каждый вариант имеет поле `key` (стабильная строка) — используется как `<option value>` вместо индекса, чтобы перестановка вариантов не портила сохранённые правила.

**SkillTag** (`heal | buff | debuff | aoe | taunt | dot | summon`): поле `tags?: SkillTag[]` на `SkillComponent`. Все скиллы с `type: 'heal'` должны иметь `tags: ['heal']` (и у союзных, и у вражеских лекарей). Предикат `has_skill_tag` доступен для субъектов `current_enemy` и `any_enemy`; при null-параметре пишет `console.warn` и возвращает false.

**StatusEffect** (`stun | shield | burn | poison`): компонент `StatusEffectsComponent { effects: StatusEffectInstance[] }` на сущности. `StatusEffectInstance { type, duration, power? }` — для burn/poison `power` = урон/тик; для shield = оставшийся HP щита. Длительность тикает в `update()` (deltaTime); DoT урон — в `processActions()` раз в тик. `appliesStatus?: {type, duration, power?}` на `SkillComponent` — накладывает статус при попадании (только при `damage > 0`). Stun блокирует ВСЕ атаки: авто (`processActions`), ручные (`triggerBasicAttack`, `activateSkill`). Shield поглощает урон через `applyShieldAbsorb()` — вызывается во всех путях нанесения урона. Пассивка Лиры `consecutiveHits` инкрементируется только при `damage > 0` после shield absorb. Вражеские статус-скиллы — поле `statusSkill` в `EnemyConfig`; один враг не может иметь одновременно `heal` и `statusSkill` (ECS хранит один `skill` компонент).

## Текущее состояние (Фаза 10 — в процессе)

Реализовано (Фазы 1–9):
- ECS, формула урона, авто-атака, HP-бары
- Переключение целей: Tab, клик мышью, авто при смерти врага
- Пауза и управление скоростью (0/1x/2x)
- Визуальная отдача: числа урона, мигание, подсветка цели
- Активные скиллы Лиры: 1 — Точный выстрел, 2 — Залп
- Уровни: `levelManager` + `worldMap` (карта узлов), экраны победы/поражения
- **Нодовый редактор**: `scriptEngine` (правила ЕСЛИ→ТО) + `nodeEditor` в вкладке W, drag & drop приоритетов
- **Ростер**: 3 персонажа, XP, level-up, разблокировка
- **Экран подготовки**: выбор пачки + выбор режима (🎮 Вручную / ⚡ Скрипты) + редактор скриптов с переключателем Список/Поток; возвращает `PrepResult.autoMode`
- **Именованные герои**: Лира/Фрея/Эйтан с пассивками
- **Карта мира** + нарративная система (диалоги до/после уровня)
- **Ручной режим**: все герои пассивны, атака только по явному вводу
- **Единая нижняя панель**: Q/W/E вкладки, `position: fixed`, ресайз мышью
- **Script Flow View**: вид «Поток» в вкладке W — диаграмма ЕСЛИ→ТОГДА с коннекторами НЕТ↓, подсветка активного пути в реальном времени, предупреждение о недостижимых правилах (🚫)
- **Онбординг**: `tooltipSystem` — 7 контекстных одноразовых подсказок (first_battle, first_win, first_death, open_editor, first_rule, healer_unlock, paladin_unlock)
- **Теги скиллов**: предикат `has_skill_tag` для `current_enemy` и `any_enemy`; теги на `SkillComponent.tags`; вражеские и союзные лекари имеют `tags: ['heal']`
- **Статус-эффекты**: `stun/shield/burn/poison`; `StatusEffectsComponent`; `appliesStatus` на `SkillComponent`; предикат `has_status` для всех субъектов; уровень 3 — Страж (stun), уровень 4 — Колдун (burn)
- **Тип атаки**: `AttackType = 'melee' | 'ranged' | 'magic'`; поле `attackType?` на `CharacterClassComponent`; предикат `has_attack_type` для субъектов `current_enemy` и `any_enemy`; все враги в уровнях имеют `attackType`; warn если `attackType` задан без `characterClass` в EnemyConfig

Подробный план — в `PLAN.md`. Дизайн-документ — в `idea.md`.
