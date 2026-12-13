import {randomBytes} from 'node:crypto';
import {beforeEach,it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
const mock=vi.hoisted(()=>({query:vi.fn(),transaction:vi.fn()}));
vi.mock('../../src/security/session-database.ts',()=>({sessionDatabase:()=>Object.assign(mock.query,{transaction:mock.transaction})}));
vi.mock('../../src/security/session-revocation-db.ts',()=>({createSessionRevoker:()=>vi.fn()}));
import {createSessionLifecycle,SessionLifecycleError} from '../../src/security/session-lifecycle';
import {SessionAvailabilityError} from '../../src/security/session-availability-error';
const config={connectionString:'postgresql://web:synthetic@127.0.0.1/crest_migrate_0000000000000000',environment:'test' as const};
beforeEach(()=>{vi.resetAllMocks();});
function lifecycle(){return createSessionLifecycle(config,{} as never,{} as never);}
it('preserves only the typed read-side unavailability without refreshing or authorizing',async()=>{
 const error=new SessionAvailabilityError();mock.query.mockRejectedValue(error);
 await expect(lifecycle().verify(randomBytes(32).toString('base64url'),new AbortController().signal)).rejects.toBe(error);
 expect(mock.query).toHaveBeenCalledOnce();expect(mock.query.mock.calls[0]?.[0]).toContain('app_session_snapshot');expect(mock.transaction).not.toHaveBeenCalled();
});
it.each(['synthetic private database detail','SESSION_TEMPORARILY_UNAVAILABLE'])('keeps an untyped failure private: %s',async message=>{
 mock.query.mockRejectedValue(Error(message));
 await expect(lifecycle().verify(randomBytes(32).toString('base64url'),new AbortController().signal)).rejects.toBeInstanceOf(SessionLifecycleError);
});
it('does not relabel cancelled verification as service availability',async()=>{
 const controller=new AbortController();controller.abort();mock.query.mockRejectedValue(new SessionAvailabilityError());
 await expect(lifecycle().verify(randomBytes(32).toString('base64url'),controller.signal)).rejects.toBeInstanceOf(SessionLifecycleError);
});
it('still refuses malformed credentials before any database call',async()=>{
 mock.query.mockRejectedValue(new SessionAvailabilityError());
 await expect(lifecycle().verify('invalid',new AbortController().signal)).rejects.toBeInstanceOf(SessionLifecycleError);
 expect(mock.query).not.toHaveBeenCalled();expect(mock.transaction).not.toHaveBeenCalled();
});
