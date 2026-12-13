import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {assembleNativeExportStorage176} from './assemble-native-export-storage176.mjs';
import {assembleOwnerOperations177} from './assemble-owner-operations177.mjs';
import {ownerOperations177SourceProfile} from '../src/tooling/owner-operations177-identity.ts';

// Deployment-specific, applied only to the exact portable core. Native storage
// credentials and tenant bucket contents never enter a database migration.
export async function assembleNativeExportStorage177(){
 const [previous,assembly,observed]=await Promise.all([
  assembleNativeExportStorage176(),assembleOwnerOperations177(),
  readFile(new URL('../planning/CURRENT177_ROUTINE_SQL_IDENTITY.json',import.meta.url),'utf8').then(JSON.parse)
 ]);
 assert.equal(assembly.history.length,177);
 assert.equal(assembly.registrySha256,ownerOperations177SourceProfile.migrationRegistrySha256);
 assert.equal(assembly.migration.sha256,ownerOperations177SourceProfile.migrationSha256);
 assert.equal(observed.migrationRegistrySha256,assembly.registrySha256);
 assert.equal(observed.migrationSha256,assembly.migration.sha256);
 assert.equal(observed.searchPath,'pg_catalog');
 assert.equal(observed.sourceSchemaVersion,177);
 assert.match(observed.routineSqlSha256,/^[a-f0-9]{64}$/);
 assert(Number.isSafeInteger(observed.routineCount)&&observed.routineCount>2100);
 let sql=previous.sql;
 for(const [from,to]of [
  [JSON.stringify(assembly.history.slice(0,176)),JSON.stringify(assembly.history)],
  ['observed_count<>2100','observed_count<>'+observed.routineCount],
  ["observed_sha<>'fbb9e1c3ca60a83374a1a73837ca18a267f6a0bd3fd2ab7b9ed7214e4dec47f9'","observed_sha<>'"+observed.routineSqlSha256+"'"],
  ['exact reference recovery export core176 only','exact owner operations export core177 only']
 ]){
   assert.equal(sql.split(from).length,2);
   sql=sql.replace(from,to);
 }
 return Object.freeze({sql,sha256:createHash('sha256').update(sql).digest('hex'),predecessorSha256:previous.sha256,
  sourceSchemaVersion:177,registered:false,productionActivation:false});
}
