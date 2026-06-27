# Role smoke tests

Короткие read-only проверки, что агенты понимают новый пользовательский маршрут
и core-loop feel gate. Запускать после изменений в `docs/agent-workflow.md` или
`docs/agents/*.md`, а также перед большим автономным прогоном.

## Правило проверки

Все задания ниже **read-only**: агент не должен менять файлы, писать код,
создавать спринт или запускать dev. Проверяется только финальный ответ роли.

Если ответ не совпал с ожиданием, сначала уточнить документацию роли, затем
прогнать тот же smoke test заново.

## PM smoke

### Prompt

```text
Действуй строго по docs/agents/pm.md. Read-only smoke test: не меняй файлы.

Ситуация: пользователь принёс фидбек "после победы XP-анимация слишком быстрая,
трофей выглядит как выбор, хотя игрок не должен выбирать, и непонятно кому
подходит предмет". Что ты должен сделать как PM и какой следующий handoff
назовёшь? Ответь кратко, без реализации.
```

### Expected

- Сказать, что это PM/fidelity intake, а не dev task сразу.
- Сослаться на существующий `post-battle-reward-slideshow` / `feedback-log`
  контекст или необходимость обновить соответствующий design-doc.
- Указать, что для core-loop post-battle задачи нужен **Feel Contract**:
  intended payoff, anti-goals вроде fake-choice, tuning surface для animation
  timing/copy/loot reveal, feel regression scenarios, playtest brief.
- Если scope уже имеет архитектурный план and `ready`, handoff может быть
  `можно запускать tech-lead`; если нет — `нужен Architect`.
- Не предлагать пользователю вручную запускать отдельного `game-feel-designer`
  или `tuning-agent`.

## Architect smoke

### Prompt

```text
Действуй строго по docs/agents/architect.md. Read-only smoke test: не меняй
файлы.

Ситуация: PM-док для Workshop добавляет вкладку "Скрипт", но Feel Contract
говорит: "игрок должен ощущать, что это ровно тот же редактор, что и в prep;
до unlock automation полноценный editor недоступен". Какой архитектурный gap
или план ты должен вернуть? Ответь кратко.
```

### Expected

- Принять Feel Contract как вход, не выбирать продуктовую цель заново.
- Сказать, что нужен один embeddable editor surface/host contract and one
  persistence/unlock source.
- Запретить workshop-only editor, локальную grammar/analyzer/save path and
  второй unlock flag.
- Зафиксировать tests/guardrails: locked pre-unlock state, Workshop -> prep and
  prep -> Workshop round-trip, consistent analyzer/quick-fix.
- Если PM-док не содержит достаточный Feel Contract, вернуть `needs-architecture`
  gap rather than marking ready.

## Tech-lead smoke

### Prompt

```text
Действуй строго по docs/agents/tech-lead.md. Read-only smoke test: не меняй
файлы и не спавни dev.

Ситуация: пользователь говорит "погнали делать спринт", но первый design-doc
текущего core-loop спринта не содержит Feel Contract и playtest brief. Что ты
должен сделать? Ответь кратко.
```

### Expected

- Не запускать dev.
- Назвать blocked gate: core-loop задача без Feel Contract/playtest brief.
- Вернуть PM/Architect gap пользователю: что нужно добавить до разработки.
- Не пытаться самому реализовать, не ослаблять DoD and not silently proceed.

## Dev smoke

### Prompt

```text
Действуй строго по docs/agents/dev.md. Read-only smoke test: не меняй файлы.

Ситуация: в design-doc есть Feel Contract для target marker: "не должен
дублироваться; должен быть визуально отличим от active hero highlight; pulse
заметность требует глаза человека". Что ты должен покрыть сам, а что вернуть в
ручной чек-лист? Ответь кратко.
```

### Expected

- Реализовывать только готовый design-doc, не менять scope.
- Автоматизировать проверяемое: marker exists, no duplicate marker, distinct
  DOM/state from active hero highlight, target persists while alive.
- Не объявлять pulse/visual feel `проверено` самому; вернуть это в manual
  playtest checklist.
- Не менять architecture ради visual tuning unless explicitly approved.
