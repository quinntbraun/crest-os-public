import {statementCsv184History,statementCsv184SourceProfile} from '../../src/tooling/statement-csv184-identity.ts';
import {settlementClose183History,settlementClose183SourceProfile} from '../../src/tooling/settlement-close183-identity.ts';
import {physicalMoney182History,physicalMoney182SourceProfile} from '../../src/tooling/physical-money182-identity.ts';
import {reviewedBooks181History,reviewedBooks181SourceProfile} from '../../src/tooling/reviewed-books181-identity.ts';
import {fieldService180History,fieldService180SourceProfile} from '../../src/tooling/field-service180-identity.ts';
import {checkedReports179History,checkedReports179SourceProfile} from '../../src/tooling/checked-reports179-identity.ts';
import {operations178History,operations178SourceProfile} from '../../src/tooling/operations178-identity.ts';
import {ownerOperations177History,ownerOperations177SourceProfile} from '../../src/tooling/owner-operations177-identity.ts';
import {resolutionReference176History,resolutionReference176SourceProfile} from '../../src/tooling/resolution-reference176-identity.ts';
import {currentClosingExport173History,currentClosingExport173SourceProfile} from '../../src/tooling/current-closing-export173-identity.ts';
import {currentPeriodClosing172History,currentPeriodClosing172SourceProfile} from '../../src/tooling/current-period-closing172-identity.ts';
import {currentPeriodClosing171History,currentPeriodClosing171SourceProfile} from '../../src/tooling/current-period-closing171-identity.ts';
import {normalizedSchema,legacyPolicyOrderMatches,knownRecoveryPresentationMatches} from './recovery-schema-comparison.mjs';
import {rememberRecoverySchema,recoverySchemaDifference} from './recovery-schema-diagnostic.mjs';
// Bounded, synthetic-only recovery machinery. No production escape flag or
// runtime/vault credentials. Dumps are trusted executable SQL, never user uploads.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import {privateRecoveryWorkspace} from './private-recovery-permissions.mjs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import pg from 'pg';
import { migrationTestTarget } from '../../src/tooling/migration-coordinator.ts';
import {verifyExportCoverage} from '../../src/tooling/export-coverage.ts';
import {managedBackup169SourceProfile} from '../../src/tooling/managed-backup169-catalog.ts';
import {managedBackup169Tip} from '../../src/tooling/managed-backup169-identity.ts';
import {currentBusinessExport170History,currentBusinessExport170SourceProfile} from '../../src/tooling/current-business-export170-identity.ts';
import {financeAccountSourceColumns} from '../../src/bookkeeping/finance-account-source.ts';
import {expense79File,expense79Files,expense79Version} from './finance-expense79-candidate.mjs';
import {unapplication81File,unapplication81Files,unapplication81Version} from './finance-unapplication81-candidate.mjs';
import {fundApplication82File,fundApplication82Parts,fundApplication82Version,
  fundApplication82PriorRegistrySha256,readFrozen81} from './finance-fund-application82-candidate.mjs';
import {heldTip83File,heldTip83Parts,heldTip83Version,heldTip83PriorRegistrySha256,readFrozen82} from './finance-held-tip83-candidate.mjs';
import {invoiceCredit84File,invoiceCredit84Parts,invoiceCredit84Version,invoiceCredit84PriorRegistrySha256} from './finance-invoice-credit84-candidate.mjs';
import {pairedInvoiceCredit85File,pairedInvoiceCredit85Parts,pairedInvoiceCredit85Version,pairedInvoiceCredit85PriorRegistrySha256}
  from './finance-paired-invoice-credit85-candidate.mjs';
import {serviceRefundCoverage,serviceRefundFile,serviceRefundParts,serviceRefundPriorRegistrySha256,serviceRefundVersion}
  from './finance-service-refund-candidate.mjs';

import {googleCalendarCandidateRecoveryProfile} from './google-calendar-candidate.mjs';
import {excessReturnCandidateRecoveryProfile,readFrozen92} from './finance-excess-return-candidate.mjs';
import {tipReturnCandidateRecoveryProfile} from './finance-tip-return-candidate.mjs';
import {collectionFailureRecoveryProfile} from './finance-collection-failure-candidate.mjs';
import {refundTransferRecoveryProfile} from './finance-refund-transfer-candidate.mjs';
import {directReceiptTipRecoveryProfile} from './finance-direct-receipt-tip-candidate.mjs';
import {refundTransferFeeRecoveryProfile} from './finance-refund-transfer-fee-candidate.mjs';
import {collectionFailureRecreditRecoveryProfile} from './finance-collection-failure-recredit-candidate.mjs';
import {collectionFailureGroupedRecreditRecoveryProfile} from './finance-collection-failure-grouped-recredit-candidate.mjs';
import {openingWorksheetSourceCoverage} from '../../src/bookkeeping/opening-worksheet-source.ts';
import {statementSourceCoverage} from '../../src/bookkeeping/statement-staging-source.ts';

const root=fileURLToPath(new URL('../../',import.meta.url));
const pins=JSON.parse(await readFile(join(root,'release/toolchain.json'),'utf8'));
const registry=JSON.parse(await readFile(join(root,'supabase/migration-checksums.json'),'utf8'));
const currentCoverage=JSON.parse(await readFile(join(root,'planning/SECURITY_EXPORT_COVERAGE.json'),'utf8'));
// Historical restores retain the reviewed pre125 inventory. New current
// tables must never leak into an old snapshot through a mutable root manifest.
const historicalCoverageBytes=await readFile(join(root,'tests/support/registered124-export-coverage.json'));
assert.equal(hash(historicalCoverageBytes),'9058743988e62abe733a19f987ca635cbe255853d548690fbb1b4802806331a6');
const historicalCoverage=JSON.parse(historicalCoverageBytes);assert.equal(historicalCoverage.migrationCount,124);
const registryHash=hash(await readFile(join(root,'supabase/migration-checksums.json')));
const supplierPayableTables=new Set(['crest.supplier_bill_original_intents','crest.supplier_bill_originals','crest.supplier_payables','crest.supplier_payable_settlements']);
const draftDecisionTables=new Set(['crest.legacy_contact_decision_sources','crest.legacy_contact_decisions']);
const draftApprovalTable='crest.legacy_contact_approvals';
const currentDraftTables=new Set(['crest.legacy_contact_batches','crest.legacy_contact_batch_rows',...draftDecisionTables,draftApprovalTable]);
const registeredApplicationTables=new Set(["crest.legacy_contact_external_identities","crest.legacy_contact_applications","crest.legacy_contact_application_rows","crest_private.legacy_contact_apply_requests"]);
const coverage115={...historicalCoverage,migrationCount:115,tables:historicalCoverage.tables.filter(row=>!registeredApplicationTables.has(row.table))};
const priorPayableCoverage={...coverage115,migrationCount:108,tables:coverage115.tables.filter(row=>!supplierPayableTables.has(row.table)&&!currentDraftTables.has(row.table))
 .map(row=>({...row,required:row.required.filter(column=>column!=='supplier_payable_id'&&column!=='supplier_payable_settlement_id')}))};
const priorSupplierDraftCoverage={...priorPayableCoverage,tables:priorPayableCoverage.tables.filter(row=>row.table!=='crest.supplier_bill_draft_revisions')};
const priorMatchDraftCoverage={...priorSupplierDraftCoverage,tables:priorSupplierDraftCoverage.tables.filter(row=>row.table!=='crest.statement_match_draft_revisions')};
const priorArCoverage={...priorMatchDraftCoverage,tables:priorMatchDraftCoverage.tables.filter(row=>row.table!=="crest.opening_receivable_schedule_revisions")};
const legacy105Bytes=await readFile(join(root,'tests/support/registered105-migration-checksums.json'));
const legacy105=JSON.parse(legacy105Bytes);
assert.equal(hash(legacy105Bytes),'88c657846feac9ac5ee51bc62ca3e11687d76b6f571f3dd949d32dfe853a1f52');
assert.deepEqual(registry.migrations.slice(0,105),legacy105.migrations);
const legacy105Profile=Object.freeze({schemaVersion:105,registrySha256:hash(legacy105Bytes)});
const legacy105Snapshot={profile:legacy105Profile,versions:legacy105.migrations.map(row=>row.version),coverage:{...priorMatchDraftCoverage,migrationCount:105}};
const legacy106Bytes=await readFile(join(root,'tests/support/registered106-migration-checksums.json'));
const legacy106=JSON.parse(legacy106Bytes);
assert.equal(hash(legacy106Bytes),'db92b9dfb46dc2fa4b215024bca1b815c7afabc1177d9f74c5ec12a0ad97a425');
assert.deepEqual(registry.migrations.slice(0,106),legacy106.migrations);
const legacy106Profile=Object.freeze({schemaVersion:106,registrySha256:hash(legacy106Bytes)});
const legacy106Snapshot={profile:legacy106Profile,versions:legacy106.migrations.map(row=>row.version),coverage:{...priorMatchDraftCoverage,migrationCount:106}};
const legacy107Bytes=await readFile(join(root,'tests/support/registered107-migration-checksums.json'));
const legacy107=JSON.parse(legacy107Bytes);
assert.equal(hash(legacy107Bytes),'86b8ce0d785f156060719eabe716db68214b5533e9e047e0c42f749f708b99fa');
assert.deepEqual(registry.migrations.slice(0,107),legacy107.migrations);
const legacy107Profile=Object.freeze({schemaVersion:107,registrySha256:hash(legacy107Bytes)});
const legacy107Snapshot={profile:legacy107Profile,versions:legacy107.migrations.map(row=>row.version),coverage:{...priorSupplierDraftCoverage,migrationCount:107}};
const legacy108Bytes=await readFile(join(root,'tests/support/registered108-migration-checksums.json'));
const legacy108=JSON.parse(legacy108Bytes);
assert.equal(hash(legacy108Bytes),'4db5688874be8181e49e00e28fde2af33f3e33b213c5fdd0a597419e11296860');
assert.deepEqual(registry.migrations.slice(0,108),legacy108.migrations);
const legacy108Profile=Object.freeze({schemaVersion:108,registrySha256:hash(legacy108Bytes)});
const legacy108Snapshot={profile:legacy108Profile,versions:legacy108.migrations.map(row=>row.version),coverage:priorPayableCoverage};
const legacy113Bytes=await readFile(join(root,'tests/support/registered113-migration-checksums.json'));
const legacy113=JSON.parse(legacy113Bytes);
assert.equal(hash(legacy113Bytes),'636c8554f06001790da3780b301144e0cd49e54b6aa6de8f2c067f9824fb936b');
assert.deepEqual(registry.migrations.slice(0,113),legacy113.migrations);
const legacy113Profile=Object.freeze({schemaVersion:113,registrySha256:hash(legacy113Bytes)});
const legacy113Snapshot={profile:legacy113Profile,versions:legacy113.migrations.map(row=>row.version),
 coverage:{...historicalCoverage,migrationCount:113,tables:coverage115.tables.filter(row=>!draftDecisionTables.has(row.table)&&row.table!==draftApprovalTable)}};
const legacy114Bytes=await readFile(join(root,'tests/support/registered114-migration-checksums.json'));
const legacy114=JSON.parse(legacy114Bytes);
assert.equal(hash(legacy114Bytes),'ff3313b1854b6b4c6b71446499f857a9302f805e9662d9b277efac4d38b885cf');
assert.deepEqual(registry.migrations.slice(0,114),legacy114.migrations);
const legacy114Profile=Object.freeze({schemaVersion:114,registrySha256:hash(legacy114Bytes)});
const legacy114Snapshot={profile:legacy114Profile,versions:legacy114.migrations.map(row=>row.version),
 coverage:{...historicalCoverage,migrationCount:114,tables:coverage115.tables.filter(row=>row.table!==draftApprovalTable)}};
const legacy104Bytes=await readFile(join(root,'tests/support/registered104-migration-checksums.json'));
const legacy104=JSON.parse(legacy104Bytes);
assert.equal(hash(legacy104Bytes),'8084ff6ebd02d9d416ee4c2d2f38ea4188c16fe2495a8939f9492bda9e5ea757');
assert.deepEqual(registry.migrations.slice(0,104),legacy104.migrations);
const legacy104Profile=Object.freeze({schemaVersion:104,registrySha256:hash(legacy104Bytes)});
const legacy103Bytes=await readFile(join(root,'tests/support/registered103-migration-checksums.json'));
const legacy103=JSON.parse(legacy103Bytes);
assert.equal(hash(legacy103Bytes),'202692d913c41b75e4f70888d6346bed77d1ec2751cae0da439861078e73326b');
assert.deepEqual(registry.migrations.slice(0,103),legacy103.migrations);
const legacy103Profile=Object.freeze({schemaVersion:103,registrySha256:hash(legacy103Bytes)});
const legacy103Snapshot={profile:legacy103Profile,versions:legacy103.migrations.map(row=>row.version),
 coverage:{...priorArCoverage,migrationCount:103}};
