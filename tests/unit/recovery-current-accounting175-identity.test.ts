import {beforeEach,it,expect,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import type {RecoveryBackupSnapshot} from '../../src/tooling/recovery-backup-lease';
import {unclassified174Identity} from '../../src/tooling/unclassified174-identity';
import {currentAccounting175Identity} from '../../src/tooling/current-accounting175-identity';
import {currentAccounting175RecoveryCatalog as expected} from '../../src/tooling/current-accounting175-catalog';
const probes=vi.hoisted(()=>({live:vi.fn(),routines:vi.fn(),schema:vi.fn()}));
vi.mock('../../src/tooling/recovery-backup-lease.ts',()=>({isLiveRecoveryBackupSnapshot:probes.live}));
vi.mock('../../src/tooling/recovery-routine-catalog.ts',()=>({captureRecoveryRoutineCatalog:probes.routines}));
vi.mock('../../src/tooling/recovery-schema-catalog.ts',()=>({captureRecoverySchemaCatalog:probes.schema}));
import {verifyRecoveryCurrentAccounting175Identity} from '../../src/tooling/recovery-current-accounting175-identity';

const registry=JSON.parse(readFileSync('tests/support/registered173-migration-checksums.json','utf8')) as {migrations:{version:string;file:string}[]};
const history=()=>[...registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)})),unclassified174Identity,currentAccounting175Identity];
function snapshot(rows:unknown[]){return {query:vi.fn(async()=>({rows}))} as unknown as RecoveryBackupSnapshot;}
beforeEach(()=>{vi.clearAllMocks();probes.live.mockReturnValue(true);probes.routines.mockResolvedValue({routineCount:expected.routineCount,sha256:expected.routineSha256});probes.schema.mockResolvedValue({objectCount:expected.schemaObjectCount,sha256:expected.schemaSha256});});
it('recognizes the exact history and both complete catalogs once per live snapshot',async()=>{
 const value=snapshot(history()),signal=AbortSignal.timeout(10000);
 expect(await verifyRecoveryCurrentAccounting175Identity(value,signal)).toBe(true);expect(await verifyRecoveryCurrentAccounting175Identity(value,signal)).toBe(true);
 expect(probes.routines).toHaveBeenCalledTimes(1);expect(probes.schema).toHaveBeenCalledTimes(1);
 probes.live.mockReturnValue(false);await expect(verifyRecoveryCurrentAccounting175Identity(value,signal)).rejects.toThrow('RECOVERY_CURRENT_ACCOUNTING175_IDENTITY_REQUIRED');
});
it('does not recognize old or unknown future histories',async()=>{
 for(const rows of [history().slice(0,174),[...history(),{version:'20990101000000',name:'unknown'}]])expect(await verifyRecoveryCurrentAccounting175Identity(snapshot(rows),AbortSignal.timeout(10000))).toBe(false);
 expect(probes.routines).not.toHaveBeenCalled();expect(probes.schema).not.toHaveBeenCalled();
});
it('refuses altered175 names and earlier history without collecting catalogs',async()=>{
 for(const index of [0,173,174]){const rows=history().map(row=>({...row}));rows[index]!.name+='changed';await expect(verifyRecoveryCurrentAccounting175Identity(snapshot(rows),AbortSignal.timeout(10000))).rejects.toThrow('RECOVERY_CURRENT_ACCOUNTING175_IDENTITY_REQUIRED');}
 expect(probes.routines).not.toHaveBeenCalled();
});
it.each(['routineHash','routineCount','schemaHash','schemaCount'])('refuses changed catalog %s',async kind=>{
 if(kind.startsWith('routine'))probes.routines.mockResolvedValue({routineCount:expected.routineCount+(kind==='routineCount'?1:0),sha256:kind==='routineHash'?'0'.repeat(64):expected.routineSha256});
 else probes.schema.mockResolvedValue({objectCount:expected.schemaObjectCount+(kind==='schemaCount'?1:0),sha256:kind==='schemaHash'?'0'.repeat(64):expected.schemaSha256});
 await expect(verifyRecoveryCurrentAccounting175Identity(snapshot(history()),AbortSignal.timeout(10000))).rejects.toThrow('RECOVERY_CURRENT_ACCOUNTING175_IDENTITY_REQUIRED');
});
it('refuses cancellation before consulting the database',async()=>{const controller=new AbortController();controller.abort();const value=snapshot(history());await expect(verifyRecoveryCurrentAccounting175Identity(value,controller.signal)).rejects.toThrow();expect(value.query).not.toHaveBeenCalled();});
