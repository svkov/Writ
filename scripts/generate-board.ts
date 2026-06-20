import { readFileSync, writeFileSync, readdirSync } from 'fs';
import { join, basename } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const rootDir = join(__dirname, '..');

interface Card {
  filename: string;
  title: string;
  priority: string;
  tags: string[];
  size: string;
  status: string;
  problem: string;
  column: string;
  epic: string;
}

function parseFrontmatter(content: string): { meta: Record<string, string | string[]>; body: string } {
  const lines = content.split('\n');
  if (lines[0] !== '---') return { meta: {}, body: content };
  const endIdx = lines.indexOf('---', 1);
  if (endIdx === -1) return { meta: {}, body: content };

  const fmLines = lines.slice(1, endIdx);
  const body = lines.slice(endIdx + 1).join('\n');

  const meta: Record<string, string | string[]> = {};
  for (const line of fmLines) {
    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;
    const key = line.slice(0, colonIdx).trim();
    const val = line.slice(colonIdx + 1).trim();
    if (val.startsWith('[')) {
      meta[key] = val.trimEnd().slice(1, -1).split(',').map(s => s.trim()).filter(Boolean);
    } else {
      meta[key] = val;
    }
  }
  return { meta, body };
}

function extractTitle(body: string): string {
  for (const line of body.split('\n')) {
    if (line.startsWith('# ')) return line.slice(2).trim();
  }
  return '';
}

function extractProblem(body: string): string {
  const lines = body.split('\n');
  let inSection = false;
  const collected: string[] = [];
  const problemRe = /^#{1,3} (Проблема|Концепция|Зачем|Цель)/;

  for (const line of lines) {
    if (line.startsWith('#')) {
      if (inSection) break;
      inSection = problemRe.test(line);
      continue;
    }
    if (inSection && line.trim() && !line.startsWith('```') && !line.startsWith('|')) {
      collected.push(line.trim());
      if (collected.length >= 3) break;
    }
  }

  if (collected.length > 0) return collected.join(' ');

  // fallback: first non-empty paragraph after title (or from start if no H1)
  const titleIdx = lines.findIndex(l => l.startsWith('# '));
  const startIdx = titleIdx >= 0 ? titleIdx + 1 : 0;
  for (let i = startIdx; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith('#') || line.startsWith('```') || line.startsWith('|')) continue;
    if (line.trim()) return line.trim();
  }
  return '';
}

function readCards(dirs: string[], forceDone = false): Card[] {
  const cards: Card[] = [];
  for (const dir of dirs) {
    let files: string[];
    try {
      files = readdirSync(dir).filter(f => f.endsWith('.md')).sort();
    } catch {
      continue;
    }
    for (const file of files) {
      const content = readFileSync(join(dir, file), 'utf-8');
      const { meta, body } = parseFrontmatter(content);
      const priority = (meta.priority as string) || 'P3';
      const rawStatus = (meta.status as string) || 'draft';
      const status = forceDone ? 'done' : rawStatus;
      const column = forceDone ? 'done' :
        (rawStatus === 'needs-architecture' || rawStatus === 'in-progress' ? rawStatus : priority);
      cards.push({
        filename: basename(file, '.md'),
        title: extractTitle(body),
        priority,
        tags: (meta.tags as string[]) || [],
        size: (meta.size as string) || '',
        status,
        problem: extractProblem(body),
        column,
        epic: (meta.epic as string) || '',
      });
    }
  }
  return cards;
}

