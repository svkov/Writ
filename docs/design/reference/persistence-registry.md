---
priority: P2
tags: [architecture, persistence, testing]
size: M
status: done
---

# persistence-registry — Owner/version/reset для localStorage keys

## Контекст

Сейчас каждый модуль сам объявляет storage key, а E2E specs часто seed-ят строки
напрямую. Reset, debug dump/import и будущие migrations могут пропустить ключ
или сохранить устаревший формат.

Sprint D1 уже добавил read-only [`domain-storage-report`](../../../scripts/domain-storage-report.mjs):
он перечисляет известные ключи из [`domain-map`](../../architecture/domain-map.md),
но ещё не даёт typed contract, runtime constants или reset/migration policy,
которые можно переиспользовать из owner modules и tests.

## Цель

У каждого localStorage key есть owner domain, version, reset policy, migration
policy и test/helper contract. Первый registry sprint не меняет key names,
payload schema или player-visible reset semantics.

## Архитектурный план

- **Затронутые системы:** Persistence domain, Progression/Profile save,
  WorldMap persistence, Automation script library, Presentation settings,
  Endless records, Analytics storage, Tooltip seen-state, D1 storage report и
  E2E storage seeding.
- **Owner/contract:** Persistence владеет реестром ключей и их metadata, но не
  payload правилами доменов. Целевой contract — pure typed registry вроде
  `StorageRegistryEntry { key | prefix, ownerDomain, version, resetPolicy,
  migrationPolicy, scope }` плюс report helpers. Owner modules продолжают
  читать/писать свои payloads и отвечают за corrupt-save fallback.
- **Exact keys из D1 report/domain-map:**

| Key | Owner domain | Version | Reset policy | Migration policy |
|-----|--------------|---------|--------------|------------------|
| `automate_rpg_roster_v1` | Progression / Profile | `v1` | Profile reset clears | Owner module migrates/corrupt-falls back |
| `automate_rpg_worldmap_v1` | Content/World progression boundary | `v1` | Profile reset returns default map and persists/removes according to current behavior | Owner module migrates/corrupt-falls back |
| `automate_rpg_script_library_v1` | Automation | `v1` | Profile reset clears | v1/v2/v3 compat remains inside Automation |
| `automate_rpg_player_settings_v1` | Presentation settings | `v1` | New Game currently resets settings; do not change in this slice | Owner module validates fields and falls back |
| `automate_rpg_endless_records_v1` | Endless mode records | `v1` | Profile reset clears | Owner module validates fields and falls back |
| `automate_rpg_anon_id_v1` | Analytics | `v1` | Not profile-scoped; keep through New Game unless analytics design changes | No migration in this slice |
| `automate_rpg_track_buffer_v1` | Analytics | `v1` | Not profile-scoped; keep through New Game unless analytics design changes | No migration in this slice |
| `__noTrack` | Analytics test mode | unversioned | Test/dev flag; do not clear from production New Game flow | No migration |
| `tip_seen_<id>` | Tutorial/Tooltip state | prefix pattern | Current New Game resets seen tips via `tooltipSystem.resetSeen()` | Prefix cleanup only |

- **Touched files для dev-slice:** likely `src/core/storageRegistry.ts` or nearest
  existing pure core module, `scripts/domain-storage-report.mjs`,
  `src/core/roster.ts`, `src/core/worldMap.ts`, `src/core/scriptLibrary.ts`,
  `src/core/playerSettings.ts`, `src/core/endlessModeManager.ts`,
  `src/analytics/track.ts`, `src/ui/tooltipSystem.ts`,
  `src/tests/*storage*.test.ts` or owner tests, and narrowly targeted E2E
  specs that assert reset/reload. If dev adds a new `src/` module or directory,
  update `docs/ARCHITECTURE.md` in the same commit.
