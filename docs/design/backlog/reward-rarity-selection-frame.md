---
priority: P1
epic: core-loop-2
tags: [ui, post-battle, progression]
size: S
status: ready
---

# reward-rarity-selection-frame — выделение трофея без конфликта с редкостью

## Проблема

Сигналы [F-3](../../feedback-log.md) и [F-51](../../feedback-log.md), усиленные
[PT 2026-06-29 owner](../../playtests/2026-06-29-owner-pm-followup.md) #1:
активный/выбранный трофей подсвечивается цветом, который игрок читает как
редкость предмета. Синий selection state конкурирует с `rare`, а зеленый
`uncommon` становится менее заметен. В момент награды игрок должен считать
"что выпало и насколько это ценно", а не разгадывать, где выбор, а где rarity.

## Гипотеза и success-метрика

Верим, что если развести visual channels — rarity остается цветом предмета, а
выбор показывается отдельной нейтральной рамкой/маркером, — игрок быстрее
считает награду и не путает "выбрано" с "редкое".

Проверим:

- игрок может назвать редкость текущего трофея, даже если он выбран;
- выбранность видна без заливки/подсветки rarity-цветом;
- hover/focus/selected states различаются и не меняют semantic rarity badge;
- post-battle trophy slide и equipment card используют один принцип selection
  channel.

## Решение

### 1. Rarity owns color

Цвет редкости используется только для semantic rarity elements:

- rarity badge / stripe / title accent;
- subtle card accent, если он уже принят в текущем UI;
- текст редкости и иконка/свотч.

Selection не перекрашивает эти элементы и не накладывает поверх них синий/зеленый
fill.

### 2. Selection owns frame

Выбранный/активный предмет показывается отдельным каналом:

- внешняя рамка 2px neutral/gold/white с отступом от rarity stripe;
- corner marker или маленький label `Выбрано`, если нужен текстовый backup;
- keyboard focus может иметь dotted/inner outline, но не совпадает с selected.

Если карточка одновременно hover + selected, hover меняет только elevation/outline
intensity, а selected marker остается стабильным.

### 3. One item-card policy

Применить этот принцип к trophy/reward card first, затем проверить инвентарь и
экипировку как related surface. Не создавать второй visual language для
post-battle и Workshop.

## Feel Contract

**Intended feel.** Трофей читается как награда: игрок сначала видит предмет и
редкость, затем понимает, какой item сейчас активен. Выбор помогает продолжить,
но не подменяет ценность предмета.

**Anti-goals.**

- Не использовать rarity colors для selection state.
- Не делать selected state настолько тонким, что keyboard/Space flow становится
  неочевидным.
- Не вводить prescriptive copy вроде "идеально для Фреи" как замену визуальной
  ясности.
- Не чинить только один экран, оставляя тот же конфликт в equipment cards.

**Tuning surface.**

- Цвет и толщина selection frame.
- Corner marker / label presence.
- Hover/focus outline intensity.
- Card padding so outer frame does not cover rarity stripe.

**Feel regression scenarios.**

- Uncommon предмет выбран: зеленая редкость остается зеленой, selected frame
  читается отдельно.
- Rare предмет не выбран: синий rarity badge не выглядит selected.
- Keyboard focus на невыбранной карточке не выглядит как выбранный трофей.
- Post-battle trophy slide and Workshop equipment card follow the same visual
  policy.

**Playtest brief.** После получения трофея спросить: "какая редкость у предмета
и какой предмет сейчас активен?" Если игрок отвечает через цвет selection frame,
visual channel все еще конфликтует.

## Реализация

- `src/ui/postBattleOverlay.ts` / trophy slide card: selected state becomes
  outer frame/corner marker, not rarity-colored fill.
- `src/ui/lootScreen.ts`, если он еще рендерит выбор трофея: использовать тот же
  class/contract.
- Workshop/equipment item card renderer: проверить shared class names or copy the
  policy only if общего helper нет.
- `src/content/texts.ts`: добавить/переиспользовать short label для selected
  marker только если нужен текстовый backup.
- E2E/visual assertions: проверять DOM/state selectors, а не конкретный цвет,
  если цветов нет в тестовой инфраструктуре.

## Тест-кейсы

- [ ] Получить uncommon трофей -> карточка остается с зеленой редкостью, а
      выбранность видна отдельной рамкой.
- [ ] Получить rare трофей -> синий badge/stripe не является единственным
      признаком selected.
- [ ] Навести мышь и пройти keyboard focus между трофеями -> hover/focus не
      выглядит как выбранность.
- [ ] Открыть экипировку в Мастерской -> выбранный предмет использует тот же
      selection frame, rarity color остается читаемым.

## Открытые вопросы

- Нужен ли текстовый marker `Выбрано` на desktop, или достаточно рамки + corner
  glyph? Для MVP можно начать с рамки и добавить label только если ручная
  проверка покажет слабую читаемость.
