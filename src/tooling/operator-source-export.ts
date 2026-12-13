import { statementCsv184RecoveryCatalog } from './statement-csv184-catalog.ts';
import { settlementClose183RecoveryCatalog } from './settlement-close183-catalog.ts';
import { physicalMoney182RecoveryCatalog } from './physical-money182-catalog.ts';
import { reviewedBooks181RecoveryCatalog } from './reviewed-books181-catalog.ts';
import { fieldService180RecoveryCatalog } from './field-service180-catalog.ts';
import {checkedReports179RecoveryCatalog} from './checked-reports179-catalog.ts';
import { recoveryCanonicalSourceProfile } from './recovery-source-profile.ts';
import { operations178RecoveryCatalog } from './operations178-catalog.ts';
import { ownerOperations177RecoveryCatalog } from './owner-operations177-catalog.ts';
import { unclassified174RecoveryCatalog } from './unclassified174-catalog.ts';
import { currentAccounting175RecoveryCatalog } from './current-accounting175-catalog.ts';
import { resolutionReference176RecoveryCatalog } from './resolution-reference176-catalog.ts';
import { currentClosingExport173RecoveryCatalog } from './current-closing-export173-catalog.ts';
import { currentPeriodClosing172RecoveryCatalog } from './current-period-closing172-catalog.ts';
import { currentPeriodClosing171RecoveryCatalog } from './current-period-closing171-catalog.ts';
import {
  currentBusinessExport170RecoveryCatalog,
  currentBusinessExport170HeldRecoveryCatalog,
} from './current-business-export170-catalog.ts';
import { captureManagedProviderInstanceSources } from './managed-provider-instance-source.ts';
import { managedBackup169SourceProfile } from './managed-backup169-catalog.ts';
import { managedProvider168SourceProfile } from './managed-provider168-catalog.ts';
import { captureOwnerWorkspace167InstanceSources } from './owner-workspace167-instance-source.ts';
import { ownerWorkspace167SourceProfile } from './owner-workspace167-catalog.ts';
import { ownerCustodyHistory166SourceProfile } from './owner-custody-history166-catalog.ts';
import { ownerCustodyInterval165SourceProfile } from './owner-custody-interval165-catalog.ts';
import { ownerCustodyInterval165InstanceSourceInventory } from './owner-custody-interval165-source-inventory.ts';
import type { RecoveryBackupSnapshot } from './recovery-backup-lease.ts';
import { custodyFeeReport164SourceProfile } from './custody-fee-report164-catalog.ts';
import { ownerReference163SourceProfile } from './owner-reference163-catalog.ts';
import { ownerReference163InstanceSourceInventory } from './owner-reference163-source-inventory.ts';
import { feeOriginal162SourceProfile } from './fee-original162-catalog.ts';
import { ownerFee161SourceProfile } from './owner-fee161-catalog.ts';
import { ownerMixedFeeInstanceSourceInventory } from './owner-mixed-fee-source-inventory.ts';
import { ownerExternalMatch160SourceProfile } from './owner-external-match160-catalog.ts';
import { ownerExternalMatch159SourceProfile } from './owner-external-match159-catalog.ts';
import { ownerExternalMatchInstanceSourceInventory } from './owner-external-match-source-inventory.ts';
import { ownerExternalEvidence158SourceProfile } from './owner-external-evidence158-catalog.ts';
import { ownerExternalEvidenceInstanceSourceInventory } from './owner-external-evidence-source-inventory.ts';
import { ownerActualReturn157SourceProfile } from './owner-actual-return157-catalog.ts';
import { ownerActualReturnInstanceSourceInventory } from './owner-actual-return-source-inventory.ts';
import { ownerMoney156SourceProfile } from './owner-money156-catalog.ts';
import { ownerMoney155SourceProfile } from './owner-money155-catalog.ts';
import { ownerMoney154SourceProfile } from './owner-money154-catalog.ts';
import { ownerMoney153SourceProfile } from './owner-money153-catalog.ts';
import { ownerMoney152SourceProfile } from './owner-money152-catalog.ts';
import { ownerMoney151SourceProfile } from './owner-money151-catalog.ts';
import { ownerOpeningInstanceSourceInventory } from './owner-opening-source-inventory.ts';
import { fee150SourceProfile, fee150RegisteredSourceProfile } from './fee150-catalog.ts';
import { fee150SourceInventory } from './fee150-source-inventory.ts';
import { transit149SourceProfile } from './transit149-catalog.ts';
import { openingTransfer148SourceProfile } from './opening-transfer148-catalog.ts';
import { openingTransfer148SourceInventory } from './opening-transfer148-source-inventory.ts';
import { businessTransfer147SourceProfile } from './business-transfer147-catalog.ts';
import { businessTransfer147SourceInventory } from './business-transfer147-source-inventory.ts';
import { periodClose146SourceProfile } from './period-close146-catalog.ts';
import { periodClose146SourceInventory } from './period-close146-source-inventory.ts';
import { openingJournal145SourceProfile } from './opening-journal145-catalog.ts';
import { openingPosted144SourceProfile } from './opening-posted144-catalog.ts';
import { openingPosted144SourceInventory } from './opening-posted144-source-inventory.ts';
import { openingBalanceDetails143SourceProfile } from './opening-balance-details143-catalog.ts';
import { openingBalanceDetails143SourceInventory } from './opening-balance-details143-source-inventory.ts';
// Private instance-operator tooling. No browser/runtime import or new SQL grant.
import pg from 'pg';
import { openingSupplier141SourceProfile } from './opening-supplier141-catalog.ts';
import { openingSupplier141SourceInventory } from './opening-supplier141-source-inventory.ts';
import { openingDocument142SourceProfile } from './opening-document142-catalog.ts';
import { openingDocument142SourceInventory } from './opening-document142-source-inventory.ts';
import { workspaceExport140SourceProfile } from './workspace-export140-catalog.ts';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { withRecoveryBackupLease } from './recovery-backup-lease.ts';
import { verifyRecoveryBackupReader } from './recovery-backup-reader.ts';
import { operatorSourceInventory138 } from './operator-source-inventory138.ts';
import { instanceSourceInventory138 } from './instance-source-inventory138.ts';
import {
  openingFunds139SourceProfile,
  openingFunds139SourceInventory,
} from './opening-funds139-source-profile.ts';
import { captureRecoveryRoutineCatalog } from './recovery-routine-catalog.ts';
import { captureRecoverySchemaCatalog } from './recovery-schema-catalog.ts';
import { recoveryRoutineBaseline138 } from './recovery-routine-baseline138.ts';
import { recoverySchemaBaseline138 } from './recovery-schema-baseline138.ts';
import { captureInstanceSourceReferences } from './instance-source-references.ts';
import type { InstanceSourceForeignKey } from './instance-source-references.ts';
import { readCurrentBusinessCsv } from '../security/current-business-source-csv.ts';

type Row = Readonly<Record<string, string | null>>;
type Source = Readonly<{
  source: string;
  columns: readonly string[];
  excluded: readonly string[];
  types: Readonly<Record<string, string>>;
  primaryKey: readonly string[];
  rows: readonly Row[];
}>;
type Capture = Readonly<{
  profile:
    | 'crest.private-operator-source.v1'
    | 'crest.private-instance-source.v1'
    | 'crest.private-instance-source139.v1'
    | 'crest.private-instance-source140.v1'
    | 'crest.private-instance-source141.v1'
    | 'crest.private-instance-source142.v1'
    | 'crest.private-instance-source143.v1'
    | 'crest.private-opening-funds-instance-candidate.v1'
    | 'crest.private-opening-supplier-instance-candidate.v1'
    | 'crest.private-opening-document-instance-candidate.v1'
    | 'crest.private-opening-balance-details-instance-candidate.v1'
    | 'crest.private-opening-posted-instance-candidate.v1'
    | 'crest.private-instance-source144.v1'
    | 'crest.private-opening-journal145-instance-candidate.v1'
    | 'crest.private-instance-source145.v1'
    | 'crest.private-period-close146-instance-candidate.v1'
    | 'crest.private-instance-source146.v1'
    | 'crest.private-business-transfer147-instance-candidate.v1'
    | 'crest.private-instance-source147.v1'
    | 'crest.private-opening-transfer148-instance-candidate.v1'
    | 'crest.private-instance-source148.v1'
    | 'crest.private-transit149-instance-candidate.v1'
    | 'crest.private-instance-source149.v1'
    | 'crest.private-fee150-instance-candidate.v1'
    | 'crest.private-instance-source150.v1'
    | 'crest.private-instance-source151.v1'
    | 'crest.private-instance-source152.v1'
    | 'crest.private-instance-source153.v1'
    | 'crest.private-instance-source154.v1'
    | 'crest.private-instance-source155.v1'
    | 'crest.private-instance-source156.v1'
    | 'crest.private-instance-source157.v1'
    | 'crest.private-instance-source158.v1'
    | 'crest.private-instance-source159.v1'
    | 'crest.private-instance-source160.v1'
    | 'crest.private-instance-source161.v1'
    | 'crest.private-instance-source162.v1'
    | 'crest.private-instance-source163.v1'
    | 'crest.private-instance-source164.v1'
    | 'crest.private-instance-source165.v1'
    | 'crest.private-instance-source166.v1'
    | 'crest.private-instance-source167.v1'
    | 'crest.private-instance-source168.v1'
    | 'crest.private-instance-source169.v1'
    | 'crest.private-instance-source170.v1'
    | 'crest.private-instance-source170-candidate.v1'
    | 'crest.private-instance-source171.v1'
    | 'crest.private-instance-source172.v1'
    | 'crest.private-instance-source173-candidate.v1'
    | 'crest.private-instance-source173.v1'
    | 'crest.private-instance-source174-candidate.v1'
    | 'crest.private-instance-source175-candidate.v1'
    | 'crest.private-instance-source175.v1'
    | 'crest.private-instance-source176.v1'
    | 'crest.private-instance-source176-candidate.v1'
    | 'crest.private-instance-source177.v1'
    | 'crest.private-instance-source177-candidate.v1';
  sourceSchemaVersion:
    | 138
    | 139
    | 140
    | 141
    | 142
    | 143
    | 144
    | 145
    | 146
    | 147
    | 148
    | 149
    | 150
    | 151
    | 152
    | 153
    | 154
    | 155
    | 156
    | 157
    | 158
    | 159
    | 160
    | 161
    | 162
    | 163
    | 164
    | 165
    | 166
    | 167
    | 168
    | 169
    | 170
    | 171
    | 172
    | 173
    | 174
    | 175
    | 176
    | 177
    | 178 | 179 | 180 | 181 | 182 | 183 | 184;
  snapshotId: string;
  snapshotAt: string;
  scope: 'instance_operator';
  sources: readonly Source[];
  recordCount: number;
  foreignKeys: readonly InstanceSourceForeignKey[];
  completePortableExport: false;
  completeBackup: false;
}>;
type Input = Readonly<{
  client: pg.Client;
  leaseBusinessId: string;
  captureArtifact?: (snapshot: RecoveryBackupSnapshot, signal: AbortSignal) => Promise<void>;
  migrations: readonly Readonly<{ version: string; name: string }>[];
}>;
const captures = new WeakMap<object, Capture>(),
  maximum = 67108864;
