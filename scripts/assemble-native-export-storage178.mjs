import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {assembleNativeExportStorage177} from './assemble-native-export-storage177.mjs';
import {assembleOperationalContinuity178} from './assemble-operational-continuity178.mjs';
import {operations178SourceProfile} from '../src/tooling/operations178-identity.ts';

// Deployment-specific, applied only to the exact portable core. Native storage
// credentials and tenant bucket contents never enter a database migration.
export async function assembleNativeExportStorage178(){
 const [previous,assembly,observed]=await Promise.all([
  assembleNativeExportStorage177(),assembleOperationalContinuity178(),
  readFile(new URL('../planning/CURRENT178_ROUTINE_SQL_IDENTITY.json',import.meta.url),'utf8').then(JSON.parse)
 ]);
 assert.equal(assembly.history.length,178);
 assert.equal(assembly.registrySha256,operations178SourceProfile.migrationRegistrySha256);
 assert.equal(assembly.migration.sha256,operations178SourceProfile.migrationSha256);
 assert.equal(observed.migrationRegistrySha256,assembly.registrySha256);
 assert.equal(observed.migrationSha256,assembly.migration.sha256);
 assert.equal(observed.searchPath,'pg_catalog');
 assert.equal(observed.sourceSchemaVersion,178);
 assert.match(observed.routineSqlSha256,/^[a-f0-9]{64}$/);
 assert(Number.isSafeInteger(observed.routineCount)&&observed.routineCount>2175);
 let sql=previous.sql;
 for(const [from,to]of [
  [JSON.stringify(assembly.history.slice(0,177)),JSON.stringify(assembly.history)],
  ['observed_count<>2175','observed_count<>'+observed.routineCount],
  ["observed_sha<>'435de2b025cc76f670b8f86433cb0e2429193fff26f161f0b7d161fce388d7b0'","observed_sha<>'"+observed.routineSqlSha256+"'"],
  ['exact owner operations export core177 only','exact operational continuity core178 only']
 ]){
   assert.equal(sql.split(from).length,2);
   sql=sql.replace(from,to);
 }
 return Object.freeze({sql,sha256:createHash('sha256').update(sql).digest('hex'),predecessorSha256:previous.sha256,
  sourceSchemaVersion:178,registered:false,productionActivation:false});
}
