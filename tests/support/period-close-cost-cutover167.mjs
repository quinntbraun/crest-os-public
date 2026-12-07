import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {readPeriodCloseCostInventory} from '../../src/bookkeeping/period-close-cost-inventory.ts';
import {saveCloseCostReview,recoverCloseCostReview,readCloseCostReviews} from '../../src/bookkeeping/period-close-cost-review-command.ts';
import {readPeriodCloseOwnerWorkspace} from '../../src/bookkeeping/period-close-owner-workspace.ts';
import {parsePeriodCloseOwnerWorkspace} from '../../src/bookkeeping/period-close-owner-workspace-contract.ts';
async function tx(client,work){await client.query('BEGIN');try{const value=await work();await client.query('COMMIT');return value;}catch(error){await client.query('ROLLBACK');throw error;}}
export async function exerciseCloseCostCutover167({sandbox,admin,finance,owner,directory,binding,expenseId,billId,seed}){
 const bytes=await readFile('planning/proposals/period_close_cost_cutover167.sql');
 const originals=(await admin.query("SELECT result FROM crest_private.operations WHERE business_id=$1 AND command_type='finance.close_cost_review.save' AND state='committed' ORDER BY created_at,operation_id",[owner.business])).rows.map(row=>row.result);assert.equal(originals.length,5);
 const ledger=async()=>(await admin.query("SELECT encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text),'[]'::jsonb)::text,'UTF8')),'hex') AS hash FROM crest.journal_lines t WHERE business_id=$1",[owner.business])).rows[0].hash;
 const before=await ledger();await sandbox.applyHeldSql(admin,bytes.toString());
 const signature='crest_commands.read_fictional_period_close_cost_inventory_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)';
 for(const role of ['crest_web','crest_finance_preview','crest_export','crest_backup_reader'])assert.equal((await admin.query("SELECT has_function_privilege($1,$2,'EXECUTE') AS allowed",[role,signature])).rows[0].allowed,false);await admin.query('GRANT EXECUTE ON FUNCTION '+signature+' TO crest_finance_preview');
 const query=async(sql,args)=>(await finance.query(sql,args)).rows[0].result;
 const epoch=(await admin.query('SELECT active_epoch FROM crest_private.business_recovery_authorities WHERE business_id=$1',[owner.business])).rows[0].active_epoch;
 const initial=await tx(finance,async()=>{const costs=await readPeriodCloseCostInventory(query,owner.auth(),binding,true);return {costs,reviews:await readCloseCostReviews(query,owner.auth(),costs)};});
 assert.equal(initial.costs.approvedCutover.cutoverOn,'2026-06-01');assert.equal(initial.costs.approvedCutover.timeZone,binding.timeZone);assert.equal(binding.openingBoundary,false);assert(initial.reviews.rows.filter(row=>row.itemId===expenseId||row.itemId===billId).every(row=>!row.sourceCurrent&&!row.disclosureApproved));
 const {oldExpense,oldBill}=await seed(epoch);
 const current=await tx(finance,async()=>{const costs=await readPeriodCloseCostInventory(query,owner.auth(),binding,true);return {costs,reviews:await readCloseCostReviews(query,owner.auth(),costs)};});
 for(const id of [oldExpense,oldBill]){assert(current.costs.preCutoverSources.some(row=>row.sourceId===id));assert(!current.reviews.rows.some(row=>row.itemId===id));}
 assert(!current.costs.pendingExpenses.some(row=>row.expenseId===oldExpense));assert(!current.costs.pendingBills.some(row=>row.billId===oldBill));
 const make=(kind,itemId)=>({reference:{operationId:randomUUID(),recoveryEpoch:epoch,periodId:binding.periodId,itemKind:kind,itemId},periodGeneration:binding.generation,sourceSha256:current.costs.sourceSha256,expectedPreviousOperationId:null,decision:'disclose_for_qualified_close',evidence:{reference:'Synthetic current cutover source evidence',sha256:'d'.repeat(64)},reason:'Synthetic explicit review of cost classification'});
 for(const [kind,id] of [['expense_draft',oldExpense],['supplier_bill_draft',oldBill]]){const input=make(kind,id);assert.deepEqual(await tx(finance,()=>saveCloseCostReview(query,owner.auth(),owner.business,epoch,input)),{state:'conflict',reason:'source'});assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest_private.operations WHERE business_id=$1 AND operation_id=$2',[owner.business,input.reference.operationId])).rows[0].n,0);}
 // Exercise the upgraded writer positively, with rollback so accepted original history stays fixed.
 await finance.query('BEGIN');try{const input=make('expense_draft',expenseId),prior=current.reviews.rows.find(row=>row.itemId===expenseId);input.expectedPreviousOperationId=prior.reviewOperationId;const saved=await saveCloseCostReview(query,owner.auth(),owner.business,epoch,input);assert.equal(saved.state,'committed');assert.equal(saved.receipt.sourceSha256,current.costs.sourceSha256);await finance.query('SET CONSTRAINTS ALL IMMEDIATE');}finally{await finance.query('ROLLBACK');}
 for(const receipt of originals){const ref={operationId:receipt.operationId,recoveryEpoch:receipt.recoveryEpoch,periodId:receipt.periodId,itemKind:receipt.itemKind,itemId:receipt.itemId};assert.deepEqual((await tx(finance,()=>recoverCloseCostReview(query,owner.auth(),owner.business,ref))).receipt,receipt);}
 const workspace=await tx(finance,()=>readPeriodCloseOwnerWorkspace(query,owner.auth(),owner.business,'2026-07-15',true,true,'actualReturn',true,true,true));const parsed=parsePeriodCloseOwnerWorkspace(workspace,owner.business,'2026-07-15',true,'actualReturn',true,true);assert.equal(parsed.state,'review');
 assert.equal(workspace.review.basis.disclosure,null);
 for(const row of current.costs.preCutoverSources.filter(row=>row.sourceId===oldExpense||row.sourceId===oldBill)){assert(workspace.review.basis.exceptions.some(item=>item.id===row.operationId&&item.kind==='opening'));}
 assert.equal(workspace.review.lockAuthorized,false);
 await assert.rejects(tx(finance,()=>readPeriodCloseCostInventory(query,owner.auth(),{...binding,generation:String(BigInt(binding.generation)+2n)},true)),error=>error.code==='40001');
 const foreign=owner.auth();foreign[7]=randomUUID();await assert.rejects(tx(finance,()=>readPeriodCloseCostInventory(query,foreign,{...binding,businessId:foreign[7]},true)),error=>error.code==='42501');
 assert.equal(await ledger(),before);
 await writeFile(directory+'/held167-cost-cutover-owner-workspace.json',JSON.stringify(workspace)+'\n');
 const proof={candidateSha256:createHash('sha256').update(bytes).digest('hex'),approvedCutover:current.costs.approvedCutover,laterMonthPreCutoverExpenseAndBillSeparated:true,preCutoverReviewsRefusedWithoutOperation:true,upgradeInvalidatesCurrentApproval:true,priorOriginalReceiptsUnchanged:true,upgradedWriterAndDeferredChecksPassInRollback:true,ownerWorkspaceOpeningExceptionsNotDisclosed:true,staleGenerationAndForeignScopeRefused:true,ledgerUnchanged:true,registered:false,realUseReady:false};await writeFile(directory+'/held167-cost-cutover-proof.json',JSON.stringify(proof,null,2)+'\n');return proof;
}