const workspace167Captures = new WeakMap<
  object,
  ReturnType<Awaited<ReturnType<typeof captureOwnerWorkspace167InstanceSources>>['forRecoveryTools']> &
    Readonly<{ businessId: string }>
>();
type ExportStage = 'input' | 'reader' | 'catalog' | 'references' | 'columns' | 'rows' | 'format';
export class OperatorSourceExportError extends Error {
  readonly stage: ExportStage;
  constructor(stage: ExportStage = 'input') {
    super('OPERATOR_SOURCE_EXPORT_REVIEW_REQUIRED');
    this.name = 'OperatorSourceExportError';
    this.stage = stage;
  }
}
function require(value: unknown): asserts value {
  if (!value) throw Error('REVIEW_REQUIRED');
}
const quote = (value: string) => '"' + value.replaceAll('"', '""') + '"',
  hash = (value: Uint8Array) => createHash('sha256').update(value).digest('hex');
const formula = (value: string) =>
  value.startsWith("'") || ['=', '+', '-', '@'].includes(value.trimStart()[0] ?? '');
function neutralReimport(data: Capture) {
  const schema =
      data.profile !== 'crest.private-operator-source.v1'
        ? '"crest_instance_source"'
        : '"crest_operator_source"',
    identifier = (value: string) => '"' + value.replaceAll('"', '""') + '"';
  function literal(value: string | null) {
    if (value === null) return 'NULL';
    require(
      typeof value === 'string' && !value.includes('\0') && Buffer.from(value).toString('utf8') === value,
    );
    return "E'" + value.replaceAll('\\', '\\\\').replaceAll("'", "''") + "'";
  }
  const lines: string[] = [];
  let size = 0;
  function add(line: string) {
    size += Buffer.byteLength(line) + 1;
    require(size <= 33554432);
    lines.push(line);
  }
  add('-- Crest private operator source: neutral PostgreSQL text import.');
  add('-- Run only in a separate empty database; existing target schema refuses.');
  add('-- Inspection/migration evidence only. No active sessions, roles, grants,');
  add('-- OAuth attempts, application constraints, workers or posting logic are recreated.');
  add('BEGIN;');
  add("SET LOCAL client_encoding='UTF8';");
  add('SET LOCAL standard_conforming_strings=on;');
  add('SET LOCAL search_path=pg_catalog;');
  add('CREATE SCHEMA ' + schema + ';');
  const metadata = [
    'source_schema_version',
    'snapshot_id',
    'snapshot_at',
    'scope',
    'source_name',
    'columns_json',
    'types_json',
    'primary_key_json',
    'excluded_json',
    'row_count',
    ...(data.profile !== 'crest.private-operator-source.v1' ? ['foreign_keys_json'] : []),
    'reference_closure_verified',
    'complete_portable_export',
    'complete_backup',
  ];
  add(
    'CREATE TABLE ' +
      schema +
      '."_crest_export" (' +
      metadata.map((column) => identifier(column) + ' pg_catalog.text NOT NULL').join(',') +
      ');',
  );
  for (const source of data.sources) {
    const table = schema + '.' + identifier(source.source.replace('.', '_'));
    add(
      'CREATE TABLE ' +
        table +
        ' (' +
        source.columns.map((column) => identifier(column) + ' pg_catalog.text').join(',') +
        ',PRIMARY KEY (' +
        source.primaryKey.map(identifier).join(',') +
        '));',
    );
    for (const row of source.rows)
      add(
        'INSERT INTO ' +
          table +
          ' VALUES (' +
          source.columns.map((column) => literal(row[column]!)).join(',') +
          ');',
      );
    const values = [
      String(data.sourceSchemaVersion),
      data.snapshotId,
      data.snapshotAt,
      data.scope,
      source.source,
      JSON.stringify(source.columns),
      JSON.stringify(source.types),
      JSON.stringify(source.primaryKey),
      JSON.stringify(source.excluded),
      String(source.rows.length),
      ...(data.profile !== 'crest.private-operator-source.v1'
        ? [JSON.stringify(data.foreignKeys.filter((key) => key.source === source.source))]
        : []),
      'false',
      'false',
      'false',
    ];
    add('INSERT INTO ' + schema + '."_crest_export" VALUES (' + values.map(literal).join(',') + ');');
  }
  add('COMMIT;');
  return Buffer.from(lines.join('\n') + '\n');
}

