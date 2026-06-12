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

function readCards(dirs: string[]): Card[] {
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
      const status = (meta.status as string) || 'draft';
      const column = status === 'in-progress' ? 'in-progress' : priority;
      cards.push({
        filename: basename(file, '.md'),
        title: extractTitle(body),
        priority,
        tags: (meta.tags as string[]) || [],
        size: (meta.size as string) || '',
        status,
        problem: extractProblem(body),
        column,
      });
    }
  }
  return cards;
}

function esc(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function generateHtml(cards: Card[], boardTitle: string): string {
  const allTags = [...new Set(cards.flatMap(c => c.tags))].sort();
  const allSizes = [...new Set(cards.map(c => c.size).filter(Boolean))].sort();
  const columns = ['P1', 'P2', 'P3', 'in-progress'];

  const tagOptions = allTags.map(t => `<option value="${esc(t)}">${esc(t)}</option>`).join('\n        ');
  const sizeOptions = allSizes.map(s => `<option value="${esc(s)}">${esc(s)}</option>`).join('\n        ');

  const columnsHtml = columns.map(col => {
    const colCards = cards.filter(c => c.column === col);
    const cardsHtml = colCards.map(card => {
      const tagsHtml = card.tags.map(t => `<span class="tag">${esc(t)}</span>`).join('');
      const sizeHtml = card.size ? `<span class="size">${esc(card.size)}</span>` : '';
      const bodyHtml = card.problem ? `<div class="card-body">${esc(card.problem)}</div>` : '';
      return `      <div class="card" data-tags="${esc(card.tags.join(','))}" data-size="${esc(card.size)}">
        <div class="card-header" onclick="toggleCard(this)">
          <div class="card-title">${esc(card.title || card.filename)}</div>
          <div class="card-chips">${tagsHtml}${sizeHtml}</div>
        </div>
        ${bodyHtml}
      </div>`;
    }).join('\n');

    return `    <div class="column">
      <h2 class="col-title">${esc(col)}</h2>
      <div class="col-count">${colCards.length}</div>
      <div class="cards">
${cardsHtml}
      </div>
    </div>`;
  }).join('\n');

  return `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(boardTitle)}</title>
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
      flex: 1;
    }

    .filters { display: flex; gap: 8px; }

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
      display: flex;
      gap: 16px;
      padding: 20px 24px;
      overflow-x: auto;
      align-items: flex-start;
    }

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
    <h1>${esc(boardTitle)}</h1>
    <div class="filters">
      <select id="filter-tag" onchange="applyFilters()">
        <option value="">все теги</option>
        ${tagOptions}
      </select>
      <select id="filter-size" onchange="applyFilters()">
        <option value="">все размеры</option>
        ${sizeOptions}
      </select>
    </div>
  </header>
  <div class="board">
${columnsHtml}
  </div>
  <script>
    function toggleCard(header) {
      const body = header.parentElement.querySelector('.card-body');
      if (body) body.classList.toggle('open');
    }

    function applyFilters() {
      const tag = document.getElementById('filter-tag').value;
      const size = document.getElementById('filter-size').value;
      document.querySelectorAll('.column').forEach(col => {
        let visible = 0;
        col.querySelectorAll('.card').forEach(card => {
          const tags = card.dataset.tags ? card.dataset.tags.split(',') : [];
          const cardSize = card.dataset.size || '';
          const ok = (!tag || tags.includes(tag)) && (!size || cardSize === size);
          card.style.display = ok ? '' : 'none';
          if (ok) visible++;
        });
        col.querySelector('.col-count').textContent = String(visible);
      });
    }
  </script>
</body>
</html>`;
}

interface BoardConfig {
  dirs: string[];
  out: string;
  title: string;
}

// Парсит --dirs a,b --out file --title "..."; без аргументов — техническая доска (npm run board).
function parseArgs(): BoardConfig {
  const args = process.argv.slice(2);
  const get = (name: string): string | undefined => {
    const i = args.indexOf(name);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const dirsArg = get('--dirs') ?? 'docs/design/active,docs/design/backlog';
  return {
    dirs: dirsArg.split(',').map(d => join(rootDir, d.trim())),
    out: join(rootDir, get('--out') ?? 'docs/board.html'),
    title: get('--title') ?? 'Backlog Board',
  };
}

const cfg = parseArgs();
const cards = readCards(cfg.dirs);
const html = generateHtml(cards, cfg.title);
writeFileSync(cfg.out, html, 'utf-8');
console.log(`Generated ${cfg.out} (${cards.length} cards)`);
