import { worldMap, WorldNode, NodeState, NodeType, NODE_ICONS, NODE_TYPE_LABELS } from '../core/worldMap';
import { getLevelEncounterViewModel } from '../core/levelManager';
import { setText, setTextf, text } from '../content/texts';

const TYPE_COLORS: Record<NodeType, string> = {
  story: '#3498db',
  side:  '#e67e22',
  boss:  '#e74c3c',
  farm:  '#27ae60',
};

const STATE_TEXT: Record<NodeState, string> = {
  locked:    text('worldmap.state.locked'),
  available: text('worldmap.state.available'),
  completed: text('worldmap.state.completed'),
  failed:    text('worldmap.state.failed'),
};

const STATE_COLOR: Record<NodeState, string> = {
  locked:    '#555',
  available: '#2ecc71',
  completed: '#2ecc71',
  failed:    '#e74c3c',
};

export function showWorldMap(): Promise<string | 'sandbox' | 'workshop'> {
  return new Promise<string>((resolve) => {
    const suggestedNodeId = worldMap.getSuggestedMainPathNode()?.id ?? null;
    let selectedNodeId: string | null = suggestedNodeId;

    const overlay = document.createElement('div');
    overlay.dataset.worldMapScreen = 'true';
    overlay.dataset.worldMapChapter = String(worldMap.currentChapter);
    overlay.style.cssText = [
      'position:fixed', 'inset:0', 'background:#0d0d1a', 'z-index:500',
      'display:flex', 'flex-direction:column',
      'font-family:system-ui,-apple-system,sans-serif', 'color:#fff',
    ].join(';');

    // ── Header ────────────────────────────────────────────────────────────
    const header = document.createElement('div');
    header.style.cssText = 'padding:18px 24px 14px;border-bottom:1px solid #222;flex-shrink:0;';
    const h1 = document.createElement('div');
    h1.style.cssText = 'font-size:20px;font-weight:bold;color:#f1c40f;';
    setText(h1, `worldmap.chapter.${worldMap.currentChapter}.title`);
    header.appendChild(h1);
    const h2 = document.createElement('div');
    h2.style.cssText = 'font-size:13px;color:#555;margin-top:3px;';
    setText(h2, 'worldmap.subtitle');
    header.appendChild(h2);
    const btnGroup = document.createElement('div');
    btnGroup.style.cssText = 'position:absolute;right:24px;top:14px;display:flex;gap:8px;';

    const workshopBtn = document.createElement('button');
    setText(workshopBtn, 'worldmap.action.workshop');
    workshopBtn.dataset.worldMapAction = 'workshop';
    workshopBtn.style.cssText =
      'background:#101823;color:#9fb5cf;border:1px solid #29405a;border-radius:7px;padding:9px 14px;font-weight:bold;cursor:pointer;';
    workshopBtn.addEventListener('click', () => { overlay.remove(); resolve('workshop'); });
    btnGroup.appendChild(workshopBtn);

    const sandboxBtn = document.createElement('button');
    setText(sandboxBtn, 'worldmap.action.sandbox');
    sandboxBtn.dataset.worldMapAction = 'sandbox';
    sandboxBtn.style.cssText =
      'background:#8e44ad;color:#fff;border:0;border-radius:7px;padding:9px 14px;font-weight:bold;cursor:pointer;';
    sandboxBtn.addEventListener('click', () => { overlay.remove(); resolve('sandbox'); });
    btnGroup.appendChild(sandboxBtn);

    header.style.position = 'relative';
    header.appendChild(btnGroup);
    overlay.appendChild(header);

    // ── Body: map + detail panel ──────────────────────────────────────────
    const body = document.createElement('div');
    body.style.cssText = 'display:flex;flex:1;overflow:hidden;';
    overlay.appendChild(body);

    const mapArea = document.createElement('div');
    mapArea.style.cssText = 'flex:1;overflow-y:auto;padding:28px 24px;display:flex;justify-content:center;align-items:flex-start;';
    body.appendChild(mapArea);

    const detailPanel = document.createElement('div');
    detailPanel.style.cssText = [
      'width:260px;flex-shrink:0', 'background:#12121e',
      'border-left:1px solid #222', 'padding:20px',
      'display:flex', 'flex-direction:column',
    ].join(';');
    body.appendChild(detailPanel);

    function startNode(nodeId: string) {
      overlay.remove();
      resolve(nodeId);
    }

    // ── Detail panel ──────────────────────────────────────────────────────
    function renderDetail() {
      detailPanel.innerHTML = '';

      if (!selectedNodeId) {
        const hint = document.createElement('div');
        hint.style.cssText = 'color:#333;font-size:13px;text-align:center;margin-top:48px;line-height:1.6;';
        setText(hint, 'worldmap.detail.empty');
        detailPanel.appendChild(hint);
        return;
      }

      const node = worldMap.getNodeById(selectedNodeId);
      if (!node) return;
      const state = worldMap.getState(selectedNodeId);
      const typeColor = TYPE_COLORS[node.type];

      // Icon + name
      const iconEl = document.createElement('div');
      iconEl.style.cssText = 'font-size:32px;margin-bottom:8px;';
      iconEl.textContent = NODE_ICONS[node.type];
      detailPanel.appendChild(iconEl);

      const nameEl = document.createElement('div');
      nameEl.style.cssText = 'font-size:17px;font-weight:bold;margin-bottom:4px;';
      nameEl.textContent = node.name;
      detailPanel.appendChild(nameEl);

      const typeEl = document.createElement('div');
      typeEl.style.cssText = `color:${typeColor};font-size:11px;font-weight:bold;letter-spacing:.08em;margin-bottom:14px;`;
      typeEl.textContent = NODE_TYPE_LABELS[node.type].toUpperCase();
      detailPanel.appendChild(typeEl);

      if (node.type === 'side' || node.type === 'farm') {
        const optional = document.createElement('div');
        optional.dataset.worldmapOptional = 'true';
        optional.style.cssText = 'padding:8px 10px;border-radius:10px;background:#1b2532;border:1px solid #33445d;color:#c7d8eb;font-size:12px;line-height:1.45;margin-bottom:14px;';
        setText(optional, node.type === 'farm' ? 'worldmap.optional.farm' : 'worldmap.optional.side');
        detailPanel.appendChild(optional);
      }

      if (node.route) {
        const route = document.createElement('div');
        route.dataset.worldMapRoute = node.id;
        route.dataset.worldMapLessonTag = node.route.lessonTag;
        route.dataset.worldMapRewardLink = node.route.rewardLink.id;
        route.dataset.worldMapComebackTarget = node.route.comebackTargetNodeIds.join(',');
        route.style.cssText = 'padding:10px;border-radius:10px;background:#171b25;border:1px solid #344560;color:#d6e5f8;font-size:12px;line-height:1.45;margin-bottom:14px;';
        route.textContent = node.route.rewardLink.label;
        detailPanel.appendChild(route);
      }

      if (worldMap.hasComebackMarker(node.id)) {
        const comeback = document.createElement('div');
        comeback.dataset.worldMapComeback = node.id;
        comeback.style.cssText = 'padding:8px 10px;border-radius:10px;background:#2a1f10;border:1px solid #b7782e;color:#ffd699;font-size:12px;font-weight:bold;line-height:1.4;margin-bottom:14px;';
        comeback.textContent = text('worldmap.comeback.marker');
        detailPanel.appendChild(comeback);
      }

      // State
      const stateEl = document.createElement('div');
      let stateText = STATE_TEXT[state];
      if (node.repeatable && state === 'available') stateText += ` ${text('worldmap.state.repeatableSuffix')}`;
      stateEl.style.cssText = `color:${STATE_COLOR[state]};font-size:13px;margin-bottom:14px;`;
      stateEl.textContent = stateText;
      detailPanel.appendChild(stateEl);

      if (selectedNodeId === suggestedNodeId && state === 'available') {
        const nextStep = document.createElement('div');
        nextStep.style.cssText = 'display:inline-flex;align-self:flex-start;padding:6px 10px;border-radius:999px;background:#14263d;border:1px solid #2f8cff;font-size:11px;font-weight:bold;color:#8fd3ff;margin-bottom:14px;';
        setText(nextStep, 'worldmap.nextMission');
        detailPanel.appendChild(nextStep);
      }

      // Enemies
      const eLabel = document.createElement('div');
      eLabel.style.cssText = 'color:#555;font-size:10px;font-weight:bold;letter-spacing:.08em;margin-bottom:4px;';
      setText(eLabel, 'worldmap.enemiesLabel');
      detailPanel.appendChild(eLabel);
      const eEl = document.createElement('div');
      eEl.style.cssText = 'color:#ccc;font-size:13px;margin-bottom:20px;';
      const encounter = getLevelEncounterViewModel(node.levelId);
      eEl.textContent = encounter.summary;
      detailPanel.appendChild(eEl);

      const enemyCards = encounter.enemies;
      if (enemyCards.length > 0) {
        const threatList = document.createElement('div');
        threatList.style.cssText = 'display:flex;flex-direction:column;gap:8px;margin-bottom:20px;';
        enemyCards.forEach((enemy) => {
          const row = document.createElement('div');
          row.style.cssText = 'padding:10px;border-radius:10px;background:#161d28;border:1px solid #273246;';

          const top = document.createElement('div');
          top.style.cssText = 'display:flex;justify-content:space-between;gap:8px;align-items:flex-start;';
          const name = document.createElement('div');
          name.style.cssText = 'font-size:13px;font-weight:bold;color:#eef5ff;';
          name.textContent = enemy.name;
          const role = document.createElement('div');
          role.style.cssText = 'font-size:10px;font-weight:bold;color:#f0c36a;letter-spacing:.04em;';
          role.textContent = enemy.roleLabel;
          top.append(name, role);
          row.appendChild(top);

          const summary = document.createElement('div');
          summary.style.cssText = 'font-size:12px;color:#c4d1e3;line-height:1.5;margin-top:6px;';
          summary.textContent = enemy.summary;
          row.appendChild(summary);

          if (enemy.focusHint) {
            const focus = document.createElement('div');
            focus.style.cssText = 'font-size:11px;color:#8fd3ff;font-weight:bold;margin-top:6px;';
            focus.textContent = enemy.focusHint;
            row.appendChild(focus);
          }

          threatList.appendChild(row);
        });
        detailPanel.appendChild(threatList);
      }

      // Action
      if (state === 'locked') {
        const uc = node.unlockCondition;
        const hint = document.createElement('div');
        hint.style.cssText = 'color:#444;font-size:12px;font-style:italic;line-height:1.5;';
        if (uc.type === 'complete') {
          const parent = worldMap.getNodeById(uc.nodeId);
          setTextf(hint, 'worldmap.locked.complete', { missionName: parent?.name ?? uc.nodeId });
        }
        detailPanel.appendChild(hint);
      } else {
        const startBtn = document.createElement('button');
        setText(startBtn, 'worldmap.action.start');
        startBtn.dataset.worldMapStart = 'true';
        startBtn.style.cssText = [
          'background:#27ae60', 'color:#fff', 'border:none',
          'padding:13px 20px', 'border-radius:8px', 'font-size:15px',
          'font-weight:bold', 'cursor:pointer', 'width:100%', 'transition:background .15s',
        ].join(';');
        startBtn.addEventListener('mouseover', () => { startBtn.style.background = '#229954'; });
        startBtn.addEventListener('mouseout',  () => { startBtn.style.background = '#27ae60'; });
        startBtn.addEventListener('click', () => startNode(selectedNodeId!));
        detailPanel.appendChild(startBtn);
      }
    }

    // ── Node element ──────────────────────────────────────────────────────
    function makeNodeEl(node: WorldNode): HTMLElement {
      const state = worldMap.getState(node.id);
      const typeColor = TYPE_COLORS[node.type];
      const isSelected = node.id === selectedNodeId;

      let borderColor: string;
      let bgColor: string;
      const opacity = state === 'locked' ? '0.45' : '1';

      if (isSelected) {
        borderColor = '#f1c40f';
        bgColor = '#1e1c08';
      } else if (state === 'completed') {
        borderColor = '#27ae60';
        bgColor = '#111e14';
      } else if (state === 'failed') {
        borderColor = '#c0392b';
        bgColor = '#1e1111';
      } else if (state === 'available') {
        borderColor = typeColor;
        bgColor = '#14141e';
      } else {
        borderColor = '#2a2a2a';
        bgColor = '#111118';
      }

      const el = document.createElement('div');
      el.dataset.worldMapNode = node.id;
      el.dataset.worldMapNodeState = state;
      el.dataset.worldMapNodeType = node.type;
      if (node.route) {
        el.dataset.worldMapLessonTag = node.route.lessonTag;
        el.dataset.worldMapRewardLink = node.route.rewardLink.id;
        el.dataset.worldMapComebackTarget = node.route.comebackTargetNodeIds.join(',');
      }
      if (worldMap.hasComebackMarker(node.id)) {
        el.dataset.worldMapComeback = 'true';
      }
      el.style.cssText = [
        'width:115px', 'padding:10px 12px', 'border-radius:10px', 'box-sizing:border-box',
        `border:2px solid ${borderColor}`, `background:${bgColor}`, `opacity:${opacity}`,
        state !== 'locked' ? 'cursor:pointer' : 'cursor:default',
        'transition:border-color .15s,background .15s', 'user-select:none', 'flex-shrink:0',
      ].join(';');

      const iconRow = document.createElement('div');
      iconRow.style.cssText = 'display:flex;align-items:center;gap:5px;margin-bottom:5px;';

      const icon = document.createElement('span');
      icon.style.cssText = 'font-size:15px;';
      icon.textContent = NODE_ICONS[node.type];
      iconRow.appendChild(icon);

      if (state === 'completed') {
        const badge = document.createElement('span');
        badge.style.cssText = 'color:#27ae60;font-size:13px;margin-left:auto;';
        badge.textContent = '✓';
        iconRow.appendChild(badge);
      } else if (state === 'failed') {
        const badge = document.createElement('span');
        badge.style.cssText = 'color:#e74c3c;font-size:13px;margin-left:auto;';
        badge.textContent = '✗';
        iconRow.appendChild(badge);
      }
      el.appendChild(iconRow);

      const nameEl = document.createElement('div');
      nameEl.style.cssText = 'font-size:11px;font-weight:bold;color:#ddd;line-height:1.3;margin-bottom:3px;';
      nameEl.textContent = node.name;
      el.appendChild(nameEl);

      const typeEl = document.createElement('div');
      typeEl.style.cssText = `font-size:10px;color:${state === 'locked' ? '#3a3a3a' : typeColor};`;
      typeEl.textContent = NODE_TYPE_LABELS[node.type];
      el.appendChild(typeEl);

      if (node.type === 'side' || node.type === 'farm') {
        const optionalEl = document.createElement('div');
        optionalEl.style.cssText = `font-size:9px;margin-top:3px;color:${state === 'locked' ? '#3a3a3a' : '#9fb2c9'};`;
        setText(optionalEl, 'worldmap.optional.nodeLabel');
        el.appendChild(optionalEl);
      }

      if (worldMap.hasComebackMarker(node.id)) {
        const comebackEl = document.createElement('div');
        comebackEl.style.cssText = 'font-size:9px;margin-top:3px;color:#ffd699;font-weight:bold;';
        setText(comebackEl, 'worldmap.comeback.nodeLabel');
        el.appendChild(comebackEl);
      }

      if (state !== 'locked') {
        el.addEventListener('click', () => {
          selectedNodeId = node.id;
          renderMap();
          renderDetail();
        });
      }

      return el;
    }

    // ── Map rendering ─────────────────────────────────────────────────────
    function renderMap() {
      mapArea.innerHTML = '';
      const nodes = worldMap.getNodes();
      const maxRow = Math.max(...nodes.map(n => n.row));

      const col = document.createElement('div');
      col.style.cssText = 'display:flex;flex-direction:column;align-items:flex-start;gap:0;';

      for (let row = 0; row <= maxRow; row++) {
        const rowNodes = nodes.filter(n => n.row === row);
        const main   = rowNodes.find(n => n.col === 0);
        const branch = rowNodes.find(n => n.col === 1);
        if (!main) continue;

        // Vertical connector above (except first)
        if (row > 0) {
          const vConn = document.createElement('div');
          vConn.style.cssText = 'width:2px;height:26px;background:#252535;margin:0 0 0 56px;';
          col.appendChild(vConn);
        }

        // Row: main + optional branch
        const rowEl = document.createElement('div');
        rowEl.style.cssText = 'display:flex;align-items:center;gap:0;';
        rowEl.appendChild(makeNodeEl(main));

        if (branch) {
          const hConn = document.createElement('div');
          hConn.style.cssText = 'width:28px;height:2px;background:#252535;flex-shrink:0;';
          rowEl.appendChild(hConn);
          rowEl.appendChild(makeNodeEl(branch));
        }

        col.appendChild(rowEl);
      }

      mapArea.appendChild(col);
    }

    // Initial render
    renderMap();
    renderDetail();
    document.body.appendChild(overlay);
    if (selectedNodeId) {
      mapArea.querySelector<HTMLElement>(`[data-world-map-node="${selectedNodeId}"]`)?.scrollIntoView({ block: 'nearest' });
    }
  });
}
