import {statementCsv184Identity} from './statement-csv184-identity.ts';
import { settlementHistoryInventory } from '../bookkeeping/settlement-source-columns.ts';
import {settlementClose183Identity} from './settlement-close183-identity.ts';
import { physicalHistoryInventory } from '../bookkeeping/physical-source-columns.ts';
import { physicalMoney182Identity } from './physical-money182-identity.ts';
import { verifyRecoveryBooks181, verifyRecoveryPhysicalMoney,verifyRecoverySettlements,verifyRecoveryStatementFiles } from './recovery-reviewed-books181.ts';
import { reviewedHistoryInventory } from '../bookkeeping/book-source-columns.ts';
import { reviewedBooks181Identity } from './reviewed-books181-identity.ts';
import { verifyFieldService180 } from './recovery-field-service180.ts';
import { fieldService180Identity } from './field-service180-identity.ts';
import { checkedReports179Identity } from './checked-reports179-identity.ts';
import { isVolumeEdition } from '../export/volume-edition.ts';
import { verifyRecoveryLedger178, recoverySourceSizes178 } from './recovery-ledger178.ts';
import { operations178Identity } from './operations178-identity.ts';
import { readRecoverySourceLayout } from './recovery-source-layout.ts';
import { ownerOperations177Identity } from './owner-operations177-identity.ts';
import { ownerBusinessSourceInventory } from '../bookkeeping/owner-source-columns.ts';
import { verifyBusinessHistory } from '../bookkeeping/business-history.ts';
import { verifyUnclassifiedPayableSourceIntegrity } from '../bookkeeping/unclassified-payable-source-integrity.ts';
import { verifyCapitalRecognitionSourceIntegrity } from '../bookkeeping/capital-recognition-source-integrity.ts';
import { verifyUnclassifiedClassificationSourceIntegrity } from '../bookkeeping/unclassified-classification-source-integrity.ts';
import { verifyUnclassifiedOutflowSourceIntegrity } from '../bookkeeping/unclassified-outflow-source-integrity.ts';
import { unclassifiedBusinessSourceInventory } from '../bookkeeping/unclassified-source-columns.ts';
import {
  retainUnclassifiedSourceContext,
  unclassifiedSourceContext,
} from '../bookkeeping/unclassified-source-context.ts';
import { verifyRecoveryCurrentUnclassifiedIdentity } from './recovery-current-accounting175-identity.ts';
import { verifyCurrentClosing173RecoveryIdentity } from './recovery-current-closing173-identity.ts';
import { verifyCurrent172RecoveryIdentity } from './recovery-current172-identity.ts';
import { verifyCurrent171RecoveryIdentity } from './recovery-current171-identity.ts';
import { verifyCurrent170RecoveryIdentity } from './recovery-current170-identity.ts';
import { ownerWorkspace167BusinessSourceInventory } from '../bookkeeping/owner-workspace167-source-columns.ts';
import { verifyOwnerWorkspace167Source } from '../bookkeeping/owner-workspace167-source.ts';
import { ownerCustodyIntervalReviewBusinessSourceInventory } from '../bookkeeping/owner-custody-interval-review-source-columns.ts';
import { verifyCustodyIntervalReviewCandidateSource } from '../bookkeeping/owner-custody-interval-review-source.ts';
import { ownerExternalAliasBusinessSourceInventory } from '../bookkeeping/owner-external-alias-source-columns.ts';
import { verifyOwnerExternalAliasSource } from '../bookkeeping/owner-external-alias-source.ts';
import { verifyOwnerMixedFeeSource } from '../bookkeeping/owner-mixed-fee-source.ts';
import { ownerMixedFeeBusinessSourceInventory } from '../bookkeeping/owner-mixed-fee-source-columns.ts';
import { verifyOwnerCustodyFeeSource } from '../bookkeeping/owner-custody-fee-source.ts';
import { verifyOwnerExternalMatchCorrectionIntegrity } from '../bookkeeping/owner-external-match-correction-integrity.ts';
import { ownerExternalMatchBusinessSourceInventory } from '../bookkeeping/owner-external-match-source-columns.ts';
import { verifyOwnerExternalMatchRecoveryConsistency } from '../bookkeeping/owner-external-match-recovery-consistency.ts';
import { ownerExternalEvidenceBusinessSourceInventory } from '../bookkeeping/owner-external-evidence-source-columns.ts';
import { verifyOwnerExternalEvidenceRecoveryConsistency } from '../bookkeeping/owner-external-evidence-recovery-consistency.ts';
import { ownerActualReturnBusinessSourceInventory } from '../bookkeeping/owner-actual-return-source-columns.ts';
import { verifyOwnerActualReturnRecoveryConsistency } from '../bookkeeping/owner-actual-return-recovery-consistency.ts';
import { ownerFundingBusinessSourceInventory } from '../bookkeeping/owner-funding-source-columns.ts';
import { ownerOpeningBusinessSourceInventory } from '../bookkeeping/owner-opening-source-columns.ts';
import { verifyOwnerOpeningRecoveryConsistency } from '../bookkeeping/owner-opening-recovery-consistency.ts';
import { ownerCustodyBusinessSourceInventory } from '../bookkeeping/owner-custody-source-columns.ts';
import { verifyFeeSourceIntegrity } from '../bookkeeping/fee-source-integrity.ts';
// Read-only recovery proof using independently interpreted source rows. The
// enclosing recovery flow still requires its exact registry/catalog binding.
import { createHash } from 'node:crypto';
import { isLiveRecoveryBackupSnapshot } from './recovery-backup-lease.ts';
import type { RecoveryBackupSnapshot } from './recovery-backup-lease.ts';
import {
  currentBusinessSourceInventoryTransfers,
  currentBusinessSourceInventoryOpeningTransfers,
  currentBusinessSourceInventoryFees,
} from '../security/current-business-source-inventory.ts';
import { verifyBusinessTransferSourceIntegrity } from '../bookkeeping/business-transfer-source-integrity.ts';
import type { CurrentBusinessRows } from '../security/current-business-source.ts';
function require(value: unknown): asserts value {
  if (!value) throw Error('RECOVERY_BUSINESS_TRANSFERS_REVIEW_REQUIRED');
}
const quote = (value: string) => '"' + value.replaceAll('"', '""') + '"';
const transferTips: Readonly<Record<number, string>> = Object.freeze({
  147: '20270419185000',
  148: '20270429185000',
  149: '20270502185000',
  150: '20270503185000',
  151: '20270511185000',
  152: '20270512185000',
  153: '20270513185000',
  154: '20270514185000',
  155: '20270515185000',
  156: '20270516185000',
  157: '20270517185000',
  158: '20270518185000',
  159: '20270519185000',
  160: '20270520185000',
  161: '20270521185000',
  162: '20270522185000',
  163: '20270523185000',
  164: '20270524185000',
  165: '20270525185000',
  166: '20270526185000',
  167: '20270527185000',
  168: '20270528185100',
  169: '20270528185200',
  170: '20270528185300',
  171: '20270528185400',
  172: '20270528185500',
  173: '20270528185600',
  174: '20270529185600',
  175: '20270530185600',
  176: '20270531185600',
  177: ownerOperations177Identity.version,
  178: operations178Identity.version,
  179: checkedReports179Identity.version,
  180: fieldService180Identity.version,
  181: reviewedBooks181Identity.version,
  182: physicalMoney182Identity.version,
  183: settlementClose183Identity.version,
  184: statementCsv184Identity.version,
});

