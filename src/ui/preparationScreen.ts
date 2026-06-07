import { roster, CHARACTER_DEFS } from '../core/roster';
import { CONDITION_OPTIONS, ACTION_OPTIONS, ScriptRuleConfig } from '../core/scriptEngine';
import { renderFlowDiagram } from './flowRenderer';
import { tooltipSystem } from './tooltipSystem';

let prepCounter = 5000;
function makePrepRuleId(): string { return `pr_${++prepCounter}`; }

function makeDefaultArcherRules(): ScriptRuleConfig[] {
  return [
    { id: makePrepRuleId(), condition: { type: 'enemy_class_present', value: 'support' }, action: { type: 'switch_target_by_class', value: 'support' } },
    { id: makePrepRuleId(), condition: { type: 'target_dead' },     action: { type: 'switch_target_lowest_hp' } },
    { id: makePrepRuleId(), condition: { type: 'cooldown_ready' },  action: { type: 'attack_target' } },
  ];
}

const LEVEL_INFO: Record<number, { name: string; enemies: string }> = {
  1: { name: 'Первая стычка',        enemies: '1 Громила' },
  2: { name: 'Логово бандитов',      enemies: 'Громила + Лекарь' },
  3: { name: 'Разбойничий лагерь',   enemies: '2 Громилы + Лекарь' },
  4: { name: 'Логово главаря',       enemies: '3 Громилы + 2 Лекаря' },
};

export interface PrepResult {
  selectedCharIds: string[];
  scripts: Map<string, ScriptRuleConfig[]>;
  autoMode: boolean;
}

const SEL_STYLE = [
  'flex:1', 'min-width:0', 'background:#2d2d2d', 'color:#ddd',
  'border:1px solid #555', 'padding:4px 6px', 'border-radius:4px', 'font-size:11px',
].join(';');

const SBTN = (extra = '') =>
  `border:none;cursor:pointer;border-radius:4px;font-weight:bold;font-size:11px;padding:3px 8px;${extra}`;

