import {readFileSync} from 'node:fs';
import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {historical101FundingHistory,verifyHistorical101FundingProjection} from '../../src/tooling/recovery-historical101-projection.ts';
import {readRecoveryCaptureRegistry} from '../../src/tooling/recovery-capture-registry.ts';

const bytes=readFileSync('tests/support/registered101-migration-checksums.json');
const registry=JSON.parse(bytes.toString()) as {migrations:{version:string;file:string}[]};
const history=registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}));

it('recognizes only the complete unchanged historical101 funding identity',()=>{
 expect(historical101FundingHistory(history)).toBe(true);
 for(const altered of [null,undefined,history.slice(0,-1),[...history,history[0]!],[...history].reverse(),
  history.map((row,index)=>index===0?{...row,name:'changed'}:row),
  history.map((row,index)=>index===100?{...row,version:'99999999999999'}:row)])expect(historical101FundingHistory(altered)).toBe(false);
});

it('does not confer normal backup registration on historical101',()=>{
 expect(()=>readRecoveryCaptureRegistry(bytes)).toThrow();
});

it('refuses a fabricated snapshot before making any database query',async()=>{
 const query=vi.fn();
 await expect(verifyHistorical101FundingProjection({query} as never,new AbortController().signal)).rejects.toThrow('RECOVERY_HISTORICAL101_PROJECTION_REQUIRED');
 expect(query).not.toHaveBeenCalled();
});
