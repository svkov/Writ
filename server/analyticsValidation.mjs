export const MAX_ANALYTICS_EVENT_BYTES = 4 * 1024;

const FUNNEL_EVENT_TYPES = new Set([
  'session_start',
  'editor_opened',
  'first_auto_win',
  'chapter1_complete',
  'session_end',
]);

const RUN_MODES = new Set(['story', 'sandbox', 'endless']);
const OUTCOMES = new Set(['victory', 'defeat']);
const OBJECTIVE_STATUSES = new Set(['pending', 'completed', 'failed']);

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function isString(value, maxLength = 256) {
  return typeof value === 'string' && value.length <= maxLength;
}

function isBoolean(value) {
  return typeof value === 'boolean';
}

function hasNumericFields(record, fields) {
  return fields.every(field => isFiniteNumber(record[field]));
}

function hasCountMap(value, maxKeys = 80) {
  if (!isPlainObject(value)) return false;
  const entries = Object.entries(value);
  if (entries.length > maxKeys) return false;
  return entries.every(([key, count]) => isString(key, 96) && isFiniteNumber(count) && count >= 0);
}

function hasStringNumberMap(value, maxKeys = 16) {
  if (!isPlainObject(value)) return false;
  const entries = Object.entries(value);
  if (entries.length > maxKeys) return false;
  return entries.every(([key, count]) => isString(key, 96) && isFiniteNumber(count) && count >= 0);
}

function isValidFunnelEvent(payload) {
  if (!FUNNEL_EVENT_TYPES.has(payload.type)) return false;
  if (payload.ts !== undefined && !isFiniteNumber(payload.ts)) return false;
  if (payload.anonId !== undefined && !isString(payload.anonId, 128)) return false;
  if (payload.sessionId !== undefined && !isString(payload.sessionId, 160)) return false;
  if (payload.version !== undefined && !isString(payload.version, 64)) return false;
  if (payload.levelId !== undefined && !isFiniteNumber(payload.levelId)) return false;
  if (payload.durationMs !== undefined && !isFiniteNumber(payload.durationMs)) return false;
  return true;
}

function isValidObjectiveStatuses(value) {
  return Array.isArray(value) &&
    value.length <= 20 &&
    value.every(objective => (
      isPlainObject(objective) &&
      isString(objective.id, 96) &&
      isString(objective.status, 32) &&
      OBJECTIVE_STATUSES.has(objective.status)
    ));
}

function isValidEntityStats(value) {
  return Array.isArray(value) &&
    value.length <= 60 &&
    value.every(stat => (
      isPlainObject(stat) &&
      hasNumericFields(stat, [
        'slot',
        'damageDealt',
        'damageReceived',
        'healingDone',
        'scriptFirings',
        'scriptSilences',
      ]) &&
      !('entityId' in stat) &&
      !('displayName' in stat)
    ));
}

function isValidCombatTraceSummary(value) {
  return isPlainObject(value) && hasNumericFields(value, [
    'traceCount',
    'damageTraceCount',
    'healTraceCount',
    'damageApplied',
    'healingApplied',
    'preventedAmount',
    'shieldAbsorbed',
    'cappedCount',
  ]);
}

function isValidPartySnapshot(value) {
  if (!isPlainObject(value)) return false;
  if (!Array.isArray(value.participants) || value.participants.length > 8) return false;
  if (!value.participants.every(participant => (
    isPlainObject(participant) &&
    isString(participant.charId, 64) &&
    isFiniteNumber(participant.level)
  ))) return false;
  if (!Array.isArray(value.ownedRecruitIds) || value.ownedRecruitIds.length > 8) return false;
  if (!value.ownedRecruitIds.every(id => isString(id, 64))) return false;
  if (!isPlainObject(value.branchDepths) || Object.keys(value.branchDepths).length > 8) return false;
  for (const branchDepths of Object.values(value.branchDepths)) {
    if (!hasStringNumberMap(branchDepths)) return false;
  }
  if (!isPlainObject(value.branchAscension) || Object.keys(value.branchAscension).length > 8) return false;
  for (const ascension of Object.values(value.branchAscension)) {
    if (!hasStringNumberMap(ascension)) return false;
  }
  return true;
}

function isValidScriptSnapshot(value) {
  return isPlainObject(value) &&
    Array.isArray(value.characters) &&
    value.characters.length <= 8 &&
    value.characters.every(character => (
      isPlainObject(character) &&
      isString(character.charId, 64) &&
      isString(character.activePresetHash, 32) &&
      isString(character.scriptHash, 32) &&
      [1, 2, 3].includes(character.version) &&
      hasNumericFields(character, [
        'ruleCount',
        'enabledRuleCount',
        'targetPriorityCount',
        'enabledTargetPriorityCount',
      ]) &&
      hasCountMap(character.conditionFeatureCounts) &&
      hasCountMap(character.actionFeatureCounts)
    ));
}

function isValidBattleCompleted(payload) {
  return isString(payload.anonId, 128) &&
    isString(payload.sessionId, 160) &&
    isString(payload.version, 64) &&
    isFiniteNumber(payload.ts) &&
    RUN_MODES.has(payload.runMode) &&
    OUTCOMES.has(payload.outcome) &&
    isFiniteNumber(payload.levelId) &&
    isString(payload.nodeId, 128) &&
    isString(payload.battleLabel, 160) &&
    isFiniteNumber(payload.elapsedSec) &&
    isBoolean(payload.skipped) &&
    hasNumericFields(payload, ['partyHpCurrent', 'partyHpMax', 'partyHpPct']) &&
    isBoolean(payload.manualInputUsed) &&
    isBoolean(payload.wonWithoutInput) &&
    isValidObjectiveStatuses(payload.objectiveStatuses) &&
    isValidEntityStats(payload.entityStats) &&
    isValidCombatTraceSummary(payload.combatTraceSummary) &&
    isValidPartySnapshot(payload.partySnapshot) &&
    isValidScriptSnapshot(payload.scriptSnapshot);
}

export function validateAnalyticsEventPayload(payload, rawBody = '') {
  if (!isPlainObject(payload)) return false;
  if (rawBody && Buffer.byteLength(rawBody, 'utf8') > MAX_ANALYTICS_EVENT_BYTES) return false;
  if (payload.type === 'battle_completed') return isValidBattleCompleted(payload);
  return isValidFunnelEvent(payload);
}
