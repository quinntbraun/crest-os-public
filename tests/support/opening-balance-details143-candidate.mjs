// Assemble only inside a disposable migration workspace. Root142 stays fixed.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile,cp} from 'node:fs/promises';
import {join} from 'node:path';
import {openingBalanceDetailsParts} from './opening-balance-details-parts.mjs';
import {openingBalanceDetailsSourceCoverage} from '../../src/bookkeeping/opening-balance-details-source-columns.ts';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
export async function openingBalanceDetails143Candidate(sandbox){
 const prior=await readFile(join(sandbox.root,'tests/support/registered142-migration-checksums.json'));
 assert.equal(hash(prior),'3d215728bdcf52da73eefe4f1c4a6a5bcb682cbd947b178939f1d7175add5279');
 const registry=JSON.parse(prior);assert.equal(registry.migrations.length,142);
 const frozen=await sandbox.prefix(142);assert.deepEqual(JSON.parse(await readFile(join(frozen,'supabase/migration-checksums.json'),'utf8')),registry);
 for(const entry of registry.migrations)assert.equal(hash(await readFile(join(frozen,'supabase/migrations',entry.file))),entry.sha256);
 const directory=join(sandbox.workspace,'opening-balance-details143-candidate');
 await cp(join(frozen,'supabase'),join(directory,'supabase'),{recursive:true,force:false,errorOnExist:true});
 let source='-- Candidate143 retained opening-balance workspace; no posting or production activation.\n';const parts=[];
 for(const path of openingBalanceDetailsParts){
  const bytes=await readFile(join(sandbox.root,path));assert(!bytes.includes(13),'CANDIDATE_PROPOSAL_LF_REQUIRED');
  source+='\nRESET ROLE;\n-- BEGIN REVIEWED '+path+'\n';const offset=Buffer.byteLength(source);source+=bytes.toString('utf8');
  assert(Buffer.from(source).subarray(offset).equals(bytes));parts.push({path,offset,bytes:bytes.length,sha256:hash(bytes)});source+='\nRESET ROLE;\n-- END REVIEWED '+path+'\n';
 }
 const file='20270227185000_opening_balance_details_workspace.sql',sha256=hash(source);
 registry.migrations.push({version:'20270227185000',file,sha256});const registryBytes=JSON.stringify(registry,null,2)+'\n';
 await writeFile(join(directory,'supabase/migrations',file),source,{flag:'wx'});await writeFile(join(directory,'supabase/migration-checksums.json'),registryBytes);
 const baselineBytes=await readFile(join(sandbox.root,'tests/support/registered142-security-export-coverage.json'));
 assert.equal(hash(baselineBytes),'73fe8451c1e2776d67708ca37538e2b99c0dfb1fb131e38d552bd240d3ee3833');
 assert.equal(hash(await readFile(join(sandbox.root,'tests/support/registered142-compatibility.json'))),'1b302bc0b3060d685990820c5c767a7e813d00c4b7a9dfcb10e1c86278d15faf');
 const baseline=JSON.parse(baselineBytes);assert.equal(baseline.migrationCount,142);
 const coverage={...baseline,migrationCount:143,tables:[...baseline.tables,...openingBalanceDetailsSourceCoverage]};assert.equal(coverage.tables.length,202);assert.equal(new Set(coverage.tables.map(row=>row.table)).size,202);
 return Object.freeze({directory,registry,file,sha256,registrySha256:hash(registryBytes),previousRegistrySha256:hash(prior),parts,coverage,registered:false,postingAuthorized:false});
}
