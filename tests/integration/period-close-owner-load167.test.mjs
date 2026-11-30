import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdir,writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {withRegistered166OwnerHttp} from '../support/owner-external-match-http-scenario159.mjs';
import {parsePeriodCloseOwnerWorkspace} from '../../src/bookkeeping/period-close-owner-workspace-contract.ts';
test('month-end owner response reads each balance and count inventory once, without cross-request reuse',{timeout:180000},async()=>{
 await withRegistered166OwnerHttp(async context=>{
  const {admin,owner}=context,directory='.local/period-close-owner-load167-'+randomUUID();await mkdir(directory);
  const ledger=async()=>(await admin.query("SELECT encode(sha256(convert_to(jsonb_build_array((SELECT jsonb_agg(to_jsonb(r) ORDER BY r.id) FROM crest.journal_lines r WHERE r.business_id=$1),(SELECT jsonb_agg(to_jsonb(r) ORDER BY r.id) FROM crest.financial_events r WHERE r.business_id=$1),(SELECT jsonb_agg(to_jsonb(r) ORDER BY r.id) FROM crest.atomic_finance_groups r WHERE r.business_id=$1))::text,'UTF8')),'hex') AS digest",[owner.business])).rows[0].digest,before=await ledger();
  const ctx=await context.post('context',{});assert.equal(ctx.status,200);const binding={'x-crest-edit-binding':ctx.headers['x-crest-edit-binding']},reads=[];
  for(let run=0;run<2;run++){
   const offset=context.readPeriodCloseTimings().length,start=Date.now(),response=await context.post('period-close-workspace',{requestedOn:'2026-07-31'},binding);assert.equal(response.status,200);const wire=await response.json(),view=parsePeriodCloseOwnerWorkspace(wire,owner.business,'2026-07-31',true,'actualReturn');assert.equal(view.state,'review');
   const timings=context.readPeriodCloseTimings().slice(offset),balance=timings.filter(t=>t.stage==='period-close-source:read_fictional_period_close_balance_controls_v5'),counts=timings.filter(t=>t.stage==='period-close-source:read_fictional_period_close_physical_counts_v157');assert.equal(balance.length,1);assert.equal(counts.length,1);
   const altered=structuredClone(wire);altered.physicalCounts.sourceSha256='0'.repeat(64);assert.throws(()=>parsePeriodCloseOwnerWorkspace(altered,owner.business,'2026-07-31',true,'actualReturn'));
   reads.push({elapsedMs:Date.now()-start,timings});
  }
  assert.equal(await ledger(),before);await writeFile(directory+'/proof.json',JSON.stringify({reads,eachInventoryReadOnce:true,noCrossRequestCache:true,sourceMismatchRefused:true,ledgerUnchanged:true,normal167:false,realUseReady:false},null,2)+'\n');return {directory};
 },{sessionWork167Candidate:true});
});