async function captureSources138(
  input: Input,
  external: AbortSignal,
  instance: boolean,
  candidate = false,
  registered139 = false,
  registered140 = false,
  supplier141 = false,
  registered141 = false,
  document142 = false,
  registered142 = false,
  balance143 = false,
  registered143 = false,
  posted144 = false,
  registered144 = false,
  journal145?: 'candidate' | 'registered',
  counts146?: 'candidate' | 'registered',
  transfers147: boolean | 'registered' = false,
  opening148: boolean | 'registered' = false,
  transit149?: 'candidate' | 'registered',
  fees150?: 'candidate' | 'registered',
  ownerVersion:
    | false
    | 151
    | 152
    | 153
    | 154
    | 155
    | 156
    | 157
    | 158
    | 159
    | 160
    | 161
    | 162
    | 163
    | 164
    | 165
    | 166 = false,
) {
  const next145 = journal145 !== undefined,
    registered145 = journal145 === 'registered',
    registered146 = counts146 === 'registered',
    registered147 = transfers147 === 'registered',
    registered148 = opening148 === 'registered',
    registered149 = transit149 === 'registered',
    registered150 = fees150 === 'registered';
  const catalog =
    ownerVersion === 166
      ? ownerCustodyHistory166SourceProfile
      : ownerVersion === 165
        ? ownerCustodyInterval165SourceProfile
        : ownerVersion === 164
          ? custodyFeeReport164SourceProfile
          : ownerVersion === 163
            ? ownerReference163SourceProfile
            : ownerVersion === 162
              ? feeOriginal162SourceProfile
              : ownerVersion === 161
                ? ownerFee161SourceProfile
                : ownerVersion === 160
                  ? ownerExternalMatch160SourceProfile
                  : ownerVersion === 159
                    ? ownerExternalMatch159SourceProfile
                    : ownerVersion === 158
                      ? ownerExternalEvidence158SourceProfile
                      : ownerVersion === 157
                        ? ownerActualReturn157SourceProfile
                        : ownerVersion === 156
                          ? ownerMoney156SourceProfile
                          : ownerVersion === 155
                            ? ownerMoney155SourceProfile
                            : ownerVersion === 154
                              ? ownerMoney154SourceProfile
                              : ownerVersion === 153
                                ? ownerMoney153SourceProfile
                                : ownerVersion === 152
                                  ? ownerMoney152SourceProfile
                                  : ownerVersion
                                    ? ownerMoney151SourceProfile
                                    : fees150
                                      ? registered150
                                        ? fee150RegisteredSourceProfile
                                        : fee150SourceProfile
                                      : transit149
                                        ? transit149SourceProfile
                                        : opening148
                                          ? openingTransfer148SourceProfile
                                          : transfers147
                                            ? businessTransfer147SourceProfile
                                            : counts146
                                              ? periodClose146SourceProfile
                                              : next145
                                                ? openingJournal145SourceProfile
                                                : posted144
                                                  ? openingPosted144SourceProfile
                                                  : balance143
                                                    ? openingBalanceDetails143SourceProfile
                                                    : document142
                                                      ? openingDocument142SourceProfile
                                                      : supplier141
                                                        ? openingSupplier141SourceProfile
                                                        : registered140
                                                          ? workspaceExport140SourceProfile
                                                          : openingFunds139SourceProfile;
  const client = input.client;
  let stage: ExportStage = 'input';
  try {
    require(
      (!ownerVersion ||
        (fees150 === 'registered' &&
          (ownerVersion === 166
            ? ownerCustodyHistory166SourceProfile
            : ownerVersion === 165
              ? ownerCustodyInterval165SourceProfile
              : ownerVersion === 164
                ? custodyFeeReport164SourceProfile
                : ownerVersion === 163
                  ? ownerReference163SourceProfile
                  : ownerVersion === 162
                    ? feeOriginal162SourceProfile
                    : ownerVersion === 161
                      ? ownerFee161SourceProfile
                      : ownerVersion === 160
                        ? ownerExternalMatch160SourceProfile
                        : ownerVersion === 159
                          ? ownerExternalMatch159SourceProfile
                          : ownerVersion === 158
                            ? ownerExternalEvidence158SourceProfile
                            : ownerVersion === 157
                              ? ownerActualReturn157SourceProfile
                              : ownerVersion === 156
                                ? ownerMoney156SourceProfile
                                : ownerVersion === 155
                                  ? ownerMoney155SourceProfile
                                  : ownerVersion === 154
                                    ? ownerMoney154SourceProfile
                                    : ownerVersion === 153
                                      ? ownerMoney153SourceProfile
                                      : ownerVersion === 152
                                        ? ownerMoney152SourceProfile
                                        : ownerMoney151SourceProfile
          ).registered)) &&
        (!fees150 ||
          (['candidate', 'registered'].includes(fees150) &&
            transit149 === 'candidate' &&
            (!registered150 || fee150RegisteredSourceProfile.registered))) &&
        (!transit149 || (opening148 === true && (!registered149 || transit149SourceProfile.registered))) &&
        (!opening148 ||
          (transfers147 === true && (!registered148 || openingTransfer148SourceProfile.registered))) &&
        (!transfers147 ||
          (counts146 === 'candidate' &&
            journal145 === 'candidate' &&
            (!registered147 || businessTransfer147SourceProfile.registered))) &&
        (!counts146 ||
          (journal145 === 'candidate' && (!registered146 || periodClose146SourceProfile.registered))) &&
        (!next145 ||
          (posted144 &&
            instance &&
            candidate &&
            !registered144 &&
            ['candidate', 'registered'].includes(journal145!) &&
            (!registered145 || openingJournal145SourceProfile.registered))) &&
        (!registered145 || next145),
    );
    require(
      client instanceof pg.Client &&
        (!registered144 || (posted144 && openingPosted144SourceProfile.registered)) &&
        (!posted144 ||
          (instance &&
            candidate &&
            !registered139 &&
            !registered140 &&
            !supplier141 &&
            !registered141 &&
            !document142 &&
            !registered142 &&
            !balance143 &&
            !registered143)) &&
        (!registered143 || (balance143 && openingBalanceDetails143SourceProfile.registered)) &&
        (!balance143 ||
          (instance &&
            candidate &&
            !registered139 &&
            !registered140 &&
            !supplier141 &&
            !registered141 &&
            !document142 &&
            !registered142)) &&
        (!registered142 || document142) &&
        (!document142 ||
          (instance && candidate && !registered139 && !registered140 && !supplier141 && !registered141)) &&
        (!supplier141 || (instance && candidate && !registered139 && !registered140)) &&
        input.migrations.length ===
          (ownerVersion
            ? ownerVersion
            : fees150
              ? 150
              : transit149
                ? 149
                : opening148
                  ? 148
                  : transfers147
                    ? 147
                    : counts146
                      ? 146
                      : next145
                        ? 145
                        : posted144
                          ? 144
                          : balance143
                            ? 143
                            : document142
                              ? 142
                              : supplier141
                                ? 141
                                : registered140
                                  ? 140
                                  : candidate
                                    ? 139
                                    : 138) &&
        (!candidate ||
          (instance &&
            input.migrations.at(-1)?.version ===
              (ownerVersion === 166
                ? '20270526185000'
                : ownerVersion === 165
                  ? '20270525185000'
                  : ownerVersion === 164
                    ? '20270524185000'
                    : ownerVersion === 163
                      ? '20270523185000'
                      : ownerVersion === 162
                        ? '20270522185000'
                        : ownerVersion === 161
                          ? '20270521185000'
                          : ownerVersion === 160
                            ? '20270520185000'
                            : ownerVersion === 159
                              ? '20270519185000'
                              : ownerVersion === 158
                                ? '20270518185000'
                                : ownerVersion === 157
                                  ? '20270517185000'
                                  : ownerVersion === 156
                                    ? '20270516185000'
                                    : ownerVersion === 155
                                      ? '20270515185000'
                                      : ownerVersion === 154
                                        ? '20270514185000'
                                        : ownerVersion === 153
                                          ? '20270513185000'
                                          : ownerVersion === 152
                                            ? '20270512185000'
                                            : ownerVersion
                                              ? '20270511185000'
                                              : fees150
                                                ? '20270503185000'
                                                : transit149
                                                  ? '20270502185000'
                                                  : opening148
                                                    ? '20270429185000'
                                                    : transfers147
                                                      ? '20270419185000'
                                                      : counts146
                                                        ? '20270413185000'
                                                        : next145
                                                          ? '20270405185000'
                                                          : posted144
                                                            ? '20270401185000'
                                                            : balance143
                                                              ? '20270227185000'
                                                              : document142
                                                                ? '20270218185000'
                                                                : supplier141
                                                                  ? '20270217183000'
                                                                  : registered140
                                                                    ? '20270206183000'
                                                                    : '20270205183000') &&
            input.migrations.at(-1)?.name ===
              (ownerVersion === 166
                ? 'owner_custody_interval_history'
                : ownerVersion === 165
                  ? 'owner_custody_interval_reviews'
                  : ownerVersion === 164
                    ? 'owner_custody_fee_report'
                    : ownerVersion === 163
                      ? 'owner_reference_custody'
                      : ownerVersion === 162
                        ? 'fee_original_current'
                        : ownerVersion === 161
                          ? 'owner_funded_fees'
                          : ownerVersion === 160
                            ? 'owner_external_matching_corrections'
                            : ownerVersion === 159
                              ? 'owner_external_matching'
                              : ownerVersion === 158
                                ? 'owner_external_evidence'
                                : ownerVersion === 157
                                  ? 'owner_actual_capital_return'
                                  : ownerVersion === 156
                                    ? 'owner_money_report_coverage'
                                    : ownerVersion === 155
                                      ? 'finance_runtime_permissions'
                                      : ownerVersion === 154
                                        ? 'owner_money_runtime_permissions'
                                        : ownerVersion === 153
                                          ? 'owner_finance_export_handoff'
                                          : ownerVersion === 152
                                            ? 'existing_owner_custody_openings'
                                            : ownerVersion
                                              ? 'owner_money_workspace'
                                              : fees150
                                                ? 'money_account_fees'
                                                : transit149
                                                  ? 'transfer_report_transit_controls'
                                                  : opening148
                                                    ? 'opening_transfer_settlements'
                                                    : transfers147
                                                      ? 'business_money_transfers'
                                                      : counts146
                                                        ? 'period_close_count_workspace'
                                                        : next145
                                                          ? 'opening_journal_commands'
                                                          : posted144
                                                            ? 'opening_posted_workspace'
                                                            : balance143
                                                              ? 'opening_balance_details_workspace'
                                                              : document142
                                                                ? 'opening_document_workspace'
                                                                : supplier141
                                                                  ? 'fictional_opening_supplier_sources'
                                                                  : registered140
                                                                    ? 'opening_funds_workspace_export'
                                                                    : 'fictional_opening_funds_sources'))),
    );
    stage = 'reader';
    await verifyRecoveryBackupReader(client, input.migrations);
    return await withRecoveryBackupLease(client, input.leaseBusinessId, external, async (lease) => {
      const captured = await lease.capture(async (snapshot) => {
        const inventory =
          ownerVersion === 165 || ownerVersion === 166
            ? ownerCustodyInterval165InstanceSourceInventory
            : ownerVersion === 163 || ownerVersion === 164
              ? ownerReference163InstanceSourceInventory
              : ownerVersion === 162 || ownerVersion === 161
                ? ownerMixedFeeInstanceSourceInventory
                : ownerVersion === 160 || ownerVersion === 159
                  ? ownerExternalMatchInstanceSourceInventory
                  : ownerVersion === 158
                    ? ownerExternalEvidenceInstanceSourceInventory
                    : ownerVersion === 157
                      ? ownerActualReturnInstanceSourceInventory
                      : ownerVersion
                        ? ownerOpeningInstanceSourceInventory
                        : fees150
                          ? fee150SourceInventory
                          : opening148
                            ? openingTransfer148SourceInventory
                            : transfers147
                              ? businessTransfer147SourceInventory
                              : counts146
                                ? periodClose146SourceInventory
                                : posted144
                                  ? openingPosted144SourceInventory
                                  : balance143
                                    ? openingBalanceDetails143SourceInventory
                                    : document142
                                      ? openingDocument142SourceInventory
                                      : supplier141
                                        ? openingSupplier141SourceInventory
                                        : candidate
                                          ? openingFunds139SourceInventory
                                          : instance
                                            ? instanceSourceInventory138
                                            : operatorSourceInventory138;
        if (instance) {
          stage = 'catalog';
          require(
            inventory.length ===
              (ownerVersion === 165 || ownerVersion === 166
                ? 238
                : ownerVersion === 163 || ownerVersion === 164
                  ? 237
                  : ownerVersion === 162 ||
                      ownerVersion === 161 ||
                      ownerVersion === 160 ||
                      ownerVersion === 159
                    ? 236
                    : ownerVersion === 158
                      ? 235
                      : ownerVersion === 157
                        ? 233
                        : ownerVersion
                          ? 232
                          : fees150
                            ? 218
                            : opening148
                              ? 215
                              : transfers147
                                ? 214
                                : counts146
                                  ? 212
                                  : posted144
                                    ? 209
                                    : balance143
                                      ? 202
                                      : document142
                                        ? 198
                                        : supplier141
                                          ? 196
                                          : candidate
                                            ? 192
                                            : 189) &&
              new Set(inventory.map((source) => source.source)).size === inventory.length,
          );
          const routines = await captureRecoveryRoutineCatalog(snapshot, lease.signal),
            schema = await captureRecoverySchemaCatalog(snapshot, lease.signal);
          require(
            routines.routineCount ===
              (candidate ? catalog.routineCount : recoveryRoutineBaseline138.routineCount) &&
              routines.sha256 === (candidate ? catalog.routineSha256 : recoveryRoutineBaseline138.sha256) &&
              schema.objectCount ===
                (candidate ? catalog.schemaObjectCount : recoverySchemaBaseline138.objectCount) &&
              schema.sha256 === (candidate ? catalog.schemaSha256 : recoverySchemaBaseline138.sha256),
          );
          const tables = (
            await snapshot.query(
              "SELECT n.nspname||'.'||c.relname AS source FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN('crest','crest_private') AND c.relkind IN('r','p') ORDER BY (n.nspname||'.'||c.relname) COLLATE \"C\"",
            )
          ).rows.map((row) => row.source);
          require(
            isDeepStrictEqual(
              tables,
              inventory.map((source) => source.source),
            ),
          );
        }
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
        for (const expected of inventory) {
          stage = 'columns';
          lease.signal.throwIfAborted();
          const metadata = (
            await snapshot.query(
              `SELECT a.attname AS name,a.atttypid::text AS oid,pg_catalog.format_type(a.atttypid,a.atttypmod) AS type FROM pg_catalog.pg_attribute a JOIN pg_catalog.pg_class c ON c.oid=a.attrelid WHERE a.attrelid=$1::regclass AND c.relkind='r' AND a.attnum>0 AND NOT a.attisdropped ORDER BY a.attnum`,
              [expected.source],
            )
          ).rows;
          require(
            isDeepStrictEqual(
              metadata.map((x) => x.name).sort(),
              [...expected.columns, ...expected.excluded].sort(),
            ),
          );
          const types: Record<string, string> = {};
          for (const column of expected.columns) {
            const item = metadata.find((x) => x.name === column);
            require(
              item &&
                (instance || ['16', '20', '21', '23', '25', '1184', '2950'].includes(item.oid)) &&
                typeof item.type === 'string',
            );
            types[column] = item.type;
          }
          const keys = (
            await snapshot.query(
              `SELECT a.attname AS name FROM pg_catalog.pg_index i JOIN pg_catalog.pg_attribute a ON a.attrelid=i.indrelid AND a.attnum=ANY(i.indkey) WHERE i.indrelid=$1::regclass AND i.indisprimary ORDER BY array_position(i.indkey::smallint[],a.attnum)`,
              [expected.source],
            )
          ).rows.map((x) => x.name as string);
          require(keys.length > 0 && keys.every((key) => expected.columns.includes(key)));
          // Identifiers come only from the literal reviewed inventory and checked
          // primary-key subset; there is no caller-selected table, column or filter.
          stage = 'rows';
          const rows: Row[] = [],
            projection = expected.columns
              .map((column) => '"' + column + '"::text AS "' + column + '"')
              .join(','),
            order = keys.map((key) => '"' + key + '"').join(',');
          await snapshot.query(
            `DECLARE crest_operator_source NO SCROLL CURSOR FOR SELECT ${projection} FROM ONLY ${expected.source} ORDER BY ${order}`,
          );
          try {
            for (;;) {
              lease.signal.throwIfAborted();
              const page = (await snapshot.query('FETCH FORWARD 256 FROM crest_operator_source')).rows;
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
                  require(total <= maximum);
                }
                rows.push(Object.freeze(row));
                recordCount++;
                require(recordCount <= 100000);
              }
            }
          } finally {
            await snapshot.query('CLOSE crest_operator_source');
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
        const foreignKeys = instance
          ? await captureInstanceSourceReferences(
              snapshot,
              lease.signal,
              ownerVersion === 165 || ownerVersion === 166
                ? 'intervalReviews165'
                : ownerVersion === 163 || ownerVersion === 164
                  ? 'ownerAliases'
                  : ownerVersion === 162 || ownerVersion === 161
                    ? 'ownerMixedFees'
                    : ownerVersion === 160 || ownerVersion === 159
                      ? 'ownerExternalMatch'
                      : ownerVersion === 158
                        ? 'ownerExternalEvidence'
                        : ownerVersion === 157
                          ? 'ownerActualReturn'
                          : ownerVersion
                            ? 'ownerOpening'
                            : fees150
                              ? 'fees150'
                              : opening148
                                ? 'opening148'
                                : transfers147
                                  ? 'transfers147'
                                  : counts146
                                    ? 'counts146'
                                    : posted144
                                      ? 'posted144'
                                      : balance143
                                        ? 'balance143'
                                        : document142
                                          ? 'document142'
                                          : supplier141
                                            ? 'supplier141'
                                            : candidate,
            )
          : Object.freeze([]);
        await input.captureArtifact?.(snapshot, lease.signal);
        lease.signal.throwIfAborted();
        return Object.freeze({ sources: Object.freeze(sources), recordCount, foreignKeys });
      });
      await lease.assertHeld();
      const evidence: Capture = Object.freeze({
          profile:
            ownerVersion === 166
              ? 'crest.private-instance-source166.v1'
              : ownerVersion === 165
                ? 'crest.private-instance-source165.v1'
                : ownerVersion === 164
                  ? 'crest.private-instance-source164.v1'
                  : ownerVersion === 163
                    ? 'crest.private-instance-source163.v1'
                    : ownerVersion === 162
                      ? 'crest.private-instance-source162.v1'
                      : ownerVersion === 161
                        ? 'crest.private-instance-source161.v1'
                        : ownerVersion === 160
                          ? 'crest.private-instance-source160.v1'
                          : ownerVersion === 159
                            ? 'crest.private-instance-source159.v1'
                            : ownerVersion === 158
                              ? 'crest.private-instance-source158.v1'
                              : ownerVersion === 157
                                ? 'crest.private-instance-source157.v1'
                                : ownerVersion === 156
                                  ? 'crest.private-instance-source156.v1'
                                  : ownerVersion === 155
                                    ? 'crest.private-instance-source155.v1'
                                    : ownerVersion === 154
                                      ? 'crest.private-instance-source154.v1'
                                      : ownerVersion === 153
                                        ? 'crest.private-instance-source153.v1'
                                        : ownerVersion === 152
                                          ? 'crest.private-instance-source152.v1'
                                          : ownerVersion
                                            ? 'crest.private-instance-source151.v1'
                                            : fees150
                                              ? registered150
                                                ? 'crest.private-instance-source150.v1'
                                                : 'crest.private-fee150-instance-candidate.v1'
                                              : transit149
                                                ? registered149
                                                  ? 'crest.private-instance-source149.v1'
                                                  : 'crest.private-transit149-instance-candidate.v1'
                                                : opening148
                                                  ? registered148
                                                    ? 'crest.private-instance-source148.v1'
                                                    : 'crest.private-opening-transfer148-instance-candidate.v1'
                                                  : transfers147
                                                    ? registered147
                                                      ? 'crest.private-instance-source147.v1'
                                                      : 'crest.private-business-transfer147-instance-candidate.v1'
                                                    : counts146
                                                      ? registered146
                                                        ? 'crest.private-instance-source146.v1'
                                                        : 'crest.private-period-close146-instance-candidate.v1'
                                                      : next145
                                                        ? registered145
                                                          ? 'crest.private-instance-source145.v1'
                                                          : 'crest.private-opening-journal145-instance-candidate.v1'
                                                        : posted144
                                                          ? registered144
                                                            ? 'crest.private-instance-source144.v1'
                                                            : 'crest.private-opening-posted-instance-candidate.v1'
                                                          : registered143
                                                            ? 'crest.private-instance-source143.v1'
                                                            : balance143
                                                              ? 'crest.private-opening-balance-details-instance-candidate.v1'
                                                              : registered142
                                                                ? 'crest.private-instance-source142.v1'
                                                                : document142
                                                                  ? 'crest.private-opening-document-instance-candidate.v1'
                                                                  : registered141
                                                                    ? 'crest.private-instance-source141.v1'
                                                                    : supplier141
                                                                      ? 'crest.private-opening-supplier-instance-candidate.v1'
                                                                      : registered140
                                                                        ? 'crest.private-instance-source140.v1'
                                                                        : registered139
                                                                          ? 'crest.private-instance-source139.v1'
                                                                          : candidate
                                                                            ? 'crest.private-opening-funds-instance-candidate.v1'
                                                                            : instance
                                                                              ? 'crest.private-instance-source.v1'
                                                                              : 'crest.private-operator-source.v1',
          sourceSchemaVersion: ownerVersion
            ? ownerVersion
            : fees150
              ? 150
              : transit149
                ? 149
                : opening148
                  ? 148
                  : transfers147
                    ? 147
                    : counts146
                      ? 146
                      : next145
                        ? 145
                        : posted144
                          ? 144
                          : balance143
                            ? 143
                            : document142
                              ? 142
                              : supplier141
                                ? 141
                                : registered140
                                  ? 140
                                  : candidate
                                    ? 139
                                    : 138,
          snapshotId: captured.snapshot.id,
          snapshotAt: captured.snapshot.capturedAt,
          scope: 'instance_operator',
          ...captured.value,
          completePortableExport: false,
          completeBackup: false,
        }),
        result = Object.freeze({
          forRecoveryTools: () => evidence,
          toJSON(): never {
            throw new OperatorSourceExportError();
          },
        });
      captures.set(result, evidence);
      return result;
    });
  } catch {
    throw new OperatorSourceExportError(stage);
  } finally {
    if (client instanceof pg.Client) await client.end().catch(() => {});
  }
}

