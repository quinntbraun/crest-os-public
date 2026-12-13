import {randomBytes,randomUUID} from 'node:crypto';
import {beforeEach,it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
const mock=vi.hoisted(()=>({query:vi.fn(),transaction:vi.fn()}));
vi.mock('../../src/security/session-database.ts',()=>({sessionDatabase:()=>Object.assign(mock.query,{transaction:mock.transaction})}));
vi.mock('../../src/security/session-revocation-db.ts',()=>({createSessionRevoker:()=>vi.fn()}));
import {createSessionLifecycle,SessionLifecycleError} from '../../src/security/session-lifecycle.ts';
import {SessionAvailabilityError} from '../../src/security/session-availability-error.ts';
beforeEach(()=>vi.resetAllMocks());
function fixture(){
 const now=Date.now(),actorId=randomUUID(),id=randomUUID(),epoch=randomUUID(),subject=randomUUID(),providerSessionId=randomUUID(),issuer='https://'+'a'.repeat(20)+'.supabase.co/auth/v1';
 const snapshot={id,version:'1',now,binding:{actorId,appSessionId:id,providerSessionId,securityEpoch:epoch,subject,issuer},actor:{id:actorId,kind:'owner',securityEpoch:epoch,disabled:false},session:{actorId,issuedSecurityEpoch:epoch,trusted:false,createdAt:now-10000,authenticatedAt:now-10000,lastActiveAt:now-1000,expiresAt:now+3600000,revokedAt:null as number|null,reauthAt:null},keyId:'fictional',ciphertext:Buffer.from('Fictional encrypted token row').toString('base64')};
 const token=Buffer.from(JSON.stringify({alg:'ES256'})).toString('base64url')+'.'+Buffer.from(JSON.stringify({exp:Math.floor(now/1000)+3600})).toString('base64url')+'.fixture';
 const identity={state:'provider_verified',issuer,subject,sessionId:providerSessionId,expiresAt:now+3600000,passwordAt:now-10000,totpAt:now-9000,localSessionAndTenantVerificationRequired:true},provider={verifyAccess:vi.fn(async()=>identity)},tokens={decrypt:vi.fn(async()=>({tokensForProvider:()=>({accessToken:token,refreshToken:'fictional-refresh'})}))};
 mock.query.mockImplementation(async()=>structuredClone(snapshot));
 const lifecycle=createSessionLifecycle({connectionString:'postgresql://fictional:fictional@127.0.0.1/crest_migrate_0000000000000000',environment:'test'},provider as never,tokens as never);
 return {snapshot,token,identity,provider,lifecycle,credential:randomBytes(32).toString('base64url'),signal:new AbortController()};
}
it('hands off only one nonserializable token after live verification and both local snapshots',async()=>{
 const f=fixture(),access=await f.lifecycle.privateExportStorageAccess(f.credential,f.signal.signal);expect(mock.query).toHaveBeenCalledTimes(2);expect(f.provider.verifyAccess).toHaveBeenCalledOnce();expect(access.evidenceForServer().actorId).toBe(f.snapshot.actor.id);expect(()=>JSON.stringify(access)).toThrow(SessionLifecycleError);expect(access.takeTokenForStorageRequest()).toBe(f.token);expect(()=>access.takeTokenForStorageRequest()).toThrow(SessionLifecycleError);
});
it('does not expose storage material through ordinary verification',async()=>{
 const f=fixture(),evidence=await f.lifecycle.verify(f.credential,f.signal.signal);expect(JSON.stringify(evidence)).not.toContain(f.token);expect(evidence).not.toHaveProperty('takeTokenForStorageRequest');expect(evidence).not.toHaveProperty('accessToken');
});
it.each(['revoked','disabled','epoch','rotated','provider-session'])('refuses %s changes during provider verification',async change=>{
 const f=fixture();f.provider.verifyAccess.mockImplementation(async()=>{if(change==='revoked')f.snapshot.session.revokedAt=f.snapshot.now;if(change==='disabled')f.snapshot.actor.disabled=true;if(change==='epoch')f.snapshot.actor.securityEpoch=randomUUID();if(change==='rotated')f.snapshot.version='2';if(change==='provider-session')f.snapshot.binding.providerSessionId=randomUUID();return f.identity;});await expect(f.lifecycle.privateExportStorageAccess(f.credential,f.signal.signal)).rejects.toBeInstanceOf(SessionLifecycleError);
});
it('requires recent authentication without recording foreground activity',async()=>{
 const f=fixture();f.snapshot.session.authenticatedAt=f.snapshot.now-20*60000;f.snapshot.session.createdAt=f.snapshot.session.authenticatedAt;await expect(f.lifecycle.privateExportStorageAccess(f.credential,f.signal.signal)).rejects.toBeInstanceOf(SessionLifecycleError);expect(mock.transaction).not.toHaveBeenCalled();
});
it('refuses expired provider evidence and private provider errors',async()=>{
 const f=fixture();f.identity.expiresAt=f.snapshot.now-1;await expect(f.lifecycle.privateExportStorageAccess(f.credential,f.signal.signal)).rejects.toBeInstanceOf(SessionLifecycleError);f.provider.verifyAccess.mockRejectedValue(Error('Private provider detail'));await expect(f.lifecycle.privateExportStorageAccess(f.credential,f.signal.signal)).rejects.toThrow('SESSION_LIFECYCLE_FAILED');
});
it('refuses use after the request is cancelled',async()=>{
 const f=fixture(),access=await f.lifecycle.privateExportStorageAccess(f.credential,f.signal.signal);f.signal.abort();expect(()=>access.takeTokenForStorageRequest()).toThrow(SessionLifecycleError);
});
it('keeps typed read unavailability without granting storage access',async()=>{
 const f=fixture(),unavailable=new SessionAvailabilityError();mock.query.mockRejectedValue(unavailable);await expect(f.lifecycle.privateExportStorageAccess(f.credential,f.signal.signal)).rejects.toBe(unavailable);expect(f.provider.verifyAccess).not.toHaveBeenCalled();
});
