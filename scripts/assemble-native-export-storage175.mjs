import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {assembleNativeExportStorage173} from './assemble-native-export-storage173.mjs';
import {currentAccounting175Identity,currentAccounting175SourceProfile} from '../src/tooling/current-accounting175-identity.ts';
import {unclassified174Identity} from '../src/tooling/unclassified174-identity.ts';

// Preserve every existing bucket, role, MFA/session and provider policy check.
// Only the exact observed source identity advances; this grants no activation.
export async function assembleNativeExportStorage175(){
 const root=new URL('../',import.meta.url),predecessor=await assembleNativeExportStorage173(),original=await readFile(new URL(predecessor.proposal,root),'utf8');
 const frozen=JSON.parse(await readFile(new URL('tests/support/registered173-migration-checksums.json',root))),before=frozen.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)})),after=[...before,unclassified174Identity,currentAccounting175Identity];assert.equal(before.length,173);
 const prior=JSON.parse(await readFile(new URL('planning/CURRENT173_ROUTINE_SQL_IDENTITY.json',root))),identity=JSON.parse(await readFile(new URL('planning/CURRENT175_ROUTINE_SQL_IDENTITY.json',root)));
 assert.equal(identity.migrationRegistrySha256,currentAccounting175SourceProfile.migrationRegistrySha256);assert.equal(identity.migrationSha256,currentAccounting175SourceProfile.migrationSha256);assert.equal(identity.searchPath,'pg_catalog');assert.equal(identity.routineCount,2087);assert.equal(identity.routineSqlSha256,'25fdcf4a951768427007d0e90fe508606963fb11590eb6a615ed1f3cfc368fb0');
 const replacements=[[JSON.stringify(before),JSON.stringify(after)],['observed_count<>'+prior.routineCount,'observed_count<>'+identity.routineCount],["observed_sha<>'"+prior.routineSqlSha256+"'","observed_sha<>'"+identity.routineSqlSha256+"'"],['exact current-closing export core173 only','exact accounting export core175 only']];
 let sql=original;for(const [from,to]of replacements){assert.equal(sql.split(from).length,2);sql=sql.replace(from,to);}
 return Object.freeze({sql,sha256:createHash('sha256').update(sql).digest('hex'),predecessorSha256:predecessor.sha256,sourceSchemaVersion:175,registered:false,productionActivation:false});
}
