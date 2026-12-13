import {statementCsv184History} from './statement-csv184-identity.ts';
import { statementCsv184RecoveryCatalog } from './statement-csv184-catalog.ts';
import { statementCsv184RecoveryInventory } from './statement-csv184-inventory.ts';
import {settlementClose183History} from './settlement-close183-identity.ts';
import { settlementClose183RecoveryCatalog } from './settlement-close183-catalog.ts';
import { settlementClose183RecoveryInventory } from './settlement-close183-inventory.ts';
import {physicalMoney182History} from './physical-money182-identity.ts';
import { physicalMoney182RecoveryCatalog } from './physical-money182-catalog.ts';
import { physicalMoney182RecoveryInventory } from './physical-money182-inventory.ts';
import {reviewedBooks181History} from './reviewed-books181-identity.ts';
import { reviewedBooks181RecoveryCatalog } from './reviewed-books181-catalog.ts';
import { reviewedBooks181RecoveryInventory } from './reviewed-books181-inventory.ts';
import {fieldService180History} from './field-service180-identity.ts';
import { fieldService180RecoveryCatalog } from './field-service180-catalog.ts';
import { fieldService180RecoveryInventory } from './field-service180-inventory.ts';
import {checkedReports179History} from './checked-reports179-identity.ts';
import {checkedReports179RecoveryCatalog} from './checked-reports179-catalog.ts';
import { operations178History } from './operations178-identity.ts';
import { operations178RecoveryInventory } from './operations178-inventory.ts';
import { operations178RecoveryCatalog } from './operations178-catalog.ts';
import { ownerOperations177History } from './owner-operations177-identity.ts';
import { ownerOperations177RecoveryCatalog } from './owner-operations177-catalog.ts';
import { ownerOperations177RecoveryInventory } from './owner-operations177-inventory.ts';
import { readRecoverySourceLayout } from './recovery-source-layout.ts';
import { unclassified174History } from './unclassified174-identity.ts';
import { unclassified174RecoveryCatalog } from './unclassified174-catalog.ts';
import { currentAccounting175History } from './current-accounting175-identity.ts';
import { currentAccounting175RecoveryCatalog } from './current-accounting175-catalog.ts';
import { resolutionReference176History } from './resolution-reference176-identity.ts';
import { resolutionReference176RecoveryCatalog } from './resolution-reference176-catalog.ts';
import { unclassified173RecoveryInventory } from './unclassified173-recovery-inventory.ts';
import { currentClosingExport173History } from './current-closing-export173-identity.ts';
import { currentClosingExport173RecoveryCatalog } from './current-closing-export173-catalog.ts';
import { currentPeriodClosing172History } from './current-period-closing172-identity.ts';
import { currentPeriodClosing172RecoveryCatalog } from './current-period-closing172-catalog.ts';
import { currentPeriodClosing171History } from './current-period-closing171-identity.ts';
import { currentPeriodClosing171RecoveryCatalog } from './current-period-closing171-catalog.ts';
import { periodClosing168RecoveryInventory } from './period-closing168-recovery-inventory.ts';
import { managedBackup169SourceProfile } from './managed-backup169-catalog.ts';
import { managedBackup169History } from './managed-backup169-identity.ts';
import { currentBusinessExport170History } from './current-business-export170-identity.ts';
import {
  currentBusinessExport170RecoveryCatalog,
  currentBusinessExport170HeldRecoveryCatalog,
} from './current-business-export170-catalog.ts';
import { captureRecoveryOriginalInventory } from './recovery-original-inventory.ts';
import { captureRecoveryFinancialControls } from './recovery-financial-controls.ts';
import { captureRecoveryDatabaseInventory } from './recovery-database-inventory.ts';
import 'server-only';
import { managedProvider168SourceProfile, managedProvider168History } from './managed-provider168-catalog.ts';
import { isDeepStrictEqual } from 'node:util';
import pg from 'pg';
import { ownerWorkspace167InstanceSourceInventory as inventory } from './owner-workspace167-source-inventory.ts';
import { verifyRecoveryBackupReader } from './recovery-backup-reader.ts';
import { withRecoveryBackupLease } from './recovery-backup-lease.ts';
import type { RecoveryBackupSnapshot } from './recovery-backup-lease.ts';
import { captureInstanceSourceReferences } from './instance-source-references.ts';
import { captureRecoveryRoutineCatalog } from './recovery-routine-catalog.ts';
import { captureRecoverySchemaCatalog } from './recovery-schema-catalog.ts';
type Row = Readonly<Record<string, string | null>>;
type Source = Readonly<{
  source: string;
  columns: readonly string[];
  excluded: readonly string[];
  types: Readonly<Record<string, string>>;
  primaryKey: readonly string[];
  rows: readonly Row[];
}>;
function require(value: unknown): asserts value {
  if (!value) throw Error('MANAGED_PROVIDER_INSTANCE_SOURCE_REQUIRED');
}
const quote = (value: string) => '"' + value.replaceAll('"', '""') + '"';
const editions = {
  168: {
    history: managedProvider168History,
    profile: managedProvider168SourceProfile,
    inventory,
    refs: 'workspace167',
  },
  169: {
    history: managedBackup169History,
    profile: managedBackup169SourceProfile,
    inventory,
    refs: 'workspace167',
  },
  170: {
    history: currentBusinessExport170History,
    profile: currentBusinessExport170RecoveryCatalog,
    inventory,
    refs: 'workspace167',
  },
  171: {
    history: currentPeriodClosing171History,
    profile: currentPeriodClosing171RecoveryCatalog,
    inventory: periodClosing168RecoveryInventory,
    refs: 'closing171',
  },
  172: {
    history: currentPeriodClosing172History,
    profile: currentPeriodClosing172RecoveryCatalog,
    inventory: periodClosing168RecoveryInventory,
    refs: 'closing171',
  },
  173: {
    history: currentClosingExport173History,
    profile: currentClosingExport173RecoveryCatalog,
    inventory: periodClosing168RecoveryInventory,
    refs: 'closing171',
  },
  174: {
    history: unclassified174History,
    profile: unclassified174RecoveryCatalog,
    inventory: unclassified173RecoveryInventory,
    refs: 'unclassified174',
  },
  175: {
    history: currentAccounting175History,
    profile: currentAccounting175RecoveryCatalog,
    inventory: unclassified173RecoveryInventory,
    refs: 'accounting175',
  },
  176: {
    history: resolutionReference176History,
    profile: resolutionReference176RecoveryCatalog,
    inventory: unclassified173RecoveryInventory,
    refs: 'resolution176',
  },
  177: {
    history: ownerOperations177History,
    profile: ownerOperations177RecoveryCatalog,
    inventory: ownerOperations177RecoveryInventory,
    refs: 'owner177',
  },
  178: {
    history:operations178History,
    profile:operations178RecoveryCatalog,
    inventory:operations178RecoveryInventory,
    refs:'operations178',
  },
  184: {
    history:statementCsv184History,
    profile:statementCsv184RecoveryCatalog,
    inventory:statementCsv184RecoveryInventory,
    refs:'csv184',
  },
  183: {
    history:settlementClose183History,
    profile:settlementClose183RecoveryCatalog,
    inventory:settlementClose183RecoveryInventory,
    refs:'settlement183',
  },
  182: {
    history:physicalMoney182History,
    profile:physicalMoney182RecoveryCatalog,
    inventory:physicalMoney182RecoveryInventory,
    refs:'physical182',
  },
  181: {
    history:reviewedBooks181History,
    profile:reviewedBooks181RecoveryCatalog,
    inventory:reviewedBooks181RecoveryInventory,
    refs:'books181',
  },
  180: {
    history:fieldService180History,
    profile:fieldService180RecoveryCatalog,
    inventory:fieldService180RecoveryInventory,
    refs:'field180',
  },
  179: {
    history:checkedReports179History,
    profile:checkedReports179RecoveryCatalog,
    inventory:operations178RecoveryInventory,
    refs:'checked179',
  },
} as const;

