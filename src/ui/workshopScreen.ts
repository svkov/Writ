import {
  roster,
  type WorkshopActionableState,
} from '../core/roster';
import { canUnlock, describeSkillNode, getTree, type SkillNode } from '../core/skillTree';
import { createCharacterPreview } from './characterPreview';
import { createEquipmentPanel, getCharacterEquipmentUpgradeHint } from './equipmentScreen';
import { renderSkillTree } from './skillTreeScreen';
import { text, textf } from '../content/texts';

type WorkshopSection = 'characters' | 'skills' | 'equipment' | 'recruits';
type VisibleWorkshopSection = Exclude<WorkshopSection, 'recruits'>;

export interface WorkshopScreenOptions {
  closeLabel?: string;
  initialCharId?: string;
  initialSection?: WorkshopSection;
}

const SECTION_LABELS: Record<VisibleWorkshopSection, string> = {
  characters: text('workshop.section.characters'),
  skills: text('workshop.section.skills'),
  equipment: text('workshop.section.equipment'),
};

const CLASS_LABELS = {
  archer: text('workshop.class.archer'),
  support: text('workshop.class.support'),
  mage: text('workshop.class.mage'),
  warrior: text('workshop.class.warrior'),
} as const;

function toVisibleSection(section: WorkshopSection | undefined): VisibleWorkshopSection {
  if (section === 'skills' || section === 'equipment') return section;
  return 'characters';
}