export function captureOperatorSources138(input: Input, external: AbortSignal) {
  return captureSources138(input, external, false);
}
export function captureInstanceSources138(input: Input, external: AbortSignal) {
  return captureSources138(input, external, true);
}
export function captureOpeningFunds139CandidateSources(input: Input, external: AbortSignal) {
  return captureSources138(input, external, true, true);
}
export function captureInstanceSources139(input: Input, external: AbortSignal) {
  return captureSources138(input, external, true, true, true);
}
const sourceCatalogs = {
  139: openingFunds139SourceProfile,
  140: workspaceExport140SourceProfile,
  141: openingSupplier141SourceProfile,
  142: openingDocument142SourceProfile,
  143: openingBalanceDetails143SourceProfile,
  144: openingPosted144SourceProfile,
  145: openingJournal145SourceProfile,
  146: periodClose146SourceProfile,
  147: businessTransfer147SourceProfile,
  148: openingTransfer148SourceProfile,
  149: transit149SourceProfile,
  150: fee150RegisteredSourceProfile,
  151: ownerMoney151SourceProfile,
  152: ownerMoney152SourceProfile,
  153: ownerMoney153SourceProfile,
  154: ownerMoney154SourceProfile,
  155: ownerMoney155SourceProfile,
  156: ownerMoney156SourceProfile,
  157: ownerActualReturn157SourceProfile,
  158: ownerExternalEvidence158SourceProfile,
  159: ownerExternalMatch159SourceProfile,
  160: ownerExternalMatch160SourceProfile,
  161: ownerFee161SourceProfile,
  162: feeOriginal162SourceProfile,
  163: ownerReference163SourceProfile,
  164: custodyFeeReport164SourceProfile,
  165: ownerCustodyInterval165SourceProfile,
  166: ownerCustodyHistory166SourceProfile,
  167: ownerWorkspace167SourceProfile,
  168: managedProvider168SourceProfile,
  169: managedBackup169SourceProfile,
  170: currentBusinessExport170RecoveryCatalog,
  171: currentPeriodClosing171RecoveryCatalog,
  172: currentPeriodClosing172RecoveryCatalog,
  173: currentClosingExport173RecoveryCatalog,
  174: unclassified174RecoveryCatalog,
  175: currentAccounting175RecoveryCatalog,
  176: resolutionReference176RecoveryCatalog,
  177: ownerOperations177RecoveryCatalog,
  178: operations178RecoveryCatalog,
  179: checkedReports179RecoveryCatalog,
  180: fieldService180RecoveryCatalog,
  181: reviewedBooks181RecoveryCatalog,
  182: physicalMoney182RecoveryCatalog,
  183: settlementClose183RecoveryCatalog,
  184: statementCsv184RecoveryCatalog,
} as const;
type SourceVersion = 138 | keyof typeof sourceCatalogs;
type FormatMode = 'operator' | 'registered' | 'candidate';

