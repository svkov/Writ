import { roster } from '../core/roster';
import { getTree, canUnlock, SkillNode } from '../core/skillTree';
import { text, textf } from '../content/texts';

type NodeState = 'unlocked' | 'available' | 'locked';
interface RenderSkillTreeOptions {
  onUpdate?: () => void;
  onNodeSelected?: (nodeId: string) => void;
  selectedNodeId?: string | null;
  recommendedNodeId?: string | null;
}

function getNodeState(charId: string, node: SkillNode): NodeState {
  const state = roster.getState(charId);
  if (!state) return 'locked';
  if (state.unlockedNodes.includes(node.id)) return 'unlocked';
  if (canUnlock(state, node.id)) return 'available';
  return 'locked';
}

const NODE_COLORS: Record<NodeState, { border: string; bg: string; bgHover: string; text: string }> = {
  unlocked:  { border: '#27ae60', bg: '#0d1e10', bgHover: '#0d1e10', text: '#2ecc71' },
  available: { border: '#3498db', bg: '#0d1a2e', bgHover: '#1a2a3e', text: '#fff' },
  locked:    { border: '#2a2a2a', bg: '#111118', bgHover: '#111118', text: '#444' },
};

/**
 * Renders the skill tree for charId into container.
 * onUpdate is called after a node is purchased so the caller can re-render badges etc.
 */
export function renderSkillTree(
  container: HTMLElement,
  charId: string,
  onUpdateOrOptions?: (() => void) | RenderSkillTreeOptions,
): void {
  const options: RenderSkillTreeOptions = typeof onUpdateOrOptions === 'function'
    ? { onUpdate: onUpdateOrOptions }
    : (onUpdateOrOptions ?? {});
  const { onUpdate, onNodeSelected, selectedNodeId, recommendedNodeId } = options;
  container.innerHTML = '';
  container.style.cssText = 'display:flex;flex-direction:column;gap:20px;';

  const tree = getTree(charId);
  const state = roster.getState(charId);
  if (!tree || !state) {
    const msg = document.createElement('div');
    msg.style.cssText = 'color:#555;font-size:13px;';
    msg.textContent = text('skilltree.unavailable');
    msg.dataset.textId = 'skilltree.unavailable';
    container.appendChild(msg);
    return;
  }

  // Points header
  const pointsRow = document.createElement('div');
  pointsRow.style.cssText = 'font-size:13px;font-weight:bold;';
  pointsRow.style.color = state.skillPoints > 0 ? '#f1c40f' : '#555';
  pointsRow.textContent = state.skillPoints > 0
    ? textf('skilltree.points', { count: state.skillPoints })
    : text('skilltree.points.empty');
  container.appendChild(pointsRow);

  // Branches grid
  const branchRow = document.createElement('div');
  branchRow.style.cssText = 'display:flex;gap:14px;flex-wrap:wrap;';

  for (const branch of tree.branches) {
    const col = document.createElement('div');
    col.style.cssText = [
      'display:flex;flex-direction:column;gap:8px;',
      'min-width:130px;flex:1;',
      'background:#12121e;border:1px solid #1e2a3a;border-radius:10px;padding:12px 10px;',
    ].join('');

    const branchTitle = document.createElement('div');
    branchTitle.style.cssText =
      'font-size:11px;font-weight:bold;color:#3498db;letter-spacing:.06em;margin-bottom:4px;';
    branchTitle.textContent = branch.name.toUpperCase();
    col.appendChild(branchTitle);

    for (const node of branch.nodes) {
      const ns = getNodeState(charId, node);
      const c = NODE_COLORS[ns];
      const isSelected = node.id === selectedNodeId;
      const isRecommended = node.id === recommendedNodeId;

      const el = document.createElement('div');
      el.dataset.skillNode = node.id;
      el.dataset.skillNodeState = ns;
      if (isRecommended) el.dataset.skillNodeRecommended = 'true';
      el.style.cssText = [
        `border:1.5px solid ${isSelected ? '#f0c36a' : c.border}`,
        `background:${c.bg}`,
        `color:${c.text}`,
        'border-radius:7px;padding:8px 10px;',
        onNodeSelected || ns === 'available' ? 'cursor:pointer;' : 'cursor:default;',
        `box-shadow:${isSelected ? '0 0 0 1px rgba(240,195,106,0.28)' : isRecommended ? '0 0 0 1px rgba(240,195,106,0.16)' : 'none'}`,
        'transition:background .12s,border-color .12s,box-shadow .12s;',
        ns === 'locked' ? 'opacity:0.5;' : '',
      ].join('');

      const nameRow = document.createElement('div');
      nameRow.style.cssText =
        'display:flex;align-items:center;justify-content:space-between;margin-bottom:2px;';

      const nameEl = document.createElement('span');
      nameEl.style.cssText = 'font-size:12px;font-weight:bold;';
      nameEl.textContent = node.name;
      nameRow.appendChild(nameEl);

      const tierEl = document.createElement('span');
      tierEl.style.cssText = 'font-size:10px;opacity:.7;';
      tierEl.textContent = ns === 'unlocked' ? '✓' : isRecommended ? text('skilltree.recommended') : `T${node.tier}`;
      nameRow.appendChild(tierEl);
      el.appendChild(nameRow);

      const descEl = document.createElement('div');
      descEl.style.cssText = 'font-size:11px;opacity:.75;';
      descEl.textContent = node.description;
      el.appendChild(descEl);

      if (onNodeSelected || ns === 'available') {
        el.addEventListener('mouseover', () => {
          el.style.background = c.bgHover;
          el.style.borderColor = onNodeSelected && isSelected ? '#f0c36a' : '#5dade2';
        });
        el.addEventListener('mouseout', () => {
          el.style.background = c.bg;
          el.style.borderColor = isSelected ? '#f0c36a' : c.border;
        });
        el.addEventListener('click', () => {
          if (onNodeSelected) {
            onNodeSelected(node.id);
            return;
          }
          if (roster.unlockSkillNode(charId, node.id)) {
            renderSkillTree(container, charId, options);
            onUpdate?.();
          }
        });
      }

      col.appendChild(el);
    }

    branchRow.appendChild(col);
  }

  container.appendChild(branchRow);
}
