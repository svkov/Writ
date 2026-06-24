import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { exit } from "node:process";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const productionRoots = ["src/core", "src/ui", "src/render", "src/analytics", "src/main.ts"];
const ownerFiles = new Set([
  "src/core/inputSystem.ts",
  "src/core/hotkeys.ts",
]);

const productionAllowlist = new Map([
  ["src/main.ts", new Set([
    "Нажми [Пробел] для атаки. [Tab] — сменить цель, [1][2] — скиллы.",
    "Нажми Tab или кликни по Лекарю, чтобы выбранный герой бил нужную цель. ",
    "💡 Tab / клик — цель | клик по союзнику — выбор | 1 — Точный выстрел | 2 — Залп",
  ])],
  ["src/ui/dialogueBox.ts", new Set(["Space"])],
  ["src/ui/postBattleOverlay.ts", new Set([
    "Space",
    "Пауза на вдох. Нажми Space / Enter, если хочешь сразу посмотреть итоги.",
  ])],
  ["src/ui/uiManager.ts", new Set([
    "Space",
  ])],
]);

// Deprecated prep keeps historical player-facing hotkey copy until the prep-domain slice retires it.
productionAllowlist.set("src/ui/preparationScreen.ts", new Set(["*"]));

const literalPatterns = [
  /\bKey[A-Z]\b/,
  /\bDigit[0-9]\b/,
  /\bSpace\b/,
  /\bTab\b/,
  /(^|[^A-Za-zА-Яа-я0-9])(?:Q|W|E|R|T|Z|X)(?:\s*[/,|+]\s*(?:Q|W|E|R|T|Z|X))+\b/,
  /(^|[^A-Za-zА-Яа-я0-9])(?:Q|W|E|R|T|Z|X)\s*[—-]\s*[A-Za-zА-Яа-яЁё]/,
  /(^|[^A-Za-zА-Яа-я0-9])(?:1|2|3|4|5)(?:\s*[/,|+]\s*(?:1|2|3|4|5))+\b/,
];

function walk(path) {
  const fullPath = resolve(root, path);
  if (!existsSync(fullPath)) return [];
  const statEntries = readdirSync(fullPath, { withFileTypes: true });
  return statEntries.flatMap((entry) => {
    const child = resolve(fullPath, entry.name);
    const rel = relative(root, child);
    if (entry.isDirectory()) return walk(rel);
    if (entry.isFile() && /\.tsx?$/.test(entry.name)) return [rel];
    return [];
  });
}

function listProductionFiles() {
  return productionRoots.flatMap((entry) => {
    const fullPath = resolve(root, entry);
    if (!existsSync(fullPath)) return [];
    if (fullPath.endsWith(".ts") || fullPath.endsWith(".tsx")) return [entry];
    return walk(entry);
  }).sort();
}

function extractStringLiterals(text) {
  const source = ts.createSourceFile("scan.ts", text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const literals = [];
  function add(value, node) {
    const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
    literals.push({ value, line });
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

function isForbiddenLiteral(value) {
  return literalPatterns.some((pattern) => pattern.test(value));
}

const violations = [];

for (const file of listProductionFiles()) {
  if (ownerFiles.has(file)) continue;
  const text = readFileSync(resolve(root, file), "utf8");
  for (const literal of extractStringLiterals(text)) {
    if (!isForbiddenLiteral(literal.value)) continue;
    const fileAllowlist = productionAllowlist.get(file);
    if (fileAllowlist?.has("*") || fileAllowlist?.has(literal.value)) continue;
    violations.push(`${file}:${literal.line}: ${JSON.stringify(literal.value)}`);
  }
}

if (violations.length > 0) {
  console.error("Hardcoded hotkey/action copy scan failed:");
  for (const violation of violations) console.error(`- ${violation}`);
  console.error("\nMove player-facing key copy behind src/core/hotkeys.ts or add a narrow production allowlist entry with an owner.");
  exit(1);
}

console.log(`Hardcoded hotkey/action copy scan passed (${listProductionFiles().length} production files, ${productionAllowlist.size} production allowlist entries).`);
