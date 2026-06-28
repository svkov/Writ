import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { exit } from "node:process";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];

function readText(path) {
  return readFileSync(resolve(root, path), "utf8");
}

function fileExists(path) {
  return existsSync(resolve(root, path));
}

function parseFrontmatter(text) {
  const match = text.match(/^---\n([\s\S]*?)\n---/);
  if (!match) return {};
  return Object.fromEntries(
    match[1]
      .split("\n")
      .map((line) => line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/))
      .filter(Boolean)
      .map((match) => [match[1], match[2].trim()]),
  );
}

function listMarkdownFiles(path) {
  const directory = resolve(root, path);
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
    .map((entry) => `${path}/${entry.name}`)
    .sort();
}

function listSourceFiles(path) {
  const directory = resolve(root, path);
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true })
    .flatMap((entry) => {
      const child = `${path}/${entry.name}`;
      if (entry.isDirectory()) return listSourceFiles(child);
      return entry.isFile() && entry.name.endsWith(".ts") ? [child] : [];
    })
    .sort();
}

function hasSection(text, title) {
  return new RegExp(`^##\\s+${title}\\s*$`, "m").test(text);
}

function hasAnyPlaceholder(text) {
  return /\b(TODO|TBD|FIXME|заглушк|плейсхолдер|потом запол|жд[её]т архитектора)\b/i.test(text);
}

function sectionText(text, title) {
  const heading = new RegExp(`^##\\s+${title}\\s*$`, "m").exec(text);
  if (!heading) return "";
  const start = heading.index + heading[0].length;
  const rest = text.slice(start);
  const nextHeading = /^##\s+/m.exec(rest);
  const end = nextHeading ? start + nextHeading.index : text.length;
  return text.slice(start, end).trim();
}

function checkRequiredFile(path, description) {
  if (!fileExists(path)) errors.push(`${description} is missing: ${path}`);
}