export function showWorkshopScreen(options: WorkshopScreenOptions = {}): Promise<void> {
  return new Promise(resolve => {
    const {
      closeLabel = text('workshop.close.map'),
      initialCharId,
      initialSection = 'characters',
    } = options;

    const initialActionable = roster.getNextWorkshopActionable();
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
    title.textContent = text('workshop.title');
    title.dataset.textId = 'workshop.title';
    const subtitle = document.createElement('div');
    subtitle.style.cssText = 'font-size:12px;color:#7890ac;';
    subtitle.textContent = text('workshop.subtitle');
    subtitle.dataset.textId = 'workshop.subtitle';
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
      'width:238px;flex-shrink:0;background:#0b111b;',
      'border-right:1px solid #182233;',
      'display:flex;flex-direction:column;padding:14px 10px;gap:8px;overflow-y:auto;',
    ].join('');
    body.appendChild(leftPanel);

    const rightPanel = document.createElement('div');
    rightPanel.style.cssText = 'flex:1;padding:20px 24px;overflow-y:auto;';
    body.appendChild(rightPanel);

    let selectedCharId = initialCharId ?? initialActionable?.charId ?? roster.getUnlocked()[0]?.id ?? '';
    let activeSection: VisibleWorkshopSection = initialSection === 'characters' && initialActionable
      ? initialActionable.section
      : toVisibleSection(initialSection);
    let selectedSkillNodeId: string | null = null;
    let recruitPanelOpen = initialSection === 'recruits';

    function refreshEssence() {
      essenceBadge.textContent = textf('workshop.essence', { amount: roster.getEssence() });
    }

    function getActionablesByChar() {
      const map = new Map<string, WorkshopActionableState[]>();
      roster.getWorkshopActionables().forEach((actionable) => {
        const list = map.get(actionable.charId) ?? [];
        list.push(actionable);
        map.set(actionable.charId, list);
      });
      return map;
    }

    function getSelectedActionable(): WorkshopActionableState | null {
      const actionable = roster.getNextWorkshopActionable();
      if (!actionable) return null;
      return actionable;
    }

    function syncSelectedSkillNode(preferredNodeId?: string | null, forcePreferred = false) {
      const tree = selectedCharId ? getTree(selectedCharId) : null;
      const allNodes = tree?.branches.flatMap(branch => branch.nodes) ?? [];
      if (!allNodes.length) {
        selectedSkillNodeId = null;
        return;
      }
      const hasSelectedNode = !!selectedSkillNodeId && allNodes.some(node => node.id === selectedSkillNodeId);
      if (preferredNodeId && (forcePreferred || !hasSelectedNode) && allNodes.some(node => node.id === preferredNodeId)) {
        selectedSkillNodeId = preferredNodeId;
        return;
      }
      if (!hasSelectedNode) {
        selectedSkillNodeId = allNodes[0].id;
      }
    }

    function syncFocusToActionable(forceSection = false) {
      const actionable = roster.getNextWorkshopActionable();
      if (!actionable) return;
      selectedCharId = actionable.charId;
      if (forceSection) {
        activeSection = actionable.section;
        recruitPanelOpen = false;
      }
      if (actionable.kind === 'skill') {
        syncSelectedSkillNode(actionable.nodeId ?? null, true);
      }
    }

    function selectChar(charId: string) {
      selectedCharId = charId;
      const actionable = roster.getNextWorkshopActionable();
      syncSelectedSkillNode(actionable?.charId === charId && actionable.kind === 'skill' ? actionable.nodeId ?? null : null, true);
      renderRoster();
      renderRight();
    }

    function selectSection(section: VisibleWorkshopSection) {
      activeSection = section;
      recruitPanelOpen = false;
      renderRight();
    }

    function toggleRecruitPanel() {
      recruitPanelOpen = !recruitPanelOpen;
      renderRoster();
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
      if (equipped.length === 0) return text('workshop.emptyEquipment');
      return equipped.map(item => item.name).join(' · ');
    }

    function getNodeRequirement(charId: string, node: SkillNode): string {
      const state = roster.getState(charId);
      const tree = getTree(charId);
      if (!state || !tree) return text('workshop.requirement.heroUnavailable');
      if (state.unlockedNodes.includes(node.id)) return text('workshop.requirement.learned');
      if (canUnlock(state, node.id)) return text('workshop.requirement.available');
      if (state.skillPoints <= 0) return text('workshop.requirement.needPoint');
      if (node.tier === 2) {
        const branch = tree.branches.find(candidate => candidate.id === node.branch);
        const prereq = branch?.nodes.find(candidate => candidate.tier === 1);
        if (prereq && !state.unlockedNodes.includes(prereq.id)) {
          return textf('workshop.requirement.prereq', { name: prereq.name });
        }
      }
      return text('workshop.requirement.locked');
    }

    function renderRoster() {
      leftPanel.innerHTML = '';
      const actionablesByChar = getActionablesByChar();
      const nextActionable = getSelectedActionable();
      const recruitOpportunity = roster.getRecruitOpportunity();

      const label = document.createElement('div');
      label.style.cssText = 'font-size:10px;font-weight:bold;color:#576980;letter-spacing:.08em;padding:0 6px 4px;';
      label.textContent = text('workshop.roster.title');
      label.dataset.textId = 'workshop.roster.title';
      leftPanel.appendChild(label);

      const note = document.createElement('div');
      note.style.cssText = 'font-size:12px;color:#8da0ba;line-height:1.5;padding:0 6px 10px;';
      note.textContent = nextActionable
        ? textf('workshop.roster.nextStep', { label: nextActionable.label })
        : text('workshop.roster.noAction');
      leftPanel.appendChild(note);

      for (const state of roster.getUnlocked()) {
        const def = roster.getDef(state.id);
        if (!def) continue;

        const isSelected = state.id === selectedCharId;
        const heroActions = actionablesByChar.get(state.id) ?? [];
        const isActionable = nextActionable?.charId === state.id;
        const button = document.createElement('button');
        button.dataset.workshopRoster = state.id;
        if (isActionable) button.dataset.workshopActionableHero = 'true';
        button.style.cssText = [
          'padding:12px 12px',
          'border-radius:14px',
          'cursor:pointer',
          'border:1px solid transparent',
          'background:transparent',
          'color:#fff',
          'text-align:left',
          isActionable
            ? 'background:#1b2430;border-color:#f0c36a;box-shadow:0 0 0 1px rgba(240,195,106,0.18), 0 0 18px rgba(240,195,106,0.08);'
            : isSelected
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
        level.textContent = textf('workshop.level', { level: state.level });
        top.appendChild(level);
        button.appendChild(top);

        const role = document.createElement('div');
        role.style.cssText = 'font-size:11px;color:#6f87a5;line-height:1.5;';
        role.textContent = `${CLASS_LABELS[def.characterClass]} · ${def.passiveName}`;
        button.appendChild(role);

        if (state.skillPoints > 0) {
          const badge = document.createElement('div');
          badge.style.cssText = 'font-size:11px;color:#f1c40f;margin-top:6px;';
          badge.textContent = textf('workshop.skillPointsBadge', { count: state.skillPoints });
          button.appendChild(badge);
        } else if (heroActions.length > 0) {
          const badge = document.createElement('div');
          badge.style.cssText = 'font-size:11px;color:#8fd3ff;margin-top:6px;';
          badge.textContent = heroActions[0].kind === 'equipment'
            ? text('workshop.badge.quickEquipment')
            : text('workshop.badge.skillStep');
          button.appendChild(badge);
        }

        leftPanel.appendChild(button);
      }

      const addBtn = document.createElement('button');
      addBtn.dataset.workshopTab = 'recruits';
      addBtn.dataset.workshopAddRecruit = 'true';
      addBtn.style.cssText = [
        'margin-top:8px',
        'padding:12px 12px',
        'border-radius:14px',
        'cursor:pointer',
        'text-align:left',
        `border:1px solid ${recruitPanelOpen || recruitOpportunity ? '#4d91ff' : '#26374f'}`,
        `background:${recruitPanelOpen ? '#14263f' : '#101925'}`,
        'color:#eef5ff',
        `box-shadow:${recruitOpportunity ? '0 0 0 1px rgba(77,145,255,0.18)' : 'none'}`,
      ].join(';');
      addBtn.addEventListener('click', () => toggleRecruitPanel());

      const addTitle = document.createElement('div');
      addTitle.style.cssText = 'font-size:15px;font-weight:800;';
      addTitle.textContent = text('workshop.addRecruit.title');
      addBtn.appendChild(addTitle);

      const addHint = document.createElement('div');
      addHint.style.cssText = 'font-size:12px;color:#9fb2c9;line-height:1.5;margin-top:6px;';
      addHint.textContent = recruitOpportunity
        ? textf('workshop.recruitAvailable', {
          name: recruitOpportunity.name,
          cost: recruitOpportunity.recruitCost ?? 0,
        })
        : text('workshop.addRecruit.hint');
      addBtn.appendChild(addHint);
      leftPanel.appendChild(addBtn);
    }

    function renderSectionTabs(container: HTMLElement, actionable: WorkshopActionableState | null) {
      const tabs = document.createElement('div');
      tabs.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin:14px 0 18px;';

      (Object.keys(SECTION_LABELS) as VisibleWorkshopSection[]).forEach((section) => {
        const isActionable = actionable?.charId === selectedCharId && actionable.section === section;
        const button = document.createElement('button');
        button.dataset.workshopTab = section;
        if (isActionable) button.dataset.workshopActionableSection = 'true';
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
            : isActionable
              ? 'background:#243142;color:#f7d774;border:1px solid rgba(240,195,106,0.45);'
              : 'background:#121b2b;color:#95a2b8;border:1px solid #26374f;',
        ].join(';');
        button.addEventListener('click', () => selectSection(section));
        tabs.appendChild(button);
      });

      container.appendChild(tabs);
    }

    function renderHeroHeader(container: HTMLElement, charId: string, actionable: WorkshopActionableState | null) {
      const hero = getHeroStats(charId);
      if (!hero) return;
      const { state, def, stats } = hero;

      const headerCard = document.createElement('section');
      headerCard.dataset.workshopHero = 'true';
      headerCard.style.cssText = 'display:grid;grid-template-columns:minmax(180px,220px) minmax(0,1fr);gap:18px;padding:18px;border-radius:18px;background:linear-gradient(160deg,#111a29,#0d131f);border:1px solid #26374f;';

      const portraitWrap = document.createElement('div');
      portraitWrap.style.cssText = 'border-radius:16px;padding:14px;background:radial-gradient(circle at top, rgba(90,140,190,0.35), rgba(19,28,42,0.98) 58%);border:1px solid #2c435f;display:flex;align-items:center;justify-content:center;min-height:200px;';
      const weaponStyle = roster.getEquippedItems(charId).find(item => item.slot === 'weapon')?.weaponVisual;
      const armorWeight = roster.getEquippedItems(charId).find(item => item.slot === 'armor')?.armorWeight;
      portraitWrap.appendChild(createCharacterPreview({
        charId,
        width: 180,
        height: 180,
        equipmentVisual: { weaponStyle, armorWeight },
      }));
      headerCard.appendChild(portraitWrap);

      const info = document.createElement('div');
      info.style.cssText = 'display:flex;flex-direction:column;gap:12px;';

      const heading = document.createElement('div');
      heading.innerHTML = `
        <div style="font-size:30px;font-weight:bold;color:#fff;">${def.name}</div>
        <div style="font-size:13px;color:#8fa4bf;margin-top:4px;">${textf('workshop.heroSubtitle', { classLabel: CLASS_LABELS[def.characterClass], level: state.level, passiveName: def.passiveName })}</div>
      `;
      info.appendChild(heading);

      if (actionable?.charId === charId) {
        const quickPath = document.createElement('div');
        quickPath.dataset.workshopQuickPath = 'true';
        quickPath.style.cssText = 'padding:10px 12px;border-radius:12px;background:rgba(240,195,106,0.12);border:1px solid rgba(240,195,106,0.36);font-size:12px;color:#f7d774;line-height:1.55;';
        quickPath.textContent = textf('workshop.quickPath', { label: actionable.label });
        info.appendChild(quickPath);
      }

      const statsGrid = document.createElement('div');
      statsGrid.style.cssText = 'display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;';
      [
        [text('stat.health.compact'), `${Math.round(stats.maxHp)}`],
        [text('stat.damage.compact'), `${Math.round(stats.atk * 10) / 10}`],
        [text('stat.defense.compact'), `${Math.round(stats.def * 10) / 10}`],
        [text('stat.recovery.compact'), `${Math.round(stats.attackCooldown * 10) / 10}${text('term.seconds.short')}`],
      ].forEach(([labelText, valueText]) => {
        const tile = document.createElement('div');
        tile.style.cssText = 'padding:12px;border-radius:12px;background:#111927;border:1px solid #24364d;';
        tile.innerHTML = `<div style="font-size:10px;color:#6f87a5;font-weight:bold;letter-spacing:.05em;">${labelText}</div><div style="font-size:18px;color:#fff;margin-top:4px;">${valueText}</div>`;
        statsGrid.appendChild(tile);
      });
      info.appendChild(statsGrid);

      const summaryRow = document.createElement('div');
      summaryRow.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;';
      const gearCard = document.createElement('div');
      gearCard.style.cssText = 'padding:12px;border-radius:12px;background:#121b2b;border:1px solid #26374f;';
      gearCard.innerHTML = `<div data-text-id="workshop.hero.equipmentTitle" style="font-size:10px;color:#8fd3ff;font-weight:bold;letter-spacing:.05em;">${text('workshop.hero.equipmentTitle')}</div><div style="font-size:13px;color:#dce6f4;line-height:1.55;margin-top:6px;">${getEquipmentSummary(charId)}</div>`;
      summaryRow.appendChild(gearCard);

      const passiveCard = document.createElement('div');
      passiveCard.style.cssText = 'padding:12px;border-radius:12px;background:#121b2b;border:1px solid #26374f;';
      passiveCard.innerHTML = `<div data-text-id="workshop.hero.passiveTitle" style="font-size:10px;color:#f0c36a;font-weight:bold;letter-spacing:.05em;">${text('workshop.hero.passiveTitle')}</div><div style="font-size:13px;color:#dce6f4;line-height:1.55;margin-top:6px;">${def.passiveDesc}</div>`;
      summaryRow.appendChild(passiveCard);
      info.appendChild(summaryRow);

      if (state.skillPoints > 0) {
        const skillPoints = document.createElement('div');
        skillPoints.style.cssText = 'font-size:12px;color:#f1c40f;';
        skillPoints.textContent = textf('workshop.skillPointsAvailable', { count: state.skillPoints });
        info.appendChild(skillPoints);
      }

      headerCard.appendChild(info);
      container.appendChild(headerCard);
    }

    function renderCharactersSection(container: HTMLElement, charId: string) {
      const hero = getHeroStats(charId);
      if (!hero) return;
      const { def } = hero;

      const content = document.createElement('div');
      content.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px;';

      const roleCard = document.createElement('section');
      roleCard.style.cssText = 'padding:16px;border-radius:16px;background:#121b2b;border:1px solid #26374f;';
      roleCard.innerHTML = `<div data-text-id="workshop.hero.roleTitle" style="font-size:11px;color:#8fd3ff;font-weight:bold;letter-spacing:.05em;">${text('workshop.hero.roleTitle')}</div><div style="font-size:14px;color:#dce6f4;line-height:1.6;margin-top:8px;">${textf('workshop.roleBody', { classLabel: CLASS_LABELS[def.characterClass], quote: def.quote })}</div>`;
      content.appendChild(roleCard);

      const gearCard = document.createElement('section');
      gearCard.style.cssText = 'padding:16px;border-radius:16px;background:#121b2b;border:1px solid #26374f;';
      gearCard.innerHTML = `<div data-text-id="workshop.hero.loopTitle" style="font-size:11px;color:#f0c36a;font-weight:bold;letter-spacing:.05em;">${text('workshop.hero.loopTitle')}</div><div data-text-id="workshop.hero.loopBody" style="font-size:14px;color:#dce6f4;line-height:1.6;margin-top:8px;">${text('workshop.hero.loopBody')}</div>`;
      content.appendChild(gearCard);

      container.appendChild(content);
    }

    function renderRecruitPanel(container: HTMLElement) {
      const headerCard = document.createElement('section');
      headerCard.style.cssText = 'padding:14px 16px;border-radius:14px;background:#121b2b;border:1px solid #26374f;margin-bottom:16px;';
      headerCard.dataset.workshopRosterScope = 'true';
      headerCard.innerHTML = `<div data-text-id="workshop.recruits.title" style="font-size:11px;color:#8fd3ff;font-weight:bold;letter-spacing:.05em;">${text('workshop.recruits.title')}</div><div data-text-id="workshop.recruits.body" style="font-size:13px;color:#dce6f4;line-height:1.55;margin-top:6px;">${text('workshop.recruits.body')}</div>`;
      container.appendChild(headerCard);

      const recruitList = document.createElement('div');
      recruitList.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;margin-bottom:18px;';
      container.appendChild(recruitList);

      const lockedRecruits = roster.getRecruitable().filter((recruit) => !roster.getState(recruit.id)?.unlocked);
      if (lockedRecruits.length === 0) {
        const empty = document.createElement('div');
        empty.style.cssText = 'padding:16px;border-radius:14px;background:#101724;border:1px dashed #2f4056;color:#8fa4bf;font-size:13px;';
        empty.textContent = text('workshop.recruits.empty');
        empty.dataset.textId = 'workshop.recruits.empty';
        recruitList.appendChild(empty);
        return;
      }

      for (const recruit of lockedRecruits) {
        const recruitState = roster.getState(recruit.id);
        if (!recruitState) continue;

        const card = document.createElement('section');
        card.dataset.recruitCard = recruit.id;
        card.style.cssText = 'border:1px solid #253044;border-radius:14px;background:#131b28;padding:16px;display:flex;flex-direction:column;gap:10px;';

        const top = document.createElement('div');
        top.style.cssText = 'display:flex;justify-content:space-between;align-items:flex-start;gap:8px;';
        top.innerHTML = `<div><div style="font-size:17px;font-weight:bold;">${recruit.name}</div><div style="font-size:11px;color:#7f96b2;line-height:1.5;">${CLASS_LABELS[recruit.characterClass]} · ${recruit.passiveName}</div></div><div style="font-size:12px;color:#8fd3ff;font-weight:bold;">${textf('workshop.recruitCost', { cost: recruit.recruitCost ?? 0 })}</div>`;
        card.appendChild(top);

        const desc = document.createElement('div');
        desc.style.cssText = 'font-size:12px;color:#c0c8d5;line-height:1.6;min-height:54px;';
        desc.textContent = recruit.passiveDesc;
        card.appendChild(desc);

        const actionRow = document.createElement('div');
        actionRow.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;';
        const stateLabel = document.createElement('div');
        stateLabel.style.cssText = 'font-size:12px;color:#7f96b2;';
        stateLabel.textContent = text('workshop.recruits.state');
        stateLabel.dataset.textId = 'workshop.recruits.state';
        actionRow.appendChild(stateLabel);

        const hireBtn = document.createElement('button');
        hireBtn.dataset.recruitHire = recruit.id;
        hireBtn.textContent = text('workshop.recruits.hire');
        hireBtn.dataset.textId = 'workshop.recruits.hire';
        hireBtn.disabled = roster.getEssence() < (recruit.recruitCost ?? 0);
        hireBtn.style.cssText = [
          'border:none;border-radius:10px;padding:8px 12px;font-size:12px;font-weight:bold;',
          `background:${hireBtn.disabled ? '#2a3340' : '#1f8f55'}`,
          `color:${hireBtn.disabled ? '#6b7686' : '#fff'}`,
          `cursor:${hireBtn.disabled ? 'default' : 'pointer'}`,
        ].join(';');
        hireBtn.addEventListener('click', () => {
          if (!roster.recruit(recruit.id)) return;
          selectedCharId = recruit.id;
          activeSection = 'characters';
          recruitPanelOpen = false;
          syncSelectedSkillNode(null, true);
          refreshEssence();
          renderRoster();
          renderRight();
        });
        actionRow.appendChild(hireBtn);

        card.appendChild(actionRow);
        recruitList.appendChild(card);
      }
    }

    function renderSkillsSection(container: HTMLElement, charId: string, actionable: WorkshopActionableState | null) {
      syncSelectedSkillNode(actionable?.charId === charId && actionable.kind === 'skill' ? actionable.nodeId ?? null : null);
      const tree = getTree(charId);
      const state = roster.getState(charId);
      if (!tree || !state) return;

      const topCard = document.createElement('section');
      topCard.style.cssText = 'padding:14px 16px;border-radius:14px;background:#121b2b;border:1px solid #26374f;margin-bottom:16px;';
      topCard.innerHTML = `<div data-text-id="workshop.skills.title" style="font-size:11px;color:#8fd3ff;font-weight:bold;letter-spacing:.05em;">${text('workshop.skills.title')}</div><div data-text-id="workshop.skills.body" style="font-size:13px;color:#dce6f4;line-height:1.55;margin-top:6px;">${text('workshop.skills.body')}</div>`;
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
        recommendedNodeId: actionable?.charId === charId && actionable.kind === 'skill'
          ? actionable.nodeId ?? null
          : null,
        onNodeSelected: (nodeId) => {
          selectedSkillNodeId = nodeId;
          renderRight();
        },
        onUpdate: () => {
          syncFocusToActionable(true);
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
          ? text('workshop.skillState.learned')
          : canUnlock(state, activeNode.id)
            ? text('workshop.skillState.available')
            : text('workshop.skillState.locked');

        const heading = document.createElement('div');
        heading.innerHTML = `<div style="font-size:11px;color:#f0c36a;font-weight:bold;letter-spacing:.05em;">${branchName.toUpperCase()} · T${activeNode.tier}</div><div style="font-size:22px;font-weight:bold;color:#fff;margin-top:6px;">${activeNode.name}</div><div style="font-size:12px;color:#8fa4bf;margin-top:4px;">${stateLabel}</div>`;
        detailCard.appendChild(heading);

        const requirement = document.createElement('div');
        requirement.style.cssText = 'font-size:13px;color:#dce6f4;line-height:1.55;padding:12px;border-radius:12px;background:#0f1622;border:1px solid #223148;';
        requirement.textContent = getNodeRequirement(charId, activeNode);
        detailCard.appendChild(requirement);

        describeSkillNode(activeNode).forEach(line => {
          const row = document.createElement('div');
          row.style.cssText = 'font-size:13px;color:#dce6f4;line-height:1.5;';
          row.textContent = line;
          detailCard.appendChild(row);
        });

        const unlockBtn = document.createElement('button');
        if (actionable?.kind === 'skill' && actionable.charId === charId && actionable.nodeId === activeNode.id) {
          unlockBtn.dataset.workshopActionableNode = 'true';
        }
        unlockBtn.textContent = state.unlockedNodes.includes(activeNode.id)
          ? text('workshop.skillAction.learned')
          : text('workshop.skillAction.learn');
        unlockBtn.disabled = !canUnlock(state, activeNode.id);
        unlockBtn.style.cssText = [
          'margin-top:auto',
          'border:none',
          'border-radius:10px',
          'padding:12px 14px',
          'font-size:13px',
          'font-weight:bold',
          `background:${unlockBtn.disabled ? '#243041' : actionable?.nodeId === activeNode.id ? '#f0c36a' : '#1f8f55'}`,
          `color:${unlockBtn.disabled ? '#6f87a5' : actionable?.nodeId === activeNode.id ? '#1b2230' : '#fff'}`,
          `cursor:${unlockBtn.disabled ? 'default' : 'pointer'}`,
        ].join(';');
        if (!unlockBtn.disabled) {
          unlockBtn.addEventListener('click', () => {
            if (!roster.unlockSkillNode(charId, activeNode.id)) return;
            syncFocusToActionable(true);
            renderRoster();
            renderRight();
          });
        }
        detailCard.appendChild(unlockBtn);
      }

      layout.appendChild(detailCard);
      container.appendChild(layout);
    }

    function renderRight() {
      rightPanel.innerHTML = '';
      const actionable = getSelectedActionable();

      if (!selectedCharId) {
        const hint = document.createElement('div');
        hint.style.cssText = 'color:#4e627c;font-size:14px;text-align:center;margin-top:60px;';
        hint.textContent = text('workshop.emptySelection');
        hint.dataset.textId = 'workshop.emptySelection';
        rightPanel.appendChild(hint);
        return;
      }

      renderHeroHeader(rightPanel, selectedCharId, actionable);
      renderSectionTabs(rightPanel, actionable);

      if (recruitPanelOpen) {
        renderRecruitPanel(rightPanel);
      }

      if (activeSection === 'characters') {
        renderCharactersSection(rightPanel, selectedCharId);
        return;
      }

      if (activeSection === 'skills') {
        renderSkillsSection(rightPanel, selectedCharId, actionable);
        return;
      }

      const equipmentHint = getCharacterEquipmentUpgradeHint(selectedCharId);
      rightPanel.appendChild(createEquipmentPanel({
        activeCharId: selectedCharId,
        onActiveCharChange: (charId) => selectChar(charId),
        onEquipmentChanged: () => {
          syncFocusToActionable(true);
          renderRoster();
          renderRight();
        },
        actionableItemId: actionable?.charId === selectedCharId && actionable.kind === 'equipment'
          ? actionable.itemId ?? null
          : equipmentHint?.itemId ?? null,
      }));
    }

    refreshEssence();
    if (selectedCharId) {
      syncSelectedSkillNode(initialActionable?.charId === selectedCharId && initialActionable.kind === 'skill'
        ? initialActionable.nodeId ?? null
        : null, true);
    }
    renderRoster();
    renderRight();
    document.body.appendChild(overlay);
  });
}