- **Границы:** registry stores storage metadata and constants only. It must not
  parse roster/scripts/world map payloads, decide unlock/reward/profile rules,
  own analytics event semantics, or silently migrate old script versions.
  Corrupt-save fallback stays in owner modules unless a later design-doc creates
  a shared repository layer.
- **Новые/общие модули:** one shared registry/constants module is allowed. Do not
  create a second storage engine, repository framework, IndexedDB adapter,
  import/export UI or backend abstraction in this slice.
- **Последовательность:** first move D1 report data into a typed registry;
  update the report to read the registry instead of duplicating the list; add a
  completeness test/report for registered exact keys and prefix keys; then
  optionally replace owner-module string constants with registry constants while
  preserving the exported public constants that tests already import, such as
  `WORLDMAP_STORAGE_KEY`.
- **Параллелить можно:** registry/constants/report/test work can run beside
  Combat trace or Graphics work if they do not touch E2E helpers. Replacing
  direct key literals in individual specs can be split by spec file only after
  the registry constants exist.
- **Нельзя делать:** do not change localStorage key names, payload schema, save
  timing, reset semantics, analytics no-track behavior, tooltip id format or
  script v1/v2/v3 compatibility. Do not treat stale `automate_rpg_world_v1` as a
  supported production key; report it as an unknown E2E literal and either fix
  the specific test intent or allowlist it with a removal note.
- **E2E/helper constraint:** do not rewrite `src/tests/e2e/helpers.ts` or
  navigation helpers as part of this slice if that conflicts with current D5a or
  any parallel helper work. Allowed changes are read-only reporting, registry
  constants, storage-specific tests, or tiny literal substitutions that preserve
  helper flow and are coordinated with the active helper owner.
- **Deletion criteria:** the old D1 hardcoded key list is gone from
  `domain-storage-report` or marked as generated from the registry; every exact
  key/prefix above has owner/version/reset/migration metadata; no new
  non-allowlisted `automate_rpg_*`, `__noTrack` or `tip_seen_` literals appear
  outside registry/owner modules/tests; reset/reload tests prove registered
  profile-scoped keys are handled by current New Game flow.
- **Документация:** update `docs/ARCHITECTURE.md` only if dev adds/removes `src`
  files. Update `domain-map` only if owner or reset policy changes. No
  `decision-log` update is required for this gate: the long-lived invariant
  already lives in domain-map and the accepted 2026-06-24 domain-boundary
  decision.
- **Архитектурные тесты/guardrails:** storage registry completeness unit/report;
  D1 `npm run domain:storage-report` still prints all known keys; owner corrupt
  save tests remain green; scanner/report catches unknown key literals in E2E
  and scripts.

## Что НЕ делаем

- Не меняем key names.
- Не меняем save schema.
- Не пишем полноценный import/export UI.
- Не переписываем E2E navigation/helpers ради storage cleanup.
- Не объединяем owner payload migrations в общий parser.

## Проверка

- [x] Storage registry completeness test covers all exact keys and
      `tip_seen_<id>` prefix.
- [x] `npm run domain:storage-report` uses the registry and lists all known keys.
- [x] Existing save/load/corrupt fallback tests stay green:
      `roster`, `worldMap`, `scriptLibrary`, `playerSettings`,
      `endlessModeManager`, `track`.
- [x] New Game reset + reload E2E/manual smoke proves profile-scoped keys reset
      and analytics/test keys keep their documented behavior.
- [x] E2E direct key seeds either use registry constants/helpers or are
      explicitly allowlisted with owner/removal reason.

## Открытые вопросы

- Should `automate_rpg_anon_id_v1` and `automate_rpg_track_buffer_v1` stay
  outside profile reset permanently, or only until analytics/privacy policy is
  revisited? For this slice, preserve current behavior.

**Исход:** сработало. Registry стал owner metadata source for production
storage keys/prefixes and report/tests now enforce coverage without changing key
names, payload schema, save timing, reset behavior, analytics no-track behavior
or script compat.
