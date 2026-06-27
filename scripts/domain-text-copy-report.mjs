import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const productionRoots = [
  'index.html',
  'src/main.ts',
  'src/analytics',
  'src/content',
  'src/core',
  'src/render',
  'src/ui',
];

const categories = [
  {
    id: 'shell/static UI',
    match: (file) =>
      file === 'index.html' ||
      file === 'src/main.ts' ||
      /^src\/ui\/(titleScreen|worldMapScreen|uiManager|feedbackButton|sandboxScreen)\.ts$/.test(file),
    deletion: 'перенос стабильного shell/static UI copy в src/content/texts.ts и data-text-id на ключевых DOM узлах',
  },
  {
    id: 'content dictionaries',
    match: (file) =>
      /^src\/content\//.test(file) ||
      /^src\/core\/(worldMap|equipment|roster|skillTree|ruleTemplates|enemyViewModel|prepViewModel)\.ts$/.test(file),
    deletion: 'display names, descriptions и терминологические labels получают TextId/token-backed adapter без смены gameplay ids',
  },
  {
    id: 'editor diagnostics',
    match: (file) =>
      /^src\/core\/(scriptEngine|scriptRuleAnalyzer|scriptLibrary)\.ts$/.test(file) ||
      /^src\/ui\/(scriptEditorControls|nodeEditor|flowRenderer)\.ts$/.test(file),
    deletion: 'diagnostics, suggestions, compat banners и rule labels перенесены через Text/Copy domain',
  },
  {
    id: 'battle/result copy',
    match: (file) =>
      /^src\/core\/(battleSystem|combatLog|combatStats|levelManager|postBattleRewards|firstAutoWin)\.ts$/.test(file) ||
      /^src\/ui\/(combatLogPanel|objectiveTracker|postBattleOverlay|lootScreen|battleStatsScreen|endlessHud|endlessResultScreen|arenaPrepScreen|prepSharedControls|equipmentScreen|workshopScreen|replayScreen)\.ts$/.test(file),
    deletion: 'battle hints, result/reward summaries и prep/workshop labels получают registry-backed copy без изменения runtime semantics',
  },
  {
    id: 'narrative',
    match: (file) => /^src\/core\/narrativeManager\.ts$/.test(file) || /^src\/ui\/dialogueBox\.ts$/.test(file),
    deletion: 'реплики и narrative tokens заведены в Text/Copy registry, event flow не меняется',
  },
  {
    id: 'dev/debug exceptions',
    match: (file, value) =>
      /^src\/ui\/visualGalleryScreen\.ts$/.test(file) ||
      /^src\/render\//.test(file) ||
      /^(?:debug|trace|console|production CharacterRenderer path|Visual catalog)$/i.test(value),
    deletion: 'оставить только dev/debug/test-facing строки с owner note или убрать из production scanner scope',
  },
  {
    id: 'uncategorized',
    match: () => true,
    deletion: 'классифицировать перед enforcement или перенести строку в один из owner domains',
  },
];

function toPosix(path) {
  return path.split(/[\\/]/).join('/');
}

function walk(path) {
  const fullPath = resolve(root, path);
  if (!existsSync(fullPath)) return [];
  const entries = readdirSync(fullPath, { withFileTypes: true });
  return entries.flatMap((entry) => {
    const child = resolve(fullPath, entry.name);
    const rel = toPosix(relative(root, child));
    if (entry.isDirectory()) return walk(rel);
    if (entry.isFile() && /\.(?:ts|tsx)$/.test(entry.name)) return [rel];
    return [];
  });
}

function listProductionFiles() {
  return productionRoots.flatMap((entry) => {
    const fullPath = resolve(root, entry);
    if (!existsSync(fullPath)) return [];
    if (/\.(?:html|ts|tsx)$/.test(entry)) return [entry];
    return walk(entry);
  }).sort();
}

function lineOf(source, pos) {
  return source.getLineAndCharacterOfPosition(pos).line + 1;
}

