import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {test} from 'node:test';
import {unclassifiedBusinessSourceInventory} from '../../src/bookkeeping/unclassified-source-columns.ts';
import {verifyUnclassifiedEmbeddedFeeHash} from '../../src/bookkeeping/unclassified-embedded-fee-hash.ts';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';

assert.equal(process.env.CREST_ENV,'test');assert.equal(process.env.CREST_TEST_UNCLASSIFIED_CURRENT,undefined);
process.env.CREST_TEST_UNCLASSIFIED_CURRENT='173';
const {exerciseUnclassifiedMoneyWorkflow}=await import('../support/unclassified-money-workflow.mjs');
const quote=value=>'"'+value.replaceAll('"','""')+'"';

test('actual installed173 embedded fee fingerprints retain PostgreSQL bytes and reject changed rows',{timeout:240000},async()=>{
 await exerciseUnclassifiedMoneyWorkflow({installed173:true,afterWorkflow:async({sandbox,target})=>{
  const client=await sandbox.connect(target);await client.query('SET ROLE crest_backup_reader');
  await withRecoveryBackupLease(client,randomUUID(),AbortSignal.timeout(90000),lease=>lease.capture(async(snapshot,signal)=>{
   const sources=new Map();
   for(const name of ['crest.financial_events','crest.journal_entries','crest.journal_lines','crest.account_mapping_versions']){
    signal.throwIfAborted();const descriptor=unclassifiedBusinessSourceInventory.find(source=>source.source===name);assert(descriptor);
    const columns=(await snapshot.query('SELECT attname AS name,format_type(atttypid,atttypmod) AS type FROM pg_attribute WHERE attrelid=$1::regclass AND attnum>0 AND NOT attisdropped',[name])).rows;
    const types=Object.fromEntries(descriptor.columns.map(name=>[name,columns.find(column=>column.name===name).type]));
    const projection=descriptor.columns.map(name=>(types[name]==='timestamp with time zone'?"to_char("+quote(name)+" AT TIME ZONE 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"')":quote(name)+'::text')+' AS '+quote(name)).join(',');
    const rows=(await snapshot.query('SELECT '+projection+' FROM '+name+' LIMIT 10001')).rows;assert(rows.length<=10000);
    sources.set(name,{...descriptor,types,rows:new Map(rows.map(row=>[row.id,row]))});
   }
   const components=(await snapshot.query("SELECT event_id,journal_line_id,source_sha256 FROM crest.fee_components WHERE mode='embedded' LIMIT 10001")).rows;assert(components.length>0&&components.length<=10000);
   const get=(name,id)=>{const source=sources.get(name),row=source.rows.get(id);assert(row);return {source,row};};
   for(const component of components){
    const event=get('crest.financial_events',component.event_id),line=get('crest.journal_lines',component.journal_line_id);
    const inputs=[event,get('crest.journal_entries',line.row.entry_id),line,get('crest.account_mapping_versions',line.row.fixed_mapping_id)];
    assert.equal(verifyUnclassifiedEmbeddedFeeHash(inputs,component.source_sha256),'current173');
    const changed=structuredClone(inputs);changed[2].row.debit_cents=(BigInt(changed[2].row.debit_cents)+1n).toString();
    assert.throws(()=>verifyUnclassifiedEmbeddedFeeHash(changed,component.source_sha256));
    const wrongLink=structuredClone(inputs);wrongLink[0].row.unclassified_money_item_id=randomUUID();
    assert.throws(()=>verifyUnclassifiedEmbeddedFeeHash(wrongLink,component.source_sha256));
   }
   console.log(JSON.stringify({installedCliVersion:173,embeddedFees:components.length,restrictedBackupLogin:true,storedHashesChanged:false,changedAmountRefused:true,changedLinkRefused:true,fullPostingProof:false,normalFinancialAdmission:false,completeBackup:false}));
  }));
 }});
});