const heldNames: Partial<Record<SourceVersion, string>> = {
  139: 'opening-funds',
  141: 'opening-supplier',
  142: 'opening-document',
  143: 'opening-balance-details',
  144: 'opening-posted',
  145: 'opening-journal145',
  146: 'period-close146',
  147: 'business-transfer147',
  148: 'opening-transfer148',
  149: 'transit149',
  150: 'fee150',
};

// Different historical profiles describe similar files. Match both the
// captured evidence and its immutable catalog before releasing any bytes.
function exportProfiles(version: SourceVersion, mode: FormatMode) {
  if (mode === 'operator') {
    require(version === 138);
    return { source: 'crest.private-operator-source.v1', manifest: 'crest.private-operator-csv.v2' };
  }
  if (version === 138) {
    require(mode === 'registered');
    return { source: 'crest.private-instance-source.v1', manifest: 'crest.private-instance-csv.v1' };
  }
  const held = mode === 'candidate';
  const name = heldNames[version];
  if (held && name)
    return {
      source: `crest.private-${name}-instance-candidate.v1`,
      manifest: `crest.private-${name}-instance-csv-candidate.v1`,
    };
  if (held)
    require([170, 173, 174, 175, 176, 177, 178, 179, 180, 181, 182, 183, 184].includes(version) && process.env.CREST_ENV === 'test');
  else require(version !== 174);
  const suffix = held ? '-candidate' : '';
  return {
    source: `crest.private-instance-source${version}${suffix}.v1`,
    manifest: `crest.private-instance-csv${version}${suffix}.v1`,
  };
}

