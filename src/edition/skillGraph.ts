import { getCharacterDisplayName, text } from '../content/texts';
import { getEquipmentVisual } from '../core/equipment';
import { roster, type CharacterState } from '../core/roster';
import { canUnlock, describeSkillNode, type CharacterSkillTree, type SkillNode } from '../core/skillTree';
import { createCharacterPreview } from '../ui/characterPreview';
import { compass, sigil } from './skillGraphArt';
import { graphControls } from './skillGraphControls';
import { previewSkillPath } from './skillGraphEffects';
import {
  graphSize,
  neighbor,
  origin,
  pathToNode,
  skillLayout,
  type GraphNode,
  type Point,
} from './skillGraphLayout';
import './skillGraph.css';

interface GraphOptions {
  tree: CharacterSkillTree;
  state: CharacterState;
  selectedNodeId: string | null;
  onSelect: (id: string) => void;
  onLearn: () => void;
  ascension: (detail: HTMLElement, branch: string) => void;
}

const directions: Record<string, Point> = {
  ArrowRight: { x: 1, y: 0 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
};
const svgNS = 'http://www.w3.org/2000/svg';
const tick = '<path d="m3 8 3 3 7-7"/>';
const lock = '<rect x="3" y="7" width="10" height="7" rx="1"/><path d="M5 7V5a3 3 0 0 1 6 0v2"/>';
const plus = '<path d="M8 3v10M3 8h10"/>';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, label = '') {
  const part = document.createElement(tag);
  part.className = className;
  part.textContent = label;
  return part;
}

function position(part: HTMLElement, point: Point, color: string) {
  part.style.left = (point.x / graphSize.width) * 100 + '%';
  part.style.top = (point.y / graphSize.height) * 100 + '%';
  part.style.setProperty('--branch', color);
}

function connection(start: Point, end: GraphNode) {
  const line = document.createElementNS(svgNS, 'g');
  const bend = end.node.depth % 2 ? 0.11 : -0.11;
  const cx = (start.x + end.x) / 2 + bend * (end.y - start.y);
  const cy = (start.y + end.y) / 2 - bend * (end.x - start.x);
  const d = `M${start.x} ${start.y} Q${cx} ${cy} ${end.x} ${end.y}`;
  line.dataset.skillEdge = end.node.id;
  line.style.setProperty('--branch', end.color);
  line.innerHTML = `<path d="${d}" stroke="#040c18" stroke-width="8"/>
    <path d="${d}" stroke="currentColor" stroke-width="4"/>
    <path class="sg-thread" d="${d}" stroke="#fff1bc" stroke-width="1.5"/>`;
  return line;
}

function effects(node: SkillNode) {
  return describeSkillNode(node)
    .filter((line) => !(node.grantsSkill && line === node.description))
    .map((line) => {
      if (node.grantsSkill && line.startsWith(node.grantsSkill.icon)) {
        return node.grantsSkill.description;
      }
      return line.replace(/^★\s*/, '').replace(/^Капстоун [^:]+: /, '');
    });
}

