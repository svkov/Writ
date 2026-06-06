# graphics — анимации и визуальная система персонажей

## Подход: процедурная векторная графика (Pixi.js Graphics API)

Всё описывается кодом на TypeScript, без внешних файлов-ассетов. Персонаж — иерархия Pixi `Container` с дочерними `Graphics` объектами (части тела). Анимация = изменение `rotation`, `position`, `scale`, `alpha` этих частей каждый кадр.

Причина выбора над SVG-файлами: инвентарь и костюмы без комбинаторного взрыва ассетов — экипировка рисуется как дочерний слой нужной части тела и анимируется вместе с ней автоматически.

---

## Архитектура персонажа

```
CharacterContainer (Pixi.Container)
  ├── legs        (Graphics)
  ├── body        (Graphics)
  │     └── armorOverlay    (Graphics | null)  ← броня
  ├── head        (Graphics)
  │     └── helmetOverlay   (Graphics | null)  ← шлем
  ├── armRight    (Graphics)  ← вращается при атаке
  │     └── weaponOverlay   (Graphics | null)  ← оружие
  └── particles   (Container) ← эффекты скиллов
```

Метод `drawPart(g, costume)` принимает параметры костюма — цвета, пропорции. Смена костюма = вызов `redraw(newCostume)` без изменения логики анимации.

---

## Состояния и анимации

Каждый персонаж имеет три анимационных состояния:

### idle
- Плавный вертикальный боб: `body.y = Math.sin(t * 1.5) * 2`
- Лёгкое дыхание: `body.scale.y = 1 + Math.sin(t * 1.5) * 0.02`
- Длительность: бесконечная петля ~2с

### attack
- Рывок торса вперёд (`body.x += 10`) и назад
- Замах правой руки (`armRight.rotation` от 0 до -1.2 рад)
- Длительность: 0.3с (в момент нанесения удара — показать число урона)

### spell
- Вспышка цвета тела (tint → белый → обратно)
- Частицы из `particles` контейнера расходятся радиально
- Лёгкое масштабирование вверх (`scale.y *= 1.1`)
- Длительность: 0.5с

---

## Класс CharacterRenderer

```ts
class CharacterRenderer {
  container: Container;
  private state: 'idle' | 'attack' | 'spell' = 'idle';
  private stateTime = 0;

  setState(state: 'attack' | 'spell') {
    this.state = state;
    this.stateTime = 0;
    // по окончании анимации автоматически вернётся в idle
  }

  update(delta: number) {
    this.stateTime += delta;
    switch (this.state) {
      case 'idle':   this.animateIdle(); break;
      case 'attack': this.animateAttack(); break;
      case 'spell':  this.animateSpell(); break;
    }
  }

  equip(slot: 'weapon' | 'armor' | 'helmet', item: ItemVisual | null) {
    // перерисовывает соответствующий overlay
  }

  setCostume(costume: CostumeId) {
    // перерисовывает все части с новыми параметрами цвета/формы
  }
}
```

---

## Экипировка (будущая фича)

Когда появится инвентарь, экипировка добавляется через `equip()`. Overlay рисуется поверх нужной части тела и деформируется вместе с ней:

- **Оружие** → дочерний элемент `armRight` → двигается при замахе
- **Броня** → дочерний элемент `body` → покрывает торс
- **Шлем** → дочерний элемент `head` → сидит на голове

Никакого нового анимационного кода не нужно.

---

## Костюмы (будущая фича)

Костюм — объект с параметрами:
```ts
type CostumeTheme = {
  bodyColor: number;
  skinColor: number;
  accentColor: number;
  weaponShape: 'bow' | 'crossbow' | 'staff'; // для стрелка
}
```

Смена костюма вызывает `redraw()` — все `Graphics.clear()` + перерисовка с новыми параметрами.

---

## Производительность

- Pixi.js использует WebGL: 30 анимаций параллельно — тривиальная нагрузка
- Каждый `update()` только изменяет `rotation`/`position`, не перерисовывает геометрию
- Перерисовка геометрии (`Graphics.clear()` + drawRect и т.д.) только при смене костюма/экипировки

---

## Интеграция с battleSystem

`battleSystem` уже знает когда происходит атака и скилл. Нужно добавить:
- При нанесении удара: `renderer.setState('attack')`
- При активации скилла: `renderer.setState('spell')`
- `renderSystem.ts` вызывает `renderer.update(delta)` каждый кадр

---

## Что меняется в коде

- `src/render/characterRenderer.ts` — новый класс, описанный выше
- `src/render/renderSystem.ts` — заменить прямоугольники на `CharacterRenderer`; вызывать `update(delta)` в game loop
- `src/core/battleSystem.ts` — добавить события при атаке/скилле для триггера анимаций
