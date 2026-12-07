import {beforeEach,expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import type {RecoveryBackupSnapshot} from '../../src/tooling/recovery-backup-lease.ts';
const probes=vi.hoisted(()=>({live:vi.fn(),exact:vi.fn()}));
vi.mock('../../src/tooling/recovery-backup-lease.ts',()=>({isLiveRecoveryBackupSnapshot:probes.live}));
vi.mock('../../src/tooling/recovery-current-accounting175-identity.ts',()=>({verifyRecoveryCurrentUnclassifiedIdentity:probes.exact}));
vi.mock('../../src/tooling/recovery-current170-identity.ts',()=>({verifyCurrent170RecoveryIdentity:async()=>false}));
vi.mock('../../src/tooling/recovery-current171-identity.ts',()=>({verifyCurrent171RecoveryIdentity:async()=>false}));
vi.mock('../../src/tooling/recovery-current172-identity.ts',()=>({verifyCurrent172RecoveryIdentity:async()=>false}));
vi.mock('../../src/tooling/recovery-current-closing173-identity.ts',()=>({verifyCurrentClosing173RecoveryIdentity:async()=>false}));
import {hasBusinessTransferRecoverySources} from '../../src/tooling/recovery-business-transfers.ts';
const snapshot=(count:number,version:string)=>({query:vi.fn(async()=>({rows:[{count,version}]}))}) as unknown as RecoveryBackupSnapshot;
beforeEach(()=>{vi.clearAllMocks();probes.live.mockReturnValue(true);probes.exact.mockResolvedValue(true);});
it('requires the exact175 transfer tip after full current catalog verification',async()=>{
 expect(await hasBusinessTransferRecoverySources(snapshot(175,'20270530185600'),AbortSignal.timeout(10000))).toBe(true);
 await expect(hasBusinessTransferRecoverySources(snapshot(175,'20270529185600'),AbortSignal.timeout(10000))).rejects.toThrow('RECOVERY_BUSINESS_TRANSFERS_REVIEW_REQUIRED');
});
it('preserves the distinct174 tip and refuses unknown sources without an exact catalog',async()=>{
 expect(await hasBusinessTransferRecoverySources(snapshot(174,'20270529185600'),AbortSignal.timeout(10000))).toBe(true);
 probes.exact.mockResolvedValue(false);expect(await hasBusinessTransferRecoverySources(snapshot(176,'20270601185600'),AbortSignal.timeout(10000))).toBe(false);
});
