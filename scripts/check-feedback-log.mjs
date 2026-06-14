import { existsSync, readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { exit } from "node:process";

// Гигиена docs/feedback-log.md:
//  A. каждая .md-ссылка резолвится (пункт не ссылается на несуществующий док/отчёт)
//  B. в разделе «Обработано» нет пунктов со статусом «отгружено» без «проверено»/«отклонено»
//     — фикс не закрывается, пока не подтверждён повторным плейтестом (замыкание Исхода)

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const file = resolve(root, "docs/feedback-log.md");

if (!existsSync(file)) {
  console.log("Feedback log check skipped (no docs/feedback-log.md).");
  exit(0);
}

const docsDir = resolve(root, "docs");
const text = readFileSync(file, "utf8");
const errors = [];

// A. ссылки на .md (относительно docs/), пропуская внешние http(s)
const linkRe = /\]\(([^)#]+\.md)(?:#[^)]*)?\)/g;
let match;
while ((match = linkRe.exec(text))) {
  const target = match[1];
  if (/^https?:/.test(target)) continue;
  if (!existsSync(resolve(docsDir, target))) {
    errors.push(`Битая ссылка: ${target}`);
  }
}

// B. статус-гигиена раздела «Обработано»
let inProcessed = false;
for (const line of text.split("\n")) {
  if (/^##\s/.test(line)) inProcessed = /Обработан/i.test(line);
  if (inProcessed && line.includes("отгружено") && !/проверено|отклонено/.test(line)) {
    errors.push(`«Обработано»: пункт «отгружено» без подтверждения повторным плейтестом — ${line.trim()}`);
  }
}

if (errors.length > 0) {
  console.error("Feedback log hygiene check failed:");
  for (const error of errors) console.error(`- ${error}`);
  exit(1);
}

console.log("Feedback log hygiene check passed.");