export function skillGraph(options: GraphOptions) {
  const { tree, state } = options;
  const branches = skillLayout(tree);
  const nodes = branches.flatMap((branch) => branch.nodes);
  const learned = (entry: GraphNode) => state.unlockedNodes.includes(entry.node.id);
  const status = (entry: GraphNode) =>
    learned(entry) ? 'unlocked' : canUnlock(state, entry.node.id) ? 'available' : 'locked';
  const next = (list: GraphNode[]) =>
    list.find((entry) => status(entry) === 'available') ??
    list.find((entry) => !learned(entry)) ??
    list[list.length - 1];
  let selected = nodes.find(({ node }) => node.id === options.selectedNodeId) ?? next(nodes);

  const root = el('div', 'skill-graph');
  root.dataset.skilltreeRoot = '1';
  root.dataset.skillGraph = tree.charId;
  const chart = el('div', 'sg-chart');
  const header = el('div', 'sg-header');
  const title = el('div', 'sg-title');
  title.append(el('strong', '', getCharacterDisplayName(tree.charId)), el('span', '', 'Ур. ' + state.level));
  const points = el('div', 'sg-points');
  points.setAttribute('aria-live', 'polite');
  const surface = el('div', 'sg-surface');
  surface.setAttribute('role', 'group');
  surface.setAttribute(
    'aria-label',
    'Дерево навыков. Стрелки переключают узлы. Плюс и минус меняют масштаб. Home возвращает общий вид.',
  );
  const world = el('div', 'sg-world');
  const sky = document.createElementNS(svgNS, 'svg');
  sky.setAttribute('viewBox', '0 0 ' + graphSize.width + ' ' + graphSize.height);
  sky.setAttribute('aria-hidden', 'true');
  sky.innerHTML = compass();
  const portrait = el('div', 'sg-portrait');
  portrait.setAttribute('aria-hidden', 'true');
  portrait.append(
    createCharacterPreview({
      charId: tree.charId,
      width: 120,
      height: 120,
      equipmentVisual: getEquipmentVisual(state.equipment),
    }),
  );
  world.append(sky, portrait);
  surface.append(world);
  const { toolbar, reveal } = graphControls(surface, world);
  header.append(title, points, toolbar);
  const key = el('div', 'sg-legend');
  key.innerHTML = `<span><svg viewBox="0 0 16 16">${tick}</svg>Изучено</span>
    <span><svg viewBox="0 0 16 16">${plus}</svg>Доступно</span>
    <span><svg viewBox="0 0 16 16">${lock}</svg>Закрыто</span>`;
  chart.append(header, surface, key);
  const detail = el('aside', 'sg-detail');
  detail.dataset.skillNodeDetail = 'true';
  detail.setAttribute('aria-live', 'polite');
  root.append(chart, detail);

  const controls = new Map<GraphNode, HTMLButtonElement>();
  const edges = new Map<GraphNode, SVGGElement>();
  const labels = branches.map((branch) => {
    const label = el('button', 'sg-branch', branch.branch.name);
    const count = el('span', '');
    position(label, branch, branch.color);
    label.append(count);
    label.title = 'Перейти к следующему навыку ветки';
    label.onclick = () => select(next(branch.nodes), true);
    world.append(label);
    return count;
  });

  for (const entry of nodes) {
    const { node, last, color } = entry;
    const parent = nodes.find((other) => other.node.id === node.prerequisiteId);
    const edge = connection(parent ?? origin, entry);
    sky.append(edge);
    edges.set(entry, edge);

    const button = el('button', 'sg-node');
    button.dataset.skillNode = node.id;
    button.dataset.emblem = last ? 'crown' : node.grantsSkill ? 'skill' : 'passive';
    position(button, entry, color);
    button.style.width = (entry.size / graphSize.width) * 100 + '%';
    button.innerHTML =
      sigil(node) + '<span class="sg-state" aria-hidden="true"><svg viewBox="0 0 16 16"></svg></span>';
    button.title = node.name + ' · ' + effects(node)[0];
    button.onclick = () => select(entry);
    button.onfocus = () => reveal(button);
    button.onkeydown = (event) => {
      const direction = directions[event.code];
      if (!direction) return;
      event.preventDefault();
      const other = neighbor(nodes, entry, direction);
      if (other) select(other, true);
    };
    world.append(button);
    controls.set(entry, button);
  }

  function select(entry: GraphNode, focus = false) {
    selected = entry;
    options.onSelect(entry.node.id);
    update();
    const button = controls.get(entry)!;
    reveal(button);
    if (focus) button.focus({ preventScroll: true });
  }

  function update() {
    const path = pathToNode(nodes, selected);
    branches.forEach(({ nodes: list }, i) => {
      labels[i].textContent = list.filter(learned).length + '/' + list.length;
    });
    points.textContent = 'Очки навыков · ' + state.skillPoints;
    for (const entry of nodes) {
      const value = status(entry);
      const button = controls.get(entry)!;
      const label = value === 'available' ? 'Можно изучить' : value === 'locked' ? 'Закрыто' : 'Изучено';
      button.setAttribute('aria-label', entry.node.name + ' · ' + label);
      button.tabIndex = selected === entry ? 0 : -1;
      button.setAttribute('aria-pressed', String(selected === entry));
      button.dataset.skillNodeState = value;
      button.querySelector('.sg-state svg')!.innerHTML =
        value === 'available' ? plus : value === 'locked' ? lock : tick;
      const edge = edges.get(entry)!;
      edge.dataset.state = value;
      edge.dataset.path = String(path.includes(entry));
    }

    const { node, color, last } = selected;
    const preview = previewSkillPath(
      state,
      path.map((entry) => entry.node),
    );
    const branch = branches.find((item) => item.nodes.includes(selected))!;
    const known = learned(selected);
    const available = status(selected) === 'available';
    const required = path.find((item) => item !== selected && !learned(item));
    const crest = el('div', 'sg-crest');
    crest.innerHTML = sigil(node);
    const heading = el('div', 'sg-heading');
    const kind = node.grantsSkill
      ? 'Приём'
      : last
        ? 'Вершина'
        : node.unlocksCondition
          ? 'Условие'
          : 'Усиление';
    heading.append(
      el('small', '', branch.branch.name + ' · ' + node.depth + ' / ' + branch.nodes.length),
      el('h3', '', node.name),
      el('span', '', preview.skill ? kind + ' · ' + preview.skill.cooldown + ' с' : kind),
    );
    const name = el('div', 'sg-name');
    name.append(crest, heading);
    detail.style.setProperty('--branch', color);
    detail.replaceChildren(name);
    detail.scrollTop = 0;

    const trail = el('div', 'sg-trail');
    for (const item of branch.nodes) {
      const hop = el('button', '');
      hop.innerHTML = sigil(item.node);
      hop.setAttribute('aria-label', item.node.name);
      hop.setAttribute('aria-pressed', String(item === selected));
      hop.dataset.state = status(item);
      hop.title = item.node.name;
      hop.onclick = () => select(item, true);
      trail.append(hop);
    }
    detail.append(trail);
    const description = el('div', 'sg-description');
    for (const line of effects(node)) description.append(el('p', '', line));
    if (preview.skill && preview.skill.description !== node.grantsSkill?.description) {
      description.append(el('p', '', preview.skill.description));
    }
    detail.append(description);
    if (!known && preview.changes.length) {
      const summary = el('div', 'sg-compare');
      summary.append(el('small', '', required ? 'Весь путь · ' + preview.price + ' очк.' : 'После изучения'));
      for (const { label, before, after, unit } of preview.changes) {
        const row = el('div', '');
        row.append(
          el('span', '', label),
          el('span', '', Math.round(before * 100) / 100 + unit),
          el('b', '', '→ ' + Math.round(after * 100) / 100 + unit),
        );
        summary.append(row);
      }
      detail.append(summary);
    }

    const footer = el('div', 'sg-action');
    if (known) {
      footer.append(el('strong', 'sg-known', text('workshop.skillState.learned')));
      const after = branch.nodes.find((item) => item.node.prerequisiteId === node.id);
      if (after) {
        const follow = el('button', '', 'Далее · ' + after.node.name);
        follow.onclick = () => select(after, true);
        footer.append(follow);
      }
    } else {
      const cost = node.cost.skillPoints;
      const price = cost === 1 ? '1 очко навыка' : cost + ' очк. навыков';
      if (required) {
        const jump = el('button', '', 'Сначала изучи «' + required.node.name + '»');
        jump.dataset.skillRequirement = required.node.id;
        jump.onclick = () => select(required, true);
        footer.append(jump);
      } else if (!available) footer.append(el('span', '', 'При повышении уровня герой получит очко навыка.'));
      const learn = el('button', 'sg-learn', 'Изучить · ' + price);
      learn.dataset.skillLearn = node.id;
      learn.disabled = !available;
      learn.onclick = () => {
        if (!roster.unlockSkillNode(state.id, node.id)) return;
        options.onLearn();
        select(selected, true);
      };
      footer.append(learn);
    }
    detail.append(footer);
    options.ascension(detail, node.branch);
  }

  update();
  return root;
}