export function showPreparationScreen(options: {
  levelId: number;
  scripts: Map<string, ScriptRuleConfig[]>;
  missionName?: string;
  missionEnemies?: string;
}): Promise<PrepResult> {
  return new Promise<PrepResult>((resolve) => {
    const { levelId, scripts, missionName, missionEnemies } = options;
    const base = LEVEL_INFO[levelId] ?? { name: `Уровень ${levelId}`, enemies: '?' };
    const levelInfo = {
      name: missionName ?? base.name,
      enemies: missionEnemies ?? base.enemies,
    };

    // Deep-copy scripts so edits don't mutate the caller's map
    const localScripts = new Map<string, ScriptRuleConfig[]>();
    for (const [k, v] of scripts) {
      localScripts.set(k, v.map(r => ({ ...r, condition: { ...r.condition }, action: { ...r.action } })));
    }
    // Ensure every unlocked char has an entry (with sensible defaults)
    for (const ch of roster.getUnlocked()) {
      if (!localScripts.has(ch.id)) {
        localScripts.set(ch.id, ch.id === 'archer' ? makeDefaultArcherRules() : []);
      }
    }

    const unlockedIds = new Set<string>(roster.getUnlocked().map(c => c.id));
    const selectedIds = new Set<string>(unlockedIds);
    let viewingCharId: string = [...unlockedIds][0] ?? 'archer';
    let autoMode = true;
    let scriptViewMode: 'list' | 'flow' = 'list';

    const overlay = document.createElement('div');
    overlay.style.cssText = [
      'position:fixed', 'inset:0', 'background:rgba(0,0,0,0.88)', 'z-index:400',
      'display:flex', 'align-items:center', 'justify-content:center',
      'font-family:system-ui,-apple-system,sans-serif',
    ].join(';');

    function doResolve() {
      overlay.remove();
      resolve({ selectedCharIds: [...selectedIds], scripts: localScripts, autoMode });
    }

    // ── Script editor list view (editable) ──────────────────────────────
    function renderScriptEditor(charId: string, container: HTMLElement) {
      container.innerHTML = '';
      const rules = localScripts.get(charId) ?? [];

      const rulesList = document.createElement('div');
      rulesList.style.cssText = 'display:flex;flex-direction:column;gap:5px;margin-bottom:8px;';

      if (rules.length === 0) {
        const hint = document.createElement('p');
        hint.style.cssText = 'color:#666;font-size:12px;font-style:italic;margin:4px 0 8px;';
        hint.textContent = 'Нет правил — добавь условия для этого персонажа.';
        rulesList.appendChild(hint);
      }

      rules.forEach((rule, idx) => {
        const ci = CONDITION_OPTIONS.findIndex(
          o => o.condition.type === rule.condition.type && o.condition.value === rule.condition.value,
        );
        const ai = ACTION_OPTIONS.findIndex(
          o => o.action.type === rule.action.type && o.action.value === rule.action.value,
        );

        const row = document.createElement('div');
        row.style.cssText = [
          'display:flex', 'align-items:center', 'gap:5px', 'padding:6px 8px',
          'background:#252525', 'border-radius:6px', 'border:1.5px solid #3d3d3d',
        ].join(';');

        const numSpan = document.createElement('span');
        numSpan.style.cssText = 'color:#555;font-size:10px;min-width:14px;text-align:right;flex-shrink:0;';
        numSpan.textContent = String(idx + 1);
        row.appendChild(numSpan);

        const condSel = document.createElement('select');
        condSel.style.cssText = SEL_STYLE;
        CONDITION_OPTIONS.forEach((o, i) => {
          const opt = document.createElement('option');
          opt.value = String(i);
          opt.textContent = o.label;
          if (i === ci) opt.selected = true;
          condSel.appendChild(opt);
        });
        condSel.addEventListener('change', () => {
          const r = localScripts.get(charId)?.[idx];
          if (r) r.condition = { ...CONDITION_OPTIONS[+condSel.value].condition };
        });
        row.appendChild(condSel);

        const arrow = document.createElement('span');
        arrow.style.cssText = 'color:#3498db;font-size:13px;flex-shrink:0;';
        arrow.textContent = '→';
        row.appendChild(arrow);

        const actSel = document.createElement('select');
        actSel.style.cssText = SEL_STYLE;
        ACTION_OPTIONS.forEach((o, i) => {
          const opt = document.createElement('option');
          opt.value = String(i);
          opt.textContent = o.label;
          if (i === ai) opt.selected = true;
          actSel.appendChild(opt);
        });
        actSel.addEventListener('change', () => {
          const r = localScripts.get(charId)?.[idx];
          if (r) r.action = { ...ACTION_OPTIONS[+actSel.value].action };
        });
        row.appendChild(actSel);

        const delBtn = document.createElement('button');
        delBtn.textContent = '✕';
        delBtn.style.cssText = [
          'border:none', 'cursor:pointer', 'border-radius:4px', 'font-size:12px',
          'padding:3px 7px', 'background:#a93226', 'color:#fff', 'flex-shrink:0',
        ].join(';');
        delBtn.addEventListener('click', () => {
          localScripts.get(charId)!.splice(idx, 1);
          renderScriptEditor(charId, container);
        });
        row.appendChild(delBtn);

        rulesList.appendChild(row);
      });

      container.appendChild(rulesList);

      const addBtn = document.createElement('button');
      addBtn.textContent = '+ Добавить правило';
      addBtn.style.cssText = [
        'border:1px dashed #555', 'cursor:pointer', 'border-radius:5px',
        'font-size:12px', 'padding:6px', 'background:#252525', 'color:#aaa', 'width:100%',
      ].join(';');
      addBtn.addEventListener('click', () => {
        const r = localScripts.get(charId) ?? [];
        r.push({
          id: makePrepRuleId(),
          condition: { ...CONDITION_OPTIONS[0].condition },
          action:    { ...ACTION_OPTIONS[0].action },
        });
        localScripts.set(charId, r);
        tooltipSystem.show(
          'first_rule',
          'Условие «Всегда» заблокирует все правила ниже — ставь его последним.',
          addBtn,
        );
        renderScriptEditor(charId, container);
      });
      container.appendChild(addBtn);
    }

    // ── Full overlay re-render ────────────────────────────────────────────
    function render() {
      overlay.innerHTML = '';
      const box = document.createElement('div');
      box.style.cssText = [
        'background:#1e1e2e', 'border:2px solid #3498db', 'border-radius:14px',
        'padding:28px 32px', 'max-width:640px', 'width:95%', 'max-height:88vh',
        'overflow-y:auto', 'box-sizing:border-box', 'color:#fff',
      ].join(';');

      // ── Заголовок ──────────────────────────────────────────────────────
      const header = document.createElement('div');
      header.style.cssText = 'margin-bottom:18px;padding-bottom:14px;border-bottom:1px solid #333;';
      const title = document.createElement('div');
      title.style.cssText = 'font-size:20px;font-weight:bold;color:#3498db;margin-bottom:4px;';
      title.textContent = missionName ? levelInfo.name : `Уровень ${levelId} — ${levelInfo.name}`;
      header.appendChild(title);
      const enemyDesc = document.createElement('div');
      enemyDesc.style.cssText = 'font-size:13px;color:#888;';
      enemyDesc.textContent = `Враги: ${levelInfo.enemies}`;
      header.appendChild(enemyDesc);
      box.appendChild(header);

      // ── Выбор пачки ────────────────────────────────────────────────────
      const partyLabel = document.createElement('div');
      partyLabel.style.cssText = 'font-size:12px;font-weight:bold;color:#aaa;letter-spacing:.05em;margin-bottom:10px;';
      partyLabel.textContent = 'ВЫБЕРИ ПАЧКУ:';
      box.appendChild(partyLabel);

      const cardsRow = document.createElement('div');
      cardsRow.style.cssText = 'display:flex;gap:10px;flex-wrap:wrap;margin-bottom:20px;';

      for (const def of CHARACTER_DEFS) {
        const isUnlocked = unlockedIds.has(def.id);
        const isSelected = selectedIds.has(def.id);
        const charState  = roster.getState(def.id);
        const colorHex   = '#' + def.color.toString(16).padStart(6, '0');

        const card = document.createElement('div');
        card.style.cssText = [
          'width:145px', 'padding:12px', 'border-radius:8px', 'box-sizing:border-box',
          `border:2px solid ${isSelected ? '#3498db' : isUnlocked ? '#555' : '#333'}`,
          `background:${isSelected ? 'rgba(52,152,219,0.12)' : isUnlocked ? '#252535' : '#1a1a1f'}`,
          `opacity:${isUnlocked ? '1' : '0.5'}`,
          'transition:border-color .15s,background .15s',
          isUnlocked ? 'cursor:pointer' : '',
        ].join(';');

        if (isUnlocked && charState) {
          const nameRow = document.createElement('div');
          nameRow.style.cssText = 'display:flex;align-items:center;gap:8px;margin-bottom:8px;';

          const dot = document.createElement('div');
          dot.style.cssText = `width:14px;height:14px;border-radius:3px;background:${colorHex};flex-shrink:0;`;
          nameRow.appendChild(dot);

          const nameEl = document.createElement('div');
          nameEl.style.cssText = 'font-weight:bold;font-size:14px;flex:1;';
          nameEl.textContent = def.name;
          nameRow.appendChild(nameEl);

          const check = document.createElement('div');
          check.style.cssText = `color:${isSelected ? '#3498db' : 'transparent'};font-size:16px;transition:color .15s;`;
          check.textContent = '✓';
          nameRow.appendChild(check);

          card.appendChild(nameRow);

          for (const text of [`Уровень ${charState.level}`, `HP ${charState.maxHp}`, `ATK ${charState.atk.toFixed(1)}`]) {
            const el = document.createElement('div');
            el.style.cssText = 'font-size:11px;color:#888;';
            el.textContent = text;
            card.appendChild(el);
          }

          const passiveLine = document.createElement('div');
          passiveLine.style.cssText = [
            'margin-top:8px', 'padding-top:6px', 'border-top:1px solid #333',
            'font-size:10px', 'color:#f39c12', 'line-height:1.4',
          ].join(';');
          passiveLine.innerHTML = `<strong>${def.passiveName}</strong><br><span style="color:#999">${def.passiveDesc}</span>`;
          card.appendChild(passiveLine);

          card.addEventListener('click', () => {
            if (isSelected) {
              if (selectedIds.size > 1) selectedIds.delete(def.id);
            } else {
              selectedIds.add(def.id);
            }
            if (!selectedIds.has(viewingCharId)) {
              viewingCharId = [...selectedIds][0]!;
            }
            render();
          });
        } else {
          const lockName = document.createElement('div');
          lockName.style.cssText = 'font-weight:bold;font-size:14px;margin-bottom:8px;color:#777;';
          lockName.textContent = `🔒 ${def.name}`;
          card.appendChild(lockName);

          for (const text of ['Открывается', `после ур. ${def.unlockAfterLevel}`]) {
            const el = document.createElement('div');
            el.style.cssText = 'font-size:11px;color:#555;';
            el.textContent = text;
            card.appendChild(el);
          }
        }

        cardsRow.appendChild(card);
      }
      box.appendChild(cardsRow);

      // ── Режим игры ──────────────────────────────────────────────────────
      const modeLabel = document.createElement('div');
      modeLabel.style.cssText = 'font-size:12px;font-weight:bold;color:#aaa;letter-spacing:.05em;margin-bottom:8px;';
      modeLabel.textContent = 'РЕЖИМ ИГРЫ:';
      box.appendChild(modeLabel);

      const modeRow = document.createElement('div');
      modeRow.style.cssText = 'display:flex;gap:8px;margin-bottom:16px;';

      const manualBtn = document.createElement('button');
      manualBtn.style.cssText = [
        'flex:1', 'padding:11px 8px', 'border-radius:8px', 'font-size:13px', 'font-weight:bold',
        'cursor:pointer', 'transition:all .15s', 'text-align:center', 'line-height:1.4',
        autoMode
          ? 'background:#1c1c28;color:#666;border:2px solid #333;'
          : 'background:rgba(52,152,219,0.12);color:#3498db;border:2px solid #3498db;',
      ].join(';');
      manualBtn.innerHTML = '🎮 Вручную<br><span style="font-size:10px;font-weight:normal;opacity:.75;">Пробел · 1/2 · Tab</span>';

      const autoBtn = document.createElement('button');
      autoBtn.style.cssText = [
        'flex:1', 'padding:11px 8px', 'border-radius:8px', 'font-size:13px', 'font-weight:bold',
        'cursor:pointer', 'transition:all .15s', 'text-align:center', 'line-height:1.4',
        autoMode
          ? 'background:rgba(39,174,96,0.12);color:#27ae60;border:2px solid #27ae60;'
          : 'background:#1c1c28;color:#666;border:2px solid #333;',
      ].join(';');
      autoBtn.innerHTML = '⚡ Скрипты<br><span style="font-size:10px;font-weight:normal;opacity:.75;">Автоматизация</span>';

      manualBtn.addEventListener('click', () => { autoMode = false; scriptViewMode = 'list'; render(); });
      autoBtn.addEventListener('click', () => { autoMode = true; render(); });

      modeRow.appendChild(manualBtn);
      modeRow.appendChild(autoBtn);
      box.appendChild(modeRow);

      // ── Скрипты (только в режиме Авто) ────────────────────────────────
      if (autoMode) {
        tooltipSystem.show(
          'open_editor',
          'Правила проверяются сверху вниз. Первое сработавшее — выполняется, остальные пропускаются.',
        );

        // Заголовок секции + переключатель Список/Поток
        const scriptHeader = document.createElement('div');
        scriptHeader.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;';

        const scriptLbl = document.createElement('div');
        scriptLbl.style.cssText = 'font-size:12px;font-weight:bold;color:#aaa;letter-spacing:.05em;';
        scriptLbl.textContent = 'СКРИПТЫ:';
        scriptHeader.appendChild(scriptLbl);

        const viewToggle = document.createElement('div');
        viewToggle.style.cssText = 'display:flex;gap:3px;';

        const listBtn = document.createElement('button');
        listBtn.textContent = '≡ Список';
        listBtn.style.cssText = scriptViewMode === 'list'
          ? SBTN('background:#3498db;color:#fff;')
          : SBTN('background:#252525;color:#888;border:1px solid #444;');

        const flowBtn = document.createElement('button');
        flowBtn.textContent = '⤷ Поток';
        flowBtn.style.cssText = scriptViewMode === 'flow'
          ? SBTN('background:#3498db;color:#fff;')
          : SBTN('background:#252525;color:#888;border:1px solid #444;');

        listBtn.addEventListener('click', () => { scriptViewMode = 'list'; render(); });
        flowBtn.addEventListener('click', () => { scriptViewMode = 'flow'; render(); });

        viewToggle.appendChild(listBtn);
        viewToggle.appendChild(flowBtn);
        scriptHeader.appendChild(viewToggle);
        box.appendChild(scriptHeader);

        const selectedList = [...selectedIds];

        // Вкладки персонажей (при > 1 выбранном)
        if (selectedList.length > 1) {
          const charTabs = document.createElement('div');
          charTabs.style.cssText = 'display:flex;gap:4px;flex-wrap:wrap;margin-bottom:10px;';
          for (const charId of selectedList) {
            const def = CHARACTER_DEFS.find(d => d.id === charId);
            const isViewing = charId === viewingCharId;
            const tabBtn = document.createElement('button');
            tabBtn.textContent = def?.name ?? charId;
            tabBtn.style.cssText = [
              'border:none', 'cursor:pointer', 'border-radius:4px', 'font-size:12px',
              'font-weight:bold', 'padding:5px 12px',
              isViewing
                ? 'background:#3498db;color:#fff;'
                : 'background:#252525;color:#888;border:1px solid #444;',
            ].join(';');
            tabBtn.addEventListener('click', () => { viewingCharId = charId; render(); });
            charTabs.appendChild(tabBtn);
          }
          box.appendChild(charTabs);
        }

        const activeCharId = selectedList.includes(viewingCharId)
          ? viewingCharId
          : (selectedList[0] ?? null);

        if (!activeCharId) {
          const noCharHint = document.createElement('div');
          noCharHint.style.cssText = 'color:#e74c3c;font-size:13px;padding:8px 0;';
          noCharHint.textContent = 'Выбери хотя бы 1 персонажа чтобы редактировать скрипт.';
          box.appendChild(noCharHint);
        } else if (scriptViewMode === 'flow') {
          const flowContainer = document.createElement('div');
          flowContainer.style.cssText = 'display:flex;flex-direction:column;gap:0;margin-bottom:8px;';
          box.appendChild(flowContainer);
          renderFlowDiagram(localScripts.get(activeCharId) ?? [], flowContainer);
        } else {
          const scriptContainer = document.createElement('div');
          box.appendChild(scriptContainer);
          renderScriptEditor(activeCharId, scriptContainer);
        }
      }

      // ── Кнопка старта ──────────────────────────────────────────────────
      const footer = document.createElement('div');
      footer.style.cssText = 'display:flex;flex-direction:column;align-items:center;margin-top:20px;gap:8px;';

      const canStart = selectedIds.size > 0;
      const startBtn = document.createElement('button');
      startBtn.textContent = autoMode ? '⚡ НАЧАТЬ БОЙ' : '🎮 НАЧАТЬ БОЙ';
      startBtn.disabled = !canStart;
      startBtn.style.cssText = [
        `background:${canStart ? (autoMode ? '#27ae60' : '#3498db') : '#555'}`, 'color:#fff',
        'border:none', 'padding:14px 40px', 'border-radius:8px', 'font-size:16px',
        'font-weight:bold', `cursor:${canStart ? 'pointer' : 'not-allowed'}`, 'transition:background .15s',
      ].join(';');
      if (canStart) {
        const hoverColor = autoMode ? '#229954' : '#2980b9';
        startBtn.addEventListener('mouseover', () => { startBtn.style.background = hoverColor; });
        startBtn.addEventListener('mouseout',  () => { startBtn.style.background = autoMode ? '#27ae60' : '#3498db'; });
        startBtn.addEventListener('click', doResolve);
      }
      footer.appendChild(startBtn);

      if (!canStart) {
        const hint = document.createElement('div');
        hint.style.cssText = 'color:#e74c3c;font-size:12px;';
        hint.textContent = 'Выбери хотя бы 1 персонажа';
        footer.appendChild(hint);
      }

      box.appendChild(footer);
      overlay.appendChild(box);
    }

    render();
    document.body.appendChild(overlay);
  });
}
