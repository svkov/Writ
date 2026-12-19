import { is3D } from '../editionMode';
import type { QuickEditorFactory } from '../edition/quickEditor';
import { roster } from '../core/roster';
import type { WorkshopAttentionState } from '../core/workshopAttention';
import {
  createParallelScript,
  getRuleConditions,
  isPriorityScript,
  normalizeCharacterScript,
  type CharacterScript,
  type CharacterScriptInput,
  type Rule,
  type TargetPriorityRule,
} from '../core/scriptEngine';
import { createBasicAttackScript } from '../core/ruleTemplates';
import {
  appendActionControls,
  appendConditionControls,
  appendRuleAnalyzerFeedback,
  createCompatMigrationBanner,
  createEditablePriorityList,
  createRuleArbitrationNote,
} from './scriptEditorControls';
import { createEditorSurfaceSession } from './scriptEditorSurface';
import { canUnlock, describeSkillNode, getTree, type SkillNode } from '../core/skillTree';
import {
  buildHeroActionViewModel,
  buildHeroStartingActions,
  type HeroActionView,
  type HeroPassiveEffectView,
} from '../core/heroActionViewModel';
import { createCharacterPreview } from './characterPreview';
import { createEquipmentPanel, type InventoryFilter } from './equipmentScreen';
import { getEquipmentVisual } from '../core/equipment';
import { itemIcon } from './itemArt';
import { renderSkillTree } from './skillTreeScreen';
import { text, textf } from '../content/texts';

type WorkshopSection = 'characters' | 'skills' | 'equipment' | 'script' | 'recruits';
type VisibleWorkshopSection = Exclude<WorkshopSection, 'recruits'>;

export interface WorkshopScreenOptions {
  onArrival?: (charId: string) => Promise<void>;
  quickEditor?: QuickEditorFactory;
  closeLabel?: string;
  initialCharId?: string;
  initialSection?: WorkshopSection;
  enemyNames?: string[];
  automationUnlocked?: boolean;
  automationLockReason?: string;
  getScriptForChar?: (charId: string) => CharacterScriptInput;
  onScriptChanged?: (charId: string, script: CharacterScript) => void;
}

const SECTION_LABELS: Record<VisibleWorkshopSection, string> = {
  characters: text('workshop.section.characters'),
  skills: text('workshop.section.skills'),
  equipment: text('workshop.section.equipment'),
  script: text('workshop.section.script'),
};

const CLASS_LABELS = {
  archer: text('workshop.class.archer'),
  support: text('workshop.class.support'),
  mage: text('workshop.class.mage'),
  warrior: text('workshop.class.warrior'),
} as const;

function toVisibleSection(section: WorkshopSection | undefined): VisibleWorkshopSection {
  if (section === 'skills' || section === 'equipment' || section === 'script') return section;
  return 'characters';
}

let workshopRuleCounter = 0;
function makeWorkshopRuleId(): string {
  workshopRuleCounter += 1;
  return `workshop_rule_${workshopRuleCounter}`;
}

const SCRIPT_SELECT_STYLE =
  'background:#111722;color:#d7e5f5;border:1px solid #39516d;border-radius:7px;padding:7px 8px;font-size:12px;';
const SCRIPT_BUTTON_STYLE =
  'border:none;cursor:pointer;border-radius:10px;font-weight:bold;font-size:12px;padding:8px 11px;';

function createDefaultWorkshopScript(charId: string): CharacterScript {
  return charId === 'archer'
    ? createBasicAttackScript(makeWorkshopRuleId)
    : createParallelScript([], []);
}

