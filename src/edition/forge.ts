import { currentFame, discountNote } from './reputation';
import { purchasePrice } from '../core/commerce';
import { text } from '../content/texts';
import { getEquipmentItem, getEquipmentVisual } from '../core/equipment';
import { masteryEffect } from '../core/artifacts';
import { buildHeroActionViewModel, buildHeroStartingActions } from '../core/heroActionViewModel';
import { roster, type CharacterState } from '../core/roster';
import { getTree, type BranchAscensionStatus } from '../core/skillTree';
import type { CharacterScript } from '../core/scriptEngine';
import type { WorkshopScreenOptions } from '../ui/workshopScreen';
import { createCharacterPreview } from '../ui/characterPreview';
import { createEquipmentPanel, type InventoryFilter } from '../ui/equipmentScreen';
import { createEditorSurfaceSession } from '../ui/scriptEditorSurface';
import { itemIcon, itemCaption } from '../ui/itemArt';
import { skillGraph } from './skillGraph';
import { createQuickEditor } from './quickEditor';
import { battlePortrait } from './portraits';
import { merchant } from './merchant';
import { el, button, sign } from './forgeParts';
import './forge.css';

type Page = NonNullable<WorkshopScreenOptions['initialSection']>;
const tabs = [
  ['characters', 'Герой'],
  ['skills', 'Навыки'],
  ['equipment', 'Снаряжение'],
  ['script', 'Приказы'],
  ['merchant', 'Торговец'],
] as const;
const slotNames = { weapon: 'Оружие', armor: 'Доспех', relic: 'Реликвия' };
const roles = { archer: 'Стрелок', warrior: 'Воин', support: 'Поддержка', mage: 'Маг' };

function model(id: string, width: number) {
  return createCharacterPreview({ charId: id, width, height: width });
}

function rankButton(status: BranchAscensionStatus, onClick: () => void) {
  const { step, nextCost, capstoneUnlocked } = status;
  const missing = (nextCost ?? 0) - roster.getEssence();
  const label = !capstoneUnlocked
    ? 'Изучи последнее умение ветки'
    : !nextCost
      ? 'Ветка возвышена'
      : missing > 0
        ? 'Не хватает ' + missing + ' эсс.'
        : 'Возвысить за ' + nextCost + ' эсс.';
  const rank = button('fg-primary', label, onClick);
  rank.dataset.branchAscensionBuy = status.branchId;
  rank.disabled = !status.canPurchase;
  const card = el('div', 'fg-rank');
  card.dataset.branchAscension = status.branchId;
  const title = el('strong', '', 'Возвышение');
  const count = el('span', '', step + '/' + status.maxSteps);
  count.dataset.branchAscensionStep = status.branchId;
  title.prepend(sign('rank'));
  title.append(count);
  const effect = el(
    'p',
    '',
    step === status.maxSteps
      ? 'Всего ' + masteryEffect(status.branchId, step)
      : 'За ступень ' + status.effectDescription,
  );
  effect.dataset.branchAscensionEffect = status.branchId;
  card.append(title, effect);
  const reward = getEquipmentItem('master_' + status.charId);
  if (reward && !roster.hasItem(reward.id)) {
    const row = el('div', 'fg-reward');
    const info = el('div');
    info.append(el('strong', '', 'На 3-й ступени · ' + reward.name), el('p', '', itemCaption(reward)));
    row.append(itemIcon(reward.id), info);
    card.append(row);
  }
  card.append(rank);
  return card;
}

