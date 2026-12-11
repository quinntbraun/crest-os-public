import {verifyRecoveryCurrentUnclassifiedIdentity} from './recovery-current-accounting175-identity.ts';
import {verifyUnclassified173Journal} from './recovery-unclassified-journal.ts';
import {captureUnclassifiedResolutionHistories} from './recovery-unclassified-resolution-history.ts';
import {verifyCurrentClosing173RecoveryIdentity} from './recovery-current-closing173-identity.ts';
import {verifyCurrent172RecoveryIdentity} from './recovery-current172-identity.ts';
import {verifyCurrent171RecoveryIdentity} from './recovery-current171-identity.ts';
import {verifyCurrent170RecoveryIdentity} from './recovery-current170-identity.ts';
import {hasBusinessTransferRecoverySources,verifyRecoveryBusinessTransfers} from './recovery-business-transfers.ts';
import {hasPostedOpeningRecoverySources} from './recovery-opening-source-mode.ts';
// The sixteen issued/posted source roots required by the registered schema138
// contracts. Drafts are deliberately absent. Restored tips belong to their
// settlement event through components, checked by recovery-funding-ranges.
import {isLiveRecoveryBackupSnapshot} from './recovery-backup-lease.ts';
import type {RecoveryBackupSnapshot} from './recovery-backup-lease.ts';
type SourceStage='identity'|'catalog_identity'|'opening_mode'|'transfer_mode'|'version'|'candidate'|'transaction'|'new_journal'|'event_roots'|'business_sources';
export class RecoveryFinancialSourcesError extends Error{readonly stage:SourceStage|undefined;constructor(stage?:SourceStage){super('RECOVERY_FINANCIAL_SOURCES_REVIEW_REQUIRED');this.name='RecoveryFinancialSourcesError';this.stage=stage;}}
export async function verifyRecoveryFinancialSources(snapshot:RecoveryBackupSnapshot,signal:AbortSignal,candidate?:'ownerCustody'|'ownerFunding'|'ownerOpening'|'ownerActualReturn'|'ownerExternalEvidence'|'ownerExternalMatch'|'ownerExternalMatchCorrections'|'ownerCustodyFees'|'ownerMixedFees'|'ownerAliases'|'intervalReviews165'|'workspace167'){
 let stage:SourceStage='identity';
 try{
  if(!isLiveRecoveryBackupSnapshot(snapshot))throw new RecoveryFinancialSourcesError();signal.throwIfAborted();
  stage='catalog_identity';await verifyCurrent170RecoveryIdentity(snapshot,signal);
  const exactClosing171=await verifyCurrent171RecoveryIdentity(snapshot,signal),exactClosing172=await verifyCurrent172RecoveryIdentity(snapshot,signal),exactClosing173=await verifyCurrentClosing173RecoveryIdentity(snapshot,signal),exactUnclassified=await verifyRecoveryCurrentUnclassifiedIdentity(snapshot,signal);
  stage='opening_mode';const posted=await hasPostedOpeningRecoverySources(snapshot,signal);
  stage='transfer_mode';const transfers=await hasBusinessTransferRecoverySources(snapshot,signal);
  stage='version';const openingTransfers=(await snapshot.query('SELECT count(*)::integer AS count FROM supabase_migrations.schema_migrations')).rows[0]?.count;const hasFees=(openingTransfers===165||openingTransfers===166||(openingTransfers===167||openingTransfers===168||(openingTransfers===169||(openingTransfers===170||(openingTransfers===171&&exactClosing171||openingTransfers===172&&exactClosing172||openingTransfers===173&&exactClosing173||(openingTransfers===174||openingTransfers===175||openingTransfers===176)&&exactUnclassified)))))||openingTransfers===150||openingTransfers===151||openingTransfers===152||openingTransfers===153||openingTransfers===154||openingTransfers===155||openingTransfers===156||openingTransfers===157||openingTransfers===158||openingTransfers===159||openingTransfers===160||(openingTransfers===163||openingTransfers===164)||(openingTransfers===161||openingTransfers===162),hasOpeningTransfers=openingTransfers===148||openingTransfers===149||hasFees;
  const workspace=candidate==='workspace167'||candidate===undefined&&(openingTransfers===167||openingTransfers===168||(openingTransfers===169||(openingTransfers===170||(openingTransfers===171&&exactClosing171||openingTransfers===172&&exactClosing172||openingTransfers===173&&exactClosing173||(openingTransfers===174||openingTransfers===175||openingTransfers===176)&&exactUnclassified))));if(workspace&&(openingTransfers!==167&&openingTransfers!==168&&(openingTransfers!==169&&(openingTransfers!==170&&!((openingTransfers===171&&exactClosing171||openingTransfers===172&&exactClosing172||openingTransfers===173&&exactClosing173||(openingTransfers===174||openingTransfers===175||openingTransfers===176)&&exactUnclassified))))))throw new RecoveryFinancialSourcesError();
  stage='candidate';const interval=workspace||candidate==='intervalReviews165'||candidate===undefined&&(openingTransfers===165||openingTransfers===166),aliases=interval||candidate==='ownerAliases'||candidate===undefined&&(openingTransfers===163||openingTransfers===164),mixedFees=candidate==='ownerMixedFees'||candidate===undefined&&(openingTransfers===161||openingTransfers===162),custodyFees=candidate==='ownerCustodyFees',corrections=aliases||mixedFees||custodyFees||candidate==='ownerExternalMatchCorrections'||candidate===undefined&&openingTransfers===160,matching=corrections||candidate==='ownerExternalMatch'||candidate===undefined&&openingTransfers===159,externalEvidence=matching||candidate==='ownerExternalEvidence'||candidate===undefined&&openingTransfers===158;if(externalEvidence)candidate='ownerActualReturn';
  if(candidate!==undefined&&(!['ownerCustody','ownerFunding','ownerOpening','ownerActualReturn'].includes(candidate)||!hasFees))throw new RecoveryFinancialSourcesError();
  stage='transaction';const mode=(await snapshot.query("SELECT current_setting('transaction_read_only') AS read_only,current_setting('transaction_isolation') AS isolation")).rows[0];
  if(mode?.read_only!=='on'||mode.isolation!=='repeatable read')throw new RecoveryFinancialSourcesError();
  stage='new_journal';if(exactUnclassified){await verifyUnclassified173Journal(snapshot,signal);await captureUnclassifiedResolutionHistories(snapshot,signal);}
  stage='event_roots';
  const result=(await snapshot.query(`WITH sources AS (
   SELECT business_id,id,'invoice_id' AS kind FROM crest.invoices
   UNION ALL SELECT business_id,id,'payment_id' FROM crest.payments
   UNION ALL SELECT business_id,id,'posted_expense_id' FROM crest.posted_expenses
   UNION ALL SELECT business_id,id,'unapplication_id' FROM crest.allocation_unapplications
   UNION ALL SELECT business_id,id,'fund_application_id' FROM crest.customer_fund_applications
   UNION ALL SELECT business_id,id,'tip_realization_id' FROM crest.tip_realizations WHERE restored_settlement_component_id IS NULL
   UNION ALL SELECT business_id,id,'invoice_credit_id' FROM crest.invoice_credits
   UNION ALL SELECT business_id,id,'service_refund_id' FROM crest.service_credit_refunds
   UNION ALL SELECT business_id,id,'excess_return_id' FROM crest.excess_receipt_returns
   UNION ALL SELECT business_id,id,'tip_return_id' FROM crest.tip_returns
   UNION ALL SELECT business_id,id,'collection_failure_id' FROM crest.collection_failures
   UNION ALL SELECT business_id,id,'refund_transfer_adjustment_id' FROM crest.refund_transfer_adjustments
   UNION ALL SELECT business_id,id,'collection_failure_recredit_id' FROM crest.collection_failure_recredits
   UNION ALL SELECT business_id,id,'collection_failure_settlement_id' FROM crest.collection_failure_settlements
   UNION ALL SELECT business_id,id,'supplier_payable_id' FROM crest.supplier_payables${posted?' WHERE opening_cutover_id IS NULL':''}
   UNION ALL SELECT business_id,id,'supplier_payable_settlement_id' FROM crest.supplier_payable_settlements
   ${posted?"UNION ALL SELECT business_id,id,'opening_cutover_id' FROM crest.opening_cutovers":''}
   ${transfers?"UNION ALL SELECT business_id,id,'business_transfer_leg_id' FROM crest.business_transfer_legs"+(exactUnclassified?' WHERE unclassified_dispatch_resolution_id IS NULL':''):''}
   ${hasOpeningTransfers?"UNION ALL SELECT business_id,id,'opening_transfer_settlement_id' FROM crest.opening_transfer_settlements":''}
   ${hasFees?"UNION ALL SELECT business_id,id,'money_account_fee_id' FROM crest.money_account_fees":''}
   ${candidate!==undefined?"UNION ALL SELECT business_id,id,'owner_settlement_id' FROM crest.owner_settlements":''}
   ${(candidate==='ownerFunding'||candidate==='ownerOpening'||candidate==='ownerActualReturn')?"UNION ALL SELECT business_id,id,'owner_funding_correction_id' FROM crest.owner_funding_corrections":''}
   ${(candidate==='ownerOpening'||candidate==='ownerActualReturn')?"UNION ALL SELECT business_id,id,'owner_capital_return_reversal_id' FROM crest.owner_capital_return_reversals":''}
   ${candidate==='ownerActualReturn'?"UNION ALL SELECT business_id,id,'owner_actual_capital_return_id' FROM crest.owner_actual_capital_returns":''}
   ${exactUnclassified?`UNION ALL SELECT business_id,id,'unclassified_money_item_id' FROM crest.unclassified_money_items
   UNION ALL SELECT business_id,event_id,'unclassified_resolution_event_id' FROM crest.unclassified_outflow_resolutions GROUP BY business_id,event_id
   UNION ALL SELECT business_id,id,'capital_recognition_event_id' FROM crest.capital_recognition_events`:''}
  ), event_sources AS (
   SELECT e.business_id,e.id AS event_id,r.kind,r.source_id FROM crest.financial_events e
   CROSS JOIN LATERAL (VALUES
    ('invoice_id',e.invoice_id),('payment_id',e.payment_id),('posted_expense_id',e.posted_expense_id),
    ('unapplication_id',e.unapplication_id),('fund_application_id',e.fund_application_id),('tip_realization_id',e.tip_realization_id),
    ('invoice_credit_id',e.invoice_credit_id),('service_refund_id',e.service_refund_id),('excess_return_id',e.excess_return_id),
    ('tip_return_id',e.tip_return_id),('collection_failure_id',e.collection_failure_id),('refund_transfer_adjustment_id',e.refund_transfer_adjustment_id),
    ('collection_failure_recredit_id',e.collection_failure_recredit_id),('collection_failure_settlement_id',e.collection_failure_settlement_id),
    ('supplier_payable_id',e.supplier_payable_id),('supplier_payable_settlement_id',e.supplier_payable_settlement_id)${posted?",('opening_cutover_id',e.opening_cutover_id)":''}
    ${transfers?",('business_transfer_leg_id',e.business_transfer_leg_id)":''}
    ${hasOpeningTransfers?",('opening_transfer_settlement_id',e.opening_transfer_settlement_id)":''}
    ${hasFees?",('money_account_fee_id',e.money_account_fee_id)":''}
    ${candidate!==undefined?",('owner_settlement_id',e.owner_settlement_id)":''}
    ${(candidate==='ownerFunding'||candidate==='ownerOpening'||candidate==='ownerActualReturn')?",('owner_funding_correction_id',e.owner_funding_correction_id)":''}
    ${(candidate==='ownerOpening'||candidate==='ownerActualReturn')?",('owner_capital_return_reversal_id',e.owner_capital_return_reversal_id)":''}
    ${candidate==='ownerActualReturn'?",('owner_actual_capital_return_id',e.owner_actual_capital_return_id)":''}
   ${exactUnclassified?",('unclassified_money_item_id',e.unclassified_money_item_id)":''}
   ) r(kind,source_id) WHERE r.source_id IS NOT NULL
   ${exactUnclassified?`UNION ALL SELECT business_id,id,'unclassified_resolution_event_id',id FROM crest.financial_events WHERE template='P34'
   UNION ALL SELECT business_id,event_id,'capital_recognition_event_id',id FROM crest.capital_recognition_events`:''}
  ) SELECT
   NOT EXISTS(SELECT 1 FROM sources s LEFT JOIN event_sources r ON (r.business_id,r.kind,r.source_id)=(s.business_id,s.kind,s.id)
    GROUP BY s.business_id,s.kind,s.id HAVING count(r.event_id)<>1)
   AND NOT EXISTS(SELECT 1 FROM event_sources r LEFT JOIN sources s ON (s.business_id,s.kind,s.id)=(r.business_id,r.kind,r.source_id) WHERE s.id IS NULL)
   AND NOT EXISTS(SELECT 1 FROM crest.financial_events e WHERE NOT EXISTS(SELECT 1 FROM event_sources r WHERE (r.business_id,r.event_id)=(e.business_id,e.id)))
   AS valid`)).rows[0];
  signal.throwIfAborted();if(!isLiveRecoveryBackupSnapshot(snapshot)||result?.valid!==true)throw new RecoveryFinancialSourcesError();
  stage='business_sources';if(transfers)return await verifyRecoveryBusinessTransfers(snapshot,signal,workspace?'workspace167':interval?'intervalReviews165':aliases?'ownerAliases':mixedFees?'ownerMixedFees':custodyFees?'ownerCustodyFees':corrections?'ownerExternalMatchCorrections':matching?'ownerExternalMatch':externalEvidence?'ownerExternalEvidence':candidate);
 }catch{throw new RecoveryFinancialSourcesError(stage);}
}
