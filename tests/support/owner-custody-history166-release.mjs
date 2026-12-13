import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {captureCustodyIntervalReviewRows165} from '../../src/security/current-business-source.ts';
import {exerciseCustodyInterval165Formats} from './owner-custody-interval165-formats.mjs';
import {exerciseRegisteredCustodyIntervalRecovery165} from './owner-custody-interval165-registered-recovery.mjs';
import {exerciseRegisteredOwnerCoordinatedRecovery} from './owner-actual-return-coordinated-recovery.mjs';
export async function exerciseRegisteredCustodyHistory166Release({sandbox,target,admin,owner,context,directory}){
 const registryBytes=await readFile('tests/support/registered166-migration-checksums.json'),registry=JSON.parse(registryBytes);assert.equal(registry.migrations.length,166);const migrations=registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}));
 const client=await sandbox.connect(target);let rows;try{await client.query('SET ROLE crest_export');await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');rows=await captureCustodyIntervalReviewRows165(owner.business,async(sql,args)=>(await client.query(sql,args)).rows,()=>{});}finally{await client.query('ROLLBACK');await client.end();}
 const formats=await exerciseCustodyInterval165Formats(rows,{directory,sourceSchemaVersion:166,admin,connectNeutral:async()=>sandbox.connect(await sandbox.database()),downloadHttp:()=>context.downloadRegisteredFinance(166)});
 const databaseRecovery=await exerciseRegisteredCustodyIntervalRecovery165({sandbox,target,admin,owner,directory,migrations,sourceSchemaVersion:166});
 const coordinatedRecovery=await exerciseRegisteredOwnerCoordinatedRecovery({...context,directory,registryBytes,sourceSchemaVersion:166});
 const proof={registered:true,sourceSchemaVersion:166,formats,databaseRecovery,coordinatedRecovery,actualApplicationImage:false,productionActivation:false,realUseReady:false};await writeFile(directory+'/registered166-normal-release-proof.json',JSON.stringify(proof,null,2)+'\n');return proof;
}