function heroPage(
  state: CharacterState,
  open: (tab: Page, node?: string) => void,
  options: WorkshopScreenOptions,
  openSlot: (filter: InventoryFilter) => void,
) {
  const { id } = state;
  const hero = roster.getDef(id)!;
  const stats = roster.getEffectiveStats(id)!;
  const sheet = el('div', 'fg-profile');
  const stage = el('div', 'fg-stage');
  const caption = el('div', 'fg-name');
  caption.append(
    el('small', 'fg-label', roles[hero.characterClass] + ' · Уровень ' + state.level),
    el('h2', '', hero.name),
  );
  const figure = el('div', 'fg-figure');
  figure.append(model(id, 340));
  const progress = el('progress');
  progress.max = roster.xpThreshold(state.level);
  progress.value = state.xp;
  progress.setAttribute('aria-label', 'Опыт до следующего уровня');
  const xp = el('div', 'fg-xp');
  xp.append(el('span', '', 'Опыт'), el('span', '', state.xp + ' / ' + progress.max), progress);
  stage.append(caption, figure, xp);
  const statsRow = el('div', 'fg-stats');
  for (const [name, label, value] of [
    ['hp', 'Здоровье', stats.maxHp],
    ['equipment', 'Урон', stats.atk],
    ['defense', 'Защита', stats.def],
    ['time', 'Атака', stats.attackCooldown],
  ] as const) {
    const stat = el('div');
    stat.append(
      sign(name),
      el('strong', '', value.toLocaleString('ru') + (name === 'time' ? ' с' : '')),
      el('small', '', label),
    );
    statsRow.append(stat);
  }
  stage.append(statsRow);
  if (options.onArrival && id !== 'archer' && !id.startsWith('crafted')) {
    const memory = button('fg-link', text('workshop.hero.memory'), () => void options.onArrival!(id));
    memory.dataset.heroMemory = id;
    stage.append(memory);
  }
  const main = el('div', 'fg-summary');
  const activeGear = el('div', 'fg-panel');
  const loadout = el('div', 'fg-loadout');
  for (const slot of ['weapon', 'armor', 'relic'] as const) {
    const item = getEquipmentItem(state.equipment[slot]);
    const cell = button('fg-slot', '', () => openSlot(slot));
    cell.title = item ? itemCaption(item) : 'Подобрать снаряжение';
    const meta = el('span');
    const mark = el('i');
    mark.append(sign(slot === 'weapon' ? 'equipment' : slot === 'armor' ? 'defense' : 'gem'));
    meta.append(el('small', '', slotNames[slot]), el('strong', '', item?.name ?? 'Выбрать'));
    cell.append(item ? itemIcon(item.id) : mark, meta);
    loadout.append(cell);
  }
  activeGear.append(el('h3', '', 'Снаряжение'), loadout);
  const passive = el('div', 'fg-passive');
  passive.append(sign('star'), el('strong', '', hero.passiveName), el('span', '', hero.passiveDesc));
  const skills = el('div', 'fg-panel');
  const heading = el('div', 'fg-line');
  const points = button(
    'fg-link',
    state.skillPoints ? 'Изучить · ' + state.skillPoints + ' очк.' : 'К навыкам',
    () => open('skills'),
  );
  points.append(sign('arrow'));
  heading.append(el('h3', '', 'Умения в бою'), points);
  skills.append(heading, passive);
  for (const action of buildHeroActionViewModel(id).actions) {
    const detail = el('div', 'fg-ability');
    detail.append(
      el('span', 'fg-emblem', action.icon),
      el('strong', '', action.name),
      el('small', '', action.cooldown.toLocaleString('ru') + ' с'),
      el(
        'p',
        '',
        action.kind === 'basic' ? stats.atk.toLocaleString('ru') + ' урона за удар' : action.description,
      ),
    );
    skills.append(detail);
  }
  const reward = getEquipmentItem('master_' + id);
  if (!reward) {
    const dossier = el('div', 'fg-dossier');
    dossier.dataset.workshopHero = 'true';
    dossier.append(stage,activeGear);
    main.append(skills);
    sheet.append(dossier, main);
    return sheet;
  }
  const owned = roster.hasItem(reward.id);
  const tree = getTree(id)!;
  const best = tree.branches
    .map(({ id: branch }) => roster.getBranchAscensionStatus(id, branch)!)
    .sort((a, b) => b.step - a.step || Number(b.capstoneUnlocked) - Number(a.capstoneUnlocked))[0];
  const personal = button('fg-prize', '', () =>
    owned ? openSlot('relic') : open('skills', best.capstoneNodeId),
  );
  personal.dataset.heroRelic = reward.id;
  const target = el('span');
  const condition = owned ? 'Личная реликвия · Получена' : 'Возвысь любую ветку до 3-й ступени';
  target.append(
    el('small', 'fg-label', condition),
    el('strong', '', reward.name),
    el('span', '', itemCaption(reward)),
  );
  personal.append(itemIcon(reward.id), target, sign('arrow'));
  const loadoutHero = el('div', 'fg-dossier');
  loadoutHero.dataset.workshopHero = 'true';
  loadoutHero.append(stage, activeGear);
  main.append(skills, personal);
  sheet.append(loadoutHero, main);
  return sheet;
}