function checkArchitectureGate() {
  checkRequiredFile("docs/agents/architect.md", "Architect role doc");
  checkRequiredFile(".claude/agents/architect.md", "Claude architect entrypoint");
  checkRequiredFile(".codex/agents/architect.toml", "Codex architect entrypoint");
  checkRequiredFile("docs/architecture/decision-log.md", "Architecture decision log");

  for (const file of listMarkdownFiles("docs/design/active")) {
    const text = readText(file);
    const frontmatter = parseFrontmatter(text);
    const status = frontmatter.status;
    const size = frontmatter.size;

    if (status === "needs-architecture" && !hasSection(text, "Архитектурный план")) {
      errors.push(`${file}: status: needs-architecture requires section "## Архитектурный план".`);
    }

    if ((status === "ready" || status === "in-progress") && (size === "L" || size === "XL")) {
      const architecturePlan = sectionText(text, "Архитектурный план");
      if (!architecturePlan) {
        errors.push(`${file}: ${status} ${size} task requires a completed "## Архитектурный план".`);
      } else if (hasAnyPlaceholder(architecturePlan)) {
        errors.push(`${file}: "## Архитектурный план" still contains placeholder text.`);
      }
    }
  }

  const decisionLog = fileExists("docs/architecture/decision-log.md")
    ? readText("docs/architecture/decision-log.md")
    : "";
  const entries = [...decisionLog.matchAll(/^##\s+\d{4}-\d{2}-\d{2}\s+—\s+.+$/gm)];
  for (const entry of entries) {
    const start = entry.index;
    const next = decisionLog.slice(start + entry[0].length).search(/^##\s+\d{4}-\d{2}-\d{2}\s+—\s+.+$/m);
    const body = next === -1
      ? decisionLog.slice(start)
      : decisionLog.slice(start, start + entry[0].length + next);
    for (const field of ["Статус", "Контекст", "Решение", "Инвариант", "Затронутые системы"]) {
      if (!new RegExp(`^- \\*\\*${field}:\\*\\*\\s+\\S`, "m").test(body)) {
        errors.push(`docs/architecture/decision-log.md: entry "${entry[0]}" is missing "${field}".`);
      }
    }
  }
}

function checkCodebaseAuditor() {
  checkRequiredFile("docs/agents/codebase-auditor.md", "Codebase auditor role doc");
  checkRequiredFile(".claude/agents/codebase-auditor.md", "Claude codebase-auditor entrypoint");
  checkRequiredFile(".codex/agents/codebase-auditor.toml", "Codex codebase-auditor entrypoint");
  checkRequiredFile("docs/audits/codebase-inventory/index.md", "Codebase inventory registry");

  if (!fileExists("docs/audits/codebase-inventory/index.md")) return;

  const index = readText("docs/audits/codebase-inventory/index.md");
  const lastRun = index.match(/^- \*\*Last run:\*\*\s+(.+)$/m)?.[1]?.trim();
  const lastReport = index.match(/^- \*\*Last report:\*\*\s+(.+)$/m)?.[1]?.trim();
  const nextDue = index.match(/^- \*\*Next due:\*\*\s+(.+)$/m)?.[1]?.trim();
  const reports = listMarkdownFiles("docs/audits/codebase-inventory")
    .filter((file) => basename(file) !== "index.md")
    .filter((file) => /^\d{4}-\d{2}-\d{2}\.md$/.test(basename(file)));

  if (!lastRun) errors.push("docs/audits/codebase-inventory/index.md: missing Last run.");
  if (!lastReport) errors.push("docs/audits/codebase-inventory/index.md: missing Last report.");
  if (!nextDue) errors.push("docs/audits/codebase-inventory/index.md: missing Next due.");
  if (!hasSection(index, "Run History")) errors.push("docs/audits/codebase-inventory/index.md: missing Run History section.");
  if (!hasSection(index, "Update Rule")) errors.push("docs/audits/codebase-inventory/index.md: missing Update Rule section.");

  if (reports.length === 0) {
    if (lastRun && lastRun !== "never") {
      errors.push("docs/audits/codebase-inventory/index.md: Last run must be 'never' until the first report exists.");
    }
    if (lastReport && lastReport !== "none") {
      errors.push("docs/audits/codebase-inventory/index.md: Last report must be 'none' until the first report exists.");
    }
    return;
  }

  const latestReport = reports.at(-1);
  const latestDate = basename(latestReport, ".md");
  if (lastRun !== latestDate) {
    errors.push(`docs/audits/codebase-inventory/index.md: Last run must match latest report date ${latestDate}.`);
  }
  if (!lastReport?.includes(latestReport)) {
    errors.push(`docs/audits/codebase-inventory/index.md: Last report must link to ${latestReport}.`);
  }
  if (!index.includes(`| ${latestDate} |`)) {
    errors.push(`docs/audits/codebase-inventory/index.md: Run History must include ${latestDate}.`);
  }

  for (const report of reports) {
    const text = readText(report);
    const title = `Codebase inventory — ${basename(report, ".md")}`;
    if (!text.includes(`# ${title}`)) errors.push(`${report}: missing title "# ${title}".`);
    for (const section of [
      "Scope",
      "Major systems",
      "Duplicate or overlapping responsibilities",
      "Deprecated code paths",
      "High-risk modules",
      "Files changed most often",
      "Missing tests for critical flows",
      "Candidate refactors",
      "Follow-up routing",
    ]) {
      if (!hasSection(text, section)) errors.push(`${report}: missing section "## ${section}".`);
    }
    if (hasAnyPlaceholder(text)) {
      errors.push(`${report}: report contains placeholder text.`);
    }
  }
}

function checkDomainHotkeyCopyScanner() {
  const result = spawnSync("node", ["scripts/domain-hotkey-copy-scan.mjs"], {
    cwd: root,
    encoding: "utf8",
  });
  if (result.status === 0) return;
  const output = `${result.stdout ?? ""}${result.stderr ?? ""}`.trim();
  errors.push(`domain hotkey/action copy scanner failed:\n${output}`);
}

function checkScriptEditorSurfaceGuardrail() {
  const allowedFiles = new Set([
    "src/ui/scriptEditorControls.ts",
    "src/ui/scriptEditorSurface.ts",
    "src/ui/nodeEditor.ts",
    "src/ui/workshopScreen.ts",
    "src/ui/preparationScreen.ts",
  ]);
  const editableControlPattern = /\b(createEditablePriorityList|appendConditionControls|appendActionControls)\b|data-control=["'](?:condition-|action-|priority-)/;

  for (const file of listSourceFiles("src")) {
    if (file.startsWith("src/tests/")) continue;
    if (allowedFiles.has(file)) continue;
    const text = readText(file);
    if (editableControlPattern.test(text)) {
      errors.push(`${file}: editable script controls must go through scriptEditorControls/scriptEditorSurface host contract.`);
    }
  }
}

checkArchitectureGate();
checkCodebaseAuditor();
checkDomainHotkeyCopyScanner();
checkScriptEditorSurfaceGuardrail();

if (errors.length > 0) {
  console.error("Process guardrails check failed:");
  for (const error of errors) console.error(`- ${error}`);
  exit(1);
}

console.log("Process guardrails check passed.");
