import {statementCsv184History} from './statement-csv184-identity.ts';
import {settlementClose183History} from './settlement-close183-identity.ts';
import {physicalMoney182History} from './physical-money182-identity.ts';
import {reviewedBooks181History} from './reviewed-books181-identity.ts';
import {fieldService180History} from './field-service180-identity.ts';
import {checkedReports179History} from './checked-reports179-identity.ts';
import { retirementPresentation, manifestVersionPresentation } from './operations178-schema-presentation.ts';
import { operations178History } from './operations178-identity.ts';
import { ownerOperations177History } from './owner-operations177-identity.ts';
import { isDeepStrictEqual } from 'node:util';
import { isLiveRecoveryBackupSnapshot } from './recovery-backup-lease.ts';
import { isLiveRecoveryCatalogSnapshot } from './recovery-catalog-session.ts';
import type { RecoveryBackupSnapshot } from './recovery-backup-lease.ts';
import { createHash } from 'node:crypto';
import { normalizeOwnerOpeningReasonDefinition } from './owner-opening-reason-definition.ts';
import { normalizeOwnerExternalAliasAppendPolicy } from './owner-external-alias-policy-definition.ts';
import { unclassified173History } from './unclassified173-identity.ts';
import { unclassified174History } from './unclassified174-identity.ts';
import { currentAccounting175History } from './current-accounting175-identity.ts';
import { resolutionReference176History } from './resolution-reference176-identity.ts';
import { currentPeriodClosing172History } from './current-period-closing172-identity.ts';
import {
  normalizeUnclassified173Expression,
  unclassified173SchemaPresentationRules,
} from './unclassified173-schema-presentation-rules.ts';

type Row = { kind: string; name: string; definition: Record<string, unknown> };
function require(value: unknown): asserts value {
  if (!value) throw Error('UNCLASSIFIED173_SCHEMA_PRESENTATION_REQUIRED');
}

type Target = Readonly<{
  id: string;
  kind: 'constraint' | 'policy';
  schema: string;
  table: string;
  name: string;
  field: 'definition' | 'check' | 'using';
  normalize: (value: unknown) => string;
}>;
const targets: readonly Target[] = Object.freeze([
  ...unclassified173SchemaPresentationRules.map((rule) => ({
    ...rule,
    normalize: (value: unknown) => normalizeUnclassified173Expression(rule.id, value),
  })),
  ...[
    ['owner_capital_return_reversals', 'owner_capital_return_reversals_reason_check'],
    ['owner_actual_capital_returns', 'owner_actual_capital_returns_reason_check'],
    ['accounting_period_reopenings', 'accounting_period_reopenings_reason_check'],
    ['accounting_period_closes', 'accounting_period_closes_reason_check'],
  ].map(([table, name]) => ({
    id: 'crest.' + table + '.' + name,
    kind: 'constraint' as const,
    schema: 'crest',
    table: table!,
    name: name!,
    field: 'definition' as const,
    normalize: normalizeOwnerOpeningReasonDefinition,
  })),
  {
    id: 'crest.owner_external_alias_actions.external_alias_append',
    kind: 'policy',
    schema: 'crest',
    table: 'owner_external_alias_actions',
    name: 'external_alias_append',
    field: 'check',
    normalize: normalizeOwnerExternalAliasAppendPolicy,
  },
]);

function exactPresentation(pair: Omit<Target,'normalize'>&{original:string;restored:string}):Target{
  return {...pair,normalize(value){
    require(value===pair.original||value===pair.restored);
    return pair.original;
  }};
}
const inflowTargets = [...targets,...retirementPresentation('unclassified_inflow').map(exactPresentation)];
const ownerTargets = [...inflowTargets,...retirementPresentation('inflow_return').map(exactPresentation)];
const profiles = {
  unclassified173: {
    id: 'unclassified173',
    count: 20803,
    version: 173,
    targets,
    accepts: (history: RowHistory) =>
      currentPeriodClosing172History(history) || unclassified173History(history),
  },
  unclassifiedInflowReturn: {
    id: 'unclassified-inflow-return',
    count: 20976,
    version: 173,
    targets: inflowTargets,
    accepts: unclassified173History,
  },
  unclassified174: {
    id: 'unclassified174',
    count: 20813,
    version: 174,
    targets,
    accepts: unclassified174History,
  },
  currentAccounting175: {
    id: 'current-accounting175',
    count: 20813,
    version: 175,
    targets,
    accepts: currentAccounting175History,
  },
  resolutionReference176: {
    id: 'resolution-reference176',
    count: 20813,
    version: 176,
    targets,
    accepts: resolutionReference176History,
  },
  statementCsv184: {
    id: 'statement-csv184',
    count: 22613,
    version: 184,
    targets: [...ownerTargets,exactPresentation(manifestVersionPresentation)],
    accepts: statementCsv184History,
  },
  settlementClose183: {
    id: 'settlement-close183',
    count: 22477,
    version: 183,
    targets: [...ownerTargets,exactPresentation(manifestVersionPresentation)],
    accepts: settlementClose183History,
  },
  physicalMoney182: {
    id: 'physical-money182',
    count: 22324,
    version: 182,
    targets: [...ownerTargets,exactPresentation(manifestVersionPresentation)],
    accepts: physicalMoney182History,
  },
  reviewedBooks181: {
    id: 'reviewed-books181',
    count: 22251,
    version: 181,
    targets: [...ownerTargets,exactPresentation(manifestVersionPresentation)],
    accepts: reviewedBooks181History,
  },
  fieldService180: {
    id: 'field-service180',
    count: 22104,
    version: 180,
    targets: [...ownerTargets,exactPresentation(manifestVersionPresentation)],
    accepts: fieldService180History,
  },
  checkedReports179: {
    id: 'checkedReports179',
    count: 21427,
    version: 179,
    targets: [...ownerTargets,exactPresentation(manifestVersionPresentation)],
    accepts: checkedReports179History,
  },
  operations178: {
    id: 'operations178',
    count: 21427,
    version: 178,
    targets: [...ownerTargets,exactPresentation(manifestVersionPresentation)],
    accepts: operations178History,
  },
  ownerOperations177: {
    id: 'owner-operations177',
    count: 21249,
    version: 177,
    targets: ownerTargets,
    accepts: ownerOperations177History,
  },
} as const;
type RowHistory = readonly Readonly<{ version: string; name: string }>[];
type Extension = Exclude<keyof typeof profiles, 'unclassified173'>;

