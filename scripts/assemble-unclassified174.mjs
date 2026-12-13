import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {currentClosingExport173History,currentClosingExport173SourceProfile as base} from '../src/tooling/current-closing-export173-identity.ts';
import {unclassified173RoutineIdentitySql} from './unclassified173-predecessor.mjs';

const root=new URL('../',import.meta.url),hash=x=>createHash('sha256').update(x).digest('hex');
export function rebaseUnclassified174PredecessorCount(source){
 assert.equal(typeof source,'string');assert(Buffer.byteLength(source)<=2097152);
 const first=/^[\t ]*CREATE(?: OR REPLACE)? (?:FUNCTION|TABLE)\b/m.exec(source);assert(first,'UNCLASSIFIED174_DECLARED_SQL_REQUIRED');
 return source.slice(0,first.index).replace(/\(SELECT count\(\*\) FROM supabase_migrations\.schema_migrations\)<>167/g,'(SELECT count(*) FROM supabase_migrations.schema_migrations)<>173')+source.slice(first.index);
}
export function unclassified174PredecessorGuard(history){
 assert(currentClosingExport173History(history),'UNCLASSIFIED174_EXACT173_HISTORY_REQUIRED');
 const expected=JSON.stringify(history.map(({version,name})=>({version,name})));
 assert(!expected.includes('$expected_history$'));
 return `RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $current173_predecessor$
DECLARE actual_count integer; actual_sha256 text;
BEGIN
 IF (SELECT jsonb_agg(jsonb_build_object('version',version,'name',name) ORDER BY version) FROM supabase_migrations.schema_migrations)
 IS DISTINCT FROM $expected_history$${expected}$expected_history$::jsonb THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_CURRENT173_PREDECESSOR_REQUIRED';
 END IF;
 SELECT routine_count,sha256 INTO actual_count,actual_sha256 FROM (${unclassified173RoutineIdentitySql}) AS observed;
 IF actual_count<>1964 OR actual_sha256<>'16cdc63b5fd674855b9b17b650c88ffb5bf830497cd1d46bd1cef1f5258d300c' THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_CURRENT173_PREDECESSOR_REQUIRED';
 END IF;
END $current173_predecessor$;
`;
}
export async function assembleUnclassified174(){
 const registryBytes=await readFile(new URL('tests/support/registered173-migration-checksums.json',root));assert.equal(hash(registryBytes),base.migrationRegistrySha256);
 const registry=JSON.parse(registryBytes);assert.equal(registry.migrations.length,173);
 for(const part of registry.migrations)assert.equal(hash(await readFile(new URL('supabase/migrations/'+part.file,root))),part.sha256);
 const observed=await readFile(new URL('planning/CURRENT173_ROUTINE_SQL_IDENTITY.json',root));assert.equal(hash(observed),'b273a8e12d753623f72aeaec070044de31e444ef6000ecc8e58c94a440639051');
 const planBytes=await readFile(new URL('planning/UNCLASSIFIED173_SOURCE_PARTS.json',root));assert.equal(hash(planBytes),'d6632287512e61f8de1d6c2c8c49b89e554bffd26a5bd05538583044df0992aa');
 const plan=JSON.parse(planBytes);assert.equal(plan.parts.length,19);assert.equal(new Set(plan.parts.map(p=>p.path)).size,19);
 const predecessorGuardSql=unclassified174PredecessorGuard(registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)})));
 let sql='-- Unregistered successor174 for retained P33/P34. Original19 financial fragments stay immutable.\n'+predecessorGuardSql;const parts=[];
 for(const part of plan.parts){
  assert.match(part.path,/^planning\/proposals\/[a-z_]+\.sql$/);
  const bytes=await readFile(new URL(part.path,root));assert.equal(bytes.length,part.byteSize);assert.equal(hash(bytes),part.sha256,'UNCLASSIFIED174_ORIGINAL_PART_CHANGED');
  const rebased=rebaseUnclassified174PredecessorCount(bytes.toString('utf8')),prefix='\nRESET ROLE;\n-- Original part: '+part.path+'\n';
  parts.push({...part,offset:Buffer.byteLength(sql+prefix),assembledByteSize:Buffer.byteLength(rebased),assembledSha256:hash(rebased)});sql+=prefix+rebased+'\n';
 }
 const metadata=await readFile(new URL('planning/proposals/unclassified_runtime_metadata174.sql',root));
 assert.equal(hash(metadata),'ebe19711450f6a62373f8fb7e95371442b9dc37c2a227aaa900a8038819abcc5');
 sql+='\nRESET ROLE;\n'+metadata.toString('utf8')+'\nRESET ROLE;\n';
 const originalLookup=await readFile(new URL('planning/proposals/unclassified_original_lookup174.sql',root));
 assert.equal(hash(originalLookup),'9e82a5dddde03f9f4fec8a9cef1a57c2f8c6c985993802d399ee1dfc1b4605e6');
 sql+='\nRESET ROLE;\n'+originalLookup.toString('utf8')+'\nRESET ROLE;\n';
 const directory=await readFile(new URL('planning/proposals/unclassified_outflow_directory174.sql',root));
 assert.equal(hash(directory),'c970d1c134e201313df7aaf9005a7695acf0e0ae2ae2f7bdceb318e201dc69d8');
 sql+='\nRESET ROLE;\n'+directory.toString('utf8')+'\nRESET ROLE;\n';
 return Object.freeze({migrationVersion:'20270529185600',migrationName:'unclassified_money_current_successor',candidateRevision:4,sourceSchemaVersion:173,targetSchemaVersion:174,predecessorRegistrySha256:base.migrationRegistrySha256,sql,sha256:hash(sql),predecessorGuardSql,parts,runtimeMetadataSha256:hash(metadata),originalLookupSha256:hash(originalLookup),directorySha256:hash(directory),registered:false,productionActivation:false,completeBackup:false});
}
