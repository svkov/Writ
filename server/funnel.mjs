#!/usr/bin/env node
/**
 * Оффлайн-скрипт построения воронки из events.ndjson.
 * Читает server/data/events.ndjson и выводит:
 *  - уникальных игроков на каждом шаге воронки launch-plan
 *  - медианную длительность сессии
 *  - список обращений из feedback.ndjson
 *
 * Запуск:
 *   node server/funnel.mjs [--feedback]
 *
 * Флаг --feedback также выводит список обращений.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
const EVENTS_FILE = path.join(DATA_DIR, 'events.ndjson');
const FEEDBACK_FILE = path.join(DATA_DIR, 'feedback.ndjson');

const showFeedback = process.argv.includes('--feedback');

// Шаги воронки из launch-plan (в порядке прохождения)
const FUNNEL_STEPS = [
  { key: 'session_start', label: 'Зашёл в игру' },
  { key: 'editor_opened', label: 'Открыл редактор' },
  { key: 'first_auto_win', label: 'Первая авто-победа' },
  { key: 'chapter1_complete', label: 'Прошёл Главу 1' },
];

function readNdjson(file) {
  if (!fs.existsSync(file)) return [];
  const lines = fs.readFileSync(file, 'utf8').split('\n').filter(l => l.trim());
  const records = [];
  for (const line of lines) {
    try { records.push(JSON.parse(line)); } catch { /* skip */ }
  }
  return records;
}

function median(values) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

function formatDuration(ms) {
  if (ms < 0) return '—';
  const sec = Math.round(ms / 1000);
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

// --- Читаем события ---
const events = readNdjson(EVENTS_FILE);

if (events.length === 0) {
  console.log('events.ndjson пуст или не найден. Данных для воронки нет.');
  console.log(`Ожидаемый путь: ${EVENTS_FILE}`);
  process.exit(0);
}

// Группируем по anonId
const byPlayer = new Map();
for (const event of events) {
  const id = event.anonId ?? '__unknown__';
  if (!byPlayer.has(id)) byPlayer.set(id, []);
  byPlayer.get(id).push(event);
}

const totalPlayers = byPlayer.size;
console.log(`\nВОРОНКА LAUNCH-PLAN`);
console.log(`Всего уникальных игроков: ${totalPlayers}`);
console.log(`Всего событий: ${events.length}`);
console.log('');

// Считаем, сколько игроков достигло каждого шага
let prevCount = totalPlayers;
for (const step of FUNNEL_STEPS) {
  let count = 0;
  for (const playerEvents of byPlayer.values()) {
    if (playerEvents.some(e => e.type === step.key)) count++;
  }
  const pct = totalPlayers > 0 ? Math.round((count / totalPlayers) * 100) : 0;
  const drop = prevCount > 0 ? Math.round(((prevCount - count) / prevCount) * 100) : 0;
  const dropStr = step.key !== 'session_start' ? ` (−${drop}% от предыдущего)` : '';
  console.log(`  ${step.label.padEnd(28)} ${String(count).padStart(4)} / ${totalPlayers} (${pct}%)${dropStr}`);
  prevCount = count;
}

// Медианная длительность сессии (из session_end.durationMs)
const durations = events
  .filter(e => e.type === 'session_end' && typeof e.durationMs === 'number' && e.durationMs > 0)
  .map(e => e.durationMs);

console.log('');
if (durations.length > 0) {
  console.log(`Медианная длительность сессии: ${formatDuration(median(durations))} (из ${durations.length} завершённых сессий)`);
} else {
  console.log('Медианная длительность: нет завершённых сессий в данных.');
}

// --- Опционально: список обращений ---
if (showFeedback) {
  console.log('\n---\nОБРАЩЕНИЯ (feedback.ndjson):');
  const feedbacks = readNdjson(FEEDBACK_FILE);
  if (feedbacks.length === 0) {
    console.log('  Пусто.');
  } else {
    for (const fb of feedbacks) {
      const ts = fb.receivedAt ?? fb.ts ?? '?';
      const cat = fb.category ?? '?';
      const lvl = fb.levelId != null ? `L${fb.levelId}` : '—';
      console.log(`\n  [${ts}] [${cat}] [${lvl}]`);
      console.log(`  ${fb.message ?? '(нет текста)'}`);
    }
    console.log(`\nВсего обращений: ${feedbacks.length}`);
  }
}

console.log('');