function esc(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

interface BoardData {
  id: string;
  label: string;
  cards: Card[];
}

function renderColumns(cards: Card[]): string {
  const columns = ['needs-architecture', 'P1', 'P2', 'P3', 'in-progress', 'done'];
  return columns.map(col => {
    const colCards = cards.filter(c => c.column === col);
    const cardsHtml = colCards.map(card => {
      const epicHtml = card.epic ? `<span class="epic">${esc(card.epic)}</span>` : '';
      const tagsHtml = card.tags.map(t => `<span class="tag">${esc(t)}</span>`).join('');
      const sizeHtml = card.size ? `<span class="size">${esc(card.size)}</span>` : '';
      const bodyHtml = card.problem ? `<div class="card-body">${esc(card.problem)}</div>` : '';
      return `      <div class="card" data-tags="${esc(card.tags.join(','))}" data-size="${esc(card.size)}" data-epic="${esc(card.epic)}">
        <div class="card-header" onclick="toggleCard(this)">
          <div class="card-title">${esc(card.title || card.filename)}</div>
          <div class="card-chips">${epicHtml}${tagsHtml}${sizeHtml}</div>
        </div>
        ${bodyHtml}
      </div>`;
    }).join('\n');

    const colTitle = col === 'done' ? '✓ Done' : col === 'needs-architecture' ? 'Architecture' : col;
    const colClass = col === 'done' ? 'column col-done' : 'column';
    return `    <div class="${colClass}" data-col="${esc(col)}">
      <h2 class="col-title">${esc(colTitle)}</h2>
      <div class="col-count">${colCards.length}</div>
      <div class="cards">
${cardsHtml}
      </div>
    </div>`;
  }).join('\n');
}

interface EpicRollup { id: string; total: number; done: number; }
interface BoardMeta { tags: string[]; sizes: string[]; epics: EpicRollup[]; }

function generateHtml(boards: BoardData[]): string {
  const meta: Record<string, BoardMeta> = {};
  for (const b of boards) {
    const epicCounts: Record<string, { total: number; done: number }> = {};
    for (const c of b.cards) {
      if (!c.epic) continue;
      const e = (epicCounts[c.epic] ??= { total: 0, done: 0 });
      e.total++;
      if (c.column === 'done' || c.status === 'done') e.done++;
    }
    meta[b.id] = {
      tags: [...new Set(b.cards.flatMap(c => c.tags))].sort(),
      sizes: [...new Set(b.cards.map(c => c.size).filter(Boolean))].sort(),
      epics: Object.keys(epicCounts).sort().map(id => ({ id, total: epicCounts[id].total, done: epicCounts[id].done })),
    };
  }

  const tabsHtml = boards.map((b, i) =>
    `<button class="tab${i === 0 ? ' active' : ''}" data-board="${esc(b.id)}" onclick="showBoard('${esc(b.id)}')">${esc(b.label)} <span class="tab-count">${b.cards.length}</span></button>`
  ).join('\n      ');

  const boardsHtml = boards.map((b, i) =>
    `  <div class="board${i === 0 ? ' active' : ''}" data-board="${esc(b.id)}">
${renderColumns(b.cards)}
  </div>`
  ).join('\n');

  const firstId = boards[0]?.id ?? '';

  return `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Writ · Доски</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      background: #0f1117;
      color: #e2e8f0;
      min-height: 100vh;
    }

    header {
      display: flex;
      align-items: center;
      gap: 16px;
      padding: 16px 24px;
      background: #1a1f2e;
      border-bottom: 1px solid #2d3748;
    }

    header h1 {
      font-size: 18px;
      font-weight: 600;
      color: #fff;
      flex: 0 0 auto;
    }

    .open-count {
      flex: 0 0 auto;
      background: #242937;
      border: 1px solid #2d3748;
      border-radius: 999px;
      padding: 4px 10px;
      color: #a0aec0;
      font-size: 12px;
    }

    .tabs { display: flex; gap: 6px; }

    .tab {
      background: #2d3748;
      border: 1px solid #4a5568;
      color: #a0aec0;
      border-radius: 6px;
      padding: 6px 12px;
      font-size: 13px;
      cursor: pointer;
    }

    .tab:hover { border-color: #718096; }
    .tab.active { background: #3b4a63; color: #fff; border-color: #718096; }
    .tab-count { opacity: 0.6; font-size: 11px; margin-left: 4px; }

    .filters { display: flex; gap: 8px; margin-left: auto; }

    select {
      background: #2d3748;
      border: 1px solid #4a5568;
      color: #e2e8f0;
      border-radius: 6px;
      padding: 6px 10px;
      font-size: 13px;
      cursor: pointer;
    }

    select:hover { border-color: #718096; }

    .board {
      display: none;
      gap: 16px;
      padding: 20px 24px;
      overflow-x: auto;
      align-items: flex-start;
    }

    .board.active { display: flex; }

    .column.col-done { display: none; }
    body.show-done .column.col-done { display: block; }

    .done-toggle { display: flex; align-items: center; gap: 6px; font-size: 13px; color: #a0aec0; cursor: pointer; user-select: none; }
    .done-toggle input { cursor: pointer; }

    .column {
      flex: 0 0 260px;
      background: #1a1f2e;
      border-radius: 10px;
      border: 1px solid #2d3748;
      overflow: hidden;
    }

    .col-title {
      font-size: 13px;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      color: #a0aec0;
      padding: 12px 14px 4px;
    }

    .col-count {
      font-size: 12px;
      color: #4a5568;
      padding: 0 14px 10px;
      border-bottom: 1px solid #2d3748;
    }

    .cards { padding: 10px 10px; display: flex; flex-direction: column; gap: 8px; }

    .card {
      background: #242937;
      border: 1px solid #2d3748;
      border-radius: 8px;
      overflow: hidden;
      transition: border-color 0.15s;
    }

    .card:hover { border-color: #4a5568; }

    .card-header {
      padding: 10px 12px;
      cursor: pointer;
      user-select: none;
    }

    .card-title {
      font-size: 13px;
      font-weight: 500;
      color: #e2e8f0;
      margin-bottom: 6px;
      line-height: 1.4;
    }

    .card-chips { display: flex; flex-wrap: wrap; gap: 4px; }

    .tag {
      background: #2d3748;
      color: #90cdf4;
      border-radius: 4px;
      padding: 2px 6px;
      font-size: 11px;
    }

    .epic {
      background: #3a2d52;
      color: #d6bcff;
      border-radius: 4px;
      padding: 2px 6px;
      font-size: 11px;
      font-weight: 600;
    }

    .size {
      background: #2d4a22;
      color: #9ae6b4;
      border-radius: 4px;
      padding: 2px 6px;
      font-size: 11px;
      font-weight: 600;
    }

    .card-body {
      display: none;
      padding: 0 12px 10px;
      font-size: 12px;
      color: #a0aec0;
      line-height: 1.5;
      border-top: 1px solid #2d3748;
      padding-top: 8px;
      margin-top: 0;
    }

    .card-body.open { display: block; }
  </style>
</head>
<body>
  <header>
    <h1>Writ · Доски</h1>
    <span class="open-count" id="open-count"></span>
    <div class="tabs">
      ${tabsHtml}
    </div>
    <div class="filters">
      <label class="done-toggle"><input type="checkbox" id="show-done" onchange="toggleDone()"> Готовые</label>
      <select id="filter-epic" onchange="applyFilters()">
        <option value="">все эпики</option>
      </select>
      <select id="filter-tag" onchange="applyFilters()">
        <option value="">все теги</option>
      </select>
      <select id="filter-size" onchange="applyFilters()">
        <option value="">все размеры</option>
      </select>
    </div>
  </header>
${boardsHtml}
  <script>
    var BOARD_META = ${JSON.stringify(meta)};
    var currentBoard = ${JSON.stringify(firstId)};

    function toggleCard(header) {
      var body = header.parentElement.querySelector('.card-body');
      if (body) body.classList.toggle('open');
    }

    function toggleDone() {
      document.body.classList.toggle('show-done', document.getElementById('show-done').checked);
    }

    function populateFilters(boardId) {
      var m = BOARD_META[boardId] || { tags: [], sizes: [], epics: [] };
      var epicSel = document.getElementById('filter-epic');
      var tagSel = document.getElementById('filter-tag');
      var sizeSel = document.getElementById('filter-size');
      epicSel.innerHTML = '<option value="">все эпики</option>' +
        (m.epics || []).map(function (e) { return '<option value="' + e.id + '">' + e.id + ' (' + e.done + '/' + e.total + ')</option>'; }).join('');
      tagSel.innerHTML = '<option value="">все теги</option>' +
        m.tags.map(function (t) { return '<option value="' + t + '">' + t + '</option>'; }).join('');
      sizeSel.innerHTML = '<option value="">все размеры</option>' +
        m.sizes.map(function (s) { return '<option value="' + s + '">' + s + '</option>'; }).join('');
    }

    function showBoard(id) {
      currentBoard = id;
      var boards = document.querySelectorAll('.board');
      for (var i = 0; i < boards.length; i++) boards[i].classList.toggle('active', boards[i].dataset.board === id);
      var tabs = document.querySelectorAll('.tab');
      for (var j = 0; j < tabs.length; j++) tabs[j].classList.toggle('active', tabs[j].dataset.board === id);
      populateFilters(id);
      applyFilters();
    }

    function applyFilters() {
      var epic = document.getElementById('filter-epic').value;
      var tag = document.getElementById('filter-tag').value;
      var size = document.getElementById('filter-size').value;
      var board = document.querySelector('.board[data-board="' + currentBoard + '"]');
      if (!board) return;
      var cols = board.querySelectorAll('.column');
      var open = 0;
      for (var i = 0; i < cols.length; i++) {
        var visible = 0;
        var cards = cols[i].querySelectorAll('.card');
        for (var k = 0; k < cards.length; k++) {
          var tags = cards[k].dataset.tags ? cards[k].dataset.tags.split(',') : [];
          var cardSize = cards[k].dataset.size || '';
          var cardEpic = cards[k].dataset.epic || '';
          var ok = (!epic || cardEpic === epic) && (!tag || tags.indexOf(tag) !== -1) && (!size || cardSize === size);
          cards[k].style.display = ok ? '' : 'none';
          if (ok) visible++;
        }
        cols[i].querySelector('.col-count').textContent = String(visible);
        if (cols[i].dataset.col !== 'done') open += visible;
      }
      document.getElementById('open-count').textContent = 'открыто: ' + open;
    }

    populateFilters(currentBoard);
    applyFilters();
  </script>
</body>
</html>`;
}

const BOARDS = [
  { id: 'tech', label: 'Технический', dirs: ['docs/design/active', 'docs/design/backlog'], doneDirs: ['docs/design/reference'] },
  { id: 'growth', label: 'Рост', dirs: ['docs/growth/backlog'], doneDirs: ['docs/growth/done'] },
];

const boardData: BoardData[] = BOARDS.map(b => ({
  id: b.id,
  label: b.label,
  cards: [
    ...readCards(b.dirs.map(d => join(rootDir, d))),
    ...readCards(b.doneDirs.map(d => join(rootDir, d)), true),
  ],
}));

const html = generateHtml(boardData);
const outPath = join(rootDir, 'docs/board.html');
writeFileSync(outPath, html, 'utf-8');
console.log(`Generated ${outPath} (${boardData.map(b => `${b.id}:${b.cards.length}`).join(', ')})`);
