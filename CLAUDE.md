# Automate RPG

Браузерная RPG с механикой автоматизации боя. Игрок начинает с ручного управления, затем автоматизирует действия через визуальный нодовый редактор.

## Навигация по документации

| Документ | Содержит |
|----------|----------|
| [docs/active-sprint.md](docs/active-sprint.md) | **Текущие задачи** + тест-кейсы |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | ECS, компоненты, паттерны, ScriptEngine, статус-эффекты |
| [docs/product-vision.md](docs/product-vision.md) | Суть игры, механика обучения, UX-принципы |
| [docs/backlog.md](docs/backlog.md) | **Технический бэклог**: фичи и дизайн-доки вне спринта |
| [docs/growth-backlog.md](docs/growth-backlog.md) | **Нетехнический бэклог**: маркетинг, дистрибуция, комьюнити, рост |
| [docs/launch-plan.md](docs/launch-plan.md) | Стратегия запуска: RU-валидация → EN, вертикальный срез |
| [docs/completed-phases.md](docs/completed-phases.md) | Архив фаз 1–11: что и почему сделано так |
| [docs/agent-workflow.md](docs/agent-workflow.md) | Наполнение спринта, frontmatter, триггеры обновления доков, обработка трения |
| [docs/friction-log.md](docs/friction-log.md) | Лог трения: проблемы среды/тестов/доков, найденные агентами |
| [docs/architecture/decision-log.md](docs/architecture/decision-log.md) | Архитектурные решения: accepted/superseded/abandoned, инварианты |
| [docs/audits/codebase-inventory/index.md](docs/audits/codebase-inventory/index.md) | Реестр запусков codebase-auditor: last run, next due, ссылки на отчёты |
| [docs/agents/dev.md](docs/agents/dev.md) | Роль агента-разработчика — активировать через `@docs/agents/dev.md` |
| [docs/agents/pm.md](docs/agents/pm.md) | Роль агента-менеджера — активировать через `@docs/agents/pm.md` |
| [docs/agents/architect.md](docs/agents/architect.md) | Роль агента-архитектора: технический план, boundaries, decision-log — активировать через `@docs/agents/architect.md` |
| [docs/agents/codebase-auditor.md](docs/agents/codebase-auditor.md) | Роль агента-аудитора: периодическая read-only инвентаризация кодовой базы — активировать через `@docs/agents/codebase-auditor.md` |
| [docs/agents/tech-lead.md](docs/agents/tech-lead.md) | Роль агента-тимлида: оркестрация дев-субагентов по спринтам — активировать через `@docs/agents/tech-lead.md` |
| [docs/design/active/](docs/design/active/) | Дизайн-доки активных задач |
| [docs/design/reference/](docs/design/reference/) | Дизайн-доки реализованных систем |
| [docs/design/backlog/](docs/design/backlog/) | Дизайн-доки будущих фич |

## Цикл работы над задачей

```
1. Написать код + тесты для чистой логики
2. npm test — убедиться что тесты проходят
3. pkill -f vite; npm run dev — убить старые инстансы
4. npm run test:e2e — проверить браузерное поведение через Playwright
   (или /verifier-browser для отдельной фичи)
5. /code-review → правки → подтверждение → git commit
6. Отметить задачу в docs/active-sprint.md как [x]
7. Если фаза завершена — перенести в docs/completed-phases.md, начать следующую
```

После каждой фичи — **обязательный коммит**:
```bash
git add <конкретные файлы>
git commit -m "feat: <название фичи>"
```

## Команды

```bash
npm run dev        # dev-сервер на http://localhost:5173/
node server/receiver.mjs # локальный receiver телеметрии на http://127.0.0.1:4001/
npm run build      # tsc + vite build
npm run preview    # превью production-сборки
npm test           # запуск тестов (vitest)
npm run test:watch # тесты в watch-режиме
npm run lint:exports # неиспользуемые named exports в src/
npm run lint:process # guardrails для architect/codebase-auditor: architecture gate, decision-log, inventory registry
npm run test:e2e   # Playwright E2E — браузерные тесты (нужен запущенный dev-сервер)
npm run test:e2e -- --grep "pattern"  # запустить конкретный тест
```

- E2E навигация (`src/tests/e2e/helpers.ts`): `navigateToBattle(page)` — полный флоу от карты мира до боя
- Добавить новый E2E-тест: создать `src/tests/e2e/<feature>.spec.ts`, использовать `navigateToBattle`
- **Не вызывать скилл `/verifier-browser`** — он только возвращает документацию выше. Писать Playwright-тест напрямую и запускать через `npm run test:e2e`.

## Подводные камни для агентов

- **Спринтовая разработка в worktree:** каждый автономный прогон тимлида по спринтам вести в отдельном `git worktree`. Правило: один тимлид-прогон — один worktree и одна dev-ветка. Основной checkout остаётся для PM-документов, приёмки и финального merge в `main`.
- **Fresh Vite для E2E:** перед `npm run test:e2e` всегда делать `pkill -f vite; npm run dev`. Playwright чувствителен к stale dev-server state и может проверять старый bundle.
- **Отдача на ручное тестирование:** когда агент/тимлид говорит пользователю “готово, можно проверять”, fresh dev-server и telemetry receiver должны быть подняты из соответствующего worktree. Запуск: `pkill -f vite`, затем `npm run dev` и в отдельной сессии `node server/receiver.mjs`. В финальном отчёте должны быть URL игры (`http://localhost:5173/` или новый порт, если 5173 занят), receiver URL (`http://127.0.0.1:4001/`) и путь к `server/data/events.ndjson`.
- **Sandbox и проверки:** `npm test`, `npm run build`, `npm run dev`, `npm run test:e2e`, `git add/commit` могут требовать escalated permissions, потому Vite/Vitest пишут cache/temp-файлы. Это нормальный путь, а не повод обходить проверки.
- **Шум Node/Vitest:** `ExperimentalWarning: localStorage is not available because --localstorage-file was not provided` сейчас неблокирующий; тесты должны оставаться зелёными.
- **Визуальные проверки:** не пытаться делать Playwright screenshots через Node REPL в read-only sandbox, он может падать на `mkdtemp/EPERM`. Для автоматической проверки использовать штатный `npm run test:e2e`; ручной визуал оставлять в отчёте/долге.

## Деплой

Продакшн: **http://51.250.89.126** (VM `vspominashka`, id `fhmu9277irq2s7mdku3j`, Yandex Cloud). Только по явной просьбе.

```bash
bash deploy.sh fhmu9277irq2s7mdku3j           # обычный деплой
bash deploy.sh --bootstrap fhmu9277irq2s7mdku3j  # первый деплой на чистый сервер
```

Подводный камень: heredoc внутри deploy.sh должен быть `<<'EOF'` (quoted), иначе `$uri` раскрывается bash → ошибка `uri: unbound variable`. Уже исправлено.

## Ключевые конвенции

- **Хоткеи**: всегда `e.code`, не `e.key` — не зависит от раскладки клавиатуры
- **Дизайн-доки**: перед реализацией фичи создать файл в `docs/design/active/`; после реализации переместить в `reference/`
- **Тесты**: покрывать только чистую логику (без Canvas/Pixi); DOM-зависимый код не тестируется
- **Комментарии в коде**: только когда WHY неочевиден — скрытое ограничение, обходной путь, неожиданный инвариант
