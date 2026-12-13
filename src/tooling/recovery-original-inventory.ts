import { servicePhotoSource } from '../operations/service-photo-source.ts';
import { isVolumeEdition } from '../export/volume-edition.ts';
import { verifyRecoveryCurrentUnclassifiedIdentity } from './recovery-current-accounting175-identity.ts';
import { verifyCurrentClosing173RecoveryIdentity } from './recovery-current-closing173-identity.ts';
import { verifyCurrent172RecoveryIdentity } from './recovery-current172-identity.ts';
import { verifyCurrent171RecoveryIdentity } from './recovery-current171-identity.ts';
import { verifyCurrent170RecoveryIdentity } from './recovery-current170-identity.ts';
// Private snapshot inventory for recovery tools. Published bytes and unresolved
// staging reservations are distinct. No object existence or coverage is inferred.
import { isDeepStrictEqual } from 'node:util';
import { isLiveRecoveryBackupSnapshot } from './recovery-backup-lease.ts';
import type { RecoveryBackupSnapshot } from './recovery-backup-lease.ts';
import {
  parseReceiptRecord,
  parseReceiptReservation,
  parseReceiptCandidate,
} from '../bookkeeping/expenses/receipt-contract.ts';
import { collectOpeningDocumentOriginalInventory } from './opening-document-original-inventory.ts';

type Domain = 'expense_receipt' | 'supplier_document' | 'condition_photo';
export type RecoveryOriginalObject = Readonly<{
  domain: Domain;
  businessId: string;
  attachmentId: string;
  sourceTable: string;
  sourceIdentity: string;
  variant: 'original' | 'preview';
  key: string;
  byteSize: number;
  sha256: string;
  contentType: string;
  validationVersion: string;
}>;
type Staging = Readonly<{
  domain: Domain;
  businessId: string;
  attachmentId: string;
  key: string;
  declaredType: string;
  declaredByteSize: number;
  publication: 'pending' | 'published';
  bytesVerified: false;
}>;
export class RecoveryOriginalInventoryError extends Error {
  constructor() {
    super('RECOVERY_ORIGINAL_INVENTORY_REVIEW_REQUIRED');
    this.name = 'RecoveryOriginalInventoryError';
  }
}
function require(value: unknown): asserts value {
  if (!value) throw new RecoveryOriginalInventoryError();
}
const uuid = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(value);
const size = (value: unknown, maximum = 26214400): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0 && value <= maximum;
const media = ['image/jpeg', 'image/png', 'image/heic', 'application/pdf'];

