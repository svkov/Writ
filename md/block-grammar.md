# Блочная грамматика редактора скриптов

## Проблема

Текущий редактор использует единый dropdown для условия: `ally_hp_low`, `skill_ready`, `enemy_class_support` — тип условия и его параметр смешаны в одном значении. Это приводит к:

- Взрывному росту списка условий при добавлении новых классов/скиллов
- Нечитаемым правилам: `skill_ready_2 → use_skill_2` требует ментального mapping
- Невозможности переиспользовать тип условия с другим параметром без дублирования

## Решение — блочная грамматика

Каждое правило становится структурой:

```
[СУБЪЕКТ] [ПРЕДИКАТ] [ПАРАМЕТР]  →  [ДЕЙСТВИЕ] [ПАРАМЕТР]
```

Правило читается как предложение:

- **Скилл** [💥 Точный выстрел] **готов** → **Использовать** [💥 Точный выстрел]
- **Враг** [любой с классом 🧙 маг] **существует** → **Сменить цель** [на мага]
- **Союзник** [Фрея] **HP ниже** [30%] → **Использовать** [💚 Лечение]

---

## Модель данных

### Новый интерфейс Rule

```typescript
// Субъекты условий
type ConditionSubject =
  | 'skill'          // конкретный скилл персонажа
  | 'current_enemy'  // текущая цель
  | 'any_enemy'      // любой живой враг
  | 'ally'           // союзник (конкретный или "кто-либо")
  | 'self';          // сам персонаж

// Предикаты — зависят от субъекта
type ConditionPredicate =
  | 'is_ready'        // subject=skill
  | 'exists'          // subject=any_enemy, current_enemy
  | 'has_class'       // subject=any_enemy, current_enemy
  | 'hp_below'        // subject=any_enemy, current_enemy, ally, self
  | 'hp_above'        // subject=ally, self
  | 'has_status';     // subject=any_enemy, current_enemy, ally, self (фаза 10)

// Параметры — зависят от предиката
type ConditionParam =
  | { type: 'skill_id'; value: string }           // id скилла из activeSkills
  | { type: 'enemy_class'; value: EnemyClass }    // 'warrior'|'mage'|'support'|'archer'
  | { type: 'percentage'; value: number }         // 0–100
  | { type: 'ally_ref'; value: string | 'anyone' } // charId или 'anyone'
  | null;

// Действия
type ActionType =
  | 'use_skill'       // использовать скилл по id
  | 'switch_target'   // сменить цель
  | 'attack';         // базовая атака

type ActionParam =
  | { type: 'skill_id'; value: string }
  | { type: 'enemy_class'; value: EnemyClass }
  | { type: 'target_priority'; value: 'lowest_hp' | 'highest_hp' | 'any' }
  | null;

interface ConditionBlock {
  subject: ConditionSubject;
  predicate: ConditionPredicate;
  param: ConditionParam;
}

interface ActionBlock {
  type: ActionType;
  param: ActionParam;
}

// Новый Rule — заменяет старый { condition: string, action: string }
interface Rule {
  id: string;
  condition: ConditionBlock;
  action: ActionBlock;
  enabled: boolean;
}
```

### Совместимость скиллов

`ConditionParam.skill_id` и `ActionParam.skill_id` ссылаются на `ActiveSkillEntry.id` из компонента `activeSkills`. Редактор при открытии читает `activeSkills` персонажа и показывает только его скиллы — с иконкой и именем.

---

## UI-компоненты

### ConditionBlock

Три последовательных селектора, каждый следующий появляется после выбора предыдущего:

```
[Субъект ▼]  [Предикат ▼]  [Параметр ▼ или input]
```

**Правила фильтрации:**

| Субъект | Доступные предикаты |
|---------|-------------------|
| Скилл | готов |
| Текущий враг | существует, HP ниже, HP выше, класс |
| Любой враг | существует (с классом), HP ниже |
| Союзник | HP ниже, HP выше |
| Себя | HP ниже, HP выше |

При смене субъекта — предикат и параметр сбрасываются.

### ActionBlock

Два селектора:

```
[Действие ▼]  [Параметр ▼]
```

| Действие | Параметр |
|----------|---------|
| Использовать скилл | Пикер скилла (иконка + имя) |
| Сменить цель | Класс врага / с наименьшим HP / с наибольшим HP |
| Базовая атака | — |

### Skill Picker

Компонент для выбора скилла в condition/action block:

- Сетка кнопок, каждая — иконка (emoji/спрайт) + название скилла
- Показывает только скиллы текущего персонажа (`activeSkills`)
- При hover — тултип: описание, урон, кулдаун
- Выбранный скилл отображается в блоке как: `[иконка] Название`

### Визуальный стиль правила

```
┌─────────────────────────────────────────────────────────┐
│ ⠿  ЕСЛИ  [Скилл ▼]  [💥 Точный выстрел ▼]  [готов]    │
│     ТО   [Использовать ▼]  [💥 Точный выстрел ▼]       │
│                                              [✕ удалить] │
└─────────────────────────────────────────────────────────┘
```

Параметр "готов" не интерактивен (единственный предикат для скилла) — показывается как label, не dropdown.

---

## Иконки скиллов

Скиллы определены в `roster.ts` / `battleSystem.ts`. Добавить поле `icon` в `ActiveSkillEntry`:

```typescript
interface ActiveSkillEntry {
  id: string;
  name: string;
  icon: string;  // emoji: '💥', '🎯', '💚', '🛡', '🌀'
  cooldown: number;
  currentCd: number;
}
```

Иконки также отображаются в слотах кулдаунов (`#tab-skills`) — единая система.

---

## Затронутые файлы

| Файл | Изменение |
|------|-----------|
| `core/scriptEngine.ts` | Новый тип `Rule`, новый `evaluateScript()` для блочной грамматики |
| `ui/nodeEditor.ts` | Полный рефакторинг UI — блочные компоненты вместо dropdown строк |
| `core/battleSystem.ts` | Читает новый формат Rule (через scriptEngine) |
| `core/roster.ts` | Добавить поле `icon` в скиллы персонажей |
| `src/tests/scriptEngine.test.ts` | Обновить тесты под новую модель данных |

---

## Миграция

Старый формат `{ condition: string, action: string }` заменяется полностью. Поскольку скрипты хранятся в памяти (не персистируются между сессиями), обратная совместимость не нужна — старые скрипты просто не загружаются.

Если в будущем добавится персистентность (localStorage/бэкенд), потребуется миграция через маппинг старых строк в новый формат.

---

## Пример готового скрипта (новый формат)

```json
[
  {
    "id": "rule_1",
    "condition": { "subject": "skill", "predicate": "is_ready", "param": { "type": "skill_id", "value": "precise_shot" } },
    "action": { "type": "use_skill", "param": { "type": "skill_id", "value": "precise_shot" } },
    "enabled": true
  },
  {
    "id": "rule_2",
    "condition": { "subject": "any_enemy", "predicate": "has_class", "param": { "type": "enemy_class", "value": "support" } },
    "action": { "type": "switch_target", "param": { "type": "enemy_class", "value": "support" } },
    "enabled": true
  }
]
```
