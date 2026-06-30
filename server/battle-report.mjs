#!/usr/bin/env node
/**
 * Offline balance report over append-only analytics events.
 *
 * Usage:
 *   node server/battle-report.mjs --chapter 2
 *   node server/battle-report.mjs --level 8 --cohort full-roster
 *   node server/battle-report.mjs --since 2026-06-28 --story-only
 *   node server/battle-report.mjs --chapter 2 --json
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
const EVENTS_FILE = path.join(DATA_DIR, 'events.ndjson');

const LOW_SAMPLE_ATTEMPTS = 5;

function readNdjson(file) {
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, 'utf8')
    .split('\n')
    .filter(line => line.trim())
    .flatMap(line => {
      try {
        return [JSON.parse(line)];
      } catch {
        return [];
      }
    });
}

function median(values) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

function roundRatio(value) {
  return Math.round(value * 1000) / 1000;
}

function chapterForLevel(levelId) {
  if (levelId >= 7 && levelId <= 10) return 2;
  if (levelId >= 1 && levelId <= 6) return 1;
  return null;
}

function parseSince(value) {
  if (!value) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function eventTimeMs(event) {
  if (typeof event.receivedAt === 'string') {
    const parsed = Date.parse(event.receivedAt);
    if (Number.isFinite(parsed)) return parsed;
  }
  if (typeof event.ts === 'number' && Number.isFinite(event.ts)) {
    return event.ts;
  }
  return null;
}

function partyShape(event) {
  const participants = event.partySnapshot?.participants;
  if (!Array.isArray(participants) || participants.length === 0) return 'unknown';
  return participants
    .map(participant => typeof participant?.charId === 'string' ? participant.charId : null)
    .filter(Boolean)
    .sort()
    .join('+') || 'unknown';
}

function matchesCohort(event, cohort) {
  if (!cohort) return true;
  const participants = Array.isArray(event.partySnapshot?.participants)
    ? event.partySnapshot.participants
    : [];
  if (cohort === 'full-roster') return participants.length >= 6;
  if (cohort === 'starter') return participants.length > 0 && participants.length <= 3;
  return partyShape(event) === cohort;
}

function dominant(values) {
  if (values.length === 0) return 'unknown';
  const counts = new Map();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts.entries()]
    .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))[0][0];
}

function buildNotes(row, skippedCount) {
  const notes = [];
  if (row.attempts < LOW_SAMPLE_ATTEMPTS) notes.push('low_sample');
  if (skippedCount > 0) notes.push('skip_noise');

  if (row.attempts >= LOW_SAMPLE_ATTEMPTS &&
    row.winRate >= 0.85 &&
    row.medianDurationSec <= 35 &&
    row.medianPartyHpPct >= 0.7 &&
    row.autoWinRate >= 0.7) {
    notes.push('too_easy');
  }

  if (row.attempts >= LOW_SAMPLE_ATTEMPTS &&
    row.winRate <= 0.45 &&
    row.retryRate >= 0.4) {
    notes.push('wall');
  }

  return notes;
}

function isBattleCompleted(event) {
  return event?.type === 'battle_completed' &&
    typeof event.levelId === 'number' &&
    typeof event.nodeId === 'string';
}

function filterEvents(events, options = {}) {
  const storyOnly = options.storyOnly ?? true;
  const includeSkipped = options.includeSkipped ?? false;
  const sinceMs = parseSince(options.since);

  return events.filter(event => {
    if (!isBattleCompleted(event)) return false;
    if (storyOnly && event.runMode !== 'story') return false;
    if (!includeSkipped && event.skipped) return false;
    if (typeof options.chapter === 'number' && chapterForLevel(event.levelId) !== options.chapter) return false;
    if (typeof options.level === 'number' && event.levelId !== options.level) return false;
    if (!matchesCohort(event, options.cohort)) return false;
    if (sinceMs !== null) {
      const ts = eventTimeMs(event);
      if (ts === null || ts < sinceMs) return false;
    }
    return true;
  });
}

function computeRetryRate(groupEvents) {
  const byPlayer = new Map();
  for (const event of groupEvents) {
    const anonId = typeof event.anonId === 'string' ? event.anonId : 'unknown';
    if (!byPlayer.has(anonId)) byPlayer.set(anonId, []);
    byPlayer.get(anonId).push(event);
  }

  let retryPlayers = 0;
  for (const events of byPlayer.values()) {
    if (events.length > 1 && events.some(event => event.outcome === 'defeat')) {
      retryPlayers += 1;
    }
  }

  return byPlayer.size > 0 ? roundRatio(retryPlayers / byPlayer.size) : 0;
}

export function buildBattleReport(events, options = {}) {
  const filtered = filterEvents(events, options);
  const groups = new Map();
  const skippedByGroup = new Map();

  for (const event of filtered) {
    const key = `${event.levelId}::${event.nodeId}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(event);
    if (event.skipped) skippedByGroup.set(key, (skippedByGroup.get(key) ?? 0) + 1);
  }

  return [...groups.entries()]
    .map(([key, groupEvents]) => {
      const [levelIdRaw, nodeId] = key.split('::');
      const attempts = groupEvents.length;
      const victories = groupEvents.filter(event => event.outcome === 'victory');
      const uniquePlayers = new Set(groupEvents.map(event => event.anonId ?? 'unknown')).size;
      const row = {
        levelId: Number(levelIdRaw),
        nodeId,
        attempts,
        uniquePlayers,
        winRate: roundRatio(victories.length / attempts),
        medianDurationSec: median(groupEvents.map(event => event.elapsedSec).filter(Number.isFinite)),
        medianPartyHpPct: roundRatio(median(groupEvents.map(event => event.partyHpPct).filter(Number.isFinite))),
        manualInputRate: roundRatio(groupEvents.filter(event => event.manualInputUsed).length / attempts),
        autoWinRate: victories.length > 0
          ? roundRatio(victories.filter(event => event.wonWithoutInput).length / victories.length)
          : 0,
        retryRate: computeRetryRate(groupEvents),
        dominantPartyShape: dominant(groupEvents.map(partyShape)),
        notes: [],
      };
      row.notes = buildNotes(row, skippedByGroup.get(key) ?? 0);
      return row;
    })
    .sort((left, right) => left.levelId - right.levelId || left.nodeId.localeCompare(right.nodeId));
}

export function parseBattleReportArgs(argv) {
  const options = {
    storyOnly: true,
    includeSkipped: false,
    json: false,
    file: EVENTS_FILE,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--chapter') options.chapter = Number(argv[++i]);
    else if (arg === '--level') options.level = Number(argv[++i]);
    else if (arg === '--cohort') options.cohort = argv[++i];
    else if (arg === '--since') options.since = argv[++i];
    else if (arg === '--story-only') options.storyOnly = true;
    else if (arg === '--all-runs') options.storyOnly = false;
    else if (arg === '--include-skipped') options.includeSkipped = true;
    else if (arg === '--json') options.json = true;
    else if (arg === '--file') options.file = argv[++i];
  }

  return options;
}

function formatPct(value) {
  return `${Math.round(value * 100)}%`;
}

function printTable(rows, options) {
  const title = [
    'BATTLE TELEMETRY REPORT',
    typeof options.chapter === 'number' ? `chapter=${options.chapter}` : null,
    typeof options.level === 'number' ? `level=${options.level}` : null,
    options.cohort ? `cohort=${options.cohort}` : null,
    options.since ? `since=${options.since}` : null,
    options.storyOnly ? 'story-only' : 'all-runs',
  ].filter(Boolean).join(' ');

  console.log(title);
  console.log('');

  if (rows.length === 0) {
    console.log('No matching battle_completed events.');
    return;
  }

  console.log([
    'level',
    'node',
    'attempts',
    'players',
    'win',
    'medSec',
    'medHP',
    'manual',
    'autoWin',
    'retry',
    'party',
    'notes',
  ].join('\t'));

  for (const row of rows) {
    console.log([
      row.levelId,
      row.nodeId,
      row.attempts,
      row.uniquePlayers,
      formatPct(row.winRate),
      row.medianDurationSec,
      formatPct(row.medianPartyHpPct),
      formatPct(row.manualInputRate),
      formatPct(row.autoWinRate),
      formatPct(row.retryRate),
      row.dominantPartyShape,
      row.notes.join(',') || '-',
    ].join('\t'));
  }
}

function main() {
  const options = parseBattleReportArgs(process.argv.slice(2));
  const events = readNdjson(options.file);
  const rows = buildBattleReport(events, options);

  if (options.json) {
    console.log(JSON.stringify({ rows }, null, 2));
    return;
  }

  printTable(rows, options);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