function recruits(options: WorkshopScreenOptions, onHire: (id: string) => void) {
  const grid = el('div', 'fg-recruits');
  const fame = currentFame();
  for (const hero of roster.getRecruitable()) {
    if (roster.getState(hero.id)?.unlocked) continue;
    const card = el('article', 'fg-panel');
    card.dataset.recruitCard = hero.id;
    const target = el('div', 'fg-recruit-stage');
    target.dataset.recruitPreview = hero.id;
    target.append(model(hero.id, 206));
    card.append(
      target,
      el('small', 'fg-label', roles[hero.characterClass]),
      el('h3', '', hero.name),
      el('strong', '', hero.passiveName),
      el('p', 'fg-mute', hero.passiveDesc),
    );
    for (const action of buildHeroStartingActions(hero.id).filter((a) => a.kind === 'skill')) {
      card.append(el('strong', '', action.name), el('p', 'fg-mute', action.description));
    }
    const price = purchasePrice(hero.recruitCost!, fame);
    const recruit = button('fg-primary', 'Нанять за ' + price + ' эсс.', () => {
      if (!roster.recruit(hero.id, fame)) return;
      onHire(hero.id);
      void options.onArrival?.(hero.id);
    });
    recruit.dataset.recruitHire = hero.id;
    recruit.disabled = roster.getEssence() < price;
    card.append(recruit);
    if (recruit.disabled)
      card.append(el('small', 'fg-mute', 'Не хватает ' + (price - roster.getEssence()) + ' эсс.'));
    grid.append(card);
  }
  if (!grid.childElementCount) grid.append(el('p', 'fg-empty', 'Все наёмники уже в отряде.'));
  grid.prepend(el('p', 'fg-discount', discountNote(fame)));
  return grid;
}

