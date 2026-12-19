import './hud.css';

type Emblem = [label: string, silhouette: string, detail?: string, color?: string];

const emblems: Record<string, Emblem> = {
  '⚔': [
    'Атака',
    'M3 2l4 1 12 13-3 3L3 6ZM21 2l-4 1-5 5 3 3 6-5ZM9 12l-4 4 3 3 4-4Z',
    'M13 20l7-7m-2 5 4 4M4 13l7 7m-5-2-4 4',
  ],
  '🎯': [
    'Точный выстрел',
    'M20 10a9 9 0 1 1-6-6M16 11a5 5 0 1 1-4-4',
    'M11 13l8-8m-3 3 1-4 4-3v3h2l-4 4Z',
    '#7fe0ff',
  ],
  '💥': ['Залп', 'M2 21l3-7 4 4ZM10 21l3-7 4 4ZM2 13l3-7 4 4Z', 'M7 16 21 2M15 16l7-7M7 8l7-7', '#ffbc77'],
  '🛡': ['Щит', 'M12 2Q16 5 21 5Q21 17 12 22Q3 17 3 5Q8 5 12 2Z', 'M12 6l4 5-4 6-4-6Z', '#88cffc'],
  '✨': ['Магия', 'M10 3Q10 12 1 13Q10 13 10 22Q11 13 19 13Q11 12 10 3Z', 'M19 1v8m-4-4h8m-4 11v5m-2-2h4'],
  '🪓': [
    'Секира',
    'M8 3Q13 7 19 5Q21 8 21 15Q16 14 14 11Q10 12 5 9Z',
    'M3 22 17 2M8 9l2-4M16 11l2-4',
    '#ffac90',
  ],
  '💊': ['Лечение', 'M9 2h6v7h7v6h-7v7H9v-7H2V9h7Z', 'M12 9v6m-3-3h6', '#76f0bd'],
  '🧪': ['Зелье', 'M8 2h8v3h-1v5Q26 20 17 22H7Q-2 20 9 10V5H8Z', 'M6 14q4-2 7 0t5 0M9 17l1 2', '#97ec9f'],
  '💀': ['Череп', 'M8 21v-4C-1 16 1 2 12 2s13 14 4 15v4Z', 'M7 10l2 2m8-2-2 2m-3 7v2', '#d2b9ff'],
  '🔥': ['Пламя', 'M11 2q6 4 5 10l4-4Q24 22 12 22T5 7l2 5q5-5 4-10Z', 'M10 20q-1-2 2-6 3 3 2 6', '#ff9060'],
  '🏹': ['Лук', 'M3 20Q5 4 20 3Z', 'M5 18 21 2m-5 0h5v5M3 14v6h6'],
  '🩸': ['Вампиризм', 'M12 2C11 4 4 11 5 15a7 7 0 1 0 14 0C19 11 13 4 12 2Z', 'M9 14q-1 3 2 4', '#ff8b89'],
  '🔗': ['Связь', 'M9 10l6-6a4 4 0 0 1 6 6l-4 4M15 14l-6 6a4 4 0 0 1-6-6l4-4', 'M7 17 17 7'],
  '🦴': ['Костяной страж', 'M5 15 15 5a3 3 0 1 1 6 0q3 6-2 5L9 20q0 5-5 2-5-7 1-7Z'],
  '🕯': ['Свеча', 'M8 11h8v11H8ZM13 1Q4 10 13 8Q16 7 13 1Z', 'M9 13l3 2 3-2'],
  '⚙': [
    'Правило',
    'M9 2h6l1 4 5 1v5l-3 3 1 4-5 3-3-3-4 2-4-4 2-5-3-3 3-5 4 1Z',
    'M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  ],
  '🌊': ['Волна', 'M2 14q4 4 9-5 3-5 11-2-8 3-4 9l4 2q-6 5-11 0-6 3-9-4Z'],
  '⚡': ['Скрипт', 'M14 1 4 14h7l-1 9L21 9h-8Z'],
  '📜': ['Журнал', 'M6 3h16v5h-3v12H2v-5h3V4Z', 'M9 8h6m-6 4h4m-9 4h11v3'],
  '🔒': ['Заблокировано', 'M4 10h16v11H4ZM7 10V7a5 5 0 0 1 10 0v3', 'M12 14v3'],
  '🔄': ['Начать заново', 'M4 11a8 8 0 1 1 0 4', 'M2 5l2 6 6-2'],
  '⏭': ['Пропустить', 'M3 4l13 8-13 8Z', 'M20 4v16'],
  '⏸': ['Пауза', 'M5 4h4v16H5ZM15 4h4v16h-4Z'],
  '▶': ['Вперёд', 'M6 3l14 9-14 9Z'],
  '◀': ['Назад', 'M18 3 4 12l14 9Z'],
  '★': ['Улучшение', 'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z'],
  '✶': ['Посох', 'M3 21 15 9M12 6l6-4 4 4-4 6Z', 'M10 9l5 5M17 7l1-1'],
  '⟡': ['Лёгкая броня', 'M5 4l4-2 3 6 3-6 4 2-2 6 3 10-8 2-8-2 3-10Z', 'M8 13h8m-4-5v12'],
  '⬢': ['Латы', 'M2 5l7-3 3 4 3-4 7 3-3 6-2 8-5 3-5-3-2-8Z', 'M5 5l7 6 7-6M6 13l6 4 6-4m-6-2v6'],
  '◈': ['Реликвия', 'M12 2 21 12 12 22 3 12Z', 'M12 7l3 5-3 5-3-5Z'],
};
const aliases: Record<string, string> = {
  '💚': '💊',
  '🤜': '⚔',
  '☠': '💀',
  '🌋': '🔥',
  '📌': '🎯',
  '➶': '🏹',
};
const ornament = new RegExp('[' + Object.keys({ ...emblems, ...aliases }).join('') + ']\uFE0F?', 'gu');
const hasOrnament = new RegExp(ornament.source, 'u');
const jewels: Record<string, string> = {
  '⚪': '#a0b2cb',
  '🟢': '#75e7c7',
  '🟡': '#ffd072',
  '🔴': '#ff8586',
};

function icon(glyph: string): SVGSVGElement {
  const [label, shape, detail, color] = emblems[aliases[glyph] ?? glyph];
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'writ-mark');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', label);
  if (color) svg.style.color = color;
  for (const d of [shape, detail]) {
    if (!d) continue;
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}

function decorate(node: Text) {
  const parent = node.parentElement;
  if (!parent || !node.isConnected) return;
  // Rule indicators refresh every tick. Keep their text nodes intact.
  if (parent.classList.contains('rule-indicator') && jewels[node.data]) {
    if (parent.style.getPropertyValue('--gem') !== jewels[node.data]) {
      parent.style.setProperty('--gem', jewels[node.data]);
    }
    return;
  }
  if (
    !hasOrnament.test(node.data) ||
    parent.closest('svg,textarea,script,style,.writ-title,.atlas,[contenteditable]')
  )
    return;
  if (parent instanceof HTMLOptionElement) {
    // Native menus only accept plain text. Preserve the implicit value too.
    if (!parent.hasAttribute('value')) parent.setAttribute('value', parent.value);
    node.data = node.data.replace(ornament, '').trim();
    return;
  }
  const parts: (string | SVGSVGElement)[] = [];
  let pos = 0;
  for (const match of node.data.matchAll(ornament)) {
    if (match.index > pos) parts.push(node.data.slice(pos, match.index));
    parts.push(icon(match[0].replace('\uFE0F', '')));
    pos = match.index + match[0].length;
  }
  if (pos < node.length) parts.push(node.data.slice(pos));
  node.replaceWith(...parts);
}

function scan(root: Node) {
  if (root instanceof Text) return decorate(root);
  if (!(root instanceof HTMLElement) || !root.isConnected) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const items: Text[] = [];
  while (walker.nextNode()) items.push(walker.currentNode as Text);
  items.forEach(decorate);
  root.querySelectorAll<HTMLInputElement>('input[placeholder^="✏"]').forEach((input) => {
    input.placeholder = input.placeholder.slice(1).trim();
  });
}

export function installHud() {
  scan(document.body);
  new MutationObserver((records) => {
    for (const change of records) change.addedNodes.forEach(scan);
  }).observe(document.body, { subtree: true, childList: true });
}