export async function hasBusinessTransferRecoverySources(
  snapshot: RecoveryBackupSnapshot,
  signal: AbortSignal,
) {
  require(isLiveRecoveryBackupSnapshot(snapshot));
  signal.throwIfAborted();
  const current170 = await verifyCurrent170RecoveryIdentity(snapshot, signal),
    current171 = await verifyCurrent171RecoveryIdentity(snapshot, signal),
    current172 = await verifyCurrent172RecoveryIdentity(snapshot, signal),
    current173 = await verifyCurrentClosing173RecoveryIdentity(snapshot, signal),
    currentUnclassified = await verifyRecoveryCurrentUnclassifiedIdentity(snapshot, signal);
  const row = (
    await snapshot.query(
      'SELECT count(*)::integer AS count,max(version) AS version FROM supabase_migrations.schema_migrations',
    )
  ).rows[0];
  require(row);
  if (!Number.isInteger(row.count) || !Object.hasOwn(transferTips, row.count)) return false;
  if (row.count >= 170) {
    const recognized =
      row.count === 170
        ? current170
        : row.count === 171
          ? current171
          : row.count === 172
            ? current172
            : row.count === 173
              ? current173
              : currentUnclassified;
    if (!recognized) return false;
  }
  require(row.version === transferTips[row.count]);
  return true;
}
export async function verifyRecoveryBusinessTransfers(
  snapshot: RecoveryBackupSnapshot,
  signal: AbortSignal,
  candidate?:
    | 'ownerCustody'
    | 'ownerFunding'
    | 'ownerOpening'
    | 'ownerActualReturn'
    | 'ownerExternalEvidence'
    | 'ownerExternalMatch'
    | 'ownerExternalMatchCorrections'
    | 'ownerCustodyFees'
    | 'ownerMixedFees'
    | 'ownerAliases'
    | 'intervalReviews165'
    | 'workspace167',
) {
  require(
    isLiveRecoveryBackupSnapshot(snapshot) && (await hasBusinessTransferRecoverySources(snapshot, signal)),
  );
  const sourceVersion = (
    await snapshot.query('SELECT count(*)::integer AS count FROM supabase_migrations.schema_migrations')
  ).rows[0]?.count;
  const exactClosing171 = await verifyCurrent171RecoveryIdentity(snapshot, signal),
    exactClosing172 = await verifyCurrent172RecoveryIdentity(snapshot, signal),
    exactClosing173 = await verifyCurrentClosing173RecoveryIdentity(snapshot, signal),
    exactUnclassified = await verifyRecoveryCurrentUnclassifiedIdentity(snapshot, signal);
  // Require the exact post-170 history and catalog before choosing any
  // predecessor view. A version bound by itself is insufficient.
  const workspaceInstalled =
    [167, 168, 169, 170].includes(sourceVersion) ||
    (sourceVersion === 171 && exactClosing171) ||
    (sourceVersion === 172 && exactClosing172) ||
    (sourceVersion === 173 && exactClosing173) ||
    ([174, 175, 176, 177, 178, 179, 180, 181, 182, 183, 184].includes(sourceVersion) && exactUnclassified);
  const ownerOperations = (sourceVersion === 177 || isVolumeEdition(sourceVersion)) && exactUnclassified;
  const intervalInstalled = workspaceInstalled || sourceVersion === 165 || sourceVersion === 166;
  const aliasesInstalled = intervalInstalled || sourceVersion === 163 || sourceVersion === 164;
  const mixedInstalled = aliasesInstalled || sourceVersion === 161 || sourceVersion === 162;
  const correctionsInstalled = mixedInstalled || sourceVersion === 160;
  const workspace = candidate === 'workspace167' || (candidate === undefined && workspaceInstalled);
  require(workspace === workspaceInstalled);
  const interval =
    workspace || candidate === 'intervalReviews165' || (candidate === undefined && intervalInstalled);
  require(!intervalInstalled || interval);
  require(
    !interval ||
      ((sourceVersion === 164 || intervalInstalled) &&
        (
          await snapshot.query(
            "SELECT to_regclass('crest.owner_custody_interval_reviews') IS NOT NULL AS present",
          )
        ).rows[0]?.present === true),
  );
  const aliases = interval || candidate === 'ownerAliases' || (candidate === undefined && aliasesInstalled);
  require(aliases === aliasesInstalled);
  const mixedFees =
      candidate === 'ownerMixedFees' ||
      (candidate === undefined && (sourceVersion === 161 || sourceVersion === 162)),
    custodyFees = candidate === 'ownerCustodyFees';
  require(!custodyFees || sourceVersion === 160);
  require(!mixedFees || correctionsInstalled);
  const typedFeeColumn =
    (
      await snapshot.query(
        "SELECT EXISTS(SELECT FROM pg_attribute WHERE attrelid=to_regclass('crest.owner_funding_splits') AND attname='money_account_fee_id' AND attnum>0 AND NOT attisdropped) AS present",
      )
    ).rows[0]?.present === true;
  require(mixedFees || aliases ? typedFeeColumn : !typedFeeColumn);
  const correctionAware = correctionsInstalled || candidate === 'ownerExternalMatchCorrections';
  require(
    correctionsInstalled ||
      [147, 148, 149, 150, 151, 152, 153, 154, 155, 156, 157, 158, 159].includes(sourceVersion),
  );
  require(!correctionAware || sourceVersion === 159 || correctionsInstalled);
  if (sourceVersion === 159 && !correctionAware) candidate = 'ownerExternalMatch';
  const matchingPresent =
    (await snapshot.query("SELECT to_regclass('crest.owner_external_match_actions') IS NOT NULL AS present"))
      .rows[0]?.present === true;
  require(
    candidate === 'ownerExternalMatch' || correctionAware
      ? (sourceVersion === 158 || sourceVersion === 159 || correctionsInstalled) && matchingPresent
      : !matchingPresent,
  );
  if (sourceVersion === 158 && candidate !== 'ownerExternalMatch') candidate = 'ownerExternalEvidence';
  if (sourceVersion === 157) candidate = 'ownerActualReturn';
  if (candidate !== 'ownerActualReturn' && [151, 152, 153, 154, 155, 156].includes(sourceVersion))
    candidate = 'ownerOpening';
  const books = (sourceVersion === 181 || sourceVersion === 182 || sourceVersion===183 || sourceVersion===184) && ownerOperations;
  const settlement=(sourceVersion===183||sourceVersion===184)&&ownerOperations;
  const physical=settlement||sourceVersion===182&&ownerOperations;
  const inventory = settlement?settlementHistoryInventory:physical
    ? physicalHistoryInventory
    : books
      ? reviewedHistoryInventory
      : ownerOperations
        ? ownerBusinessSourceInventory
        : exactUnclassified
          ? unclassifiedBusinessSourceInventory
          : workspace
            ? ownerWorkspace167BusinessSourceInventory
            : interval
              ? ownerCustodyIntervalReviewBusinessSourceInventory
              : aliases
                ? ownerExternalAliasBusinessSourceInventory
                : mixedFees
                  ? ownerMixedFeeBusinessSourceInventory
                  : candidate === 'ownerExternalMatch' || correctionAware
                    ? ownerExternalMatchBusinessSourceInventory
                    : candidate === 'ownerExternalEvidence'
                      ? ownerExternalEvidenceBusinessSourceInventory
                      : candidate === 'ownerActualReturn'
                        ? ownerActualReturnBusinessSourceInventory
                        : candidate === 'ownerOpening'
                          ? ownerOpeningBusinessSourceInventory
                          : candidate === 'ownerFunding'
                            ? ownerFundingBusinessSourceInventory
                            : candidate === 'ownerCustody'
                              ? ownerCustodyBusinessSourceInventory
                              : sourceVersion === 150
                                ? currentBusinessSourceInventoryFees
                                : sourceVersion === 148 || sourceVersion === 149
                                  ? currentBusinessSourceInventoryOpeningTransfers
                                  : currentBusinessSourceInventoryTransfers;
  const query: RecoveryBackupSnapshot['query'] = async (sql, args) => {
    require(isLiveRecoveryBackupSnapshot(snapshot));
    signal.throwIfAborted();
    const result = await snapshot.query(sql, args);
    signal.throwIfAborted();
    return result;
  };
  const state = (
    await query(
      "SELECT current_setting('transaction_isolation') AS isolation,current_setting('transaction_read_only') AS read_only,to_char(transaction_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"') AS observed_at",
    )
  ).rows[0];
  require(state?.isolation === 'repeatable read' && state.read_only === 'on');
  const businesses = (await query('SELECT id::text AS id FROM crest.businesses ORDER BY id LIMIT 10001'))
    .rows;
  require(businesses.length <= 10000);
  const metadata = await readRecoverySourceLayout(query, inventory);
  const sizes =
    isVolumeEdition(sourceVersion) && ownerOperations
      ? await recoverySourceSizes178(query, books, physical,settlement)
      : null;
  if (sizes) {
    require(sizes.size === businesses.length && businesses.every((b) => sizes.has(b.id)));
    await verifyRecoveryLedger178(query, books);
  }
  let records = 0,
    bytes = 0;
  const proofs = [];
  for (const business of businesses) {
    if (sourceVersion === 180 || sourceVersion === 181 || sourceVersion === 182 || sourceVersion===183 || sourceVersion===184)
      await verifyFieldService180(query, business.id);
    const sources: CurrentBusinessRows['sources'][number][] = [];
    let recordCount = 0;
    const expected = sizes?.get(business.id);
    // A full historical replay is additional evidence for the bounded 177
    // envelope. The independent relational checks, funding checks, inventory
    // and ordered posting fingerprints run even beyond that envelope.
    let large = expected !== undefined && expected > 100000;
    if (sizes) bytes = 0;
    for (const descriptor of inventory) {
      if (large) break;
      const meta = metadata.get(descriptor.source)!;
      const projection = descriptor.columns
        .map(
          (name) =>
            (meta.types[name] === 'timestamp with time zone'
              ? 'to_char(' + quote(name) + ' AT TIME ZONE \'UTC\',\'YYYY-MM-DD"T"HH24:MI:SS.US"Z"\')'
              : quote(name) + '::text') +
            ' AS ' +
            quote(name),
        )
        .join(',');
      const relation = descriptor.source.split('.').map(quote).join('.'),
        businessColumn = descriptor.source === 'crest.businesses' ? 'id' : 'business_id',
        order = meta.primaryKey.map((key) => quote(key) + '::text COLLATE "C"').join(',');
      const rows: Record<string, string | null>[] = [];
      await query(
        'DECLARE crest_transfer_recovery NO SCROLL CURSOR FOR SELECT ' +
          projection +
          ' FROM ONLY ' +
          relation +
          ' WHERE ' +
          quote(businessColumn) +
          '=$1::uuid ORDER BY ' +
          order,
        [business.id],
      );
      try {
        for (;;) {
          const page = (await query('FETCH FORWARD 256 FROM crest_transfer_recovery')).rows;
          if (!page.length) break;
          for (const row of page) {
            require(
              Object.keys(row).length === descriptor.columns.length &&
                descriptor.columns.every((name) => row[name] === null || typeof row[name] === 'string'),
            );
            records++;
            recordCount++;
            bytes += Buffer.byteLength(JSON.stringify(row));
            if (sizes && bytes > 33554432) {
              large = true;
              break;
            }
            require((sizes ? recordCount : records) <= 100000 && bytes <= 33554432);
            rows.push(row as Record<string, string | null>);
          }
          if (large || page.length < 256) break;
        }
      } finally {
        await query('CLOSE crest_transfer_recovery');
      }
      sources.push({
        source: descriptor.source,
        columns: descriptor.columns,
        types: meta.types,
        primaryKey: meta.primaryKey,
        rows,
      });
    }
    if (large) {
      require(expected !== undefined && expected >= recordCount);
      if (books) await verifyRecoveryBooks181(query, business.id);
      const physicalRegister = physical ? await verifyRecoveryPhysicalMoney(query, business.id) : null;
      if(settlement&&sourceVersion===184)await verifyRecoveryStatementFiles(query,business.id);
      const settlements=settlement?await verifyRecoverySettlements(query,business.id):null;
      records += expected - recordCount;
      proofs.push(
        Object.freeze({
          businessId: business.id,
          profile: 'crest.relational-ledger-recovery.v1' as const,
          records: expected,
          inlineHistoryReplay: false as const,
          ...(settlements?{settlements}:{}),
          ...(physicalRegister ? { physical: physicalRegister } : {}),
        }),
      );
      continue;
    }
    if (sizes) require(recordCount === expected);
    const capture: CurrentBusinessRows = {
      schemaVersion: 1,
      profile: settlement?'crest.settlement-close-business.v1':physical
        ? 'crest.physical-money-business.v1'
        : books
          ? 'crest.reviewed-books-business.v1'
          : ownerOperations
            ? 'crest.owner-operations-business.v1'
            : exactUnclassified
              ? 'crest.unclassified-business-candidate.v1'
              : workspace
                ? 'crest.current-business-rows.v25'
                : interval
                  ? intervalInstalled
                    ? 'crest.current-business-rows.v21'
                    : 'crest.owner-custody-interval-review-business-candidate.v1'
                  : aliases
                    ? 'crest.current-business-rows.v20'
                    : mixedFees
                      ? sourceVersion === 161 || sourceVersion === 162
                        ? 'crest.current-business-rows.v19'
                        : 'crest.owner-mixed-fee-business-candidate.v1'
                      : custodyFees
                        ? 'crest.owner-custody-fee-business-candidate.v1'
                        : sourceVersion === 160
                          ? 'crest.current-business-rows.v18'
                          : candidate === 'ownerExternalMatch' || correctionAware
                            ? 'crest.owner-external-match-business-candidate.v1'
                            : candidate === 'ownerExternalEvidence'
                              ? 'crest.owner-external-evidence-business-candidate.v1'
                              : candidate === 'ownerActualReturn'
                                ? 'crest.owner-actual-return-business-candidate.v1'
                                : candidate === 'ownerOpening'
                                  ? 'crest.owner-opening-business-candidate.v1'
                                  : candidate === 'ownerFunding'
                                    ? 'crest.owner-funding-business-candidate.v1'
                                    : candidate === 'ownerCustody'
                                      ? 'crest.owner-custody-business-candidate.v1'
                                      : sourceVersion === 150
                                        ? 'crest.current-business-rows.v10'
                                        : sourceVersion === 148 || sourceVersion === 149
                                          ? 'crest.current-business-rows.v9'
                                          : 'crest.current-business-rows.v8',
      businessId: business.id as string,
      snapshotToken: createHash('sha256')
        .update(JSON.stringify([snapshot.id, business.id]))
        .digest('hex'),
      observedAt: state.observed_at as string,
      sources,
      recordCount,
      completePortableExport: false,
      completeBackup: false,
    };
    if (ownerOperations) {
      const { proof } = await verifyBusinessHistory(capture, () => {
        signal.throwIfAborted();
        require(isLiveRecoveryBackupSnapshot(snapshot));
      });
      const { prior, ...closing } = proof.closing;
      proofs.push({
        businessId: business.id,
        ...prior,
        closing,
        unclassifiedOutflows: proof.originals,
        unclassifiedClassifications: proof.classifications,
        unclassifiedPayables: proof.payables,
        capitalRecognition: proof.capital,
        eventClosure: proof.eventClosure,
        clearing: proof.clearing,
        ownerReviews: proof.reviews,
        ...(proof.settlements?{settlements:proof.settlements}:{}),
        ...(proof.physical ? { physical: proof.physical } : {}),
      });
      continue;
    }
    const qualifiedCapture = exactUnclassified
      ? retainUnclassifiedSourceContext(capture, ownerWorkspace167BusinessSourceInventory)
      : capture;
    const unclassifiedOutflows = exactUnclassified
      ? verifyUnclassifiedOutflowSourceIntegrity(unclassifiedSourceContext(qualifiedCapture)!)
      : undefined;
    const unclassifiedClassifications = exactUnclassified
      ? verifyUnclassifiedClassificationSourceIntegrity(unclassifiedSourceContext(qualifiedCapture)!)
      : undefined;
    const unclassifiedPayables = exactUnclassified
      ? verifyUnclassifiedPayableSourceIntegrity(unclassifiedSourceContext(qualifiedCapture)!)
      : undefined;
    const capitalRecognition = exactUnclassified
      ? verifyCapitalRecognitionSourceIntegrity(unclassifiedSourceContext(qualifiedCapture)!)
      : undefined;
    proofs.push({
      businessId: business.id,
      ...(unclassifiedOutflows ? { unclassifiedOutflows } : {}),
      ...(unclassifiedClassifications ? { unclassifiedClassifications } : {}),
      ...(unclassifiedPayables ? { unclassifiedPayables } : {}),
      ...(capitalRecognition ? { capitalRecognition } : {}),
      ...(workspace
        ? verifyOwnerWorkspace167Source(qualifiedCapture)
        : interval
          ? verifyCustodyIntervalReviewCandidateSource(capture)
          : aliases
            ? verifyOwnerExternalAliasSource(capture)
            : mixedFees
              ? verifyOwnerMixedFeeSource(capture)
              : custodyFees
                ? verifyOwnerCustodyFeeSource(capture)
                : candidate === 'ownerExternalMatch' || correctionAware
                  ? correctionAware
                    ? verifyOwnerExternalMatchCorrectionIntegrity(capture)
                    : verifyOwnerExternalMatchRecoveryConsistency(capture)
                  : candidate === 'ownerExternalEvidence'
                    ? verifyOwnerExternalEvidenceRecoveryConsistency(capture)
                    : candidate === 'ownerActualReturn'
                      ? verifyOwnerActualReturnRecoveryConsistency(capture)
                      : candidate === 'ownerOpening'
                        ? verifyOwnerOpeningRecoveryConsistency(capture)
                        : sourceVersion === 150
                          ? verifyFeeSourceIntegrity(capture)
                          : verifyBusinessTransferSourceIntegrity(capture)),
    });
  }
  require(records <= 50000000);
  return Object.freeze({
    businesses: proofs.length,
    records,
    proofs: Object.freeze(proofs),
    completeBackup: false as const,
  });
}
