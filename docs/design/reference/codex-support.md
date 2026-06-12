---
title: Поддержка Codex
status: done
priority: P2
tags: [tooling, agents]
size: S
---

# Поддержка Codex

## Проблема

Проект содержит инструкции и skills для Claude Code. Без зеркального окружения Codex получает другой контекст, а копии конфигурации могут незаметно разойтись.

## Решение

- Корневые инструкции хранятся в идентичных `AGENTS.md` и `CLAUDE.md`.
- Project skills зеркалируются между `.agents/skills/` и `.claude/skills/`.
- **Роли субагентов**: общее поведение — один источник `docs/agents/<role>.md`; рантайм-определения по платформам: Claude — `.claude/agents/<role>.md` (YAML frontmatter), Codex — `.codex/agents/<role>.toml` (`developer_instructions`). Модели разнятся (Claude: Opus/Sonnet; Codex: gpt-5.5/gpt-5.4) — это в frontmatter, не в общем теле.
- `npm run lint:agent-env` сравнивает: список skills и содержимое пар; набор ролей субагентов; **тело каждой роли** (Claude без frontmatter ≡ Codex `developer_instructions`) и наличие указателя на `docs/agents/<role>.md`.
- Lefthook запускает ту же проверку по staged-содержимому перед каждым коммитом.

## Тест-кейсы

1. Одинаковые инструкции и skills проходят `npm run lint:agent-env`.
2. Изменение только одного корневого файла завершает проверку с ошибкой.
3. Изменение, добавление или удаление skill только для одного агента завершает проверку с ошибкой.
4. Pre-commit проверяет именно staged-версии файлов.
5. Расхождение тела роли (`.claude/agents/<role>.md` vs `.codex/agents/<role>.toml`) или разный набор ролей завершает проверку с ошибкой; разные модели в frontmatter — допустимы.
