import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {currentPeriodClosing172SourceProfile as base} from '../src/tooling/current-period-closing172-identity.ts';
import {unclassified173PredecessorGuard} from './unclassified173-predecessor.mjs';

const root=new URL('../',import.meta.url),hash=value=>createHash('sha256').update(value).digest('hex');

// Change only the historical predecessor count before the first function/table.
// All financial command bodies and their pinned predecessor checks stay intact.
export function rebaseUnclassified173PredecessorCount(source){
 assert.equal(typeof source,'string');assert(Buffer.byteLength(source)<=2097152);
 const first=/^[\t ]*CREATE(?: OR REPLACE)? (?:FUNCTION|TABLE)\b/m.exec(source);
 assert(first,'UNCLASSIFIED173_DECLARED_SQL_REQUIRED');
 const prefix=source.slice(0,first.index),body=source.slice(first.index);
 return prefix.replace(/\(SELECT count\(\*\) FROM supabase_migrations\.schema_migrations\)<>167/g,'(SELECT count(*) FROM supabase_migrations.schema_migrations)<>172')+body;
}

export async function assembleUnclassified173({writeNewProposal=false}={}){
 assert.equal(typeof writeNewProposal,'boolean');
 const frozenBytes=await readFile(new URL('tests/support/registered172-migration-checksums.json',root));
 assert.equal(hash(frozenBytes),base.migrationRegistrySha256);const registry=JSON.parse(frozenBytes);assert.equal(registry.migrations.length,172);
 for(const entry of registry.migrations)assert.equal(hash(await readFile(new URL('supabase/migrations/'+entry.file,root))),entry.sha256);
 const identityBytes=await readFile(new URL('planning/CURRENT172_ROUTINE_SQL_IDENTITY.json',root));
 assert.equal(hash(identityBytes),'2da397625a8a2b2504fcb4b3b3c35b02f811be6bc5c137d2c5015410acf32fc8');
 const identity=JSON.parse(identityBytes);
 assert.equal(identity.algorithm,'postgres17-jsonb-routine-rows.v1');assert.equal(identity.sourceSchemaVersion,172);assert.equal(identity.migrationRegistrySha256,base.migrationRegistrySha256);assert.equal(identity.routineCount,1960);
 assert.equal(identity.routineSqlSha256,'57dc21a902f7d90487ee378d6c1485c7322238fa662359647adfc8e61008c5bf');
 assert.equal(identity.acceptedRuntimeRoutineSha256,'88dd89c56f9fcc456fbf1b89ee89c05d0babb89702bec6fbf8e05c6e0fdbad54');
 const planBytes=await readFile(new URL('planning/UNCLASSIFIED173_SOURCE_PARTS.json',root));
 assert.equal(hash(planBytes),'d6632287512e61f8de1d6c2c8c49b89e554bffd26a5bd05538583044df0992aa');
 const plan=JSON.parse(planBytes);
 assert.equal(plan.predecessorSchemaVersion,172);assert.equal(plan.targetSchemaVersion,173);assert.equal(plan.parts.length,19);
 assert.equal(new Set(plan.parts.map(part=>part.path)).size,19);
 const history=registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}));
 const predecessorGuardSql=unclassified173PredecessorGuard({history,routineSha256:identity.routineSqlSha256});
 let sql='-- Unregistered current-predecessor assembly for retained P33/P34 sources. No production activation.\n'+predecessorGuardSql;
 const parts=[];
 for(const part of plan.parts){
  assert.match(part.path,/^planning\/proposals\/[a-z_]+\.sql$/);assert.match(part.sha256,/^[a-f0-9]{64}$/);assert(Number.isSafeInteger(part.byteSize)&&part.byteSize>0&&part.byteSize<=2097152);
  const original=await readFile(new URL(part.path,root));assert.equal(original.length,part.byteSize);assert.equal(hash(original),part.sha256,'UNCLASSIFIED173_ORIGINAL_PART_CHANGED');
  const rebased=rebaseUnclassified173PredecessorCount(original.toString('utf8')),prefix='\nRESET ROLE;\n-- Original part: '+part.path+'\n',offset=Buffer.byteLength(sql+prefix);
  sql+=prefix+rebased+'\n';parts.push({...part,offset,assembledByteSize:Buffer.byteLength(rebased),assembledSha256:hash(rebased),onlyPredecessorCountRebased:rebased!==original.toString('utf8')});
 }
 sql+='\nRESET ROLE;\n';
 const proposal='planning/proposals/current_unclassified173.sql',sha256=hash(sql);
 if(writeNewProposal)await writeFile(new URL(proposal,root),sql,{flag:'wx'});
 return Object.freeze({migrationVersion:'20270528185600',migrationName:'unclassified_money_current',sourceSchemaVersion:172,targetSchemaVersion:173,predecessorRegistrySha256:base.migrationRegistrySha256,proposal,sha256,sql,predecessorGuardSql,parts,registered:false,productionActivation:false,completeBackup:false});
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 assert(process.argv.length===2||process.argv.length===3&&process.argv[2]==='--write-proposal');
 const result=await assembleUnclassified173({writeNewProposal:process.argv[2]==='--write-proposal'});
 const {sql,predecessorGuardSql,...metadata}=result;assert(predecessorGuardSql);console.log(JSON.stringify({...metadata,sqlBytes:Buffer.byteLength(sql)}));
}
