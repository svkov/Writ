import { roster } from '../core/roster';
import { renderSkillTree } from './skillTreeScreen';

export function showWorkshopScreen(): Promise<void> {
  return new Promise(resolve => {
    const overlay = document.createElement('div');
    overlay.style.cssText = [
      'position:fixed', 'inset:0', 'background:#0d0d1a', 'z-index:500',
      'display:flex', 'flex-direction:column',
      'font-family:system-ui,-apple-system,sans-serif', 'color:#fff',
    ].join(';');

    // ── Header ──────────────────────────────────────────────────────────
    const header = document.createElement('div');
    header.style.cssText =
      'padding:16px 24px;border-bottom:1px solid #1e1e2e;display:flex;align-items:center;flex-shrink:0;gap:16px;';

    const title = document.createElement('div');
    title.style.cssText = 'font-size:18px;font-weight:bold;color:#f1c40f;flex:1;';
    title.textContent = 'МАСТЕРСКАЯ';
    header.appendChild(title);

    const backBtn = document.createElement('button');
    backBtn.textContent = '← На карту';
    backBtn.style.cssText = [
      'background:transparent;color:#aaa;border:1px solid #333;',
      'border-radius:7px;padding:8px 14px;font-size:13px;cursor:pointer;',
      'transition:color .12s,border-color .12s;',
    ].join('');
    backBtn.addEventListener('mouseover', () => { backBtn.style.color = '#fff'; backBtn.style.borderColor = '#555'; });
    backBtn.addEventListener('mouseout',  () => { backBtn.style.color = '#aaa'; backBtn.style.borderColor = '#333'; });
    backBtn.addEventListener('click', () => { overlay.remove(); resolve(); });
    header.appendChild(backBtn);
    overlay.appendChild(header);

    // ── Body ─────────────────────────────────────────────────────────────
    const body = document.createElement('div');
    body.style.cssText = 'display:flex;flex:1;overflow:hidden;';
    overlay.appendChild(body);

    // Left panel — character list
    const leftPanel = document.createElement('div');
    leftPanel.style.cssText = [
      'width:180px;flex-shrink:0;background:#0a0a18;',
      'border-right:1px solid #1e1e2e;',
      'display:flex;flex-direction:column;padding:12px 8px;gap:6px;overflow-y:auto;',
    ].join('');
    body.appendChild(leftPanel);

    // Right panel — skill tree content
    const rightPanel = document.createElement('div');
    rightPanel.style.cssText = 'flex:1;padding:20px 24px;overflow-y:auto;';
    body.appendChild(rightPanel);

    let selectedCharId = '';

    function selectChar(charId: string) {
      selectedCharId = charId;
      renderRoster();
      renderRight();
    }

    function renderRoster() {
      leftPanel.innerHTML = '';

      const label = document.createElement('div');
      label.style.cssText =
        'font-size:10px;font-weight:bold;color:#555;letter-spacing:.08em;padding:0 4px 8px;';
      label.textContent = 'ПЕРСОНАЖИ';
      leftPanel.appendChild(label);

      for (const state of roster.getUnlocked()) {
        const def = roster.getDef(state.id);
        if (!def) continue;

        const btn = document.createElement('div');
        const isSelected = state.id === selectedCharId;
        btn.style.cssText = [
          'padding:10px 10px;border-radius:8px;cursor:pointer;',
          `background:${isSelected ? '#1a1a2e' : 'transparent'}`,
          `border:1.5px solid ${isSelected ? '#3498db' : 'transparent'}`,
          'transition:background .12s,border-color .12s;',
        ].join('');

        const nameRow = document.createElement('div');
        nameRow.style.cssText = 'display:flex;align-items:center;justify-content:space-between;';

        const nameEl = document.createElement('span');
        nameEl.style.cssText = 'font-size:13px;font-weight:bold;';
        nameEl.textContent = def.name;
        nameRow.appendChild(nameEl);

        const lvlEl = document.createElement('span');
        lvlEl.style.cssText = 'font-size:11px;color:#888;';
        lvlEl.textContent = `${state.level}`;
        nameRow.appendChild(lvlEl);
        btn.appendChild(nameRow);

        if (state.skillPoints > 0) {
          const badge = document.createElement('div');
          badge.style.cssText = 'font-size:11px;color:#f1c40f;margin-top:2px;';
          badge.textContent = `✦ ${state.skillPoints} очко${state.skillPoints > 1 ? 'в' : ''}`;
          btn.appendChild(badge);
        }

        btn.addEventListener('mouseover', () => {
          if (state.id !== selectedCharId) btn.style.background = '#12121e';
        });
        btn.addEventListener('mouseout', () => {
          if (state.id !== selectedCharId) btn.style.background = 'transparent';
        });
        btn.addEventListener('click', () => selectChar(state.id));
        leftPanel.appendChild(btn);
      }
    }

    function renderRight() {
      rightPanel.innerHTML = '';

      if (!selectedCharId) {
        const hint = document.createElement('div');
        hint.style.cssText = 'color:#333;font-size:14px;text-align:center;margin-top:60px;';
        hint.textContent = 'Выбери персонажа слева';
        rightPanel.appendChild(hint);
        return;
      }

      const state = roster.getState(selectedCharId);
      const def = roster.getDef(selectedCharId);
      if (!state || !def) return;

      // Character header
      const charHeader = document.createElement('div');
      charHeader.style.cssText = 'margin-bottom:20px;';

      const charName = document.createElement('div');
      charName.style.cssText = 'font-size:20px;font-weight:bold;margin-bottom:4px;';
      charName.textContent = `${def.name}`;

      const charStats = document.createElement('div');
      charStats.style.cssText = 'font-size:12px;color:#777;';
      charStats.textContent =
        `Ур. ${state.level}  ·  HP ${Math.round(state.maxHp)}  ·  ATK ${Math.round(state.atk * 10) / 10}  ·  DEF ${Math.round(state.def * 10) / 10}  ·  КД ${Math.round(state.cd * 10) / 10}с`;

      charHeader.appendChild(charName);
      charHeader.appendChild(charStats);
      rightPanel.appendChild(charHeader);

      // Divider
      const div = document.createElement('div');
      div.style.cssText = 'height:1px;background:#1e1e2e;margin-bottom:16px;';
      rightPanel.appendChild(div);

      // Skill tree section title
      const treeTitle = document.createElement('div');
      treeTitle.style.cssText = 'font-size:12px;font-weight:bold;color:#555;letter-spacing:.08em;margin-bottom:12px;';
      treeTitle.textContent = 'ВЕТКИ СКИЛЛОВ';
      rightPanel.appendChild(treeTitle);

      // Skill tree container
      const treeContainer = document.createElement('div');
      treeContainer.setAttribute('data-skilltree-root', '1');
      rightPanel.appendChild(treeContainer);

      renderSkillTree(treeContainer, selectedCharId, () => {
        // Refresh left panel badges after purchase
        renderRoster();
        // Refresh stats line
        const newState = roster.getState(selectedCharId);
        if (newState) {
          charStats.textContent =
            `Ур. ${newState.level}  ·  HP ${Math.round(newState.maxHp)}  ·  ATK ${Math.round(newState.atk * 10) / 10}  ·  DEF ${Math.round(newState.def * 10) / 10}  ·  КД ${Math.round(newState.cd * 10) / 10}с`;
        }
      });
    }

    // Initial selection
    const first = roster.getUnlocked()[0];
    if (first) selectedCharId = first.id;

    renderRoster();
    renderRight();

    document.body.appendChild(overlay);
  });
}
