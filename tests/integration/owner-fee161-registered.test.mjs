import {test} from 'node:test';
import {exerciseExternalMatchHttp159} from '../support/owner-external-match-http-scenario159.mjs';
import {exerciseOwnerFeeRuntime161} from '../support/owner-fee-runtime161.mjs';
import {exerciseRegisteredFeeRestore161} from '../support/owner-fee161-registered-restore.mjs';
import {exerciseRegisteredOwnerCoordinatedRecovery} from '../support/owner-actual-return-coordinated-recovery.mjs';
import {readFile,writeFile} from 'node:fs/promises';
test('registered161 preserves160, supports real fee entry and restores its database and private originals',{timeout:600000},()=>exerciseExternalMatchHttp159({onlyCustodyFee161:async context=>{
 const result=await exerciseOwnerFeeRuntime161({...context,registeredSource:true});await exerciseRegisteredFeeRestore161({...context,directory:result.directory});
 const epoch=(await context.admin.query('SELECT active_epoch FROM crest_private.business_recovery_authorities WHERE business_id=$1',[context.owner.business])).rows[0].active_epoch;
 const coordinated=await exerciseRegisteredOwnerCoordinatedRecovery({...context,owner:{...context.owner,epoch},sourceSchemaVersion:161,registryBytes:await readFile('tests/support/registered161-migration-checksums.json'),directory:result.directory});
 const proof=JSON.parse(await readFile(result.directory+'/result.json','utf8'));await writeFile(result.directory+'/result.json',JSON.stringify({...proof,registeredCoordinatedRecovery:coordinated},null,2)+'\n');return result;
}}));
