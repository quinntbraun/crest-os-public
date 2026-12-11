import {parsePeriodCloseOutstandingInventory} from '../../src/bookkeeping/period-close-outstanding-contract.ts';
// HELD collector, after registered145 baseline acceptance. Real statement,
// draft and approval commands; current proofs are never replaced with fixtures.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import pg from 'pg';
import {command as databaseCommand} from './invoice-outstanding-fixture.mjs';
import {parsePeriodCloseReconciliationInventory} from '../../src/bookkeeping/period-close-reconciliation-contract.ts';
import {readPeriodCloseWorkspace} from '../../src/bookkeeping/period-close-workspace.ts';
async function transaction(client,work){await client.query('BEGIN');try{const value=await work();await client.query('COMMIT');return value;}catch(error){await client.query('ROLLBACK');throw error;}}
// Statement commands take JSONB lists; the invoice fixture's UUID-array binding
// must not be reused for those parameters.
const command=(client,name,args)=>databaseCommand(client,name,args.map(value=>Array.isArray(value)?JSON.stringify(value):value));
export async function exercisePeriodCloseReconciliationInventory({sandbox,admin,web,finance,financeUrl,owner,bank,channel}){
 const auth=()=>[...owner.auth(),owner.epoch],run=(name,args)=>transaction(finance,()=>command(finance,name,args));
 const setup=await run('read_fictional_invoice_setup',[...owner.auth(),'2026-06-15']),period=setup.period;assert(period);assert.equal(period.throughOn,'2026-06-30');
 await sandbox.applyHeldSql(admin,await readFile(new URL('../../planning/proposals/20270407180000_period_close_reconciliation_inventory.sql',import.meta.url),'utf8'));
 const args=[...owner.auth(),period.id,period.generation],binding={businessId:owner.business,periodId:period.id,generation:period.generation,startsOn:period.startsOn,throughOn:period.throughOn,timeZone:period.timeZone,state:period.state};
 const outstandingEnabled=process.env.CREST_TEST_PERIOD_CLOSE_OUTSTANDING==='1';if(outstandingEnabled){await sandbox.applyHeldSql(admin,await readFile(new URL('../../planning/proposals/20270507190000_period_close_outstanding_inventory.sql',import.meta.url),'utf8'));await admin.query('GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_outstanding_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview');}const readOutstanding=async()=>parsePeriodCloseOutstandingInventory(await run('read_fictional_period_close_outstanding_inventory',args),binding);
 const read=async()=>parsePeriodCloseReconciliationInventory(await run('read_fictional_period_close_reconciliation_inventory',args),binding);
 const empty=await read();if(outstandingEnabled)assert.equal((await readOutstanding()).reviewComplete,false);assert.equal(empty.accounts.length,1);assert.equal(empty.accounts[0].accountId,bank);assert.equal(empty.coverageComplete,false);
 await assert.rejects(run('read_fictional_period_close_reconciliation_inventory',[...owner.auth(),period.id,'2']),{code:'40001'});await assert.rejects(run('read_fictional_period_close_reconciliation_inventory',[...owner.auth(),randomUUID(),'0']),{code:'42501'});await assert.rejects(transaction(web,()=>command(web,'read_fictional_period_close_reconciliation_inventory',args)),{code:'42501'});
 const endsByStatement=new Map(),notes=id=>outstandingEnabled?[{kind:'opening',reference:'Synthetic uncleared opening deposit',sha256:'f'.repeat(64),expectedClearOn:new Date(Date.parse(endsByStatement.get(id)+'T00:00:00.000Z')+2*86400000).toISOString().slice(0,10),reason:'Synthetic opening deposit individually reviewed for this statement end'}]:[];
 const stage=async(startsOn,endsOn,hash)=>{const id=randomUUID();endsByStatement.set(id,endsOn);await run('stage_fictional_statement_import',[...auth(),randomUUID(),id,channel,'1',startsOn,endsOn,outstandingEnabled?'49000':'50000',outstandingEnabled?'49000':'50000',hash,'Synthetic bank local dates','Synthetic complete zero-movement statement',[]]);await run('save_fictional_statement_match_draft_v2',[...auth(),randomUUID(),id,'0',[],'Synthetic complete empty matching draft','2026-06-01']);return id;};
 const review=(id,revision,previous)=>run('review_fictional_statement_reconciliation_v3',[...owner.auth(),id,revision,previous,[],notes(id)]);
 const approve=async(id,revision,previous,generation)=>{const plan=await review(id,revision,previous);assert.equal(plan.readyForApprovalReview,true);return await run('approve_fictional_statement_reconciliation_v3',[...auth(),randomUUID(),randomUUID(),id,revision,previous,generation,plan.planSha256,[],notes(id),'Synthetic independent statement approval']);};
 const first=await stage('2026-06-01','2026-06-15','d'.repeat(64));assert.equal((await read()).coverageComplete,false);const firstApproval=await approve(first,'1',null,'0');assert.equal((await read()).coverageComplete,false,'partial month is not full month coverage');
 const second=await stage('2026-06-16','2026-06-30','e'.repeat(64));const secondApproval=await approve(second,'1',firstApproval.receipt.reconciliationId,'1');
 const complete=await read();assert.equal(complete.coverageComplete,true);assert.equal(complete.periodEndEvidenceComplete,true);assert.equal(complete.statements.length,2);if(outstandingEnabled){const outstanding=await readOutstanding();assert.equal(outstanding.reviewComplete,true);assert.equal(outstanding.accounts[0].statement.timingItems.length,1);assert.equal(outstanding.accounts[0].statement.supportedOutstandingCents,'1000');assert.equal(outstanding.accounts[0].statement.timingItems[0].expectedClearOn,'2026-07-02');assert.equal(outstanding.accounts[0].statement.timingItems[0].reference,'Synthetic uncleared opening deposit');assert.equal(outstanding.completeExceptionInventory,false);assert.equal(outstanding.lockAuthorized,false);}
 await run('save_fictional_statement_match_draft_v2',[...auth(),randomUUID(),first,'1',[],'Synthetic fresh parent review required','2026-06-01']);const stale=await read();assert.equal(stale.coverageComplete,false);assert(stale.statements.every(row=>row.verification.state!=='current'));if(outstandingEnabled)assert.equal((await readOutstanding()).reviewComplete,false);
 const renewedParent=await approve(first,'2',null,'2');assert.equal((await read()).coverageComplete,false,'renewing the parent alone cannot renew a descendant');
 await approve(second,'1',renewedParent.receipt.reconciliationId,'3');const renewed=await read();assert.equal(renewed.coverageComplete,true);assert.equal(renewed.statements.length,2);if(outstandingEnabled)assert.equal((await readOutstanding()).reviewComplete,true);assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest.statement_reconciliations WHERE business_id=$1',[owner.business])).rows[0].n,4);
 assert.notEqual(renewed.sourceSha256,complete.sourceSha256);assert.equal(secondApproval.receipt.generation,'2');
 // Two real connections must serialize at the exclusive fence before either
 // shared status read. Confirm the second is actually blocked by the first.
 const other=new pg.Client({connectionString:financeUrl,options:'-c role=crest_finance_preview',connectionTimeoutMillis:5000,query_timeout:10000});await other.connect();let pending;
 const workspace=client=>readPeriodCloseWorkspace(async(sql,values)=>(await client.query(sql,values)).rows[0].result,owner.auth(),owner.business,'2026-06-15',{reconciliations:(id,generation)=>command(client,'read_fictional_period_close_reconciliation_inventory',[...owner.auth(),id,generation])});
 try{
  await finance.query('BEGIN');const current=await workspace(finance);assert.equal(current.state,'needs_review');assert.equal(current.basis.checks.find(row=>row.requirement==='reconciliations').state,'verified');assert.equal(current.basis.checks.find(row=>row.requirement==='outstanding_items').state,'unavailable');assert.equal(current.lockAuthorized,false);
  const firstPid=(await finance.query('SELECT pg_backend_pid() AS pid')).rows[0].pid,secondPid=(await other.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;await other.query('BEGIN');pending=workspace(other);pending.catch(()=>{});let blocked=false;
  for(let i=0;i<100;i++){blocked=(await admin.query('SELECT $1::integer=ANY(pg_blocking_pids($2::integer)) AS blocked',[firstPid,secondPid])).rows[0].blocked;if(blocked)break;await delay(10);}assert.equal(blocked,true);await finance.query('COMMIT');const secondResult=await pending;await other.query('COMMIT');assert.equal(secondResult.reviewSha256,current.reviewSha256);
 }finally{await finance.query('ROLLBACK');if(pending)await pending.catch(()=>{});await other.query('ROLLBACK').catch(()=>{});await other.end();}
 if(process.env.CREST_TEST_EVIDENCE_DIRECTORY)await writeFile(join(process.env.CREST_TEST_EVIDENCE_DIRECTORY,'period-close-reconciliation-inventory.json'),JSON.stringify({held:true,registered:false,actualRestrictedStatementsAndApprovals:true,contiguousIntervals:2,partialAndStaleRefused:true,parentRenewalAloneInsufficient:true,renewedCoverage:true,retainedApprovals:4,outstandingCurrentAndAncestorChecks:outstandingEnabled,populatedOpeningTimingEvidence:outstandingEnabled,exclusiveFenceSerialization:true,completeExceptionInventory:false,lockPerformed:false},null,2)+'\n');
}
