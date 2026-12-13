import {randomBytes} from 'node:crypto';
import {beforeEach,it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
const mock=vi.hoisted(()=>({query:vi.fn()}));
vi.mock('../../src/security/session-database.ts',()=>({sessionDatabase:()=>mock.query}));
import {createSessionCsrfVerifier,SessionRequestGuardError} from '../../src/security/session-request-guard';
import {SessionAvailabilityError} from '../../src/security/session-availability-error';
const config={origin:'https://crest.example.com',environment:'test' as const,ingress:{kind:'direct' as const},connectionString:'postgresql://web:synthetic@127.0.0.1/crest_migrate_0000000000000000'};
beforeEach(()=>{vi.resetAllMocks();});
function verify(signal=new AbortController().signal){return createSessionCsrfVerifier(config)({method:'POST',headers:new Headers({origin:config.origin,'content-type':'application/json'})},randomBytes(32).toString('base64url'),signal);}
it('preserves the typed read outage before any CSRF proof is accepted',async()=>{
 const error=new SessionAvailabilityError();mock.query.mockRejectedValue(error);await expect(verify()).rejects.toBe(error);expect(mock.query).toHaveBeenCalledOnce();
});
it.each(['synthetic private database detail','SESSION_TEMPORARILY_UNAVAILABLE'])('keeps untyped failures private: %s',async message=>{
 mock.query.mockRejectedValue(Error(message));await expect(verify()).rejects.toBeInstanceOf(SessionRequestGuardError);
});
it('still rejects missing stored proofs',async()=>{
 mock.query.mockResolvedValue({id:'10000000-0000-4000-8000-000000000001',hashes:[]});await expect(verify()).rejects.toBeInstanceOf(SessionRequestGuardError);
});
it('does not relabel cancellation as availability',async()=>{
 const controller=new AbortController();controller.abort();mock.query.mockRejectedValue(new SessionAvailabilityError());await expect(verify(controller.signal)).rejects.toBeInstanceOf(SessionRequestGuardError);
});
