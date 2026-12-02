import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {exerciseExternalMatchHttp159} from '../support/owner-external-match-http-scenario159.mjs';
import {exerciseOwnerFeeRuntime161} from '../support/owner-fee-runtime161.mjs';
import {exerciseCurrentFeeOriginal162} from '../support/fee-original-current162.mjs';
import {observeFeeOriginal162Catalog} from '../support/fee-original162-catalog.mjs';
import {captureOwnerFeeBusinessRows161} from '../../src/security/current-business-source.ts';
import {exerciseRegisteredOwnerFeeFormats161} from '../support/owner-fee161-registered-formats.mjs';
import {exerciseRegisteredFeeRestore161} from '../support/owner-fee161-registered-restore.mjs';
import {exerciseRegisteredOwnerCoordinatedRecovery} from '../support/owner-actual-return-coordinated-recovery.mjs';
async function source(context){const reader=await context.sandbox.connect(context.target);try{await reader.query('SET ROLE crest_export');await reader.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');return await captureOwnerFeeBusinessRows161(context.owner.business,async(sql,args)=>(await reader.query(sql,args)).rows,()=>{});}finally{await reader.query('ROLLBACK');await reader.end();}}
test('registered162 preserves161 and recovers paused originals, current exports and complete recovery',{timeout:600000},()=>exerciseExternalMatchHttp159({onlyCustodyFee161:async context=>{
 const result=await exerciseOwnerFeeRuntime161({...context,registeredSource:true}),before=await source(context);await context.sandbox.apply(context.target,await context.sandbox.prefix(162));await context.sandbox.apply(context.target,await context.sandbox.prefix(162));const after=await source(context);assert.deepEqual(after.sources,before.sources);assert.equal(after.recordCount,before.recordCount);
 await context.restartRegisteredApplication(162);
 const read=await exerciseCurrentFeeOriginal162({...context,directory:result.directory,registeredSource:true}),catalog=await observeFeeOriginal162Catalog({...context,directory:result.directory});const proof=JSON.parse(await readFile(result.directory+'/result.json','utf8'));await writeFile(result.directory+'/result.json',JSON.stringify({...proof,registered162Upgrade:{read,catalog,all214PriorBusinessSourcesPreserved:true,repeatUpgradeNoop:true,normalCompositionPending:true}},null,2)+'\n');
 const epoch=(await context.admin.query('SELECT active_epoch FROM crest_private.business_recovery_authorities WHERE business_id=$1',[context.owner.business])).rows[0].active_epoch,owner={...context.owner,epoch},capture=await source(context);
 const formats=await exerciseRegisteredOwnerFeeFormats161({...context,business:owner.business,owner,epoch,capture,directory:result.directory,sourceSchemaVersion:162,expectedMixedFees:3,expectedRetirements:2,downloadRegisteredFinance161:context.downloadRegisteredFinance});
 await exerciseRegisteredFeeRestore161({...context,owner,directory:result.directory,sourceSchemaVersion:162});
 const coordinated=await exerciseRegisteredOwnerCoordinatedRecovery({...context,owner,sourceSchemaVersion:162,registryBytes:await readFile('tests/support/registered162-migration-checksums.json'),directory:result.directory});const final=JSON.parse(await readFile(result.directory+'/result.json','utf8'));await writeFile(result.directory+'/result.json',JSON.stringify({...final,registered162Formats:formats,registered162CoordinatedRecovery:coordinated},null,2)+'\n');return result;
}}));
