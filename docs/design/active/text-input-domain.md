---
priority: P1
tags: [architecture, ux, input, text]
size: M
status: needs-architecture
---

# text-input-domain — Тексты управления через actionId

## Контекст

Sprint 48 уже выделил `src/core/hotkeys.ts`, но домен текстов ещё не существует:
часть player-facing copy по-прежнему может хранить конкретные кнопки в UI или
старых docs. Это опасно для будущей смены управления и локализации.

Related backlog: [`text-registry-and-plain-language`](../backlog/text-registry-and-plain-language.md).
Этот slice уже уже и должен закрыть только action/hotkey слой.

## Цель

Сделать так, чтобы production UI не хранил пользовательскую правду о кнопках.
Тексты должны ссылаться на `actionId`/slot, а presentation подставляет текущую
физическую клавишу и label.

## Архитектурный план

1. Зафиксировать список action ids для ручного боя, выбора героя, target
   switching, editor/prep actions.
2. Расширить `hotkeys.ts` до маленького Text/Input contract: label, short label,
   hint fragment, slot labels.
3. Заменить production literals в `main.ts`, `uiManager`, `arenaPrepScreen` и
   других активных UI-путях на helper calls.
4. Deprecated `preparationScreen` либо подключить к тому же helper-у, либо
   явно оставить в allowlist как compatibility path с задачей на retirement.
5. Scanner из `domain-test-baseline` подключить к DoD для новых production
   строк управления.

## Что НЕ делаем

- Не переводим всю игру на text registry.
- Не меняем `e.code` routing и текущие хоткеи.
- Не переписываем терминологию навыков/статов, кроме строк, где есть кнопки или
  action labels.

## Проверка

- [ ] `hotkeys.test.ts` покрывает все action labels, которые выводятся в UI.
- [ ] Scanner не находит forbidden hotkey/action literals в production UI.
- [ ] `sprint43`/targeted manual-control E2E остаётся зелёным.
- [ ] `sprint48`/onboarding-copy E2E или targeted equivalent остаётся зелёным.
- [ ] Manual QA: battle hint, skill slots, target switching and prep/editor CTA
      показывают те же кнопки, что реально работают.
