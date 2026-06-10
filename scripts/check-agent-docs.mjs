import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { exit } from "node:process";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const files = ["AGENTS.md", "CLAUDE.md"];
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

const [first, second] = files.map((file) => ({
  name: file,
  content: readFile(file),
}));

if (first.content === second.content) {
  const source = useStagedFiles ? "staged " : "";
  console.log(`${source}${files.join(" and ")} are identical.`);
  exit(0);
}

const source = useStagedFiles ? "Staged " : "";
console.error(`${source}${first.name} and ${second.name} must stay identical.`);
console.error(`Update ${first.name} and ${second.name} together before committing.`);
exit(1);