// Capture a complete, versioned instance projection under its exact source
// identity. Registration does not authorize a restore or production reopening.
// Provider account recovery and completed-backup acceptance remain separate.
export async function captureManagedProviderInstanceSources(
  input: Readonly<{
    client: pg.Client;
    businessId: string;
    migrations: readonly Readonly<{ version: string; name: string }>[];
    captureArtifact?: (snapshot: RecoveryBackupSnapshot, signal: AbortSignal) => Promise<void>;
  }>,
  signal: AbortSignal,
  expectedSourceVersion: keyof typeof editions,
  mode: 'registered' | 'candidate' = 'registered',
) {
  let stage = 'identity',
    checkStage: string | null = null,
    observedCatalog:
      | Readonly<{
          routines: Awaited<ReturnType<typeof captureRecoveryRoutineCatalog>>;
          schema: Awaited<ReturnType<typeof captureRecoverySchemaCatalog>>;
        }>
      | undefined;
  try {
    const edition = editions[expectedSourceVersion];
    require(edition && edition.history(input.migrations));
    const selectedInventory = edition.inventory;
    const sourceProfile =
      mode === 'candidate' && expectedSourceVersion === 170
        ? currentBusinessExport170HeldRecoveryCatalog
        : edition.profile;
    require(sourceProfile.sourceSchemaVersion === expectedSourceVersion);
    if (mode === 'candidate') require(process.env.CREST_ENV === 'test');
    else require(mode === 'registered' && sourceProfile.registered);
    stage = 'reader';
    await verifyRecoveryBackupReader(input.client, input.migrations);
    return await withRecoveryBackupLease(input.client, input.businessId, signal, async (lease) => {
      const captured = await lease.capture(async (snapshot, signal) => {
        stage = 'inventory';
        require(
          snapshot.databaseRole === 'crest_backup_reader' &&
            selectedInventory.length === sourceProfile.sourceCount &&
            new Set(selectedInventory.map((row) => row.source)).size === selectedInventory.length,
        );
        const tables = (
          await snapshot.query(
            "SELECT n.nspname||'.'||c.relname AS source FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN('crest','crest_private') AND c.relkind IN('r','p') ORDER BY (n.nspname||'.'||c.relname) COLLATE \"C\"",
          )
        ).rows.map((row) => row.source);
        require(
          isDeepStrictEqual(
            tables,
            selectedInventory.map((row) => row.source),
          ),
        );
        for (const sql of [
          "SET LOCAL timezone='UTC'",
          "SET LOCAL datestyle='ISO, YMD'",
          'SET LOCAL extra_float_digits=3',
          "SET LOCAL intervalstyle='postgres'",
          "SET LOCAL bytea_output='hex'",
        ])
          await snapshot.query(sql);
        const sources: Source[] = [];
        let recordCount = 0,
          total = 0;
        stage = 'columns';
        const layout = await readRecoverySourceLayout(snapshot.query, selectedInventory);
        for (const expected of selectedInventory) {
          signal.throwIfAborted();
          const { types, primaryKey: keys } = layout.get(expected.source)!;
          stage = 'rows';
          const rows: Row[] = [],
            projection = expected.columns
              .map((column) => quote(column) + '::text AS ' + quote(column))
              .join(','),
            relation = expected.source.split('.').map(quote).join('.');
          await snapshot.query(
            'DECLARE crest_workspace167_instance_source NO SCROLL CURSOR FOR SELECT ' +
              projection +
              ' FROM ONLY ' +
              relation +
              ' ORDER BY ' +
              keys.map(quote).join(','),
          );
          try {
            for (;;) {
              signal.throwIfAborted();
              const page = (await snapshot.query('FETCH FORWARD 256 FROM crest_workspace167_instance_source'))
                .rows;
              if (!page.length) break;
              require(page.length <= 256);
              for (const raw of page) {
                require(isDeepStrictEqual(Object.keys(raw), expected.columns));
                const row: Record<string, string | null> = {};
                for (const column of expected.columns) {
                  const value = raw[column];
                  require(
                    value === null ||
                      (typeof value === 'string' &&
                        !value.includes('\0') &&
                        Buffer.from(value).toString('utf8') === value),
                  );
                  row[column] = value;
                  total += value === null ? 1 : Buffer.byteLength(value);
                  require(total <= 67108864);
                }
                rows.push(Object.freeze(row));
                recordCount++;
                require(recordCount <= 100000);
              }
              if (page.length < 256) break;
            }
          } finally {
            await snapshot.query('CLOSE crest_workspace167_instance_source');
          }
          sources.push(
            Object.freeze({
              ...expected,
              types: Object.freeze(types),
              primaryKey: Object.freeze(keys),
              rows: Object.freeze(rows),
            }),
          );
        }
        stage = 'references';
        const references = await captureInstanceSourceReferences(snapshot, signal, edition.refs);
        stage = 'catalog';
        const routines = await captureRecoveryRoutineCatalog(snapshot, signal),
          schema = await captureRecoverySchemaCatalog(snapshot, signal);
        observedCatalog = { routines, schema };
        require(
          routines.routineCount === sourceProfile.routineCount &&
            routines.sha256 === sourceProfile.routineSha256 &&
            schema.objectCount === sourceProfile.schemaObjectCount &&
            schema.sha256 === sourceProfile.schemaSha256,
        );
        stage = 'financial';
        const financial = (
          await captureRecoveryFinancialControls(snapshot, signal, 'workspace167').catch((error) => {
            checkStage =
              typeof error.stage === 'string' &&
              [
                'snapshot',
                'amount_columns',
                'cent_totals',
                'source_events',
                'funding_roots',
                'funding_ranges',
                'journal_lines',
                'journal_entries',
                'trial_balance',
                'manifest',
              ].includes(error.stage)
                ? error.stage
                : null;
            throw error;
          })
        ).forRecoveryTools();
        stage = 'database';
        const database = (await captureRecoveryDatabaseInventory(snapshot, signal)).forRecoveryTools();
        stage = 'originals';
        const originals = (await captureRecoveryOriginalInventory(snapshot, signal)).forRecoveryTools();
        stage = 'artifact';
        await input.captureArtifact?.(snapshot, signal);
        signal.throwIfAborted();
        return Object.freeze({
          sources: Object.freeze(sources),
          recordCount,
          references,
          routines,
          schema,
          database,
          financial,
          originals,
        });
      });
      await lease.assertHeld();
      const data = Object.freeze({
        profile: 'crest.private-managed-provider-instance.v1' as const,
        sourceSchemaVersion: sourceProfile.sourceSchemaVersion,
        registered: mode === 'registered' && sourceProfile.registered,
        snapshot: captured.snapshot,
        ...captured.value,
        normalRecoveryAdmission: mode === 'registered' && sourceProfile.registered,
        completeBackup: false as const,
      });
      return Object.freeze({
        forRecoveryTools: () => data,
        toJSON: () => {
          throw Error('PRIVATE_INSTANCE_SOURCE_NOT_SERIALIZABLE');
        },
      });
    });
  } catch (error) {
    throw Object.assign(Error('MANAGED_PROVIDER_INSTANCE_SOURCE_REQUIRED'), {
      stage,
      observedCatalog,
      checkStage:
        checkStage ??
        (typeof error === 'object' &&
        error !== null &&
        'stage' in error &&
        typeof error.stage === 'string' &&
        [
          'snapshot',
          'amount_columns',
          'cent_totals',
          'source_events',
          'funding_roots',
          'funding_ranges',
          'journal_lines',
          'journal_entries',
          'trial_balance',
          'manifest',
        ].includes(error.stage)
          ? error.stage
          : null),
    });
  } finally {
    await input.client.end().catch(() => {});
  }
}
