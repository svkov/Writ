---
name: verifier-browser
description: Запускает Playwright E2E-тесты для проверки браузерных UI-фич проекта.
---

# Skill: verifier-browser

Запускает Playwright E2E-тесты для проверки браузерных фич. Использовать после любого изменения UI — вместо написания ad-hoc скриптов в `/tmp/`.

---

## Когда использовать

- После добавления новой UI-фичи (панель, индикаторы, оверлей)
- При проверке взаимодействия компонентов в реальном браузере
- Вместо ручного `/verify` с временными `.mjs` файлами

---

## Как запускать

```bash
# Убедиться, что dev-сервер запущен (webServer в playwright.config.ts делает это автоматически)
pkill -f vite; npm run dev &
sleep 2

# Все E2E-тесты
npm run test:e2e

# Конкретная фича (по имени теста или группы)
npm run test:e2e -- --grep "combat log"
npm run test:e2e -- --grep "debug indicators"
npm run test:e2e -- --grep "death entry"
```

---

## Структура

| Файл | Назначение |
|------|------------|
| `playwright.config.ts` | Конфиг: baseURL, headless, webServer |
| `src/tests/e2e/helpers.ts` | `navigateToBattle(page)` — полный флоу от карты мира до активного боя |
| `src/tests/e2e/battle.spec.ts` | Тесты: combat log, debug indicators |

---

## Добавить новый тест

Создать `src/tests/e2e/<feature>.spec.ts`:

```typescript
import { test, expect } from 'playwright/test';
import { navigateToBattle } from './helpers';

test('my feature works', async ({ page }) => {
  await navigateToBattle(page);         // карта мира → бой
  await page.waitForTimeout(2000);      // дать бою поработать

  const el = page.locator('#my-element');
  await expect(el).toBeVisible();
  // ...
});
```

---

## Навигационный флоу (helpers.navigateToBattle)

1. `page.goto('/')` — загрузить страницу
2. Закрыть начальные оверлеи (unlock, dialogue)
3. Кликнуть на ноду карты мира (по умолчанию "Дорога разбойников")
4. Кликнуть **НАЧАТЬ** на сайд-панели карты — это разрешает `showWorldMap()`
5. На экране подготовки включить авторежим → кликнуть **НАЧАТЬ БОЙ**
6. Закрыть нарративные диалоги (`dismissDialogs`)
7. `waitForFunction` пока `#bottom-bar` не получит класс `battle-mode`

⚠️ **Два НАЧАТЬ** — одно на карте мира, второе на экране подготовки. Типичная ошибка — кликнуть только раз.

---

## Результат

```
Running 5 tests using 1 worker

  ✓  combat log › panel is visible and shows attack entries  (11.4s)
  ✓  combat log › expands to 160px and shows timestamps      (11.3s)
  ✓  combat log › collapses back to 46px                     (10.5s)
  ✓  combat log › death entry appears in red                 (15.8s)
  ✓  debug indicators › rule indicators are populated        (10.8s)

  5 passed (60s)
```

---

## Важно: nodeEditor в бою в flow-режиме

`setReadOnly(true)` (вызывается из `onPartyCreated`) переключает nodeEditor в **flow view**.
Тест, проверяющий `.rule-indicator` (list-view), должен сначала нажать `#view-list-btn`:

```typescript
await page.evaluate(() => document.getElementById('view-list-btn')?.click());
await page.waitForTimeout(500);
```
