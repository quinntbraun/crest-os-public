// Controlled synthetic authority/database acceptance, not provider or launch proof.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {writeFile} from 'node:fs/promises';
import {randomUUID,randomBytes} from 'node:crypto';
import {join} from 'node:path';
import pg from 'pg';
import {openingPosted144Candidate} from '../support/opening-posted144-candidate.mjs';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {verifyRecoveryBackupReader} from '../../src/tooling/recovery-backup-reader.ts';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';
import {verifyExportCoverage} from '../../src/tooling/export-coverage.ts';
import {formatOpeningPostedFinanceSource,verifyOpeningPostedFinanceSource} from '../../src/bookkeeping/opening-posted-finance-source.ts';
import {verifyFinanceSourceExport} from '../../src/tooling/verify-finance-source-export.ts';
import {openingPosted144SourceInventory} from '../../src/tooling/opening-posted144-source-inventory.ts';
import {openingPosted144SourceProfile} from '../../src/tooling/opening-posted144-catalog.ts';
import {verifyRecoveryFundingRanges} from '../../src/tooling/recovery-funding-ranges.ts';
import {captureRecoveryFinancialControls} from '../../src/tooling/recovery-financial-controls.ts';
import {captureRecoveryOriginalInventory} from '../../src/tooling/recovery-original-inventory.ts';
import {runOperatorSourceCommand} from '../../src/tooling/operator-source-command.ts';
import {captureInstanceSources144,formatInstanceSourceExport144,captureOpeningPosted144CandidateSources,formatOpeningPosted144CandidateSourceExport,formatInstanceSourceExport143} from '../../src/tooling/operator-source-export.ts';
import {createCurrentBusinessSourceCollector,createOpeningPostedFinanceSourceCollector} from '../../src/security/business-foundation-collector.ts';
import {createCurrentBusinessExportWorker} from '../../src/security/business-source-export-worker.ts';
import {custodyFixture} from '../support/source-export-custody-fixture.mjs';
import {createSourceExportInventoryBuilder} from '../../src/client/source-export-download-inventory.ts';
import {createCurrentSourceFileReader} from '../../src/client/current-source-file-reader.ts';
import {createSourceExportDownloadReader} from '../../src/security/source-export-download-reader.ts';
import {parseSourceExportDownloadPermit,sourceExportDownloadPermitRecord,parseSourceExportDownloadAccessReceipt} from '../../src/security/source-export-download-permit.ts';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {createConfirmedBookingFixture} from '../support/confirmed-booking-fixture.mjs';
import {seedOpeningBalanceDetails} from '../support/opening-balance-details-seed.mjs';
import {prepareOpeningJournalPlan} from '../../src/bookkeeping/opening-journal-plan.ts';
import {readOpeningJournalWorkspace,prepareOpeningJournalWorkspace} from '../../src/bookkeeping/opening-journal-workspace.ts';
import {exerciseOpeningJournalOriginalRecovery} from '../support/opening-journal-original-recovery.mjs';
import {normalizeOpeningBalanceDetails} from '../../src/bookkeeping/opening-balance-details-contract.ts';
import {parseDirectReceiptOptions,directReceiptReceivableLabel} from '../../src/bookkeeping/direct-receipt-contract.ts';
import {parseFundApplicationResult,parseReceivableFundApplicationOptions} from '../../src/bookkeeping/fund-application-contract.ts';
import {parseExcessReturnResult,parseOpeningExcessReturnOptions} from '../../src/bookkeeping/excess-return-contract.ts';
import {parseSupplierPayableRegister} from '../../src/bookkeeping/expenses/supplier-payable-register-contract.ts';
import {formatSupplierPayableRegister} from '../../src/bookkeeping/expenses/supplier-payable-register.ts';
import {parseSupplierSettlementOptions,parseSupplierOperationResult} from '../../src/bookkeeping/expenses/supplier-payable-posting-contract.ts';
import {parseFictionalTrialBalanceV12} from '../../src/bookkeeping/opening-posted-report-contract.ts';
import {parseReceivableAging} from '../../src/bookkeeping/receivable-aging-contract.ts';
import {receivableAgingCsvRows} from '../../src/client/receivable-aging-export.ts';
import {parseFictionalJournalV17} from '../../src/bookkeeping/opening-journal-report-contract.ts';
import {parseOpeningLedgerSource} from '../../src/bookkeeping/opening-ledger-source-contract.ts';
import {openingBalanceCsvRows,openingJournalCsvRows,openingSourceCsvRows} from '../../src/client/opening-ledger-export.ts';
import {parseCustomerFundsReport} from '../../src/bookkeeping/customer-funds-report-contract.ts';
import {customerFundsReportCsvRows} from '../../src/client/customer-funds-report-export.ts';
import {parseRecordedIncomeStatementV3} from '../../src/bookkeeping/recorded-income-statement.ts';
import {recordedBalanceSheet} from '../../src/bookkeeping/recorded-balance-sheet.ts';
import {parseInvoiceOutstanding} from '../../src/bookkeeping/invoice-outstanding-contract.ts';
import {issue} from '../support/invoice-outstanding-fixture.mjs';
import {parseStatementMatchSnapshot,reviewStatementMatches} from '../../src/bookkeeping/statement-match-review.ts';
import {parseStatementMatchDraftInput,parseStatementMatchDraftRead,parseStatementMatchDraftSave} from '../../src/bookkeeping/statement-match-draft-contract.ts';
import {parseReconciliationPlan,parseReconciliationOutcome,parseReconciliationCurrent} from '../../src/bookkeeping/statement-reconciliation-contract.ts';
import {parseReconciliationStatements,parseReconciliationWorkspace} from '../../src/bookkeeping/reconciliation-workspace-contract.ts';
import {parseReconciliationPendingOperation,parseReconciliationRecovery} from '../../src/bookkeeping/reconciliation-recovery-contract.ts';
import {captureCurrentBusinessRows144} from '../../src/security/current-business-source.ts';
import {currentBusinessSourceInventory143,currentBusinessSourceInventory144} from '../../src/security/current-business-source-inventory.ts';
import {openingPostedSourceAdditions,openingPostedSourceExtensions} from '../../src/bookkeeping/opening-posted-source-columns.ts';
import {formatCurrentBusinessCsv,readCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';
import {formatCurrentBusinessWorkbook} from '../../src/security/current-business-source-workbook.ts';
import {formatCurrentBusinessReimport} from '../../src/security/current-business-source-reimport.ts';
import {exerciseOpeningFundsCandidateRestore} from '../support/opening-funds-candidate-restore.mjs';
import {openingPostedParts} from '../support/opening-posted-parts.mjs';
const doc=reference=>({reference,sha256:'a'.repeat(64)});
async function command(client,name,args){return(await client.query('SELECT crest_commands.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') AS value',args.map(value=>Array.isArray(value)?JSON.stringify(value):value))).rows[0].value;}
async function transaction(client,run,isolation='READ COMMITTED'){await client.query('BEGIN ISOLATION LEVEL '+isolation);try{const result=await run();await client.query('COMMIT');return result;}catch(error){await client.query('ROLLBACK');throw error;}}

test('opening source closure binds every stored source class and explicit account review before approval',{timeout:240000},async()=>{
 const sandbox=await migrationSandbox();let backupLogin,exportLogin,reader,custody;try{
  const target=await sandbox.database(),admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(143));
  const dispatchNames=['verify_finance_event_posting','verify_finance_posting_rows','verify_direct_receipt_rows','verify_fictional_unapplication_row','verify_supplier_payable_row'];
  const dispatchBodies=async()=>(await admin.query("SELECT p.proname,p.prosrc,p.prosecdef,p.proconfig,pg_get_userbyid(p.proowner) AS owner FROM pg_proc p WHERE p.pronamespace='crest_private'::regnamespace AND p.proname=ANY($1) ORDER BY p.proname",[dispatchNames])).rows;
  const originalDispatch=await dispatchBodies();assert.equal(originalDispatch.length,5);
  const candidate=await openingPosted144Candidate(sandbox);await sandbox.apply(target,candidate.directory);
  const currentDispatch=await dispatchBodies();for(const[index,row]of currentDispatch.entries()){
   const markers=row.prosrc.match(/ -- BEGIN OPENING DISPATCH\r?\n[\s\S]*? -- END OPENING DISPATCH\r?\n/g);assert.equal(markers?.length,1);
   assert.deepEqual({...row,prosrc:row.prosrc.replace(markers[0],'').replaceAll('\r\n','\n')},{...originalDispatch[index],prosrc:originalDispatch[index].prosrc.replaceAll('\r\n','\n')});
  }
  const web=await sandbox.connect(target),finance=await sandbox.connect(target);await web.query('SET ROLE crest_web');await finance.query('SET ROLE crest_finance_preview');
  const bootstrap=(await admin.query("SELECT id FROM crest_private.actors WHERE system_key='security_bootstrap'")).rows[0].id;
  const seed=createConfirmedBookingFixture({client:admin,web,bootstrap}),service=randomUUID();
  const owner=await seed(undefined,{serviceVersionFor:async(principal,auth)=>{
   await transaction(web,()=>command(web,'save_service',[...auth(),principal.epoch,randomUUID(),1,service,'0',{code:'opening-invoice-service',active:true,definition:{name:'Synthetic invoice service',inclusions:'Interior',exclusions:'',internalGuidance:null,rangeLowCents:null,rangeHighCents:null,estimatedSeconds:null}}]));
   return (await admin.query('SELECT id FROM crest.service_versions WHERE business_id=$1 AND service_id=$2',[principal.business,service])).rows[0].id;
  }}),other=await seed();
  await admin.query("INSERT INTO crest_private.finance_controls(business_id,recovery_authority_id,created_by,origin) SELECT $1,id,$2,'system' FROM crest_private.business_recovery_authorities WHERE business_id=$1",[owner.business,owner.actor]);
  const auth=()=>[...owner.auth(),owner.epoch],run=(name,args)=>transaction(finance,()=>command(finance,name,args));
  const readReconciliationWorkspace=async statementId=>{const value=await run('read_fictional_reconciliation_workspace',[...owner.auth(),statementId]);assert.deepEqual(parseReconciliationWorkspace(value,owner.business,statementId),value);return value;};
  const secondCustomer=randomUUID();await transaction(web,()=>command(web,'save_customer',[...auth(),randomUUID(),1,secondCustomer,'0',{displayName:'Second synthetic opening customer',phone:null,email:null,contactPreference:null,outreachOptOut:false,notes:null,customerSince:null,archived:false,archiveReason:null}]));
  const details=await seedOpeningBalanceDetails({finance,admin,owner,save:false,accountCodes:['1030','1010','1020','1060','1070','2100','2500','2350','1500','1590','1150','1990','2990']});
  const accounts={};
  for(const[purpose,code,accountType,normalSide,controlKind,reportRole]of[
   ['ar','1100','asset','debit','ar','receivable'],['customer_funds','2000','liability','credit','customer_funds','customer_funds'],
   ['payable','2200','liability','credit','payable','payable'],['opening_equity','3000','equity','credit',null,'equity'],
  ]){
   const id=randomUUID();accounts[purpose]=id;
   await run('save_finance_account',[...auth(),randomUUID(),1,id,'0',{identity:{code,accountType,normalSide,controlKind,reportRole},name:'Synthetic '+purpose,active:true,reason:null}]);
   await run('approve_fixed_finance_mapping',[...auth(),randomUUID(),purpose,'0',id,'2026-01-01','Synthetic opening mapping']);
  }
  const bank=details.input.items.find(item=>item.kind==='transfer_transit').detail.originAccountId,channel=randomUUID();
  await run('save_money_channel',[...auth(),randomUUID(),channel,'0',{identity:{accountId:bank,kind:'bank',ownershipScope:'dedicated_business',providerNamespace:'synthetic-bank',maskedSuffix:'1403'},label:'Synthetic bank',effectiveFrom:'2026-01-01',ownershipEvidence:'Synthetic ownership',openingState:'unknown',openingOn:null,openingCents:null,openingEvidence:null,active:true,reason:'Synthetic source inventory'}]);
  const openingDeposit={...doc('Synthetic opening uncleared deposit'),cents:'300'},openingWithdrawal={...doc('Synthetic opening uncleared withdrawal'),cents:'-100'};
  const unknown={state:'unknown',evidence:null,note:'Itemized sources retained below'},worksheet={cutoverOn:'2026-06-01',cutoverAt:'2026-06-01T00:00:00Z',source:doc('Synthetic complete opening source'),equityBasis:'Synthetic prospective balance sheet',banks:[{channelId:channel,channelVersion:'1',state:'verified',statementCents:'9800',bookCents:'10000',evidence:doc('Synthetic bank balance'),timing:[openingDeposit,openingWithdrawal],note:'Synthetic reconciled balance'}],controls:Object.fromEntries(['receivables','customerFunds','supplierPayables','taxLiabilities','otherLiabilities','cashAndChecks','wallets','otherAssets'].map(key=>[key,unknown]))};
  await run('save_fictional_opening_worksheet',[...auth(),randomUUID(),'0',worksheet]);
  await run('save_fictional_opening_balance_details_schedule',[...auth(),randomUUID(),'1','0',details.evidence]);
  const ar={customerId:owner.customer,legacyReference:'SYNTHETIC-AR',scope:'Synthetic historical service',chargedOn:'2026-05-01',originalDueOn:'2026-06-10',originalCents:'20000',remainingCents:'15000',chargeEvidence:doc('Synthetic original invoice'),reductions:[{kind:'payment',appliedOn:'2026-05-02',amountCents:'5000',evidence:doc('Synthetic payment before cutover')}],taxEvidence:null};
  const secondAr={...ar,customerId:secondCustomer,legacyReference:'SYNTHETIC-AR-2',originalCents:'3000',remainingCents:'3000',reductions:[]};
  const arSaved=await run('save_fictional_opening_ar_schedule',[...auth(),randomUUID(),'1','0',[ar,secondAr],'Synthetic remaining invoices']);
  const root={rootId:randomUUID(),sourceNamespace:'synthetic.receipts',externalId:'OPENING-RECEIPT',receivedOn:'2026-05-01',receivedCents:'8000',receiptEvidence:doc('Synthetic receipt'),reductions:[{kind:'application',reference:'SYNTHETIC-OLD-JOB',occurredOn:'2026-05-02',amountCents:'3000',evidence:doc('Synthetic historical application')}],items:[{itemId:randomUUID(),customerId:owner.customer,heldCents:'3000',obligationEvidence:doc('Synthetic obligation'),refundableCeilingCents:'3000',refundEvidence:doc('Synthetic refund ceiling')},{itemId:randomUUID(),customerId:secondCustomer,heldCents:'2000',obligationEvidence:doc('Synthetic second obligation'),refundableCeilingCents:'1000',refundEvidence:doc('Synthetic second refund ceiling')}]};
  const fundsSaved=await run('save_fictional_opening_funds_schedule',[...auth(),randomUUID(),'1','0',[root],'Synthetic held funds']);
  const bill={billId:randomUUID(),sourceNamespace:'synthetic.bills',externalId:'OPENING-BILL',vendor:'Synthetic supplier',purpose:'Historical supplies',incurredOn:'2026-05-01',originalDueOn:null,unknownDueReason:'Original due date unavailable',originalCents:'2000',remainingCents:'2000',billEvidence:doc('Synthetic supplier bill'),reductions:[],taxEvidence:null};
  const secondBill={...bill,billId:randomUUID(),externalId:'OPENING-BILL-2',vendor:'Another synthetic supplier',originalCents:'3000',remainingCents:'3000'};
  const payablesSaved=await run('save_fictional_opening_payables_schedule',[...auth(),randomUUID(),'1','0',[bill,secondBill],'Synthetic supplier obligations']);
  await run('configure_fictional_invoice_setup',[...auth(),randomUUID(),{kind:'accounting_period',startsOn:'2026-06-01',reason:'Synthetic approved opening period'}]);
  const period=(await admin.query('SELECT id FROM crest.accounting_periods WHERE business_id=$1',[owner.business])).rows[0].id;
  const revisions=['1','1','1','1','0','1'],contextName='review_fictional_opening_journal_context_v5',resolveName='resolve_fictional_opening_journal_sources';
  const read=()=>run(contextName,[...auth(),...revisions]),context=await read();
  assert.equal(context.sourceDescriptors.length,17);assert.equal(new Set(context.sourceDescriptors.map(item=>item.kind)).size,17);
  for(const[kind,saved]of[['receivable',arSaved],['customer_funds',fundsSaved],['supplier_payable',payablesSaved]])assert.equal(context.sourceDescriptors.find(item=>item.kind===kind).sourceId,saved.receipt.scheduleRevisionId);
  assert.equal(context.channelInventory.length,3);assert.equal(context.sourceInventoryClosed,false);
  const reviews=context.accountSummaries.filter(row=>row.accountId!==accounts.opening_equity).map(row=>({accountId:row.accountId,state:row.sourceCount?'verified':'verified_zero',netDebitCents:row.netDebitCents,evidence:doc('Synthetic reviewed account balance')}));
  const cutover=randomUUID(),resolve=(rows=reviews,versions=revisions)=>run(resolveName,[...auth(),...versions,cutover,rows]);
  const counts=async()=>(await admin.query('SELECT (SELECT count(*)::text FROM crest.financial_events) AS events,(SELECT count(*)::text FROM crest.journal_entries) AS entries,(SELECT count(*)::text FROM crest.journal_lines) AS lines,(SELECT count(*)::text FROM crest_private.operations) AS operations')).rows[0],before=await counts();
  const workspaceQuery=async(text,values)=>(await finance.query(text,values)).rows[0].result;
  const workspace=await transaction(finance,()=>readOpeningJournalWorkspace(workspaceQuery,auth().slice(0,8),owner.business,owner.epoch));
  assert.equal(workspace.state,'review');assert.deepEqual(Object.values(workspace.versions),revisions);assert.equal(workspace.equityAccountId,accounts.opening_equity);assert.equal(workspace.sources.reduce((n,row)=>n+row.count,0),17);
  assert.deepEqual(workspace.accounts.map(row=>({accountId:row.account.id,sourceCount:row.sourceCount,netDebitCents:row.netDebitCents})),context.accountSummaries);
  const resolved=await resolve(),again=await resolve();assert.equal(resolved.materialSha256,again.materialSha256);
  assert.equal(resolved.fullSourceClosureVerified,true);for(const flag of['approvalRecorded','postingAuthorized','posted','completeOpening'])assert.equal(resolved[flag],false);
  const plan=prepareOpeningJournalPlan(resolved.material.basis);assert.equal(plan.totalDebitCents,plan.totalCreditCents);assert.equal(plan.profitAndLossCents,'0');assert.equal(plan.negativeMoneyBalances[0].netDebitCents,'-9007199254740993');assert.equal(plan.posted,false);
  const previewName='prepare_fictional_opening_journal',preview=await run(previewName,[...auth(),...revisions,cutover,reviews]);
  assert.deepEqual(preview.plan,plan);assert.equal(preview.sourceMaterialSha256,resolved.materialSha256);assert.equal(preview.approvalRecorded,false);
  const postingPreviewName='prepare_fictional_opening_posting',postingPreview=await run(postingPreviewName,[...auth(),...revisions,cutover,reviews]);
  assert.deepEqual(postingPreview.plan,plan);assert.equal(postingPreview.components.length,plan.lines.length+3);
  const workspacePreview=await transaction(finance,()=>prepareOpeningJournalWorkspace(workspaceQuery,auth().slice(0,8),owner.business,owner.epoch,{versions:workspace.versions,cutoverId:cutover,reviews}));
  assert.equal(workspacePreview.planSha256,plan.planSha256);assert.equal(workspacePreview.totalDebitCents,plan.totalDebitCents);assert.equal(workspacePreview.componentCount,postingPreview.components.length);assert.equal(workspacePreview.componentsSha256,postingPreview.componentsSha256);
  assert.equal(postingPreview.componentsSha256,(await run(postingPreviewName,[...auth(),...revisions,cutover,reviews])).componentsSha256);
  for(const[kind,amounts]of[['receivable',['15000','3000']],['customer_funds',['3000','2000']],['supplier_payable',['2000','3000']]]){
   const components=postingPreview.components.filter(row=>row.kind===kind);assert.equal(components.length,2);
   assert.deepEqual(components.map(row=>kind==='receivable'?row.debitCents:row.creditCents),amounts);
   if(kind!=='supplier_payable')assert.deepEqual(components.map(row=>row.customerId),[owner.customer,secondCustomer]);
  }
  assert.deepEqual(postingPreview.components.filter(row=>row.kind==='customer_funds').map(row=>row.source.item.refundableCeilingCents),['3000','1000']);
  assert.equal(postingPreview.components.find(row=>row.kind==='receivable').source.originalCents,'20000');
  assert.equal(postingPreview.components.find(row=>row.kind==='customer_funds').source.root.receivedCents,'8000');
  assert.equal(postingPreview.components.find(row=>row.kind==='customer_funds').source.root.openingRootCents,'5000');
  assert.equal(postingPreview.components.find(row=>row.kind==='supplier_payable').source.unknownDueReason,bill.unknownDueReason);
  for(const line of plan.lines){const rows=postingPreview.components.filter(row=>row.planSequence===line.sequence);assert.equal(rows.reduce((n,row)=>n+BigInt(row.debitCents),0n).toString(),line.debitCents);assert.equal(rows.reduce((n,row)=>n+BigInt(row.creditCents),0n).toString(),line.creditCents);}
  assert.deepEqual(await counts(),before);
  for(const[index,message]of[[0,'OPENING_WORKSHEET_REVISION_CONFLICT'],[1,'OPENING_RECEIVABLES_REVISION_CONFLICT'],[2,'OPENING_FUNDS_REVISION_CONFLICT'],[3,'OPENING_PAYABLES_REVISION_CONFLICT'],[4,'OPENING_ALLOCATIONS_REVISION_CONFLICT'],[5,'OPENING_BALANCE_DETAILS_REVISION_CONFLICT']]){
   const stale=[...revisions];stale[index]='9';await assert.rejects(resolve(reviews,stale),{message});
  }
  for(const change of[
   rows=>rows.pop(),rows=>{rows[1].accountId=rows[0].accountId;},rows=>{rows[0].state=null;},rows=>{rows[0].evidence=null;},
   rows=>{rows[0].netDebitCents='0';},rows=>{rows[0].netDebitCents=Number(rows[0].netDebitCents);},rows=>{rows[0].extra=true;},rows=>{rows[0].accountId=randomUUID();},
  ]){const rows=structuredClone(reviews);change(rows);await assert.rejects(resolve(rows),error=>['OPENING_SOURCE_REVIEW_REQUIRED','OPENING_SOURCE_REVIEW_CONFLICT'].includes(error.message));}
  await assert.rejects(transaction(web,()=>command(web,resolveName,[...auth(),...revisions,cutover,reviews])),{code:'42501'});
  await assert.rejects(run(resolveName,[...other.auth().slice(0,-1),owner.business,owner.epoch,...revisions,cutover,reviews]),{code:'42501'});
  await assert.rejects(transaction(finance,()=>command(finance,resolveName,[...auth(),...revisions,cutover,reviews]),'REPEATABLE READ'),{message:'OPENING_CONTEXT_FRESH_READ_REQUIRED'});
  await assert.rejects(run(resolveName,[...auth(),...revisions,context.sourceDescriptors[0].sourceId,reviews]),{message:'OPENING_SOURCE_CLOSURE_REQUIRED'});
  const changedReviews=structuredClone(reviews);changedReviews[0].evidence=doc('Different synthetic review');assert.notEqual((await resolve(changedReviews)).materialSha256,resolved.materialSha256);
  // Save genuinely admissible incomplete evidence, then demand closure in the
  // same transaction. The expected refusal rolls back the staged revision too.
  for(const[state,message]of[['unknown','OPENING_SOURCE_CLOSURE_REQUIRED'],['classification','OPENING_SOURCE_CLASSIFICATION_REQUIRED']]){
   const input=structuredClone(details.input);
   if(state==='unknown'){input.reviews[0].state='unknown';input.reviews[0].evidence=null;}
   else input.items.find(item=>item.kind==='equipment_cost').detail.classificationEvidence=null;
   const evidence=normalizeOpeningBalanceDetails(input,{cutoverOn:context.cutoverOn,cutoverAt:context.cutoverAt},context.accounts);
   await assert.rejects(transaction(finance,async()=>{
    await command(finance,'save_fictional_opening_balance_details_schedule',[...auth(),randomUUID(),'1','1',evidence]);
    await command(finance,resolveName,[...auth(),...revisions.slice(0,-1),'2',cutover,reviews]);
   }),{message});
  }
  const unreviewedFunds=structuredClone(root);unreviewedFunds.items[0].refundableCeilingCents=null;unreviewedFunds.items[0].refundEvidence=null;
  await assert.rejects(transaction(finance,async()=>{
   await command(finance,'save_fictional_opening_funds_schedule',[...auth(),randomUUID(),'1','1',[unreviewedFunds],'Synthetic unresolved refund ceiling']);
   await command(finance,resolveName,[...auth(),'1','1','2','1','0','1',cutover,reviews]);
  }),{message:'OPENING_SOURCE_REFUND_REVIEW_REQUIRED'});
  const reducedBill=structuredClone(bill);reducedBill.originalCents='2500';reducedBill.reductions=[{kind:'payment',reference:'SYNTHETIC-PAYMENT',appliedOn:'2026-05-02',amountCents:'500',evidence:doc('Synthetic prior payment')}];
  for(const capacity of[null,'500','501']){
   await finance.query('BEGIN');try{
    await command(finance,'save_fictional_opening_payables_schedule',[...auth(),randomUUID(),'1','1',[reducedBill,secondBill],'Synthetic original bill reduction']);
    if(capacity!==null)await command(finance,'save_fictional_opening_allocations_schedule',[...auth(),randomUUID(),'1','2','0',[{rootId:randomUUID(),sourceNamespace:'synthetic.payments',externalId:'SYNTHETIC-PAYMENT',vendor:bill.vendor,kind:'payment',reference:'SYNTHETIC-PAYMENT',appliedOn:'2026-05-02',originalCents:capacity,evidence:reducedBill.reductions[0].evidence,otherAllocatedCents:'0',otherAllocationEvidence:null}],'Synthetic historical allocation review']);
    const close=()=>command(finance,resolveName,[...auth(),'1','1','1','2',capacity===null?'0':'1','1',cutover,reviews]);
    if(capacity==='500'){const value=await close();assert.equal(value.fullSourceClosureVerified,true);assert.notEqual(value.materialSha256,resolved.materialSha256);}
    else await assert.rejects(close(),{message:'OPENING_SOURCE_ALLOCATION_REQUIRED'});
   }finally{await finance.query('ROLLBACK');}
  }
  assert.deepEqual(await counts(),before);
  for(const balance of['0','10000','-10000']){
   await finance.query('BEGIN');try{
    const zero={state:'verified_zero',evidence:doc('Synthetic explicitly empty schedule'),note:'Synthetic verified zero'};
    const emptyWorksheet=structuredClone(worksheet);emptyWorksheet.banks[0]={...emptyWorksheet.banks[0],state:balance==='0'?'verified_zero':'verified',statementCents:balance,bookCents:balance,timing:[]};emptyWorksheet.controls=Object.fromEntries(Object.keys(worksheet.controls).map(key=>[key,zero]));
    let earlierReceipt;
    if(balance==='10000'){
     await command(finance,'save_money_channel',[...auth(),randomUUID(),channel,'1',{identity:null,label:'Synthetic bank',effectiveFrom:'2026-01-02',ownershipEvidence:'Synthetic ownership',openingState:'verified_zero',openingOn:'2026-01-01',openingCents:'0',openingEvidence:'Synthetic historical zero before later cutover stock',active:true,reason:'Synthetic same-date ordinary-first regression'}]);
     emptyWorksheet.banks[0].channelVersion='2';
     const fundsMapping=(await admin.query("SELECT id FROM crest.account_mapping_versions WHERE business_id=$1 AND purpose='customer_funds' ORDER BY version DESC LIMIT 1",[owner.business])).rows[0].id;
     earlierReceipt=await command(finance,'record_direct_fictional_receipt_with_funds',[...auth(),randomUUID(),randomUUID(),owner.customer,channel,'2','2026-06-01','100','Synthetic settled receipt before recording same-date opening',null,{namespace:'synthetic.bank',id:randomUUID(),rawReference:'Synthetic same-date receipt'}, {},fundsMapping]);
     assert.equal(earlierReceipt.state,'committed');
    }
    await command(finance,'save_fictional_opening_worksheet',[...auth(),randomUUID(),'1',emptyWorksheet]);
    const emptyInput={schemaVersion:1,reason:'Synthetic zero item schedules',items:[],reviews:details.input.reviews.map(row=>({...row,state:'verified_zero'}))};
    const emptyEvidence=normalizeOpeningBalanceDetails(emptyInput,{cutoverOn:context.cutoverOn,cutoverAt:context.cutoverAt},context.accounts);
    await command(finance,'save_fictional_opening_balance_details_schedule',[...auth(),randomUUID(),'2','0',emptyEvidence]);
    const emptyContext=await command(finance,contextName,[...auth(),'2','0','0','0','0','1']);
    const emptyReviews=emptyContext.accountSummaries.filter(row=>row.accountId!==accounts.opening_equity).map(row=>({accountId:row.accountId,state:row.sourceCount?'verified':'verified_zero',netDebitCents:row.netDebitCents,evidence:doc('Synthetic zero / bank review é 😀 "quoted" \\ path')}));
    const emptyClosure=await command(finance,resolveName,[...auth(),'2','0','0','0','0','1',cutover,emptyReviews]);
    const value=await command(finance,previewName,[...auth(),'2','0','0','0','0','1',cutover,emptyReviews]);
    assert.deepEqual(value.plan,prepareOpeningJournalPlan(emptyClosure.material.basis));assert.equal(value.plan.zeroEffect,balance==='0');assert.equal(value.plan.lines.length,balance==='0'?0:2);
    const posting=await command(finance,postingPreviewName,[...auth(),'2','0','0','0','0','1',cutover,emptyReviews]);assert.equal(posting.components.length,balance==='0'?0:2);
    const zeroApproval=await command(finance,'approve_fictional_opening_journal',[...auth(),randomUUID(),'2','0','0','0','0','1',cutover,emptyReviews,emptyClosure.materialSha256,value.plan.planSha256,{d02:true,d12:true,evidence:doc('Synthetic owner boundary approval'),reason:'Synthetic zero/signed-bank acceptance'}]);
    const zeroPosted=await command(finance,'post_fictional_opening_journal',[...auth(),randomUUID(),zeroApproval.receipt.approvalId,emptyClosure.materialSha256,value.plan.planSha256,period,'0','Post the synthetic reviewed opening']);assert.equal(zeroPosted.receipt.posted,true);
    if(earlierReceipt){
     const journal=await command(finance,'read_fictional_journal_v17',[...owner.auth(),'2026-06-01',bank,null,40,null]);
     const parsed=parseFictionalJournalV17(journal,owner.business,'2026-06-01',bank,null,null);
     assert.deepEqual(parsed.rows.map(row=>row.template),['P27','P03']);
     assert(BigInt(parsed.rows[0].commitSequence)>BigInt(parsed.rows[1].commitSequence));
     assert.deepEqual(parsed.rows.map(row=>row.runningBalanceCents),['10000','10100']);
    }
    const emptyStatement=randomUUID(),emptyRow=randomUUID(),emptyDraftOperation=randomUUID();
    const emptyRows=earlierReceipt?[{id:emptyRow,statementOn:'2026-06-01',signedCents:'100'}]:[];
    const emptyMatches=earlierReceipt?[{statementRowId:emptyRow,movementId:earlierReceipt.receipt.moneyMovementId,signedCents:'100'}]:[];
    await command(finance,'stage_fictional_statement_import',[...auth(),randomUUID(),emptyStatement,channel,earlierReceipt?'2':'1','2026-06-01','2026-06-01',balance,String(BigInt(balance)+(earlierReceipt?100n:0n)),'d'.repeat(64),'Bank local settlement date','Synthetic signed opening first statement',emptyRows]);
    if(!earlierReceipt){
     await finance.query('SAVEPOINT legacy_empty');
     await assert.rejects(command(finance,'save_fictional_statement_match_draft',[...auth(),randomUUID(),emptyStatement,'0',[],'Synthetic legacy empty draft remains unavailable','2026-06-01']),{message:'STATEMENT_MATCH_DRAFT_INPUT_REQUIRED'});
     await finance.query('ROLLBACK TO SAVEPOINT legacy_empty');await finance.query('RELEASE SAVEPOINT legacy_empty');
    }
    const emptyDraftInput=parseStatementMatchDraftInput({statementId:emptyStatement,recoveryEpoch:owner.epoch,operationId:emptyDraftOperation,expectedRevision:'0',reason:'Synthetic signed first statement reviewed',allocations:emptyMatches,movementFromOn:'2026-06-01'},true);
    const emptyDraftArgs=[...auth(),emptyDraftOperation,emptyStatement,'0',emptyMatches,emptyDraftInput.reason,'2026-06-01'];
    const emptySaved=await command(finance,'save_fictional_statement_match_draft_v2',emptyDraftArgs);assert.equal(parseStatementMatchDraftSave(emptySaved,owner.business,emptyDraftInput,true).receipt.schemaVersion,2);
    assert.deepEqual(await command(finance,'save_fictional_statement_match_draft_v2',emptyDraftArgs),emptySaved);
    assert.equal(parseStatementMatchDraftRead(await command(finance,'read_fictional_statement_match_draft',[...owner.auth(),emptyStatement,null]),owner.business,emptyStatement,null,true).schemaVersion,2);
    const emptyWorkspace=await command(finance,'read_fictional_reconciliation_workspace',[...owner.auth(),emptyStatement]);assert.deepEqual(parseReconciliationWorkspace(emptyWorkspace,owner.business,emptyStatement),emptyWorkspace);assert.equal(emptyWorkspace.preparation.state,'initial');assert.equal(emptyWorkspace.current.state,'absent');assert.equal(emptyWorkspace.ordinaryMatchesSupported,true);
    const emptyPlan=await command(finance,'review_fictional_opening_statement_reconciliation',[...owner.auth(),emptyStatement,'1',[],[]]);assert.equal(emptyPlan.readyForApprovalReview,true);assert.equal(emptyPlan.bookCents,String(BigInt(balance)+(earlierReceipt?100n:0n)));
    const emptyApproved=await command(finance,'approve_fictional_opening_statement_reconciliation',[...auth(),randomUUID(),randomUUID(),emptyStatement,'1','0',emptyPlan.planSha256,[],[],'Synthetic signed first statement approved']);assert.equal(emptyApproved.receipt.generation,'1');
    await finance.query('SET CONSTRAINTS ALL IMMEDIATE');
    const recorded=(await admin.query('SELECT count(*)::int AS n FROM crest.financial_events WHERE business_id=$1',[owner.business])).rows[0].n;assert.equal(recorded,0,'uncommitted posting remains private to its transaction');
   }finally{await finance.query('ROLLBACK');}
  }
  assert.deepEqual(await counts(),before);
  await assert.rejects(transaction(web,()=>command(web,previewName,[...auth(),...revisions,cutover,reviews])),{code:'42501'});
  await assert.rejects(finance.query('SELECT crest_private.opening_journal_plan_from_sources($1)',[resolved]),{code:'42501'});
  await assert.rejects(transaction(web,()=>command(web,postingPreviewName,[...auth(),...revisions,cutover,reviews])),{code:'42501'});
  await assert.rejects(finance.query('SELECT crest_private.opening_posting_components($1,$2)',[resolved,plan]),{code:'42501'});
  for(const table of['opening_cutovers','opening_posted_components','opening_receivable_origins']){
   await assert.rejects(finance.query('SELECT * FROM crest.'+table),{code:'42501'});
   const row=(await admin.query("SELECT relrowsecurity,relforcerowsecurity FROM pg_class WHERE oid=$1::regclass",['crest.'+table])).rows[0];assert.equal(row.relrowsecurity,true);assert.equal(row.relforcerowsecurity,true);
  }
  await finance.query('BEGIN');try{
   await command(finance,resolveName,[...auth(),...revisions,cutover,reviews]);
   const contender=await sandbox.connect(target);await contender.query('BEGIN');try{await contender.query("SET LOCAL lock_timeout='100ms'");await assert.rejects(contender.query('SELECT id FROM crest_private.finance_controls WHERE business_id=$1 FOR UPDATE',[owner.business]),{code:'55P03'});}finally{await contender.query('ROLLBACK');}
  }finally{await finance.query('ROLLBACK');}
  const approveName='approve_fictional_opening_journal',lookupName='read_fictional_opening_journal_approval';
  const approvalOperation=randomUUID(),decision={d02:true,d12:true,evidence:doc('Synthetic owner approval, not real Crest approval'),reason:'Approve the exact fictional cutover preview'};
  const approvalArgs=(operation=approvalOperation,choice=decision,sourceHash=resolved.materialSha256,planHash=plan.planSha256)=>[...auth(),operation,...revisions,cutover,reviews,sourceHash,planHash,choice];
  for(const choice of[{...decision,d02:false},{...decision,d12:null},{...decision,evidence:null},{...decision,extra:true}])await assert.rejects(run(approveName,approvalArgs(randomUUID(),choice)),{message:'OPENING_APPROVAL_REVIEW_REQUIRED'});
  await assert.rejects(run(approveName,approvalArgs(randomUUID(),decision,'b'.repeat(64))),{message:'OPENING_APPROVAL_PREVIEW_CHANGED'});
  await assert.rejects(run(approveName,approvalArgs(randomUUID(),decision,resolved.materialSha256,'c'.repeat(64))),{message:'OPENING_APPROVAL_PREVIEW_CHANGED'});
  await assert.rejects(transaction(finance,async()=>{await command(finance,approveName,approvalArgs());throw Error('SYNTHETIC_ABORT');}),{message:'SYNTHETIC_ABORT'});
  assert.deepEqual(await counts(),before);assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest.opening_journal_approvals')).rows[0].n,0);
  const approved=await run(approveName,approvalArgs());assert.equal(approved.state,'committed');assert.equal(approved.receipt.approvalRecorded,true);assert.equal(approved.receipt.posted,false);assert.equal(approved.receipt.postingAuthorized,false);
  assert.deepEqual(await run(approveName,approvalArgs()),approved);
  assert.deepEqual(await run(lookupName,[...auth(),approvalOperation,owner.epoch]),approved);
  assert.equal((await run(approveName,approvalArgs(approvalOperation,{...decision,reason:'A different request cannot reuse the operation'}))).state,'conflict');
  const retained=(await admin.query('SELECT source_material,plan FROM crest.opening_journal_approvals WHERE id=$1',[approved.receipt.approvalId])).rows[0];assert.deepEqual(retained.source_material,resolved.material);assert.deepEqual(retained.plan,plan);
  await assert.rejects(admin.query('UPDATE crest.opening_journal_approvals SET decision=decision WHERE id=$1',[approved.receipt.approvalId]),{code:'55000'});
  await assert.rejects(finance.query('SELECT * FROM crest.opening_journal_approvals'),{code:'42501'});
  await assert.rejects(transaction(web,()=>command(web,approveName,approvalArgs())),{code:'42501'});
  const afterApproval=await counts();assert.equal(BigInt(afterApproval.operations),BigInt(before.operations)+1n);for(const key of['events','entries','lines'])assert.equal(afterApproval[key],before[key]);
  const postName='post_fictional_opening_journal',postOperation=randomUUID();
  const postArgs=(operation=postOperation,sourceHash=resolved.materialSha256,periodId=period,generation='0')=>[...auth(),operation,approved.receipt.approvalId,sourceHash,plan.planSha256,periodId,generation,'Post the exact approved synthetic opening'];
  await assert.rejects(run(postName,postArgs(randomUUID(),'b'.repeat(64))),{message:'OPENING_APPROVAL_PREVIEW_CHANGED'});
  await assert.rejects(run(postName,postArgs(randomUUID(),resolved.materialSha256,randomUUID())),{message:'OPENING_POSTING_PERIOD_REQUIRED'});
  await assert.rejects(run(postName,postArgs(randomUUID(),resolved.materialSha256,period,'2')),{message:'OPENING_POSTING_PERIOD_REQUIRED'});
  await assert.rejects(transaction(finance,async()=>{
   await command(finance,'save_finance_account',[...auth(),randomUUID(),1,details.input.items[0].accountId,'1',{identity:null,name:'Changed after synthetic approval',active:true,reason:'Synthetic stale approved source'}]);
   await command(finance,postName,postArgs(randomUUID()));
  }),{message:'OPENING_BALANCE_DETAILS_ACCOUNT_REQUIRED'});
  assert.deepEqual(await counts(),afterApproval);
  await assert.rejects(transaction(web,()=>command(web,postName,postArgs())),{code:'42501'});
  await assert.rejects(transaction(finance,async()=>{await command(finance,postName,postArgs());throw Error('SYNTHETIC_POST_ABORT');}),{message:'SYNTHETIC_POST_ABORT'});assert.deepEqual(await counts(),afterApproval);
  // Owned test-only BEFORE INSERT faults simulate a writer bug while keeping
  // every production retention/constraint trigger enabled. COMMIT must refuse.
  await admin.query(`CREATE FUNCTION pg_temp.inject_opening_fault() RETURNS trigger LANGUAGE plpgsql AS $fault$
   BEGIN
    IF TG_TABLE_NAME='journal_lines' THEN IF NEW.purpose='opening_bank' THEN NEW.debit_cents:=NEW.debit_cents+1; END IF;
    ELSIF TG_TABLE_NAME='funding_origins' THEN IF NEW.opening_cutover_id IS NOT NULL THEN NEW.cents:=NEW.cents+1; END IF;
    ELSIF TG_TABLE_NAME='customer_fund_lots' THEN IF NEW.opening_cutover_id IS NOT NULL THEN NEW.opening_refundable_cents:=NEW.opening_refundable_cents-1; END IF;
    ELSIF TG_TABLE_NAME='receivable_items' THEN IF NEW.opening_origin_id IS NOT NULL THEN NEW.original_cents:=NEW.original_cents+1; END IF;
    ELSIF TG_TABLE_NAME='supplier_payables' THEN IF NEW.opening_cutover_id IS NOT NULL THEN NEW.gross_cents:=NEW.gross_cents+1; END IF;
    END IF;RETURN NEW;
   END $fault$`);
  for(const[table,message]of[['journal_lines','OPENING_POSTING_JOURNAL_REQUIRED'],['funding_origins','OPENING_POSTING_ROOT_COVERAGE_REQUIRED'],['customer_fund_lots','OPENING_POSTING_FUNDS_REQUIRED'],['receivable_items','OPENING_POSTING_RECEIVABLE_REQUIRED'],['supplier_payables','OPENING_POSTING_PAYABLE_REQUIRED']]){
   await admin.query('CREATE TRIGGER inject_opening_fault BEFORE INSERT ON crest.'+table+' FOR EACH ROW EXECUTE FUNCTION pg_temp.inject_opening_fault()');
   try{await assert.rejects(run(postName,postArgs(randomUUID())),{message});assert.deepEqual(await counts(),afterApproval);}
   finally{await admin.query('DROP TRIGGER inject_opening_fault ON crest.'+table);}
  }
  await admin.query('DROP FUNCTION pg_temp.inject_opening_fault()');
  const posted=await run(postName,postArgs());assert.equal(posted.state,'committed');assert.equal(posted.receipt.posted,true);assert.equal(posted.receipt.productionActivated,false);assert.equal(posted.receipt.componentCount,postingPreview.components.length);
  assert.deepEqual(await run(postName,postArgs()),posted);assert.deepEqual(await run('lookup_fictional_opening_posting',[...auth(),postOperation,owner.epoch]),posted);
  await assert.rejects(run(postName,postArgs(randomUUID())),{message:'OPENING_PRIMARY_ALREADY_RECORDED'});
  const afterPost=await counts();assert.equal(BigInt(afterPost.events),BigInt(before.events)+1n);assert.equal(BigInt(afterPost.entries),BigInt(before.entries)+1n);assert.equal(BigInt(afterPost.lines),BigInt(before.lines)+BigInt(postingPreview.components.length));
  const arRows=(await admin.query('SELECT r.customer_id,r.original_cents::text,r.invoice_id FROM crest.receivable_items r WHERE r.business_id=$1 ORDER BY r.original_cents DESC',[owner.business])).rows;assert.deepEqual(arRows,[{customer_id:owner.customer,original_cents:'15000',invoice_id:null},{customer_id:secondCustomer,original_cents:'3000',invoice_id:null}]);
  const roots=(await admin.query('SELECT cents::text,customer_id,payment_id FROM crest.funding_origins WHERE business_id=$1',[owner.business])).rows;assert.deepEqual(roots,[{cents:'5000',customer_id:null,payment_id:null}]);
  const lots=(await admin.query('SELECT customer_id,original_cents::text,opening_refundable_cents::text FROM crest.customer_fund_lots WHERE business_id=$1 ORDER BY original_cents DESC',[owner.business])).rows;assert.deepEqual(lots,[{customer_id:owner.customer,original_cents:'3000',opening_refundable_cents:'3000'},{customer_id:secondCustomer,original_cents:'2000',opening_refundable_cents:'1000'}]);
  assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest.supplier_payables WHERE business_id=$1 AND opening_cutover_id=$2',[owner.business,cutover])).rows[0].n,2);
  await assert.rejects(admin.query('UPDATE crest.opening_cutovers SET approval_id=approval_id WHERE business_id=$1',[owner.business]),{code:'55000'});
  const receiptDate='2026-06-02',receiptOptions=await run('read_direct_fictional_receipt_options',[...owner.auth(),owner.customer,receiptDate]);
  const parsedOptions=parseDirectReceiptOptions(receiptOptions,owner.business,owner.customer,receiptDate);assert.equal(parsedOptions.state,'ready');
  assert.equal(receiptOptions.schemaVersion,2);assert.equal(parsedOptions.receivables.length,1);assert.equal(parsedOptions.receivables[0].invoiceId,null);assert.equal(directReceiptReceivableLabel(parsedOptions.receivables[0]),'Opening balance · SYNTHETIC-AR');
  assert(parsedOptions.channels.some(row=>row.channelId===channel));
  const beforeBoundary=await run('read_direct_fictional_receipt_options',[...owner.auth(),owner.customer,'2026-05-31']);assert.deepEqual(beforeBoundary.receivables,[]);assert.deepEqual(beforeBoundary.channels,[]);
  const receiving=randomUUID(),payment=randomUUID(),arId=(await admin.query('SELECT id FROM crest.receivable_items WHERE business_id=$1 AND customer_id=$2',[owner.business,owner.customer])).rows[0].id;
  const receiptArgs=(operation=receiving,paymentId=payment,customer=owner.customer,receivableId=arId,cents='5000')=>[...auth(),operation,paymentId,customer,channel,'1',receiptDate,cents,'Synthetic new settled receipt after cutover',null,{namespace:'synthetic.bank',id:paymentId,rawReference:'Synthetic transaction '+paymentId},{[receivableId]:cents}];
  await assert.rejects(run('record_direct_fictional_receipt',receiptArgs(randomUUID(),randomUUID(),secondCustomer)),{message:'DIRECT_RECEIPT_RECEIVABLE_REQUIRED'});
  await assert.rejects(run('record_direct_fictional_receipt',receiptArgs(randomUUID(),randomUUID(),owner.customer,arId,'15001')),{message:'DIRECT_RECEIPT_ALLOCATION_EXCEEDS_BALANCE'});
  const received=await run('record_direct_fictional_receipt',receiptArgs());assert.equal(received.state,'committed');assert.deepEqual(await run('record_direct_fictional_receipt',receiptArgs()),received);
  const paidOptions=await run('read_direct_fictional_receipt_options',[...owner.auth(),owner.customer,receiptDate]);assert.equal(paidOptions.receivables[0].remainingCents,'10000');
  assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest.invoices WHERE business_id=$1',[owner.business])).rows[0].n,0);
  assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest.payments WHERE business_id=$1',[owner.business])).rows[0].n,1);
  const net=(await admin.query("SELECT sum(l.credit_cents::numeric-l.debit_cents::numeric)::text AS cents FROM crest.journal_lines l JOIN crest.accounts a ON a.business_id=l.business_id AND a.id=l.account_id WHERE l.business_id=$1 AND a.account_type IN('revenue','contra_revenue','expense')",[owner.business])).rows[0].cents;assert.equal(net,null);
  const openingLot=(await admin.query('SELECT id FROM crest.customer_fund_lots WHERE business_id=$1 AND opening_cutover_id=$2 AND customer_id=$3',[owner.business,cutover,owner.customer])).rows[0].id;
  const applicationOperation=randomUUID(),applicationId=randomUUID();
  const fundsReview=await run('read_fictional_receivable_funds_application_options',[...owner.auth(),owner.customer,arId,receiptDate]);
  const parsedReview=parseReceivableFundApplicationOptions(fundsReview,owner.business,owner.customer,arId,receiptDate);assert.equal(parsedReview.state,'review');assert.equal(parsedReview.receivableSource.kind,'opening');assert.equal(parsedReview.availableBalanceCents,'10000');assert(parsedReview.lots.some(lot=>lot.fundLotId===openingLot));
  assert.deepEqual(await run('read_fictional_receivable_funds_application_options',[...owner.auth(),secondCustomer,arId,receiptDate]),{state:'absent'});
  await assert.rejects(transaction(web,()=>command(web,'read_fictional_receivable_funds_application_options',[...owner.auth(),owner.customer,arId,receiptDate])),{code:'42501'});
  const applicationArgs=(operation=applicationOperation,id=applicationId,lot=openingLot,customer=owner.customer,first='1',last='3000',on=receiptDate)=>[...auth(),operation,id,lot,arId,customer,on,first,last,'Apply the retained synthetic customer funds'];
  await assert.rejects(run('apply_fictional_customer_funds',applicationArgs(randomUUID(),randomUUID(),openingLot,secondCustomer)),{message:'FUND_APPLICATION_LOT_REQUIRED'});
  const applied=await run('apply_fictional_customer_funds',applicationArgs());assert.equal(applied.state,'committed');assert.deepEqual(await run('apply_fictional_customer_funds',applicationArgs()),applied);
  const parsedApplication=parseFundApplicationResult(applied,owner.business,{operationId:applicationOperation,fundApplicationId:applicationId,recoveryEpoch:owner.epoch});assert.equal(parsedApplication.state,'committed');assert.equal(parsedApplication.receipt.invoiceId,null);assert.equal(parsedApplication.receipt.fundSource.kind,'opening');assert.equal(parsedApplication.receipt.receivableSource.reference,'SYNTHETIC-AR');
  await assert.rejects(run('apply_fictional_customer_funds',applicationArgs(randomUUID(),randomUUID())),{message:'FUND_APPLICATION_RANGE_UNAVAILABLE'});
  assert.equal((await run('read_direct_fictional_receipt_options',[...owner.auth(),owner.customer,receiptDate])).receivables[0].remainingCents,'7000');
  const fundsMapping=(await admin.query("SELECT id FROM crest.account_mapping_versions WHERE business_id=$1 AND purpose='customer_funds' ORDER BY version DESC LIMIT 1",[owner.business])).rows[0].id;
  const allocation=(await admin.query('SELECT id FROM crest.allocation_events WHERE business_id=$1 AND event_id=$2',[owner.business,received.receipt.eventId])).rows[0].id;
  const releaseOperation=randomUUID(),releaseId=randomUUID(),releaseArgs=[...auth(),releaseOperation,releaseId,allocation,owner.customer,fundsMapping,'2026-06-03','1','1000','Release a synthetic original payment allocation'];
  const released=await run('unapply_fictional_payment_allocation',releaseArgs);assert.equal(released.state,'committed');assert.deepEqual(await run('unapply_fictional_payment_allocation',releaseArgs),released);
  assert.equal((await run('read_direct_fictional_receipt_options',[...owner.auth(),owner.customer,'2026-06-03'])).receivables[0].remainingCents,'8000');
  const reapplyOperation=randomUUID(),reapplyId=randomUUID();
  const reapplied=await run('apply_fictional_customer_funds',applicationArgs(reapplyOperation,reapplyId,released.receipt.fundLotId,owner.customer,'1','1000','2026-06-03'));assert.equal(reapplied.state,'committed');
  const parsedReapplication=parseFundApplicationResult(reapplied,owner.business,{operationId:reapplyOperation,fundApplicationId:reapplyId,recoveryEpoch:owner.epoch});assert.equal(parsedReapplication.state,'committed');assert.equal(parsedReapplication.receipt.fundSource.kind,'release');
  assert.equal((await run('read_direct_fictional_receipt_options',[...owner.auth(),owner.customer,'2026-06-03'])).receivables[0].remainingCents,'7000');
  assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest.payments WHERE business_id=$1',[owner.business])).rows[0].n,1);
  assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest.money_movements WHERE business_id=$1',[owner.business])).rows[0].n,1);
  // The second customer's original opening partition has 2000 held but only
  // 1000 documented refundable. Its mixed-customer root has no payment/customer.
  const returnLot=(await admin.query('SELECT id,parent_partition_id FROM crest.customer_fund_lots WHERE business_id=$1 AND customer_id=$2 AND opening_cutover_id=$3',[owner.business,secondCustomer,cutover])).rows[0];
  const returnFirst=BigInt((await admin.query('SELECT first_cent::text FROM crest.funding_partitions WHERE business_id=$1 AND id=$2',[owner.business,returnLot.parent_partition_id])).rows[0].first_cent);
  const refundName='record_fictional_opening_excess_return';
  const returnReview=async customer=>parseOpeningExcessReturnOptions(await run('read_fictional_opening_excess_return_options',[...owner.auth(),customer,'2026-06-04']),owner.business,customer,'2026-06-04');
  const initialReturnReview=await returnReview(secondCustomer);assert.equal(initialReturnReview.openPeriod,true);assert.equal(initialReturnReview.lots.length,1);
  assert.equal(initialReturnReview.lots[0].refundableRemainingCents,'1000');assert.deepEqual(initialReturnReview.lots[0].availableRanges,[{firstCent:String(returnFirst),lastCent:String(returnFirst+1999n)}]);
  assert.equal(initialReturnReview.lots[0].reference,'OPENING-RECEIPT');
  assert.deepEqual((await returnReview(owner.customer)).lots,[]);
  await assert.rejects(transaction(web,()=>command(web,'read_fictional_opening_excess_return_options',[...owner.auth(),secondCustomer,'2026-06-04'])),{code:'42501'});
  const refundArgs=(operation,id,offset,cents,customer=secondCustomer,lot=returnLot.id,on='2026-06-04')=>[...auth(),operation,id,cutover,lot,customer,channel,'1',on,String(returnFirst+BigInt(offset)),String(returnFirst+BigInt(offset)+BigInt(cents)-1n),'Confirmed synthetic outgoing bank return','Return documented opening deposit',{namespace:'synthetic.bank',id,rawReference:'Synthetic outgoing '+id},String(cents)];
  await assert.rejects(run(refundName,refundArgs(randomUUID(),randomUUID(),0,1001)),{message:'OPENING_REFUND_CEILING_EXCEEDED'});
  await assert.rejects(run(refundName,refundArgs(randomUUID(),randomUUID(),0,500,owner.customer)),{message:'EXCESS_RETURN_LOT_REQUIRED'});
  await assert.rejects(run(refundName,refundArgs(randomUUID(),randomUUID(),0,500,secondCustomer,returnLot.id,'2026-05-31')),{message:'EXCESS_RETURN_DATE_REQUIRED'});
  const refundOperation=randomUUID(),refundId=randomUUID(),firstReturnArgs=refundArgs(refundOperation,refundId,0,600);
  const firstReturned=await run(refundName,firstReturnArgs);assert.equal(firstReturned.state,'committed');
  assert.equal(firstReturned.receipt.schemaVersion,2);assert.equal(firstReturned.receipt.originalPaymentId,null);
  assert.equal(firstReturned.receipt.openingOrigin.cutoverId,cutover);assert.equal(firstReturned.receipt.customerId,secondCustomer);
  assert.equal(firstReturned.receipt.cents,'600');assert.deepEqual(await run(refundName,firstReturnArgs),firstReturned);
  const parsedReturn=parseExcessReturnResult(firstReturned,owner.business,{operationId:refundOperation,excessReturnId:refundId,recoveryEpoch:owner.epoch});assert.equal(parsedReturn.state,'committed');assert.equal(parsedReturn.receipt.schemaVersion,2);assert.equal(parsedReturn.receipt.originalPaymentId,null);
  const partialReturnReview=await returnReview(secondCustomer);assert.equal(partialReturnReview.lots[0].refundableRemainingCents,'400');assert.deepEqual(partialReturnReview.lots[0].availableRanges,[{firstCent:String(returnFirst+600n),lastCent:String(returnFirst+1999n)}]);
  assert.deepEqual(await run('lookup_fictional_excess_return',[...auth(),refundOperation,refundId]),firstReturned);
  await assert.rejects(run(refundName,refundArgs(randomUUID(),randomUUID(),600,401)),{message:'OPENING_REFUND_CEILING_EXCEEDED'});
  await assert.rejects(run(refundName,refundArgs(randomUUID(),randomUUID(),0,100)),{message:'EXCESS_RETURN_RANGE_UNAVAILABLE'});
  const finalReturned=await run(refundName,refundArgs(randomUUID(),randomUUID(),600,400));assert.equal(finalReturned.state,'committed');
  assert.deepEqual((await returnReview(secondCustomer)).lots,[]);
  await assert.rejects(run(refundName,refundArgs(randomUUID(),randomUUID(),1000,1)),{message:'OPENING_REFUND_CEILING_EXCEEDED'});
  // Applying money does not make it refundable again, even with a sufficient
  // nominal refund ceiling. Original first-customer ranges are fully applied.
  const usedReturn=[...refundArgs(randomUUID(),randomUUID(),0,1,owner.customer,openingLot)];usedReturn[17]='1';usedReturn[18]='1';
  await assert.rejects(run(refundName,usedReturn),{message:'EXCESS_RETURN_RANGE_UNAVAILABLE'});
  assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest.payments WHERE business_id=$1',[owner.business])).rows[0].n,1);
  assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest.money_movements WHERE business_id=$1',[owner.business])).rows[0].n,3);
  assert.equal((await admin.query('SELECT sum(cents)::text AS cents FROM crest.excess_receipt_returns WHERE business_id=$1',[owner.business])).rows[0].cents,'1000');
  assert.equal((await admin.query("SELECT count(*)::int AS n FROM crest.journal_lines l JOIN crest.accounts a ON a.business_id=l.business_id AND a.id=l.account_id WHERE l.business_id=$1 AND a.account_type IN('revenue','contra_revenue','expense')",[owner.business])).rows[0].n,0);
  // Existing vendor bills share P15 settlement without a second expense/tax.
  const supplierRegister=on=>run('read_fictional_supplier_payables',[...owner.auth(),on,null]);
  const originalRegister=await supplierRegister('2026-06-05');
  const parsedRegister=parseSupplierPayableRegister(originalRegister,owner.business,'2026-06-05',null);
  assert.equal(parsedRegister.schemaVersion,2);assert.equal(parsedRegister.outstandingCents,'5000');assert.equal(parsedRegister.ledgerAgrees,true);assert.equal(parsedRegister.openCount,2);
  const supplier=parsedRegister.rows.find(row=>row.opening?.billId===bill.billId);assert(supplier);assert.equal(supplier.billId,null);
  assert.equal(supplier.dueOn,null);assert.equal(supplier.overdueDays,null);assert.equal(supplier.opening.unknownDueReason,'Original due date unavailable');assert.equal(supplier.opening.reference,'OPENING-BILL');
  const supplierBefore=parseSupplierPayableRegister(await supplierRegister('2026-05-31'),owner.business,'2026-05-31',null);assert.equal(supplierBefore.schemaVersion,1);assert.deepEqual(supplierBefore.rows,[]);assert.equal(supplierBefore.outstandingCents,'0');assert.equal(supplierBefore.ledgerAgrees,true);
  const supplierOptions=await run('read_fictional_supplier_settlement_options',[...owner.auth(),supplier.payableId,'2026-06-05']);
  const supplierReview=parseSupplierSettlementOptions(supplierOptions,owner.business,supplier.payableId,'2026-06-05');assert.equal(supplierReview.state,'review');assert.equal(supplierReview.openPeriod,true);assert.equal(supplierReview.remainingCents,'2000');assert(supplierReview.channels.some(row=>row.channelId===channel));
  assert.deepEqual(await run('read_fictional_supplier_settlement_options',[...other.auth(),supplier.payableId,'2026-06-05']),{state:'absent'});
  await assert.rejects(transaction(web,()=>command(web,'read_fictional_supplier_settlement_options',[...owner.auth(),supplier.payableId,'2026-06-05'])),{code:'42501'});
  const settlementOperation=randomUUID(),settlementId=randomUUID();
  const settlementArgs=(operation=settlementOperation,id=settlementId,paid='500',remaining='2000',on='2026-06-05',payableId=supplier.payableId)=>[...auth(),operation,id,payableId,channel,'1',on,paid,remaining,'synthetic.bank',id,'Synthetic supplier outgoing '+id,'Confirmed synthetic supplier payment'];
  await assert.rejects(run('settle_fictional_supplier_payable',settlementArgs(randomUUID(),randomUUID(),'500','2000','2026-05-31')),{message:'SUPPLIER_SETTLEMENT_ACTUAL_DATE_REQUIRED'});
  await assert.rejects(run('settle_fictional_supplier_payable',settlementArgs(randomUUID(),randomUUID(),'500','2001')),{message:'SUPPLIER_SETTLEMENT_REMAINING_CHANGED'});
  const settled=await run('settle_fictional_supplier_payable',settlementArgs());assert.equal(settled.state,'committed');assert.equal(settled.receipt.remainingCents,'1500');
  assert.equal(parseSupplierOperationResult(settled,owner.business,{kind:'settlement',operationId:settlementOperation,recoveryEpoch:owner.epoch,id:settlementId}).state,'committed');
  assert.deepEqual(await run('settle_fictional_supplier_payable',settlementArgs()),settled);
  assert.deepEqual(await run('lookup_fictional_supplier_payable_operation',[...auth(),settlementOperation,settlementId,'settlement']),settled);
  const partlyPaid=parseSupplierPayableRegister(await supplierRegister('2026-06-05'),owner.business,'2026-06-05',null);assert.equal(partlyPaid.outstandingCents,'4500');assert.equal(partlyPaid.ledgerAgrees,true);
  await assert.rejects(run('settle_fictional_supplier_payable',settlementArgs(randomUUID(),randomUUID(),'1501','1501')),{message:'SUPPLIER_SETTLEMENT_REMAINING_CHANGED'});
  const paid=await run('settle_fictional_supplier_payable',settlementArgs(randomUUID(),randomUUID(),'1500','1500','2026-06-06'));assert.equal(paid.receipt.remainingCents,'0');
  const paidRegister=await supplierRegister('2026-06-06'),finalSuppliers=parseSupplierPayableRegister(paidRegister,owner.business,'2026-06-06',null);assert.equal(finalSuppliers.outstandingCents,'3000');assert.equal(finalSuppliers.openCount,1);assert.equal(finalSuppliers.ledgerAgrees,true);
  assert.equal(finalSuppliers.rows.find(row=>row.payableId===supplier.payableId).overdueDays,0);
  const exportedSuppliers=formatSupplierPayableRegister([paidRegister],owner.business,'2026-06-06');assert(exportedSuppliers.csv.includes('OPENING-BILL'));assert.equal(JSON.parse(exportedSuppliers.metadata).schemaVersion,2);
  for(const on of ['2026-05-31','2026-06-01','2026-06-05','2026-06-06'])await transaction(admin,async()=>{
   await admin.query('SET LOCAL ROLE crest_finance_account_owner');
   await admin.query("SELECT set_config('crest.business_id',$1,true)",[owner.business]);
   await admin.query('SELECT crest_private.verify_supplier_payables_report($1,$2::date)',[owner.business,on]);
  });
  assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest.supplier_bill_draft_revisions WHERE business_id=$1',[owner.business])).rows[0].n,0);
  assert.equal((await admin.query("SELECT count(*)::int AS n FROM crest.journal_lines l JOIN crest.accounts a ON a.business_id=l.business_id AND a.id=l.account_id WHERE l.business_id=$1 AND a.account_type IN('revenue','contra_revenue','expense')",[owner.business])).rows[0].n,0);
  const openingTrial=on=>run('read_fictional_trial_balance_v12',[...owner.auth(),on]);
  const heldReport=async on=>parseCustomerFundsReport(await run('read_fictional_customer_funds',[...owner.auth(),on]),owner.business,on);
  const initialHeld=await heldReport('2026-06-01');assert.equal(initialHeld.includesOpening,true);assert.equal(initialHeld.totalCents,'5000');assert.equal(initialHeld.rows.length,2);assert.equal(new Set(initialHeld.rows.map(row=>row.originId)).size,1);assert.equal(new Set(initialHeld.rows.map(row=>row.customerId)).size,2);
  assert.deepEqual(initialHeld.rows.map(row=>row.heldCents).sort(),['2000','3000']);assert(initialHeld.rows.every(row=>row.opening.reference==='OPENING-RECEIPT'));
  const appliedHeld=await heldReport('2026-06-02');assert.equal(appliedHeld.totalCents,'2000');assert.equal(appliedHeld.rows[0].customerId,secondCustomer);assert.equal(appliedHeld.rows[0].opening.refundableCents,'1000','later outgoing returns must not reduce an earlier report refund limit');
  const returnedHeld=await heldReport('2026-06-04');assert.equal(returnedHeld.totalCents,'1000');assert.equal(returnedHeld.rows[0].opening.refundableCents,'0');
  assert(customerFundsReportCsvRows(returnedHeld).flat().includes('OPENING-RECEIPT'));assert.equal((await heldReport('2026-05-31')).totalCents,'0');
  const currentTrial=await openingTrial('2026-06-06'),checkedTrial=parseFictionalTrialBalanceV12(currentTrial,owner.business,'2026-06-06');
  assert.equal(checkedTrial.coverage.openingBalancesIncluded,true);assert.equal(checkedTrial.coverage.complete,false);assert.equal(checkedTrial.coverage.reconciliationVerified,false);
  assert.equal(checkedTrial.controls.openingSourcesTie,true);assert.equal(checkedTrial.controls.supplierPayablesTie,true);assert(checkedTrial.coverage.templates.includes('P27'));
  const noOpening=parseFictionalTrialBalanceV12(await openingTrial('2026-05-31'),owner.business,'2026-05-31');assert.equal(noOpening.coverage.openingBalancesIncluded,false);assert.deepEqual(noOpening.rows,[]);
  await assert.rejects(run('read_fictional_trial_balance_v11',[...owner.auth(),'2026-06-06']),{message:'FINANCE_REPORT_TEMPLATE_REVIEW_REQUIRED'});
  const openingAging=on=>run('read_fictional_receivable_aging',[...owner.auth(),on]);
  const atCutover=parseReceivableAging(await openingAging('2026-06-01'),owner.business,'2026-06-01');assert.equal(atCutover.includesOpening,true);assert.equal(atCutover.totalCents,'18000');
  const afterCollections=parseReceivableAging(await openingAging('2026-06-06'),owner.business,'2026-06-06');assert.equal(afterCollections.totalCents,'10000');assert.equal(afterCollections.rows.length,2);
  const originalCharge=afterCollections.rows.find(row=>row.receivableId===arId);assert.equal(originalCharge.invoiceId,null);assert.equal(originalCharge.issuedOn,null);assert.equal(originalCharge.invoiceNumber,null);assert.equal(originalCharge.opening.reference,'SYNTHETIC-AR');assert.equal(originalCharge.outstandingCents,'7000');
  const agingCsv=receivableAgingCsvRows(afterCollections);assert(agingCsv.flat().includes('SYNTHETIC-AR'));assert(agingCsv.flat().includes('Opening origin ID'));
  assert.equal(parseReceivableAging(await openingAging('2026-05-31'),owner.business,'2026-05-31').totalCents,'0');
  const journalArgs=(after=null,hash=null,account=null,limit=7)=>[...owner.auth(),'2026-06-06',account,after,limit,hash];
  let afterLine=null,journalHash=null;const journalRows=[];
  do{
   const page=parseFictionalJournalV17(await run('read_fictional_journal_v17',journalArgs(afterLine,journalHash)),owner.business,'2026-06-06',null,afterLine,journalHash,7);
   journalHash=page.sourceSha256;journalRows.push(...page.rows);afterLine=page.nextAfterLineId;
  }while(afterLine);
  const journalCount=(await admin.query('SELECT count(*)::int AS n FROM crest.journal_lines WHERE business_id=$1',[owner.business])).rows[0].n;
  assert.equal(journalRows.length,journalCount);assert.equal(new Set(journalRows.map(row=>row.lineId)).size,journalCount);
  assert.equal(journalRows.filter(row=>row.template==='P27').length,postingPreview.components.length);
  assert(journalRows.some(row=>row.source.kind==='supplier_settlement'&&row.references.some(ref=>ref.kind==='opening_supplier_bill')));
  assert(journalRows.some(row=>row.source.kind==='excess_return'&&row.references.some(ref=>ref.kind==='opening_funds_item')));
  const journalBalances=new Map();for(const row of journalRows){const net=(journalBalances.get(row.accountId)??0n)+BigInt(row.debitCents)-BigInt(row.creditCents);assert.equal(row.runningBalanceCents,String(net));journalBalances.set(row.accountId,net);}
  const balanceCsv=openingBalanceCsvRows(checkedTrial);assert(balanceCsv.some(row=>row[0]==='Total debits'&&row[1]===checkedTrial.totals.debitCents));
  const firstPage=parseFictionalJournalV17(await run('read_fictional_journal_v17',journalArgs()),owner.business,'2026-06-06',null,null,null,7);
  const journalCsv=openingJournalCsvRows(firstPage);assert(journalCsv.flat().includes('Listed journal page only'));assert(journalCsv.flat().includes(firstPage.sourceSha256));
  for(const row of journalRows.filter(row=>row.template==='P27')){
   const original=await run('read_fictional_opening_ledger_source',[...owner.auth(),row.source.componentId,row.source.sourceSha256]);
   const inspected=parseOpeningLedgerSource(original,owner.business,row.source.componentId,row.source.sourceSha256);assert.equal(inspected.state,'ready');
   assert.equal(inspected.cutoverId,row.source.id);assert.equal(inspected.accountId,row.accountId);assert.equal(inspected.debitCents,row.debitCents);assert.equal(inspected.creditCents,row.creditCents);
   assert(openingSourceCsvRows(inspected).flat().includes(row.source.componentId));
  }
  const firstOpening=journalRows.find(row=>row.template==='P27');
  assert.deepEqual(await run('read_fictional_opening_ledger_source',[...owner.auth(),firstOpening.source.componentId,'f'.repeat(64)]),{state:'absent'});
  assert.deepEqual(await run('read_fictional_opening_ledger_source',[...other.auth(),firstOpening.source.componentId,firstOpening.source.sourceSha256]),{state:'absent'});
  await assert.rejects(transaction(web,()=>command(web,'read_fictional_opening_ledger_source',[...owner.auth(),firstOpening.source.componentId,firstOpening.source.sourceSha256])),{code:'42501'});
  await assert.rejects(run('read_fictional_journal_v17',journalArgs(journalRows[0].lineId,'b'.repeat(64))),{message:'FINANCE_REPORT_SNAPSHOT_CHANGED'});
  await assert.rejects(run('read_fictional_journal_v17',[...owner.auth(),'2026-06-07',null,journalRows[0].lineId,7,journalHash]),{message:'FINANCE_REPORT_SNAPSHOT_CHANGED'});
  await assert.rejects(run('read_fictional_journal_v17',journalArgs(randomUUID(),journalHash)),{message:'FINANCE_REPORT_CURSOR_REQUIRED'});
  await assert.rejects(run('read_fictional_journal_v17',journalArgs(journalRows[0].lineId,null)),{message:'FINANCE_REPORT_CURSOR_REQUIRED'});
  await assert.rejects(transaction(web,()=>command(web,'read_fictional_journal_v17',journalArgs())),{code:'42501'});
  // A synthetic later close must not invalidate immutable historical reports.
  // Retain all production triggers; this disposable lock is rolled back.
  await admin.query('BEGIN');try{
   const lockOperation=(await admin.query("SELECT operation_id FROM crest_private.operations WHERE business_id=$1 AND actor_id=$2 AND state='committed' ORDER BY operation_id LIMIT 1",[owner.business,owner.actor])).rows[0].operation_id;
   await admin.query("INSERT INTO crest.accounting_period_locks(business_id,period_id,generation,state,evidence_ref,created_by,operation_id) VALUES($1,$2,1,'locked','Synthetic later period close',$3,$4)",[owner.business,period,owner.actor,lockOperation]);
   await admin.query('SET LOCAL ROLE crest_finance_preview');
   const closedTrial=parseFictionalTrialBalanceV12(await command(admin,'read_fictional_trial_balance_v12',[...owner.auth(),'2026-06-06']),owner.business,'2026-06-06');
   assert.deepEqual(closedTrial.rows,checkedTrial.rows);
   assert.equal(parseReceivableAging(await command(admin,'read_fictional_receivable_aging',[...owner.auth(),'2026-06-06']),owner.business,'2026-06-06').totalCents,'10000');
  }finally{await admin.query('ROLLBACK');}
  // A later account version must invalidate the saved item pin, even if its name is the only change.
  const item=details.input.items[0];await run('save_finance_account',[...auth(),randomUUID(),1,item.accountId,'1',{identity:null,name:'Changed synthetic wallet',active:true,reason:'Synthetic stale evidence regression'}]);
  await assert.rejects(read(),{message:'OPENING_BALANCE_DETAILS_ACCOUNT_REQUIRED'});
  // Original operation replay is historical receipt retrieval, not a new approval
  // of changed source material, and must still work after the source changed.
  assert.deepEqual(await run(approveName,approvalArgs()),approved);
  const income=async(from,on)=>parseRecordedIncomeStatementV3(await run('read_fictional_recorded_income_statement_v3',[...owner.auth(),from,on]),owner.business,from,on);
  const beforeCost=await income('2026-06-01','2026-06-06');assert.equal(beforeCost.netIncomeCents,'0');assert.equal(beforeCost.openingBalancesIncluded,true);assert.deepEqual(beforeCost.rows,[]);
  const startingSheet=recordedBalanceSheet(checkedTrial);assert.equal(startingSheet.earnings,0n);assert.equal(startingSheet.sections.assets.total,startingSheet.liabilitiesAndEquity);
  const costAccount=randomUUID();await run('save_finance_account',[...auth(),randomUUID(),1,costAccount,'0',{identity:{code:'5000',accountType:'expense',normalSide:'debit',controlKind:null,reportRole:'expense'},name:'Synthetic supplies expense',active:true,reason:null}]);
  const costMapping=await run('approve_fixed_finance_mapping',[...auth(),randomUUID(),'category_supplies','0',costAccount,'2026-01-01','Synthetic ordinary cost classification']);
  assert.equal(costMapping.state,'committed');assert.equal(typeof costMapping.receipt.id,'string');
  const costId=randomUUID(),costPost=randomUUID(),costOperation=randomUUID();
  await transaction(web,()=>command(web,'save_expense',[...auth(),randomUUID(),costId,'0',{paidOn:'2026-06-06',amountCents:'200',currency:'USD',category:'supplies',description:'Synthetic wash soap',vendor:'Synthetic supply house',paymentMethod:'bank',reference:null,notes:null,voided:false,changeReason:null}]));
  const costArgs=[...auth(),costOperation,costPost,costId,'1',channel,'1',costMapping.receipt.id,'2026-06-06','2026-06-06','none','0',null,'Synthetic missing receipt; actual bank debit retained',null,'Synthetic ordinary cost and settled debit review',{namespace:'synthetic.bank',id:costPost,rawReference:'Synthetic supplies debit '+costPost}];
  const costPosted=await run('post_fictional_same_day_expense',costArgs);assert.equal(costPosted.state,'committed');assert.deepEqual(await run('post_fictional_same_day_expense',costArgs),costPosted);
  const costIncome=await income('2026-06-01','2026-06-06');assert.equal(costIncome.netIncomeCents,'-200');assert.equal(costIncome.rows.length,1);assert.equal(costIncome.rows[0].accountId,costAccount);assert.equal(costIncome.rows[0].incomeCents,'-200');
  assert.equal((await income('2026-06-01','2026-06-05')).netIncomeCents,'0');
  const afterCostTrial=parseFictionalTrialBalanceV12(await openingTrial('2026-06-06'),owner.business,'2026-06-06'),afterCostSheet=recordedBalanceSheet(afterCostTrial);
  assert.equal(afterCostSheet.earnings,-200n);assert.equal(afterCostSheet.sections.equity.total,startingSheet.sections.equity.total);
  assert.equal(afterCostSheet.totalEquity,startingSheet.totalEquity-200n);assert.equal(afterCostSheet.sections.assets.total,afterCostSheet.liabilitiesAndEquity);
  // A genuine issued invoice and payments must coexist with P27, never turn an
  // opening charge into a fabricated invoice or count starting stock as income.
  const today=(await admin.query("SELECT (statement_timestamp() AT TIME ZONE 'UTC')::date::text AS value")).rows[0].value;
  await run('configure_fictional_invoice_setup',[...auth(),randomUUID(),{kind:'accounting_period',startsOn:today.slice(0,7)+'-01',reason:'Synthetic approved current invoice period'}]);
  const invoice=await issue({admin,web,finance,owner,service,today,existingAccounting:true});assert.equal(invoice.totalCents,'25000');
  const outstandingArgs=()=>[...owner.auth(),owner.customer,invoice.invoiceId];
  const outstanding=async()=>parseInvoiceOutstanding(await run('read_fictional_invoice_outstanding',outstandingArgs()),owner.business,owner.customer,invoice.invoiceId);
  assert.equal((await outstanding()).outstandingCents,'25000');
  const payInvoice=async cents=>{const id=randomUUID();return run('record_direct_fictional_receipt',[...auth(),randomUUID(),id,owner.customer,channel,'1',today,cents,'Synthetic settled issued invoice',null,{namespace:'synthetic.bank',id,rawReference:'Synthetic invoice inflow '+id},{[invoice.receivableId]:cents}]);};
  await payInvoice('10000');assert.equal((await outstanding()).outstandingCents,'15000');
  await payInvoice('15000');const settledInvoice=await outstanding();assert.equal(settledInvoice.outstandingCents,'0');assert.equal(settledInvoice.originalCents,'25000');assert.equal(settledInvoice.schemaVersion,1);
  const options=await run('read_direct_fictional_receipt_options',[...owner.auth(),owner.customer,today]);assert(!options.receivables.some(row=>row.invoiceId===invoice.invoiceId));
  assert.deepEqual(await run('read_fictional_invoice_outstanding',[...owner.auth(),secondCustomer,invoice.invoiceId]),{state:'absent'});
  assert.deepEqual(await run('read_fictional_invoice_outstanding',[...other.auth(),owner.customer,invoice.invoiceId]),{state:'absent'});
  assert.deepEqual(await run('read_fictional_invoice_outstanding',[...owner.auth(),owner.customer,arId]),{state:'absent'});
  assert.equal((await income('2026-06-01',today)).netIncomeCents,'24800');
  assert.equal(parseReceivableAging(await openingAging(today),owner.business,today).totalCents,'10000','ordinary invoice settlement must leave original opening receivables unchanged');
  await assert.rejects(transaction(web,()=>command(web,'read_fictional_invoice_outstanding',outstandingArgs())),{code:'42501'});
  const statement=randomUUID();
  const bankMovements=(await admin.query("SELECT m.id,e.effective_on::text AS on,m.signed_cents::text AS cents FROM crest.money_movements m JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id) WHERE m.business_id=$1 AND m.account_id=$2 AND e.effective_on BETWEEN '2026-06-01' AND '2026-06-06' ORDER BY e.effective_on,m.id",[owner.business,bank])).rows;
  assert(bankMovements.length>0);const movementSum=bankMovements.reduce((sum,row)=>sum+BigInt(row.cents),0n);
  const statementRows=bankMovements.map(row=>({id:randomUUID(),statementOn:row.on,signedCents:row.cents}));
  await run('stage_fictional_statement_import',[...auth(),randomUUID(),statement,channel,'1','2026-06-01','2026-06-06','10000',String(10000n+movementSum),'a'.repeat(64),'Bank local settlement date','Synthetic complete bank statement including approved opening',statementRows]);
  const matchArgs=[...owner.auth(),statement,'2026-06-01'];
  const match=parseStatementMatchSnapshot(await run('read_fictional_statement_match_review_v2',matchArgs),owner.business,statement,'2026-06-01');
  assert.equal(match.statementDifferenceCents,'0');assert.equal(match.movements.length,bankMovements.length);
  assert.deepEqual(match.movements.map(row=>[row.id,row.signedCents]),bankMovements.map(row=>[row.id,row.cents]));
  const allocations=bankMovements.map((row,index)=>({statementRowId:statementRows[index].id,movementId:row.id,signedCents:row.cents}));
  assert.equal(reviewStatementMatches(match,allocations,id=>match.movements.find(row=>row.id===id)).state,'fully_allocated');
  const savedMatches=await run('save_fictional_statement_match_draft',[...auth(),randomUUID(),statement,'0',allocations,'Synthetic exact ordinary movement review after opening','2026-06-01']);assert.equal(savedMatches.state,'committed');
  await assert.rejects(run('read_fictional_statement_match_review_v2',[...other.auth(),statement,'2026-06-01']),{message:'STATEMENT_MATCH_SOURCE_REQUIRED'});
  await assert.rejects(transaction(web,()=>command(web,'read_fictional_statement_match_review_v2',matchArgs)),{code:'42501'});
  // First-statement bridge: actual opening stock10000 consists of statement9800
  // plus independently evidenced +300 deposit and -100 withdrawal. Clearance is
  // nonposting evidence, including partial clearing of that original deposit.
  const openingStatement=randomUUID(),depositRow=randomUUID(),withdrawalRow=randomUUID();
  const ordinaryRows=bankMovements.map(row=>({id:randomUUID(),statementOn:row.on,signedCents:row.cents}));
  const bridgeRows=[...ordinaryRows,{id:depositRow,statementOn:'2026-06-03',signedCents:'150'},{id:withdrawalRow,statementOn:'2026-06-03',signedCents:'-100'}];
  await run('stage_fictional_statement_import',[...auth(),randomUUID(),openingStatement,channel,'1','2026-06-01','2026-06-06','9800',String(9800n+movementSum+50n),'b'.repeat(64),'Bank local settlement date','Synthetic first statement with actual opening timing clearance',bridgeRows]);
  const bridgeOrdinary=bankMovements.map((row,index)=>({statementRowId:ordinaryRows[index].id,movementId:row.id,signedCents:row.cents}));
  await run('save_fictional_statement_match_draft',[...auth(),randomUUID(),openingStatement,'0',bridgeOrdinary,'Synthetic ordinary matches; opening timing reviewed separately','2026-06-01']);
  const openingMatches=[{statementRowId:depositRow,reference:openingDeposit.reference,sha256:openingDeposit.sha256,signedCents:'150'},{statementRowId:withdrawalRow,reference:openingWithdrawal.reference,sha256:openingWithdrawal.sha256,signedCents:'-100'}];
  const openingNotes=[{kind:'opening',reference:openingDeposit.reference,sha256:openingDeposit.sha256,expectedClearOn:'2026-06-08',reason:'Synthetic remaining deposit supported by original bank evidence'}];
  const firstPreparation=await readReconciliationWorkspace(openingStatement);assert.equal(firstPreparation.preparation.state,'initial');assert.equal(firstPreparation.accountGeneration,'0');assert.equal(firstPreparation.ordinaryMatchesSupported,true);assert.deepEqual(firstPreparation.sources.filter(row=>row.kind==='opening').map(row=>row.cents).sort(),['-100','300']);
  const openingOnlyStatement=randomUUID(),openingOnlyDeposit=randomUUID(),openingOnlyWithdrawal=randomUUID();
  await run('stage_fictional_statement_import',[...auth(),randomUUID(),openingOnlyStatement,channel,'1','2026-06-01','2026-06-06','9800','10000','e'.repeat(64),'Bank local settlement date','Synthetic statement containing only original opening clearances',[{id:openingOnlyDeposit,statementOn:'2026-06-03',signedCents:'300'},{id:openingOnlyWithdrawal,statementOn:'2026-06-03',signedCents:'-100'}]]);
  const openingOnlyOperation=randomUUID(),openingOnlyInput=parseStatementMatchDraftInput({statementId:openingOnlyStatement,recoveryEpoch:owner.epoch,operationId:openingOnlyOperation,expectedRevision:'0',reason:'Reviewed statement with no ordinary transaction matches',allocations:[],movementFromOn:'2026-06-01'},true);
  const openingOnlySaved=await run('save_fictional_statement_match_draft_v2',[...auth(),openingOnlyOperation,openingOnlyStatement,'0',[],openingOnlyInput.reason,'2026-06-01']);assert.equal(parseStatementMatchDraftSave(openingOnlySaved,owner.business,openingOnlyInput,true).receipt.allocations.length,0);
  const onlyOpeningMatches=[{statementRowId:openingOnlyDeposit,reference:openingDeposit.reference,sha256:openingDeposit.sha256,signedCents:'300'},{statementRowId:openingOnlyWithdrawal,reference:openingWithdrawal.reference,sha256:openingWithdrawal.sha256,signedCents:'-100'}];
  const onlyOpeningNotes=bankMovements.map(row=>({kind:'movement',movementId:row.id,expectedClearOn:'2026-06-08',reason:'Synthetic individual ordinary movement not cleared on retained statement'}));
  const onlyOpeningPlan=await run('review_fictional_opening_statement_reconciliation',[...owner.auth(),openingOnlyStatement,'1',onlyOpeningMatches,onlyOpeningNotes]);assert.equal(onlyOpeningPlan.readyForApprovalReview,true);assert.equal(onlyOpeningPlan.supportedOutstandingCents,String(movementSum));
  await finance.query('BEGIN');try{
   const approvedOnlyOpening=await command(finance,'approve_fictional_opening_statement_reconciliation',[...auth(),randomUUID(),randomUUID(),openingOnlyStatement,'1','0',onlyOpeningPlan.planSha256,onlyOpeningMatches,onlyOpeningNotes,'Synthetic opening-only statement approval']);assert.equal(approvedOnlyOpening.state,'committed');await finance.query('SET CONSTRAINTS ALL IMMEDIATE');
  }finally{await finance.query('ROLLBACK');}
  const bridgeRead=(matches=openingMatches,notes=openingNotes,principal=owner)=>run('review_fictional_opening_statement_reconciliation',[...principal.auth(),openingStatement,'1',matches,notes]);
  const beforeBridgeReads=await counts();
  const bridgePlan=await bridgeRead();assert.equal(bridgePlan.readyForApprovalReview,true);assert.equal(bridgePlan.schemaVersion,2);
  assert(Object.values(bridgePlan.checks).every(value=>value===true));assert.equal(bridgePlan.openingStockCents,'10000');assert.equal(bridgePlan.openingCents,'9800');assert.equal(bridgePlan.supportedOutstandingCents,'150');assert.equal(bridgePlan.bookDifferenceCents,'0');assert.equal(bridgePlan.cutoverId,cutover);assert.equal(bridgePlan.timingItems.length,1);assert.equal(bridgePlan.timingItems[0].reference,openingDeposit.reference);assert.equal(bridgePlan.timingItems[0].signedCents,'150');
  assert.equal((await bridgeRead([...openingMatches].reverse(),[...openingNotes])).planSha256,bridgePlan.planSha256);
  const hash=(await admin.query("SELECT encode(sha256(convert_to(($1::jsonb-'planSha256')::text,'UTF8')),'hex') AS value",[bridgePlan])).rows[0].value;assert.equal(hash,bridgePlan.planSha256);
  assert.equal((await bridgeRead(openingMatches,[])).readyForApprovalReview,false);
  assert.equal((await bridgeRead([{...openingMatches[0],sha256:'f'.repeat(64)},openingMatches[1]])).checks.allocations_valid,false);
  assert.equal((await bridgeRead([{...openingMatches[0],signedCents:'301'},openingMatches[1]])).checks.allocations_valid,false);
  assert.equal((await bridgeRead(openingMatches,[...openingNotes,{kind:'opening',reference:openingWithdrawal.reference,sha256:openingWithdrawal.sha256,expectedClearOn:'2026-06-08',reason:'Synthetic already cleared source must not remain outstanding'}])).checks.notes_valid,false);
  await assert.rejects(bridgeRead([...openingMatches,openingMatches[0]]),{message:'OPENING_RECONCILIATION_DUPLICATE_SOURCE'});
  await assert.rejects(bridgeRead(openingMatches,[{...openingNotes[0],expectedClearOn:'2026-06-06'}]),{message:'STATEMENT_RECONCILIATION_TIMING_DATE_REQUIRED'});
  await assert.rejects(bridgeRead(openingMatches,openingNotes,other),{message:'FINANCE_ACCOUNT_SETUP_REQUIRED'});
  await assert.rejects(transaction(web,()=>command(web,'review_fictional_opening_statement_reconciliation',[...owner.auth(),openingStatement,'1',openingMatches,openingNotes])),{code:'42501'});
  await assert.rejects(transaction(finance,()=>command(finance,'review_fictional_opening_statement_reconciliation',[...owner.auth(),openingStatement,'1',openingMatches,openingNotes]),'REPEATABLE READ'),{message:'OPENING_RECONCILIATION_READ_COMMITTED_REQUIRED'});
  const wrongBridge=await run('review_fictional_opening_statement_reconciliation',[...owner.auth(),statement,'1',[],[]]);assert.equal(wrongBridge.checks.opening_ties,false);assert.equal(wrongBridge.readyForApprovalReview,false);
  assert.deepEqual(await counts(),beforeBridgeReads,'review and refusal paths must not post, approve or create operations');
  const reconciliationOperation=randomUUID(),reconciliationId=randomUUID(),reconciliationName='approve_fictional_opening_statement_reconciliation';
  const reconciliationArgs=(operation=reconciliationOperation,id=reconciliationId,generation='0',hash=bridgePlan.planSha256,notes=openingNotes,reason='Synthetic first statement and exact opening clearance approval')=>[...auth(),operation,id,openingStatement,'1',generation,hash,openingMatches,notes,reason];
  const currentReconciliation=()=>run('read_fictional_opening_statement_reconciliation',[...owner.auth(),openingStatement]);
  assert.deepEqual(await currentReconciliation(),{state:'absent'});
  await assert.rejects(run(reconciliationName,reconciliationArgs(randomUUID(),randomUUID(),'0','f'.repeat(64))),{message:'STATEMENT_RECONCILIATION_PLAN_CHANGED'});
  await admin.query(`CREATE FUNCTION pg_temp.inject_opening_clearance_fault() RETURNS trigger LANGUAGE plpgsql AS $fault$ BEGIN IF NEW.signed_cents>0 THEN NEW.signed_cents:=NEW.signed_cents+1; END IF; RETURN NEW; END $fault$`);
  await admin.query('CREATE TRIGGER inject_opening_clearance_fault BEFORE INSERT ON crest.statement_reconciliation_opening_allocations FOR EACH ROW EXECUTE FUNCTION pg_temp.inject_opening_clearance_fault()');
  try{await assert.rejects(run(reconciliationName,reconciliationArgs()),{message:'OPENING_RECONCILIATION_APPROVAL_PROOF_REQUIRED'});}finally{await admin.query('DROP TRIGGER inject_opening_clearance_fault ON crest.statement_reconciliation_opening_allocations');await admin.query('DROP FUNCTION pg_temp.inject_opening_clearance_fault()');}
  assert.deepEqual(await counts(),beforeBridgeReads);
  const reconciliationApproved=await run(reconciliationName,reconciliationArgs());assert.equal(reconciliationApproved.state,'committed');assert.equal(reconciliationApproved.receipt.generation,'1');
  assert.deepEqual(await run(reconciliationName,reconciliationArgs()),reconciliationApproved);
  const originalReconciliation=()=>run('lookup_fictional_opening_statement_reconciliation',[...auth(),reconciliationOperation,owner.epoch]);
  assert.deepEqual(await originalReconciliation(),reconciliationApproved);assert.equal((await currentReconciliation()).state,'current');
  assert.equal((await run(reconciliationName,reconciliationArgs(reconciliationOperation,reconciliationId,'0',bridgePlan.planSha256,openingNotes,'Changed reason cannot reuse approval operation'))).state,'conflict');
  assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest.statement_reconciliation_opening_allocations WHERE business_id=$1 AND reconciliation_id=$2',[owner.business,reconciliationId])).rows[0].n,2);
  for(const table of['statement_reconciliations','statement_reconciliation_allocations','statement_reconciliation_opening_allocations'])await assert.rejects(admin.query('DELETE FROM crest.'+table+' WHERE business_id=$1',[owner.business]),{code:'55000'});
  for(const key of['events','entries','lines'])assert.equal((await counts())[key],beforeBridgeReads[key],'approving a reconciliation must not create a financial posting');
  await assert.rejects(transaction(web,()=>command(web,reconciliationName,reconciliationArgs())),{code:'42501'});
  const futurePayment=randomUUID();
  await run('record_direct_fictional_receipt',[...auth(),randomUUID(),futurePayment,owner.customer,channel,'1','2026-06-07','100','Synthetic receipt after selected statement end',null,{namespace:'synthetic.bank',id:futurePayment,rawReference:'Synthetic later receipt '+futurePayment},{[arId]:'100'}]);
  assert.equal((await bridgeRead()).planSha256,bridgePlan.planSha256,'genuine later activity must not invalidate the selected historical account review');
  assert.equal((await currentReconciliation()).state,'current');
  const backdatedReceipt=await run('record_direct_fictional_receipt',receiptArgs(randomUUID(),randomUUID(),owner.customer,arId,'100'));
  const changedBridge=await bridgeRead();assert.notEqual(changedBridge.planSha256,bridgePlan.planSha256);assert.equal(changedBridge.readyForApprovalReview,false);assert.equal(changedBridge.checks.timing_supported,false,'a newly recorded backdated bank movement needs explicit matching or timing evidence');
  assert.equal((await currentReconciliation()).state,'needs_review');assert.deepEqual(await originalReconciliation(),reconciliationApproved);assert.deepEqual(await run(reconciliationName,reconciliationArgs()),reconciliationApproved);
  await assert.rejects(run(reconciliationName,reconciliationArgs(randomUUID(),randomUUID(),'1')),{message:'STATEMENT_RECONCILIATION_NEEDS_REVIEW'});
  const revisedNotes=[...openingNotes,{kind:'movement',movementId:backdatedReceipt.receipt.moneyMovementId,expectedClearOn:'2026-06-08',reason:'Synthetic actual newly recorded deposit not on retained statement'}];
  const revisedPlan=await bridgeRead(openingMatches,revisedNotes);assert.equal(revisedPlan.readyForApprovalReview,true);
  const revisedApproval=await run(reconciliationName,reconciliationArgs(randomUUID(),randomUUID(),'1',revisedPlan.planSha256,revisedNotes));assert.equal(revisedApproval.receipt.generation,'2');assert.equal((await currentReconciliation()).state,'current');
  assert.deepEqual(await originalReconciliation(),reconciliationApproved);
  // A second file can describe the same interval; it cannot consume those same
  // opening clearances in a parallel account approval namespace.
  const overlappingStatement=randomUUID(),overlapOrdinary=[...bankMovements,{id:backdatedReceipt.receipt.moneyMovementId,on:receiptDate,cents:'100'}];
  const overlappingRows=overlapOrdinary.map(row=>({id:randomUUID(),statementOn:row.on,signedCents:row.cents})),overlapDeposit=randomUUID(),overlapWithdrawal=randomUUID();
  await run('stage_fictional_statement_import',[...auth(),randomUUID(),overlappingStatement,channel,'1','2026-06-01','2026-06-06','9800',String(9800n+movementSum+150n),'c'.repeat(64),'Bank local settlement date','Synthetic duplicate interval retained as separate evidence',[...overlappingRows,{id:overlapDeposit,statementOn:'2026-06-03',signedCents:'150'},{id:overlapWithdrawal,statementOn:'2026-06-03',signedCents:'-100'}]]);
  const overlapAllocations=overlapOrdinary.map((row,index)=>({statementRowId:overlappingRows[index].id,movementId:row.id,signedCents:row.cents}));
  await run('save_fictional_statement_match_draft',[...auth(),randomUUID(),overlappingStatement,'0',overlapAllocations,'Synthetic duplicate statement ordinary matches reviewed','2026-06-01']);
  const overlapOpening=openingMatches.map((row,index)=>({...row,statementRowId:index===0?overlapDeposit:overlapWithdrawal}));
  const overlapPlan=await run('review_fictional_opening_statement_reconciliation',[...owner.auth(),overlappingStatement,'1',overlapOpening,openingNotes]);assert.equal(overlapPlan.readyForApprovalReview,true);
  await assert.rejects(run(reconciliationName,[...auth(),randomUUID(),randomUUID(),overlappingStatement,'1','2',overlapPlan.planSha256,overlapOpening,openingNotes,'Synthetic overlapping approval must be refused']),{message:'STATEMENT_RECONCILIATION_CONTINUITY_REQUIRED'});
  assert.equal((await currentReconciliation()).state,'current');
  assert.deepEqual(await run('lookup_fictional_opening_statement_reconciliation',[...auth(),randomUUID(),owner.epoch]),{state:'absent'});
  assert.deepEqual(await run('lookup_fictional_opening_statement_reconciliation',[...auth(),randomUUID(),randomUUID()]),{state:'review_required'});
  assert.deepEqual(await run('lookup_fictional_opening_statement_reconciliation',[...auth(),reconciliationOperation,randomUUID()]),{state:'conflict',reason:'operation'});
  const nextStatement=randomUUID(),nextDepositRow=randomUUID(),nextCarriedRow=randomUUID(),nextNewRow=randomUUID();
  const nextClosing=String(BigInt(bridgePlan.closingCents)+310n),previousId=revisedApproval.receipt.reconciliationId;
  await run('stage_fictional_statement_import',[...auth(),randomUUID(),nextStatement,channel,'1','2026-06-07','2026-06-10',bridgePlan.closingCents,nextClosing,'7'.repeat(64),'Bank local settlement date','Synthetic complete next statement with carried and new clearances',[{id:nextDepositRow,statementOn:'2026-06-08',signedCents:'150'},{id:nextCarriedRow,statementOn:'2026-06-08',signedCents:'60'},{id:nextNewRow,statementOn:'2026-06-09',signedCents:'100'}]]);
  const futureMovement=(await admin.query('SELECT m.id FROM crest.money_movements m JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id) WHERE e.business_id=$1 AND e.payment_id=$2',[owner.business,futurePayment])).rows[0].id;
  const nextOrdinary=[{statementRowId:nextCarriedRow,movementId:backdatedReceipt.receipt.moneyMovementId,signedCents:'60'},{statementRowId:nextNewRow,movementId:futureMovement,signedCents:'100'}];
  await run('save_fictional_statement_match_draft_v2',[...auth(),randomUUID(),nextStatement,'0',nextOrdinary,'Synthetic carried deposit partial and new deposit matched','2026-06-01']);
  const nextOpening=[{statementRowId:nextDepositRow,reference:openingDeposit.reference,sha256:openingDeposit.sha256,signedCents:'150'}];
  const nextNotes=[{kind:'movement',movementId:backdatedReceipt.receipt.moneyMovementId,expectedClearOn:'2026-06-11',reason:'Synthetic remaining40 of original prior100 deposit'}];
  const nextReview=(previous=previousId,matches=nextOpening,notes=nextNotes)=>run('review_fictional_statement_reconciliation_v3',[...owner.auth(),nextStatement,'1',previous,matches,notes]);
  const beforeNextReview=await counts(),nextPlan=await nextReview();assert.equal(nextPlan.readyForApprovalReview,true);assert.equal(nextPlan.schemaVersion,3);assert.equal(nextPlan.continuityKind,'continuing');assert.equal(nextPlan.previousReconciliationId,previousId);assert.equal(nextPlan.previousPlanSha256,revisedPlan.planSha256);assert.equal(nextPlan.carriedTimingSources.length,2);assert.equal(nextPlan.supportedOutstandingCents,'40');assert.equal(nextPlan.timingItems.length,1);assert.equal(nextPlan.timingItems[0].movementId,backdatedReceipt.receipt.moneyMovementId);assert.equal(nextPlan.timingItems[0].signedCents,'40');assert.equal(nextPlan.bookDifferenceCents,'0');
  assert.equal((await nextReview()).planSha256,nextPlan.planSha256);assert.deepEqual(await counts(),beforeNextReview);
  const secondPreparation=await readReconciliationWorkspace(nextStatement);assert.equal(secondPreparation.preparation.state,'continuing');assert.equal(secondPreparation.preparation.previous.reconciliationId,previousId);assert.equal(secondPreparation.accountGeneration,'2');assert.equal(secondPreparation.sources.find(row=>row.kind==='movement'&&row.movementId===backdatedReceipt.receipt.moneyMovementId).remainingCents,'40');assert.equal(secondPreparation.sources.find(row=>row.kind==='opening').cents,'150');
  assert.deepEqual(parseReconciliationPlan(nextPlan,owner.business,{statementId:nextStatement,draftRevision:'1',previousReconciliationId:previousId,openingAllocations:nextOpening,timingEvidence:nextNotes}),nextPlan);
  const excessOpening=[{...nextOpening[0],signedCents:'151'}],excessPlan=await nextReview(previousId,excessOpening);assert.equal(excessPlan.checks.allocations_valid,false,'only150 remains from original300 deposit');
  assert.deepEqual(parseReconciliationPlan(excessPlan,owner.business,{statementId:nextStatement,draftRevision:'1',previousReconciliationId:previousId,openingAllocations:excessOpening,timingEvidence:nextNotes}),excessPlan);
  assert.equal((await nextReview(previousId,[{...nextOpening[0],reference:openingWithdrawal.reference}])).checks.allocations_valid,false,'fully cleared opening withdrawals cannot be cleared twice');
  await assert.rejects(nextReview(reconciliationId),{message:'STATEMENT_RECONCILIATION_ANCESTOR_REVIEW_REQUIRED'});
  await assert.rejects(transaction(web,()=>command(web,'review_fictional_statement_reconciliation_v3',[...owner.auth(),nextStatement,'1',previousId,nextOpening,nextNotes])),{code:'42501'});
  const gapStatement=randomUUID();await run('stage_fictional_statement_import',[...auth(),randomUUID(),gapStatement,channel,'1','2026-06-08','2026-06-10',bridgePlan.closingCents,bridgePlan.closingCents,'8'.repeat(64),'Bank local settlement date','Synthetic missing interval must be refused',[]]);
  await run('save_fictional_statement_match_draft_v2',[...auth(),randomUUID(),gapStatement,'0',[],'Synthetic empty draft for missing interval review','2026-06-01']);
  await assert.rejects(run('review_fictional_statement_reconciliation_v3',[...owner.auth(),gapStatement,'1',previousId,[],[]]),{message:'STATEMENT_RECONCILIATION_CONTIGUOUS_INTERVAL_REQUIRED'});
  const continuousApprovalName='approve_fictional_statement_reconciliation_v3',nextOperation=randomUUID(),nextReconciliation=randomUUID();
  const nextApprovalArgs=[...auth(),nextOperation,nextReconciliation,nextStatement,'1',previousId,'2',nextPlan.planSha256,nextOpening,nextNotes,'Synthetic consecutive statement approval'];
  await admin.query(`CREATE FUNCTION pg_temp.inject_continuous_clearance_fault() RETURNS trigger LANGUAGE plpgsql AS $fault$ BEGIN NEW.signed_cents:=NEW.signed_cents+1; RETURN NEW; END $fault$`);
  await admin.query('CREATE TRIGGER inject_continuous_clearance_fault BEFORE INSERT ON crest.statement_reconciliation_opening_allocations FOR EACH ROW EXECUTE FUNCTION pg_temp.inject_continuous_clearance_fault()');
  try{await assert.rejects(run(continuousApprovalName,nextApprovalArgs),{message:'STATEMENT_RECONCILIATION_CONTINUOUS_PROOF_REQUIRED'});}finally{await admin.query('DROP TRIGGER inject_continuous_clearance_fault ON crest.statement_reconciliation_opening_allocations');await admin.query('DROP FUNCTION pg_temp.inject_continuous_clearance_fault()');}
  const nextApproved=await run(continuousApprovalName,nextApprovalArgs);assert.equal(nextApproved.receipt.generation,'3');assert.deepEqual(await run(continuousApprovalName,nextApprovalArgs),nextApproved);
  const nextReference={operationId:nextOperation,reconciliationId:nextReconciliation,statementId:nextStatement,recoveryEpoch:owner.epoch};
  assert.deepEqual(parseReconciliationOutcome(nextApproved,owner.business,nextReference,{reference:nextReference,review:{statementId:nextStatement,draftRevision:'1',previousReconciliationId:previousId,openingAllocations:nextOpening,timingEvidence:nextNotes},expectedGeneration:'2',planSha256:nextPlan.planSha256,reason:'Synthetic consecutive statement approval'},owner.actor),nextApproved);
  assert.deepEqual(await run('lookup_fictional_statement_reconciliation_v3',[...auth(),nextOperation,owner.epoch]),nextApproved);
  const continuousCurrent=async statementId=>{const result=await run('read_fictional_statement_reconciliation_v3',[...owner.auth(),statementId]);assert.deepEqual(parseReconciliationCurrent(result,owner.business,statementId),result);return result;};
  assert.equal((await continuousCurrent(openingStatement)).state,'current');assert.equal((await continuousCurrent(nextStatement)).state,'current');
  const afterNextPayment=randomUUID();await run('record_direct_fictional_receipt',[...auth(),randomUUID(),afterNextPayment,owner.customer,channel,'1','2026-06-11','50','Synthetic receipt after next selected statement end',null,{namespace:'synthetic.bank',id:afterNextPayment,rawReference:'Synthetic after-next receipt '+afterNextPayment},{[arId]:'50'}]);
  assert.equal((await nextReview()).planSha256,nextPlan.planSha256);
  assert.equal((await continuousCurrent(nextStatement)).state,'current');
  const earlierAgain=await run('record_direct_fictional_receipt',receiptArgs(randomUUID(),randomUUID(),owner.customer,arId,'50'));
  await assert.rejects(nextReview(),{message:'STATEMENT_RECONCILIATION_ANCESTOR_REVIEW_REQUIRED'},'a changed earlier statement must block its dependent interval');
  assert.equal((await continuousCurrent(openingStatement)).state,'needs_review');const staleChild=await continuousCurrent(nextStatement);assert.equal(staleChild.state,'needs_review');assert.equal(staleChild.reason,'ancestor');assert.deepEqual(await run(continuousApprovalName,nextApprovalArgs),nextApproved);
  const blockedPreparation=await readReconciliationWorkspace(nextStatement);assert.equal(blockedPreparation.preparation.state,'ancestor_review_required');assert.equal(blockedPreparation.ordinaryMatchesSupported,false);assert.deepEqual(blockedPreparation.sources,[]);assert.equal(blockedPreparation.current.state,'needs_review');
  const repairedRootNotes=[...revisedNotes,{kind:'movement',movementId:earlierAgain.receipt.moneyMovementId,expectedClearOn:'2026-06-11',reason:'Synthetic actual earlier deposit included in renewed first statement review'}];
  const repairedRootPlan=await run('review_fictional_statement_reconciliation_v3',[...owner.auth(),openingStatement,'1',null,openingMatches,repairedRootNotes]);assert.equal(repairedRootPlan.readyForApprovalReview,true);assert.equal(repairedRootPlan.continuityKind,'initial');
  assert.deepEqual(parseReconciliationPlan(repairedRootPlan,owner.business,{statementId:openingStatement,draftRevision:'1',previousReconciliationId:null,openingAllocations:openingMatches,timingEvidence:repairedRootNotes}),repairedRootPlan);
  const repairedRoot=await run(continuousApprovalName,[...auth(),randomUUID(),randomUUID(),openingStatement,'1',null,'3',repairedRootPlan.planSha256,openingMatches,repairedRootNotes,'Synthetic renewed historical first statement approval']);assert.equal(repairedRoot.receipt.generation,'4');
  assert.equal((await continuousCurrent(nextStatement)).state,'needs_review');
  const renewedPreparation=await readReconciliationWorkspace(nextStatement);assert.equal(renewedPreparation.preparation.state,'continuing');assert.equal(renewedPreparation.preparation.previous.reconciliationId,repairedRoot.receipt.reconciliationId);assert.equal(renewedPreparation.accountGeneration,'4');assert(renewedPreparation.sources.some(row=>row.kind==='movement'&&row.movementId===earlierAgain.receipt.moneyMovementId&&row.remainingCents==='50'));
  const repairedNextNotes=[...nextNotes,{kind:'movement',movementId:earlierAgain.receipt.moneyMovementId,expectedClearOn:'2026-06-11',reason:'Synthetic actual new50 remains uncleared on second statement'}];
  const repairedNextPlan=await nextReview(repairedRoot.receipt.reconciliationId,nextOpening,repairedNextNotes);assert.equal(repairedNextPlan.readyForApprovalReview,true);assert.equal(repairedNextPlan.supportedOutstandingCents,'90');
  const repairedNext=await run(continuousApprovalName,[...auth(),randomUUID(),randomUUID(),nextStatement,'1',repairedRoot.receipt.reconciliationId,'4',repairedNextPlan.planSha256,nextOpening,repairedNextNotes,'Synthetic dependent interval renewed against latest actual first statement']);assert.equal(repairedNext.receipt.generation,'5');assert.equal((await continuousCurrent(nextStatement)).state,'current');assert.equal((await continuousCurrent(openingStatement)).state,'current');
  const lastStatement=randomUUID(),lastRows=[40,50,50].map(cents=>({id:randomUUID(),statementOn:'2026-06-11',signedCents:String(cents)}));
  await run('stage_fictional_statement_import',[...auth(),randomUUID(),lastStatement,channel,'1','2026-06-11','2026-06-12',nextClosing,String(BigInt(nextClosing)+140n),'9'.repeat(64),'Bank local settlement date','Synthetic third statement fully clearing exact remaining sources',lastRows]);
  const afterNextMovement=(await admin.query('SELECT m.id FROM crest.money_movements m JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id) WHERE e.business_id=$1 AND e.payment_id=$2',[owner.business,afterNextPayment])).rows[0].id;
  const lastMovements=[backdatedReceipt.receipt.moneyMovementId,earlierAgain.receipt.moneyMovementId,afterNextMovement],lastMatches=lastRows.map((row,index)=>({statementRowId:row.id,movementId:lastMovements[index],signedCents:row.signedCents}));
  await run('save_fictional_statement_match_draft_v2',[...auth(),randomUUID(),lastStatement,'0',lastMatches,'Synthetic remaining40 and50 plus new50 matched exactly','2026-06-01']);
  const lastPlan=await run('review_fictional_statement_reconciliation_v3',[...owner.auth(),lastStatement,'1',repairedNext.receipt.reconciliationId,[],[]]);assert.equal(lastPlan.readyForApprovalReview,true);assert.equal(lastPlan.supportedOutstandingCents,'0');assert.deepEqual(lastPlan.timingItems,[]);
  assert.deepEqual(parseReconciliationPlan(lastPlan,owner.business,{statementId:lastStatement,draftRevision:'1',previousReconciliationId:repairedNext.receipt.reconciliationId,openingAllocations:[],timingEvidence:[]}),lastPlan);
  const lastApproved=await run(continuousApprovalName,[...auth(),randomUUID(),randomUUID(),lastStatement,'1',repairedNext.receipt.reconciliationId,'5',lastPlan.planSha256,[],[],'Synthetic third contiguous statement approval']);assert.equal(lastApproved.receipt.generation,'6');assert.equal((await continuousCurrent(lastStatement)).state,'current');assert.equal((await continuousCurrent(nextStatement)).state,'current');assert.equal((await continuousCurrent(openingStatement)).state,'current');
  const alternativeNotes=[...openingNotes,repairedRootNotes.at(-1)],alternativePlan=await run('review_fictional_statement_reconciliation_v3',[...owner.auth(),overlappingStatement,'1',null,overlapOpening,alternativeNotes]);assert.equal(alternativePlan.readyForApprovalReview,true);
  await assert.rejects(run(continuousApprovalName,[...auth(),randomUUID(),randomUUID(),overlappingStatement,'1',null,'6',alternativePlan.planSha256,overlapOpening,alternativeNotes,'Synthetic alternative overlap cannot consume already approved sources']),{message:'STATEMENT_RECONCILIATION_OVERLAPPING_APPROVAL'});
  await assert.rejects(transaction(web,()=>command(web,continuousApprovalName,nextApprovalArgs)),{code:'42501'});
  await assert.rejects(finance.query('SELECT crest_private.statement_plan_v3($1::uuid,$2::uuid,$3::bigint,$4::uuid,$5::jsonb,$6::jsonb,$7::text)',[owner.business,nextStatement,'1',repairedRoot.receipt.reconciliationId,JSON.stringify(nextOpening),JSON.stringify(repairedNextNotes),'UTC']),{code:'42501'});
  const beforeWorkspaceReads=await counts(),lastPreparation=await readReconciliationWorkspace(lastStatement);assert.equal(lastPreparation.current.state,'current');assert.equal(lastPreparation.accountGeneration,'6');assert.equal(lastPreparation.history[0].reconciliationId,lastApproved.receipt.reconciliationId);assert(lastPreparation.sources.every(row=>row.remainingCents==='0'));assert.deepEqual(lastPreparation.savedReview,{openingAllocations:[],timingEvidence:[]});
  const listed=await run('read_fictional_reconciliation_statements',[...owner.auth(),null]),directory=parseReconciliationStatements(listed,owner.business,null);assert.equal(directory.hasMore,false);assert.equal(directory.rows.length,(await admin.query('SELECT count(*)::int AS n FROM crest.statement_imports WHERE business_id=$1',[owner.business])).rows[0].n);assert.equal(directory.rows.find(row=>row.statementId===openingStatement).approval.reconciliationId,repairedRoot.receipt.reconciliationId);assert.equal(directory.rows.find(row=>row.statementId===overlappingStatement).approval,null);
  const afterFirst=directory.rows[0].statementId,nextDirectory=parseReconciliationStatements(await run('read_fictional_reconciliation_statements',[...owner.auth(),afterFirst]),owner.business,afterFirst);assert.deepEqual(nextDirectory.rows.map(row=>row.statementId),directory.rows.slice(1).map(row=>row.statementId));
  assert.deepEqual((await run('read_fictional_reconciliation_statements',[...other.auth(),null])).rows,[]);await assert.rejects(run('read_fictional_reconciliation_statements',[...other.auth(),afterFirst]),{message:'STATEMENT_RECONCILIATION_CURSOR_REQUIRED'});
  assert.deepEqual(await readReconciliationWorkspace(randomUUID()),{state:'absent'});await assert.rejects(transaction(web,()=>command(web,'read_fictional_reconciliation_workspace',[...owner.auth(),lastStatement])),{code:'42501'});assert.deepEqual(await counts(),beforeWorkspaceReads);
  const originalDraft=parseReconciliationPendingOperation({kind:'draft',reference:{operationId:openingOnlyOperation,statementId:openingOnlyStatement,recoveryEpoch:owner.epoch,expectedRevision:'0'}});
  const originalApproval=parseReconciliationPendingOperation({kind:'approval',reference:nextReference});
  const originalArgs=operation=>[...auth(),operation.reference.operationId,operation.reference.recoveryEpoch,operation.kind,operation.reference.statementId,operation.kind==='draft'?operation.reference.expectedRevision:null,operation.kind==='approval'?operation.reference.reconciliationId:null];
  const recoverOriginal=operation=>run('lookup_fictional_reconciliation_original',originalArgs(operation));
  const recoveredDraft=await recoverOriginal(originalDraft);assert.equal(parseReconciliationRecovery(recoveredDraft,owner.business,originalDraft).state,'committed');assert.deepEqual(recoveredDraft,openingOnlySaved);
  await run('save_fictional_statement_match_draft_v2',[...auth(),randomUUID(),openingOnlyStatement,'1',[],'Synthetic later empty match draft must not replace original lookup','2026-06-01']);assert.deepEqual(await recoverOriginal(originalDraft),openingOnlySaved);
  assert.deepEqual(await recoverOriginal(originalApproval),nextApproved);assert.deepEqual(await run('retire_fictional_reconciliation_original',[...originalArgs(originalApproval),'Review recorded approval; retain its original result']),nextApproved);
  const abandonedDraft=parseReconciliationPendingOperation({kind:'draft',reference:{operationId:randomUUID(),statementId:lastStatement,recoveryEpoch:owner.epoch,expectedRevision:'1'}});
  assert.deepEqual(await recoverOriginal(abandonedDraft),{state:'absent'});
  const beforeRetirement=await counts(),retiredDraft=await run('retire_fictional_reconciliation_original',[...originalArgs(abandonedDraft),'Synthetic owner abandons the absent draft save']);assert.equal(parseReconciliationRecovery(retiredDraft,owner.business,abandonedDraft,true).state,'retired');
  assert.deepEqual(await recoverOriginal(abandonedDraft),retiredDraft);assert.deepEqual(await run('retire_fictional_reconciliation_original',[...originalArgs(abandonedDraft),'A later retry retains the first retirement decision']),retiredDraft);
  const delayedDraft=await run('save_fictional_statement_match_draft_v2',[...auth(),abandonedDraft.reference.operationId,lastStatement,'1',lastMatches,'A delayed original draft must never apply','2026-06-01']);assert.deepEqual(delayedDraft,{state:'conflict',reason:'operation'});
  const abandonedApproval=parseReconciliationPendingOperation({kind:'approval',reference:{operationId:randomUUID(),reconciliationId:randomUUID(),statementId:lastStatement,recoveryEpoch:owner.epoch}});
  const retiredApproval=await run('retire_fictional_reconciliation_original',[...originalArgs(abandonedApproval),'Synthetic owner abandons an absent approval']);assert.equal(parseReconciliationRecovery(retiredApproval,owner.business,abandonedApproval,true).state,'retired');
  assert.deepEqual(await run(continuousApprovalName,[...auth(),abandonedApproval.reference.operationId,abandonedApproval.reference.reconciliationId,lastStatement,'1',repairedNext.receipt.reconciliationId,'6',lastPlan.planSha256,[],[],'Delayed approval is fenced by retained retirement']),{state:'conflict',reason:'operation'});
  const wrongOriginal={...abandonedDraft,reference:{...abandonedDraft.reference,expectedRevision:'0'}};assert.deepEqual(await recoverOriginal(wrongOriginal),{state:'conflict',reason:'operation'});
  for(const key of['events','entries','lines'])assert.equal((await counts())[key],beforeRetirement[key]);
  await assert.rejects(transaction(web,()=>command(web,'retire_fictional_reconciliation_original',[...originalArgs(abandonedDraft),'Unauthorized retirement must refuse'])),{code:'42501'});
  await assert.rejects(transaction(web,()=>command(web,'read_fictional_recorded_income_statement_v3',[...owner.auth(),'2026-06-01','2026-06-06'])),{code:'42501'});
  const beforeSourceExport=await counts();
  const actualColumns=(await admin.query("SELECT n.nspname||'.'||c.relname AS table,a.attname AS column FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_attribute a ON a.attrelid=c.oid WHERE n.nspname IN('crest','crest_private') AND c.relkind='r' AND a.attnum>0 AND NOT a.attisdropped ORDER BY n.nspname,c.relname,a.attnum")).rows;
  assert.equal(verifyExportCoverage(candidate.coverage,actualColumns,144).tables,209);
  assert.equal(openingPosted144SourceInventory.length,209);
  const password=randomBytes(32).toString('hex');backupLogin='crest_opening_backup_test_0'+randomBytes(8).toString('hex');
  await sandbox.admin.query('CREATE ROLE "'+backupLogin+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '+"'"+password+"'");
  await sandbox.admin.query('GRANT crest_backup_reader TO "'+backupLogin+'" WITH INHERIT FALSE,SET TRUE');
  const readerTarget=new URL(target);readerTarget.username=backupLogin;readerTarget.password=password;
  reader=new pg.Client({connectionString:readerTarget.toString(),options:'-c role=crest_backup_reader',connectionTimeoutMillis:5000,query_timeout:6000});await reader.connect();
  assert.equal((await verifyRecoveryBackupReader(reader,candidate.registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)})))).sourceSchemaVersion,144);
  const observed=await withRecoveryBackupLease(reader,owner.business,new AbortController().signal,lease=>lease.capture(async(snapshot,signal)=>({routines:await captureRecoveryRoutineCatalog(snapshot,signal),schema:await captureRecoverySchemaCatalog(snapshot,signal)})));
  if(process.env.CREST_TEST_EVIDENCE_DIRECTORY)await writeFile(join(process.env.CREST_TEST_EVIDENCE_DIRECTORY,'opening144-catalog-observation.json'),JSON.stringify({registered:false,migrationFile:candidate.file,migrationSha256:candidate.sha256,migrationRegistrySha256:candidate.registrySha256,parts:candidate.parts,routineCount:observed.value.routines.routineCount,routineSha256:observed.value.routines.sha256,schemaObjectCount:observed.value.schema.objectCount,schemaSha256:observed.value.schema.sha256},null,2)+'\n');
  assert.equal(candidate.sha256,openingPosted144SourceProfile.migrationSha256);assert.equal(candidate.registrySha256,openingPosted144SourceProfile.migrationRegistrySha256);
  // Each recovery lease deliberately closes its dedicated client on release.
  reader=new pg.Client({connectionString:readerTarget.toString(),options:'-c role=crest_backup_reader',connectionTimeoutMillis:5000,query_timeout:6000});await reader.connect();
  const instance=await captureOpeningPosted144CandidateSources({client:reader,leaseBusinessId:owner.business,migrations:candidate.registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}))},new AbortController().signal);reader=null;
  const instanceFiles=formatOpeningPosted144CandidateSourceExport(instance),instanceManifest=JSON.parse(Buffer.from(instanceFiles['instance_manifest.json']).toString());
  assert.equal(instanceManifest.sourceCount,209);assert.equal(instanceManifest.sourceSchemaVersion,144);assert.equal(instanceManifest.catalogRegistered,false);assert.equal(instanceManifest.completeBackup,false);assert.equal(Object.keys(instanceFiles).length,213);
  assert.equal(instanceManifest.canonicalDefinition.routineSha256,observed.value.routines.sha256);assert.equal(instanceManifest.canonicalDefinition.schemaSha256,observed.value.schema.sha256);
  assert.throws(()=>formatInstanceSourceExport143(instance));assert.throws(()=>formatOpeningPosted144CandidateSourceExport({forRecoveryTools:instance.forRecoveryTools}));
  reader=new pg.Client({connectionString:readerTarget.toString(),options:'-c role=crest_backup_reader'});await reader.connect();
  const registered=await captureInstanceSources144({client:reader,leaseBusinessId:owner.business,migrations:candidate.registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}))},new AbortController().signal);reader=null;
  const registeredFiles=formatInstanceSourceExport144(registered),registeredManifest=JSON.parse(Buffer.from(registeredFiles['instance_manifest.json']).toString());assert.equal(registeredManifest.profile,'crest.private-instance-csv144.v1');assert.equal(registeredManifest.catalogRegistered,true);assert.equal(registeredManifest.sourceCount,209);assert.equal(Object.keys(registeredFiles).length,213);assert.deepEqual(registeredManifest.canonicalDefinition,instanceManifest.canonicalDefinition);
  assert.throws(()=>formatInstanceSourceExport144(instance));assert.throws(()=>formatOpeningPosted144CandidateSourceExport(registered));assert.throws(()=>formatInstanceSourceExport144({forRecoveryTools:registered.forRecoveryTools}));
  for(const [name,bytes]of Object.entries(instanceFiles).filter(([name])=>name.endsWith('.csv')))assert(Buffer.from(registeredFiles[name]).equals(Buffer.from(bytes)));
  const cliRequest=join(sandbox.workspace,'registered144-instance-request.json');await writeFile(cliRequest,JSON.stringify({schemaVersion:2,sourceSet:'instance_sources',leaseBusinessId:owner.business,databaseUrl:readerTarget.toString(),rootCertificateFile:null,outputParent:sandbox.workspace}),{flag:'wx',mode:0o600});
  // The current CLI must refuse a database that still has the historical144 head.
  await assert.rejects(runOperatorSourceCommand([cliRequest],new AbortController().signal));
  reader=new pg.Client({connectionString:readerTarget.toString(),options:'-c role=crest_backup_reader'});await reader.connect();await withRecoveryBackupLease(reader,owner.business,new AbortController().signal,lease=>lease.capture(async(snapshot,signal)=>{let stage='originals';try{const originals=await captureRecoveryOriginalInventory(snapshot,signal);stage='funding_ranges';await verifyRecoveryFundingRanges(snapshot,signal);stage='finance';const finance=(await captureRecoveryFinancialControls(snapshot,signal)).forRecoveryTools();return {originals,finance};}catch(error){if(process.env.CREST_TEST_EVIDENCE_DIRECTORY)await writeFile(join(process.env.CREST_TEST_EVIDENCE_DIRECTORY,'registered144-recovery-refusal.json'),JSON.stringify({stage,controlStage:typeof error?.stage==='string'?error.stage:null})+'\n');throw error;}}));reader=null;
  const instanceNeutral=await sandbox.connect(await sandbox.database());await instanceNeutral.query(Buffer.from(instanceFiles['instance_reimport.sql']).toString());
  const instanceEscapes=JSON.parse(Buffer.from(instanceFiles['instance_escape_map.json']).toString());
  for(const source of instance.forRecoveryTools().sources){const filename=source.source.replace('.','_')+'.csv',imported=(await instanceNeutral.query('SELECT * FROM crest_instance_source."'+source.source.replace('.','_')+'"')).rows;assert.deepEqual(readCurrentBusinessCsv(Buffer.from(instanceFiles[filename]).toString(),source.columns,instanceEscapes[filename]),source.rows);assert.deepEqual(imported.map(row=>JSON.stringify(source.columns.map(column=>row[column]))).sort(),source.rows.map(row=>JSON.stringify(source.columns.map(column=>row[column]))).sort());}
  assert.equal((await instanceNeutral.query('SELECT count(*)::int AS n FROM crest_instance_source._crest_export')).rows[0].n,209);
  const dictionary=(await admin.query('SELECT * FROM crest_private.business_source_dictionary_v6()')).rows;
  assert.deepEqual(dictionary.map(row=>({source:row.source_name,columns:row.fields})).sort((a,b)=>a.source.localeCompare(b.source)),[...currentBusinessSourceInventory144].sort((a,b)=>a.source.localeCompare(b.source)));
  assert.equal(dictionary.length,187);
  assert.deepEqual((await admin.query('SELECT * FROM crest_private.business_source_dictionary_v5()')).rows.map(row=>({source:row.source_name,columns:row.fields})),currentBusinessSourceInventory143);
  for(const source of [...openingPostedSourceAdditions,...openingPostedSourceExtensions]){
   const actual=(await admin.query('SELECT attname FROM pg_attribute WHERE attrelid=$1::regclass AND attnum>0 AND NOT attisdropped ORDER BY attnum',[source.source])).rows.map(row=>row.attname);
   assert.deepEqual([...currentBusinessSourceInventory144.find(row=>row.source===source.source).columns].sort(),actual.sort());
  }
  const exporter=await sandbox.connect(target);await exporter.query('SET ROLE crest_export');
  const captured=await transaction(exporter,()=>captureCurrentBusinessRows144(owner.business,async(sql,args)=>(await exporter.query(sql,args)).rows,()=>{}),'REPEATABLE READ READ ONLY');
  assert.equal(captured.sources.length,187);for(const source of openingPostedSourceAdditions)assert(captured.sources.find(row=>row.source===source.source).rows.length>0,source.source);
  assert(captured.sources.find(row=>row.source==='crest.statement_match_draft_revisions').rows.some(row=>row.schema_version==='2'));
  assert(captured.sources.find(row=>row.source==='crest_private.operations').rows.some(row=>row.command_type==='finance.reconciliation.retire'));
  const financeExport=formatOpeningPostedFinanceSource(captured).forServer(),financeChecked=verifyFinanceSourceExport(financeExport.manifest,financeExport.files,owner.business);
  assert.equal(financeChecked.verified,true);assert.equal(financeChecked.profile,'crest.posted-finance-source.v24');assert.equal(financeChecked.debitCents,financeChecked.creditCents);assert(BigInt(financeChecked.debitCents)>9007199254740991n);
  assert.deepEqual(verifyOpeningPostedFinanceSource(financeExport.manifest,financeExport.files,owner.business),financeChecked);
  for(const corrupt of[
   source=>{source.sources.find(row=>row.source==='crest.journal_lines').rows[0].debit_cents='1';},
   source=>{const table=source.sources.find(row=>row.source==='crest.opening_posted_components');table.rows.pop();source.recordCount--;},
   source=>{const row=source.sources.find(table=>table.source==='crest.receivable_items').rows.find(row=>row.opening_origin_id!==null);row.invoice_id=randomUUID();},
   source=>{const row=source.sources.find(table=>table.source==='crest.statement_match_draft_revisions').rows.find(row=>row.schema_version==='2');row.schema_version='1';},
  ]){const changed=structuredClone(captured);corrupt(changed);assert.throws(()=>formatOpeningPostedFinanceSource(changed));}
  const csv=formatCurrentBusinessCsv(captured),escapes=JSON.parse(Buffer.from(csv.files['current_business_escape_map.json']).toString());
  for(const source of captured.sources){const filename=source.source.replace('.','_')+'.csv';assert.deepEqual(readCurrentBusinessCsv(Buffer.from(csv.files[filename]).toString(),source.columns,escapes[filename]??[]),source.rows);}
  const binding={appReleaseId:'a'.repeat(40),sourceSchemaVersion:144};assert(formatCurrentBusinessWorkbook(captured,binding).bytes.length>0);
  const neutral=await sandbox.connect(await sandbox.database());await neutral.query(Buffer.from(formatCurrentBusinessReimport(captured,binding)).toString());
  for(const source of captured.sources){const imported=(await neutral.query('SELECT * FROM crest_portable_source."'+source.source.replace('.','_')+'"')).rows;assert.deepEqual(imported.map(row=>JSON.stringify(source.columns.map(column=>row[column]))).sort(),source.rows.map(row=>JSON.stringify(source.columns.map(column=>row[column]))).sort());}
  assert.equal((await neutral.query('SELECT count(*)::int AS n FROM crest_portable_source._crest_export')).rows[0].n,187);
  await assert.rejects(transaction(web,()=>command(web,'business_source_page_v6',[owner.business,'crest.opening_cutovers',null,null,100])),{code:'42501'});
  await assert.rejects(transaction(exporter,()=>command(exporter,'business_source_page_v6',[owner.business,'crest.opening_cutovers',null,null,100])),{message:'BUSINESS_SOURCE_SNAPSHOT_REQUIRED'});
  assert.deepEqual(await counts(),beforeSourceExport);
  const exportPassword=randomBytes(32).toString('hex');exportLogin='crest_opening_export_0'+randomBytes(8).toString('hex');
  await sandbox.admin.query('CREATE ROLE "'+exportLogin+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '+"'"+exportPassword+"'");
  await sandbox.admin.query('GRANT crest_export TO "'+exportLogin+'" WITH INHERIT FALSE,SET TRUE');
  const endpoint=new URL(target);endpoint.username=exportLogin;endpoint.password=exportPassword;
  const collector=createCurrentBusinessSourceCollector({environment:'test',connectionString:endpoint.toString(),businessId:owner.business,migrationIdentity:candidate.registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}))});
  const financialCollector=createOpeningPostedFinanceSourceCollector({environment:'test',connectionString:endpoint.toString(),businessId:owner.business,migrationIdentity:candidate.registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}))}),financialCapture=(await financialCollector(new AbortController().signal)).forFinanceServer();
  assert.equal(financialCapture.profile,'crest.posted-finance-source.v24');assert.equal(verifyFinanceSourceExport(financialCapture.manifest,financialCapture.files,owner.business).debitCents,financeChecked.debitCents);
  const collected=await collector(new AbortController().signal);assert.equal(collected.forCurrentBusinessServer().profile,'crest.current-business-rows.v6');assert.equal(collected.forCurrentBusinessServer().sources.length,187);assert(collected.forCurrentBusinessProviderServer());
  const exportJob=randomUUID(),requestOperation=randomUUID(),release='a'.repeat(40);
  const requested=await transaction(web,()=>command(web,'request_current_source_export_v10_for_execution',[...auth(),requestOperation,exportJob,release]));assert.equal(requested.state,'created');assert.equal(requested.result.receipt.job.source_schema_version,144);
  assert.deepEqual((await transaction(web,()=>command(web,'request_current_source_export_v10_for_execution',[...auth(),requestOperation,exportJob,release]))).result,requested.result);
  const oldExport=await transaction(web,()=>command(web,'request_current_source_export_v9_for_execution',[...other.auth(),other.epoch,randomUUID(),randomUUID(),release]));assert.equal(oldExport.state,'created');assert.equal(oldExport.result.receipt.job.source_schema_version,143);
  const leaseId=randomUUID(),claimed=await command(web,'claim_source_export',[...auth(),randomUUID(),exportJob,'1',leaseId]);custody=await custodyFixture(async()=>{});
  const stages={authorize:'authorize_source_export_worker',snapshot:'record_source_export_snapshot',intent:'record_source_export_part_intent',verified:'record_source_export_part_verified',ready:'record_source_export_ready'},readyOperation=randomUUID();
  const jobs=Object.fromEntries(Object.entries(stages).map(([stage,name])=>[stage,value=>command(web,name,[...auth(),...stage==='ready'?[readyOperation,claimed.receipt.job.version]:[],JSON.stringify(value)])]));
  const worker=createCurrentBusinessExportWorker({businessId:owner.business,appReleaseId:release,sourceSchemaVersion:144},collector,custody.store,jobs);
  const delivered=(await worker.run({formatVersion:1,profile:'crest.current-business-source-bundle.v1',businessId:owner.business,actorId:owner.actor,exportJobId:exportJob,recoveryEpoch:owner.epoch,leaseId},new AbortController().signal)).forServer();
  assert.equal((await admin.query('SELECT state FROM crest_private.export_jobs WHERE id=$1',[exportJob])).rows[0].state,'Ready');assert(custody.requests.some(row=>row.method==='PUT'));assert(custody.requests.some(row=>row.method==='GET'));
  const inventoryBuilder=createSourceExportInventoryBuilder(owner.business,exportJob);for(let request=inventoryBuilder.request();request;request=inventoryBuilder.request())inventoryBuilder.append(await command(web,'read_source_export_download_page',[...owner.auth(),exportJob,delivered.generationId,request.afterOrdinal]));
  const downloadInventory=inventoryBuilder.snapshot().forDownloadInventory();assert.equal(downloadInventory.header.sourceSchemaVersion,144);
  const downloadAccess={async downloadPart(_credential,request){const raw=await command(web,'read_source_export_download_part',[...owner.auth(),request.exportJobId,request.generationId,request.partId]);return {forServer:()=>parseSourceExportDownloadPermit(raw,owner.business,owner.actor,request)};},async recordDownloadAccess(_credential,request,permit){const raw=await transaction(web,()=>command(web,'record_source_export_download_access',[...owner.auth(),request.exportJobId,request.generationId,request.partId,JSON.stringify(sourceExportDownloadPermitRecord(permit))]));return {forServer:()=>parseSourceExportDownloadAccessReceipt(raw,permit)};}};
  const delivery=createSourceExportDownloadReader(owner.business,downloadAccess,custody.store),signal=new AbortController().signal;
  const browserReader=createCurrentSourceFileReader(downloadInventory,{async receive(_header,file,_proof,current,consume){await delivery.deliver('synthetic-authority-port',{exportJobId:exportJob,generationId:delivered.generationId,partId:file.partId},current,consume);}});
  const fresh=async()=>({credential:'synthetic-authority-port',expiresAt:Date.now()+60000}),logical=await browserReader.list(fresh,signal);assert(logical.some(file=>file.name==='business_records.xlsx'));
  const downloaded={};for(const name of['crest_opening_posted_components.csv','crest_statement_reconciliations.csv','current_business_escape_map.json','business_records.xlsx'])await browserReader.receive(name,fresh,signal,async file=>{downloaded[name]=Buffer.from(file.bytes);});
  const downloadedEscapes=JSON.parse(downloaded['current_business_escape_map.json'].toString());for(const sourceName of['crest.opening_posted_components','crest.statement_reconciliations']){const source=captured.sources.find(row=>row.source===sourceName),name=sourceName.replace('.','_')+'.csv';assert.deepEqual(readCurrentBusinessCsv(downloaded[name].toString(),source.columns,downloadedEscapes[name]??[]),source.rows);}
  assert.equal(downloaded['business_records.xlsx'].subarray(0,2).toString(),'PK');browserReader.dispose();inventoryBuilder.dispose();
  for(const key of['events','entries','lines'])assert.equal((await counts())[key],beforeSourceExport[key]);
  const restoreExpected=await transaction(exporter,()=>captureCurrentBusinessRows144(owner.business,async(sql,args)=>(await exporter.query(sql,args)).rows,()=>{}),'REPEATABLE READ READ ONLY');
  const restored=await exerciseOpeningFundsCandidateRestore(admin,target,async client=>{
   await client.query('SET ROLE crest_export');
   const actual=await transaction(client,()=>captureCurrentBusinessRows144(owner.business,async(sql,args)=>(await client.query(sql,args)).rows,()=>{}),'REPEATABLE READ READ ONLY');
   assert.deepEqual(actual.sources,restoreExpected.sources);assert.equal(actual.recordCount,restoreExpected.recordCount);
   await client.query('RESET ROLE');await client.query('SET ROLE crest_finance_preview');
   assert.deepEqual(await transaction(client,()=>command(client,'lookup_fictional_reconciliation_original',originalArgs(abandonedApproval))),retiredApproval);
   assert.equal((await transaction(client,()=>command(client,'read_fictional_statement_reconciliation_v3',[...owner.auth(),lastStatement]))).state,'current');
  },{schemaVersion:144,openingBalanceDetails:true,additionalProposals:openingPostedParts});
  assert.equal(restored.independentCluster,true);assert.equal(restored.completeBackup,false);assert.equal(restored.proposals.length,openingPostedParts.length+9);
  assert.equal((await admin.query('SELECT count(*)::int AS n FROM supabase_migrations.schema_migrations')).rows[0].n,144);
  const originalContender=await sandbox.connect(target);await originalContender.query('SET ROLE crest_finance_preview');
  await exerciseOpeningJournalOriginalRecovery({sandbox,target,readerTarget:readerTarget.toString(),exportTarget:endpoint.toString(),admin,finance,web,contender:originalContender,owner,other,approved,posted,approvalArgs,postArgs});
 }finally{if(reader)await reader.end();if(custody)await custody.close();if(backupLogin)await sandbox.admin.query('DROP ROLE "'+backupLogin+'"');if(exportLogin)await sandbox.admin.query('DROP ROLE "'+exportLogin+'"');await sandbox.close();}
});
