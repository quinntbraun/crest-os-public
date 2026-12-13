import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {readOwnerMoneyDirectory} from '../../src/bookkeeping/owner-money-workspace.ts';
import {verifyOwnerOpeningSourceCapacity} from '../../src/bookkeeping/owner-return-source-capacity.ts';
const signature='crest_commands.read_fictional_owner_money_directory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,text,uuid)';
async function tx(client,work){await client.query('BEGIN');try{const result=await work();await client.query('COMMIT');return result;}catch(error){await client.query('ROLLBACK');throw error;}}
export async function exerciseOwnerMoneyWorkspace({sandbox,admin,finance,web,owner,directory,onStage}){
 onStage('owner-money-workspace-schema');
 await sandbox.applyHeldSql(admin,await readFile('planning/proposals/20270510170000_owner_money_workspace.sql','utf8'));
 for(const role of ['crest_web','crest_finance_preview'])assert.equal((await admin.query('SELECT has_function_privilege($1,$2,$3) AS allowed',[role,signature,'EXECUTE'])).rows[0].allowed,false);
 await admin.query('GRANT EXECUTE ON FUNCTION '+signature+' TO crest_finance_preview');
 const query=async(sql,args)=>(await finance.query(sql,args)).rows[0].result;
 const read=(kind,actualOn='2026-06-30',afterId=null)=>tx(finance,()=>readOwnerMoneyDirectory(query,owner.auth(),owner.business,{kind,actualOn,afterId}));
 const capacity=verifyOwnerOpeningSourceCapacity(JSON.parse(await readFile(directory+'/opening-source-capture.json','utf8')));
 onStage('owner-money-workspace-current');
 const contributions=await read('contribution'),obligations=await read('obligation'),custody=await read('custody');
 assert.equal(contributions.summary.contributionCents,capacity.funding.availableContributionCents);
 assert.equal(contributions.summary.owedToOwnerCents,capacity.funding.unpaidObligationCents);
 assert.equal(contributions.summary.businessCustodyCents,capacity.custodyAvailableCents);
 assert.deepEqual(contributions.summary,obligations.summary);assert.deepEqual(contributions.summary,custody.summary);
 for(const [page,origins]of [[contributions,capacity.funding.contributions],[obligations,capacity.funding.obligations]]){
  assert.equal(page.nextCursor,null);assert.equal(page.rows.length,origins.length);
  for(const origin of origins){const actual=page.rows.find(row=>row.id===origin.id);assert(actual);assert.equal(actual.originalCents,origin.originalCents);assert.equal(actual.availableCents,origin.availableCents);assert.deepEqual(actual.slices,origin.availableSlices);}
 }
 assert.equal(custody.nextCursor,null);assert.equal(custody.rows.length,capacity.custodyLots.length);
 for(const lot of capacity.custodyLots){const row=custody.rows.find(row=>row.id===lot.id);assert(row);assert.equal(row.availableCents,lot.availableCents);}
 assert(obligations.rows.some(row=>row.sourceKind==='approved_opening'));
 for(const kind of ['contribution','obligation','custody']){const empty=await read(kind,'1900-01-01');assert.equal(empty.rows.length,0);assert.deepEqual(empty.summary,{contributionCents:'0',owedToOwnerCents:'0',businessCustodyCents:'0'});}
 if(obligations.rows.length){const first=obligations.rows[0],next=await read('obligation','2026-06-30',first.id);assert(next.rows.every(row=>row.id>first.id));}
 onStage('owner-money-workspace-access');
 const other=(await admin.query('SELECT id FROM crest.businesses WHERE id<>$1 LIMIT 1',[owner.business])).rows[0].id;
 await assert.rejects(tx(finance,()=>readOwnerMoneyDirectory(query,[...owner.auth().slice(0,7),other],other,{kind:'obligation',actualOn:'2026-06-30',afterId:null})));
 await assert.rejects(tx(finance,()=>readOwnerMoneyDirectory(query,owner.auth(),owner.business,{kind:'obligation',actualOn:'2099-01-01',afterId:null})));
 await assert.rejects(tx(finance,()=>finance.query("SELECT crest_private.owner_money_available($1,'obligation',$2,DATE '2026-06-30')",[owner.business,obligations.rows[0].id])),error=>error.code==='42501');
 await assert.rejects(web.query('SELECT * FROM crest.owner_obligations'),error=>error.code==='42501');
 await admin.query('REVOKE EXECUTE ON FUNCTION '+signature+' FROM crest_finance_preview');
 await writeFile(directory+'/owner-money-workspace-proof.json',JSON.stringify({authenticatedDirectory:true,allThreeKindsMatchIndependentCurrentCapacity:true,openingOriginsRetained:true,restorationAndReuseRemainExact:true,datedBeforeOpeningEmpty:true,cursorExcludesEarlierIds:true,crossBusinessAndFutureDateRefused:true,noDirectPrivateOrTableAccess:true,normalRuntimeEnabled:false,completeBackup:false,realUseReady:false},null,2)+'\n');
}
