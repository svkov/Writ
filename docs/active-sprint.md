# Активный спринт

Текущая фаза: **12 — Combat UI Redesign**  
Следующие: Фаза 13 (Дебаг скриптов), Фаза 14 (Процедурный фон)

Архив выполненных фаз — [docs/completed-phases.md](completed-phases.md)  
Бэклог — [docs/backlog.md](backlog.md)

---

## Фаза 12 — Combat UI Redesign

Перестройка экрана боя: убрать трение, сделать скрипт и скиллы видимыми одновременно.

- [ ] **Скрипт справа в бою** — постоянная боковая панель `#battle-script-panel` (~220px) с Flow View текущего персонажа; переключается при смене персонажа в отряде  
  → [docs/design/active/combat-ui-redesign.md](design/active/combat-ui-redesign.md)

- [ ] **Скиллы всегда снизу** — убрать вкладки Q/W/E в режиме боя; нижняя панель = только слоты скиллов + кнопки навигации; всегда открыта  
  → [docs/design/active/combat-ui-redesign.md](design/active/combat-ui-redesign.md)

- [ ] **Кнопки «Назад» и «Заново»** — `◀ Назад` (confirm → карта мира) и `🔄 Заново` (confirm → перезапуск уровня); скрипты не сбрасываются при рестарте  
  → [docs/design/active/combat-ui-redesign.md](design/active/combat-ui-redesign.md)

- [ ] **Иконки атаки Лекаря и Паладина** — в нижней панели показывать слоты с иконкой, кулдауном и прогресс-баром для автономных персонажей; disabled, только для observability  
  → [docs/design/active/combat-ui-redesign.md](design/active/combat-ui-redesign.md)

- [ ] **Drag & drop в экране подготовки** — добавить в `preparationScreen.ts` ручку `⠿` и HTML5 drag & drop для изменения порядка правил  
  ⚠️ Фича была в `nodeEditor.ts` (combat view), пропала когда combat стал read-only. `preparationScreen.ts` имеет свой рендер правил без drag & drop — нужно добавить туда.  
  → [docs/design/active/ui-overhaul.md](design/active/ui-overhaul.md)

### Тест-кейсы фазы 12

- [ ] Открыть бой → правая панель со скриптом видна одновременно со скиллами внизу (не нужно переключать вкладки)
- [ ] Переключить персонажа в отряде → скрипт в правой панели сменился на скрипт нового персонажа
- [ ] Нажать «Назад» во время боя → появился confirm; подтвердить → вернулся на карту мира
- [ ] Нажать «Заново» → confirm → бой перезапустился, скрипты персонажей сохранились
- [ ] Лекарь/Паладин в нижней панели показывают иконку атаки с кулдауном (disabled, только для наблюдения)
- [ ] В экране подготовки перетащить правило за ручку → порядок правил изменился

---

## Фаза 13 — Дебаг скриптов

- [ ] **Дебаг-индикаторы «Почему не сработало»** — рядом с каждым правилом в правой панели боя: 🟢 сработало / 🔴 условие ложно / ⚪ не проверялось / 🟡 действие заблокировано; расширить `EvalStep` полем `failReason`  
  → [docs/design/active/automation-depth.md](design/active/automation-depth.md)

---

## Фаза 14 — Процедурный фон

- [ ] **Процедурный фон поля боя** — `BattleBackground` класс; биомы (луг / лес / руины / крепость / пещера); seed-based генерация; слои: небо, объекты на горизонте, земля, туман  
  → [docs/design/backlog/procedural-background.md](design/backlog/procedural-background.md)