export function showForge(
  options: WorkshopScreenOptions,
  defaultScriptForChar: (id: string) => CharacterScript,
) {
  const editor = createEditorSurfaceSession({
    automationUnlocked: () => options.automationUnlocked ?? roster.isAutomationUnlocked(),
    lockReason: () => options.automationLockReason ?? text('workshop.script.lockedBody'),
    getScriptForChar: options.getScriptForChar,
    onScriptChanged: options.onScriptChanged,
    defaultScriptForChar,
  });
  const quickEditor = options.quickEditor ?? createQuickEditor().quickEditor;
  return new Promise<void>((resolve) => {
    const { vendor } = options;
    if (!vendor) {
      roster.readWorkshopNews();
      document.body.classList.remove('workshop-news');
    }
    let page: Page =
      vendor === 'broker'
        ? 'recruits'
        : vendor === 'tikhon'
          ? 'merchant'
          : options.initialSection === 'recruits'
            ? 'characters'
            : (options.initialSection ?? 'characters');
    let selected =
      roster.getUnlocked().find((s) => s.id === options.initialCharId) ?? roster.getUnlocked()[0];
    let filter: InventoryFilter = 'all';
    let node: string | null = null;
    const overlay = el('div', 'writ-workshop fg');
    const header = el('header', 'fg-header');
    const close = button(
      'fg-back',
      vendor ? 'В Арден' : (options.closeLabel ?? text('workshop.close.map')),
      () => {
        if (vendor === 'tikhon' && page === 'equipment') return open('merchant');
        overlay.remove();
        resolve();
      },
    );
    close.dataset.workshopClose = 'true';
    const wallet = el('div', 'fg-wallet');
    wallet.dataset.workshopEssence = 'true';
    wallet.title = 'Запас эссенций';
    const title = el('h1', '', 'Мастерская');
    if (vendor) {
      overlay.dataset.vendor = vendor;
      title.textContent = vendor === 'broker' ? 'Миньоны Левона' : 'Лавка Тихона';
    } else title.dataset.textId = 'workshop.title';
    header.append(close, title, wallet);
    const body = el('div', 'fg-body');
    const rail = el('aside', 'fg-party');
    const workspace = el('div', 'fg-workspace');
    const nav = el('nav', 'fg-nav');
    nav.dataset.workshopTabs = 'true';
    const content = el('div', 'fg-content');
    if (!vendor) {
      workspace.append(nav);
      body.append(rail);
    }
    workspace.append(content);
    body.append(workspace);
    overlay.append(header, body);
    document.body.append(overlay);
    const portraits = new Map<string, HTMLElement>();
    function select(id: string, tab: Page = page === 'recruits' ? 'characters' : page) {
      selected = roster.getState(id)!;
      node = null;
      filter = 'all';
      open(tab);
    }
    function refresh() {
      wallet.replaceChildren(sign('gem'), String(roster.getEssence()), el('small', '', 'эсс.'));
      if (vendor) return;
      const actionables = roster.getWorkshopActionables();
      const upgrades = new Set(actionables.filter((a) => a.kind === 'equipment').map((a) => a.charId));
      rail.replaceChildren(el('p', 'fg-label', 'Отряд'));
      for (const state of roster.getUnlocked()) {
        const def = roster.getDef(state.id)!;
        const pick = button('fg-member', '', () => select(state.id));
        pick.dataset.workshopRoster = state.id;
        pick.setAttribute('aria-pressed', String(selected.id === state.id && page !== 'recruits'));
        const labels = el('span');
        labels.append(
          el('strong', '', def.name),
          el('small', '', roles[def.characterClass] + ' · ' + state.level),
        );
        const key = state.id + JSON.stringify(state.equipment);
        const pic = portraits.get(key) ?? el('span', 'fg-face');
        pick.append(pic, labels);
        if (state.skillPoints || upgrades.has(state.id)) {
          const badge = el('b', 'fg-flag', state.skillPoints ? String(state.skillPoints) : '');
          if (!state.skillPoints) badge.append(sign('equipment'));
          badge.title = state.skillPoints ? 'Очки навыков' : 'Доступно улучшение снаряжения';
          badge.dataset.workshopAttentionBadge = state.skillPoints ? 'skills' : 'equipment';
          pick.dataset.workshopAttentionHero = 'true';
          pick.append(badge);
        }
        rail.append(pick);
        if (!portraits.has(key)) {
          battlePortrait(pic, { charId: state.id, equipmentVisual: getEquipmentVisual(state.equipment) });
          portraits.set(key, pic);
        }
      }
      if (roster.getRecruitable().some((h) => !roster.getState(h.id)?.unlocked)) {
        rail.append(el('small', 'fg-hire', 'Наём у Левона · Зелёный тракт'));
      }
      nav.replaceChildren();
      for (const [name, label] of tabs) {
        const tab = button('fg-tab', label, () => open(name));
        tab.dataset.workshopTab = name;
        tab.setAttribute('aria-pressed', String(page === name));
        tab.prepend(sign(name));
        if (name === 'skills' && selected.skillPoints)
          tab.append(el('b', 'fg-flag', String(selected.skillPoints)));
        if (name === 'script' && editor.getLockState().readOnly) tab.dataset.workshopTabLocked = 'true';
        if (name === 'equipment' && upgrades.has(selected.id))
          tab.dataset.workshopAttentionSection = 'equipment';
        nav.append(tab);
      }
      const active = rail.querySelector('[aria-pressed=true]');
      active?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      nav.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }

    function open(tab: Page, focus?: string) {
      if (focus) node = focus;
      if (vendor === 'tikhon') {
        title.textContent = tab === 'equipment' ? 'Снаряжение' : 'Лавка Тихона';
        close.textContent = tab === 'equipment' ? 'В лавку' : 'В Арден';
      }
      page = tab;
      overlay.dataset.forgePage = tab;
      content.replaceChildren();
      content.scrollTop = 0;
      refresh();
      const id = selected.id;
      if (tab === 'characters')
        content.append(
          heroPage(selected, open, options, (slot) => {
            filter = slot;
            open('equipment');
          }),
        );
      if (tab === 'merchant')
        content.append(merchant(id, refresh, (hero) => select(hero, 'equipment'), vendor === 'tikhon'));
      if (tab === 'recruits') content.append(recruits(options, () => open('recruits')));
      if (tab === 'equipment') {
        content.append(
          createEquipmentPanel({
            activeCharId: id,
            filter,
            onActiveCharChange: select,
            onEquipmentChanged: (activeFilter) => {
              const scroll = content.scrollTop;
              filter = activeFilter;
              open('equipment');
              content.scrollTop = scroll;
            },
          }),
        );
      }
      if (tab === 'skills') {
        const tree = getTree(id)!;
        content.append(
          skillGraph({
            tree,
            state: selected,
            selectedNodeId: node,
            onSelect: (value) => {
              node = value;
            },
            onLearn: refresh,
            ascension: (detail, branch) => {
              const status = roster.getBranchAscensionStatus(id, branch);
              if (!status) return;
              const update = () => {
                if (!roster.ascendBranch(id, branch)) return;
                refresh();
                const next = roster.getBranchAscensionStatus(id, branch)!;
                const replace = rankButton(next, update);
                const reward = getEquipmentItem('master_' + id)!;
                if (next.step === next.maxSteps) {
                  const jump = button('fg-link', 'В рюкзаке · ' + reward.name, () => {
                    filter = 'relic';
                    open('equipment');
                  });
                  jump.prepend(itemIcon(reward.id));
                  replace.append(jump);
                }
                detail.querySelector('[data-branch-ascension]')?.replaceWith(replace);
                replace.scrollIntoView({ block: 'nearest' });
              };
              detail.append(rankButton(status, update));
            },
          }),
        );
      }
      if (tab === 'script') {
        const lock = editor.getLockState();
        if (lock.readOnly) {
          const message = el('p', 'fg-empty', lock.lockReason);
          message.dataset.workshopScriptLocked = 'true';
          content.append(message);
        } else {
          const board = quickEditor({
            charId: id,
            enemyNames: options.enemyNames ?? [],
            read: () => editor.readScript(id),
            apply: (next) => editor.commitScript(id, next),
          });
          board.dataset.workshopScript = 'true';
          content.append(board);
        }
      }
    }
    open(page);
  });
}
