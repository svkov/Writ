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
    id: 'registry-owned copy',
    disposition: 'owner-noted exception',
    owner: 'Text/Copy domain',
    match: (file) => /^src\/content\/texts\.ts$/.test(file),
    deletion: 'не удалять: это canonical registry; debt только если player-facing copy появляется вне registry',
    registryCriteria: 'строки остаются здесь, если они player-facing, переводимые или используются как stable data-text-id contract',
  },
  {
    id: 'shell/static UI',
    disposition: 'player-facing candidate',
    owner: 'Application Shell / Text/Copy',
    match: (file) =>
      file === 'index.html' ||
      file === 'src/main.ts' ||
      /^src\/ui\/(titleScreen|worldMapScreen|uiManager|feedbackButton|sandboxScreen)\.ts$/.test(file),
    deletion: 'перенос стабильного shell/static UI copy в src/content/texts.ts и data-text-id на ключевых DOM узлах',
    registryCriteria: 'видимый текст shell/title/world/sandbox/feedback должен идти через text()/textf()/setText(); style/html snippets остаются dev-owned noise',
  },
  {
    id: 'content dictionaries',
    disposition: 'player-facing candidate',
    owner: 'Content Catalog / Text/Copy',
    match: (file) =>
      /^src\/core\/(worldMap|equipment|roster|skillTree|ruleTemplates|enemyViewModel|prepViewModel)\.ts$/.test(file),
    deletion: 'display names, descriptions и терминологические labels получают TextId/token-backed adapter без смены gameplay ids',
    registryCriteria: 'display names/descriptions/labels move to registry; gameplay ids stay as ids in data/storage/routing',
  },
  {
    id: 'editor diagnostics',
    disposition: 'player-facing candidate',
    owner: 'Automation Editor / Text/Copy',
    match: (file) =>
      /^src\/core\/(scriptEngine|scriptRuleAnalyzer|scriptLibrary)\.ts$/.test(file) ||
      /^src\/ui\/(scriptEditorControls|nodeEditor|flowRenderer)\.ts$/.test(file),
    deletion: 'diagnostics, suggestions, compat banners и rule labels перенесены через Text/Copy domain',
    registryCriteria: 'visible diagnostics/options use registry labels; debug reasons and internal ids stay non-visible or map through display adapters',
  },
  {
    id: 'battle/result copy',
    disposition: 'player-facing candidate',
    owner: 'Battle / Result / Prep UI / Text/Copy',
    match: (file) =>
      /^src\/core\/(battleSystem|combatLog|combatStats|inputSystem|levelManager|postBattleRewards|firstAutoWin|replayPlayer)\.ts$/.test(file) ||
      /^src\/ui\/(combatLogPanel|objectiveTracker|postBattleOverlay|lootScreen|battleStatsScreen|endlessHud|endlessResultScreen|arenaPrepScreen|prepSharedControls|equipmentScreen|workshopScreen|replayScreen)\.ts$/.test(file),
    deletion: 'battle hints, result/reward summaries и prep/workshop labels получают registry-backed copy без изменения runtime semantics',
    registryCriteria: 'visible summaries/log labels use registry or display adapters; runtime entity/skill ids are never visible fallback text',
  },
  {
    id: 'narrative',
    disposition: 'player-facing candidate',
    owner: 'Narrative / Text/Copy',
    match: (file) => /^src\/core\/narrativeManager\.ts$/.test(file) || /^src\/ui\/dialogueBox\.ts$/.test(file),
    deletion: 'реплики и narrative tokens заведены в Text/Copy registry, event flow не меняется',
    registryCriteria: 'dialogue lines live in registry-backed narrative tokens; speaker ids map to display names',
  },
  {
    id: 'deprecated/test entrypoints',
    disposition: 'deprecated/test exception',
    owner: 'Deprecated Prep path',
    match: (file) => /^src\/ui\/preparationScreen\.ts$/.test(file),
    deletion: 'не расширять в Sprint 58: deprecated prep import guardrail/removal планируется отдельно в Sprint 60',
    registryCriteria: 'если экран вернётся в active production path, visible copy должна быть перенесена в registry до enforcement',
  },
  {
    id: 'persistence metadata',
    disposition: 'owner-noted exception',
    owner: 'Storage / Persistence registry',
    match: (file) => /^src\/core\/storageRegistry\.ts$/.test(file),
    deletion: 'не трогать в Sprint 58: это registry metadata, а storage E2E helper cleanup выделен в Sprint 59',
    registryCriteria: 'только строки, которые становятся player-facing UI copy, переходят в Text/Copy registry',
  },
  {
    id: 'dev/debug exceptions',
    disposition: 'dev/debug exception',
    owner: 'Dev/Debug tooling',
    match: (file, value) =>
      /^src\/ui\/visualGalleryScreen\.ts$/.test(file) ||
      /^src\/render\//.test(file) ||
      /^(?:debug|trace|console|production CharacterRenderer path|Visual catalog)$/i.test(value),
    deletion: 'оставить только dev/debug/test-facing строки с owner note или убрать из production scanner scope',
    registryCriteria: 'если строка появляется в обычном player-facing flow, перевести в Text/Copy registry перед enforcement',
  },
  {
    id: 'uncategorized',
    disposition: 'needs owner triage',
    owner: 'unassigned',
    match: () => true,
    deletion: 'классифицировать перед enforcement или перенести строку в один из owner domains',
    registryCriteria: 'не расширять lint:texts на эту область, пока не доказано отсутствие player-facing шума',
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
  console.log(`disposition: ${category.disposition}`);
  console.log(`owner: ${category.owner}`);
  console.log(`deletion criteria: ${category.deletion}`);
  console.log(`registry criteria: ${category.registryCriteria}`);
  for (const item of items.slice(0, 30)) {
    console.log(`- ${item.file}:${item.line}: ${JSON.stringify(item.value)}`);
  }
  if (items.length > 30) console.log(`- ... ${items.length - 30} more`);
  console.log('');
}
