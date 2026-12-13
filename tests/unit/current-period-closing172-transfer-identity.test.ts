import {expect,it,vi} from 'vitest';
import {readFile} from 'node:fs/promises';
vi.mock('server-only',()=>({}));
vi.mock('../../src/tooling/recovery-backup-lease.ts',()=>({isLiveRecoveryBackupSnapshot:()=>true}));
import {hasBusinessTransferRecoverySources} from '../../src/tooling/recovery-business-transfers';
import {currentPeriodClosing172Identity as tip} from '../../src/tooling/current-period-closing172-identity';

it('requires both the complete exact172 history and its transfer-source tip',async()=>{
 const registry=JSON.parse(await readFile(new URL('../support/registered171-migration-checksums.json',import.meta.url),'utf8'));
 const history=[...registry.migrations.map((row:{version:string;file:string})=>({version:row.version,name:row.file.slice(15,-4)})),tip];
 const snapshot=(rows:typeof history,version:string=tip.version)=>({query:async(sql:string)=>({rows:sql.includes('count(*)')?[{count:rows.length,version}]:rows.slice(0,Number(sql.match(/LIMIT (\d+)/)?.[1]??rows.length))})});
 expect(await hasBusinessTransferRecoverySources(snapshot(history) as never,AbortSignal.timeout(1000))).toBe(true);
 await expect(hasBusinessTransferRecoverySources(snapshot(history,'20270528185400') as never,AbortSignal.timeout(1000))).rejects.toThrow();
 expect(await hasBusinessTransferRecoverySources(snapshot([...history,{version:'20270528185600',name:'unknown'}]) as never,AbortSignal.timeout(1000))).toBe(false);
});
