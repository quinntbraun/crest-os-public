import {SessionAvailabilityError} from '../../src/security/session-availability-error';
import {beforeEach,expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
const mock=vi.hoisted(()=>({query:vi.fn(),verify:vi.fn(),admit:vi.fn()}));
vi.mock('../../src/security/session-database.ts',()=>({sessionDatabase:()=>mock.query}));
vi.mock('../../src/security/session-lifecycle.ts',()=>({createSessionLifecycle:()=>({verify:mock.verify})}));
vi.mock('../../src/security/session-request-admission.ts',()=>({createSessionRequestAdmission:()=>mock.admit}));
import {createBrowserSessionFlow} from '../../src/security/browser-session-flow';
const config={origin:'https://crest.example.com',environment:'test' as const,connectionString:'unused',loginKey:new Uint8Array(32),owner:{subject:'10000000-0000-4000-8000-000000000001',factorId:'10000000-0000-4000-8000-000000000002'}},request={method:'POST',headers:new Headers({origin:config.origin,'content-type':'application/json'})};
const flow=(diagnostic:NonNullable<Parameters<typeof createBrowserSessionFlow>[0]['testDiagnostic']>,environment:'test'|'production'='test')=>createBrowserSessionFlow({...config,environment,testDiagnostic:diagnostic},{} as Parameters<typeof createBrowserSessionFlow>[1],{} as Parameters<typeof createBrowserSessionFlow>[2]);
beforeEach(()=>{vi.clearAllMocks();mock.admit.mockResolvedValue(true);mock.verify.mockRejectedValue(new Error('private provider credential and cause'));});
it('records only a fixed session stage and never exposes private failure causes',async()=>{const diagnostic=vi.fn();await expect(flow(diagnostic).session(request,'opaque-secret',new AbortController().signal)).rejects.toThrow('BROWSER_SESSION_FAILED');expect(diagnostic).toHaveBeenCalledExactlyOnceWith({component:'browser-session',stage:'verify-before-bind',code:'REFUSED',aborted:false});expect(JSON.stringify(diagnostic.mock.calls)).not.toContain('private');expect(JSON.stringify(diagnostic.mock.calls)).not.toContain('opaque-secret');});
it('distinguishes admission refusal before verifying identity',async()=>{mock.admit.mockResolvedValue(false);const diagnostic=vi.fn();await expect(flow(diagnostic).session(request,'opaque-secret',new AbortController().signal)).rejects.toThrow('BROWSER_SESSION_FAILED');expect(mock.verify).not.toHaveBeenCalled();expect(diagnostic.mock.calls[0]?.[0].stage).toBe('admission-refused');});
it('diagnostic delivery cannot change the fixed refusal',async()=>{await expect(flow(()=>{throw Error('diagnostic delivery failure');}).session(request,'opaque-secret',new AbortController().signal)).rejects.toThrow('BROWSER_SESSION_FAILED');});
it('production does not invoke the test-only diagnostic',async()=>{const diagnostic=vi.fn();await expect(flow(diagnostic,'production').session(request,'opaque-secret',new AbortController().signal)).rejects.toThrow('BROWSER_SESSION_FAILED');expect(diagnostic).not.toHaveBeenCalled();});

it('keeps a busy reservation unavailable and never fabricates identity or retries',async()=>{mock.admit.mockRejectedValue(new SessionAvailabilityError());await expect(flow(vi.fn()).session(request,'opaque-secret',new AbortController().signal)).rejects.toThrow(SessionAvailabilityError);expect(mock.verify).not.toHaveBeenCalled();expect(mock.admit).toHaveBeenCalledOnce();});