export async function showWorkshopScreen(options: WorkshopScreenOptions = {}): Promise<void> {
  const graph = is3D ? await import('../edition/skillGraph') : null;
  return new Promise(resolve => {
    const {
      closeLabel = text('workshop.close.map'),
      initialCharId,
      initialSection = 'characters',
      quickEditor,
      enemyNames = [],
      automationUnlocked,
      automationLockReason,
      getScriptForChar,
      onScriptChanged,
    } = options;

    const overlay = document.createElement('div');
    overlay.classList.add('writ-workshop');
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
    const subtitleId = is3D ? 'workshop.subtitle3d' : 'workshop.subtitle';
    subtitle.textContent = text(subtitleId);
    subtitle.dataset.textId = subtitleId;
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

    let selectedCharId = initialCharId ?? roster.getUnlocked()[0]?.id ?? '';
    let gearFilter: InventoryFilter = 'all';
    let activeSection: VisibleWorkshopSection = toVisibleSection(initialSection);
    let selectedSkillNodeId: string | null = null;
    let recruitPanelOpen = initialSection === 'recruits';
    const editorSurface = createEditorSurfaceSession({
      automationUnlocked: () => automationUnlocked ?? roster.isAutomationUnlocked(),
      lockReason: () => automationLockReason ?? text('workshop.script.lockedBody'),
      getScriptForChar,
      onScriptChanged,
      defaultScriptForChar: createDefaultWorkshopScript,
    });

    function refreshEssence() {
      essenceBadge.textContent = textf('workshop.essence', { amount: roster.getEssence() });
    }

    function syncSelectedSkillNode(preferredNodeId?: string | null, forcePreferred = false) {
      if (graph) {
        if (forcePreferred) selectedSkillNodeId = preferredNodeId ?? null;
        return;
      }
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

    function selectChar(charId: string) {
      selectedCharId = charId;
      recruitPanelOpen = false;
      syncSelectedSkillNode(null, true);
      renderRoster();
      renderRight();
    }

    function selectSection(section: VisibleWorkshopSection) {
      activeSection = section;
      if (quickEditor) rightPanel.scrollTop = 0;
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

    function ensureWorkshopScript(charId: string): CharacterScript {
      return editorSurface.readScript(charId);
    }

    function commitWorkshopScript(charId: string, script: CharacterScript) {
      editorSurface.commitScript(charId, script);
    }

    function getEquipmentSummary(charId: string): string {
      const equipped = roster.getEquippedItems(charId);
      if (equipped.length === 0) return text('workshop.emptyEquipment');
      return equipped.map(item => item.name).join(' · ');
    }

    function createActionList(actions: HeroActionView[], options: { compact?: boolean } = {}): HTMLElement {
      const list = document.createElement('div');
      list.dataset.heroActionList = 'true';
      list.style.cssText = options.compact
        ? 'display:flex;flex-direction:column;gap:7px;'
        : 'display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;';

      actions.forEach((action) => {
        const row = document.createElement('div');
        row.dataset.heroAction = action.kind;
        row.style.cssText = options.compact
          ? 'padding:9px 10px;border-radius:10px;background:#101724;border:1px solid #2b3b52;'
          : 'padding:12px;border-radius:12px;background:#101724;border:1px solid #2b3b52;';
        const cooldownText = action.cooldown > 0 ? `${Math.round(action.cooldown * 10) / 10}${text('term.seconds.short')}` : '';
        row.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <div style="font-size:13px;font-weight:bold;color:#fff;">${action.icon} ${action.name}</div>
            <div style="font-size:11px;color:#8fd3ff;">${cooldownText}</div>
          </div>
          <div style="font-size:12px;color:#9fb2c9;line-height:1.45;margin-top:5px;">${action.description}</div>
        `;
        list.appendChild(row);
      });

      return list;
    }

    function createPassiveEffectList(effects: HeroPassiveEffectView[]): HTMLElement {
      const list = document.createElement('div');
      list.dataset.heroPassiveEffects = 'true';
      list.style.cssText = 'display:flex;flex-direction:column;gap:7px;';

      const attributeEffects = effects.filter(effect => effect.kind === 'attribute');
      if (attributeEffects.length === 0) {
        const empty = document.createElement('div');
        empty.style.cssText = 'font-size:12px;color:#7f96b2;line-height:1.45;';
        empty.textContent = text('workshop.hero.passiveEffectsEmpty');
        empty.dataset.textId = 'workshop.hero.passiveEffectsEmpty';
        list.appendChild(empty);
        return list;
      }

      attributeEffects.forEach((effect) => {
        const row = document.createElement('div');
        row.dataset.heroPassiveEffect = effect.kind;
        row.style.cssText = 'padding:9px 10px;border-radius:10px;background:#101724;border:1px solid #2b3b52;';
        row.innerHTML = `
          <div style="font-size:13px;font-weight:bold;color:#dce6f4;">${effect.label}</div>
          <div style="font-size:12px;color:#9fb2c9;line-height:1.45;margin-top:4px;">${effect.description}</div>
        `;
        list.appendChild(row);
      });

      return list;
    }

    function getNodeRequirement(charId: string, node: SkillNode): string {
      const state = roster.getState(charId);
      const tree = getTree(charId);
      if (!state || !tree) return text('workshop.requirement.heroUnavailable');
      if (state.unlockedNodes.includes(node.id)) return text('workshop.requirement.learned');
      if (canUnlock(state, node.id)) return text('workshop.requirement.available');
      if (state.skillPoints < node.cost.skillPoints) return text('workshop.requirement.needPoint');
      if (node.prerequisiteId) {
        const branch = tree.branches.find(candidate => candidate.id === node.branch);
        const prereq = branch?.nodes.find(candidate => candidate.id === node.prerequisiteId);
        if (prereq && !state.unlockedNodes.includes(prereq.id)) {
          return textf('workshop.requirement.prereq', { name: prereq.name });
        }
      }
      return text('workshop.requirement.locked');
    }

    function renderBranchAscensionSection(container: HTMLElement, charId: string, branchId: string) {
      const status = roster.getBranchAscensionStatus(charId, branchId);
      if (!status) return;
      if (!status.capstoneUnlocked) return;

      const section = document.createElement('section');
      section.dataset.branchAscension = branchId;
      section.style.cssText = 'border-top:1px solid #26374f;padding-top:12px;margin-top:2px;display:flex;flex-direction:column;gap:8px;';

      const title = document.createElement('div');
      title.dataset.textId = 'workshop.ascension.title';
      title.style.cssText = 'font-size:11px;color:#f0c36a;font-weight:bold;letter-spacing:.05em;';
      title.textContent = text('workshop.ascension.title');
      section.appendChild(title);

      const step = document.createElement('div');
      step.dataset.branchAscensionStep = branchId;
      step.style.cssText = 'font-size:13px;color:#dce6f4;line-height:1.45;';
      step.textContent = textf('workshop.ascension.step', {
        step: status.step,
        max: status.maxSteps,
      });
      section.appendChild(step);

      const effect = document.createElement('div');
      effect.dataset.branchAscensionEffect = branchId;
      effect.style.cssText = 'font-size:12px;color:#9fb2c9;line-height:1.5;';
      effect.textContent = text('workshop.ascension.notice');
      section.appendChild(effect);

      const stateLine = document.createElement('div');
      stateLine.dataset.branchAscensionState = branchId;
      stateLine.style.cssText = 'font-size:12px;color:#8fd3ff;line-height:1.45;';
      if (status.blockReason === 'capstone_locked') {
        stateLine.textContent = text('workshop.ascension.locked');
      } else if (status.blockReason === 'maxed') {
        stateLine.textContent = text('workshop.ascension.maxed');
      } else if (status.nextCost !== null) {
        stateLine.textContent = textf('workshop.ascension.cost', { cost: status.nextCost });
      }
      section.appendChild(stateLine);

      const action = document.createElement('button');
      action.dataset.branchAscensionBuy = branchId;
      action.textContent = status.blockReason === 'insufficient_essence'
        ? text('workshop.ascension.needEssence')
        : status.blockReason === 'maxed'
          ? text('workshop.ascension.maxedAction')
          : text('workshop.ascension.action');
      action.disabled = !status.canPurchase;
      action.style.cssText = [
        'border:none',
        'border-radius:10px',
        'padding:10px 12px',
        'font-size:12px',
        'font-weight:bold',
        `background:${action.disabled ? '#243041' : '#7255c7'}`,
        `color:${action.disabled ? '#6f87a5' : '#fff'}`,
        `cursor:${action.disabled ? 'default' : 'pointer'}`,
      ].join(';');
      if (!action.disabled) {
        action.addEventListener('click', () => {
          if (!roster.ascendBranch(charId, branchId)) return;
          refreshEssence();
          renderRight();
        });
      }
      section.appendChild(action);

      container.appendChild(section);
    }

    function renderRoster() {
      leftPanel.innerHTML = '';
      const attention = roster.getWorkshopAttentionState();
      const attentionByChar = new Map(attention.heroes.map(hero => [hero.charId, hero]));
      const recruitOpportunity = roster.getRecruitOpportunity();

      const label = document.createElement('div');
      label.style.cssText = 'font-size:10px;font-weight:bold;color:#576980;letter-spacing:.08em;padding:0 6px 4px;';
      label.textContent = text('workshop.roster.title');
      label.dataset.textId = 'workshop.roster.title';
      leftPanel.appendChild(label);

      const note = document.createElement('div');
      note.style.cssText = 'font-size:12px;color:#8da0ba;line-height:1.5;padding:0 6px 10px;';
      note.textContent = attention.totalCount > 0
        ? textf('workshop.attention.summary', { count: attention.totalCount })
        : text('workshop.roster.noAction');
      leftPanel.appendChild(note);

      for (const state of roster.getUnlocked()) {
        const def = roster.getDef(state.id);
        if (!def) continue;

        const isSelected = state.id === selectedCharId;
        const heroAttention = attentionByChar.get(state.id);
        const isActionable = (heroAttention?.totalCount ?? 0) > 0;
        const button = document.createElement('button');
        button.dataset.workshopRoster = state.id;
        if (isActionable) button.dataset.workshopAttentionHero = 'true';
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

        if (heroAttention && heroAttention.totalCount > 0) {
          const badges = document.createElement('div');
          badges.style.cssText = 'display:flex;flex-wrap:wrap;gap:5px;margin-top:8px;';
          if (heroAttention.sections.skills.active) {
            const badge = document.createElement('span');
            badge.dataset.workshopAttentionBadge = 'skills';
            badge.style.cssText = 'display:inline-flex;align-items:center;padding:3px 7px;border-radius:999px;background:#2b2410;color:#f7d774;font-size:11px;font-weight:bold;';
            badge.textContent = textf('workshop.attention.skillBadge', { count: heroAttention.sections.skills.count });
            badges.appendChild(badge);
          }
          if (heroAttention.sections.equipment.active) {
            const badge = document.createElement('span');
            badge.dataset.workshopAttentionBadge = 'equipment';
            badge.style.cssText = 'display:inline-flex;align-items:center;padding:3px 7px;border-radius:999px;background:#10283a;color:#8fd3ff;font-size:11px;font-weight:bold;';
            badge.textContent = textf('workshop.attention.equipmentBadge', { count: heroAttention.sections.equipment.count });
            badges.appendChild(badge);
          }
          button.appendChild(badges);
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

    function createSectionTabs(attention: WorkshopAttentionState) {
      const tabs = document.createElement('div');
      tabs.dataset.workshopTabs = 'true';
      tabs.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin:14px 0 18px;';
      const scriptLocked = editorSurface.getLockState().readOnly;
      const heroAttention = attention.heroes.find(hero => hero.charId === selectedCharId);

      (Object.keys(SECTION_LABELS) as VisibleWorkshopSection[]).forEach((section) => {
        const sectionAttention = section === 'skills' || section === 'equipment'
          ? heroAttention?.sections[section] ?? null
          : null;
        const isActionable = sectionAttention?.active ?? false;
        const isLockedScript = section === 'script' && scriptLocked;
        const button = document.createElement('button');
        button.dataset.workshopTab = section;
        if (isLockedScript) {
          button.dataset.workshopTabLocked = 'true';
          button.title = text('workshop.script.lockedTitle');
        }
        if (isActionable) button.dataset.workshopAttentionSection = section;
        const labelText = isLockedScript
          ? `${SECTION_LABELS[section]} · ${text('workshop.script.lockedBadge')}`
          : SECTION_LABELS[section];
        button.textContent = isActionable && sectionAttention
          ? textf('workshop.attention.sectionLabel', { label: labelText, count: sectionAttention.count })
          : labelText;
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
              : isLockedScript
                ? 'background:#161d2a;color:#788aa2;border:1px dashed #39465a;'
              : 'background:#121b2b;color:#95a2b8;border:1px solid #26374f;',
        ].join(';');
        button.addEventListener('click', () => selectSection(section));
        tabs.appendChild(button);
      });

      return tabs;
    }

    function renderHeroHeader(container: HTMLElement, charId: string) {
      const hero = getHeroStats(charId);
      if (!hero) return;
      const { state, def, stats } = hero;

      const headerCard = document.createElement('section');
      headerCard.dataset.workshopHero = 'true';
      headerCard.style.cssText = 'display:grid;grid-template-columns:minmax(180px,220px) minmax(0,1fr);gap:18px;padding:18px;border-radius:18px;background:linear-gradient(160deg,#111a29,#0d131f);border:1px solid #26374f;';

      const portraitWrap = document.createElement('div');
      portraitWrap.style.cssText = 'border-radius:16px;padding:14px;background:radial-gradient(circle at top, rgba(90,140,190,0.35), rgba(19,28,42,0.98) 58%);border:1px solid #2c435f;display:flex;align-items:center;justify-content:center;min-height:200px;';
      portraitWrap.appendChild(createCharacterPreview({
        charId,
        width: 180,
        height: 180,
        equipmentVisual: getEquipmentVisual(state.equipment),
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
      if (options.onArrival && charId !== 'archer') {
        const memory = document.createElement('button');
        memory.dataset.heroMemory = charId;
        memory.textContent = text('workshop.hero.memory');
        memory.style.cssText = 'align-self:flex-start;border:1px solid #dabb7755;border-radius:20px;padding:6px 12px;color:#ffdd9c;background:#142639;font:inherit;font-weight:700;font-size:12px;';
        memory.onclick = () => { void options.onArrival?.(charId); };
        info.appendChild(memory);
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
      if (is3D && roster.getEquippedItems(charId).length) {
        const equipped = gearCard.lastElementChild!;
        equipped.replaceChildren();
        for (const item of roster.getEquippedItems(charId)) {
          const label = document.createElement('div');
          label.style.cssText = 'display:flex;align-items:center;gap:8px;margin-top:4px;';
          const icon = itemIcon(item.id);
          icon.style.width = icon.style.height = '26px';
          label.append(icon, item.name);
          equipped.appendChild(label);
        }
      }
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
      const actionModel = buildHeroActionViewModel(charId);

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

      const actionsSection = document.createElement('section');
      actionsSection.style.cssText = 'margin-top:14px;padding:16px;border-radius:16px;background:#121b2b;border:1px solid #26374f;';
      const actionsTitle = document.createElement('div');
      actionsTitle.dataset.textId = 'workshop.hero.actionsTitle';
      actionsTitle.style.cssText = 'font-size:11px;color:#8fd3ff;font-weight:bold;letter-spacing:.05em;margin-bottom:10px;';
      actionsTitle.textContent = text('workshop.hero.actionsTitle');
      actionsSection.appendChild(actionsTitle);
      actionsSection.appendChild(createActionList(actionModel.actions));
      container.appendChild(actionsSection);

      const passiveSection = document.createElement('section');
      passiveSection.style.cssText = 'margin-top:14px;padding:16px;border-radius:16px;background:#121b2b;border:1px solid #26374f;';
      const passiveTitle = document.createElement('div');
      passiveTitle.dataset.textId = 'workshop.hero.passiveEffectsTitle';
      passiveTitle.style.cssText = 'font-size:11px;color:#f0c36a;font-weight:bold;letter-spacing:.05em;margin-bottom:10px;';
      passiveTitle.textContent = text('workshop.hero.passiveEffectsTitle');
      passiveSection.appendChild(passiveTitle);
      passiveSection.appendChild(createPassiveEffectList(actionModel.passiveEffects));
      container.appendChild(passiveSection);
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
        card.style.cssText = 'border:1px solid #253044;border-radius:14px;background:#131b28;padding:16px;display:grid;grid-template-columns:minmax(130px,170px) minmax(0,1fr);gap:14px;align-items:stretch;';

        const preview = document.createElement('div');
        preview.dataset.recruitPreview = recruit.id;
        preview.style.cssText = 'border-radius:14px;background:radial-gradient(circle at top, rgba(90,140,190,0.28), rgba(12,18,28,0.98) 62%);border:1px solid #2b3f59;display:flex;align-items:center;justify-content:center;min-height:170px;';
        preview.appendChild(createCharacterPreview({
          charId: recruit.id,
          width: 160,
          height: 160,
        }));
        card.appendChild(preview);

        const info = document.createElement('div');
        info.style.cssText = 'display:flex;flex-direction:column;gap:10px;min-width:0;';

        const top = document.createElement('div');
        top.style.cssText = 'display:flex;justify-content:space-between;align-items:flex-start;gap:8px;';
        top.innerHTML = `<div><div style="font-size:17px;font-weight:bold;">${recruit.name}</div><div style="font-size:11px;color:#7f96b2;line-height:1.5;">${CLASS_LABELS[recruit.characterClass]} · ${recruit.passiveName}</div></div><div style="font-size:12px;color:#8fd3ff;font-weight:bold;">${textf('workshop.recruitCost', { cost: recruit.recruitCost ?? 0 })}</div>`;
        info.appendChild(top);

        const desc = document.createElement('div');
        desc.style.cssText = 'font-size:12px;color:#c0c8d5;line-height:1.6;min-height:54px;';
        desc.textContent = recruit.passiveDesc;
        info.appendChild(desc);

        const actionsTitle = document.createElement('div');
        actionsTitle.dataset.textId = 'workshop.recruits.actionsTitle';
        actionsTitle.style.cssText = 'font-size:10px;color:#8fd3ff;font-weight:bold;letter-spacing:.05em;';
        actionsTitle.textContent = text('workshop.recruits.actionsTitle');
        info.appendChild(actionsTitle);
        info.appendChild(createActionList(buildHeroStartingActions(recruit.id), { compact: true }));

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
          void options.onArrival?.(recruit.id);
          selectedCharId = recruit.id;
          activeSection = 'characters';
          recruitPanelOpen = false;
          syncSelectedSkillNode(null, true);
          refreshEssence();
          renderRoster();
          renderRight();
        });
        actionRow.appendChild(hireBtn);

        info.appendChild(actionRow);
        card.appendChild(info);
        recruitList.appendChild(card);
      }
    }

    function renderSkillsSection(container: HTMLElement, charId: string) {
      syncSelectedSkillNode();
      const tree = getTree(charId);
      const state = roster.getState(charId);
      if (!tree || !state) return;

      if (graph) {
        container.appendChild(graph.skillGraph({
          tree,
          state,
          selectedNodeId: selectedSkillNodeId,
          onSelect: id => { selectedSkillNodeId = id; },
          onLearn: () => {
            renderRoster();
            container.querySelector('[data-workshop-tabs]')?.replaceWith(createSectionTabs(roster.getWorkshopAttentionState()));
          },
          ascension: (detail, branch) => renderBranchAscensionSection(detail, charId, branch),
        }));
        return;
      }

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
          ? text('workshop.skillState.learned')
          : canUnlock(state, activeNode.id)
            ? text('workshop.skillState.available')
            : text('workshop.skillState.locked');

        const heading = document.createElement('div');
        heading.innerHTML = `<div style="font-size:11px;color:#f0c36a;font-weight:bold;letter-spacing:.05em;">${branchName.toUpperCase()} · ${textf('workshop.skillDepth', { depth: activeNode.depth })} · ${textf('workshop.skillCost', { count: activeNode.cost.skillPoints })}</div><div style="font-size:22px;font-weight:bold;color:#fff;margin-top:6px;">${activeNode.name}</div><div style="font-size:12px;color:#8fa4bf;margin-top:4px;">${stateLabel}</div>`;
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

        renderBranchAscensionSection(detailCard, charId, activeNode.branch);

        const unlockBtn = document.createElement('button');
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

    function renderLockedScriptSection(container: HTMLElement) {
      const lockState = editorSurface.getLockState();
      const card = document.createElement('section');
      card.dataset.workshopScriptLocked = 'true';
      card.style.cssText = 'padding:16px;border-radius:16px;background:#121b2b;border:1px solid #2d3a50;display:flex;flex-direction:column;gap:10px;max-width:720px;';

      const title = document.createElement('div');
      title.dataset.textId = 'workshop.script.lockedTitle';
      title.style.cssText = 'font-size:11px;color:#f0c36a;font-weight:bold;letter-spacing:.05em;';
      title.textContent = text('workshop.script.lockedTitle');
      card.appendChild(title);

      const body = document.createElement('div');
      body.dataset.textId = 'workshop.script.lockedBody';
      body.style.cssText = 'font-size:13px;color:#dce6f4;line-height:1.55;';
      body.textContent = lockState.lockReason || text('workshop.script.lockedBody');
      card.appendChild(body);

      const hint = document.createElement('div');
      hint.dataset.textId = 'workshop.script.lockedHint';
      hint.style.cssText = 'font-size:12px;color:#8fa4bf;line-height:1.5;';
      hint.textContent = text('workshop.script.lockedHint');
      card.appendChild(hint);

      container.appendChild(card);
    }

    function renderScriptSection(container: HTMLElement, charId: string) {
      if (editorSurface.getLockState().readOnly) {
        renderLockedScriptSection(container);
        return;
      }

      if (quickEditor) {
        const board = quickEditor({
          charId,
          enemyNames,
          read: () => ensureWorkshopScript(charId),
          apply: next => commitWorkshopScript(charId, next),
        });
        board.dataset.workshopScript = 'true';
        container.appendChild(board);
        return;
      }

      const currentScript = normalizeCharacterScript(ensureWorkshopScript(charId));
      const priorityMode = isPriorityScript(currentScript);
      const targetPriorities: TargetPriorityRule[] = priorityMode
        ? currentScript.targetPriorities.map(priority => ({ ...priority, selector: { ...priority.selector } }))
        : [];
      const rules: Rule[] = currentScript.rules.map(rule => ({
        ...rule,
        condition: { ...rule.condition, param: rule.condition.param ? { ...rule.condition.param } : null },
        conditions: rule.conditions?.map(condition => ({
          ...condition,
          param: condition.param ? { ...condition.param } : null,
        })),
        action: {
          ...rule.action,
          param: rule.action.param ? { ...rule.action.param } : null,
        },
      }));

      const usedIds = new Set([...targetPriorities, ...rules].map(item => item.id));
      function nextWorkshopId() {
        let id = makeWorkshopRuleId();
        while (usedIds.has(id)) id = makeWorkshopRuleId();
        usedIds.add(id);
        return id;
      }

      const buildScript = (): CharacterScript => {
        if (priorityMode) {
          return currentScript.version === 2
            ? { version: 2, targetPriorities, rules }
            : { version: 3, targetPriorities, rules };
        }
        return { version: 1, rules };
      };
      const persist = (rerender = false) => {
        commitWorkshopScript(charId, buildScript());
        if (rerender) renderRight();
      };

      const topCard = document.createElement('section');
      topCard.dataset.workshopScript = 'true';
      topCard.style.cssText = 'padding:14px 16px;border-radius:14px;background:#121b2b;border:1px solid #26374f;margin-bottom:16px;';
      topCard.innerHTML = `
        <div data-text-id="workshop.script.title" style="font-size:11px;color:#8fd3ff;font-weight:bold;letter-spacing:.05em;">${text('workshop.script.title')}</div>
        <div data-text-id="workshop.script.body" style="font-size:13px;color:#dce6f4;line-height:1.55;margin-top:6px;">${text('workshop.script.body')}</div>
      `;
      container.appendChild(topCard);

      const layout = document.createElement('div');
      layout.style.cssText = 'display:grid;grid-template-columns:minmax(260px,0.72fr) minmax(0,1.4fr);gap:16px;align-items:start;';

      const priorityCard = document.createElement('section');
      priorityCard.style.cssText = 'padding:16px;border-radius:16px;background:#0f1622;border:1px solid #223148;display:flex;flex-direction:column;gap:10px;';
      const priorityTitle = document.createElement('div');
      priorityTitle.dataset.textId = 'workshop.script.priorityTitle';
      priorityTitle.style.cssText = 'font-size:11px;color:#8fd3ff;font-weight:bold;letter-spacing:.05em;';
      priorityTitle.textContent = text('workshop.script.priorityTitle');
      priorityCard.appendChild(priorityTitle);

      if (currentScript.version !== 3) {
        const banner = createCompatMigrationBanner({
          script: currentScript,
          charId,
          compact: true,
          onApply: (nextScript) => {
            commitWorkshopScript(charId, nextScript);
            renderRight();
          },
        });
        if (banner) priorityCard.appendChild(banner);
      }

      if (priorityMode) {
        priorityCard.appendChild(createEditablePriorityList({
          priorities: targetPriorities,
          enemyNames,
          mode: 'compact',
          makePriorityId: nextWorkshopId,
          onChange: () => persist(true),
        }));
      } else {
        const emptyPriority = document.createElement('div');
        emptyPriority.dataset.textId = 'workshop.script.emptyPriority';
        emptyPriority.style.cssText = 'font-size:12px;color:#8fa4bf;line-height:1.45;';
        emptyPriority.textContent = text('workshop.script.emptyPriority');
        priorityCard.appendChild(emptyPriority);
      }
      layout.appendChild(priorityCard);

      const rulesCard = document.createElement('section');
      rulesCard.style.cssText = 'padding:16px;border-radius:16px;background:#121b2b;border:1px solid #26374f;display:flex;flex-direction:column;gap:10px;min-width:0;';

      const saved = document.createElement('div');
      saved.dataset.workshopScriptSaved = charId;
      saved.dataset.textId = 'workshop.script.saved';
      saved.style.cssText = 'font-size:11px;color:#6f87a5;text-align:right;';
      saved.textContent = text('workshop.script.saved');
      rulesCard.appendChild(saved);

      rules.forEach((rule, index) => {
        const row = document.createElement('div');
        row.className = 'rule-row';
        row.dataset.ruleId = rule.id;
        row.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:10px;background:#172234;border-radius:12px;border:1px solid #31445f;max-width:100%;';

        const number = document.createElement('span');
        number.style.cssText = 'color:#6f87a5;font-size:11px;min-width:18px;text-align:right;';
        number.textContent = String(index + 1);
        row.appendChild(number);

        const labelInput = document.createElement('input');
        labelInput.type = 'text';
        labelInput.value = rule.label ?? '';
        labelInput.placeholder = text('editor.node.rulePlaceholder');
        labelInput.style.cssText = 'flex-basis:calc(100% - 28px);margin-left:28px;background:#101722;color:#d7e5f5;border:1px solid #39516d;border-radius:8px;padding:7px 9px;font-size:12px;';
        labelInput.addEventListener('input', () => {
          rule.label = labelInput.value.trim() || undefined;
          persist();
        });
        row.appendChild(labelInput);

        getRuleConditions(rule).forEach((condition, conditionIndex) => {
          const conditionRow = document.createElement('div');
          conditionRow.style.cssText = 'display:flex;align-items:center;gap:6px;flex-wrap:wrap;' +
            (conditionIndex > 0 ? 'flex-basis:100%;margin-left:28px;' : '');
          const ifLabel = document.createElement('span');
          ifLabel.textContent = conditionIndex === 0 ? text('editor.node.if') : text('editor.node.and');
          ifLabel.dataset.textId = conditionIndex === 0 ? 'editor.node.if' : 'editor.node.and';
          ifLabel.style.cssText = 'font-size:10px;color:#8ab4d8;font-weight:bold;letter-spacing:.05em;';
          conditionRow.appendChild(ifLabel);
          appendConditionControls(conditionRow, {
            rule,
            conditionIndex,
            condition,
            charId,
            selectStyle: SCRIPT_SELECT_STYLE,
            lockedSkillTitle: text('editor.node.lockedSkillTitle'),
            onChange: () => persist(true),
          });
          if (conditionIndex > 0) {
            const removeCondition = document.createElement('button');
            removeCondition.textContent = '−';
            removeCondition.style.cssText = `${SCRIPT_BUTTON_STYLE}background:#5c2530;color:#fff;padding:5px 8px;`;
            removeCondition.addEventListener('click', () => {
              const nextConditions = getRuleConditions(rule).filter((_, candidateIndex) => candidateIndex !== conditionIndex);
              rule.condition = nextConditions[0];
              rule.conditions = nextConditions.length > 1 ? nextConditions : undefined;
              persist(true);
            });
            conditionRow.appendChild(removeCondition);
          }
          row.appendChild(conditionRow);
        });

        if (getRuleConditions(rule).length < 2) {
          const addCondition = document.createElement('button');
          addCondition.textContent = text('editor.node.addCondition');
          addCondition.dataset.textId = 'editor.node.addCondition';
          addCondition.style.cssText = `${SCRIPT_BUTTON_STYLE}background:#25364a;color:#8ab4d8;padding:6px 9px;`;
          addCondition.addEventListener('click', () => {
            rule.conditions = [
              ...getRuleConditions(rule),
              { subject: 'current_enemy', predicate: 'exists', param: null },
            ];
            persist(true);
          });
          row.appendChild(addCondition);
        }

        const arrow = document.createElement('span');
        arrow.style.cssText = 'color:#8fd3ff;font-size:13px;';
        arrow.textContent = '→';
        row.appendChild(arrow);

        const thenLabel = document.createElement('span');
        thenLabel.textContent = text('editor.node.then');
        thenLabel.dataset.textId = 'editor.node.then';
        thenLabel.style.cssText = 'font-size:10px;color:#7fd49c;font-weight:bold;letter-spacing:.05em;';
        row.appendChild(thenLabel);

        appendActionControls(row, {
          rule,
          charId,
          enemyNames,
          priorityMode,
          selectStyle: SCRIPT_SELECT_STYLE,
          lockedSkillTitle: text('editor.node.lockedSkillTitle'),
          onChange: () => persist(true),
        });

        appendRuleAnalyzerFeedback(row, {
          rule,
          charId,
          scriptVersion: currentScript.version,
          allRules: rules,
          targetPriorities,
          compact: true,
          onChange: () => persist(true),
        });

        const deleteRule = document.createElement('button');
        deleteRule.textContent = '✕';
        deleteRule.style.cssText = `${SCRIPT_BUTTON_STYLE}background:#7a2d2d;color:#fff;padding:6px 9px;`;
        deleteRule.addEventListener('click', () => {
          rules.splice(index, 1);
          persist(true);
        });
        row.appendChild(deleteRule);

        rulesCard.appendChild(row);
      });

      if (priorityMode) {
        rulesCard.appendChild(createRuleArbitrationNote(true, currentScript.version === 2 ? 2 : 3));
      }

      const addRule = document.createElement('button');
      addRule.dataset.workshopAddRule = 'true';
      addRule.textContent = text('editor.node.addRule');
      addRule.dataset.textId = 'editor.node.addRule';
      addRule.style.cssText = `${SCRIPT_BUTTON_STYLE}background:#213752;color:#cfe7ff;border:1px dashed #43617f;width:100%;`;
      addRule.addEventListener('click', () => {
        rules.push({
          id: nextWorkshopId(),
          enabled: true,
          condition: { subject: 'current_enemy', predicate: 'exists', param: null },
          action: { type: 'attack', param: null },
        });
        persist(true);
      });
      rulesCard.appendChild(addRule);
      layout.appendChild(rulesCard);

      container.appendChild(layout);
    }

    function renderRight() {
      rightPanel.innerHTML = '';
      const attention = roster.getWorkshopAttentionState();

      if (recruitPanelOpen) {
        renderRecruitPanel(rightPanel);
        return;
      }

      if (!selectedCharId) {
        const hint = document.createElement('div');
        hint.style.cssText = 'color:#4e627c;font-size:14px;text-align:center;margin-top:60px;';
        hint.textContent = text('workshop.emptySelection');
        hint.dataset.textId = 'workshop.emptySelection';
        rightPanel.appendChild(hint);
        return;
      }

      const dedicatedPanel = (is3D && (activeSection === 'equipment' || activeSection === 'skills')) ||
        (quickEditor && activeSection === 'script' && !editorSurface.getLockState().readOnly);
      if (!dedicatedPanel) {
        renderHeroHeader(rightPanel, selectedCharId);
      }
      rightPanel.appendChild(createSectionTabs(attention));

      if (activeSection === 'characters') {
        renderCharactersSection(rightPanel, selectedCharId);
        return;
      }

      if (activeSection === 'skills') {
        renderSkillsSection(rightPanel, selectedCharId);
        return;
      }

      if (activeSection === 'script') {
        renderScriptSection(rightPanel, selectedCharId);
        return;
      }

      rightPanel.appendChild(createEquipmentPanel({
        activeCharId: selectedCharId,
        filter: gearFilter,
        onActiveCharChange: (charId) => selectChar(charId),
        onEquipmentChanged: (filter) => {
          if (is3D) gearFilter = filter;
          renderRoster();
          renderRight();
        },
      }));
    }

    refreshEssence();
    if (selectedCharId) {
      syncSelectedSkillNode(null, true);
    }
    renderRoster();
    renderRight();
    document.body.appendChild(overlay);
  });
}
