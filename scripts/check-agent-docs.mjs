import { existsSync, readFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, relative, resolve } from "node:path";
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

if (errors.length > 0) {
  const source = useStagedFiles ? "Staged agent environment" : "Agent environment";
  console.error(`${source} is out of sync:`);
  for (const error of errors) console.error(`- ${error}`);
  console.error("Update the Codex and Claude Code files together before committing.");
  exit(1);
}

const source = useStagedFiles ? "Staged agent environment" : "Agent environment";
console.log(`${source} is synchronized for Codex and Claude Code.`);
