import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// Owner: Text/Copy domain, Sprint 57 enforcement scope.
// These are active player-facing shell/prep/result/workshop/narrative/editor surfaces.
// levelManager is included because it owns active level objectives, enemy
// display cards, result hints and fallback overlays.
// Sprint 58 expands this only to report-triaged surfaces that have low scanner
// noise: title/world/sandbox/feedback shell, uiManager and shared editor
// controls. The deprecated preparationScreen, tests, dev galleries, replay
// copy and storage metadata stay out of enforce scope; they are covered by
// domain:text-copy-report owner notes.
const enforcedFiles = [
  'src/main.ts',
  'src/core/levelManager.ts',
  'src/core/narrativeManager.ts',
  'src/core/postBattleRewards.ts',
  'src/core/roster.ts',
  'src/ui/arenaPrepScreen.ts',
  'src/ui/dialogueBox.ts',
  'src/ui/equipmentScreen.ts',
  'src/ui/feedbackButton.ts',
  'src/ui/heroPortraits.ts',
  'src/ui/postBattleOverlay.ts',
  'src/ui/prepSharedControls.ts',
  'src/ui/sandboxScreen.ts',
  'src/ui/scriptEditorControls.ts',
  'src/ui/skillTreeScreen.ts',
  'src/ui/titleScreen.ts',
  'src/ui/uiManager.ts',
  'src/ui/workshopScreen.ts',
  'src/ui/worldMapScreen.ts',
];

const bannedTokenPattern = /\b(?:ATK|DEF|HP|CD|v3|LEVEL UP)\b/;
const englishJargonPattern = /\bskill point\b/i;
const rawStatusPattern = /\b(?:marked|poison|shield)\b/i;
const cyrillicPattern = /[А-Яа-яЁё]/;

const textRegistryFunctions = new Set(['text', 'textf', 'setText', 'setTextf']);
const runtimeMechanicProperties = new Set([
  'id',
  'type',
  'tags',
  'targetType',
  'characterClass',
  'attackType',
  'charKind',
  'side',
  'rank',
  'biome',
  'criterion',
  'skillId',
  'charId',
  'nodeId',
  'runMode',
  'outcome',
  'appliesStatus',
  'grantStatuses',
  'startStatuses',
  'statusSkill',
  'skill',
  'summon',
]);

function lineOf(sourceFile, index) {
  return sourceFile.getLineAndCharacterOfPosition(index).line + 1;
}

function propertyNameText(name) {
  if (!name) return null;
  if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name)) return name.text;
  return null;
}

function isImportSpecifier(node) {
  return (
    ts.isImportDeclaration(node.parent) ||
    ts.isExportDeclaration(node.parent) ||
    (ts.isCallExpression(node.parent) && node.parent.expression.kind === ts.SyntaxKind.ImportKeyword)
  );
}

function isTextRegistryId(node) {
  const parent = node.parent;
  if (!ts.isCallExpression(parent) || parent.arguments[0] !== node) return false;
  if (!ts.isIdentifier(parent.expression)) return false;
  return textRegistryFunctions.has(parent.expression.text);
}

function isDataTextIdAssignment(node) {
  if (!/^[a-z][\w]*(?:\.[\w]+)+$/.test(node.text)) return false;

  let current = node.parent;
  while (current) {
    if (
      ts.isBinaryExpression(current) &&
      current.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
      ts.isPropertyAccessExpression(current.left) &&
      current.left.name.text === 'textId'
    ) {
      return true;
    }
    if (ts.isStatement(current)) return false;
    current = current.parent;
  }
  return false;
}

function isConsoleDiagnostic(node) {
  let current = node.parent;
  while (current) {
    if (ts.isCallExpression(current)) {
      const expression = current.expression;
      return ts.isPropertyAccessExpression(expression)
        && ts.isIdentifier(expression.expression)
        && expression.expression.text === 'console';
    }
    current = current.parent;
  }
  return false;
}

function isRuntimeMechanicLiteral(node) {
  let current = node.parent;
  while (current) {
    if (ts.isPropertyAssignment(current)) {
      const name = propertyNameText(current.name);
      if (name && runtimeMechanicProperties.has(name)) return true;
    }
    current = current.parent;
  }
  return false;
}

function shouldScanLiteral(node) {
  if (isImportSpecifier(node)) return false;
  if (isTextRegistryId(node)) return false;
  if (isDataTextIdAssignment(node)) return false;
  if (isConsoleDiagnostic(node)) return false;
  if (isRuntimeMechanicLiteral(node)) return false;
  return true;
}

function scanStringLiterals(file, sourceText) {
  const sourceFile = ts.createSourceFile(file, sourceText, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const findings = [];

  const pushFinding = (value, node) => {
    const normalized = value.trim();
    if (!normalized) return;
    if (
      !cyrillicPattern.test(normalized) &&
      !bannedTokenPattern.test(normalized) &&
      !englishJargonPattern.test(normalized) &&
      !rawStatusPattern.test(normalized)
    ) return;
    findings.push({ file, line: lineOf(sourceFile, node.getStart(sourceFile)), value: normalized });
  };

  function visit(node) {
    if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) && shouldScanLiteral(node)) {
      pushFinding(node.text, node);
    } else if (ts.isTemplateExpression(node)) {
      if (shouldScanLiteral(node)) {
        pushFinding(node.head.text, node.head);
        for (const span of node.templateSpans) pushFinding(span.literal.text, span.literal);
      }
    }
    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
  return findings;
}

const findings = [];
for (const file of enforcedFiles) {
  const fullPath = resolve(root, file);
  if (!existsSync(fullPath)) {
    findings.push({ file, line: 0, value: 'missing enforced file' });
    continue;
  }
  findings.push(...scanStringLiterals(file, readFileSync(fullPath, 'utf8')));
}

if (findings.length > 0) {
  console.error('Text/Copy domain scanner failed: raw player-facing copy in enforced production surfaces.');
  for (const finding of findings) {
    console.error(`- ${finding.file}:${finding.line}: ${JSON.stringify(finding.value)}`);
  }
  console.error('');
  console.error('Move copy to src/content/texts.ts and reference it via text()/textf()/data-text-id.');
  process.exit(1);
}

console.log(`Text/Copy domain scanner passed (${enforcedFiles.length} production surfaces).`);
