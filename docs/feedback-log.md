# Лог фидбека игроков

Накапливающийся структурированный store обратной связи от плейтестов — своих сессий и тестеров. Сырые отчёты лежат лослесс в [`docs/playtests/`](playtests/) (`YYYY-MM-DD-<кто>.md`); здесь — **обработанные** пункты со статусом и связью с core-петлёй.

**Перечитывается целиком перед формированием каждого спринта.** Процесс приёма и ритуал приоритизации — в [agent-workflow.md → «Обработка фидбека игроков»](agent-workflow.md#обработка-фидбека-игроков).

**Повторяемость = сила сигнала:** та же проблема из нового отчёта не плодит строку, а добавляет ссылку в «Источник»; в пределах одного влияния повторяющийся пункт идёт выше разового.

**Персона тестера** (целевая ниша / случайный, новичок / опытный) фиксируется в самом отчёте и в индексе [`playtests/`](playtests/). При взвешивании сигнала учитывать, от кого он: боль новичка из целевой ниши на хук-пути весит больше вкусовщины опытного.

## Линза приоритета — core-петля

Приоритет выводится из влияния на петлю, **не** из громкости находки:

> ручное утомляет → редактор → скрипт работает → хочу лучше · мета: упёрся в потолок → улучшил систему → прошёл

- 🔴 **блокирует** — петля не запускается (без этого валидация хука бессмысленна)
- 🟡 **трение** — петля работает, но дороже/неприятнее
- ⚪ **полиш** — петли не касается

**Ступень воронки** (где пункт бьёт) — связывает качественный фидбек с количественной [analytics-funnel](design/reference/analytics-funnel.md): `вход` (открыл) · `→редактор` · `→авто-победа` · `→конец Гл.1` · `вне воронки` (хаб/мета вне 30-мин среза). Если на одной ступени и аналитика показывает обрыв, и фидбек кричит — это приоритет №1.

## Открытые

| ID | Влияние | Ступень | Область | Суть | Источник | Куда |
|----|---------|---------|---------|------|----------|------|
| F-1 | 🔴 | →редактор | balance | уровни проходятся за минуты без сложности → нет трения ручного боя → не возникает потребности в скриптах; после Гл.1 уровни снова проходятся слишком быстро | [PT 2026-06-14](playtests/2026-06-14-sprint25.md) #7; [PT 2026-06-14](playtests/2026-06-14-sprint30.md) #20 | [chapter1-challenge](design/reference/chapter1-challenge.md); нужен follow-up balance Гл.2 |
| F-2 | 🔴 | →авто-победа | onboarding | скрипты предлагаются раньше, чем игрок ощутил боль ручного управления → автоматизация как навязанная UI-фича, а не заслуженный ответ | [PT 2026-06-14](playtests/2026-06-14-sprint25.md) #5 | риск хука; завязан на F-1 + [conversion-moment](design/reference/conversion-moment.md) |
| F-3 | 🟡 | →конец Гл.1 | post-battle | выбор трофея механически работает, но UX остаётся неочевидным: экран ощущается как препятствие между победой и наградой, выделение предмета читается слабо, цвет выбора конфликтует с цветом редкости | [PT 2026-06-14](playtests/2026-06-14-sprint25.md) #1; [PT 2026-06-14](playtests/2026-06-14-sprint30.md) #7; [PT 2026-06-15](playtests/2026-06-15-sprint31.md) #1; [PT 2026-06-17](playtests/2026-06-17-aknika.md) #18; подтверждение пользователя 2026-06-19 | [trophy-choice-ux](design/reference/trophy-choice-ux.md); нужен UX follow-up |
| F-4 | 🟡 | →редактор | content | технические id/геймерская лексика и непонятные подписи в описаниях навыков/трофеев/статов; описание не даёт пользы новичку | [PT 2026-06-14](playtests/2026-06-14-sprint25.md) #6; [PT 2026-06-14](playtests/2026-06-14-sprint30.md) #9; [PT 2026-06-17](playtests/2026-06-17-aknika.md) #8, #9, #21 | [skill-copy-cleanup](design/reference/skill-copy-cleanup.md); [text-registry-and-plain-language](design/backlog/text-registry-and-plain-language.md) |
| F-6 | ⚪ | вне воронки | workshop | дублируются статы в описании навыка (бонус «АТК+2» написан дважды) | [PT 2026-06-14](playtests/2026-06-14-sprint25.md) #3 | [skill-copy-cleanup](design/reference/skill-copy-cleanup.md) (тот же render-путь), спринт 28 |
| F-7 | ⚪→🟡 | вне воронки | workshop | вкладка «Рекруты»/новые союзники читаются плохо: непонятно, что это ростерное действие, а появление новых союзников недостаточно явно | [PT 2026-06-14](playtests/2026-06-14-sprint25.md) #4; [PT 2026-06-14](playtests/2026-06-14-sprint30.md) #5; [PT 2026-06-17](playtests/2026-06-17-aknika.md) #13 | [recruits-global-tab](design/reference/recruits-global-tab.md); нужен IA follow-up |
| F-8 | 🔴 | вход | dx/server | в консоли 404; вероятный источник — клиентские `/e` и `/feedback` без серверного приёмника | [PT 2026-06-14](playtests/2026-06-14-sprint30.md) #1, #8 | [feedback-server](design/reference/feedback-server.md) (спринт 31, отгружено) |
| F-9 | 🔴 | вход | title/storage | титульный экран появляется после клика «Начать», а не как первый экран | [PT 2026-06-14](playtests/2026-06-14-sprint30.md) #2 | [pre-show-flow-fixes](design/reference/pre-show-flow-fixes.md) (спринт 31, отгружено) |
| F-10 | 🟡 | вход | layout | layout не переживает resize/devtools: после F12 и скрытия консоли background/элементы съезжают | [PT 2026-06-14](playtests/2026-06-14-sprint30.md) #3 | [pre-show-flow-fixes](design/reference/pre-show-flow-fixes.md) (спринт 31, отгружено) |
| F-11 | 🟡 | →редактор | preparation | скролл в подготовке мешает настройке: при смене персонажа сбрасывается наверх, само наличие скролла неочевидно | [PT 2026-06-14](playtests/2026-06-14-sprint30.md) #6; [PT 2026-06-17](playtests/2026-06-17-aknika.md) #5 | preparation/editor scroll retention + visible overflow cue |
| F-13 | 🟡 | →редактор | objectives/editor | доп. задания требуют 15–20 кликов и перестройки скриптов всех персонажей под миссию | [PT 2026-06-14](playtests/2026-06-14-sprint30.md) #11 | [team-tactics-editor](design/backlog/team-tactics-editor.md) (за хуком) |
| F-14 | 🟡 | →редактор | editor | нужны переиспользуемые блоки тактики, применимые сразу ко всем персонажам | [PT 2026-06-14](playtests/2026-06-14-sprint30.md) #12 | [team-tactics-editor](design/backlog/team-tactics-editor.md) (за хуком) |
| F-15 | 🟡 | →редактор | editor | в условиях не хватает отрицания «НЕ» для fallback-логики | [PT 2026-06-14](playtests/2026-06-14-sprint30.md) #13 | [team-tactics-editor](design/backlog/team-tactics-editor.md) (за хуком) |
| F-16 | 🟡 | →редактор | editor/combat | сложно задавать приоритеты атаки врагов и командное взаимодействие; базовая модель «текущего врага» неочевидна | [PT 2026-06-14](playtests/2026-06-14-sprint30.md) #14; [PT 2026-06-17](playtests/2026-06-17-aknika.md) #16 | [editor-first-rule-tutorial](design/reference/editor-first-rule-tutorial.md) для copy target model; большая тактика — [team-tactics-editor](design/backlog/team-tactics-editor.md) за хуком |
| F-17 | ⚪ | вне воронки | workshop | overflow в мастерской: у «Жезла восстановления» бейдж «Свободно» выехал за ширину | [PT 2026-06-14](playtests/2026-06-14-sprint30.md) #16 | workshop equipment responsive fix |
| F-18 | 🟡 | вне воронки | progression | быстро заканчиваются навыки у рекрутов и основных героев; нужна более глубокая/видимая прогрессия, список навыков и осмысленные билды | [PT 2026-06-14](playtests/2026-06-14-sprint30.md) #17; [PT 2026-06-17](playtests/2026-06-17-aknika.md) #14 | [hero-progression-depth](design/backlog/hero-progression-depth.md) |
| F-19 | 🔴 | вход | storage | после reload ростер подгрузился, но прогресс карты сбросился; карта пустая/сброшенная | [PT 2026-06-14](playtests/2026-06-14-sprint30.md) #18 | [world-map-persistence](design/reference/world-map-persistence.md) (спринт 31, отгружено) |
| F-20 | 🟡 | вне воронки | economy | после повторного прохождения накапливается много снаряжения и эссенции, непонятно куда тратить и как превратить ресурсы в усиление | [PT 2026-06-14](playtests/2026-06-14-sprint30.md) #19; [PT 2026-06-17](playtests/2026-06-17-aknika.md) #23 | [equipment-essence-sinks](design/backlog/equipment-essence-sinks.md) (за хуком) |
| F-22 | 🟡 | →редактор | storage | после reload карта и ростер сохраняются, но тактика/скрипты и выбранная скорость боя сбрасываются; игрок теряет настройку автоматизации между сессиями | [PT 2026-06-15](playtests/2026-06-15-sprint31.md) #5 | [profile-save-boundaries](design/reference/profile-save-boundaries.md) (спринт 32, отгружено; ждёт перепроверки) |
| F-24 | ⚪ | вне воронки | dx/console | события/логи в консоли дублируют экранный combat log и телеметрию; для внешнего показа консоль выглядит шумной | [PT 2026-06-15](playtests/2026-06-15-sprint31.md) #7 | console logging cleanup / dev-only logs |
| F-25 | 🟡 | вне воронки | endless/ui | HUD Натиска с волнами и рекордами перекрывает панель скриптов; в режиме автоматизации мешает читать правила | [PT 2026-06-15](playtests/2026-06-15-sprint31.md) #8 | endless HUD layout fix |
| F-27 | 🔴 | →редактор | balance | второй уровень слишком сложен для новичка: скачок происходит до уверенного понимания редактора и может остановить путь к первой автоматизации | [PT 2026-06-17](playtests/2026-06-17-aknika.md) #2, #26 | [chapter1-l2-onboarding-balance](design/reference/chapter1-l2-onboarding-balance.md) |
| F-28 | 🔴 | →редактор | onboarding/editor | тактика и составление скриптов слишком сложны без отдельного обучения; редактор не объясняет, как из боевой проблемы собрать правило | [PT 2026-06-17](playtests/2026-06-17-aknika.md) #3 | [editor-first-rule-tutorial](design/reference/editor-first-rule-tutorial.md) |
| F-29 | 🟡 | →редактор | combat-ui | плохо видно, что навык готов, из-за чего игроку сложнее связать кулдаун, действие персонажа и работу скрипта | [PT 2026-06-17](playtests/2026-06-17-aknika.md) #4 | skill readiness readability |
| F-30 | 🟡 | →конец Гл.1 | post-battle | итоги боя закрываются Space, поэтому игрок может случайно пропустить результат/награду | [PT 2026-06-17](playtests/2026-06-17-aknika.md) #1 | post-battle controls follow-up |
| F-31 | 🟡 | →конец Гл.1 | post-battle | тексты после боя повторяются и местами звучат неестественно («На следующем бою...»), экран результата хуже ведёт к следующему шагу | [PT 2026-06-17](playtests/2026-06-17-aknika.md) #6, #17 | post-battle copy pass |
| F-32 | 🔴 | →конец Гл.1 | workshop/progression | непонятно, что после боя надо идти в мастерскую и какие действия там доступны: прокачка статов, инвентарь, покупка персонажей | [PT 2026-06-17](playtests/2026-06-17-aknika.md) #7, #19 | workshop guidance / next-action hints |
| F-33 | 🔴 | →конец Гл.1 | stability | при скролле наверх игра вылетает; нужен repro по экрану и viewport | [PT 2026-06-17](playtests/2026-06-17-aknika.md) #12 | [scroll-crash-repro](design/reference/scroll-crash-repro.md) |
| F-34 | 🟡 | вне воронки | inventory | кнопка фидбека перекрывает «надеть/снять» в инвентаре | [PT 2026-06-17](playtests/2026-06-17-aknika.md) #10 | feedback button safe-area/layout fix |
| F-35 | 🟡 | вне воронки | inventory | в инвентаре видны предметы, которые выбранный персонаж не может надеть; это добавляет шум и невозможные действия | [PT 2026-06-17](playtests/2026-06-17-aknika.md) #22 | inventory filtering |
| F-36 | 🟡 | →редактор | editor | редактор не подсказывает, что прокачанный/полученный навык не используется ни одним правилом | [PT 2026-06-17](playtests/2026-06-17-aknika.md) #20 | unused skill hint in editor |
| F-37 | 🟡 | →редактор | level-preview | превью уровня показывает имена/состав так, что новичок не понимает классы и угрозы врагов; колдун не читается | [PT 2026-06-17](playtests/2026-06-17-aknika.md) #15, #24 | [level-preview-enemy-roles](design/reference/level-preview-enemy-roles.md) |
| F-38 | 🟡 | →конец Гл.1 | campaign | разделение глав непонятно: новые враги появляются без объяснения, и рост сложности/механик не считывается | [PT 2026-06-17](playtests/2026-06-17-aknika.md) #25 | chapter transition / campaign framing |
| F-39 | 🟡 | вход | workshop | мастерская в самом начале привлекает больше внимания, чем бой/ручное управление, и может увести игрока из core-петли до возникновения потребности в автоматизации | [PT 2026-06-17](playtests/2026-06-17-aknika.md) #27 | [level-preview-enemy-roles](design/reference/level-preview-enemy-roles.md) |
| F-40 | 🔴 | →редактор | preparation | подготовка к бою остаётся текстовой и абстрактной: игрок выбирает состав/тактику до того, как увидел реальных врагов, их роли и способности | [PT 2026-06-20](playtests/2026-06-20-owner-redesign.md) #1-#3 | [arena-battle-prep](design/reference/arena-battle-prep.md) |
| F-41 | 🔴 | →авто-победа | editor | действие «атаковать» не наследует найденную условием цель: игрок ожидает удар по магу/лекарю из условия, а движок атакует текущую цель | [PT 2026-06-20](playtests/2026-06-20-owner-redesign.md) #4 | [target-priority-and-actions](design/reference/target-priority-and-actions.md) |
| F-42 | 🔴 | →редактор | editor | приоритет атаки врагов нельзя выразить напрямую; цепочки `сменить цель` слишком неочевидны для стратегии «сначала маг, потом лекарь, потом любой» | [PT 2026-06-20](playtests/2026-06-20-owner-redesign.md) #5-#8 | [target-priority-and-actions](design/reference/target-priority-and-actions.md) |
| F-43 | 🟡 | →конец Гл.1 | post-battle | post-battle перегружен вкладками и статистикой, хотя игроку нужен короткий summary: level up, трофей, задачи, следующий шаг | [PT 2026-06-20](playtests/2026-06-20-owner-redesign.md) #9-#10 | [post-battle-summary-redesign](design/reference/post-battle-summary-redesign.md) |
| F-44 | 🟡 | →конец Гл.1 | workshop | Мастерская требует слишком много кликов для частого действия после боя; UI не ведёт по цепочке к очку навыка, лучшему предмету или рекруту | [PT 2026-06-20](playtests/2026-06-20-owner-redesign.md) #11-#13 | [workshop-fast-upgrades](design/reference/workshop-fast-upgrades.md) |
| F-45 | 🟡 | вне воронки | graphics | рекруты и монстры Главы 2 нуждаются в собственных образах; без них роли и желание пробовать новых героев читаются слабо | [PT 2026-06-20](playtests/2026-06-20-owner-redesign.md) #14 | [chapter2-and-recruits-art-pack](design/reference/chapter2-and-recruits-art-pack.md) |

## Обработано

Сюда уезжает только `проверено` (фикс подтверждён повторным плейтестом) или `отклонено`. Просто «отгружено» остаётся в «Открытых», пока не перепроверено — иначе Исход не замкнут.

| ID | Статус | Что закрыто | Источник | Док |
|----|--------|-------------|----------|-----|
| F-5 | проверено | Мастерская и титул используют единый renderer/визуальную модель; жезл больше не выглядит сломанным | [PT 2026-06-14](playtests/2026-06-14-sprint25.md) #2; [PT 2026-06-14](playtests/2026-06-14-sprint30.md) #4, #15; [PT 2026-06-15](playtests/2026-06-15-sprint31.md) #2, #10; [PT 2026-06-17](playtests/2026-06-17-aknika.md) #11; подтверждение пользователя 2026-06-19 | [hero-renderer-parity](design/reference/hero-renderer-parity.md) |
| F-12 | проверено | Праздник первой авто-победы срабатывает в правильный момент | [PT 2026-06-14](playtests/2026-06-14-sprint30.md) #10; [PT 2026-06-15](playtests/2026-06-15-sprint31.md) #4; подтверждение пользователя 2026-06-19 | [first-auto-win-correctness](design/reference/first-auto-win-correctness.md) |
| F-21 | проверено | Экипированный лук Лиры заменяет базовую винтовку, а не накладывается поверх неё | [PT 2026-06-15](playtests/2026-06-15-sprint31.md) #3; подтверждение пользователя 2026-06-19 | [hero-renderer-parity](design/reference/hero-renderer-parity.md) |
| F-23 | проверено | «Новая игра» больше не протаскивает рекорды Натиска из старого профиля | [PT 2026-06-15](playtests/2026-06-15-sprint31.md) #6; подтверждение пользователя 2026-06-19 | [profile-save-boundaries](design/reference/profile-save-boundaries.md) |
| F-26 | проверено | Титульный экран больше не показывает размытый HUD как фон первого экрана | [PT 2026-06-15](playtests/2026-06-15-sprint31.md) #9; подтверждение пользователя 2026-06-19 | [hero-renderer-parity](design/reference/hero-renderer-parity.md) |
