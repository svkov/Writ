import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { exit } from "node:process";
import { fileURLToPath } from "node:url";
import { dirname } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const designRoot = resolve(root, "docs/design");
const lanes = ["active", "backlog", "reference"];
const errors = [];
const byName = new Map();

function listMarkdownFiles(lane) {
  const directory = resolve(designRoot, lane);
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
    .map((entry) => ({
      lane,
      name: entry.name,
      path: `docs/design/${lane}/${entry.name}`,
      absPath: resolve(directory, entry.name),
    }));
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

for (const lane of lanes) {
  for (const file of listMarkdownFiles(lane)) {
    const key = basename(file.name, ".md");
    const previous = byName.get(key);
    if (previous) {
      errors.push(`Duplicate design-doc slug "${key}": ${previous.path} and ${file.path}`);
    } else {
      byName.set(key, file);
    }

    const frontmatter = parseFrontmatter(readFileSync(file.absPath, "utf8"));
    if (frontmatter.status === "done" && lane !== "reference") {
      errors.push(`${file.path}: status: done must live in docs/design/reference/`);
    }
    if ((frontmatter.status === "ready" || frontmatter.status === "in-progress") && lane === "reference") {
      errors.push(`${file.path}: reference docs must not stay status: ${frontmatter.status}`);
    }
  }
}

if (errors.length > 0) {
  console.error("Design docs hygiene check failed:");
  for (const error of errors) console.error(`- ${error}`);
  exit(1);
}

console.log("Design docs hygiene check passed.");
