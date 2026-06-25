import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { exit } from "node:process";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const registrySourcePath = "src/core/storageRegistry.ts";

const directLiteralAllowlist = [
  {
    file: "src/tests/e2e/sprint32.spec.ts",
    literal: "automate_rpg_world_v1",
    owner: "legacy Sprint 32 E2E fixture",
    reason: "stale pre-worldMap key; not a production key; remove when the reset fixture is rewritten to current worldmap storage",
  },
];

function walk(path) {
  const fullPath = resolve(root, path);
  if (!existsSync(fullPath)) return [];
  return readdirSync(fullPath, { withFileTypes: true }).flatMap((entry) => {
    const child = resolve(fullPath, entry.name);
    const rel = relative(root, child);
    if (entry.isDirectory()) return walk(rel);
    if (entry.isFile() && /\.(ts|tsx|mjs|js|md)$/.test(entry.name)) return [rel];
    return [];
  });
}

function unwrapExpression(node) {
  let current = node;
  while (
    ts.isAsExpression(current) ||
    ts.isSatisfiesExpression(current) ||
    ts.isParenthesizedExpression(current)
  ) {
    current = current.expression;
  }
  return current;
}

function getPropertyName(name) {
  if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name)) {
    return name.text;
  }
  return null;
}

function readStringExpression(node, constants) {
  const value = unwrapExpression(node);
  if (ts.isStringLiteral(value) || ts.isNoSubstitutionTemplateLiteral(value)) {
    return value.text;
  }
  if (ts.isIdentifier(value)) {
    return constants.get(value.text) ?? null;
  }
  return null;
}

function readStorageRegistry() {
  const sourceText = readFileSync(resolve(root, registrySourcePath), "utf8");
  const source = ts.createSourceFile(registrySourcePath, sourceText, ts.ScriptTarget.Latest, true);
  const constants = new Map();
  let registryArray = null;

  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (!ts.isIdentifier(declaration.name) || !declaration.initializer) continue;
      const name = declaration.name.text;
      const value = readStringExpression(declaration.initializer, constants);
      if (value !== null) constants.set(name, value);
      if (name === "STORAGE_REGISTRY") {
        const initializer = unwrapExpression(declaration.initializer);
        if (ts.isArrayLiteralExpression(initializer)) registryArray = initializer;
      }
    }
  }

  if (!registryArray) {
    throw new Error(`Cannot find STORAGE_REGISTRY array in ${registrySourcePath}`);
  }

  return registryArray.elements.map((element) => {
    const object = unwrapExpression(element);
    if (!ts.isObjectLiteralExpression(object)) {
      throw new Error(`Unsupported registry entry in ${registrySourcePath}`);
    }

    const entry = {};
    for (const property of object.properties) {
      if (!ts.isPropertyAssignment(property)) continue;
      const name = getPropertyName(property.name);
      if (!name) continue;
      entry[name] = readStringExpression(property.initializer, constants);
    }

    const required = ["kind", "key", "ownerDomain", "version", "resetPolicy", "migrationPolicy", "scope"];
    for (const field of required) {
      if (typeof entry[field] !== "string") {
        throw new Error(`Registry entry is missing ${field}: ${JSON.stringify(entry)}`);
      }
    }
    if (entry.kind === "prefix" && typeof entry.prefix !== "string") {
      throw new Error(`Prefix registry entry is missing prefix: ${JSON.stringify(entry)}`);
    }
    return entry;
  });
}

function listReportFiles() {
  return [
    ...walk("src"),
    ...walk("scripts").filter(file => file !== "scripts/domain-storage-report.mjs"),
    "docs/architecture/domain-map.md",
  ].filter((file, index, list) => list.indexOf(file) === index);
}

function findOccurrences(entry, files) {
  const occurrences = [];
  for (const file of files) {
    const text = readFileSync(resolve(root, file), "utf8");
    const lines = text.split("\n");
    lines.forEach((line, index) => {
      const found = entry.kind === "prefix"
        ? line.includes(entry.prefix) || line.includes(entry.key)
        : line.includes(entry.key);
      if (found) occurrences.push(`${file}:${index + 1}`);
    });
  }
  return occurrences;
}

function extractStorageLiterals(file) {
  const sourceText = readFileSync(resolve(root, file), "utf8");
  const source = ts.createSourceFile(file, sourceText, ts.ScriptTarget.Latest, true);
  const literals = [];

  function add(value, node) {
    const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
    const matches = value.match(/automate_rpg_[A-Za-z0-9_]+|__noTrack|tip_seen_[A-Za-z0-9_<>]+/g) ?? [];
    for (const literal of matches) literals.push({ literal, line });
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

function isRegisteredLiteral(literal, registry) {
  return registry.some((entry) => {
    if (entry.kind === "exact") return entry.key === literal;
    return literal === entry.key || literal.startsWith(entry.prefix);
  });
}

function findAllowlistEntry(file, literal) {
  return directLiteralAllowlist.find(entry => entry.file === file && entry.literal === literal) ?? null;
}

const registry = readStorageRegistry();
const reportFiles = listReportFiles();

console.log("Storage registry report:");
for (const entry of registry) {
  const occurrences = findOccurrences(entry, reportFiles);
  const marker = occurrences.length > 0 ? "found" : "missing";
  const keyLabel = entry.kind === "prefix" ? `${entry.key} (prefix: ${entry.prefix})` : entry.key;
  console.log(`- ${keyLabel} | owner: ${entry.ownerDomain} | version: ${entry.version} | scope: ${entry.scope} | ${marker} | refs: ${occurrences.length}`);
  console.log(`  reset: ${entry.resetPolicy}`);
  console.log(`  migration: ${entry.migrationPolicy}`);
  for (const occurrence of occurrences.slice(0, 8)) console.log(`  ${occurrence}`);
  if (occurrences.length > 8) console.log(`  ... ${occurrences.length - 8} more`);
}

const unknownLiterals = [];
const allowlistedLiterals = [];
for (const file of reportFiles.filter(file => /\.(ts|tsx|mjs|js)$/.test(file))) {
  for (const { literal, line } of extractStorageLiterals(file)) {
    if (isRegisteredLiteral(literal, registry)) continue;
    const allowlistEntry = findAllowlistEntry(file, literal);
    if (allowlistEntry) {
      allowlistedLiterals.push({ ...allowlistEntry, line });
      continue;
    }
    unknownLiterals.push(`${file}:${line}: ${literal}`);
  }
}

if (allowlistedLiterals.length > 0) {
  console.log("\nAllowlisted unknown storage literals:");
  for (const entry of allowlistedLiterals) {
    console.log(`- ${entry.file}:${entry.line}: ${entry.literal} | owner: ${entry.owner} | reason: ${entry.reason}`);
  }
}

if (unknownLiterals.length > 0) {
  console.error("\nUnknown storage literals found:");
  for (const literal of unknownLiterals) console.error(`- ${literal}`);
  console.error("\nRegister the key in src/core/storageRegistry.ts or add a narrow allowlist entry with owner/removal reason.");
  exit(1);
}
