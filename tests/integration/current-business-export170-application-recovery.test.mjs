import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdir,readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {withRegistered166OwnerHttp} from '../support/owner-external-match-http-scenario159.mjs';
import {exerciseRegisteredOwnerCoordinatedRecovery} from '../support/owner-actual-return-coordinated-recovery.mjs';

test('current170 full recovery preserves owner accounting, originals and the accepted application package',{timeout:600000},async()=>{
 assert(process.env.CREST_TEST_RECOVERY_ACTUAL_DISTRIBUTION&&process.env.CREST_TEST_RECOVERY_ACTUAL_FILE_WORKER_DISTRIBUTION,'CURRENT170_ACTUAL_APPLICATION_AND_WORKER_REQUIRED');
 return withRegistered166OwnerHttp(async context=>{
 const {sandbox,target}=context;await sandbox.apply(target);
 const directory='.local/current170-application-recovery-'+randomUUID();await mkdir(directory);
 const registryBytes=await readFile('supabase/migration-checksums.json');assert.equal(JSON.parse(registryBytes).migrations.length,170);
 const proof=await exerciseRegisteredOwnerCoordinatedRecovery({...context,registryBytes,directory,sourceSchemaVersion:170});
 assert.equal(proof.normalRegisteredRecoveryPathVerified,true);assert.equal(proof.realUseReady,false);assert.equal(proof.completeBackup,false);
 if(process.env.CREST_TEST_RECOVERY_ACTUAL_DISTRIBUTION){assert.equal(proof.actualImageRestored,true);assert.equal(proof.imageIdentityVerification.compiledAndFileIdentityVerified,true);}
 if(process.env.CREST_TEST_RECOVERY_ACTUAL_FILE_WORKER_DISTRIBUTION){assert.equal(proof.fileWorkerRecoveryVerification.archivesAuthenticated,true);assert.equal(proof.fileWorkerRecoveryVerification.actualIsolatedDecoderRemoved,true);}
 return {directory};
 });
});
