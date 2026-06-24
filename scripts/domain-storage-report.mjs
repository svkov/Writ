import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const registry = [
  { key: "automate_rpg_roster_v1", owner: "Progression / Profile", pattern: false },
  { key: "automate_rpg_worldmap_v1", owner: "Content/World progression boundary", pattern: false },
  { key: "automate_rpg_script_library_v1", owner: "Automation", pattern: false },
  { key: "automate_rpg_player_settings_v1", owner: "Presentation settings", pattern: false },
  { key: "automate_rpg_endless_records_v1", owner: "Endless mode records", pattern: false },
  { key: "automate_rpg_anon_id_v1", owner: "Analytics", pattern: false },
  { key: "automate_rpg_track_buffer_v1", owner: "Analytics", pattern: false },
  { key: "__noTrack", owner: "Analytics test mode", pattern: false },
  { key: "tip_seen_<id>", owner: "Tutorial/Tooltip state", pattern: true, prefix: "tip_seen_" },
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

const files = [
  ...walk("src"),
  ...walk("scripts"),
  "docs/architecture/domain-map.md",
].filter((file, index, list) => list.indexOf(file) === index);

function findOccurrences(entry) {
  const occurrences = [];
  for (const file of files) {
    const text = readFileSync(resolve(root, file), "utf8");
    const lines = text.split("\n");
    lines.forEach((line, index) => {
      const found = entry.pattern
        ? line.includes(entry.prefix) || line.includes(entry.key)
        : line.includes(entry.key);
      if (found) occurrences.push(`${file}:${index + 1}`);
    });
  }
  return occurrences;
}

console.log("Storage registry report (read-only):");
for (const entry of registry) {
  const occurrences = findOccurrences(entry);
  const marker = occurrences.length > 0 ? "found" : "missing";
  console.log(`- ${entry.key} | owner: ${entry.owner} | ${marker} | refs: ${occurrences.length}`);
  for (const occurrence of occurrences.slice(0, 8)) console.log(`  ${occurrence}`);
  if (occurrences.length > 8) console.log(`  ... ${occurrences.length - 8} more`);
}
