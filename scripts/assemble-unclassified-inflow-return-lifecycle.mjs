import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {assembleUnclassifiedInflowReturn} from './assemble-unclassified-inflow-return.mjs';
const hash=value=>createHash('sha256').update(value).digest('hex');
// Additive held lifecycle. The accepted deposit/return assembly stays intact.
export async function assembleUnclassifiedInflowReturnLifecycle(){
 const base=await assembleUnclassifiedInflowReturn();assert.equal(base.sha256,'bdd9d275e50ee90a3a4d468dcbfae195f74c04a5356c977248f240d92ed4270a');
 const retirement=await readFile(new URL('../planning/proposals/unclassified_inflow_return_retirement.sql',import.meta.url),'utf8'),sql=base.sql+'\n'+retirement;
 return {sql,sha256:hash(sql),retirementSql:retirement,retirementSha256:hash(retirement),baseSha256:base.sha256};
}
