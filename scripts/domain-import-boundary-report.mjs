import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const enforce = process.argv.includes("--enforce");

const allowlist = new Map([]);

const deprecatedPrepAllowlist = new Map([
  ["src/tests/e2e/sprint19.spec.ts", {
    maxImports: 1,
    owner: "Planning / Preparation",
    reason: "legacy skill unlock prep editor coverage",
    migrationPath: "move locked/unlocked skill option assertions to arena-prep script tab or scriptEditorControls contract tests",
  }],
  ["src/tests/e2e/sprint21.spec.ts", {
    maxImports: 1,
    owner: "Planning / Preparation",
    reason: "old recruit availability assertion uses deprecated prep after workshop hire",
    migrationPath: "open production arena-prep after hiring and assert [data-prep-char] for recruited heroes",
  }],
  ["src/tests/e2e/target-priority-and-actions.spec.ts", {
    maxImports: 3,
    owner: "Automation / Editor",
    reason: "remaining full-prep compatibility coverage for legacy migration and priority row editing",
    migrationPath: "keep battle behavior in loadBattleDirect; move editor controls to arena-prep or shared scriptEditorControls contract tests",
  }],
  ["src/tests/e2e/rule-templates.spec.ts", {
    maxImports: 1,
    owner: "Automation / Editor",
    reason: "template/reset UI currently exists only in deprecated full prep",
    migrationPath: "migrate to production arena-prep or nodeEditor once that path owns rule template/reset controls",
  }],
]);

function walk(path) {
  const fullPath = resolve(root, path);
  if (!existsSync(fullPath)) return [];
  return readdirSync(fullPath, { withFileTypes: true }).flatMap((entry) => {
    const child = resolve(fullPath, entry.name);
    const rel = relative(root, child);
    if (entry.isDirectory()) return walk(rel);
    if (entry.isFile() && /\.tsx?$/.test(entry.name)) return [rel];
    return [];
  });
}

const importRe = /^\s*import(?:\s+type)?[\s\S]*?from\s+["']([^"']+)["'];?/gm;
const sideEffectImportRe = /^\s*import\s+["']([^"']+)["'];?/gm;
const dynamicImportRe = /import\(\s*["']([^"']+)["']\s*\)/gm;
const importPatterns = [importRe, sideEffectImportRe, dynamicImportRe];
const findings = [];
const deprecatedPrepFindings = [];

function isDeprecatedPrepImport(specifier) {
  return (
    specifier === "/src/ui/preparationScreen.ts" ||
    specifier === "/src/ui/preparationScreen" ||
    /(^|\/)preparationScreen(?:\.ts)?$/.test(specifier)
  );
}

for (const file of walk("src/core")) {
  const text = readFileSync(resolve(root, file), "utf8");
  for (const pattern of importPatterns) {
    pattern.lastIndex = 0;
    let match;
    while ((match = pattern.exec(text))) {
      const specifier = match[1];
      if (!specifier.includes("../ui/") && !specifier.startsWith("/src/ui/")) continue;
      const line = text.slice(0, match.index).split("\n").length;
      findings.push({ file, line, specifier, allowlisted: allowlist.has(file) });
    }
  }
}

for (const file of walk("src")) {
  const text = readFileSync(resolve(root, file), "utf8");
  for (const pattern of importPatterns) {
    pattern.lastIndex = 0;
    let match;
    while ((match = pattern.exec(text))) {
      const specifier = match[1];
      if (!isDeprecatedPrepImport(specifier)) continue;
      const line = text.slice(0, match.index).split("\n").length;
      deprecatedPrepFindings.push({ file, line, specifier });
    }
  }
}

console.log(`Core -> UI import-boundary ${enforce ? "guardrail" : "report (informational)"}:`);
if (findings.length === 0) {
  console.log("- no core -> ui imports found");
} else {
  for (const finding of findings) {
    const reason = finding.allowlisted ? `allowlisted: ${allowlist.get(finding.file)}` : "not allowlisted";
    console.log(`- ${finding.file}:${finding.line} imports ${finding.specifier} | ${reason}`);
  }
}

if (enforce && findings.length > 0) {
  console.error("\nImport boundary violation: src/core must not import src/ui. Move presentation side effects to application-shell adapters.");
  process.exitCode = 1;
}

console.log("");
console.log(`Deprecated prep direct import ${enforce ? "guardrail" : "inventory report"}:`);
if (deprecatedPrepFindings.length === 0) {
  console.log("- no direct imports of src/ui/preparationScreen.ts found");
} else {
  const grouped = new Map();
  for (const finding of deprecatedPrepFindings) {
    if (!grouped.has(finding.file)) grouped.set(finding.file, []);
    grouped.get(finding.file).push(finding);
  }

  for (const [file, fileFindings] of grouped) {
    const allowed = deprecatedPrepAllowlist.get(file);
    const status = allowed && fileFindings.length <= allowed.maxImports
      ? `allowlisted ${fileFindings.length}/${allowed.maxImports}`
      : "not allowlisted or above baseline";
    console.log(`- ${file}: ${status}`);
    if (allowed) {
      console.log(`  owner: ${allowed.owner}`);
      console.log(`  reason: ${allowed.reason}`);
      console.log(`  migration: ${allowed.migrationPath}`);
    }
    for (const finding of fileFindings) {
      console.log(`  import: ${finding.line} -> ${finding.specifier}`);
    }
  }
}

const deprecatedPrepViolations = [];
const groupedDeprecatedPrepFindings = new Map();
for (const finding of deprecatedPrepFindings) {
  if (!groupedDeprecatedPrepFindings.has(finding.file)) groupedDeprecatedPrepFindings.set(finding.file, []);
  groupedDeprecatedPrepFindings.get(finding.file).push(finding);
}
for (const [file, fileFindings] of groupedDeprecatedPrepFindings) {
  const allowed = deprecatedPrepAllowlist.get(file);
  if (!allowed) {
    deprecatedPrepViolations.push(`${file} imports deprecated prep without an allowlist entry`);
  } else if (fileFindings.length > allowed.maxImports) {
    deprecatedPrepViolations.push(`${file} has ${fileFindings.length} deprecated prep imports; baseline allows ${allowed.maxImports}`);
  }
}
for (const [file, allowed] of deprecatedPrepAllowlist) {
  const count = groupedDeprecatedPrepFindings.get(file)?.length ?? 0;
  if (count > 0 && count < allowed.maxImports) {
    deprecatedPrepViolations.push(`${file} has ${count} deprecated prep imports; lower allowlist baseline from ${allowed.maxImports}`);
  }
}

if (enforce && deprecatedPrepViolations.length > 0) {
  console.error("\nDeprecated prep direct import violation:");
  for (const violation of deprecatedPrepViolations) console.error(`- ${violation}`);
  console.error("Use production arena-prep, nodeEditor/shared editor contracts, or pure analyzer tests instead of new showPreparationScreen imports.");
  process.exitCode = 1;
}
