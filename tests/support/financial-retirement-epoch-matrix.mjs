import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {recoverDirectReceiptWithFee} from '../../src/bookkeeping/direct-receipt-fee-command.ts';
import {recoverOwnerCustodyReceipt} from '../../src/bookkeeping/owner-custody-receipt-command.ts';
import {recoverOwnerCapitalReturn} from '../../src/bookkeeping/owner-capital-return-command.ts';
import {recoverOwnerCapitalReturnReversal} from '../../src/bookkeeping/owner-capital-return-reversal-command.ts';
import {recoverOwnerRepayment} from '../../src/bookkeeping/owner-repayment-command.ts';
import {recoverOwnerCustodyExpense} from '../../src/bookkeeping/expenses/owner-custody-expense-command.ts';
import {recoverMixedOwnerExpense} from '../../src/bookkeeping/expenses/mixed-owner-expense-command.ts';

const cases=[['receipt_fee',recoverDirectReceiptWithFee,'paymentId'],['custody_receipt',recoverOwnerCustodyReceipt,'paymentId'],['capital_return',recoverOwnerCapitalReturn,'settlementId'],['capital_return_reversal',recoverOwnerCapitalReturnReversal,'reversalId'],['owner_repayment',recoverOwnerRepayment,'settlementId'],['custody_expense',recoverOwnerCustodyExpense,'postedExpenseId'],['mixed_expense',recoverMixedOwnerExpense,'postedExpenseId']];
// Real command/receipt diagnostic using the existing complete installed workflow.
// No permission is added, and controlled authority changes are not a restore drill.
export async function exerciseFinancialRetirementEpochMatrix({admin,finance,owner}){
 const tx=async run=>{await finance.query('BEGIN');try{const result=await run();await finance.query('COMMIT');return result;}catch(error){await finance.query('ROLLBACK');throw error;}},query=async(sql,args)=>(await finance.query(sql,args)).rows[0].result;
 const financial=async()=>{const result=[];for(const name of ['financial_events','journal_entries','journal_lines','money_movements','funding_origins','funding_partitions'])result.push({name,rows:(await admin.query('SELECT to_jsonb(t)::text AS value FROM crest.'+name+' t ORDER BY to_jsonb(t)::text')).rows});return result;};
 const before=await financial(),entries=[];
 for(const [name,recover,key]of cases){
  const reference={operationId:randomUUID(),recoveryEpoch:owner.epoch,[key]:randomUUID()};let call;
  const captured=async(sql,args)=>{const raw=await query(sql,args);call={sql,args:[...args],raw};return raw;};
  try{const first=await tx(()=>recover(captured,owner.auth(),owner.business,owner.epoch,reference,'Synthetic explicit review of an absent '+name));assert.equal(first.state,'retired');entries.push({name,recover,reference,call,first});}
  catch(error){entries.push({name,firstFailure:true,sqlState:/^[A-Z0-9]{5}$/.test(error.code??'')?error.code:null});}
 }
 const retirementFacts=async()=>{const operationIds=entries.filter(entry=>!entry.firstFailure).map(entry=>entry.reference.operationId),result={};for(const name of ['operations','audit_events'])result[name]=(await admin.query('SELECT to_jsonb(t)::text AS value FROM crest_private.'+name+' t WHERE business_id=$1 AND operation_id=ANY($2::uuid[]) ORDER BY to_jsonb(t)::text',[owner.business,operationIds])).rows;return result;};
 const retirementsBefore=await retirementFacts();assert.equal(retirementsBefore.operations.length,7);assert.equal(retirementsBefore.audit_events.length,7);
 const reviewEpoch=randomUUID();await admin.query('UPDATE crest_private.business_recovery_authorities SET active_epoch=$2,version=version+1 WHERE business_id=$1',[owner.business,reviewEpoch]);
 const results=[];
 for(const entry of entries){
  if(entry.firstFailure){results.push({name:entry.name,initialRetirementSucceeded:false,sqlState:entry.sqlState});continue;}
  const rawArgs=[...entry.call.args];rawArgs[8]=reviewEpoch;const raw=await tx(()=>query(entry.call.sql,rawArgs));assert.deepEqual(raw,entry.call.raw);
  const lookedUp=await tx(()=>entry.recover(query,owner.auth(),owner.business,reviewEpoch,entry.reference));assert.deepEqual(lookedUp,entry.first);
  let duplicateAccepted=false,errorKind=null;
  try{const duplicate=await tx(()=>entry.recover(query,owner.auth(),owner.business,reviewEpoch,entry.reference,'Synthetic duplicate retirement after recovery'));assert.deepEqual(duplicate,entry.first);duplicateAccepted=true;}
  catch(error){errorKind=/^[A-Z_]{1,100}$/.test(error.message??'')?error.message:null;}
  results.push({name:entry.name,initialRetirementSucceeded:true,rawDatabaseReceiptUnchanged:true,ordinaryLookupPreserved:true,duplicateAccepted,errorKind});
 }
 assert.deepEqual(await financial(),before);assert.deepEqual(await retirementFacts(),retirementsBefore);
 const result={profile:'crest.financial-retirement-epoch-matrix.v1',cases:results,controlledEpochChanges:1,financialFootprintUnchanged:true,retirementOperations:7,retirementAudits:7,retirementFactsUnchanged:true,operatorRecoveryDrill:false,normalRuntimeActivation:false,completeBackup:false};console.log(JSON.stringify(result));
 assert(results.every(row=>row.initialRetirementSucceeded&&row.duplicateAccepted),'Every authorized duplicate retirement must preserve its existing recorded outcome');return result;
}