function formatSourceExport(capture: unknown, version: SourceVersion, mode: FormatMode = 'registered') {
  try {
    const { source, manifest } = exportProfiles(version, mode);
    const instance = mode !== 'operator',
      held = mode === 'candidate';
    // 138 predates versioned catalogs. Its canonical definition is selected
    // below. The held 150 and 170 catalogs have distinct migration identities.
    const catalog =
      version === 138
        ? undefined
        : held && version === 150
          ? fee150SourceProfile
          : held && version === 170
            ? currentBusinessExport170HeldRecoveryCatalog
            : sourceCatalogs[version];
    // Several early frozen fingerprints were taken while still candidates.
    // Registration belongs to the immutable pair of registry + version.
    if (!held && catalog) {
      const pin = recoveryCanonicalSourceProfile(version, catalog.migrationRegistrySha256);
      require(
        pin.registered &&
          pin.routines.sha256 === catalog.routineSha256 &&
          pin.schema.sha256 === catalog.schemaSha256 &&
          pin.routines.routineCount === catalog.routineCount &&
          pin.schema.objectCount === catalog.schemaObjectCount,
      );
    }
    require(capture && typeof capture === 'object');
    const data = captures.get(capture);
    require(data && data.profile === source && data.sourceSchemaVersion === version);
    const foreignKeysBySource = new Map<string, InstanceSourceForeignKey[]>();
    for (const key of data.foreignKeys) {
      const keys = foreignKeysBySource.get(key.source) ?? [];
      keys.push(key);
      foreignKeysBySource.set(key.source, keys);
    }
    const prefix = instance ? 'instance' : 'operator',
      files: Record<string, Uint8Array> = {},
      dictionary: Record<string, unknown> = {},
      escapeMap: Record<string, unknown> = {};
    let size = 0;
    for (const source of data.sources) {
      const name = source.source.replace('.', '_') + '.csv',
        escapes: { row: number; column: string }[] = [],
        lines = [source.columns.map(quote).join(',')];
      for (const [rowIndex, row] of source.rows.entries())
        lines.push(
          source.columns
            .map((column) => {
              const original = row[column];
              require(original === null || typeof original === 'string');
              if (original === null) return quote('\\N');
              let cell = original.replaceAll('\\', '\\\\');
              if (formula(cell)) {
                cell = "'" + cell;
                escapes.push({ row: rowIndex + 1, column });
              }
              return quote(cell);
            })
            .join(','),
        );
      const csv = lines.join('\r\n') + '\r\n';
      require(isDeepStrictEqual(readCurrentBusinessCsv(csv, source.columns, escapes), source.rows));
      files[name] = Buffer.from(csv);
      size += files[name].byteLength;
      require(size <= maximum);
      dictionary[name] = {
        source: source.source,
        columns: source.columns,
        excluded: source.excluded,
        types: source.types,
        primaryKey: source.primaryKey,
        records: source.rows.length,
        ...(instance ? { foreignKeys: foreignKeysBySource.get(source.source) ?? [] } : {}),
      };
      escapeMap[name] = escapes;
    }
    files[prefix + '_dictionary.json'] = Buffer.from(JSON.stringify(dictionary) + '\n');
    files[prefix + '_escape_map.json'] = Buffer.from(JSON.stringify(escapeMap) + '\n');
    files[prefix + '_reimport.sql'] = neutralReimport(data);
    files[prefix + '_manifest.json'] = Buffer.from(
      JSON.stringify({
        profile: manifest,
        sourceSchemaVersion: data.sourceSchemaVersion,
        ...(version >= 168 && catalog ? { migrationRegistrySha256: catalog.migrationRegistrySha256 } : {}),
        ...(catalog
          ? held
            ? { catalogRegistered: false, candidateMigrationSha256: catalog.migrationSha256 }
            : { catalogRegistered: true, migrationSha256: catalog.migrationSha256 }
          : {}),
        snapshotId: data.snapshotId,
        snapshotAt: data.snapshotAt,
        scope: 'instance_operator',
        ...(instance
          ? {
              sourceSet: 'instance_sources',
              reviewedColumnCoverageComplete: true,
              sourceCount: data.sources.length,
              declaredForeignKeys: {
                total: data.foreignKeys.length,
                snapshotVerified: data.foreignKeys.filter(
                  (relation) => relation.verification === 'snapshot_no_orphans',
                ).length,
                excludedColumns: data.foreignKeys.filter(
                  (relation) => relation.verification === 'excluded_column',
                ).length,
                externalSources: data.foreignKeys.filter(
                  (relation) => relation.verification === 'external_source',
                ).length,
                allIncludedAndVerified: data.foreignKeys.every(
                  (relation) => relation.verification === 'snapshot_no_orphans',
                ),
              },
              canonicalDefinition: {
                migrationRegistrySha256: catalog
                  ? catalog.migrationRegistrySha256
                  : recoveryRoutineBaseline138.migrationRegistrySha256,
                routineCount: catalog ? catalog.routineCount : recoveryRoutineBaseline138.routineCount,
                routineSha256: catalog ? catalog.routineSha256 : recoveryRoutineBaseline138.sha256,
                schemaObjectCount: catalog
                  ? catalog.schemaObjectCount
                  : recoverySchemaBaseline138.objectCount,
                schemaSha256: catalog ? catalog.schemaSha256 : recoverySchemaBaseline138.sha256,
              },
            }
          : {}),
        recordCount: data.recordCount,
        scalarFormat:
          'Exact PostgreSQL text, UTC dates/times, quoted backslash-N null, paired backslashes, only escape-map-marked spreadsheet apostrophes.',
        neutralImport:
          prefix +
          '_reimport.sql creates an isolated text schema only; it does not restore application authority.',
        referenceClosureVerified: false,
        completePortableExport: false,
        completeBackup: false,
        files: Object.entries(files).map(([name, bytes]) => ({
          name,
          byteSize: bytes.byteLength,
          sha256: hash(bytes),
        })),
      }) + '\n',
    );
    require(Object.values(files).reduce((sum, bytes) => sum + bytes.byteLength, 0) <= maximum);
    return Object.freeze(files);
  } catch {
    throw new OperatorSourceExportError('format');
  }
}
export function formatOperatorSourceExport(capture: unknown) {
  return formatSourceExport(capture, 138, 'operator');
}
export function formatInstanceSourceExport(capture: unknown) {
  return formatSourceExport(capture, 138);
}

export function formatOpeningFunds139CandidateSourceExport(capture: unknown) {
  return formatSourceExport(capture, 139, 'candidate');
}

export function formatInstanceSourceExport139(capture: unknown) {
  return formatSourceExport(capture, 139);
}

export function captureInstanceSources140(input: Input, external: AbortSignal) {
  return captureSources138(input, external, true, true, false, true);
}
export function formatInstanceSourceExport140(capture: unknown) {
  return formatSourceExport(capture, 140);
}

// Separately pinned candidate identity; never routes a registered140 export here.
export function captureOpeningSupplier141CandidateSources(input: Input, external: AbortSignal) {
  return captureSources138(input, external, true, true, false, false, true);
}
export function formatOpeningSupplier141CandidateSourceExport(capture: unknown) {
  return formatSourceExport(capture, 141, 'candidate');
}

// Registered141 has its own capture brand; candidate/older formatters refuse it.
export function captureInstanceSources141(input: Input, external: AbortSignal) {
  return captureSources138(input, external, true, true, false, false, true, true);
}
export function formatInstanceSourceExport141(capture: unknown) {
  return formatSourceExport(capture, 141);
}

// Candidate142 is separately branded; registered141 and all older formatters refuse it.
export function captureOpeningDocument142CandidateSources(input: Input, external: AbortSignal) {
  return captureSources138(input, external, true, true, false, false, false, false, true);
}
export function formatOpeningDocument142CandidateSourceExport(capture: unknown) {
  return formatSourceExport(capture, 142, 'candidate');
}

// Registered142 has a distinct brand; candidate and historical formatters refuse it.
export function captureInstanceSources142(input: Input, external: AbortSignal) {
  return captureSources138(input, external, true, true, false, false, false, false, true, true);
}
export function formatInstanceSourceExport142(capture: unknown) {
  return formatSourceExport(capture, 142);
}

// Explicit observed candidate only; old and registered formatters refuse its brand.
export function captureOpeningBalanceDetails143CandidateSources(input: Input, external: AbortSignal) {
  return captureSources138(input, external, true, true, false, false, false, false, false, false, true);
}
export function formatOpeningBalanceDetails143CandidateSourceExport(capture: unknown) {
  return formatSourceExport(capture, 143, 'candidate');
}

// Registered143 retains a separate capture/formatter brand from candidate143.
export function captureInstanceSources143(input: Input, external: AbortSignal) {
  return captureSources138(input, external, true, true, false, false, false, false, false, false, true, true);
}
export function formatInstanceSourceExport143(capture: unknown) {
  return formatSourceExport(capture, 143);
}

// Held144 has an exact catalog and a distinct nonserializable capture brand.
export function captureOpeningPosted144CandidateSources(input: Input, external: AbortSignal) {
  return captureSources138(
    input,
    external,
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    true,
  );
}
export function formatOpeningPosted144CandidateSourceExport(capture: unknown) {
  return formatSourceExport(capture, 144, 'candidate');
}

// Registered144 keeps its own capture/formatter brand; candidates cannot be relabelled.
export function captureInstanceSources144(input: Input, external: AbortSignal) {
  return captureSources138(
    input,
    external,
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    true,
    true,
  );
}
export function formatInstanceSourceExport144(capture: unknown) {
  return formatSourceExport(capture, 144);
}

// Explicit145 identities; no source144 capture can be relabelled by these APIs.
// Both use the unchanged209-column inventory and FK shape, but145 must match its
// own migration head and independently observed routine/schema catalog.
export function captureOpeningJournal145CandidateSources(input: Input, external: AbortSignal) {
  return captureSources138(
    input,
    external,
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    true,
    false,
    'candidate',
  );
}
export function formatOpeningJournal145CandidateSourceExport(capture: unknown) {
  return formatSourceExport(capture, 145, 'candidate');
}
export function captureInstanceSources145(input: Input, external: AbortSignal) {
  return captureSources138(
    input,
    external,
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    true,
    false,
    'registered',
  );
}
export function formatInstanceSourceExport145(capture: unknown) {
  return formatSourceExport(capture, 145);
}
// Exact candidate146; no normal operator command or root registration adopts it.
export function capturePeriodClose146CandidateSources(input: Input, external: AbortSignal) {
  return captureSources138(
    input,
    external,
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    true,
    false,
    'candidate',
    'candidate',
  );
}
export function formatPeriodClose146CandidateSourceExport(capture: unknown) {
  return formatSourceExport(capture, 146, 'candidate');
}

// Normal entry points remain closed until the exact146 source is registered.
export function captureInstanceSources146(input: Input, external: AbortSignal) {
  return captureSources138(
    input,
    external,
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    true,
    false,
    'candidate',
    'registered',
  );
}
export function formatInstanceSourceExport146(capture: unknown) {
  return formatSourceExport(capture, 146);
}

// Explicit held147 entry points; old146 captures cannot acquire this identity.
export function captureBusinessTransfer147CandidateSources(input: Input, external: AbortSignal) {
  return captureSources138(
    input,
    external,
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    true,
    false,
    'candidate',
    'candidate',
    true,
  );
}
export function formatBusinessTransfer147CandidateSourceExport(capture: unknown) {
  return formatSourceExport(capture, 147, 'candidate');
}

// Normal147 entry points require exact registered migration/catalog bindings.
export function captureInstanceSources147(input: Input, external: AbortSignal) {
  return captureSources138(
    input,
    external,
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    true,
    false,
    'candidate',
    'candidate',
    'registered',
  );
}
export function formatInstanceSourceExport147(capture: unknown) {
  return formatSourceExport(capture, 147);
}
// Explicit held148 entry points; no normal CLI or application source adoption.
export function captureOpeningTransfer148CandidateSources(input: Input, external: AbortSignal) {
  return captureSources138(
    input,
    external,
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    true,
    false,
    'candidate',
    'candidate',
    true,
    true,
  );
}
export function formatOpeningTransfer148CandidateSourceExport(capture: unknown) {
  return formatSourceExport(capture, 148, 'candidate');
}

