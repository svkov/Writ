import { roster } from '../core/roster';
import { canUnlock, describeSkillNode, getTree, type SkillNode } from '../core/skillTree';
import { renderSkillTree } from './skillTreeScreen';
import { createEquipmentPanel } from './equipmentScreen';
import { createCharacterPreview } from './characterPreview';

type WorkshopSection = 'characters' | 'skills' | 'equipment' | 'recruits';

export interface WorkshopScreenOptions {
  closeLabel?: string;
  initialCharId?: string;
  initialSection?: WorkshopSection;
}

const SECTION_LABELS: Record<WorkshopSection, string> = {
  characters: 'Персонажи',
  skills: 'Навыки',
  equipment: 'Экипировка',
  recruits: 'Рекруты',
};

const HERO_SECTIONS: WorkshopSection[] = ['characters', 'skills', 'equipment'];
const ROSTER_SECTIONS: WorkshopSection[] = ['recruits'];

const CLASS_LABELS = {
  archer: 'Стрелок',
  support: 'Поддержка',
  mage: 'Маг',
  warrior: 'Воин',
} as const;

export function showWorkshopScreen(options: WorkshopScreenOptions = {}): Promise<void> {
  return new Promise(resolve => {
    const {
      closeLabel = '← На карту',
      initialCharId,
      initialSection = 'characters',
    } = options;

    const overlay = document.createElement('div');
    overlay.style.cssText = [
      'position:fixed', 'inset:0', 'background:#090f18', 'z-index:500',
      'display:flex', 'flex-direction:column',
      'font-family:system-ui,-apple-system,sans-serif', 'color:#fff',
    ].join(';');

    const header = document.createElement('div');
    header.style.cssText = [
      'padding:18px 24px',
      'border-bottom:1px solid #1a2536',
      'display:flex',
      'align-items:center',
      'gap:16px',
      'flex-shrink:0',
      'background:linear-gradient(180deg,#0f1622,#0b111b)',
    ].join(';');

    const titleWrap = document.createElement('div');
    titleWrap.style.cssText = 'display:flex;flex-direction:column;gap:4px;flex:1;';
    const title = document.createElement('div');
    title.style.cssText = 'font-size:22px;font-weight:bold;color:#f1c40f;letter-spacing:.04em;';
    title.textContent = 'МАСТЕРСКАЯ';
    const subtitle = document.createElement('div');
    subtitle.style.cssText = 'font-size:12px;color:#7890ac;';
    subtitle.textContent = 'Дом для долгой настройки: герои, навыки, экипировка и найм.';
    titleWrap.append(title, subtitle);
    header.appendChild(titleWrap);

    const essenceBadge = document.createElement('div');
    essenceBadge.dataset.workshopEssence = 'true';
    essenceBadge.style.cssText = 'padding:8px 12px;border-radius:999px;background:#142133;color:#8fd3ff;font-size:12px;font-weight:bold;';
    header.appendChild(essenceBadge);

    const backBtn = document.createElement('button');
    backBtn.textContent = closeLabel;
    backBtn.style.cssText = [
      'background:transparent;color:#aaa;border:1px solid #333;',
      'border-radius:7px;padding:8px 14px;font-size:13px;cursor:pointer;',
      'transition:color .12s,border-color .12s;',
    ].join('');
    backBtn.addEventListener('mouseover', () => { backBtn.style.color = '#fff'; backBtn.style.borderColor = '#555'; });
    backBtn.addEventListener('mouseout', () => { backBtn.style.color = '#aaa'; backBtn.style.borderColor = '#333'; });
    backBtn.addEventListener('click', () => { overlay.remove(); resolve(); });
    header.appendChild(backBtn);
    overlay.appendChild(header);

    const body = document.createElement('div');
    body.style.cssText = 'display:flex;flex:1;overflow:hidden;';
    overlay.appendChild(body);

    const leftPanel = document.createElement('div');
    leftPanel.style.cssText = [
      'width:210px;flex-shrink:0;background:#0b111b;',
      'border-right:1px solid #182233;',
      'display:flex;flex-direction:column;padding:14px 10px;gap:8px;overflow-y:auto;',
    ].join('');
    body.appendChild(leftPanel);

    const rightPanel = document.createElement('div');
    rightPanel.style.cssText = 'flex:1;padding:20px 24px;overflow-y:auto;';
    body.appendChild(rightPanel);

    let selectedCharId = '';
    let activeSection: WorkshopSection = initialSection;
    let selectedSkillNodeId: string | null = null;

    function refreshEssence() {
      essenceBadge.textContent = `Эссенция: ${roster.getEssence()}`;
    }

    function syncSelectedSkillNode() {
      const tree = selectedCharId ? getTree(selectedCharId) : null;
      const allNodes = tree?.branches.flatMap(branch => branch.nodes) ?? [];
      if (!allNodes.length) {
        selectedSkillNodeId = null;
        return;
      }
      if (!selectedSkillNodeId || !allNodes.some(node => node.id === selectedSkillNodeId)) {
        selectedSkillNodeId = allNodes[0].id;
      }
    }

    function selectChar(charId: string) {
      selectedCharId = charId;
      syncSelectedSkillNode();
      renderRoster();
      renderRight();
    }

    function selectSection(section: WorkshopSection) {
      activeSection = section;
      renderRight();
    }

    function getHeroStats(charId: string) {
      const state = roster.getState(charId);
      const def = roster.getDef(charId);
      const stats = roster.getEffectiveStats(charId);
      if (!state || !def || !stats) return null;
      return { state, def, stats };
    }

    function getEquipmentSummary(charId: string): string {
      const equipped = roster.getEquippedItems(charId);
      if (equipped.length === 0) return 'Без экипировки';
      return equipped.map(item => item.name).join(' · ');
    }

    function getNodeRequirement(charId: string, node: SkillNode): string {
      const state = roster.getState(charId);
      const tree = getTree(charId);
      if (!state || !tree) return 'Герой недоступен';
      if (state.unlockedNodes.includes(node.id)) return 'Уже изучено';
      if (canUnlock(state, node.id)) return 'Можно изучить сейчас за 1 очко навыка';
      if (state.skillPoints <= 0) return 'Нужно хотя бы 1 очко навыка';
      if (node.tier === 2) {
        const branch = tree.branches.find(candidate => candidate.id === node.branch);
        const prereq = branch?.nodes.find(candidate => candidate.tier === 1);
        if (prereq && !state.unlockedNodes.includes(prereq.id)) {
          return `Сначала открой ${prereq.name}`;
        }
      }
      return 'Пока недоступно';
    }

    function describeNodePayoff(node: SkillNode): string[] {
      return describeSkillNode(node);
    }

    function renderRoster() {
      leftPanel.innerHTML = '';

      const label = document.createElement('div');
      label.style.cssText = 'font-size:10px;font-weight:bold;color:#576980;letter-spacing:.08em;padding:0 6px 8px;';
      label.textContent = 'ПЕРСОНАЖИ';
      leftPanel.appendChild(label);

      for (const state of roster.getUnlocked()) {
        const def = roster.getDef(state.id);
        if (!def) continue;

        const isSelected = state.id === selectedCharId;
        const button = document.createElement('button');
        button.dataset.workshopRoster = state.id;
        button.style.cssText = [
          'padding:12px 12px',
          'border-radius:12px',
          'cursor:pointer',
          'border:1px solid transparent',
          'background:transparent',
          'color:#fff',
          'text-align:left',
          isSelected
            ? 'background:#121d2d;border-color:#3c5f84;box-shadow:inset 0 0 0 1px rgba(79,127,173,0.16);'
            : 'background:transparent;border-color:transparent;',
        ].join(';');
        button.addEventListener('click', () => selectChar(state.id));

        const top = document.createElement('div');
        top.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;';
        const name = document.createElement('span');
        name.style.cssText = 'font-size:14px;font-weight:bold;';
        name.textContent = def.name;
        top.appendChild(name);
        const level = document.createElement('span');
        level.style.cssText = 'font-size:11px;color:#8da0ba;';
        level.textContent = `ур. ${state.level}`;
        top.appendChild(level);
        button.appendChild(top);

        const role = document.createElement('div');
        role.style.cssText = 'font-size:11px;color:#6f87a5;';
        role.textContent = `${CLASS_LABELS[def.characterClass]} · ${def.passiveName}`;
        button.appendChild(role);

        if (state.skillPoints > 0) {
          const badge = document.createElement('div');
          badge.style.cssText = 'font-size:11px;color:#f1c40f;margin-top:6px;';
          badge.textContent = `✦ ${state.skillPoints} оч. навыка`;
          button.appendChild(badge);
        }

        leftPanel.appendChild(button);
      }
    }

    function renderSectionTabs(container: HTMLElement) {
      const tabs = document.createElement('div');
      tabs.style.cssText = 'display:flex;flex-direction:column;gap:12px;margin-bottom:18px;';

      const renderGroup = (groupId: 'hero' | 'roster', labelText: string, hintText: string, sections: WorkshopSection[]) => {
        const group = document.createElement('div');
        group.setAttribute('data-workshop-tabgroup', groupId);
        group.style.cssText = 'display:flex;flex-direction:column;gap:8px;';

        const label = document.createElement('div');
        label.setAttribute('data-workshop-tabgroup-label', groupId);
        label.style.cssText = 'display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;';
        label.innerHTML = `<span style="font-size:11px;color:#8fd3ff;font-weight:bold;letter-spacing:.05em;">${labelText}</span><span style="font-size:12px;color:#6f87a5;">${hintText}</span>`;
        group.appendChild(label);

        const row = document.createElement('div');
        row.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;';
        sections.forEach(section => {
          const button = document.createElement('button');
          button.dataset.workshopTab = section;
          button.textContent = SECTION_LABELS[section];
          button.style.cssText = [
            'border:none',
            'border-radius:999px',
            'padding:8px 14px',
            'font-size:12px',
            'font-weight:bold',
            'cursor:pointer',
            activeSection === section
              ? 'background:#f0c36a;color:#1b2230;'
              : 'background:#121b2b;color:#95a2b8;border:1px solid #26374f;',
          ].join(';');
          button.addEventListener('click', () => selectSection(section));
          row.appendChild(button);
        });

        group.appendChild(row);
        tabs.appendChild(group);
      };

      renderGroup('hero', 'ВЫБРАННЫЙ ГЕРОЙ', 'детали, навыки и экипировка', HERO_SECTIONS);
      renderGroup('roster', 'РОСТЕР', 'глобальные решения мастерской', ROSTER_SECTIONS);
      container.appendChild(tabs);
    }

    function renderHeroShowcase(container: HTMLElement, charId: string) {
      const hero = getHeroStats(charId);
      if (!hero) return;

      const { state, def, stats } = hero;
      const showcase = document.createElement('section');
      showcase.dataset.workshopHero = 'true';
      showcase.style.cssText = 'display:grid;grid-template-columns:minmax(260px,320px) minmax(0,1fr);gap:18px;align-items:stretch;';

      const portrait = document.createElement('div');
      portrait.style.cssText = [
        'border-radius:18px',
        'padding:20px',
        'background:radial-gradient(circle at top, rgba(90,140,190,0.35), rgba(19,28,42,0.98) 58%)',
        'border:1px solid #2c435f',
        'display:flex',
        'flex-direction:column',
        'justify-content:space-between',
        'min-height:280px',
      ].join(';');
      const weaponStyle = roster.getEquippedItems(charId).find(item => item.slot === 'weapon')?.weaponVisual;
      const armorWeight = roster.getEquippedItems(charId).find(item => item.slot === 'armor')?.armorWeight;
      const portraitArt = createCharacterPreview({
        charId,
        width: 260,
        height: 240,
        equipmentVisual: { weaponStyle, armorWeight },
      });
      portrait.appendChild(portraitArt);
      const roleRibbon = document.createElement('div');
      roleRibbon.style.cssText = 'font-size:11px;color:#dfeaff;letter-spacing:.08em;font-weight:bold;text-transform:uppercase;';
      roleRibbon.textContent = CLASS_LABELS[def.characterClass].toUpperCase();
      portrait.appendChild(roleRibbon);
      const quote = document.createElement('div');
      quote.style.cssText = 'font-size:13px;color:#d7e4f5;line-height:1.6;max-width:220px;';
      quote.textContent = `“${def.quote}”`;
      portrait.appendChild(quote);
      showcase.appendChild(portrait);

      const details = document.createElement('div');
      details.style.cssText = 'display:flex;flex-direction:column;gap:14px;';

      const heading = document.createElement('div');
      const name = document.createElement('div');
      name.style.cssText = 'font-size:28px;font-weight:bold;color:#fff;';
      name.textContent = def.name;
      const meta = document.createElement('div');
      meta.style.cssText = 'font-size:13px;color:#8fa4bf;margin-top:4px;';
      meta.textContent = `${CLASS_LABELS[def.characterClass]} · ур. ${state.level} · ${def.passiveName}`;
      heading.append(name, meta);
      details.appendChild(heading);

      const statsGrid = document.createElement('div');
      statsGrid.style.cssText = 'display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;';
      [
        ['HP', `${Math.round(stats.maxHp)}`],
        ['ATK', `${Math.round(stats.atk * 10) / 10}`],
        ['DEF', `${Math.round(stats.def * 10) / 10}`],
        ['КД', `${Math.round(stats.attackCooldown * 10) / 10}с`],
      ].forEach(([labelText, valueText]) => {
        const tile = document.createElement('div');
        tile.style.cssText = 'padding:12px;border-radius:12px;background:#111927;border:1px solid #24364d;';
        const label = document.createElement('div');
        label.style.cssText = 'font-size:10px;color:#6f87a5;font-weight:bold;letter-spacing:.05em;';
        label.textContent = labelText;
        const value = document.createElement('div');
        value.style.cssText = 'font-size:18px;color:#fff;margin-top:4px;';
        value.textContent = valueText;
        tile.append(label, value);
        statsGrid.appendChild(tile);
      });
      details.appendChild(statsGrid);

      const passiveCard = document.createElement('div');
      passiveCard.style.cssText = 'padding:14px;border-radius:14px;background:#121b2b;border:1px solid #26374f;';
      passiveCard.innerHTML = `<div style="font-size:11px;color:#f0c36a;font-weight:bold;letter-spacing:.05em;">КЛЮЧЕВАЯ ПАССИВКА</div><div style="font-size:15px;font-weight:bold;color:#fff;margin-top:6px;">${def.passiveName}</div><div style="font-size:13px;color:#c8d3e1;line-height:1.55;margin-top:6px;">${def.passiveDesc}</div>`;
      details.appendChild(passiveCard);

      const equipmentCard = document.createElement('div');
      equipmentCard.style.cssText = 'padding:14px;border-radius:14px;background:#121b2b;border:1px solid #26374f;';
      equipmentCard.innerHTML = `<div style="font-size:11px;color:#8fd3ff;font-weight:bold;letter-spacing:.05em;">ЭКИПИРОВКА</div><div style="font-size:13px;color:#dce6f4;line-height:1.55;margin-top:6px;">${getEquipmentSummary(charId)}</div>`;
      details.appendChild(equipmentCard);

      showcase.appendChild(details);
      container.appendChild(showcase);
    }

    function renderSkillsSection(container: HTMLElement, charId: string) {
      syncSelectedSkillNode();
      const tree = getTree(charId);
      const state = roster.getState(charId);
      if (!tree || !state) return;

      const topCard = document.createElement('section');
      topCard.style.cssText = 'padding:14px 16px;border-radius:14px;background:#121b2b;border:1px solid #26374f;margin-bottom:16px;';
      topCard.innerHTML = `<div style="font-size:11px;color:#8fd3ff;font-weight:bold;letter-spacing:.05em;">НАВЫКИ</div><div style="font-size:13px;color:#dce6f4;line-height:1.55;margin-top:6px;">Выбери узел слева, чтобы увидеть требования и полный payoff. Текущий герой сохраняется при переключении разделов.</div>`;
      container.appendChild(topCard);

      const layout = document.createElement('div');
      layout.style.cssText = 'display:grid;grid-template-columns:minmax(0,1.6fr) minmax(280px,0.95fr);gap:18px;align-items:start;';

      const treeCard = document.createElement('section');
      treeCard.style.cssText = 'padding:16px;border-radius:16px;background:#0f1622;border:1px solid #223148;';
      const treeContainer = document.createElement('div');
      treeContainer.setAttribute('data-skilltree-root', '1');
      treeCard.appendChild(treeContainer);
      renderSkillTree(treeContainer, charId, {
        selectedNodeId: selectedSkillNodeId,
        onNodeSelected: (nodeId) => {
          selectedSkillNodeId = nodeId;
          renderRight();
        },
        onUpdate: () => {
          renderRoster();
          renderRight();
        },
      });
      layout.appendChild(treeCard);

      const detailCard = document.createElement('section');
      detailCard.dataset.skillNodeDetail = 'true';
      detailCard.style.cssText = 'padding:16px;border-radius:16px;background:#121b2b;border:1px solid #26374f;display:flex;flex-direction:column;gap:12px;';

      const activeNode = tree.branches.flatMap(branch => branch.nodes).find(node => node.id === selectedSkillNodeId) ?? tree.branches[0]?.nodes[0];
      if (activeNode) {
        const branchName = tree.branches.find(branch => branch.id === activeNode.branch)?.name ?? activeNode.branch;
        const stateLabel = state.unlockedNodes.includes(activeNode.id)
          ? 'Изучено'
          : canUnlock(state, activeNode.id)
            ? 'Можно изучить'
            : 'Пока заблокировано';

        const heading = document.createElement('div');
        heading.innerHTML = `<div style="font-size:11px;color:#f0c36a;font-weight:bold;letter-spacing:.05em;">${branchName.toUpperCase()} · T${activeNode.tier}</div><div style="font-size:22px;font-weight:bold;color:#fff;margin-top:6px;">${activeNode.name}</div><div style="font-size:12px;color:#8fa4bf;margin-top:4px;">${stateLabel}</div>`;
        detailCard.appendChild(heading);

        const requirement = document.createElement('div');
        requirement.style.cssText = 'font-size:13px;color:#dce6f4;line-height:1.55;padding:12px;border-radius:12px;background:#0f1622;border:1px solid #223148;';
        requirement.textContent = getNodeRequirement(charId, activeNode);
        detailCard.appendChild(requirement);

        const lines = document.createElement('div');
        lines.style.cssText = 'display:flex;flex-direction:column;gap:8px;';
        describeNodePayoff(activeNode).forEach(line => {
          const row = document.createElement('div');
          row.style.cssText = 'font-size:13px;color:#dce6f4;line-height:1.5;';
          row.textContent = line;
          lines.appendChild(row);
        });
        detailCard.appendChild(lines);

        const unlockBtn = document.createElement('button');
        unlockBtn.textContent = state.unlockedNodes.includes(activeNode.id) ? 'Узел уже изучен' : 'Изучить узел';
        unlockBtn.disabled = !canUnlock(state, activeNode.id);
        unlockBtn.style.cssText = [
          'margin-top:auto',
          'border:none',
          'border-radius:10px',
          'padding:12px 14px',
          'font-size:13px',
          'font-weight:bold',
          `background:${unlockBtn.disabled ? '#243041' : '#1f8f55'}`,
          `color:${unlockBtn.disabled ? '#6f87a5' : '#fff'}`,
          `cursor:${unlockBtn.disabled ? 'default' : 'pointer'}`,
        ].join(';');
        if (!unlockBtn.disabled) {
          unlockBtn.addEventListener('click', () => {
            if (!roster.unlockSkillNode(charId, activeNode.id)) return;
            renderRoster();
            renderRight();
          });
        }
        detailCard.appendChild(unlockBtn);
      }

      layout.appendChild(detailCard);
      container.appendChild(layout);
    }

    function renderRecruitsSection(container: HTMLElement) {
      const headerCard = document.createElement('section');
      headerCard.style.cssText = 'padding:14px 16px;border-radius:14px;background:#121b2b;border:1px solid #26374f;margin-bottom:16px;';
      headerCard.dataset.workshopRosterScope = 'true';
      headerCard.innerHTML = '<div style="font-size:11px;color:#8fd3ff;font-weight:bold;letter-spacing:.05em;">РЕКРУТЫ И РОСТЕР</div><div style="font-size:13px;color:#dce6f4;line-height:1.55;margin-top:6px;">Найм расходует общую эссенцию и расширяет весь ростер. Выбранный слева герой не меняется: здесь ты принимаешь глобальное решение для мастерской.</div>';
      container.appendChild(headerCard);

      const recruitList = document.createElement('div');
      recruitList.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;';
      container.appendChild(recruitList);

      for (const recruit of roster.getRecruitable()) {
        const recruitState = roster.getState(recruit.id);
        if (!recruitState) continue;

        const card = document.createElement('section');
        card.dataset.recruitCard = recruit.id;
        card.style.cssText = 'border:1px solid #253044;border-radius:14px;background:#131b28;padding:16px;display:flex;flex-direction:column;gap:10px;';

        const top = document.createElement('div');
        top.style.cssText = 'display:flex;justify-content:space-between;align-items:flex-start;gap:8px;';

        const nameWrap = document.createElement('div');
        const name = document.createElement('div');
        name.style.cssText = 'font-size:17px;font-weight:bold;';
        name.textContent = recruit.name;
        const role = document.createElement('div');
        role.style.cssText = 'font-size:11px;color:#7f96b2;line-height:1.5;';
        role.textContent = `${CLASS_LABELS[recruit.characterClass]} · ${recruit.passiveName}`;
        nameWrap.append(name, role);
        top.appendChild(nameWrap);

        const price = document.createElement('div');
        price.style.cssText = 'font-size:12px;color:#8fd3ff;font-weight:bold;';
        price.textContent = `${recruit.recruitCost ?? 0} эсс.`;
        top.appendChild(price);
        card.appendChild(top);

        const desc = document.createElement('div');
        desc.style.cssText = 'font-size:12px;color:#c0c8d5;line-height:1.6;min-height:54px;';
        desc.textContent = recruit.passiveDesc;
        card.appendChild(desc);

        const actionRow = document.createElement('div');
        actionRow.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;';

        const stateLabel = document.createElement('div');
        stateLabel.style.cssText = `font-size:12px;color:${recruitState.unlocked ? '#6ed18d' : '#7f96b2'};`;
        stateLabel.textContent = recruitState.unlocked ? 'Уже в ростере' : 'Требует найма';
        actionRow.appendChild(stateLabel);

        const hireBtn = document.createElement('button');
        hireBtn.dataset.recruitHire = recruit.id;
        hireBtn.textContent = recruitState.unlocked ? 'Нанят' : 'Нанять';
        hireBtn.disabled = recruitState.unlocked || roster.getEssence() < (recruit.recruitCost ?? 0);
        hireBtn.style.cssText = [
          'border:none;border-radius:10px;padding:8px 12px;font-size:12px;font-weight:bold;',
          `background:${hireBtn.disabled ? '#2a3340' : '#1f8f55'}`,
          `color:${hireBtn.disabled ? '#6b7686' : '#fff'}`,
          `cursor:${hireBtn.disabled ? 'default' : 'pointer'}`,
        ].join(';');
        hireBtn.addEventListener('click', () => {
          if (!roster.recruit(recruit.id)) return;
          selectedCharId = recruit.id;
          syncSelectedSkillNode();
          refreshEssence();
          renderRoster();
          renderRight();
        });
        actionRow.appendChild(hireBtn);

        card.appendChild(actionRow);
        recruitList.appendChild(card);
      }
    }

    function renderRight() {
      rightPanel.innerHTML = '';
      renderSectionTabs(rightPanel);

      if (activeSection === 'recruits') {
        renderRecruitsSection(rightPanel);
        return;
      }

      if (!selectedCharId) {
        const hint = document.createElement('div');
        hint.style.cssText = 'color:#4e627c;font-size:14px;text-align:center;margin-top:60px;';
        hint.textContent = 'Выбери персонажа слева';
        rightPanel.appendChild(hint);
        return;
      }

      if (activeSection === 'characters') {
        renderHeroShowcase(rightPanel, selectedCharId);
        return;
      }

      if (activeSection === 'skills') {
        renderSkillsSection(rightPanel, selectedCharId);
        return;
      }

      if (activeSection === 'equipment') {
        rightPanel.appendChild(createEquipmentPanel({
          activeCharId: selectedCharId,
          onActiveCharChange: (charId) => selectChar(charId),
          onEquipmentChanged: () => renderRight(),
        }));
        return;
      }

    }

    const first = roster.getUnlocked()[0];
    if (initialCharId && roster.getState(initialCharId)?.unlocked) {
      selectedCharId = initialCharId;
    } else if (first) {
      selectedCharId = first.id;
    }
    syncSelectedSkillNode();

    renderRoster();
    refreshEssence();
    renderRight();

    document.body.appendChild(overlay);
  });
}