export async function normalizeUnclassified173SchemaPresentation(
  snapshot: RecoveryBackupSnapshot,
  source: readonly Row[],
  signal: AbortSignal,
  heldExtension?: Extension,
) {
  const live = () => isLiveRecoveryBackupSnapshot(snapshot) || isLiveRecoveryCatalogSnapshot(snapshot);
  const profile = profiles[heldExtension ?? 'unclassified173'];
  require(live());
  signal.throwIfAborted();
  require(source.length === profile.count);
  const history = (
    await snapshot.query(
      'SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version LIMIT ' +
        (profile.version + 1),
    )
  ).rows;
  require(profile.accepts(history));
  const rows = structuredClone(source) as Row[],
    groups = new Set<string>();
  for (const rule of profile.targets) {
    signal.throwIfAborted();
    require(live());
    // Resolve full identities in PostgreSQL; the historical catalog's truncated
    // name cannot distinguish all constraints or the two audit policies.
    const observed =
      rule.kind === 'constraint'
        ? (
            await snapshot.query(
              `SELECT format('%I.%I.%I',n.nspname,c.relname,k.conname) AS full_name,format('%I.%I.%I',n.nspname,c.relname,k.conname)::name::text AS catalog_name,jsonb_build_object('kind',k.contype,'definition',pg_get_constraintdef(k.oid,false),'validated',k.convalidated,'deferrable',k.condeferrable,'deferred',k.condeferred,'noInherit',k.connoinherit) AS definition FROM pg_constraint k JOIN pg_namespace n ON n.oid=k.connamespace JOIN pg_class c ON c.oid=k.conrelid WHERE n.nspname=$1 AND c.relname=$2 AND k.conname=$3`,
              [rule.schema, rule.table, rule.name],
            )
          ).rows
        : (
            await snapshot.query(
              `SELECT format('%I.%I.%I',n.nspname,c.relname,p.polname) AS full_name,format('%I.%I.%I',n.nspname,c.relname,p.polname)::name::text AS catalog_name,jsonb_build_object('command',p.polcmd,'permissive',p.polpermissive,'roles',(SELECT jsonb_agg(CASE WHEN id=0 THEN 'PUBLIC' ELSE r.rolname END ORDER BY CASE WHEN id=0 THEN 'PUBLIC' ELSE r.rolname END COLLATE "C") FROM unnest(p.polroles) id LEFT JOIN pg_roles r ON r.oid=id),'using',pg_get_expr(p.polqual,p.polrelid,false),'check',pg_get_expr(p.polwithcheck,p.polrelid,false)) AS definition FROM pg_policy p JOIN pg_class c ON c.oid=p.polrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname=$1 AND c.relname=$2 AND p.polname=$3`,
              [rule.schema, rule.table, rule.name],
            )
          ).rows;
    require(observed.length === 1 && observed[0].full_name === rule.id);
    const matches = rows.filter(
      (row) =>
        row.kind === rule.kind &&
        row.name === observed[0].catalog_name &&
        isDeepStrictEqual(row.definition, observed[0].definition),
    );
    require(matches.length === 1);
    matches[0]!.definition[rule.field] = rule.normalize(matches[0]!.definition[rule.field]);
    groups.add(rule.kind + '\0' + observed[0].catalog_name);
  }
  for (const identity of groups) {
    signal.throwIfAborted();
    require(live());
    const [kind, name] = identity.split('\0'),
      indexes = rows.flatMap((row, index) => (row.kind === kind && row.name === name ? [index] : [])),
      group = indexes.map((index) => rows[index]!);
    require(group.length > 0 && group.length <= 256);
    const encoded = JSON.stringify(group.map((row) => row.definition));
    require(Buffer.byteLength(encoded) <= 1048576);
    const order = (
      await snapshot.query(
        'SELECT ordinality::integer AS position FROM jsonb_array_elements($1::jsonb) WITH ORDINALITY ORDER BY value::text COLLATE "C",ordinality',
        [encoded],
      )
    ).rows.map((row) => row.position as number);
    require(
      order.length === group.length &&
        new Set(order).size === group.length &&
        order.every((position) => Number.isInteger(position) && position >= 1 && position <= group.length),
    );
    indexes.forEach((index, position) => {
      rows[index] = group[order[position]! - 1]!;
    });
  }
  signal.throwIfAborted();
  require(live());
  const encoded = JSON.stringify(rows);
  require(Buffer.byteLength(encoded) <= 16777216);
  return Object.freeze({
    profile: `crest.held-${profile.id}-schema-presentation.v1` as const,
    objectCount: rows.length,
    sha256: createHash('sha256').update(encoded).digest('hex'),
    registeredHistoryVersion: history.length as 172 | 173 | 174 | 175 | 176 | 177 | 178 | 179 | 180,
    heldTargetVersion: profile.version,
    recognizedAdditionalPairs: profile.targets.length - 5,
    normalRecoveryAdmission: false as const,
    completeBackup: false as const,
  });
}