// Normal148 capture and formatter require its registered exact catalog.
export function captureInstanceSources148(input: Input, external: AbortSignal) {
  return captureSources138(
    input,
    external,
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    true,
    false,
    'candidate',
    'candidate',
    true,
    'registered',
  );
}
export function formatInstanceSourceExport148(capture: unknown) {
  return formatSourceExport(capture, 148);
}

//149 reuses the explicitly reviewed148 table/column/FK vocabulary with its own catalog.
export function captureTransit149CandidateSources(input: Input, external: AbortSignal) {
  return captureSources138(
    input,
    external,
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    true,
    false,
    'candidate',
    'candidate',
    true,
    true,
    'candidate',
  );
}
export function formatTransit149CandidateSourceExport(capture: unknown) {
  return formatSourceExport(capture, 149, 'candidate');
}
export function captureInstanceSources149(input: Input, external: AbortSignal) {
  return captureSources138(
    input,
    external,
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    true,
    false,
    'candidate',
    'candidate',
    true,
    true,
    'registered',
  );
}
export function formatInstanceSourceExport149(capture: unknown) {
  return formatSourceExport(capture, 149);
}

// Candidate150 only. Normal capture/adoption remains closed.
export function captureFee150CandidateSources(input: Input, external: AbortSignal) {
  return captureSources138(
    input,
    external,
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    true,
    false,
    'candidate',
    'candidate',
    true,
    true,
    'candidate',
    'candidate',
  );
}
export function formatFee150CandidateSourceExport(capture: unknown) {
  return formatSourceExport(capture, 150, 'candidate');
}

export function captureInstanceSources150(input: Input, external: AbortSignal) {
  return captureSources138(
    input,
    external,
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    true,
    false,
    'candidate',
    'candidate',
    true,
    true,
    'candidate',
    'registered',
  );
}
export function formatInstanceSourceExport150(capture: unknown) {
  return formatSourceExport(capture, 150);
}

export function captureInstanceSources151(input: Input, external: AbortSignal) {
  return captureSources138(
    input,
    external,
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    true,
    false,
    'candidate',
    'candidate',
    true,
    true,
    'candidate',
    'registered',
    151,
  );
}
export function formatInstanceSourceExport151(capture: unknown) {
  return formatSourceExport(capture, 151);
}

export function captureInstanceSources152(input: Input, external: AbortSignal) {
  return captureSources138(
    input,
    external,
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    true,
    false,
    'candidate',
    'candidate',
    true,
    true,
    'candidate',
    'registered',
    152,
  );
}

export function formatInstanceSourceExport152(capture: unknown) {
  return formatSourceExport(capture, 152);
}

export function captureInstanceSources153(input: Input, external: AbortSignal) {
  return captureSources138(
    input,
    external,
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    true,
    false,
    'candidate',
    'candidate',
    true,
    true,
    'candidate',
    'registered',
    153,
  );
}

export function formatInstanceSourceExport153(capture: unknown) {
  return formatSourceExport(capture, 153);
}

export function captureInstanceSources154(input: Input, external: AbortSignal) {
  return captureSources138(
    input,
    external,
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    true,
    false,
    'candidate',
    'candidate',
    true,
    true,
    'candidate',
    'registered',
    154,
  );
}

export function formatInstanceSourceExport154(capture: unknown) {
  return formatSourceExport(capture, 154);
}

export function captureInstanceSources155(input: Input, external: AbortSignal) {
  return captureSources138(
    input,
    external,
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    true,
    false,
    'candidate',
    'candidate',
    true,
    true,
    'candidate',
    'registered',
    155,
  );
}

export function formatInstanceSourceExport155(capture: unknown) {
  return formatSourceExport(capture, 155);
}

export function captureInstanceSources156(input: Input, external: AbortSignal) {
  return captureSources138(
    input,
    external,
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    true,
    false,
    'candidate',
    'candidate',
    true,
    true,
    'candidate',
    'registered',
    156,
  );
}

export function captureInstanceSources157(input: Input, external: AbortSignal) {
  return captureSources138(
    input,
    external,
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    true,
    false,
    'candidate',
    'candidate',
    true,
    true,
    'candidate',
    'registered',
    157,
  );
}

export function captureInstanceSources158(input: Input, external: AbortSignal) {
  return captureSources138(
    input,
    external,
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    true,
    false,
    'candidate',
    'candidate',
    true,
    true,
    'candidate',
    'registered',
    158,
  );
}

export function captureInstanceSources159(input: Input, external: AbortSignal) {
  return captureSources138(
    input,
    external,
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    true,
    false,
    'candidate',
    'candidate',
    true,
    true,
    'candidate',
    'registered',
    159,
  );
}

export function formatInstanceSourceExport156(capture: unknown) {
  return formatSourceExport(capture, 156);
}

export function formatInstanceSourceExport157(capture: unknown) {
  return formatSourceExport(capture, 157);
}

export function formatInstanceSourceExport158(capture: unknown) {
  return formatSourceExport(capture, 158);
}

export function formatInstanceSourceExport159(capture: unknown) {
  return formatSourceExport(capture, 159);
}

export function captureInstanceSources160(input: Input, external: AbortSignal) {
  return captureSources138(
    input,
    external,
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    true,
    false,
    'candidate',
    'candidate',
    true,
    true,
    'candidate',
    'registered',
    160,
  );
}

export function formatInstanceSourceExport160(capture: unknown) {
  return formatSourceExport(capture, 160);
}

export function captureInstanceSources161(input: Input, external: AbortSignal) {
  return captureSources138(
    input,
    external,
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    true,
    false,
    'candidate',
    'candidate',
    true,
    true,
    'candidate',
    'registered',
    161,
  );
}

export function formatInstanceSourceExport161(capture: unknown) {
  return formatSourceExport(capture, 161);
}

export function captureInstanceSources162(input: Input, external: AbortSignal) {
  return captureSources138(
    input,
    external,
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    true,
    false,
    'candidate',
    'candidate',
    true,
    true,
    'candidate',
    'registered',
    162,
  );
}

export function formatInstanceSourceExport162(capture: unknown) {
  return formatSourceExport(capture, 162);
}

export function captureInstanceSources163(input: Input, external: AbortSignal) {
  return captureSources138(
    input,
    external,
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    true,
    false,
    'candidate',
    'candidate',
    true,
    true,
    'candidate',
    'registered',
    163,
  );
}

export function formatInstanceSourceExport163(capture: unknown) {
  return formatSourceExport(capture, 163);
}

export function captureInstanceSources164(input: Input, external: AbortSignal) {
  return captureSources138(
    input,
    external,
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    true,
    false,
    'candidate',
    'candidate',
    true,
    true,
    'candidate',
    'registered',
    164,
  );
}

export function formatInstanceSourceExport164(capture: unknown) {
  return formatSourceExport(capture, 164);
}

export function captureInstanceSources165(input: Input, external: AbortSignal) {
  return captureSources138(
    input,
    external,
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    true,
    false,
    'candidate',
    'candidate',
    true,
    true,
    'candidate',
    'registered',
    165,
  );
}
export function formatInstanceSourceExport165(capture: unknown) {
  return formatSourceExport(capture, 165);
}

export function captureInstanceSources166(input: Input, external: AbortSignal) {
  return captureSources138(
    input,
    external,
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    true,
    false,
    'candidate',
    'candidate',
    true,
    true,
    'candidate',
    'registered',
    166,
  );
}

export function formatInstanceSourceExport166(capture: unknown) {
  return formatSourceExport(capture, 166);
}

// Read-only staged167 capture: the manifest retains its explicit registration state.
export async function captureInstanceSources167(input: Input, signal: AbortSignal) {
  const privateCapture = await captureOwnerWorkspace167InstanceSources(
      {
        client: input.client,
        businessId: input.leaseBusinessId,
        migrations: input.migrations,
        ...(input.captureArtifact ? { captureArtifact: input.captureArtifact } : {}),
      },
      signal,
    ),
    data = privateCapture.forRecoveryTools();
  const evidence: Capture = Object.freeze({
    profile: 'crest.private-instance-source167.v1',
    sourceSchemaVersion: 167,
    snapshotId: data.snapshot.id,
    snapshotAt: data.snapshot.capturedAt,
    scope: 'instance_operator',
    sources: data.sources,
    recordCount: data.recordCount,
    foreignKeys: data.references,
    completePortableExport: false,
    completeBackup: false,
  });
  const result = Object.freeze({
    forRecoveryTools: () => evidence,
    forWorkspaceRecoveryTools: () => data,
    toJSON(): never {
      throw new OperatorSourceExportError();
    },
  });
  captures.set(result, evidence);
  workspace167Captures.set(result, Object.freeze({ businessId: input.leaseBusinessId, ...data }));
  return result;
}
export function formatInstanceSourceExport167(capture: unknown) {
  return formatSourceExport(capture, 167);
}

// Only the exact private operator capture can bind staged167 original copying.
export function verifiedOwnerWorkspace167PrivateCapture(value: unknown) {
  const capture = value && typeof value === 'object' ? workspace167Captures.get(value) : undefined;
  if (!capture) throw Error('WORKSPACE167_PRIVATE_CAPTURE_REQUIRED');
  return capture;
}

