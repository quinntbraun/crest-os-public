import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {assembleUnclassifiedInflow} from './assemble-unclassified-inflow.mjs';

const root=new URL('../',import.meta.url),hash=value=>createHash('sha256').update(value).digest('hex');
// One held extension of the exact accepted initial deposit and portion geometry.
export async function assembleUnclassifiedInflowReturn(){
 const initial=await assembleUnclassifiedInflow();
 assert.equal(hash(initial.sql),'7024e880aa970abba968938e0a9a2f4f7c86f28a88a0e51c1ea212c1dc2d129b');
 const ranges=await readFile(new URL('planning/proposals/unclassified_inflow_ranges.sql',root));
 const accepted=JSON.parse(await readFile(new URL('planning/UNCLASSIFIED_INFLOW_RANGE_ACCEPTANCE.json',root),'utf8'));
 assert.equal(hash(ranges),accepted.files.find(file=>file.path==='planning/proposals/unclassified_inflow_ranges.sql').sha256);
 const returns=await readFile(new URL('planning/proposals/unclassified_inflow_return.sql',root));
 const sql=initial.sql+'\n'+ranges.toString('utf8')+'\n'+returns.toString('utf8');
 return {sql,sha256:hash(sql),returnSourceSha256:hash(returns)};
}
