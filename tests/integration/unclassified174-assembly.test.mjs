import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {assembleUnclassified174,rebaseUnclassified174PredecessorCount,unclassified174PredecessorGuard} from '../../scripts/assemble-unclassified174.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex');
test('successor174 preserves all19 original financial bodies and exact173 predecessor',async()=>{
 const assembly=await assembleUnclassified174();assert.equal(assembly.parts.length,19);assert.equal(assembly.sourceSchemaVersion,173);assert.equal(assembly.targetSchemaVersion,174);assert.equal(assembly.registered,false);assert.equal(assembly.productionActivation,false);
 for(const part of assembly.parts){const original=await readFile(new URL('../../'+part.path,import.meta.url),'utf8'),rebased=Buffer.from(assembly.sql).subarray(part.offset,part.offset+part.assembledByteSize).toString();assert.equal(hash(original),part.sha256);assert.equal(hash(rebased),part.assembledSha256);const boundary=/^[\t ]*CREATE(?: OR REPLACE)? (?:FUNCTION|TABLE)\b/m;assert.equal(original.slice(boundary.exec(original).index),rebased.slice(boundary.exec(rebased).index));}
 const registry=JSON.parse(await readFile(new URL('../support/registered173-migration-checksums.json',import.meta.url))),history=registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}));
 assert.equal(unclassified174PredecessorGuard(history),assembly.predecessorGuardSql);assert.throws(()=>unclassified174PredecessorGuard(history.slice(0,172)));assert.throws(()=>unclassified174PredecessorGuard([...history,{version:'20270529185600',name:'unknown'}]));assert.throws(()=>unclassified174PredecessorGuard(history.map((r,i)=>i===172?{...r,name:'changed'}:r)));
 assert.throws(()=>rebaseUnclassified174PredecessorCount('SELECT 1;'));
});