function isImportSpecifier(node) {
  return (
    ts.isImportDeclaration(node.parent) ||
    ts.isExportDeclaration(node.parent) ||
    (ts.isCallExpression(node.parent) && node.parent.expression.kind === ts.SyntaxKind.ImportKeyword)
  );
}

function isCssLike(value) {
  return /\b(?:background|border|color|display|font|gap|height|inset|justify|line-height|margin|opacity|overflow|padding|position|text-align|transition|width|z-index)\s*:/.test(value);
}

function isSelectorLike(value) {
  return /^(?:[#.]|\[data-|canvas$|button$|input$|select$|textarea$)/.test(value);
}

function isLikelyCopy(value) {
  const normalized = value.trim();
  if (normalized.length < 2) return false;
  if (isCssLike(normalized) || isSelectorLike(normalized)) return false;
  if (/^\.{0,2}\//.test(normalized)) return false;
  if (/^[a-z0-9_/-]+$/i.test(normalized) && !/^(WRIT|P1|P2|P3)$/.test(normalized)) return false;
  return /[А-Яа-яЁё]/.test(normalized) || /[A-Za-z]{3,}(?:\s+[A-Za-z]{2,})+/.test(normalized) || /[⚔️📜💀🔄🔨🧪]/u.test(normalized);
}

function extractTsLiterals(file) {
  const sourceText = readFileSync(resolve(root, file), 'utf8');
  const source = ts.createSourceFile(file, sourceText, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const literals = [];

  function add(value, node) {
    if (isImportSpecifier(node) || !isLikelyCopy(value)) return;
    literals.push({ file, line: lineOf(source, node.getStart(source)), value: value.trim() });
  }

  function visit(node) {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      add(node.text, node);
    } else if (ts.isTemplateExpression(node)) {
      add(node.head.text, node.head);
      for (const span of node.templateSpans) add(span.literal.text, span.literal);
    }
    ts.forEachChild(node, visit);
  }

  visit(source);
  return literals;
}

function extractHtmlText(file) {
  const sourceText = readFileSync(resolve(root, file), 'utf8');
  const literals = [];
  const lines = sourceText.split(/\r?\n/);
  lines.forEach((line, index) => {
    const textNodes = [...line.matchAll(/>([^<>]+)</g)].map(match => match[1].replace(/\s+/g, ' ').trim());
    for (const value of textNodes) {
      if (isLikelyCopy(value)) literals.push({ file, line: index + 1, value });
    }
    const titleMatch = line.match(/<title>([^<>]+)<\/title>/);
    if (titleMatch && isLikelyCopy(titleMatch[1])) literals.push({ file, line: index + 1, value: titleMatch[1].trim() });
  });
  return literals;
}

function categoryFor(literal) {
  return categories.find((category) => category.match(literal.file, literal.value)) ?? categories.at(-1);
}

const files = listProductionFiles();
const literals = files.flatMap((file) => file.endsWith('.html') ? extractHtmlText(file) : extractTsLiterals(file));
const byCategory = new Map(categories.map((category) => [category.id, []]));

for (const literal of literals) {
  byCategory.get(categoryFor(literal).id).push(literal);
}

console.log('Text/Copy inventory report (report-mode, non-enforcing)');
console.log(`Production files scanned: ${files.length}`);
console.log(`Likely copy literals found: ${literals.length}`);
console.log('');

for (const category of categories) {
  const items = byCategory.get(category.id);
  const fileCount = new Set(items.map(item => item.file)).size;
  console.log(`## ${category.id}`);
  console.log(`files: ${fileCount}; literals: ${items.length}`);
  console.log(`deletion criteria: ${category.deletion}`);
  for (const item of items.slice(0, 30)) {
    console.log(`- ${item.file}:${item.line}: ${JSON.stringify(item.value)}`);
  }
  if (items.length > 30) console.log(`- ... ${items.length - 30} more`);
  console.log('');
}
