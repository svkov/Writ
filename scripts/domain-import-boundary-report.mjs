import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const enforce = process.argv.includes("--enforce");

const allowlist = new Map([]);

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
const dynamicImportRe = /import\(\s*["']([^"']+)["']\s*\)/gm;
const findings = [];

for (const file of walk("src/core")) {
  const text = readFileSync(resolve(root, file), "utf8");
  for (const pattern of [importRe, dynamicImportRe]) {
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