export async function captureRecoveryOriginalInventory(
  snapshot: RecoveryBackupSnapshot,
  signal: AbortSignal,
  candidate?: 'ownerCustody' | 'ownerFunding' | 'ownerOpening' | 'ownerMoney' | 'periodClosing168',
) {
  try {
    require(isLiveRecoveryBackupSnapshot(snapshot));
    const objects: RecoveryOriginalObject[] = [],
      staging: Staging[] = [],
      seen = new Set<string>();
    let records = 0,
      bytes = 0;
    const query: RecoveryBackupSnapshot['query'] = async (sql, values) => {
      require(isLiveRecoveryBackupSnapshot(snapshot));
      signal.throwIfAborted();
      const result = await snapshot.query(sql, values);
      signal.throwIfAborted();
      return result;
    };
    await verifyCurrent170RecoveryIdentity(snapshot, signal);
    const exactClosing171 = await verifyCurrent171RecoveryIdentity(snapshot, signal),
      exactClosing172 = await verifyCurrent172RecoveryIdentity(snapshot, signal),
      exactClosing173 = await verifyCurrentClosing173RecoveryIdentity(snapshot, signal),
      exactUnclassified = await verifyRecoveryCurrentUnclassifiedIdentity(snapshot, signal);
    await query('SET LOCAL search_path=pg_catalog');
    await query("SET LOCAL timezone='UTC'");
    const version = (
      await query('SELECT count(*)::integer AS count FROM supabase_migrations.schema_migrations')
    ).rows[0]?.count;
    if (version === 167) {
      const closing =
        (await query("SELECT to_regclass('crest.accounting_period_closes') IS NOT NULL AS present")).rows[0]
          ?.present === true;
      if (closing) {
        require(candidate === undefined || candidate === 'periodClosing168');
        candidate = 'periodClosing168';
      } else require(candidate !== 'periodClosing168');
    }
    require(
      candidate === undefined ||
        candidate === 'periodClosing168' ||
        candidate === 'ownerCustody' ||
        candidate === 'ownerFunding' ||
        candidate === 'ownerOpening' ||
        candidate === 'ownerMoney',
    );
    require(
      candidate === undefined || (candidate === 'periodClosing168' ? version === 167 : version === 150),
    );
    require(
      (candidate !== undefined && version === 150) ||
        version === 138 ||
        version === 139 ||
        version === 140 ||
        version === 141 ||
        version === 142 ||
        version === 143 ||
        version === 144 ||
        version === 145 ||
        version === 146 ||
        version === 147 ||
        version === 148 ||
        version === 149 ||
        version === 150 ||
        version === 151 ||
        version === 152 ||
        version === 153 ||
        version === 154 ||
        version === 155 ||
        version === 156 ||
        version === 157 ||
        version === 158 ||
        version === 159 ||
        version === 160 ||
        version === 161 ||
        version === 162 ||
        version === 163 ||
        version === 164 ||
        version === 165 ||
        version === 166 ||
        version === 167 ||
        version === 168 ||
        version === 169 ||
        version === 170 ||
        (version === 171 && exactClosing171) ||
        (version === 172 && exactClosing172) ||
        (version === 173 && exactClosing173) ||
        ([174, 175, 176, 177, 178, 179, 180, 181, 182, 183, 184].includes(version) && exactUnclassified),
    );
    if (version === 167) {
      const last = (
        await query(
          'SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 1',
        )
      ).rows[0];
      require(last?.version === '20270527185000' && last.name === 'owner_workspace');
    }
    if (version === 166) {
      const last = (
        await query(
          'SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 1',
        )
      ).rows[0];
      require(last?.version === '20270526185000' && last.name === 'owner_custody_interval_history');
    }
    if (version === 165) {
      const last = (
        await query(
          'SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 1',
        )
      ).rows[0];
      require(last?.version === '20270525185000' && last.name === 'owner_custody_interval_reviews');
    }
    if (version === 164) {
      const last = (
        await query(
          'SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 1',
        )
      ).rows[0];
      require(last?.version === '20270524185000' && last.name === 'owner_custody_fee_report');
    }
    if (version === 163) {
      const last = (
        await query(
          'SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 1',
        )
      ).rows[0];
      require(last?.version === '20270523185000' && last.name === 'owner_reference_custody');
    }
    if (version === 162) {
      const last = (
        await query(
          'SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 1',
        )
      ).rows[0];
      require(last?.version === '20270522185000' && last.name === 'fee_original_current');
    }
    if (version === 161) {
      const last = (
        await query(
          'SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 1',
        )
      ).rows[0];
      require(last?.version === '20270521185000' && last.name === 'owner_funded_fees');
    }
    if (version === 160) {
      const last = (
        await query(
          'SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 1',
        )
      ).rows[0];
      require(last?.version === '20270520185000' && last.name === 'owner_external_matching_corrections');
    }
    if (version === 159) {
      const last = (
        await query(
          'SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 1',
        )
      ).rows[0];
      require(last?.version === '20270519185000' && last.name === 'owner_external_matching');
    }
    if (version === 158) {
      const last = (
        await query(
          'SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 1',
        )
      ).rows[0];
      require(last?.version === '20270518185000' && last.name === 'owner_external_evidence');
    }
    if (version === 157) {
      const last = (
        await query(
          'SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 1',
        )
      ).rows[0];
      require(last?.version === '20270517185000' && last.name === 'owner_actual_capital_return');
    }
    if (version === 156) {
      const last = (
        await query(
          'SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 1',
        )
      ).rows[0];
      require(last?.version === '20270516185000' && last.name === 'owner_money_report_coverage');
    }
    if (version === 155) {
      const last = (
        await query(
          'SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 1',
        )
      ).rows[0];
      require(last?.version === '20270515185000' && last.name === 'finance_runtime_permissions');
    }
    if (version === 154) {
      const last = (
        await query(
          'SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 1',
        )
      ).rows[0];
      require(last?.version === '20270514185000' && last.name === 'owner_money_runtime_permissions');
    }
    if (version === 153) {
      const last = (
        await query(
          'SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 1',
        )
      ).rows[0];
      require(last?.version === '20270513185000' && last.name === 'owner_finance_export_handoff');
    }
    if (version === 152) {
      const last = (
        await query(
          'SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 1',
        )
      ).rows[0];
      require(last?.version === '20270512185000' && last.name === 'existing_owner_custody_openings');
    }
    if (version === 151) {
      const last = (
        await query(
          'SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 1',
        )
      ).rows[0];
      require(last?.version === '20270511185000' && last.name === 'owner_money_workspace');
    }
    if (version === 150) {
      const last = (
        await query(
          'SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 1',
        )
      ).rows[0];
      require(last?.version === '20270503185000' && last.name === 'money_account_fees');
    }
    if (version === 149) {
      const last = (
        await query(
          'SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 1',
        )
      ).rows[0];
      require(last?.version === '20270502185000' && last.name === 'transfer_report_transit_controls');
    }
    if (version === 148) {
      const last = (
        await query(
          'SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 1',
        )
      ).rows[0];
      require(last?.version === '20270429185000' && last.name === 'opening_transfer_settlements');
    }
    if (version === 147) {
      const last = (
        await query(
          'SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 1',
        )
      ).rows[0];
      require(last?.version === '20270419185000' && last.name === 'business_money_transfers');
    }
    if (version === 146) {
      const last = (
        await query(
          'SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 1',
        )
      ).rows[0];
      require(last?.version === '20270413185000' && last.name === 'period_close_count_workspace');
    }
    if (version === 145) {
      const last = (
        await query(
          'SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 1',
        )
      ).rows[0];
      require(last?.version === '20270405185000' && last.name === 'opening_journal_commands');
    }
    if (version === 144) {
      const last = (
        await query(
          'SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 1',
        )
      ).rows[0];
      require(last?.version === '20270401185000' && last.name === 'opening_posted_workspace');
    }
    if (version === 143) {
      const last = (
        await query(
          'SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 1',
        )
      ).rows[0];
      require(last?.version === '20270227185000' && last.name === 'opening_balance_details_workspace');
    }
    if (version === 142) {
      const last = (
        await query(
          'SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 1',
        )
      ).rows[0];
      require(last?.version === '20270218185000' && last.name === 'opening_document_workspace');
    }
    if (version === 141) {
      const last = (
        await query(
          'SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 1',
        )
      ).rows[0];
      require(last?.version === '20270217183000' && last.name === 'fictional_opening_supplier_sources');
    }
    if (version === 140) {
      const last = (
        await query(
          'SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 1',
        )
      ).rows[0];
      require(last?.version === '20270206183000' && last.name === 'opening_funds_workspace_export');
    }
    if (version === 139) {
      const last = (
        await query(
          'SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 1',
        )
      ).rows[0];
      require(last?.version === '20270205183000' && last.name === 'fictional_opening_funds_sources');
    }
    async function pages(sql: string, consume: (row: Record<string, unknown>) => void) {
      await query('DECLARE crest_recovery_originals NO SCROLL CURSOR FOR ' + sql);
      try {
        for (;;) {
          const page = (await query('FETCH FORWARD 100 FROM crest_recovery_originals')).rows;
          if (!page.length) break;
          for (const row of page) {
            records++;
            bytes += Buffer.byteLength(JSON.stringify(row));
            require(records <= 100000 && bytes <= (isVolumeEdition(version) ? 128 : 32) * 1024 * 1024);
            consume(row);
          }
        }
      } finally {
        await query('CLOSE crest_recovery_originals');
      }
    }
    function add(object: RecoveryOriginalObject) {
      require(
        uuid(object.businessId) &&
          uuid(object.attachmentId) &&
          size(object.byteSize, object.variant === 'preview' ? 8388608 : 26214400) &&
          /^[a-f0-9]{64}$/.test(object.sha256) &&
          media.includes(object.contentType) &&
          typeof object.validationVersion === 'string' &&
          object.validationVersion.length <= 256,
      );
      require(
        new RegExp(
          `^${object.variant === 'original' ? 'originals' : 'previews'}/${object.businessId}/[a-f0-9-]{36}$`,
        ).test(object.key),
      );
      const identity = object.domain + ':' + object.key;
      require(!seen.has(identity));
      seen.add(identity);
      objects.push(Object.freeze(object));
      require(objects.length <= 100000);
    }
    function staged(
      domain: Domain,
      businessId: string,
      attachmentId: string,
      dispatchId: string,
      declaredType: string,
      declaredByteSize: number,
      published: boolean,
    ) {
      require(
        uuid(businessId) &&
          uuid(attachmentId) &&
          uuid(dispatchId) &&
          media.includes(declaredType) &&
          size(declaredByteSize),
      );
      staging.push(
        Object.freeze({
          domain,
          businessId,
          attachmentId,
          key: `staging/${businessId}/${attachmentId}/${dispatchId}`,
          declaredType,
          declaredByteSize,
          publication: published ? 'published' : 'pending',
          bytesVerified: false,
        }),
      );
      require(staging.length <= 100000);
    }
    const receipts = new Map<string, ReturnType<typeof parseReceiptRecord>>();
    await pages(
      `SELECT business_id::text,receipt_id::text,revision::text,operation_id::text,actor_id::text,to_char(recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS recorded_at,reservation,candidate FROM crest.expense_receipt_revisions ORDER BY business_id,receipt_id,revision`,
      (row) => {
        require(uuid(row.business_id) && uuid(row.receipt_id));
        const receipt = parseReceiptRecord(
            {
              receiptVersion: row.revision,
              operationId: row.operation_id,
              actorId: row.actor_id,
              recordedAt: row.recorded_at,
              reservation: row.reservation,
              candidate: row.candidate,
            },
            row.business_id,
            row.receipt_id,
          ),
          identity = row.business_id + ':' + row.receipt_id,
          prior = receipts.get(identity);
        require(
          Number(receipt.receiptVersion) === Number(prior?.receiptVersion ?? '0') + 1 &&
            (!prior || isDeepStrictEqual(prior.reservation, receipt.reservation)),
        );
        receipts.set(identity, receipt);
        const candidate = receipt.candidate;
        if (candidate)
          for (const variant of ['original', 'preview'] as const)
            add({
              domain: 'expense_receipt',
              businessId: row.business_id,
              attachmentId: row.receipt_id,
              sourceTable: 'crest.expense_receipt_revisions',
              sourceIdentity: row.receipt_id + ':' + receipt.receiptVersion,
              variant,
              ...candidate[variant],
              contentType: variant === 'original' ? receipt.reservation.declaredType : 'image/jpeg',
              validationVersion: candidate.validationVersion,
            });
      },
    );
    for (const receipt of receipts.values()) {
      const r = receipt.reservation;
      staged(
        'expense_receipt',
        r.businessId,
        r.receiptId,
        r.dispatchId,
        r.declaredType,
        r.byteSize,
        receipt.candidate !== null,
      );
    }
    require(
      (
        await query(
          'SELECT EXISTS(SELECT 1 FROM crest.supplier_bill_originals o LEFT JOIN crest.supplier_bill_original_intents i ON i.business_id=o.business_id AND i.id=o.id WHERE i.id IS NULL) AS orphan',
        )
      ).rows[0]?.orphan === false,
    );
    await pages(
      "SELECT to_jsonb(i)||jsonb_build_object('bill_revision',i.bill_revision::text) AS intent,CASE WHEN o.id IS NULL THEN NULL ELSE to_jsonb(o)||jsonb_build_object('bill_revision',o.bill_revision::text) END AS original FROM crest.supplier_bill_original_intents i LEFT JOIN crest.supplier_bill_originals o ON o.business_id=i.business_id AND o.id=i.id ORDER BY i.business_id,i.id",
      (row) => {
        const i = row.intent as Record<string, unknown>,
          o = row.original as Record<string, unknown> | null;
        require(
          i &&
            uuid(i.business_id) &&
            uuid(i.id) &&
            uuid(i.dispatch_id) &&
            typeof i.bill_revision === 'string' &&
            /^[1-9][0-9]*$/.test(i.bill_revision),
        );
        const r = parseReceiptReservation({
          businessId: i.business_id,
          receiptId: i.id,
          expenseId: i.bill_id,
          expenseRevision: String(i.bill_revision),
          recoveryEpoch: i.recovery_epoch,
          declaredType: i.media_type,
          byteSize: i.byte_size,
          dispatchId: i.dispatch_id,
          stagingKey: `staging/${i.business_id}/${i.id}/${i.dispatch_id}`,
          originalKey: `originals/${i.business_id}/${i.id}`,
          previewKey: `previews/${i.business_id}/${i.id}`,
        });
        staged(
          'supplier_document',
          r.businessId,
          r.receiptId,
          r.dispatchId,
          r.declaredType,
          r.byteSize,
          o !== null,
        );
        if (o) {
          const c = parseReceiptCandidate(o.candidate, r);
          require(
            o.bill_id === i.bill_id &&
              o.bill_revision === i.bill_revision &&
              o.document_reference === i.document_reference &&
              o.object_key === c.original.key &&
              o.file_sha256 === c.original.sha256 &&
              o.byte_size === c.original.byteSize &&
              o.media_type === c.source.detectedType,
          );
          for (const variant of ['original', 'preview'] as const)
            add({
              domain: 'supplier_document',
              businessId: r.businessId,
              attachmentId: r.receiptId,
              sourceTable: 'crest.supplier_bill_originals',
              sourceIdentity: r.receiptId,
              variant,
              ...c[variant],
              contentType: variant === 'original' ? r.declaredType : 'image/jpeg',
              validationVersion: c.validationVersion,
            });
        }
      },
    );
    require(
      (
        await query(
          'SELECT EXISTS(SELECT 1 FROM crest.custody_photo_originals o LEFT JOIN crest.custody_photo_attempts a ON a.business_id=o.business_id AND a.id=o.photo_id WHERE a.id IS NULL) AS orphan',
        )
      ).rows[0]?.orphan === false,
    );
    await pages(
      'SELECT to_jsonb(a) AS attempt,to_jsonb(o) AS original FROM crest.custody_photo_attempts a LEFT JOIN crest.custody_photo_originals o ON o.business_id=a.business_id AND o.photo_id=a.id ORDER BY a.business_id,a.id',
      (row) => {
        const a = row.attempt as Record<string, unknown>,
          o = row.original as Record<string, unknown> | null;
        require(
          a &&
            uuid(a.business_id) &&
            uuid(a.id) &&
            uuid(a.dispatch_id) &&
            typeof a.declared_type === 'string' &&
            size(a.byte_size),
        );
        staged(
          'condition_photo',
          a.business_id,
          a.id,
          a.dispatch_id,
          a.declared_type,
          a.byte_size,
          o !== null,
        );
        if (o) {
          require(
            o.business_id === a.business_id &&
              o.photo_id === a.id &&
              o.byte_size === a.byte_size &&
              o.detected_type === a.declared_type &&
              typeof o.validation_version === 'string' &&
              typeof o.sha256 === 'string' &&
              typeof o.preview_sha256 === 'string' &&
              size(o.preview_byte_size, 8388608),
          );
          for (const variant of ['original', 'preview'] as const)
            add({
              domain: 'condition_photo',
              businessId: a.business_id,
              attachmentId: a.id,
              sourceTable: 'crest.custody_photo_originals',
              sourceIdentity: a.id,
              variant,
              key: `${variant === 'original' ? 'originals' : 'previews'}/${a.business_id}/${a.dispatch_id}`,
              byteSize: variant === 'original' ? a.byte_size : o.preview_byte_size,
              sha256: variant === 'original' ? o.sha256 : o.preview_sha256,
              contentType: variant === 'original' ? a.declared_type : 'image/jpeg',
              validationVersion: o.validation_version,
            });
        }
      },
    );
    if (version === 180 || version === 181 || version === 182 || version === 183 || version === 184) {
      require(
        (
          await query(`SELECT EXISTS(
   SELECT FROM crest.service_photo_originals o WHERE NOT EXISTS(
    SELECT FROM crest.service_photo_attempts a WHERE (a.business_id,a.id)=(o.business_id,o.photo_id))
   UNION ALL SELECT FROM crest.service_photo_revisions r WHERE NOT EXISTS(
    SELECT FROM crest.service_photo_attempts a WHERE (a.business_id,a.id)=(r.business_id,r.photo_id))
  ) AS orphan`)
        ).rows[0]?.orphan === false,
      );
      await pages(
        `SELECT to_jsonb(a) AS attempt,to_jsonb(o) AS original,
    (SELECT jsonb_agg(to_jsonb(r) ORDER BY r.revision) FROM crest.service_photo_revisions r
     WHERE (r.business_id,r.photo_id)=(a.business_id,a.id)) AS history
    FROM crest.service_photo_attempts a LEFT JOIN crest.service_photo_originals o
    ON (o.business_id,o.photo_id)=(a.business_id,a.id) ORDER BY a.business_id,a.id`,
        (row) => {
          const attempt = row.attempt as Record<string, unknown>;
          require(uuid(attempt?.business_id) && Array.isArray(row.history));
          const businessId = attempt.business_id;
          const photo = servicePhotoSource(
            businessId,
            attempt,
            row.original as Record<string, unknown> | null,
            row.history,
          );
          const { original, id, dispatchId, contentType, byteSize } = photo;
          staged('condition_photo', businessId, id, dispatchId, contentType, byteSize, original !== null);
          if (original)
            for (const variant of ['original', 'preview'] as const) {
              add({
                domain: 'condition_photo',
                businessId,
                attachmentId: id,
                sourceTable: 'crest.service_photo_originals',
                sourceIdentity: id,
                variant,
                key:
                  (variant === 'original' ? 'originals' : 'previews') + '/' + businessId + '/' + dispatchId,
                byteSize: variant === 'original' ? byteSize : original.preview_byte_size,
                sha256: variant === 'original' ? original.sha256 : original.preview_sha256,
                contentType: variant === 'original' ? contentType : 'image/jpeg',
                validationVersion: original.validation_version,
              });
            }
        },
      );
    }
    if (
      version === 165 ||
      version === 166 ||
      version === 167 ||
      version === 168 ||
      version === 169 ||
      version === 170 ||
      (version === 171 && exactClosing171) ||
      (version === 172 && exactClosing172) ||
      (version === 173 && exactClosing173) ||
      ([174, 175, 176, 177, 178, 179, 180, 181, 182, 183, 184].includes(version) && exactUnclassified) ||
      version === 164 ||
      version === 163 ||
      version === 162 ||
      version === 161 ||
      version === 160 ||
      version === 159 ||
      version === 158 ||
      version === 157 ||
      version === 156 ||
      version === 155 ||
      version === 154 ||
      version === 153 ||
      version === 152 ||
      version === 151 ||
      version === 150 ||
      version === 142 ||
      version === 143 ||
      version === 144 ||
      version === 145 ||
      version === 146 ||
      version === 147 ||
      version === 148 ||
      version === 149
    )
      await collectOpeningDocumentOriginalInventory(query, signal, {
        object: add,
        staging: (item) => {
          require(staging.length < 100000);
          staging.push(item);
        },
      });
    const order = (a: { domain: string; key: string }, b: { domain: string; key: string }) =>
      Buffer.compare(Buffer.from(a.domain + ':' + a.key), Buffer.from(b.domain + ':' + b.key));
    objects.sort(order);
    staging.sort(order);
    const evidence = Object.freeze({
      profile: 'crest.private-original-inventory.v1' as const,
      ...(candidate ? { heldCandidate: candidate, normalRecoveryAdmitted: false as const } : {}),
      snapshotId: snapshot.id,
      scope: 'all-businesses-published-receipts-supplier-documents-condition-photos' as const,
      objects: Object.freeze(objects),
      stagingReservations: Object.freeze(staging),
      pendingCount: staging.filter((item) => item.publication === 'pending').length,
      stagingBytesInventoried: false as const,
      retainedUnpublishedCandidatesInventoried: false as const,
      originalBytesIncluded: false as const,
      completeBackup: false as const,
    });
    return Object.freeze({
      forRecoveryTools: () => evidence,
      toJSON(): never {
        throw new RecoveryOriginalInventoryError();
      },
    });
  } catch {
    throw new RecoveryOriginalInventoryError();
  }
}
