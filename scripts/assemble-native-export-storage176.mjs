import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {assembleNativeExportStorage173} from './assemble-native-export-storage173.mjs';
import {unclassified174Identity} from '../src/tooling/unclassified174-identity.ts';
import {currentAccounting175Identity} from '../src/tooling/current-accounting175-identity.ts';
import {resolutionReference176Identity,resolutionReference176SourceProfile} from '../src/tooling/resolution-reference176-identity.ts';

// Reuse the qualified native transport, limits, bucket policy and MFA checks.
// Only its exact independently observed predecessor identity advances.
export async function assembleNativeExportStorage176(){
 const root=new URL('../',import.meta.url),prior=await assembleNativeExportStorage173(),original=await readFile(new URL(prior.proposal,root),'utf8');
 const frozen=JSON.parse(await readFile(new URL('tests/support/registered173-migration-checksums.json',root))),before=frozen.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)})),after=[...before,unclassified174Identity,currentAccounting175Identity,resolutionReference176Identity];assert.equal(before.length,173);
 const previous=JSON.parse(await readFile(new URL('planning/CURRENT173_ROUTINE_SQL_IDENTITY.json',root))),identity=JSON.parse(await readFile(new URL('planning/CURRENT176_ROUTINE_SQL_IDENTITY.json',root)));
 assert.equal(identity.migrationRegistrySha256,resolutionReference176SourceProfile.migrationRegistrySha256);assert.equal(identity.migrationSha256,resolutionReference176SourceProfile.migrationSha256);assert.equal(identity.searchPath,'pg_catalog');assert.equal(identity.routineCount,2091);assert.equal(identity.routineSqlSha256,'1c6fc5d601d3b8a3ed24b24be3d8ea4a4fa21bf0719d5f5a3725ee82ea9bf428');
 const replacements=[[JSON.stringify(before),JSON.stringify(after)],['observed_count<>'+previous.routineCount,'observed_count<>'+identity.routineCount],["observed_sha<>'"+previous.routineSqlSha256+"'","observed_sha<>'"+identity.routineSqlSha256+"'"],['exact current-closing export core173 only','exact reference recovery export core176 only']];
 let sql=original;for(const [from,to]of replacements){assert.equal(sql.split(from).length,2);sql=sql.replace(from,to);}
 return Object.freeze({sql,sha256:createHash('sha256').update(sql).digest('hex'),predecessorSha256:prior.sha256,sourceSchemaVersion:176,registered:false,productionActivation:false});
}
