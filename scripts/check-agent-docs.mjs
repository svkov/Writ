import { existsSync, readFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { basename, dirname, relative, resolve } from "node:path";
import { exit } from "node:process";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const useStagedFiles = process.argv.includes("--staged");

function readFile(file) {
  if (!useStagedFiles) {
    return readFileSync(resolve(root, file), "utf8");
  }

  return execFileSync("git", ["show", `:${file}`], {
    cwd: root,
    encoding: "utf8",
  });
}

function listSkillFiles(directory) {
  if (useStagedFiles) {
    return execFileSync("git", ["ls-files", "--cached", `${directory}/skills/*/SKILL.md`], {
      cwd: root,
      encoding: "utf8",
    }).trim().split("\n").filter(Boolean);
  }

  const skillsRoot = resolve(root, directory, "skills");
  if (!existsSync(skillsRoot)) return [];

  return readdirSync(skillsRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => relative(root, resolve(skillsRoot, entry.name, "SKILL.md")))
    .filter((file) => existsSync(resolve(root, file)))
    .sort();
}

const pairs = [["AGENTS.md", "CLAUDE.md"]];
const claudeSkills = listSkillFiles(".claude");
const codexSkills = listSkillFiles(".agents");
const claudeNames = claudeSkills.map((file) => file.replace(".claude/", ""));
const codexNames = codexSkills.map((file) => file.replace(".agents/", ""));
const errors = [];

if (JSON.stringify(claudeNames) !== JSON.stringify(codexNames)) {
  errors.push("Claude Code and Codex must expose the same project skills.");
  errors.push(`Claude Code: ${claudeNames.join(", ") || "none"}`);
  errors.push(`Codex: ${codexNames.join(", ") || "none"}`);
} else {
  for (const skill of claudeNames) {
    pairs.push([`.agents/${skill}`, `.claude/${skill}`]);
  }
}

for (const [codexFile, claudeFile] of pairs) {
  if (readFile(codexFile) !== readFile(claudeFile)) {
    errors.push(`${codexFile} and ${claudeFile} must stay identical.`);
  }
}

// ── Паритет рантайм-определений субагентов ───────────────────────────────────
// Claude: .claude/agents/<role>.md (YAML frontmatter + тело).
// Codex:  .codex/agents/<role>.toml (developer_instructions = """тело""").
// Frontmatter/модель отличаются по платформам — сверяем ТОЛЬКО общее тело.

function listAgentFiles(directory, ext) {
  if (useStagedFiles) {
    return execFileSync("git", ["ls-files", "--cached", `${directory}/agents/*${ext}`], {
      cwd: root,
      encoding: "utf8",
    }).trim().split("\n").filter(Boolean);
  }
  const agentsRoot = resolve(root, directory, "agents");
  if (!existsSync(agentsRoot)) return [];
  return readdirSync(agentsRoot, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(ext))
    .map((entry) => relative(root, resolve(agentsRoot, entry.name)))
    .sort();
}

const roleName = (file) => basename(file).replace(/\.(md|toml)$/, "");
const stripFrontmatter = (md) => md.replace(/^---\n[\s\S]*?\n---\n?/, "");
const tomlInstructions = (toml) => {
  const match = toml.match(/developer_instructions\s*=\s*"""([\s\S]*?)"""/);
  return match ? match[1] : null;
};
const normalizeBody = (text) =>
  text.split("\n").map((line) => line.replace(/\s+$/, "")).join("\n").trim();

const claudeAgentNames = listAgentFiles(".claude", ".md").map(roleName).sort();
const codexAgentNames = listAgentFiles(".codex", ".toml").map(roleName).sort();

if (JSON.stringify(claudeAgentNames) !== JSON.stringify(codexAgentNames)) {
  errors.push("Claude Code (.claude/agents/*.md) and Codex (.codex/agents/*.toml) must define the same agent roles.");
  errors.push(`Claude Code: ${claudeAgentNames.join(", ") || "none"}`);
  errors.push(`Codex: ${codexAgentNames.join(", ") || "none"}`);
} else {
  for (const name of claudeAgentNames) {
    const claudeFile = `.claude/agents/${name}.md`;
    const codexFile = `.codex/agents/${name}.toml`;
    const claudeBody = normalizeBody(stripFrontmatter(readFile(claudeFile)));
    const rawInstructions = tomlInstructions(readFile(codexFile));
    if (rawInstructions === null) {
      errors.push(`${codexFile}: не найден блок developer_instructions = """..."""`);
      continue;
    }
    const codexBody = normalizeBody(rawInstructions);
    if (claudeBody !== codexBody) {
      errors.push(`Тело агента «${name}» должно совпадать: ${claudeFile} (без frontmatter) ≠ ${codexFile} (developer_instructions).`);
    }
    const pointer = `docs/agents/${name}.md`;
    if (!claudeBody.includes(pointer)) errors.push(`${claudeFile}: тело должно ссылаться на ${pointer}.`);
    if (!codexBody.includes(pointer)) errors.push(`${codexFile}: developer_instructions должно ссылаться на ${pointer}.`);
  }
}

if (errors.length > 0) {
  const source = useStagedFiles ? "Staged agent environment" : "Agent environment";
  console.error(`${source} is out of sync:`);
  for (const error of errors) console.error(`- ${error}`);
  console.error("Update the Codex and Claude Code files together before committing.");
  exit(1);
}

const source = useStagedFiles ? "Staged agent environment" : "Agent environment";
console.log(`${source} is synchronized for Codex and Claude Code.`);