const legacy102Bytes=await readFile(join(root,'tests/support/registered102-migration-checksums.json'));
const legacy102=JSON.parse(legacy102Bytes);
assert.equal(hash(legacy102Bytes),'41cfa74f25a053308cc93033628da3a72c4394d893f12bffadb129147930e8d7');
assert.deepEqual(registry.migrations.slice(0,102),legacy102.migrations);
const legacy102Profile=Object.freeze({schemaVersion:102,registrySha256:hash(legacy102Bytes)});
const statementTables=new Set(statementSourceCoverage.map(row=>String(row.table)));
const legacy102Coverage={...priorArCoverage,migrationCount:102,tables:priorArCoverage.tables.filter(row=>!statementTables.has(row.table))};
const legacy102Snapshot={profile:legacy102Profile,versions:legacy102.migrations.map(row=>row.version),coverage:legacy102Coverage};
const frozen92=await readFrozen92(root);
assert.deepEqual(registry.migrations.slice(0,92),frozen92.migrations);
const legacy92Profile=Object.freeze({schemaVersion:92,registrySha256:frozen92.registrySha256});
const legacy92Snapshot={profile:legacy92Profile,versions:frozen92.migrations.map(row=>row.version),coverage:frozen92.coverage};
const legacy101Bytes=await readFile(join(root,'tests/support/registered101-migration-checksums.json'));
const legacy101=JSON.parse(legacy101Bytes);
assert.equal(hash(legacy101Bytes),'1df8605badf83be462340870f4cbe7bd92529577c2b9cdf8f6fc211bed88a018');
assert.deepEqual(registry.migrations.slice(0,101),legacy101.migrations);
const legacy101Profile=Object.freeze({schemaVersion:101,registrySha256:hash(legacy101Bytes)});
const legacy101Snapshot={
 profile:legacy101Profile,
 versions:legacy101.migrations.map(row=>row.version),
 coverage:{...legacy102Coverage,migrationCount:101,tables:legacy102Coverage.tables.filter(row=>row.table!==openingWorksheetSourceCoverage.table)},
};
const legacy53Bytes=await readFile(join(root,'tests/support/registered53-migration-checksums.json')),legacy53=JSON.parse(legacy53Bytes);
assert.equal(legacy53.migrations.length,53);assert.deepEqual(registry.migrations.slice(0,53),legacy53.migrations);
const legacy53Coverage=JSON.parse(await readFile(join(root,'tests/support/registered53-export-coverage.json'),'utf8'));
const legacy53Profile=Object.freeze({schemaVersion:53,registrySha256:hash(legacy53Bytes)}),field54Coverage=JSON.parse(await readFile(join(root,'tests/support/field54-export-coverage.json'),'utf8'));
const field54Versions=[...legacy53.migrations.map(row=>row.version),'20261105180000'];
const legacy55Bytes=await readFile(join(root,'tests/support/registered55-migration-checksums.json')),legacy55=JSON.parse(legacy55Bytes);
assert.equal(legacy55.migrations.length,55);assert.deepEqual(registry.migrations.slice(0,55),legacy55.migrations);
const legacy55Coverage=JSON.parse(await readFile(join(root,'tests/support/registered55-export-coverage.json'),'utf8'));
const legacy55Profile=Object.freeze({schemaVersion:55,registrySha256:hash(legacy55Bytes)});
const legacy56Bytes=await readFile(join(root,'tests/support/registered56-migration-checksums.json')),legacy56=JSON.parse(legacy56Bytes);
assert.equal(legacy56.migrations.length,56);assert.deepEqual(registry.migrations.slice(0,56),legacy56.migrations);
const legacy56Coverage=JSON.parse(await readFile(join(root,'tests/support/registered56-export-coverage.json'),'utf8'));
const legacy56Profile=Object.freeze({schemaVersion:56,registrySha256:hash(legacy56Bytes)});
const legacy57Bytes=await readFile(join(root,'tests/support/registered57-migration-checksums.json')),legacy57=JSON.parse(legacy57Bytes);
assert.equal(legacy57.migrations.length,57);assert.deepEqual(registry.migrations.slice(0,57),legacy57.migrations);
const legacy57Coverage=JSON.parse(await readFile(join(root,'tests/support/registered57-export-coverage.json'),'utf8'));
const legacy57Profile=Object.freeze({schemaVersion:57,registrySha256:hash(legacy57Bytes)});
const legacy58Bytes=await readFile(join(root,'tests/support/registered58-migration-checksums.json')),legacy58=JSON.parse(legacy58Bytes);
assert.equal(legacy58.migrations.length,58);assert.deepEqual(registry.migrations.slice(0,58),legacy58.migrations);
const legacy58Coverage=JSON.parse(await readFile(join(root,'tests/support/registered58-export-coverage.json'),'utf8'));
const legacy58Profile=Object.freeze({schemaVersion:58,registrySha256:hash(legacy58Bytes)});
const legacy59Bytes=await readFile(join(root,'tests/support/registered59-migration-checksums.json')),legacy59=JSON.parse(legacy59Bytes);
assert.equal(legacy59.migrations.length,59);assert.deepEqual(registry.migrations.slice(0,59),legacy59.migrations);
const legacy59Coverage=JSON.parse(await readFile(join(root,'tests/support/registered59-export-coverage.json'),'utf8'));
const legacy59Profile=Object.freeze({schemaVersion:59,registrySha256:hash(legacy59Bytes)});
const legacy60Bytes=await readFile(join(root,'tests/support/registered60-migration-checksums.json')),legacy60=JSON.parse(legacy60Bytes);
assert.equal(legacy60.migrations.length,60);assert.deepEqual(registry.migrations.slice(0,60),legacy60.migrations);
const legacy60Coverage=JSON.parse(await readFile(join(root,'tests/support/registered60-export-coverage.json'),'utf8'));
const legacy60Profile=Object.freeze({schemaVersion:60,registrySha256:hash(legacy60Bytes)});
const legacy61Bytes=await readFile(join(root,'tests/support/registered61-migration-checksums.json')),legacy61=JSON.parse(legacy61Bytes);
assert.equal(legacy61.migrations.length,61);assert.deepEqual(registry.migrations.slice(0,61),legacy61.migrations);
const legacy61Coverage=JSON.parse(await readFile(join(root,'tests/support/registered61-export-coverage.json'),'utf8'));
const legacy61Profile=Object.freeze({schemaVersion:61,registrySha256:hash(legacy61Bytes)});
const legacy62Bytes=await readFile(join(root,'tests/support/registered62-migration-checksums.json')),legacy62=JSON.parse(legacy62Bytes);
assert.equal(legacy62.migrations.length,62);assert.deepEqual(registry.migrations.slice(0,62),legacy62.migrations);
const legacy62Coverage=JSON.parse(await readFile(join(root,'tests/support/registered62-export-coverage.json'),'utf8'));
const legacy62Profile=Object.freeze({schemaVersion:62,registrySha256:hash(legacy62Bytes)});
const legacy63Bytes=await readFile(join(root,'tests/support/registered63-migration-checksums.json')),legacy63=JSON.parse(legacy63Bytes);
assert.equal(legacy63.migrations.length,63);assert.deepEqual(registry.migrations.slice(0,63),legacy63.migrations);
const legacy63Coverage=JSON.parse(await readFile(join(root,'tests/support/registered63-export-coverage.json'),'utf8'));
const legacy63Profile=Object.freeze({schemaVersion:63,registrySha256:hash(legacy63Bytes)});
const legacy64Bytes=await readFile(join(root,'tests/support/registered64-migration-checksums.json')),legacy64=JSON.parse(legacy64Bytes);
assert.equal(legacy64.migrations.length,64);assert.deepEqual(registry.migrations.slice(0,64),legacy64.migrations);
const legacy64Coverage=JSON.parse(await readFile(join(root,'tests/support/registered64-export-coverage.json'),'utf8'));
const legacy64Profile=Object.freeze({schemaVersion:64,registrySha256:hash(legacy64Bytes)});
const legacy65Bytes=await readFile(join(root,'tests/support/registered65-migration-checksums.json')),legacy65=JSON.parse(legacy65Bytes);
assert.equal(legacy65.migrations.length,65);assert.deepEqual(registry.migrations.slice(0,65),legacy65.migrations);
const legacy65Coverage=JSON.parse(await readFile(join(root,'tests/support/registered65-export-coverage.json'),'utf8'));
const legacy65Profile=Object.freeze({schemaVersion:65,registrySha256:hash(legacy65Bytes)});
const legacy66Bytes=await readFile(join(root,'tests/support/registered66-migration-checksums.json')),legacy66=JSON.parse(legacy66Bytes);
assert.equal(hash(legacy66Bytes),'f8b1e968201fba0d24b782a9fe3639f0ce6baeea2276eee98c0208ecd0eee28f');
assert.equal(legacy66.migrations.length,66);assert.deepEqual(registry.migrations.slice(0,66),legacy66.migrations);
const legacy66CoverageBytes=await readFile(join(root,'tests/support/registered66-export-coverage.json'));
assert.equal(hash(legacy66CoverageBytes),'93403923d39cf6ba8125ffb5d0114f36a03819396f8bcb3048e1c161a038dcc7');
const legacy66Coverage=JSON.parse(legacy66CoverageBytes);
const legacy66Profile=Object.freeze({schemaVersion:66,registrySha256:hash(legacy66Bytes)});
const legacy68Bytes=await readFile(join(root,'tests/support/registered68-migration-checksums.json')),legacy68=JSON.parse(legacy68Bytes);
assert.equal(hash(legacy68Bytes),'4388e636855e46a0ce83c14af951b73c57b9621f3cf6ff8584fc5d4884469d06');
assert.equal(legacy68.migrations.length,68);assert.deepEqual(registry.migrations.slice(0,68),legacy68.migrations);
const legacy68CoverageBytes=await readFile(join(root,'tests/support/registered68-export-coverage.json'));
assert.equal(hash(legacy68CoverageBytes),'226d4692b549b16374f8e51c0e416cd9b89f920e54f956b9d00f7d8c6aa30b2b');
const legacy68Coverage=JSON.parse(legacy68CoverageBytes);
const legacy68Profile=Object.freeze({schemaVersion:68,registrySha256:hash(legacy68Bytes)});
const legacy69Bytes=await readFile(join(root,'tests/support/registered69-migration-checksums.json')),legacy69=JSON.parse(legacy69Bytes);
assert.equal(legacy69.migrations.length,69);assert.deepEqual(registry.migrations.slice(0,69),legacy69.migrations);
assert.equal(hash(legacy69Bytes),'c43ff400d162d7a4f56c543fa54bf62fa3d54d6eb80ae3c940c480a38f43fe2a');
const legacy69CoverageBytes=await readFile(join(root,'tests/support/registered69-export-coverage.json'));
assert.equal(hash(legacy69CoverageBytes),'c70b5284cbfb4abfdc02442e8e99f50f0c0a095a4483418aacb7aead54512217');
const legacy69Coverage=JSON.parse(legacy69CoverageBytes);
const legacy69Profile=Object.freeze({schemaVersion:69,registrySha256:hash(legacy69Bytes)});
const legacy70Bytes=await readFile(join(root,'tests/support/registered70-migration-checksums.json')),legacy70=JSON.parse(legacy70Bytes);
assert.equal(hash(legacy70Bytes),'196cf9e6daffb9c4398a36c6010423545013ec5fa6049defd4ddf3025a858d54');
assert.equal(legacy70.migrations.length,70);assert.deepEqual(registry.migrations.slice(0,70),legacy70.migrations);
const legacy70CoverageBytes=await readFile(join(root,'tests/support/registered70-export-coverage.json'));
assert.equal(hash(legacy70CoverageBytes),'ea658e83083978f815089ee648461b10ee7bea73ebeab114cc26332e845355e6');
const legacy70Coverage=JSON.parse(legacy70CoverageBytes);
const legacy70Profile=Object.freeze({schemaVersion:70,registrySha256:hash(legacy70Bytes)});
const legacy71Bytes=await readFile(join(root,'tests/support/registered71-migration-checksums.json')),legacy71=JSON.parse(legacy71Bytes);
assert.equal(hash(legacy71Bytes),'5769296d8ee5fcc63b2f1a27c38a88a4cd3f2ffff533bc07723b93883113cef3');
assert.equal(legacy71.migrations.length,71);assert.deepEqual(registry.migrations.slice(0,71),legacy71.migrations);
const legacy71CoverageBytes=await readFile(join(root,'tests/support/registered71-export-coverage.json'));
assert.equal(hash(legacy71CoverageBytes),'cffa35a1da8be180222bb15b2154f272aacc3d5de409da1966edd4a052beb5b3');
const legacy71Coverage=JSON.parse(legacy71CoverageBytes);
const legacy71Profile=Object.freeze({schemaVersion:71,registrySha256:hash(legacy71Bytes)});
const legacy72Bytes=await readFile(join(root,'tests/support/registered72-migration-checksums.json')),legacy72=JSON.parse(legacy72Bytes);
assert.equal(hash(legacy72Bytes),'dc7ab61c474ec00bb20ffd556d19ea10e9c17ea6f31a3fe8297f9401ee5f2169');
assert.equal(legacy72.migrations.length,72);assert.deepEqual(registry.migrations.slice(0,72),legacy72.migrations);
const legacy72CoverageBytes=await readFile(join(root,'tests/support/registered72-export-coverage.json'));
assert.equal(hash(legacy72CoverageBytes),'14c05a0618be6aa39f20b1210da4901e36958d621b11076205bad0e74790a248');
const legacy72Coverage=JSON.parse(legacy72CoverageBytes);
const legacy72Profile=Object.freeze({schemaVersion:72,registrySha256:hash(legacy72Bytes)});
const legacy73Bytes=await readFile(join(root,'tests/support/registered73-migration-checksums.json')),legacy73=JSON.parse(legacy73Bytes);
assert.equal(hash(legacy73Bytes),'eff3ac3de7d256fdf08d1edf13af53c89974e05ecb27e22b18eb3d848deeebd1');
assert.equal(legacy73.migrations.length,73);assert.deepEqual(registry.migrations.slice(0,73),legacy73.migrations);
const legacy73CoverageBytes=await readFile(join(root,'tests/support/registered73-export-coverage.json'));
assert.equal(hash(legacy73CoverageBytes),'d2222bf0761e15c93461e91a231903e05f8e356c6d5de18d6968a1c9b84c1be1');
const legacy73Coverage=JSON.parse(legacy73CoverageBytes);
const legacy73Profile=Object.freeze({schemaVersion:73,registrySha256:hash(legacy73Bytes)});
const legacy74Bytes=await readFile(join(root,'tests/support/registered74-migration-checksums.json')),legacy74=JSON.parse(legacy74Bytes);
assert.equal(hash(legacy74Bytes),'72462184a04cd2ecce017c0951b8a7cbc81997aa502a0ec3abb8bc57181ef681');
assert.equal(legacy74.migrations.length,74);assert.deepEqual(registry.migrations.slice(0,74),legacy74.migrations);
const legacy74CoverageBytes=await readFile(join(root,'tests/support/registered74-export-coverage.json'));
assert.equal(hash(legacy74CoverageBytes),'cb2a6a2c353599947173a8322b8ae6e5909df7262a8889e2bbb31b10e7cd8fcd');
const legacy74Coverage=JSON.parse(legacy74CoverageBytes);
const legacy74Profile=Object.freeze({schemaVersion:74,registrySha256:hash(legacy74Bytes)});
const legacy75Bytes=await readFile(join(root,'tests/support/registered75-migration-checksums.json')),legacy75=JSON.parse(legacy75Bytes);
assert.equal(hash(legacy75Bytes),'015bf99cc205045e11db527405cec9681270cf404f2d07caf128a8d6b81b5a09');
assert.equal(legacy75.migrations.length,75);assert.deepEqual(registry.migrations.slice(0,75),legacy75.migrations);
const legacy75CoverageBytes=await readFile(join(root,'tests/support/registered75-export-coverage.json'));
assert.equal(hash(legacy75CoverageBytes),'1b844f87d3fd3492893f317b60aaaa9e064f04928ac27fca57065b67764794a9');
const legacy75Coverage=JSON.parse(legacy75CoverageBytes);
const legacy75Profile=Object.freeze({schemaVersion:75,registrySha256:hash(legacy75Bytes)});
const legacy76Bytes=await readFile(join(root,'tests/support/registered76-migration-checksums.json')),legacy76=JSON.parse(legacy76Bytes);
assert.equal(hash(legacy76Bytes),'795db833cfcdd94f7e034273689e3e479b328246391804080f88270be166acd9');
assert.equal(legacy76.migrations.length,76);assert.deepEqual(registry.migrations.slice(0,76),legacy76.migrations);
const legacy76CoverageBytes=await readFile(join(root,'tests/support/registered76-export-coverage.json'));
assert.equal(hash(legacy76CoverageBytes),'17a1f7e1f2a61751aa0d1f5f9dde2c33d91a1c12c34e14cc7d27d454bded45a2');
const legacy76Coverage=JSON.parse(legacy76CoverageBytes);
const legacy76Profile=Object.freeze({schemaVersion:76,registrySha256:hash(legacy76Bytes)});
const legacy77Bytes=await readFile(join(root,'tests/support/registered77-migration-checksums.json')),legacy77=JSON.parse(legacy77Bytes);
assert.equal(hash(legacy77Bytes),'049fb535109b2d5a3d9d101a0f926ef2d5b110b4452417cdae366b230266a4c7');
assert.equal(legacy77.migrations.length,77);assert.deepEqual(registry.migrations.slice(0,77),legacy77.migrations);
const legacy77CoverageBytes=await readFile(join(root,'tests/support/registered77-export-coverage.json'));
assert.equal(hash(legacy77CoverageBytes),'e247dfa2af6d718b6f22899dd96728e21636ad904bff41c60c96c3a84b6b9a51');
const legacy77Coverage=JSON.parse(legacy77CoverageBytes);
const legacy77Profile=Object.freeze({schemaVersion:77,registrySha256:hash(legacy77Bytes)});
const legacy78Bytes=await readFile(join(root,'tests/support/registered78-migration-checksums.json')),legacy78=JSON.parse(legacy78Bytes);
assert.equal(hash(legacy78Bytes),'fc39f30789753f5fc38d356764d0ffe5b28ebf722a1c69dab236fd2a12bdeb98');
assert.equal(legacy78.migrations.length,78);assert.deepEqual(registry.migrations.slice(0,78),legacy78.migrations);
const legacy78CoverageBytes=await readFile(join(root,'tests/support/registered78-export-coverage.json'));
assert.equal(hash(legacy78CoverageBytes),'7b8bee62179d370d4c79c5f903cb18805da603fa70dfbf85af7caf5bdbda7649');
const legacy78Coverage=JSON.parse(legacy78CoverageBytes);
const legacy78Profile=Object.freeze({schemaVersion:78,registrySha256:hash(legacy78Bytes)});
const legacy80Bytes=await readFile(join(root,'tests/support/registered80-migration-checksums.json')),legacy80=JSON.parse(legacy80Bytes);
assert.equal(hash(legacy80Bytes),'608b0fa6a9afc5d7dceaa6e8e328867480b1922aa6562377d6da365bf3f454d5');
assert.equal(legacy80.migrations.length,80);assert.deepEqual(registry.migrations.slice(0,80),legacy80.migrations);
const legacy80CoverageBytes=await readFile(join(root,'tests/support/registered80-export-coverage.json'));
assert.equal(hash(legacy80CoverageBytes),'94460d431c4f1a6a62fb9a7a4e3a9624c1f20cdc8cee65eaf9e620c49a336812');
const legacy80Coverage=JSON.parse(legacy80CoverageBytes);
const legacy80Profile=Object.freeze({schemaVersion:80,registrySha256:hash(legacy80Bytes)});
const legacy52Bytes=await readFile(join(root,'tests/support/registered52-migration-checksums.json')),legacy52=JSON.parse(legacy52Bytes);
assert.equal(legacy52.migrations.length,52);assert.deepEqual(registry.migrations.slice(0,52),legacy52.migrations);
const legacy52Profile=Object.freeze({schemaVersion:52,registrySha256:hash(legacy52Bytes)}),legacy52Coverage=JSON.parse(await readFile(join(root,'tests/support/registered52-export-coverage.json'),'utf8')),amendment53Coverage=JSON.parse(await readFile(join(root,'tests/support/amendment53-export-coverage.json'),'utf8'));
const legacy51Bytes=await readFile(join(root,'tests/support/registered51-migration-checksums.json')),legacy51=JSON.parse(legacy51Bytes);
assert.equal(legacy51.migrations.length,51);assert.deepEqual(registry.migrations.slice(0,51),legacy51.migrations);
const legacy51Profile=Object.freeze({schemaVersion:51,registrySha256:hash(legacy51Bytes)});
const legacy50Bytes=await readFile(join(root,'tests/support/registered50-migration-checksums.json')),legacy50=JSON.parse(legacy50Bytes);
assert.equal(legacy50.migrations.length,50);assert.deepEqual(registry.migrations.slice(0,50),legacy50.migrations);
const legacy50Profile=Object.freeze({schemaVersion:50,registrySha256:hash(legacy50Bytes)});
const legacy42Bytes=await readFile(join(root,'tests/support/registered42-migration-checksums.json')),legacy42=JSON.parse(legacy42Bytes);
assert.equal(legacy42.migrations.length,42);assert.deepEqual(registry.migrations.slice(0,42),legacy42.migrations);
const legacy43Bytes=await readFile(join(root,'tests/support/registered43-migration-checksums.json')),legacy43=JSON.parse(legacy43Bytes);
assert.equal(legacy43.migrations.length,43);assert.deepEqual(registry.migrations.slice(0,43),legacy43.migrations);
const legacy46Bytes=await readFile(join(root,'tests/support/registered46-migration-checksums.json')),legacy46=JSON.parse(legacy46Bytes);
assert.equal(legacy46.migrations.length,46);assert.deepEqual(registry.migrations.slice(0,46),legacy46.migrations);
const legacy46Profile=Object.freeze({schemaVersion:46,registrySha256:hash(legacy46Bytes)});
const legacy48Bytes=await readFile(join(root,'tests/support/registered48-migration-checksums.json')),legacy48=JSON.parse(legacy48Bytes);
assert.equal(legacy48.migrations.length,48);assert.deepEqual(registry.migrations.slice(0,48),legacy48.migrations);
const legacy48Profile=Object.freeze({schemaVersion:48,registrySha256:hash(legacy48Bytes)});
const legacy49Bytes=await readFile(join(root,'tests/support/registered49-migration-checksums.json')),legacy49=JSON.parse(legacy49Bytes);
assert.equal(legacy49.migrations.length,49);assert.deepEqual(registry.migrations.slice(0,49),legacy49.migrations);
const legacy49Profile=Object.freeze({schemaVersion:49,registrySha256:hash(legacy49Bytes)});
const legacy47Bytes=await readFile(join(root,'tests/support/registered47-migration-checksums.json')),legacy47=JSON.parse(legacy47Bytes);
assert.equal(legacy47.migrations.length,47);assert.deepEqual(registry.migrations.slice(0,47),legacy47.migrations);
const legacy47Profile=Object.freeze({schemaVersion:47,registrySha256:hash(legacy47Bytes)});
const legacy45Bytes=await readFile(join(root,'tests/support/registered45-migration-checksums.json')),legacy45=JSON.parse(legacy45Bytes);
assert.equal(legacy45.migrations.length,45);assert.deepEqual(registry.migrations.slice(0,45),legacy45.migrations);
const legacy45Profile=Object.freeze({schemaVersion:45,registrySha256:hash(legacy45Bytes)});
const legacy44Bytes=await readFile(join(root,'tests/support/registered44-migration-checksums.json')),legacy44=JSON.parse(legacy44Bytes);
assert.equal(legacy44.migrations.length,44);assert.deepEqual(registry.migrations.slice(0,44),legacy44.migrations);
const legacy44Profile=Object.freeze({schemaVersion:44,registrySha256:hash(legacy44Bytes)});
const legacy43Profile=Object.freeze({schemaVersion:43,registrySha256:hash(legacy43Bytes)});
const legacy115Bytes=await readFile(join(root,'tests/support/registered115-migration-checksums.json'));
const legacy115=JSON.parse(legacy115Bytes);
assert.equal(hash(legacy115Bytes),'4da5d29192f67824eaa31480d693e731640f42f2cc789196cc5df9cd78753495');
assert.deepEqual(registry.migrations.slice(0,115),legacy115.migrations);
const legacy115Profile=Object.freeze({schemaVersion:115,registrySha256:hash(legacy115Bytes)});
const legacy115Snapshot={profile:legacy115Profile,versions:legacy115.migrations.map(row=>row.version),coverage:coverage115};
const legacy116Bytes=await readFile(join(root,'tests/support/registered116-migration-checksums.json'));
const legacy116=JSON.parse(legacy116Bytes);
assert.equal(hash(legacy116Bytes),'cb46eed71c1d1b50db650f684e7fdaab80eb1f81fe856ca89778be98cf15e82b');
assert.deepEqual(registry.migrations.slice(0,116),legacy116.migrations);
const legacy116Profile=Object.freeze({schemaVersion:116,registrySha256:hash(legacy116Bytes)});
const legacy116Snapshot={profile:legacy116Profile,versions:legacy116.migrations.map(row=>row.version),coverage:{...historicalCoverage,migrationCount:116}};
const legacy117Bytes=await readFile(join(root,'tests/support/registered117-migration-checksums.json'));
const legacy117=JSON.parse(legacy117Bytes);
assert.equal(hash(legacy117Bytes),'d8588c86ea2d74580c12c1fe9b71aa0701eae9ca9dd50513d8939518d07f8cd4');
assert.deepEqual(registry.migrations.slice(0,117),legacy117.migrations);
const legacy117Profile=Object.freeze({schemaVersion:117,registrySha256:hash(legacy117Bytes)});
const legacy117Snapshot={profile:legacy117Profile,versions:legacy117.migrations.map(row=>row.version),coverage:{...historicalCoverage,migrationCount:117}};
const legacy118Bytes=await readFile(join(root,'tests/support/registered118-migration-checksums.json'));
const legacy118=JSON.parse(legacy118Bytes);
assert.equal(hash(legacy118Bytes),'6d0b8b6a8d3b98a24b43f2335296c4de5b3e937ade3c972e1a2b80716ae55197');
assert.deepEqual(registry.migrations.slice(0,118),legacy118.migrations);
const legacy118Profile=Object.freeze({schemaVersion:118,registrySha256:hash(legacy118Bytes)});
const legacy118Snapshot={profile:legacy118Profile,versions:legacy118.migrations.map(row=>row.version),coverage:{...historicalCoverage,migrationCount:118}};
const legacy119Bytes=await readFile(join(root,'tests/support/registered119-migration-checksums.json'));
const legacy119=JSON.parse(legacy119Bytes);
assert.equal(hash(legacy119Bytes),'cda4700579ee103af4a8e5664d885ae5b392d2570c1359975562223f48aaeff0');
assert.deepEqual(registry.migrations.slice(0,119),legacy119.migrations);
const legacy119Profile=Object.freeze({schemaVersion:119,registrySha256:hash(legacy119Bytes)});
const legacy119Snapshot={profile:legacy119Profile,versions:legacy119.migrations.map(row=>row.version),coverage:{...historicalCoverage,migrationCount:119}};
const legacy120Bytes=await readFile(join(root,'tests/support/registered120-migration-checksums.json'));
const legacy120=JSON.parse(legacy120Bytes);
assert.equal(hash(legacy120Bytes),'397f83b17c84525b8f15ec05f7e7c9215c3f618692fdd420a11739e6d6428007');
assert.deepEqual(registry.migrations.slice(0,120),legacy120.migrations);
const legacy120Profile=Object.freeze({schemaVersion:120,registrySha256:hash(legacy120Bytes)});
const legacy120Snapshot={profile:legacy120Profile,versions:legacy120.migrations.map(row=>row.version),coverage:{...historicalCoverage,migrationCount:120}};
const legacy121Bytes=await readFile(join(root,'tests/support/registered121-migration-checksums.json'));
const legacy121=JSON.parse(legacy121Bytes);
assert.equal(hash(legacy121Bytes),'a191fb766f88caf79a6c2eecd3459d001357e519da875117acf9549368d4f167');
assert.deepEqual(registry.migrations.slice(0,121),legacy121.migrations);
const legacy121CoverageBytes=await readFile(join(root,'tests/support/registered121-export-coverage.json'));
assert.equal(hash(legacy121CoverageBytes),'1ce3baedfffa812a252249f770b31809e469995b20b3b36cd7f8f971d64e8aa0');
const legacy121Coverage=JSON.parse(legacy121CoverageBytes);assert.equal(legacy121Coverage.migrationCount,121);
const legacy121Profile=Object.freeze({schemaVersion:121,registrySha256:hash(legacy121Bytes)});
const legacy121Snapshot={profile:legacy121Profile,versions:legacy121.migrations.map(row=>row.version),coverage:legacy121Coverage};
const legacy122Bytes=await readFile(join(root,'tests/support/registered122-migration-checksums.json'));
const legacy122=JSON.parse(legacy122Bytes);assert.equal(hash(legacy122Bytes),'b058f60826c57db95730b9b601572fea9db1f77340473debc6ee758527c04e3e');
assert.deepEqual(registry.migrations.slice(0,122),legacy122.migrations);
const legacy122CoverageBytes=await readFile(join(root,'tests/support/registered122-export-coverage.json'));
assert.equal(hash(legacy122CoverageBytes),'d5d40657d1a76bfcc1fb9c369b8992469215b1823c1d2fcc6e1d98e8d55a34b4');
const legacy122Coverage=JSON.parse(legacy122CoverageBytes);assert.equal(legacy122Coverage.migrationCount,122);
const legacy122Profile=Object.freeze({schemaVersion:122,registrySha256:hash(legacy122Bytes)});
const legacy122Snapshot={profile:legacy122Profile,versions:legacy122.migrations.map(row=>row.version),coverage:legacy122Coverage};
const legacy123Bytes=await readFile(join(root,'tests/support/registered123-migration-checksums.json'));
const legacy123=JSON.parse(legacy123Bytes);assert.equal(hash(legacy123Bytes),'aa6bb0581e624d755c845be9fee880ea5d918c4fb2e4145ca4fff977625ec33d');
assert.deepEqual(registry.migrations.slice(0,123),legacy123.migrations);
const legacy123CoverageBytes=await readFile(join(root,'tests/support/registered123-export-coverage.json'));
assert.equal(hash(legacy123CoverageBytes),'e3a1c45b70a1d0e3ef6c1bdd71f921a7ea680184855ef0356cd43e3c97651999');
const legacy123Coverage=JSON.parse(legacy123CoverageBytes);assert.equal(legacy123Coverage.migrationCount,123);
const legacy123Profile=Object.freeze({schemaVersion:123,registrySha256:hash(legacy123Bytes)});
const legacy123Snapshot={profile:legacy123Profile,versions:legacy123.migrations.map(row=>row.version),coverage:legacy123Coverage};
const legacy124Bytes=await readFile(join(root,'tests/support/registered124-migration-checksums.json'));
const legacy124=JSON.parse(legacy124Bytes);assert.equal(hash(legacy124Bytes),'cc75057edc7e00a04d929c999b90c18577ff9a02bbfda4f185aa99dbe59b8962');
assert.deepEqual(registry.migrations.slice(0,124),legacy124.migrations);
const legacy124Profile=Object.freeze({schemaVersion:124,registrySha256:hash(legacy124Bytes)});
const legacy124Snapshot={profile:legacy124Profile,versions:legacy124.migrations.map(row=>row.version),coverage:historicalCoverage};


