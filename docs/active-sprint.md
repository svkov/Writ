# Активный спринт

Архив выполненных фаз (со всеми чек-листами тест-кейсов) — [docs/completed-phases.md](completed-phases.md)
Бэклог — [docs/backlog.md](backlog.md)

---

## ⚑ Перед стартом сессии

Запуск, бутстрап из файлов и Definition of Done — в [`docs/agent-workflow.md`](agent-workflow.md#модель-запуска-один-спринт--одна-сессия). **Один спринт = одна сессия.**

Этот файл — рабочий стол: только **текущий спринт** + «Roadmap». Завершённый спринт уезжает в [`completed-phases.md`](completed-phases.md), его блок отсюда удаляется.

---

## Текущий спринт

## Спринт 44 — Линейная Глава 1 и честные ветки навыков

**Тема:** игрок проходит Гл.1 по main path без обязательной арены/гринда, получает понятный следующий шаг после боя и может выбрать настоящую ветку навыков, а не только recommended path.

**Design-doc:** [chapter1-linear-progression-gate](design/active/chapter1-linear-progression-gate.md)

**Задачи:**

- [ ] Зафиксировать main path Главы 1 после Sprint 43: до Крепости/Командира нет скрытого требования арены, optional side quest явно необязателен.
- [ ] Исправить skill tree recommendation/actionable UI: recommended node остаётся подсказкой, но доступная альтернативная ветка Фреи кликабельна и unlock идёт через `canUnlock`.
- [ ] Добавить/уточнить derived next action без нового source of truth: CTA после боя/в хабе ведёт к следующему бою, важному апгрейду или подготовке.
- [ ] Перебалансировать Крепость/Командира под линейный main path после manual-first уровней и обязательных апгрейдов.
- [ ] Покрыть no-arena main path, alternative branch unlock и CTA/recommendation чистыми тестами/E2E; пройти DoD из `docs/agent-workflow.md`.

### Порядок и зависимости

Sprint 44 стартует после принятого Sprint 43 и закрытого codebase-auditor cadence gate от 2026-06-22.

Дальше пакет остаётся последовательным: 44 → 45 → 46. Sprint 45 зависит от progression/unlock результата Sprint 44, потому что первый guided automation lesson должен появиться в новом месте core loop.

### Общие файлы пакета 44–46

| Файл/зона | Почему общий |
|-----------|--------------|
| `src/core/levelManager.ts` | порядок Гл.1, Крепость/Командир, main path availability |
| `src/core/roster.ts` | actionable/recommended helpers, skill points и compatibility |
| `src/core/skillTree.ts` | `canUnlock` остаётся source of truth |
| `src/ui/workshopScreen.ts` | skill tree UI, recommended highlight, primary CTA |
| `src/ui/postBattleOverlay.ts` | next-action/primary CTA после боя |
| `src/tests/e2e/` | main path/no-arena, skill branch choice, CTA flows |

### Тест-кейсы Sprint 44

- [ ] Новый профиль проходит Гл.1 main path до Крепости/Командира без обязательного захода на арену.
- [ ] Optional side quest явно выглядит необязательным и не блокирует основной путь.
- [ ] После боя главный CTA ведёт к следующему осмысленному шагу: next battle, workshop upgrade или preparation.
- [ ] У Фреи при наличии очка навыка можно выбрать доступный узел "Природа", а не только recommended "Свет".
- [ ] Recommended node подсвечивается как совет, но альтернативная доступная ветка кликабельна.
- [ ] `canUnlock` и UI recommendation не расходятся: доступный узел любой ветки кликабелен.
- [ ] Крепость/Командир сложные, но достижимы после линейных обязательных апгрейдов без гринда арены.

## Roadmap

Ближайший блок [Core loop 2.0](design/epics/core-loop-2.md) и стабилизационные спринты 38–42 закрыты функционально, но внешний плейтест lorwok показал P1-разрыв: игроку нужно дольше поиграть руками, затем линейно пройти Гл.1 без обязательного гринда и только после этого получить обученную автоматизацию без пресетов.

Следующий пакет должен пройти architect gate перед разработкой:

| Спринт | Цель | Док |
|--------|------|-----|
| 45 | Первое правило автоматизации навыка без пресетов, с автодополнением и диагностикой | [guided-skill-automation](design/active/guided-skill-automation.md) |
| 46 | Обучение приоритетам атак + параллельная модель правил по умолчанию | [guided-target-priorities-parallel-rules](design/active/guided-target-priorities-parallel-rules.md) |

Технический ускоряющий бэклог остаётся важным, но уступает этому продуктово подтверждённому P1-разрыву до повторной проверки хука.

### Ворота после Core loop 2.0

- **Dogfooding 10-15 минут** — проверить качественный сигнал «хочу ещё» после цикла бой -> награда -> апгрейд.
- **Внешние ворота валидации** — показ ≈20 RU-игрокам по воронке «открыл → редактор → первая авто-победа → закончил Гл.1» с порогами из [launch-plan.md](launch-plan.md): ≥50% ловят авто-победу · ≥30% доходят до конца Гл.1.
- **Спринт текстов для новичков** — отдельный pre-show спринт перед широким RU-показом: вынести пользовательские строки в registry по id и пройти copy без геймерского жаргона ([text-registry-and-plain-language](design/backlog/text-registry-and-plain-language.md), F-4).
- **Контент «10 часов»** остаётся за воротами: главы/экспедиции/глубокая прогрессия расконсервируются только если новая core loop подтверждает хук.
- **Эпик «Сообщество и сеть»** остаётся за горизонтом: шаринг стратегий → shared package → сервер → async PvP → гильдии.