type ManagedSourceVersion = 168 | 169 | 170 | 171 | 172 | 173 | 174 | 175 | 176 | 177 | 178 | 179 | 180 | 181 | 182 | 183 | 184;

async function captureManagedInstance(
  input: Input,
  signal: AbortSignal,
  version: ManagedSourceVersion,
  mode: 'registered' | 'candidate',
) {
  const privateCapture = await captureManagedProviderInstanceSources(
    {
      client: input.client,
      businessId: input.leaseBusinessId,
      migrations: input.migrations,
      ...(input.captureArtifact ? { captureArtifact: input.captureArtifact } : {}),
    },
    signal,
    version,
    mode,
  );
  const data = privateCapture.forRecoveryTools();
  require(data.sourceSchemaVersion === version && data.registered === (mode === 'registered'));
  const evidence: Capture = Object.freeze({
    profile: exportProfiles(version, mode).source as Capture['profile'],
    sourceSchemaVersion: version,
    snapshotId: data.snapshot.id,
    snapshotAt: data.snapshot.capturedAt,
    scope: 'instance_operator',
    sources: data.sources,
    recordCount: data.recordCount,
    foreignKeys: data.references,
    completePortableExport: false,
    completeBackup: false,
  });
  const result = Object.freeze({
    forRecoveryTools: () => evidence,
    forManagedProviderRecoveryTools: () => data,
    toJSON(): never {
      throw new OperatorSourceExportError();
    },
  });
  captures.set(result, evidence);
  return result;
}
export function captureInstanceSources168(input: Input, signal: AbortSignal) {
  return captureManagedInstance(input, signal, 168, 'registered');
}
export function formatInstanceSourceExport168(capture: unknown) {
  return formatSourceExport(capture, 168, 'registered');
}
export function captureInstanceSources169(input: Input, signal: AbortSignal) {
  return captureManagedInstance(input, signal, 169, 'registered');
}
export function formatInstanceSourceExport169(capture: unknown) {
  return formatSourceExport(capture, 169, 'registered');
}
export function captureCandidateInstanceSources170(input: Input, signal: AbortSignal) {
  return captureManagedInstance(input, signal, 170, 'candidate');
}
export function formatCandidateInstanceSourceExport170(capture: unknown) {
  return formatSourceExport(capture, 170, 'candidate');
}
export function captureInstanceSources170(input: Input, signal: AbortSignal) {
  return captureManagedInstance(input, signal, 170, 'registered');
}
export function formatInstanceSourceExport170(capture: unknown) {
  return formatSourceExport(capture, 170, 'registered');
}
export function captureInstanceSources171(input: Input, signal: AbortSignal) {
  return captureManagedInstance(input, signal, 171, 'registered');
}
export function formatInstanceSourceExport171(capture: unknown) {
  return formatSourceExport(capture, 171, 'registered');
}
export function captureInstanceSources172(input: Input, signal: AbortSignal) {
  return captureManagedInstance(input, signal, 172, 'registered');
}
export function formatInstanceSourceExport172(capture: unknown) {
  return formatSourceExport(capture, 172, 'registered');
}
export function captureCandidateInstanceSources173(input: Input, signal: AbortSignal) {
  return captureManagedInstance(input, signal, 173, 'candidate');
}
export function formatCandidateInstanceSourceExport173(capture: unknown) {
  return formatSourceExport(capture, 173, 'candidate');
}
export function captureInstanceSources173(input: Input, signal: AbortSignal) {
  return captureManagedInstance(input, signal, 173, 'registered');
}
export function formatInstanceSourceExport173(capture: unknown) {
  return formatSourceExport(capture, 173, 'registered');
}
export function captureCandidateInstanceSources174(input: Input, signal: AbortSignal) {
  return captureManagedInstance(input, signal, 174, 'candidate');
}
export function formatCandidateInstanceSourceExport174(capture: unknown) {
  return formatSourceExport(capture, 174, 'candidate');
}
export function captureCandidateInstanceSources175(input: Input, signal: AbortSignal) {
  return captureManagedInstance(input, signal, 175, 'candidate');
}
export function formatCandidateInstanceSourceExport175(capture: unknown) {
  return formatSourceExport(capture, 175, 'candidate');
}
export function captureInstanceSources175(input: Input, signal: AbortSignal) {
  return captureManagedInstance(input, signal, 175, 'registered');
}
export function formatInstanceSourceExport175(capture: unknown) {
  return formatSourceExport(capture, 175, 'registered');
}
export function captureCandidateInstanceSources176(input: Input, signal: AbortSignal) {
  return captureManagedInstance(input, signal, 176, 'candidate');
}
export function formatCandidateInstanceSourceExport176(capture: unknown) {
  return formatSourceExport(capture, 176, 'candidate');
}
export function captureInstanceSources176(input: Input, signal: AbortSignal) {
  return captureManagedInstance(input, signal, 176, 'registered');
}
export function formatInstanceSourceExport176(capture: unknown) {
  return formatSourceExport(capture, 176, 'registered');
}
export function captureCandidateInstanceSources177(input: Input, signal: AbortSignal) {
  return captureManagedInstance(input, signal, 177, 'candidate');
}
export function formatCandidateInstanceSourceExport177(capture: unknown) {
  return formatSourceExport(capture, 177, 'candidate');
}
export function captureInstanceSources177(input: Input, signal: AbortSignal) {
  return captureManagedInstance(input, signal, 177, 'registered');
}
export function formatInstanceSourceExport177(capture: unknown) {
  return formatSourceExport(capture, 177, 'registered');
}
export function captureCandidateInstanceSources178(input: Input, signal: AbortSignal) {
  return captureManagedInstance(input, signal, 178, 'candidate');
}
export function formatCandidateInstanceSourceExport178(capture: unknown) {
  return formatSourceExport(capture, 178, 'candidate');
}
export function captureInstanceSources178(input: Input, signal: AbortSignal) {
  return captureManagedInstance(input, signal, 178, 'registered');
}
export function formatInstanceSourceExport178(capture: unknown) {
  return formatSourceExport(capture, 178, 'registered');
}
export function captureCandidateInstanceSources179(input: Input, signal: AbortSignal) {
  return captureManagedInstance(input, signal, 179, 'candidate');
}
export function formatCandidateInstanceSourceExport179(capture: unknown) {
  return formatSourceExport(capture, 179, 'candidate');
}
export function captureInstanceSources179(input: Input, signal: AbortSignal) {
  return captureManagedInstance(input, signal, 179, 'registered');
}
export function formatInstanceSourceExport179(capture: unknown) {
  return formatSourceExport(capture, 179, 'registered');
}
export function captureCandidateInstanceSources180(input: Input, signal: AbortSignal) {
  return captureManagedInstance(input, signal, 180, 'candidate');
}
export function formatCandidateInstanceSourceExport180(capture: unknown) {
  return formatSourceExport(capture, 180, 'candidate');
}
export function captureInstanceSources180(input: Input, signal: AbortSignal) {
  return captureManagedInstance(input, signal, 180, 'registered');
}
export function formatInstanceSourceExport180(capture: unknown) {
  return formatSourceExport(capture, 180, 'registered');
}
export function captureCandidateInstanceSources181(input: Input, signal: AbortSignal) {
  return captureManagedInstance(input, signal, 181, 'candidate');
}
export function formatCandidateInstanceSourceExport181(capture: unknown) {
  return formatSourceExport(capture, 181, 'candidate');
}
export function captureInstanceSources181(input: Input, signal: AbortSignal) {
  return captureManagedInstance(input, signal, 181, 'registered');
}
export function formatInstanceSourceExport181(capture: unknown) {
  return formatSourceExport(capture, 181, 'registered');
}
export function captureCandidateInstanceSources182(input: Input, signal: AbortSignal) {
  return captureManagedInstance(input, signal, 182, 'candidate');
}
export function formatCandidateInstanceSourceExport182(capture: unknown) {
  return formatSourceExport(capture, 182, 'candidate');
}
export function captureInstanceSources182(input: Input, signal: AbortSignal) {
  return captureManagedInstance(input, signal, 182, 'registered');
}
export function formatInstanceSourceExport182(capture: unknown) {
  return formatSourceExport(capture, 182, 'registered');
}
export function captureCandidateInstanceSources183(input: Input, signal: AbortSignal) {
  return captureManagedInstance(input, signal, 183, 'candidate');
}
export function formatCandidateInstanceSourceExport183(capture: unknown) {
  return formatSourceExport(capture, 183, 'candidate');
}
export function captureInstanceSources183(input: Input, signal: AbortSignal) {
  return captureManagedInstance(input, signal, 183, 'registered');
}
export function formatInstanceSourceExport183(capture: unknown) {
  return formatSourceExport(capture, 183, 'registered');
}
export function captureCandidateInstanceSources184(input: Input, signal: AbortSignal) {
  return captureManagedInstance(input, signal, 184, 'candidate');
}
export function formatCandidateInstanceSourceExport184(capture: unknown) {
  return formatSourceExport(capture, 184, 'candidate');
}
export function captureInstanceSources184(input: Input, signal: AbortSignal) {
  return captureManagedInstance(input, signal, 184, 'registered');
}
export function formatInstanceSourceExport184(capture: unknown) {
  return formatSourceExport(capture, 184, 'registered');
}