const legacy137Bytes=await readFile(join(root,'tests/support/registered137-migration-checksums.json'));
assert.equal(hash(legacy137Bytes),'398e9694c8a827df8af8e9a8abc5e1b0770bb3057ff8b59ac85ba3e26976fe85');const legacy137=JSON.parse(legacy137Bytes);assert.equal(legacy137.migrations.length,137);assert.deepEqual(registry.migrations.slice(0,137),legacy137.migrations);
const legacy137CoverageBytes=await readFile(join(root,'tests/support/registered137-export-coverage.json'));assert.equal(hash(legacy137CoverageBytes),'58623c380da145ed77bf5d05137ce323eef0d70af81523b15cb5d9068f9b96db');const legacy137Coverage=JSON.parse(legacy137CoverageBytes);assert.equal(legacy137Coverage.migrationCount,137);
const legacy137Profile=Object.freeze({schemaVersion:137,registrySha256:hash(legacy137Bytes)}),legacy137Snapshot={profile:legacy137Profile,versions:legacy137.migrations.map(row=>row.version),coverage:legacy137Coverage};

const contactCandidateFiles=['legacy-contact-external-identities.sql','legacy-contact-application.sql','legacy-contact-application-source.sql'];
const contactCandidateSources=await Promise.all(contactCandidateFiles.map(async file=>({file,sha256:hash(await readFile(join(root,'planning/proposals',file)))})));
const contactCandidateTables={
 legacy_contact_external_identities:['business_id','source_namespace','entity_kind','external_id','customer_id','vehicle_id','first_batch_id','first_evidence_sha256',
  'first_source_row','first_decision_revision','first_apply_operation_id','created_by','created_at'],
 legacy_contact_applications:['business_id','batch_id','evidence_sha256','operation_id','applied_by'],
 legacy_contact_application_rows:['business_id','batch_id','source_row','decision_revision','customer_action','customer_id','customer_version',
  'vehicle_action','vehicle_id','vehicle_version'],
};
const contactApplicationCandidate={
 profile:Object.freeze({...legacy115Profile,heldContactApplicationSources:contactCandidateSources}),
 versions:legacy115Snapshot.versions,
 coverage:{...coverage115,tables:[...coverage115.tables,...Object.entries(contactCandidateTables).map(([table,required])=>({
  table:'crest.'+table,scope:'business',required,excluded:[],partialEvidenceGroup:null,
 }))]},
};
const contactQueueSources=[...contactCandidateSources,...await Promise.all([
 'legacy-contact-application-queue.sql','legacy-contact-application-retries.sql','legacy-contact-application-queue-source.sql',
].map(async file=>({file,sha256:hash(await readFile(join(root,'planning/proposals',file)))})))];
const contactQueueCandidate={
 ...contactApplicationCandidate,
 profile:Object.freeze({...contactApplicationCandidate.profile,heldContactApplicationSources:contactQueueSources}),
 coverage:{...contactApplicationCandidate.coverage,tables:[...contactApplicationCandidate.coverage.tables,{
  table:'crest_private.legacy_contact_apply_requests',scope:'business',
  required:['business_id','operation_id','batch_id','evidence_sha256','requested_by','security_epoch','recovery_epoch','requested_at',
   'outcome','completed_at','attempt_count','next_attempt_at','lease_id','lease_expires_at'],
  excluded:[],partialEvidenceGroup:null,
 }]},
};
const currentProfile=Object.freeze({schemaVersion:registry.migrations.length,registrySha256:registryHash}),legacy42Profile=Object.freeze({schemaVersion:42,registrySha256:hash(legacy42Bytes)});
const tool=name=>join(root,`.local/tools/recovery/age/${name}${process.platform==='win32'?'.exe':''}`);
const maxBytes=32*1024*1024;
export function hash(value){return createHash('sha256').update(value).digest('hex');}
export function run(command,args,{input,env=process.env,signal}={}){
  return new Promise((resolve,reject)=>{
    const child=execFile(command,args,{env,signal,timeout:120000,maxBuffer:maxBytes,encoding:'buffer'},(error,stdout,stderr)=>{
      // Only fixed restore stages may cross the child boundary. Never echo raw
      // tool stderr, SQL, target URLs, credentials or restored source values.
      const stage=stderr.toString().match(/SYNTHETIC_RECOVERY_RESTORE_FAILED:(empty_destination|receipt|manifest|authenticated_dump|objects|closed_roles|restore|rows|schema)\b/)?.[1];
      if(error)reject(new Error('SYNTHETIC_RECOVERY_TOOL_FAILED'+(stage?':'+stage:'')));else resolve(stdout);
    });
    child.stdin.on('error',()=>{});child.stdin.end(input);
  });
}
function target(value){return new URL(migrationTestTarget(process.env.CREST_ENV,value));}
export async function privateWorkspace(){
  return privateRecoveryWorkspace();
}
export async function keyPair(directory){
  const path=join(directory,`key-${randomBytes(8).toString('hex')}.txt`);
  const privateKey=await run(tool('age-keygen'),[]);await writeFile(path,privateKey,{flag:'wx',mode:0o600});
  const recipient=(await run(tool('age-keygen'),['-y',path])).toString().trim();
  assert.match(recipient,/^age1[a-z0-9]+$/);return {path,recipient};
}
export async function postgresTool(name,url,args=[],input){
  assert(['pg_dump','pg_restore'].includes(name)||(name==='psql'&&args.join(' ')==='-X -q -v ON_ERROR_STOP=on'&&Buffer.isBuffer(input)));const u=target(url);
  const env={...process.env,PGPASSWORD:decodeURIComponent(u.password)};
  if(process.env.CREST_TEST_NATIVE_RESTORE_TOOLS!==undefined){
    assert.equal(process.env.CREST_ENV,'test');assert.equal(process.platform,'linux');assert.equal(process.env.CREST_TEST_NATIVE_RESTORE_TOOLS,'1');
    return run('/opt/crest-postgres/bin/'+name,['--host',u.hostname.replace(/^\[|\]$/g,''),'--port',u.port||'5432','--username',decodeURIComponent(u.username),'--no-password',...args,'--dbname',u.pathname.slice(1)],{input,env});
  }
  return run('docker',['run','--rm','--interactive',...(process.platform==='win32'?[]:['--network','host']),'--env','PGPASSWORD',pins.testDatabaseImage,name,
    '--host',process.platform==='win32'?'host.docker.internal':u.hostname.replace(/^\[|\]$/g,''),'--port',u.port||'5432','--username',decodeURIComponent(u.username),'--no-password',
    ...args,'--dbname',u.pathname.slice(1)],{input,env});
}
export async function connect(url){
  target(url);const client=new pg.Client({connectionString:url,connectionTimeoutMillis:5000,statement_timeout:30000});
  await client.connect();await client.query("SET timezone='UTC'; SET datestyle='ISO, YMD'; SET bytea_output='hex'");return client;
}
export async function inventory(client){
  const tables=(await client.query("SELECT n.nspname AS schema,c.relname AS name FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE c.relkind='r' AND n.nspname !~ '^pg_' AND n.nspname<>'information_schema' ORDER BY n.nspname COLLATE \"C\",c.relname COLLATE \"C\"")).rows;
  const result=[];let total=0;
  for(const table of tables){
    const quote=s=>'"'+s.replaceAll('"','""')+'"';
    const rows=(await client.query(`SELECT row_to_json(t)::text AS value FROM ${quote(table.schema)}.${quote(table.name)} t ORDER BY row_to_json(t)::text COLLATE "C" LIMIT 10001`)).rows;
    assert(rows.length<=10000,'synthetic recovery fixture capacity exceeded');
    const digest=createHash('sha256');
    // Registered migration statements contribute to this inventory alongside the
    // business rows. Use the same bounded byte budget as the encrypted dump.
    for(const {value} of rows){total+=Buffer.byteLength(value)+1;assert(total<=maxBytes,'synthetic recovery fixture capacity exceeded');digest.update(value+'\n');}
    result.push({...table,rows:rows.length,sha256:digest.digest('hex')});
  }
  return result;
}
export {normalizedSchema} from './recovery-schema-comparison.mjs';
async function multiRolePolicySets(client){
  const {rows}=await client.query(`SELECT n.nspname AS "schemaName", c.relname AS "tableName", p.polname AS "policyName",
    ARRAY(SELECT CASE WHEN member.oid=0 THEN 'PUBLIC' ELSE r.rolname::text END
      FROM unnest(p.polroles) AS member(oid) LEFT JOIN pg_roles r ON r.oid=member.oid
      ORDER BY (CASE WHEN member.oid=0 THEN 'PUBLIC' ELSE r.rolname::text END) COLLATE "C") AS roles
    FROM pg_policy p JOIN pg_class c ON c.oid=p.polrelid JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname IN ('crest','crest_private') AND cardinality(p.polroles)>1
    ORDER BY n.nspname COLLATE "C", c.relname COLLATE "C", p.polname COLLATE "C"`);
  for(const row of rows)assert(row.roles.every(role=>typeof role==='string'));
  return rows;
}
// Explicit reviewed current schema range; unknown future schemas stay closed.
const current170CandidateProfile=Object.freeze({schemaVersion:170,registrySha256:currentBusinessExport170SourceProfile.migrationRegistrySha256,heldCurrentBusinessExport170Sha256:currentBusinessExport170SourceProfile.migrationSha256});
// Registry fingerprints and exact history predicates are paired. Never infer
// role grants from an unreviewed schema number or a caller-provided profile.
const managedDrillReleases=new Map([
  [169,[managedBackup169SourceProfile,null]],
  [170,[currentBusinessExport170SourceProfile,currentBusinessExport170History]],
  [171,[currentPeriodClosing171SourceProfile,currentPeriodClosing171History]],
  [172,[currentPeriodClosing172SourceProfile,currentPeriodClosing172History]],
  [173,[currentClosingExport173SourceProfile,currentClosingExport173History]],
  [176,[resolutionReference176SourceProfile,resolutionReference176History]],
  [177,[ownerOperations177SourceProfile,ownerOperations177History]],
  [178,[operations178SourceProfile,operations178History]],
  [179,[checkedReports179SourceProfile,checkedReports179History]],
  [180,[fieldService180SourceProfile,fieldService180History]],
  [181,[reviewedBooks181SourceProfile,reviewedBooks181History]],
  [182,[physicalMoney182SourceProfile,physicalMoney182History]],
  [183,[settlementClose183SourceProfile,settlementClose183History]],
  [184,[statementCsv184SourceProfile,statementCsv184History]],
]);
export function currentBackupReaderSchemaAllowed(version){
  return Number.isSafeInteger(version)&&(version>=138&&version<=168||managedDrillReleases.has(version));
}
function plannedManagedReader(profile){
  const release=managedDrillReleases.get(currentProfile.schemaVersion);
  return profile===currentProfile&&release!==undefined&&currentProfile.registrySha256===release[0].migrationRegistrySha256;
}
export async function roleDefinitions(client,allowBackupReader=false,restoreProfile){
  const roles=(await client.query("SELECT rolname,rolsuper,rolinherit,rolcreaterole,rolcreatedb,rolcanlogin,rolreplication,rolbypassrls,rolconnlimit,rolconfig FROM pg_roles WHERE rolname ~ '^crest_[a-z_]+$' ORDER BY rolname")).rows;
  assert(roles.length>0);
  assert.equal(typeof allowBackupReader,'boolean');if(allowBackupReader)assert.equal(roles.filter(r=>r.rolname==='crest_backup_reader').length,1);
  for(const r of roles)assert(!r.rolsuper&&!r.rolinherit&&!r.rolcreaterole&&!r.rolcreatedb&&!r.rolcanlogin&&!r.rolreplication&&r.rolbypassrls===(allowBackupReader&&r.rolname==='crest_backup_reader')&&r.rolconnlimit===-1&&r.rolconfig===null,'unexpected source role authority');
  let actualManaged169=false;
  if(allowBackupReader&&(await client.query("SELECT to_regclass('supabase_migrations.schema_migrations') AS relation")).rows[0].relation){
    const identity=(await client.query("SELECT count(*)::integer AS count,max(version) AS version,(array_agg(name ORDER BY version DESC))[1] AS name FROM supabase_migrations.schema_migrations")).rows[0];
    const checkHistory=managedDrillReleases.get(identity.count)?.[1];
    actualManaged169=managedBackup169Tip(identity)||Boolean(checkHistory&&checkHistory(
      (await client.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version')).rows
    ));
  }
  const plannedManaged169=plannedManagedReader(restoreProfile);
  const managedRead=allowBackupReader&&(actualManaged169||plannedManaged169||restoreProfile===current170CandidateProfile);
  const links=(await client.query("SELECT a.rolname AS role,b.rolname AS member,m.admin_option,m.inherit_option,m.set_option FROM pg_auth_members m JOIN pg_roles a ON a.oid=m.roleid JOIN pg_roles b ON b.oid=m.member WHERE b.rolname ~ '^crest_[a-z_]+$'")).rows;
  assert.equal(links.length,managedRead?1:0,'unreviewed outgoing role membership');
  if(managedRead){
    assert.deepEqual(links[0],{role:'pg_read_all_data',member:'crest_backup_reader',admin_option:false,inherit_option:true,set_option:false});
    const readRole=(await client.query("SELECT NOT(rolcanlogin OR rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls) AND rolconfig IS NULL AND NOT EXISTS(SELECT FROM pg_auth_members WHERE member=pg_roles.oid) AS closed FROM pg_roles WHERE rolname='pg_read_all_data'")).rows[0];assert.equal(readRole.closed,true,'unreviewed predefined role authority');
  }
  return roles;
}
async function seal(path,bytes,recipient){
  const cipher=await run(tool('age'),['--encrypt','--recipient',recipient],{input:bytes});
  await writeFile(path,cipher,{flag:'wx',mode:0o600});return {bytes:cipher.length,sha256:hash(cipher)};
}
async function unseal(path,expected,identity){
  const cipher=await readFile(path);assert.equal(cipher.length,expected.bytes,'recovery ciphertext length mismatch');
  assert.equal(hash(cipher),expected.sha256,'recovery ciphertext checksum mismatch');
  return run(tool('age'),['--decrypt','--identity',identity],{input:cipher});
}
export async function backupDatabase(client,...args){
  // The default current label must not silently describe an older database.
  assert.deepEqual((await client.query('SELECT version FROM supabase_migrations.schema_migrations ORDER BY version')).rows.map(r=>r.version),registry.migrations.map(m=>m.version));
  return backupWithProfile(currentProfile,client,...args);
}
export async function backupLegacy52Database(client,...args){
  assert.deepEqual((await client.query('SELECT version FROM supabase_migrations.schema_migrations ORDER BY version')).rows.map(r=>r.version),legacy52.migrations.map(m=>m.version));
  return backupWithProfile(legacy52Profile,client,...args);
}
export async function backupLegacy51Database(client,...args){
  assert.deepEqual((await client.query('SELECT version FROM supabase_migrations.schema_migrations ORDER BY version')).rows.map(r=>r.version),legacy51.migrations.map(m=>m.version));
  return backupWithProfile(legacy51Profile,client,...args);
}
export async function backupLegacy50Database(client,...args){
  assert.deepEqual((await client.query('SELECT version FROM supabase_migrations.schema_migrations ORDER BY version')).rows.map(r=>r.version),legacy50.migrations.map(m=>m.version));
  return backupWithProfile(legacy50Profile,client,...args);
}
export async function backupLegacy49Database(client,...args){
  assert.deepEqual((await client.query('SELECT version FROM supabase_migrations.schema_migrations ORDER BY version')).rows.map(r=>r.version),legacy49.migrations.map(m=>m.version));
  return backupWithProfile(legacy49Profile,client,...args);
}
export async function backupLegacy48Database(...args){return backupWithProfile(legacy48Profile,...args);}
export async function backupLegacy47Database(...args){return backupWithProfile(legacy47Profile,...args);}
export async function backupLegacy46Database(...args){return backupWithProfile(legacy46Profile,...args);}
export async function backupLegacy45Database(...args){return backupWithProfile(legacy45Profile,...args);}
export async function backupLegacy44Database(...args){return backupWithProfile(legacy44Profile,...args);}
export async function backupLegacy43Database(...args){return backupWithProfile(legacy43Profile,...args);}
export async function backupLegacy42Database(...args){return backupWithProfile(legacy42Profile,...args);}
// Explicit synthetic candidate profile; never relabel a50 dump as registered49.
// Existing current/legacy entry points retain their exact bounds and hashes.
async function booking50CandidateProfile(candidate){
  assert.equal(candidate.file,'20261030160000_confirmed_bookings.sql');
  const bytes=await readFile(join(candidate.directory,'supabase/migration-checksums.json')),value=JSON.parse(bytes);
  const frozen=JSON.parse(await readFile(join(root,'tests/support/registered49-migration-checksums.json')));
  assert.equal(value.migrations.length,50);assert.equal(frozen.migrations.length,49);assert.deepEqual(value.migrations.slice(0,49),frozen.migrations);
  assert.equal(hash(bytes),candidate.registrySha256);assert.equal(value.migrations.at(-1).file,candidate.file);assert.equal(value.migrations.at(-1).sha256,candidate.sha256);
  assert.equal(hash(await readFile(join(candidate.directory,'supabase/migrations',candidate.file))),candidate.sha256);
  return {profile:Object.freeze({schemaVersion:50,registrySha256:candidate.registrySha256}),versions:value.migrations.map(m=>m.version)};
}
export async function backupBooking50CandidateDatabase(candidate,client,...args){
  const checked=await booking50CandidateProfile(candidate);
  assert.deepEqual((await client.query('SELECT version FROM supabase_migrations.schema_migrations ORDER BY version')).rows.map(r=>r.version),checked.versions);
  return backupWithProfile(checked.profile,client,...args);
}
// Narrow disposable51 profile. Frozen50 remains separately identified and
// recoverable; never relabel a51 dump as the currently registered50 release.
async function booking51CandidateProfile(candidate){
  assert.equal(candidate.file,'20261102180000_booking_conflict_review.sql');
  const bytes=await readFile(join(candidate.directory,'supabase/migration-checksums.json')),value=JSON.parse(bytes),frozen=JSON.parse(await readFile(join(root,'tests/support/registered50-migration-checksums.json')));
  assert.equal(frozen.migrations.length,50);assert.equal(value.migrations.length,51);assert.deepEqual(value.migrations.slice(0,50),frozen.migrations);
  assert.equal(hash(bytes),candidate.registrySha256);assert.equal(value.migrations.at(-1).file,candidate.file);assert.equal(value.migrations.at(-1).sha256,candidate.sha256);
  assert.equal(hash(await readFile(join(candidate.directory,'supabase/migrations',candidate.file))),candidate.sha256);
  return {profile:Object.freeze({schemaVersion:51,registrySha256:candidate.registrySha256}),versions:value.migrations.map(m=>m.version)};
}
export async function backupBooking51CandidateDatabase(candidate,client,...args){
  const checked=await booking51CandidateProfile(candidate);
  assert.deepEqual((await client.query('SELECT version FROM supabase_migrations.schema_migrations ORDER BY version')).rows.map(r=>r.version),checked.versions);
  return backupWithProfile(checked.profile,client,...args);
}
export async function restoreBooking51CandidateDatabase(candidate,...args){return restoreWithProfile((await booking51CandidateProfile(candidate)).profile,...args);}
// Explicit52 construction profile. Never relabel a registered51 recovery point.
async function amendment52CandidateProfile(candidate){
  assert.equal(candidate.file,'20261103180000_quote_amendment_preparation.sql');
  const bytes=await readFile(join(candidate.directory,'supabase/migration-checksums.json')),value=JSON.parse(bytes);
  assert.equal(value.migrations.length,52);assert.deepEqual(value.migrations.slice(0,51),legacy51.migrations);
  assert.equal(hash(bytes),candidate.registrySha256);assert.equal(value.migrations.at(-1).file,candidate.file);assert.equal(value.migrations.at(-1).sha256,candidate.sha256);
  assert.equal(hash(await readFile(join(candidate.directory,'supabase/migrations',candidate.file))),candidate.sha256);
  return {profile:Object.freeze({schemaVersion:52,registrySha256:candidate.registrySha256}),versions:value.migrations.map(m=>m.version)};
}
export async function backupAmendment52CandidateDatabase(candidate,client,...args){
  const checked=await amendment52CandidateProfile(candidate);
  assert.deepEqual((await client.query('SELECT version FROM supabase_migrations.schema_migrations ORDER BY version')).rows.map(r=>r.version),checked.versions);
  return backupWithProfile(checked.profile,client,...args);
}
export async function restoreAmendment52CandidateDatabase(candidate,...args){return restoreWithProfile((await amendment52CandidateProfile(candidate)).profile,...args);}
async function amendment53CandidateProfile(candidate){
  assert.equal(candidate.file,'20261104180000_quote_amendment_acceptance.sql');
  const bytes=await readFile(join(candidate.directory,'supabase/migration-checksums.json')),value=JSON.parse(bytes);
  assert.equal(value.migrations.length,53);assert.deepEqual(value.migrations.slice(0,52),legacy52.migrations);
  assert.equal(hash(bytes),candidate.registrySha256);assert.equal(value.migrations.at(-1).file,candidate.file);assert.equal(value.migrations.at(-1).sha256,candidate.sha256);
  assert.equal(hash(await readFile(join(candidate.directory,'supabase/migrations',candidate.file))),candidate.sha256);
  return {profile:Object.freeze({schemaVersion:53,registrySha256:candidate.registrySha256}),versions:value.migrations.map(m=>m.version)};
}
export async function backupAmendment53CandidateDatabase(candidate,client,...args){
  const checked=await amendment53CandidateProfile(candidate);
  assert.deepEqual((await client.query('SELECT version FROM supabase_migrations.schema_migrations ORDER BY version')).rows.map(r=>r.version),checked.versions);
  return backupWithProfile(checked.profile,client,...args);
}
export async function restoreAmendment53CandidateDatabase(candidate,...args){return restoreWithProfile((await amendment53CandidateProfile(candidate)).profile,...args);}
export async function backupLegacy53Database(client,...args){
 assert.deepEqual((await client.query('SELECT version FROM supabase_migrations.schema_migrations ORDER BY version')).rows.map(row=>row.version),legacy53.migrations.map(row=>row.version));
 return backupWithProfile(legacy53Profile,client,...args);
}
export async function restoreLegacy53Database(...args){return restoreWithProfile(legacy53Profile,...args);}
export async function backupLegacy55Database(...args){return backupWithProfile(legacy55Profile,...args);}
export async function restoreLegacy55Database(...args){return restoreWithProfile(legacy55Profile,...args);}
export async function backupLegacy56Database(...args){return backupWithProfile(legacy56Profile,...args);}
export async function restoreLegacy56Database(...args){return restoreWithProfile(legacy56Profile,...args);}
export async function backupLegacy57Database(...args){return backupWithProfile(legacy57Profile,...args);}
export async function restoreLegacy57Database(...args){return restoreWithProfile(legacy57Profile,...args);}
export async function backupLegacy58Database(...args){return backupWithProfile(legacy58Profile,...args);}
export async function restoreLegacy58Database(...args){return restoreWithProfile(legacy58Profile,...args);}
export async function backupLegacy59Database(...args){return backupWithProfile(legacy59Profile,...args);}
export async function restoreLegacy59Database(...args){return restoreWithProfile(legacy59Profile,...args);}
export async function backupLegacy60Database(...args){return backupWithProfile(legacy60Profile,...args);}
export async function restoreLegacy60Database(...args){return restoreWithProfile(legacy60Profile,...args);}
export async function backupLegacy61Database(...args){return backupWithProfile(legacy61Profile,...args);}
export async function restoreLegacy61Database(...args){return restoreWithProfile(legacy61Profile,...args);}
export async function backupLegacy62Database(...args){return backupWithProfile(legacy62Profile,...args);}
export async function restoreLegacy62Database(...args){return restoreWithProfile(legacy62Profile,...args);}
export async function backupLegacy63Database(...args){return backupWithProfile(legacy63Profile,...args);}
export async function restoreLegacy63Database(...args){return restoreWithProfile(legacy63Profile,...args);}
export async function backupLegacy64Database(...args){return backupWithProfile(legacy64Profile,...args);}
export async function restoreLegacy64Database(...args){return restoreWithProfile(legacy64Profile,...args);}
export async function backupLegacy65Database(...args){return backupWithProfile(legacy65Profile,...args);}
export async function restoreLegacy65Database(...args){return restoreWithProfile(legacy65Profile,...args);}
export async function backupLegacy66Database(...args){return backupWithProfile(legacy66Profile,...args);}
export async function restoreLegacy66Database(...args){return restoreWithProfile(legacy66Profile,...args);}
export async function backupLegacy68Database(...args){return backupWithProfile(legacy68Profile,...args);}
export async function restoreLegacy68Database(...args){return restoreWithProfile(legacy68Profile,...args);}
export async function backupLegacy69Database(...args){return backupWithProfile(legacy69Profile,...args);}
export async function restoreLegacy69Database(...args){return restoreWithProfile(legacy69Profile,...args);}
export async function backupLegacy70Database(...args){return backupWithProfile(legacy70Profile,...args);}
export async function restoreLegacy70Database(...args){return restoreWithProfile(legacy70Profile,...args);}
export async function backupLegacy71Database(...args){return backupWithProfile(legacy71Profile,...args);}
export async function restoreLegacy71Database(...args){return restoreWithProfile(legacy71Profile,...args);}
export async function backupLegacy72Database(...args){return backupWithProfile(legacy72Profile,...args);}
export async function restoreLegacy72Database(...args){return restoreWithProfile(legacy72Profile,...args);}
export async function backupLegacy73Database(...args){return backupWithProfile(legacy73Profile,...args);}
export async function restoreLegacy73Database(...args){return restoreWithProfile(legacy73Profile,...args);}
export async function backupLegacy74Database(...args){return backupWithProfile(legacy74Profile,...args);}
export async function restoreLegacy74Database(...args){return restoreWithProfile(legacy74Profile,...args);}
async function field54CandidateProfile(candidate){
 assert.equal(candidate.file,'20261105180000_field_workspace.sql');
 const bytes=await readFile(join(candidate.directory,'supabase/migration-checksums.json')),value=JSON.parse(bytes);
 assert.equal(value.migrations.length,54);assert.deepEqual(value.migrations.slice(0,53),legacy53.migrations);assert.deepEqual(value.migrations.map(row=>row.version),field54Versions);
 assert.equal(hash(bytes),candidate.registrySha256);assert.equal(candidate.previousRegistrySha256,hash(legacy53Bytes));assert.equal(value.migrations.at(-1).file,candidate.file);assert.equal(value.migrations.at(-1).sha256,candidate.sha256);
 assert.equal(hash(await readFile(join(candidate.directory,'supabase/migrations',candidate.file))),candidate.sha256);
 return {profile:Object.freeze({schemaVersion:54,registrySha256:candidate.registrySha256}),versions:field54Versions};
}
export async function backupField54CandidateDatabase(candidate,client,...args){
 const checked=await field54CandidateProfile(candidate);assert.deepEqual((await client.query('SELECT version FROM supabase_migrations.schema_migrations ORDER BY version')).rows.map(row=>row.version),checked.versions);
 return backupWithProfile(checked.profile,client,...args);
}
export async function restoreField54CandidateDatabase(candidate,...args){return restoreWithProfile((await field54CandidateProfile(candidate)).profile,...args);}
const dropoffCandidateCoverage={
  ...legacy66Coverage,
  tables:[
    ...legacy66Coverage.tables,
    {table:'crest.custody_cases',scope:'business',
      required:['id','business_id','job_id','job_vehicle_id','vehicle_id','mode','version','state','current_event_id'],
      excluded:[],partialEvidenceGroup:null},
    {table:'crest.custody_events',scope:'business',
      required:['id','business_id','case_id','version','prior_version','action','effective_at','recorded_at',
        'person_snapshot','location_snapshot','notes','missing_photo_reason','created_by','operation_id','origin'],
      excluded:[],partialEvidenceGroup:null}
  ]
};
const dropoffCommandCoverage={
  ...dropoffCandidateCoverage,
  tables:[
    ...legacy66Coverage.tables,
    {...dropoffCandidateCoverage.tables.at(-2),required:[...dropoffCandidateCoverage.tables.at(-2).required,'authorization_config_id']},
    {...dropoffCandidateCoverage.tables.at(-1),required:[...dropoffCandidateCoverage.tables.at(-1).required,
      'acknowledgement_confirmed','condition_photo_id']},
    {table:'crest.custody_authorization_configs',scope:'business',
      required:['id','business_id','mode_version_id','acknowledgement_text','condition_photo_required'],
      excluded:[],partialEvidenceGroup:null},
    {table:'crest.custody_photo_attempts',scope:'business',
      required:['id','business_id','job_id','job_vehicle_id','vehicle_id','case_id','handoff_version','actor_id',
        'recovery_epoch','dispatch_id','declared_type','byte_size','reserved_at'],
      excluded:[],partialEvidenceGroup:null},
    {table:'crest.custody_photo_originals',scope:'business',
      required:['business_id','photo_id','detected_type','byte_size','sha256','validation_version','width','height',
        'display_width','display_height','bit_depth','preview_sha256','preview_byte_size','preview_width','preview_height','verified_at'],
      excluded:[],partialEvidenceGroup:null}
  ]
};
async function dropoffCandidateProfile(withCommands=false,withPolicy=false){
  assert.equal(legacy66Profile.schemaVersion,66);
  assert.equal(hash(legacy66Bytes),'f8b1e968201fba0d24b782a9fe3639f0ce6baeea2276eee98c0208ecd0eee28f');
  const proposal=await readFile(join(root,'planning/proposals/dropoff-custody-storage.sql'));
  const heldDropoffProposalSha256=hash(proposal);
  assert.equal(heldDropoffProposalSha256,'229d2ad7460ed9525e1179d3631cb5617eb077c00960cbf0ac19bc1b767ea58e');
  const profile={...legacy66Profile,heldDropoffProposalSha256};
  if(!withCommands)return profile;
  const heldDropoffCommandsSha256=hash(await readFile(join(root,'planning/proposals/dropoff-custody-commands.sql')));
  assert.equal(heldDropoffCommandsSha256,'e92c75c760b7611d8af1c7fb6d641d53c1b669b1c8503d551d869a2079459cf4');
  const heldDropoffPhotosSha256=hash(await readFile(join(root,'planning/proposals/dropoff-custody-photos.sql')));
  assert.equal(heldDropoffPhotosSha256,'3cb3deab2d85c08d8b2b5a0f91e15b86256d2c3e174e2bdb74ab029bc3876126');
  const commandProfile={...profile,heldDropoffCommandsSha256,heldDropoffPhotosSha256};
  if(!withPolicy)return commandProfile;
  const heldDropoffPolicySources={
    reads:'8e9817ac68e46cac6070b11973c8d755d78dab011e3cea9e8584e2251631a7e3',
    policy:'91ed3c4535d9834a89ac99b4f5c1c6dc87ed4f4aec5378f9af679a76fc11d185',
    originals:'17156abaa1319ecb2da7f7c9136a7f950dada870c2773343eec13ab9dabe77f6'
  };
  for(const [part,digest] of Object.entries(heldDropoffPolicySources)){
    assert.equal(hash(await readFile(join(root,'planning/proposals/dropoff-custody-'+part+'.sql'))),digest);
  }
  return {...commandProfile,heldDropoffPolicySources};
}
export async function backupDropoffCandidateDatabase(...args){
  return backupWithProfile(await dropoffCandidateProfile(),...args);
}
export async function restoreDropoffCandidateDatabase(...args){
  return restoreWithProfile(await dropoffCandidateProfile(),...args);
}
export async function backupDropoffCommandDatabase(...args){
  return backupWithProfile(await dropoffCandidateProfile(true),...args);
}
export async function restoreDropoffCommandDatabase(...args){
  return restoreWithProfile(await dropoffCandidateProfile(true),...args);
}
export async function backupDropoffPolicyDatabase(...args){
  return backupWithProfile(await dropoffCandidateProfile(true,true),...args);
}
export async function restoreDropoffPolicyDatabase(...args){
  return restoreWithProfile(await dropoffCandidateProfile(true,true),...args);
}
async function dropoffPhotoProfile(){
  const profile=await dropoffCandidateProfile(true,true);
  const heldDropoffPhotoAuthority=hash(await readFile(join(root,'planning/proposals/dropoff-custody-photo-commands.sql')));
  assert.equal(heldDropoffPhotoAuthority,'6aeda567169e88aa1daad516064a4635faeb37dc3b94a6c265b612604a449f74');
  return {...profile,heldDropoffPhotoAuthority};
}
export async function backupDropoffPhotoDatabase(client,url,directory,recipient,objectCapture){
  assert(objectCapture);
  return backupWithProfile(await dropoffPhotoProfile(),client,url,directory,recipient,undefined,objectCapture);
}
export async function restoreDropoffPhotoDatabase(directory,identity,url,restoreObjects){
  assert.equal(typeof restoreObjects,'function');
  return restoreWithProfile(await dropoffPhotoProfile(),directory,identity,url,restoreObjects);
}
async function dropoffPhotoAccessProfile(){
  const profile=await dropoffPhotoProfile();
  const sourceSha256=hash(await readFile(join(root,'planning/proposals/dropoff-custody-photo-access.sql')));
  assert.equal(sourceSha256,'8cecaee637196581da81af56ba7bb3f6de83c2d5eb297395a463fa87baa4dd13');
  return {...profile,heldDropoffPhotoAccess:sourceSha256};
}
export async function backupDropoffPhotoAccessDatabase(client,url,directory,recipient,objectCapture){
  assert(objectCapture);
  return backupWithProfile(await dropoffPhotoAccessProfile(),client,url,directory,recipient,undefined,objectCapture);
}
export async function restoreDropoffPhotoAccessDatabase(directory,identity,url,restoreObjects){
  assert.equal(typeof restoreObjects,'function');
  return restoreWithProfile(await dropoffPhotoAccessProfile(),directory,identity,url,restoreObjects);
}
async function dropoffWorkProfile(){
  const profile=await dropoffPhotoAccessProfile();
  const heldDropoffWorkSources={
    work:'a50f9d3627a190ee67d071fc1bfb8829145e70af0e39dbd4a12af225a3e73f9e',
    completion:'f5b2a8255932e558d10cd401a7dce5ad6e7db8c01f2ad704d60b7ee007f50d04',
    queue:'11d0a126e7639e64426b4cb5b12ede3f5ced0c22728a118fb94df3f1e052b25b'
  };
  for(const [part,digest] of Object.entries(heldDropoffWorkSources)){
    assert.equal(hash(await readFile(join(root,'planning/proposals/dropoff-custody-'+part+'.sql'))),digest);
  }
  return {...profile,heldDropoffWorkSources};
}
export async function backupDropoffWorkDatabase(client,url,directory,recipient,objectCapture){
  assert(objectCapture);
  return backupWithProfile(await dropoffWorkProfile(),client,url,directory,recipient,undefined,objectCapture);
}
export async function restoreDropoffWorkDatabase(directory,identity,url,restoreObjects){
  assert.equal(typeof restoreObjects,'function');
  return restoreWithProfile(await dropoffWorkProfile(),directory,identity,url,restoreObjects);
}
async function dropoff67RecoveryProfile(candidate){
  const frozenBytes=await readFile(join(root,'tests/support/registered66-migration-checksums.json'));
  assert.equal(hash(frozenBytes),'f8b1e968201fba0d24b782a9fe3639f0ce6baeea2276eee98c0208ecd0eee28f');
  const frozen=JSON.parse(frozenBytes),bytes=await readFile(join(candidate.directory,'supabase/migration-checksums.json'));
  const registered=JSON.parse(bytes);assert.equal(registered.migrations.length,67);
  assert.deepEqual(registered.migrations.slice(0,66),frozen.migrations);
  assert.equal(candidate.file,'20261121180000_dropoff_custody.sql');
  assert.equal(hash(bytes),candidate.registrySha256);
  assert.equal(registered.migrations.at(-1).file,candidate.file);
  assert.equal(registered.migrations.at(-1).sha256,candidate.sha256);
  assert.equal(hash(await readFile(join(candidate.directory,'supabase/migrations',candidate.file))),candidate.sha256);
  return {profile:Object.freeze({schemaVersion:67,registrySha256:candidate.registrySha256,
    heldCustody67MigrationSha256:candidate.sha256}),
    versions:registered.migrations.map(row=>row.version),coverage:{...dropoffCommandCoverage,migrationCount:67}};
}
export async function backupDropoff67CandidateDatabase(candidate,client,url,directory,recipient,objectCapture){
  assert(objectCapture);const checked=await dropoff67RecoveryProfile(candidate);
  return backupWithProfile(checked.profile,client,url,directory,recipient,undefined,objectCapture,checked);
}
export async function restoreDropoff67CandidateDatabase(candidate,directory,identity,url,restoreObjects){
  assert.equal(typeof restoreObjects,'function');
  return restoreWithProfile((await dropoff67RecoveryProfile(candidate)).profile,directory,identity,url,restoreObjects);
}
async function pickupReturnRecoveryProfile(failures){
  assert.equal(typeof failures,'boolean');
  const heldPickupReturnSources={
    'worksite-transport':'948e6c903586167ff906f34c6e031f7d562b9aa0ab7d35697e0340faeb7e7e1c',
    'work-session':'a70c019dfd0b156a39d82ee6dedbe1e91725ae5974364d6fe0031877f33d3c49',
    'custody-release':'28a694b7dcd026ed1ff1b30614ec461e719245a2be546f1f9f5e7d9ff7efb4db',
    'return-source':'52d0caa6d202d0870d83c14060fc7595290dfba773409eb85ef083c7cba19aa3',
    ...failures?{
      'return-failure':'05c10c2f0b4ae39b893f9092729dd75b331db6533c4a9b022677a8960f4ae9c1',
      'return-failure-source':'5a0fada6851b13bee6e8491a2678087c7c524cc66af7560e85cae9b78d47fd93',
      'return-queue':'a8ab5c6e66a90591cc240935fb9d2f6aa4c44f4502ad1122347bafd726902ab2'
    }:{}
  };
  for(const [part,digest] of Object.entries(heldPickupReturnSources)){
    assert.equal(hash(await readFile(join(root,'planning/proposals/pickup-'+part+'.sql'))),digest);
  }
  const tables=legacy69Coverage.tables.map(entry=>entry.table==='crest_private.pickup_photo_slots'
    ? {...entry,required:[...entry.required,'return_collection_id']} : entry);
  tables.push({table:'crest_private.pickup_custody_releases',scope:'business',required:[
    'id','business_id','collection_id','job_id','job_vehicle_id','vehicle_id','policy_id','return_leg_version_id',
    'job_version','effective_at','recorded_at','person_snapshot','location_snapshot','notes','missing_photo_reason',
    'condition_photo_id','acknowledgement_confirmed','created_by','operation_id'
  ],excluded:[],partialEvidenceGroup:null});
  if(failures)tables.push({table:'crest_private.pickup_return_failures',scope:'business',required:[
    'id','business_id','collection_id','return_leg_version_id','job_version','reason','recorded_at','created_by','operation_id'
  ],excluded:[],partialEvidenceGroup:null});
  return {profile:{...legacy69Profile,heldPickupReturnSources},versions:legacy69.migrations.map(row=>row.version),
    coverage:{...legacy69Coverage,tables}};
}
export async function backupPickupReturnCandidateDatabase(client,url,directory,recipient,objectCapture,{failures=false}={}){
  assert(objectCapture);const checked=await pickupReturnRecoveryProfile(failures);
  return backupWithProfile(checked.profile,client,url,directory,recipient,undefined,objectCapture,checked);
}
export async function restorePickupReturnCandidateDatabase(directory,identity,url,restoreObjects,{failures=false}={}){
  assert.equal(typeof restoreObjects,'function');
  return restoreWithProfile((await pickupReturnRecoveryProfile(failures)).profile,directory,identity,url,restoreObjects);
}
async function financeAccountsRecoveryProfile() {
  const heldFinanceAccountsSha256='9ae3cec08432dd15958bef225e074433387e31da9814ba42ac34d3a1e60878f6';
  const heldFinanceAccountCommandsSha256='55a6b43144bf4d6e806c50c2910279f8788e37d0911e0672a8486ee88ec5e11d';
  const heldFinanceAccountMappingsSha256='d3feafea6cebdd333f0f73a7a6a38ff006cb8c66d7502a35acc32c4d48e184a6';
  assert.equal(hash(await readFile(join(root,'planning/proposals/finance-accounts.sql'))),heldFinanceAccountsSha256);
  assert.equal(hash(await readFile(join(root,'planning/proposals/finance-account-commands.sql'))),heldFinanceAccountCommandsSha256);
  assert.equal(hash(await readFile(join(root,'planning/proposals/finance-account-mappings.sql'))),heldFinanceAccountMappingsSha256);
  const tables=Object.entries(financeAccountSourceColumns).map(([name,columns])=>({
    table:'crest.'+name,scope:'business',required:[...columns],excluded:[],partialEvidenceGroup:null
  }));
  tables.push({table:'crest_private.finance_controls',scope:'business',
    required:['id','business_id','recovery_authority_id','created_at','created_by','origin'],excluded:[],partialEvidenceGroup:null});
  return {profile:{...legacy70Profile,heldFinanceAccountsSha256,heldFinanceAccountCommandsSha256,heldFinanceAccountMappingsSha256},versions:legacy70.migrations.map(row=>row.version),
    coverage:{...legacy70Coverage,tables:[...legacy70Coverage.tables,...tables]}};
}
export async function backupFinanceAccountsCandidateDatabase(client,url,directory,recipient) {
  const checked=await financeAccountsRecoveryProfile();
  return backupWithProfile(checked.profile,client,url,directory,recipient,undefined,undefined,checked);
}
export async function restoreFinanceAccountsCandidateDatabase(directory,identity,url) {
  return restoreWithProfile((await financeAccountsRecoveryProfile()).profile,directory,identity,url);
}
export async function backupLegacy75Database(...args){return backupWithProfile(legacy75Profile,...args);}
export async function restoreLegacy75Database(...args){return restoreWithProfile(legacy75Profile,...args);}
export async function backupLegacy76Database(...args){return backupWithProfile(legacy76Profile,...args);}
export async function restoreLegacy76Database(...args){return restoreWithProfile(legacy76Profile,...args);}
export async function backupLegacy77Database(client,url,directory,recipient,duringSnapshot,objectCapture){
  return backupWithProfile(legacy77Profile,client,url,directory,recipient,duringSnapshot,objectCapture,
    {profile:legacy77Profile,versions:legacy77.migrations.map(row=>row.version),coverage:legacy77Coverage});
}
export async function restoreLegacy77Database(...args){return restoreWithProfile(legacy77Profile,...args);}
export async function backupLegacy78Database(client,url,directory,recipient,duringSnapshot,objectCapture){
  return backupWithProfile(legacy78Profile,client,url,directory,recipient,duringSnapshot,objectCapture,
    {profile:legacy78Profile,versions:legacy78.migrations.map(row=>row.version),coverage:legacy78Coverage});
}
export async function restoreLegacy78Database(...args){return restoreWithProfile(legacy78Profile,...args);}
export async function backupLegacy80Database(client,url,directory,recipient,duringSnapshot,objectCapture){
  return backupWithProfile(legacy80Profile,client,url,directory,recipient,duringSnapshot,objectCapture,
    {profile:legacy80Profile,versions:legacy80.migrations.map(row=>row.version),coverage:legacy80Coverage});
}
export async function restoreLegacy80Database(...args){return restoreWithProfile(legacy80Profile,...args);}

async function unapplication81RecoveryProfile(candidate){
  assert.equal(candidate.file,unapplication81File);
  assert.equal(candidate.previousRegistrySha256,legacy80Profile.registrySha256);
  const registryBytes=await readFile(join(candidate.directory,'supabase/migration-checksums.json'));
  const candidateRegistry=JSON.parse(registryBytes);
  assert.equal(hash(registryBytes),candidate.registrySha256);
  assert.deepEqual(candidateRegistry.migrations,[...legacy80.migrations,
    {version:unapplication81Version,file:candidate.file,sha256:candidate.sha256}]);
  const migration=await readFile(join(candidate.directory,'supabase/migrations',candidate.file));
  assert.equal(hash(migration),candidate.sha256);
  assert.equal(migration.length,candidate.bytes);
  assert.deepEqual(candidate.parts.map(part=>part.path),unapplication81Files.map(name=>'planning/proposals/'+name+'.sql'));
  for(const part of candidate.parts){
    const original=await readFile(join(root,part.path));
    assert.equal(hash(original),part.sha256);
    assert.equal(original.length,part.bytes);
    assert(migration.subarray(part.offset,part.offset+part.bytes).equals(original));
  }
  const dictionaryPart=candidate.parts.find(part=>part.path.endsWith('finance-allocation-unapply-source.sql'));
  const dictionary=migration.subarray(dictionaryPart.offset,dictionaryPart.offset+dictionaryPart.bytes).toString('utf8').split('$dictionary$')[1];
  const tables=new Map([...dictionary.matchAll(/\('([a-z_]+)', ARRAY\[([\s\S]*?)\]\)/g)].map(([,name,fields])=>
    ['crest.'+name,[...fields.matchAll(/'([a-z_]+):[^']+'/g)].map(([,column])=>column)]));
  assert.equal(tables.size,6);
  const declared=legacy80Coverage.tables.map(entry=>{
    const fields=tables.get(entry.table);
    if(!fields)return entry;
    assert.deepEqual(fields.slice(0,entry.required.length),entry.required);
    tables.delete(entry.table);
    return {...entry,required:fields};
  });
  assert.deepEqual([...tables.keys()],['crest.allocation_unapplications','crest.customer_fund_lots']);
  for(const [table,required] of tables)declared.push({table,scope:'business',required,excluded:[],partialEvidenceGroup:null});
  const coverage={...legacy80Coverage,migrationCount:81,tables:declared};
  assert.deepEqual(candidate.coverage,coverage);
  return {profile:Object.freeze({schemaVersion:81,registrySha256:candidate.registrySha256,heldUnapplicationMigrationSha256:candidate.sha256}),
    versions:candidateRegistry.migrations.map(row=>row.version),coverage};
}
export async function backupUnapplication81CandidateDatabase(candidate,client,url,directory,recipient){
  const checked=await unapplication81RecoveryProfile(candidate);
  return backupWithProfile(checked.profile,client,url,directory,recipient,undefined,undefined,checked);
}
export async function restoreUnapplication81CandidateDatabase(candidate,directory,identity,url){
  return restoreWithProfile((await unapplication81RecoveryProfile(candidate)).profile,directory,identity,url);
}

const legacy81Profile=Object.freeze({schemaVersion:81,registrySha256:fundApplication82PriorRegistrySha256});
export async function backupLegacy81Database(client,url,directory,recipient){
  const {registry,coverage}=await readFrozen81(root);
  return backupWithProfile(legacy81Profile,client,url,directory,recipient,undefined,undefined,
    {profile:legacy81Profile,versions:registry.migrations.map(row=>row.version),coverage});
}
export async function restoreLegacy81Database(...args){return restoreWithProfile(legacy81Profile,...args);}

async function fundApplication82RecoveryProfile(candidate){
  const {registry,coverage:baseline}=await readFrozen81(root);
  assert.equal(candidate.file,fundApplication82File);
  assert.equal(candidate.previousRegistrySha256,legacy81Profile.registrySha256);
  const registryBytes=await readFile(join(candidate.directory,'supabase/migration-checksums.json'));
  const candidateRegistry=JSON.parse(registryBytes);
  assert.equal(hash(registryBytes),candidate.registrySha256);
  assert.deepEqual(candidateRegistry.migrations,[...registry.migrations,
    {version:fundApplication82Version,file:candidate.file,sha256:candidate.sha256}]);
  const migration=await readFile(join(candidate.directory,'supabase/migrations',candidate.file));
  assert.equal(hash(migration),candidate.sha256);
  assert.equal(migration.length,candidate.bytes);
  assert.deepEqual(candidate.parts.map(part=>part.path),fundApplication82Parts.map(name=>'planning/proposals/'+name+'.sql'));
  for(const part of candidate.parts){
    const original=await readFile(join(root,part.path));
    assert.equal(hash(original),part.sha256);
    assert.equal(original.length,part.bytes);
    assert(migration.subarray(part.offset,part.offset+part.bytes).equals(original));
  }
  const dictionaryPart=candidate.parts.find(part=>part.path.endsWith('finance-funds-apply-source.sql'));
  const dictionary=migration.subarray(dictionaryPart.offset,dictionaryPart.offset+dictionaryPart.bytes).toString('utf8').split('$dictionary$')[1];
  const tables=new Map([...dictionary.matchAll(/\('([a-z_]+)', ARRAY\[([\s\S]*?)\]\)/g)].map(([,name,fields])=>
    ['crest.'+name,[...fields.matchAll(/'([a-z_]+):[^']+'/g)].map(([,column])=>column)]));
  assert.equal(tables.size,5);
  const declared=baseline.tables.map(entry=>{
    const fields=tables.get(entry.table);
    if(!fields)return entry;
    assert.deepEqual(fields.slice(0,entry.required.length),entry.required);
    tables.delete(entry.table);
    return {...entry,required:fields};
  });
  assert.deepEqual([...tables.keys()],['crest.customer_fund_applications']);
  for(const [table,required] of tables)declared.push({table,scope:'business',required,excluded:[],partialEvidenceGroup:null});
  const coverage={...baseline,migrationCount:82,tables:declared};
  assert.deepEqual(candidate.coverage,coverage);
  return {profile:Object.freeze({schemaVersion:82,registrySha256:candidate.registrySha256,heldFundApplicationMigrationSha256:candidate.sha256}),
    versions:candidateRegistry.migrations.map(row=>row.version),coverage};
}
export async function backupFundApplication82CandidateDatabase(candidate,client,url,directory,recipient){
  const checked=await fundApplication82RecoveryProfile(candidate);
  return backupWithProfile(checked.profile,client,url,directory,recipient,undefined,undefined,checked);
}
export async function restoreFundApplication82CandidateDatabase(candidate,directory,identity,url){
  return restoreWithProfile((await fundApplication82RecoveryProfile(candidate)).profile,directory,identity,url);
}

const legacy82Profile=Object.freeze({schemaVersion:82,registrySha256:heldTip83PriorRegistrySha256});
export async function backupLegacy82Database(client,url,directory,recipient){
  const {registry,coverage}=await readFrozen82(root);
  return backupWithProfile(legacy82Profile,client,url,directory,recipient,undefined,undefined,
    {profile:legacy82Profile,versions:registry.migrations.map(row=>row.version),coverage});
}
export async function restoreLegacy82Database(...args){return restoreWithProfile(legacy82Profile,...args);}

async function heldTip83RecoveryProfile(candidate,appendedDirectory){
  const {registry,coverage:baseline}=await readFrozen82(root);
  assert.equal(candidate.file,heldTip83File);
  assert.equal(candidate.previousRegistrySha256,legacy82Profile.registrySha256);
  const registeredBytes=await readFile(join(candidate.directory,'supabase/migration-checksums.json'));
  const candidateRegistry=JSON.parse(registeredBytes);
  if(appendedDirectory){
    assert.equal(candidate.directory,appendedDirectory);
    candidateRegistry.migrations=candidateRegistry.migrations.slice(0,83);
  }
  const registryBytes=appendedDirectory?Buffer.from(JSON.stringify(candidateRegistry,null,2)+'\n'):registeredBytes;
  assert.equal(hash(registryBytes),candidate.registrySha256);
  assert.deepEqual(candidateRegistry.migrations,[...registry.migrations,
    {version:heldTip83Version,file:candidate.file,sha256:candidate.sha256}]);
  const migration=await readFile(join(candidate.directory,'supabase/migrations',candidate.file));
  assert.equal(hash(migration),candidate.sha256);
  assert.equal(migration.length,candidate.bytes);
  assert.deepEqual(candidate.parts.map(part=>part.path),heldTip83Parts.map(name=>'planning/proposals/'+name+'.sql'));
  for(const part of candidate.parts){
    const original=await readFile(join(root,part.path));
    assert.equal(hash(original),part.sha256);
    assert.equal(original.length,part.bytes);
    assert(migration.subarray(part.offset,part.offset+part.bytes).equals(original));
  }
  const dictionaryPart=candidate.parts.find(part=>part.path.endsWith('finance-held-tip-source.sql'));
  const dictionary=migration.subarray(dictionaryPart.offset,dictionaryPart.offset+dictionaryPart.bytes).toString('utf8').split('$dictionary$')[1];
  const tables=new Map([...dictionary.matchAll(/\('([a-z_]+)', ARRAY\[([\s\S]*?)\]\)/g)].map(([,name,fields])=>
    ['crest.'+name,[...fields.matchAll(/'([a-z_]+):[^']+'/g)].map(([,column])=>column)]));
  assert.equal(tables.size,6);
  const declared=baseline.tables.map(entry=>{
    const fields=tables.get(entry.table);
    if(!fields)return entry;
    assert.deepEqual(fields.slice(0,entry.required.length),entry.required);
    tables.delete(entry.table);
    return {...entry,required:fields};
  });
  assert.deepEqual([...tables.keys()],['crest.tip_realizations','crest.fund_lot_range_consumptions']);
  for(const [table,required] of tables)declared.push({table,scope:'business',required,excluded:[],partialEvidenceGroup:null});
  const coverage={...baseline,migrationCount:83,tables:declared};
  assert.deepEqual(candidate.coverage,coverage);
  return {profile:Object.freeze({schemaVersion:83,registrySha256:candidate.registrySha256,heldTipMigrationSha256:candidate.sha256}),
    versions:candidateRegistry.migrations.map(row=>row.version),coverage};
}
export async function backupHeldTip83CandidateDatabase(candidate,client,url,directory,recipient){
  const checked=await heldTip83RecoveryProfile(candidate);
  return backupWithProfile(checked.profile,client,url,directory,recipient,undefined,undefined,checked);
}
export async function restoreHeldTip83CandidateDatabase(candidate,directory,identity,url){
  return restoreWithProfile((await heldTip83RecoveryProfile(candidate)).profile,directory,identity,url);
}

export async function backupHeldTip83ForCreditBaseline(candidate,client,url,directory,recipient){
  const checked=await heldTip83RecoveryProfile(candidate.previous,candidate.directory);
  return backupWithProfile(checked.profile,client,url,directory,recipient,undefined,undefined,checked);
}
export async function restoreHeldTip83ForCreditBaseline(candidate,directory,identity,url){
  const checked=await heldTip83RecoveryProfile(candidate.previous,candidate.directory);
  return restoreWithProfile(checked.profile,directory,identity,url);
}

async function invoiceCredit84RecoveryProfile(candidate,appendedDirectory){
  const previous=await heldTip83RecoveryProfile(candidate.previous,candidate.directory);
  const baseline=previous.coverage;
  assert.equal(candidate.file,invoiceCredit84File);
  assert.equal(candidate.previousRegistrySha256,previous.profile.registrySha256);
  assert.equal(candidate.previousRegistrySha256,invoiceCredit84PriorRegistrySha256);
  const registeredBytes=await readFile(join(candidate.directory,'supabase/migration-checksums.json'));
  const candidateRegistry=JSON.parse(registeredBytes);
  if(appendedDirectory){
    assert.equal(candidate.directory,appendedDirectory);
    candidateRegistry.migrations=candidateRegistry.migrations.slice(0,84);
  }
  const registryBytes=appendedDirectory?Buffer.from(JSON.stringify(candidateRegistry,null,2)+'\n'):registeredBytes;
  assert.equal(hash(registryBytes),candidate.registrySha256);
  assert.deepEqual(candidateRegistry.migrations.slice(0,83).map(row=>row.version),previous.versions);
  assert.deepEqual(candidateRegistry.migrations.slice(83),[{version:invoiceCredit84Version,file:candidate.file,sha256:candidate.sha256}]);
  const migration=await readFile(join(candidate.directory,'supabase/migrations',candidate.file));
  assert.equal(hash(migration),candidate.sha256);
  assert.equal(migration.length,candidate.bytes);
  assert.deepEqual(candidate.parts.map(part=>part.path),invoiceCredit84Parts.map(name=>'planning/proposals/'+name+'.sql'));
  for(const part of candidate.parts){
    const original=await readFile(join(root,part.path));
    assert.equal(hash(original),part.sha256);
    assert.equal(original.length,part.bytes);
    assert(migration.subarray(part.offset,part.offset+part.bytes).equals(original));
  }
  const dictionaryPart=candidate.parts.find(part=>part.path.endsWith('finance-invoice-credit-source.sql'));
  const dictionary=migration.subarray(dictionaryPart.offset,dictionaryPart.offset+dictionaryPart.bytes).toString('utf8').split('$dictionary$')[1];
  const tables=new Map([...dictionary.matchAll(/\('([a-z_]+)', ARRAY\[([\s\S]*?)\]\)/g)].map(([,name,fields])=>
    ['crest.'+name,[...fields.matchAll(/'([a-z_]+):[^']+'/g)].map(([,column])=>column)]));
  assert.equal(tables.size,5);
  const declared=baseline.tables.map(entry=>{
    const fields=tables.get(entry.table);
    if(!fields)return entry;
    assert.deepEqual(fields.slice(0,entry.required.length),entry.required);
    tables.delete(entry.table);
    return {...entry,required:fields};
  });
  assert.deepEqual([...tables.keys()],['crest.invoice_credits']);
  for(const [table,required] of tables)declared.push({table,scope:'business',required,excluded:[],partialEvidenceGroup:null});
  const coverage={...baseline,migrationCount:84,tables:declared};
  assert.deepEqual(candidate.coverage,coverage);
  return {profile:Object.freeze({schemaVersion:84,registrySha256:candidate.registrySha256,heldInvoiceCreditMigrationSha256:candidate.sha256}),
    versions:candidateRegistry.migrations.map(row=>row.version),coverage};
}
export async function backupInvoiceCredit84CandidateDatabase(candidate,client,url,directory,recipient){
  const checked=await invoiceCredit84RecoveryProfile(candidate);
  return backupWithProfile(checked.profile,client,url,directory,recipient,undefined,undefined,checked);
}
export async function restoreInvoiceCredit84CandidateDatabase(candidate,directory,identity,url){
  return restoreWithProfile((await invoiceCredit84RecoveryProfile(candidate)).profile,directory,identity,url);
}

export async function backupInvoiceCredit84ForPairedBaseline(candidate,client,url,directory,recipient){
  const checked=await invoiceCredit84RecoveryProfile(candidate.previous,candidate.directory);
  return backupWithProfile(checked.profile,client,url,directory,recipient,undefined,undefined,checked);
}
export async function restoreInvoiceCredit84ForPairedBaseline(candidate,directory,identity,url){
  const checked=await invoiceCredit84RecoveryProfile(candidate.previous,candidate.directory);
  return restoreWithProfile(checked.profile,directory,identity,url);
}

async function pairedInvoiceCredit85RecoveryProfile(candidate){
  const previous=await invoiceCredit84RecoveryProfile(candidate.previous,candidate.directory);
  const baseline=previous.coverage;
  assert.equal(candidate.file,pairedInvoiceCredit85File);
  assert.equal(candidate.previousRegistrySha256,previous.profile.registrySha256);
  assert.equal(candidate.previousRegistrySha256,pairedInvoiceCredit85PriorRegistrySha256);
  const registryBytes=await readFile(join(candidate.directory,'supabase/migration-checksums.json'));
  const candidateRegistry=JSON.parse(registryBytes);
  assert.equal(hash(registryBytes),candidate.registrySha256);
  assert.deepEqual(candidateRegistry.migrations.slice(0,84).map(row=>row.version),previous.versions);
  assert.deepEqual(candidateRegistry.migrations.slice(84),[{version:pairedInvoiceCredit85Version,file:candidate.file,sha256:candidate.sha256}]);
  const migration=await readFile(join(candidate.directory,'supabase/migrations',candidate.file));
  assert.equal(hash(migration),candidate.sha256);
  assert.equal(migration.length,candidate.bytes);
  assert.deepEqual(candidate.parts.map(part=>part.path),pairedInvoiceCredit85Parts.map(name=>'planning/proposals/'+name+'.sql'));
  for(const part of candidate.parts){
    const original=await readFile(join(root,part.path));
    assert.equal(hash(original),part.sha256);
    assert.equal(original.length,part.bytes);
    assert(migration.subarray(part.offset,part.offset+part.bytes).equals(original));
  }
  const dictionaryPart=candidate.parts.find(part=>part.path.endsWith('finance-invoice-credit-paired-source.sql'));
  const dictionary=migration.subarray(dictionaryPart.offset,dictionaryPart.offset+dictionaryPart.bytes).toString('utf8').split('$dictionary$')[1];
  const tables=new Map([...dictionary.matchAll(/\('([a-z_]+)',\s*ARRAY\[([\s\S]*?)\]\)/g)].map(([,name,fields])=>
    ['crest.'+name,[...fields.matchAll(/'([a-z_]+):[^']+'/g)].map(([,column])=>column)]));
  assert.equal(tables.size,1);
  const declared=baseline.tables.map(entry=>{
    const fields=tables.get(entry.table);
    if(!fields)return entry;
    assert.deepEqual(fields.slice(0,entry.required.length),entry.required);
    tables.delete(entry.table);
    return {...entry,required:fields};
  });
  assert.deepEqual([...tables.keys()],['crest.paired_invoice_credit_releases']);
  for(const [table,required] of tables)declared.push({table,scope:'business',required,excluded:[],partialEvidenceGroup:null});
  const coverage={...baseline,migrationCount:85,tables:declared};
  assert.deepEqual(candidate.coverage,coverage);
  return {profile:Object.freeze({schemaVersion:85,registrySha256:candidate.registrySha256,heldPairedInvoiceCreditMigrationSha256:candidate.sha256}),
    versions:candidateRegistry.migrations.map(row=>row.version),coverage};
}
export async function backupPairedInvoiceCredit85CandidateDatabase(candidate,client,url,directory,recipient){
  const checked=await pairedInvoiceCredit85RecoveryProfile(candidate);
  return backupWithProfile(checked.profile,client,url,directory,recipient,undefined,undefined,checked);
}
export async function restorePairedInvoiceCredit85CandidateDatabase(candidate,directory,identity,url){
  return restoreWithProfile((await pairedInvoiceCredit85RecoveryProfile(candidate)).profile,directory,identity,url);
}

async function serviceRefundRecoveryProfile(candidate){
  assert.equal(candidate.file,serviceRefundFile);
  assert.equal(hash(candidate.priorRegistry),serviceRefundPriorRegistrySha256);
  const prior=JSON.parse(candidate.priorRegistry);
  const registry=await readFile(join(candidate.directory,'supabase/migration-checksums.json'));
  assert.equal(hash(registry),candidate.registrySha256);
  const {migrations}=JSON.parse(registry);
  assert.deepEqual(migrations,[...prior.migrations,{version:serviceRefundVersion,file:candidate.file,sha256:candidate.sha256}]);
  const migration=await readFile(join(candidate.directory,'supabase/migrations',candidate.file));
  assert.equal(hash(migration),candidate.sha256);
  assert.equal(migration.length,candidate.bytes);
  assert.deepEqual(candidate.parts.map(part=>part.path),serviceRefundParts);
  for(const {path,offset,bytes,sha256} of candidate.parts){
    const original=await readFile(join(root,path));
    assert.equal(hash(original),sha256);
    assert.equal(original.length,bytes);
    assert(migration.subarray(offset,offset+bytes).equals(original));
  }
  assert.equal(candidate.baseline.migrationCount,85);
  const coverage=serviceRefundCoverage(candidate.baseline);
  assert.deepEqual(candidate.coverage,coverage);
  const profile=Object.freeze({schemaVersion:86,registrySha256:candidate.registrySha256,heldServiceRefundMigrationSha256:candidate.sha256});
  return {profile,versions:migrations.map(row=>row.version),coverage};
}
export async function backupServiceRefundCandidateDatabase(candidate,client,url,directory,recipient){
  const checked=await serviceRefundRecoveryProfile(candidate);
  return backupWithProfile(checked.profile,client,url,directory,recipient,undefined,undefined,checked);
}
export async function restoreServiceRefundCandidateDatabase(candidate,directory,identity,url){
  return restoreWithProfile((await serviceRefundRecoveryProfile(candidate)).profile,directory,identity,url);
}

export async function backupGoogleCalendarCandidateDatabase(candidate,client,url,directory,recipient){
  const checked=await googleCalendarCandidateRecoveryProfile(candidate,root);
  return backupWithProfile(checked.profile,client,url,directory,recipient,undefined,undefined,checked);
}
export async function restoreGoogleCalendarCandidateDatabase(candidate,directory,identity,url){
  return restoreWithProfile((await googleCalendarCandidateRecoveryProfile(candidate,root)).profile,directory,identity,url);
}

export async function backupExcessReturnCandidateDatabase(candidate,client,url,directory,recipient){
  const checked=await excessReturnCandidateRecoveryProfile(candidate,root);
  return backupWithProfile(checked.profile,client,url,directory,recipient,undefined,undefined,checked);
}
export async function restoreExcessReturnCandidateDatabase(candidate,directory,identity,url){
  return restoreWithProfile((await excessReturnCandidateRecoveryProfile(candidate,root)).profile,directory,identity,url);
}
export async function backupTipReturnCandidateDatabase(candidate,client,url,directory,recipient){
  const checked=await tipReturnCandidateRecoveryProfile(candidate,root);
  return backupWithProfile(checked.profile,client,url,directory,recipient,undefined,undefined,checked);
}
export async function restoreTipReturnCandidateDatabase(candidate,directory,identity,url){
  return restoreWithProfile((await tipReturnCandidateRecoveryProfile(candidate,root)).profile,directory,identity,url);
}
export async function backupCollectionFailureDatabase(candidate,client,url,directory,recipient){
  const checked=await collectionFailureRecoveryProfile(candidate,root);
  return backupWithProfile(checked.profile,client,url,directory,recipient,undefined,undefined,checked);
}
export async function restoreCollectionFailureDatabase(candidate,directory,identity,url){
  return restoreWithProfile((await collectionFailureRecoveryProfile(candidate,root)).profile,directory,identity,url);
}
export async function backupRefundTransferDatabase(candidate,client,url,directory,recipient){
  const checked=await refundTransferRecoveryProfile(candidate,root);
  return backupWithProfile(checked.profile,client,url,directory,recipient,undefined,undefined,checked);
}
export async function restoreRefundTransferDatabase(candidate,directory,identity,url){
  return restoreWithProfile((await refundTransferRecoveryProfile(candidate,root)).profile,directory,identity,url);
}
export async function backupDirectReceiptTipDatabase(candidate,client,url,directory,recipient){
  const checked=await directReceiptTipRecoveryProfile(candidate,root);
  return backupWithProfile(checked.profile,client,url,directory,recipient,undefined,undefined,checked);
}
export async function restoreDirectReceiptTipDatabase(candidate,directory,identity,url){
  return restoreWithProfile((await directReceiptTipRecoveryProfile(candidate,root)).profile,directory,identity,url);
}

export async function backupRefundTransferFeeDatabase(candidate,prior,client,url,directory,recipient){
  const checked=await refundTransferFeeRecoveryProfile(candidate,prior,root);
  return backupWithProfile(checked.profile,client,url,directory,recipient,undefined,undefined,checked);
}
export async function restoreRefundTransferFeeDatabase(candidate,prior,directory,identity,url){
  return restoreWithProfile((await refundTransferFeeRecoveryProfile(candidate,prior,root)).profile,directory,identity,url);
}

export async function backupCollectionFailureRecreditDatabase(candidate,prior,directTip,client,url,directory,recipient){
  const checked=await collectionFailureRecreditRecoveryProfile(candidate,prior,directTip,root);
  return backupWithProfile(checked.profile,client,url,directory,recipient,undefined,undefined,checked);
}
export async function restoreCollectionFailureRecreditDatabase(candidate,prior,directTip,directory,identity,url){
  return restoreWithProfile((await collectionFailureRecreditRecoveryProfile(candidate,prior,directTip,root)).profile,directory,identity,url);
}

export async function backupCollectionFailureGroupedRecreditDatabase(candidate,prior,fee,tip,client,url,directory,recipient){
  const checked=await collectionFailureGroupedRecreditRecoveryProfile(candidate,prior,fee,tip,root);
  return backupWithProfile(checked.profile,client,url,directory,recipient,undefined,undefined,checked);
}
export async function restoreCollectionFailureGroupedRecreditDatabase(candidate,prior,fee,tip,directory,identity,url){
  return restoreWithProfile((await collectionFailureGroupedRecreditRecoveryProfile(candidate,prior,fee,tip,root)).profile,directory,identity,url);
}
export async function backupRestoredTipDatabase(client,url,directory,recipient){
  return backupWithProfile(legacy101Profile,client,url,directory,recipient,undefined,undefined,legacy101Snapshot);
}
export async function restoreRestoredTipDatabase(directory,identity,url){
  return restoreWithProfile(legacy101Profile,directory,identity,url);
}

async function expense79RecoveryProfile(candidate){
  assert.equal(candidate.file,expense79File);
  assert.equal(candidate.previousRegistrySha256,legacy78Profile.registrySha256);
  const registryBytes=await readFile(join(candidate.directory,'supabase/migration-checksums.json'));
  const candidateRegistry=JSON.parse(registryBytes);
  assert.equal(hash(registryBytes),candidate.registrySha256);
  assert.deepEqual(candidateRegistry.migrations,[...legacy78.migrations,
    {version:expense79Version,file:candidate.file,sha256:candidate.sha256}]);
  const migration=await readFile(join(candidate.directory,'supabase/migrations',candidate.file));
  assert.equal(hash(migration),candidate.sha256);
  assert.equal(migration.length,candidate.bytes);
  assert.deepEqual(candidate.parts.map(part=>part.path),expense79Files.map(name=>'planning/proposals/'+name+'.sql'));
  for(const part of candidate.parts){
    const original=await readFile(join(root,part.path));
    assert.equal(hash(original),part.sha256);
    assert.equal(original.length,part.bytes);
    assert(migration.subarray(part.offset,part.offset+part.bytes).equals(original));
  }
  const dictionaryPart=candidate.parts.at(-1);
  const dictionary=migration.subarray(dictionaryPart.offset,dictionaryPart.offset+dictionaryPart.bytes).toString('utf8')
    .split('$dictionary$')[1];
  const tables=new Map([...dictionary.matchAll(/\('([a-z_]+)', ARRAY\[([\s\S]*?)\]\)/g)].map(([,name,fields])=>
    ['crest.'+name,[...fields.matchAll(/'([a-z_]+):[^']+'/g)].map(([,column])=>column)]));
  assert.equal(tables.size,7);
  const declared=legacy78Coverage.tables.map(entry=>{
    const fields=tables.get(entry.table);
    if(!fields)return entry;
    assert.deepEqual(fields.slice(0,entry.required.length),entry.required);
    tables.delete(entry.table);
    return {...entry,required:fields};
  });
  assert.deepEqual([...tables.keys()],['crest.posted_expenses']);
  declared.push({table:'crest.posted_expenses',scope:'business',required:tables.get('crest.posted_expenses'),excluded:[],partialEvidenceGroup:null});
  const coverage={...legacy78Coverage,migrationCount:79,tables:declared};
  assert.deepEqual(candidate.coverage,coverage);
  return {profile:Object.freeze({schemaVersion:79,registrySha256:candidate.registrySha256,heldExpenseMigrationSha256:candidate.sha256}),
    versions:candidateRegistry.migrations.map(row=>row.version),coverage};
}
export async function backupExpense79CandidateDatabase(candidate,client,url,directory,recipient,objectCapture){
  assert(objectCapture);
  const checked=await expense79RecoveryProfile(candidate);
  return backupWithProfile(checked.profile,client,url,directory,recipient,undefined,objectCapture,checked);
}
export async function restoreExpense79CandidateDatabase(candidate,directory,identity,url,restoreObjects){
  assert.equal(typeof restoreObjects,'function');
  return restoreWithProfile((await expense79RecoveryProfile(candidate)).profile,directory,identity,url,restoreObjects);
}

async function backupWithProfile(profile,client,url,directory,recipient,duringSnapshot=async()=>{},objectCapture,checkedSnapshot){
  assert(checkedSnapshot===undefined||checkedSnapshot.profile===profile&&
    (profile.schemaVersion===67&&profile.heldCustody67MigrationSha256
      ||profile.schemaVersion===69&&profile.heldPickupReturnSources
      ||profile.schemaVersion===70&&profile.heldFinanceAccountsSha256
      ||profile===current170CandidateProfile
      ||profile===legacy77Profile
      ||profile===legacy78Profile
      ||profile===legacy80Profile
      ||profile===legacy81Profile
      ||profile===legacy82Profile
      ||profile===legacy92Profile
      ||profile===legacy101Profile
      ||profile===legacy102Profile||profile===legacy103Profile||profile===legacy104Profile||profile===legacy105Profile||profile===legacy106Profile
      ||profile===legacy107Profile||profile===legacy108Profile||profile===legacy113Profile||profile===legacy114Profile
      ||profile===legacy115Profile||profile===legacy116Profile||profile===legacy117Profile||profile===legacy118Profile||profile===legacy119Profile||profile===legacy120Profile||profile===legacy121Profile||profile===legacy122Profile||profile===legacy123Profile||profile===legacy124Profile||profile===legacy137Profile||profile===contactApplicationCandidate.profile||profile===contactQueueCandidate.profile
      ||profile.schemaVersion===81&&profile.heldUnapplicationMigrationSha256
      ||profile.schemaVersion===82&&profile.heldFundApplicationMigrationSha256
      ||profile.schemaVersion===83&&profile.heldTipMigrationSha256
      ||profile.schemaVersion===84&&profile.heldInvoiceCreditMigrationSha256
      ||profile.schemaVersion===85&&profile.heldPairedInvoiceCreditMigrationSha256
      ||profile.schemaVersion===86&&profile.heldServiceRefundMigrationSha256
      ||profile.schemaVersion===87&&profile.heldGoogleCalendarMigrationSha256
      ||profile.schemaVersion===93&&profile.heldExcessReturnMigrationSha256
      ||profile.schemaVersion===94&&profile.heldTipReturnMigrationSha256
      ||profile.schemaVersion===95&&profile.heldCollectionFailureMigrationSha256
      ||profile.schemaVersion===96&&profile.heldRefundTransferMigrationSha256
      ||profile.schemaVersion===97&&profile.heldDirectReceiptTipMigrationSha256
      ||profile.schemaVersion===98&&profile.heldRefundTransferFeeMigrationSha256
      ||profile.schemaVersion===99&&profile.heldCollectionFailureRecreditMigrationSha256
      ||profile.schemaVersion===100&&profile.heldCollectionFailureGroupedRecreditMigrationSha256
      ||profile.schemaVersion===79&&profile.heldExpenseMigrationSha256
      ));
  target(url);let stage='snapshot';await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  try{
    const snapshot=(await client.query('SELECT pg_export_snapshot() AS value')).rows[0].value;
    if(checkedSnapshot||profile===currentProfile||profile===legacy76Profile||profile===legacy75Profile||profile===legacy74Profile||profile===legacy73Profile||profile===legacy72Profile||profile===legacy71Profile||profile===legacy70Profile||profile===legacy69Profile||profile===legacy68Profile||profile===legacy66Profile||profile.heldDropoffProposalSha256||profile===legacy65Profile||profile===legacy64Profile||profile===legacy63Profile||profile===legacy62Profile||profile===legacy61Profile||profile===legacy60Profile||profile===legacy59Profile||profile===legacy58Profile||profile===legacy57Profile||profile===legacy56Profile||profile===legacy55Profile||profile===legacy52Profile||profile.schemaVersion===53||profile.schemaVersion===54){
      // A matching migration ordinal alone cannot label a construction schema
      // with an additional source column as the registered current profile.
      // Check the actual columns in the same held snapshot used by the dump.
      const versions=checkedSnapshot?checkedSnapshot.versions:
        profile.heldDropoffProposalSha256?legacy66.migrations.map(row=>row.version):profile.schemaVersion===54?field54Versions:
        (profile===legacy76Profile?legacy76:profile===legacy75Profile?legacy75:profile===legacy74Profile?legacy74:profile===legacy73Profile?legacy73:profile===legacy72Profile?legacy72:profile===legacy71Profile?legacy71:profile===legacy70Profile?legacy70:profile===legacy69Profile?legacy69:profile===legacy68Profile?legacy68:profile===legacy66Profile?legacy66:profile===legacy65Profile?legacy65:profile===legacy64Profile?legacy64:profile===legacy63Profile?legacy63:profile===legacy62Profile?legacy62:profile===legacy61Profile?legacy61:profile===legacy60Profile?legacy60:profile===legacy59Profile?legacy59:profile===legacy58Profile?legacy58:profile===legacy57Profile?legacy57:profile===legacy56Profile?legacy56:profile===legacy55Profile?legacy55:profile.schemaVersion===53?legacy53:profile===legacy52Profile?legacy52:registry).migrations.map(row=>row.version);
      stage='coverage';assert.deepEqual((await client.query('SELECT version FROM supabase_migrations.schema_migrations ORDER BY version')).rows.map(row=>row.version),versions);
      const columns=(await client.query("SELECT n.nspname||'.'||c.relname AS \"table\",a.attname AS \"column\" FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace JOIN pg_catalog.pg_attribute a ON a.attrelid=c.oid WHERE n.nspname IN('crest','crest_private') AND c.relkind IN('r','p') AND a.attnum>0 AND NOT a.attisdropped ORDER BY 1,2")).rows;
      const coverage=checkedSnapshot?checkedSnapshot.coverage:profile===legacy76Profile?legacy76Coverage:profile===legacy75Profile?legacy75Coverage:profile===legacy74Profile?legacy74Coverage:profile===legacy73Profile?legacy73Coverage:profile===legacy72Profile?legacy72Coverage:profile===legacy71Profile?legacy71Coverage:profile===legacy70Profile?legacy70Coverage:profile===legacy69Profile?legacy69Coverage:profile===legacy68Profile?legacy68Coverage:profile.heldDropoffCommandsSha256?dropoffCommandCoverage:profile.heldDropoffProposalSha256?dropoffCandidateCoverage:profile===legacy66Profile?legacy66Coverage:profile===legacy65Profile?legacy65Coverage:profile===legacy64Profile?legacy64Coverage:profile===legacy63Profile?legacy63Coverage:profile===legacy62Profile?legacy62Coverage:profile===legacy61Profile?legacy61Coverage:profile===legacy60Profile?legacy60Coverage:profile===legacy59Profile?legacy59Coverage:profile===legacy58Profile?legacy58Coverage:profile===legacy57Profile?legacy57Coverage:profile===legacy56Profile?legacy56Coverage:profile===legacy55Profile?legacy55Coverage:profile===legacy53Profile?legacy53Coverage:profile.schemaVersion===54?field54Coverage:profile===legacy52Profile?legacy52Coverage:profile.schemaVersion===53?amendment53Coverage:currentCoverage;
      verifyExportCoverage(coverage,columns,profile.schemaVersion);
    }
    // Coverage has passed. Pending-object/source refusal belongs to snapshot
    // capture, rather than being misreported as a schema-coverage failure.
    stage='snapshot';const rows=await inventory(client),roles=await roleDefinitions(client,(profile===current170CandidateProfile||profile===currentProfile&&currentBackupReaderSchemaAllowed(profile.schemaVersion)));
    // PG stores a policy's role set in OID order. Preserve the relative role
    // creation order from schema53 so a multi-role policy deparses byte-exact after
    // restore; do not normalize away policy or permission differences.
    let roleCreationOrder;
    if(profile.schemaVersion>=53){
      roleCreationOrder=(await client.query("SELECT rolname FROM pg_roles WHERE rolname ~ '^crest_[a-z_]+$' ORDER BY oid")).rows.map(r=>r.rolname);
      assert.deepEqual([...roleCreationOrder].sort(),roles.map(r=>r.rolname));
    }
    const schemaPolicyRoles=profile.schemaVersion>=55?await multiRolePolicySets(client):undefined;
    const objects=objectCapture?await objectCapture.inventory(client):undefined;
    stage='schema';const schema=await postgresTool('pg_dump',url,['--schema-only','--snapshot',snapshot]);
    await duringSnapshot();
    stage='dump';const dump=await postgresTool('pg_dump',url,['--format=custom','--snapshot',snapshot]);
    assert.equal(dump.subarray(0,5).toString(),'PGDMP');
    stage='objects';const objectArchive=objectCapture?{inventory:objects,receipt:await objectCapture.capture(objects)}:null;
    const manifest={formatVersion:1,scope:'synthetic_database_drill',completeBackup:false,...profile,
      databaseImage:pins.testDatabaseImage,snapshot,roles,...(roleCreationOrder?{roleCreationOrder}:{}),rows,
      ...(schemaPolicyRoles?{schemaPolicyRoles}:{}),schemaSha256:rememberRecoverySchema(normalizedSchema(schema,schemaPolicyRoles)),
      dump:{bytes:dump.length,sha256:hash(dump)},objectArchive,excluded:['runtime_login_credentials',...(objectArchive?[]:['external_objects']),'application_image','independent_vault','production_configuration','production_recovery_authority']};
    // The backup side receives a public recipient only. No private identity.
    stage='encryption';const receipt={formatVersion:1,dump:await seal(join(directory,'database.age'),dump,recipient),
      manifest:await seal(join(directory,'manifest.age'),Buffer.from(JSON.stringify(manifest)),recipient)};
    await writeFile(join(directory,'receipt.json'),JSON.stringify(receipt),{flag:'wx',mode:0o600});
    await client.query('COMMIT');return {manifest,receipt};
  }catch{await client.query('ROLLBACK');throw new Error('SYNTHETIC_RECOVERY_BACKUP_FAILED:'+stage);}
}
export async function restoreDatabase(...args){return restoreWithProfile(currentProfile,...args);}
export async function backupLegacy121Database(client,url,directory,recipient,duringSnapshot,objectCapture){
 return backupWithProfile(legacy121Profile,client,url,directory,recipient,duringSnapshot,objectCapture,legacy121Snapshot);
}
export async function restoreLegacy121Database(...args){return restoreWithProfile(legacy121Profile,...args);}
export async function backupLegacySupplierPayableDatabase(client,url,directory,recipient,duringSnapshot,objectCapture){
 return backupWithProfile(legacy120Profile,client,url,directory,recipient,duringSnapshot,objectCapture,legacy120Snapshot);
}
export async function restoreLegacySupplierPayableDatabase(...args){return restoreWithProfile(legacy120Profile,...args);}
export async function backupLegacyLeadMatchDatabase(client,url,directory,recipient){
 return backupWithProfile(legacy119Profile,client,url,directory,recipient,undefined,undefined,legacy119Snapshot);
}
export async function restoreLegacyLeadMatchDatabase(...args){return restoreWithProfile(legacy119Profile,...args);}
export async function backupLegacyLeadFollowUpDatabase(client,url,directory,recipient){
 return backupWithProfile(legacy118Profile,client,url,directory,recipient,undefined,undefined,legacy118Snapshot);
}
export async function restoreLegacyLeadFollowUpDatabase(...args){return restoreWithProfile(legacy118Profile,...args);}
export async function backupLegacyContactHistoryDatabase(client,url,directory,recipient){
 return backupWithProfile(legacy117Profile,client,url,directory,recipient,undefined,undefined,legacy117Snapshot);
}
export async function restoreLegacyContactHistoryDatabase(...args){return restoreWithProfile(legacy117Profile,...args);}
export async function backupLegacyContactApplicationDatabase(client,url,directory,recipient){
 return backupWithProfile(legacy116Profile,client,url,directory,recipient,undefined,undefined,legacy116Snapshot);
}
export async function restoreLegacyContactApplicationDatabase(...args){return restoreWithProfile(legacy116Profile,...args);}
export async function backupLegacyContactApprovalDatabase(client,url,directory,recipient){
 return backupWithProfile(legacy115Profile,client,url,directory,recipient,undefined,undefined,legacy115Snapshot);
}
export async function restoreLegacyContactApprovalDatabase(...args){return restoreWithProfile(legacy115Profile,...args);}
export async function backupContactApplicationCandidateDatabase(client,url,directory,recipient){
 return backupWithProfile(contactApplicationCandidate.profile,client,url,directory,recipient,undefined,undefined,contactApplicationCandidate);
}
export async function restoreContactApplicationCandidateDatabase(...args){return restoreWithProfile(contactApplicationCandidate.profile,...args);}
export async function backupContactQueueCandidateDatabase(client,url,directory,recipient){
 return backupWithProfile(contactQueueCandidate.profile,client,url,directory,recipient,undefined,undefined,contactQueueCandidate);
}
export async function restoreContactQueueCandidateDatabase(...args){return restoreWithProfile(contactQueueCandidate.profile,...args);}
export async function backupLegacyContactReviewDatabase(client,url,directory,recipient){
 return backupWithProfile(legacy113Profile,client,url,directory,recipient,undefined,undefined,legacy113Snapshot);
}
export async function restoreLegacyContactReviewDatabase(...args){return restoreWithProfile(legacy113Profile,...args);}
export async function backupLegacyContactDecisionDatabase(client,url,directory,recipient){
 return backupWithProfile(legacy114Profile,client,url,directory,recipient,undefined,undefined,legacy114Snapshot);
}
export async function restoreLegacyContactDecisionDatabase(...args){return restoreWithProfile(legacy114Profile,...args);}
export async function backupOpeningReceivablesDatabase(client,url,directory,recipient){
 return backupWithProfile(legacy105Profile,client,url,directory,recipient,undefined,undefined,legacy105Snapshot);
}
export async function restoreOpeningReceivablesDatabase(...args){return restoreWithProfile(legacy105Profile,...args);}
export async function backupStatementMatchReviewDatabase(client,url,directory,recipient){
 return backupWithProfile(legacy106Profile,client,url,directory,recipient,undefined,undefined,legacy106Snapshot);
}
export async function restoreStatementMatchReviewDatabase(...args){return restoreWithProfile(legacy106Profile,...args);}
export async function backupStatementMatchDraftDatabase(client,url,directory,recipient){
 return backupWithProfile(legacy107Profile,client,url,directory,recipient,undefined,undefined,legacy107Snapshot);
}
export async function restoreStatementMatchDraftDatabase(...args){return restoreWithProfile(legacy107Profile,...args);}
export async function backupSupplierBillDraftDatabase(client,url,directory,recipient){
 assert.deepEqual((await client.query('SELECT version FROM supabase_migrations.schema_migrations ORDER BY version')).rows.map(row=>row.version),legacy108Snapshot.versions);
 return backupWithProfile(legacy108Profile,client,url,directory,recipient,undefined,undefined,legacy108Snapshot);
}
export async function restoreSupplierBillDraftDatabase(...args){return restoreWithProfile(legacy108Profile,...args);}
export async function backupIncomeReportDatabase(client,url,directory,recipient){
 const versions=legacy104.migrations.map(row=>row.version);
 assert.deepEqual((await client.query('SELECT version FROM supabase_migrations.schema_migrations ORDER BY version')).rows.map(row=>row.version),versions);
 return backupWithProfile(legacy104Profile,client,url,directory,recipient,undefined,undefined,
  {profile:legacy104Profile,versions,coverage:{...priorArCoverage,migrationCount:104}});
}
export async function restoreIncomeReportDatabase(...args){return restoreWithProfile(legacy104Profile,...args);}
export async function backupStatementStagingDatabase(client,url,directory,recipient){
  return backupWithProfile(legacy103Profile,client,url,directory,recipient,undefined,undefined,legacy103Snapshot);
}
export async function restoreStatementStagingDatabase(...args){return restoreWithProfile(legacy103Profile,...args);}
export async function backupOpeningWorksheetDatabase(client,url,directory,recipient){
  return backupWithProfile(legacy102Profile,client,url,directory,recipient,undefined,undefined,legacy102Snapshot);
}
export async function restoreOpeningWorksheetDatabase(...args){return restoreWithProfile(legacy102Profile,...args);}
export async function backupLegacy92Database(client,url,directory,recipient){
  return backupWithProfile(legacy92Profile,client,url,directory,recipient,undefined,undefined,legacy92Snapshot);
}
export async function restoreLegacy92Database(...args){return restoreWithProfile(legacy92Profile,...args);}
export async function restoreLegacy52Database(...args){return restoreWithProfile(legacy52Profile,...args);}
export async function restoreLegacy51Database(...args){return restoreWithProfile(legacy51Profile,...args);}
export async function restoreLegacy50Database(...args){return restoreWithProfile(legacy50Profile,...args);}
export async function restoreLegacy49Database(...args){return restoreWithProfile(legacy49Profile,...args);}
export async function restoreLegacy48Database(...args){return restoreWithProfile(legacy48Profile,...args);}
export async function restoreLegacy47Database(...args){return restoreWithProfile(legacy47Profile,...args);}
export async function restoreLegacy46Database(...args){return restoreWithProfile(legacy46Profile,...args);}
export async function restoreLegacy45Database(...args){return restoreWithProfile(legacy45Profile,...args);}
export async function restoreLegacy44Database(...args){return restoreWithProfile(legacy44Profile,...args);}
export async function restoreLegacy43Database(...args){return restoreWithProfile(legacy43Profile,...args);}
export async function restoreLegacy42Database(...args){return restoreWithProfile(legacy42Profile,...args);}
export async function restoreBooking50CandidateDatabase(candidate,...args){return restoreWithProfile((await booking50CandidateProfile(candidate)).profile,...args);}
async function restoreWithProfile(profile,directory,identity,url,restoreObjects){
  target(url);const client=await connect(url);let stage='empty_destination';
  try{
    assert.equal((await inventory(client)).length,0,'restore target must be empty');
    assert.equal((await client.query("SELECT EXISTS(SELECT 1 FROM pg_namespace WHERE nspname !~ '^pg_' AND nspname NOT IN ('information_schema','public')) OR EXISTS(SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public') OR EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public') OR EXISTS(SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace WHERE n.nspname='public') AS occupied")).rows[0].occupied,false,'restore target has existing definitions');
    stage='receipt';const receipt=JSON.parse(await readFile(join(directory,'receipt.json'),'utf8'));assert.equal(receipt.formatVersion,1);
    stage='manifest';const manifest=JSON.parse((await unseal(join(directory,'manifest.age'),receipt.manifest,identity)).toString());
    assert.equal(manifest.formatVersion,1);assert.equal(manifest.scope,'synthetic_database_drill');assert.equal(manifest.completeBackup,false);
    assert.equal(manifest.schemaVersion,profile.schemaVersion);assert.equal(manifest.registrySha256,profile.registrySha256);assert.equal(manifest.heldCurrentBusinessExport170Sha256,profile.heldCurrentBusinessExport170Sha256);assert.equal(manifest.databaseImage,pins.testDatabaseImage);
    assert.deepEqual(manifest.heldContactApplicationSources,profile.heldContactApplicationSources);
    assert.equal(manifest.heldDropoffProposalSha256,profile.heldDropoffProposalSha256);
    assert.equal(manifest.heldDropoffCommandsSha256,profile.heldDropoffCommandsSha256);
    assert.equal(manifest.heldDropoffPhotosSha256,profile.heldDropoffPhotosSha256);
    assert.deepEqual(manifest.heldDropoffPolicySources,profile.heldDropoffPolicySources);
    assert.equal(manifest.heldDropoffPhotoAuthority,profile.heldDropoffPhotoAuthority);
    assert.equal(manifest.heldDropoffPhotoAccess,profile.heldDropoffPhotoAccess);
    assert.deepEqual(manifest.heldDropoffWorkSources,profile.heldDropoffWorkSources);
    assert.equal(manifest.heldCustody67MigrationSha256,profile.heldCustody67MigrationSha256);
    assert.deepEqual(manifest.heldPickupReturnSources,profile.heldPickupReturnSources);
    assert.equal(manifest.heldFinanceAccountsSha256,profile.heldFinanceAccountsSha256);
    assert.equal(manifest.heldFinanceAccountCommandsSha256,profile.heldFinanceAccountCommandsSha256);
    assert.equal(manifest.heldFinanceAccountMappingsSha256,profile.heldFinanceAccountMappingsSha256);
    assert.equal(manifest.heldFinanceTaxProfilesSha256,profile.heldFinanceTaxProfilesSha256);
    assert.equal(manifest.heldExpenseMigrationSha256,profile.heldExpenseMigrationSha256);
    assert.equal(manifest.heldUnapplicationMigrationSha256,profile.heldUnapplicationMigrationSha256);
    assert.equal(manifest.heldFundApplicationMigrationSha256,profile.heldFundApplicationMigrationSha256);
    assert.equal(manifest.heldTipMigrationSha256,profile.heldTipMigrationSha256);
    assert.equal(manifest.heldInvoiceCreditMigrationSha256,profile.heldInvoiceCreditMigrationSha256);
    assert.equal(manifest.heldPairedInvoiceCreditMigrationSha256,profile.heldPairedInvoiceCreditMigrationSha256);
    assert.equal(manifest.heldServiceRefundMigrationSha256,profile.heldServiceRefundMigrationSha256);
    assert.equal(manifest.heldGoogleCalendarMigrationSha256,profile.heldGoogleCalendarMigrationSha256);
    assert.equal(manifest.heldExcessReturnMigrationSha256,profile.heldExcessReturnMigrationSha256);
    assert.equal(manifest.heldTipReturnMigrationSha256,profile.heldTipReturnMigrationSha256);
    assert.equal(manifest.heldCollectionFailureMigrationSha256,profile.heldCollectionFailureMigrationSha256);
    assert.equal(manifest.heldRefundTransferMigrationSha256,profile.heldRefundTransferMigrationSha256);
    assert.equal(manifest.heldDirectReceiptTipMigrationSha256,profile.heldDirectReceiptTipMigrationSha256);
    assert.equal(manifest.heldRefundTransferFeeMigrationSha256,profile.heldRefundTransferFeeMigrationSha256);
    assert.equal(manifest.heldCollectionFailureRecreditMigrationSha256,profile.heldCollectionFailureRecreditMigrationSha256);
    assert.equal(manifest.heldCollectionFailureGroupedRecreditMigrationSha256,profile.heldCollectionFailureGroupedRecreditMigrationSha256);
    if(profile.heldDropoffPhotoAuthority||profile.heldCustody67MigrationSha256||profile.heldPickupReturnSources
      ||profile.heldExpenseMigrationSha256)assert(manifest.objectArchive);
    stage='authenticated_dump';const dump=await unseal(join(directory,'database.age'),receipt.dump,identity);
    assert.equal(dump.length,manifest.dump.bytes);assert.equal(hash(dump),manifest.dump.sha256);assert.equal(dump.subarray(0,5).toString(),'PGDMP');
    stage='objects';if(manifest.objectArchive){assert.equal(typeof restoreObjects,'function');await restoreObjects(manifest.objectArchive);}
    // Fully decrypt/authenticate/check BEFORE executing SQL. The bounded fixture
    // stays in memory; no partial plaintext dump is written to disk or published.
    stage='closed_roles';let orderedRoles=manifest.roles;
    if(profile.schemaVersion>=53){
      assert(Array.isArray(manifest.roleCreationOrder));
      assert(manifest.roleCreationOrder.every(name=>typeof name==='string'&&/^crest_[a-z_]+$/.test(name)));
      assert.deepEqual([...manifest.roleCreationOrder].sort(),manifest.roles.map(r=>r.rolname));
      assert.equal(new Set(manifest.roleCreationOrder).size,manifest.roles.length);
      orderedRoles=manifest.roleCreationOrder.map(name=>manifest.roles.find(r=>r.rolname===name));
    }
    for(const r of orderedRoles){
      assert.match(r.rolname,/^crest_[a-z_]+$/);
      const backupReader=(profile===current170CandidateProfile||profile===currentProfile&&currentBackupReaderSchemaAllowed(profile.schemaVersion))&&r.rolname==='crest_backup_reader';
      assert(!r.rolsuper&&!r.rolinherit&&!r.rolcreaterole&&!r.rolcreatedb&&!r.rolcanlogin&&!r.rolreplication&&r.rolbypassrls===backupReader&&r.rolconnlimit===-1&&r.rolconfig===null);
      // Restore only closed migration roles; fresh runtime credentials are separate.
      if(!(await client.query('SELECT 1 FROM pg_roles WHERE rolname=$1',[r.rolname])).rowCount)
        await client.query(`CREATE ROLE "${r.rolname}" NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION ${backupReader?'BYPASSRLS':'NOBYPASSRLS'}`);
    }
    if(profile===current170CandidateProfile||plannedManagedReader(profile))await client.query('GRANT pg_read_all_data TO crest_backup_reader WITH ADMIN FALSE,INHERIT TRUE,SET FALSE');
    assert.deepEqual(await roleDefinitions(client,(profile===current170CandidateProfile||profile===currentProfile&&currentBackupReaderSchemaAllowed(profile.schemaVersion)),profile),manifest.roles);
    stage='restore';await postgresTool('pg_restore',url,['--exit-on-error','--single-transaction'],dump);
    stage='rows';assert.deepEqual(await inventory(client),manifest.rows,'restored row content differs');
    stage='schema';
    const policyRoleSets=profile.schemaVersion>=55?await multiRolePolicySets(client):undefined;
    if(policyRoleSets)assert.deepEqual(policyRoleSets,manifest.schemaPolicyRoles,'restored policy role sets differ');
    const restoredSchema=normalizedSchema(await postgresTool('pg_dump',url,['--schema-only']),policyRoleSets),restoredDigest=hash(restoredSchema);
    if(restoredDigest!==manifest.schemaSha256){
      let roleOrderMatches=null;
      try{if(manifest.roleCreationOrder){const order=(await client.query("SELECT rolname FROM pg_roles WHERE rolname ~ '^crest_[a-z_]+$' ORDER BY oid")).rows.map(row=>row.rolname);roleOrderMatches=JSON.stringify(order)===JSON.stringify(manifest.roleCreationOrder);}}catch{/* Preserve the original schema refusal even when diagnostic metadata is unavailable. */}
      let legacyPresentation=null,legacyPresentationVerified=false;
      if(profile.schemaVersion===53||profile.schemaVersion===54){
        try{
          const originalSchema=normalizedSchema(await run('docker',['run','--pull=never','--rm','--interactive','--network','none','--read-only','--cap-drop','ALL',pins.testDatabaseImage,'pg_restore','--schema-only','--file=-'],{input:dump}));
          const roles=await multiRolePolicySets(client);
          legacyPresentationVerified=legacyPolicyOrderMatches(originalSchema,restoredSchema,manifest.schemaSha256,roles);
          legacyPresentation={authenticatedArchiveSchemaMatchesManifest:true,exactAfterVerifiedPolicyRoleOrdering:legacyPresentationVerified};
        }catch{/* Diagnostic failure never changes the original strict schema refusal. */}
      }
      let knownRangeVerified=false;
      if(profile===current170CandidateProfile||profile===currentProfile&&profile.schemaVersion>=155&&currentBackupReaderSchemaAllowed(profile.schemaVersion)){
        try{
          const originalSchema=normalizedSchema(await run('docker',['run','--pull=never','--rm','--interactive','--network','none','--read-only','--cap-drop','ALL',pins.testDatabaseImage,'pg_restore','--schema-only','--file=-'],{input:dump}));
          knownRangeVerified=knownRecoveryPresentationMatches(originalSchema,restoredSchema,manifest.schemaSha256,policyRoleSets);
        }catch{/* An unauthenticated source or unknown difference still refuses. */}
      }
      if(knownRangeVerified){
        console.error('SYNTHETIC_RECOVERY_KNOWN_SCHEMA_PRESENTATION_VERIFIED '+JSON.stringify({schemaVersion:profile.schemaVersion,authenticatedSchemaDigest:manifest.schemaSha256}));
      }else if(legacyPresentationVerified){
        console.log('SYNTHETIC_RECOVERY_LEGACY_POLICY_ORDER_VERIFIED '+JSON.stringify({schemaVersion:profile.schemaVersion,authenticatedSchemaDigest:manifest.schemaSha256}));
      }else{
        console.error('SYNTHETIC_RECOVERY_SCHEMA_DIAGNOSTIC '+JSON.stringify({...recoverySchemaDifference(manifest.schemaSha256,restoredSchema,{schemaVersion:profile.schemaVersion,roleOrderMatches}),legacyPresentation}));
        assert.equal(restoredDigest,manifest.schemaSha256,'restored schema/grants differ');
      }
    }
    return manifest;
  }catch{throw new Error('SYNTHETIC_RECOVERY_RESTORE_FAILED:'+stage);}finally{await client.end();}
}
export async function recoveryCluster(options={}){
  assert.equal(process.env.CREST_ENV,'test');assert(options&&typeof options==='object'&&!Array.isArray(options)&&Object.keys(options).every(key=>['maxPreparedTransactions','maxConnections','maxLocksPerTransaction'].includes(key)));assert(options.maxPreparedTransactions===undefined||Number.isSafeInteger(options.maxPreparedTransactions)&&options.maxPreparedTransactions>=1&&options.maxPreparedTransactions<=16);const capacity=options.maxConnections!==undefined||options.maxLocksPerTransaction!==undefined;if(capacity)assert(options.maxConnections===60&&options.maxLocksPerTransaction===64);const maxPreparedTransactions=options.maxPreparedTransactions,password=randomBytes(32).toString('hex');
  const name=`crest-recovery-${randomBytes(8).toString('hex')}`;let owned=false;const clients=[];
  try{
    let preparedArgs=[];if(maxPreparedTransactions!==undefined||capacity){const command=JSON.parse((await run('docker',['image','inspect','--format','{{json .Config.Cmd}}',pins.testDatabaseImage])).toString());assert(Array.isArray(command)&&command.length>0&&command[0]==='postgres'&&command.every(value=>typeof value==='string'&&value.length>0&&value.length<=1024));preparedArgs=[...command,...(maxPreparedTransactions!==undefined?['-c','max_prepared_transactions='+maxPreparedTransactions]:[]),...(capacity?['-c','max_connections=60','-c','max_locks_per_transaction=64']:[])];}
    const id=(await run('docker',['create','--name',name,'--publish','127.0.0.1::5432','--env','POSTGRES_USER=supabase_admin','--env','POSTGRES_DB=crest_test','--env','POSTGRES_PASSWORD',pins.testDatabaseImage,...preparedArgs],{env:{...process.env,POSTGRES_PASSWORD:password}})).toString().trim();
    assert.match(id,/^[a-f0-9]{64}$/);owned=true;await run('docker',['start',name]);
    const binding=JSON.parse((await run('docker',['inspect','--format','{{json (index .NetworkSettings.Ports "5432/tcp")}}',name])).toString());
    assert.equal(binding.length,1);assert.equal(binding[0].HostIp,'127.0.0.1');assert.match(binding[0].HostPort,/^\d+$/);
    const base=`postgresql://supabase_admin:${password}@127.0.0.1:${binding[0].HostPort}`;
    let admin;const deadline=Date.now()+45000;
    while(Date.now()<deadline){
      const probe=new pg.Client({connectionString:base+'/crest_test',connectionTimeoutMillis:1000});
      try{await probe.connect();admin=probe;break;}catch{await probe.end().catch(()=>{});await delay(250);}
    }
    assert(admin,'recovery cluster not ready');clients.push(admin);
    return {testDatabaseUrl:base+'/crest_test',containerName:name,async database(){
      const db=`crest_migrate_${randomBytes(8).toString('hex')}`;await admin.query(`CREATE DATABASE "${db}" TEMPLATE template0`);return base+'/'+db;
    },async close(){for(const c of clients)await c.end();if(owned){await run('docker',['rm','--force','--volumes',name]);owned=false;}}};
  }catch{for(const c of clients)await c.end().catch(()=>{});if(owned)await run('docker',['rm','--force','--volumes',name]);throw new Error('SYNTHETIC_RECOVERY_CLUSTER_FAILED');}
}

export async function backupLegacy122Database(client,url,directory,recipient,duringSnapshot,objectCapture){
 return backupWithProfile(legacy122Profile,client,url,directory,recipient,duringSnapshot,objectCapture,legacy122Snapshot);
}
export async function restoreLegacy122Database(...args){return restoreWithProfile(legacy122Profile,...args);}

export async function backupLegacy123Database(client,url,directory,recipient,duringSnapshot,objectCapture){
 return backupWithProfile(legacy123Profile,client,url,directory,recipient,duringSnapshot,objectCapture,legacy123Snapshot);
}
export async function restoreLegacy123Database(...args){return restoreWithProfile(legacy123Profile,...args);}
export async function backupLegacy124Database(client,url,directory,recipient,duringSnapshot,objectCapture){
 return backupWithProfile(legacy124Profile,client,url,directory,recipient,duringSnapshot,objectCapture,legacy124Snapshot);
}
export async function restoreLegacy124Database(...args){return restoreWithProfile(legacy124Profile,...args);}

export async function backupLegacy137Database(client,url,directory,recipient,duringSnapshot,objectCapture){return backupWithProfile(legacy137Profile,client,url,directory,recipient,duringSnapshot,objectCapture,legacy137Snapshot);}
export async function restoreLegacy137Database(...args){return restoreWithProfile(legacy137Profile,...args);}

// Explicit held proposal, independent of the registered current169 default.
export async function backupCurrentBusinessExport170CandidateDatabase(client,url,directory,recipient,duringSnapshot=async()=>{},objectCapture){
 assert.equal(process.env.CREST_ENV,'test');
 const actual=(await client.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version')).rows;assert(currentBusinessExport170History(actual));
 assert.equal(hash(await readFile(join(root,'planning/proposals/current-business-export170.sql'))),currentBusinessExport170SourceProfile.migrationSha256);
 const coverageBytes=await readFile(join(root,'tests/support/current170-frozen-security-export-coverage.json'));
 assert.equal(hash(coverageBytes),'3859a30b920545b6461f7f6e57b034326ac8a5f7e19e2272e35d88e75d230f5d');
 const coverage=JSON.parse(coverageBytes);assert.equal(coverage.migrationCount,170);
 const checkedSnapshot=Object.freeze({profile:current170CandidateProfile,versions:actual.map(row=>row.version),coverage});
 return backupWithProfile(current170CandidateProfile,client,url,directory,recipient,duringSnapshot,objectCapture,checkedSnapshot);
}
export async function restoreCurrentBusinessExport170CandidateDatabase(...args){assert.equal(process.env.CREST_ENV,'test');return restoreWithProfile(current170CandidateProfile,...args);}
