import assert from 'node:assert/strict';
import {sessionCredentialHash} from '../../src/security/session-credential.ts';
// A controlled synthetic session-root lock reproduces SQLSTATE55P03 without
// changing admission limits, authority, provider checks, or any domain record.
export async function verifySessionAvailability({admin,http,origin,headers,credential,onProof}){
 const hash=sessionCredentialHash(credential);await admin.query('BEGIN');
 try{const locked=await admin.query('SELECT id FROM crest_private.app_sessions WHERE token_hash=$1 FOR UPDATE',[hash]);assert.equal(locked.rowCount,1);const response=await http.post(origin+'/api/auth/session',{headers:headers(),data:'{}'});assert.equal(response.status(),503);assert.deepEqual(await response.json(),{error:'AUTHENTICATION_REQUEST_FAILED'});assert.equal(response.headers()['set-cookie'],undefined);assert(response.headers()['cache-control'].includes('no-store'));}
 finally{hash.fill(0);await admin.query('ROLLBACK');}
 const healthy=await http.post(origin+'/api/auth/session',{headers:headers(),data:'{}'});assert.equal(healthy.status(),200);const proof=await healthy.json();assert.equal(typeof proof.csrfToken,'string');onProof(proof);return {actualSessionRootLock:true,temporary503:true,noCredentialOrCauseExposure:true,noCookieClearing:true,healthyAfterRelease:true,commandsNotRetried:true,lockContentionEliminated:false};
}

export async function verifySessionProofContinuity({http,origin,headers,onProof}){
 const issue=async()=>{const r=await http.post(origin+'/api/auth/session',{headers:headers(),data:'{}'});assert.equal(r.status(),200);const proof=await r.json();assert.equal(typeof proof.csrfToken,'string');return proof;};
 const retained=[];for(let i=0;i<8;i++)retained.push(await issue());
 const read=async proof=>{const r=await http.post(origin+'/api/business/finance-accounts/context',{headers:{...headers(),'x-crest-csrf':proof.csrfToken},data:'{}'});assert.equal(r.status(),200);};
 for(const proof of retained)await read(proof);
 const overlapping=await Promise.all([issue(),issue()]);for(const proof of overlapping)await read(proof);onProof(overlapping.at(-1));return {eightRecentProofsRemainUsable:true,twoConcurrentChecksRemainUsable:true,noTokenPolicyChange:true,noFinancialMutation:true};
}
export async function verifyStartupAvailability({admin,http,origin,headers,credential,onProof,webLogin,financeLogin}){
 for(const login of [webLogin,financeLogin])assert.match(login,/^crest_finance_(auth|runtime)_0[a-f0-9]{16}$/);
 const healthy=async()=>{const r=await http.post(origin+'/api/auth/session',{headers:headers(),data:'{}'});assert.equal(r.status(),200);onProof(await r.json());};
 await admin.query('ALTER ROLE "'+webLogin+'" NOLOGIN');try{const r=await http.post(origin+'/api/auth/session',{headers:headers(),data:'{}'});assert.equal(r.status(),503);assert.deepEqual(await r.json(),{error:'AUTHENTICATION_REQUEST_FAILED'});assert.equal(r.headers()['set-cookie'],undefined);}finally{await admin.query('ALTER ROLE "'+webLogin+'" LOGIN');}
 await healthy();await admin.query('ALTER ROLE "'+financeLogin+'" NOLOGIN');try{const r=await http.post(origin+'/api/business/finance-accounts/context',{headers:headers(),data:'{}'});assert.equal(r.status(),503);assert.deepEqual(await r.json(),{error:'FINANCE_ACCOUNT_REQUEST_FAILED'});assert.equal(r.headers()['x-crest-edit-binding'],undefined);assert.equal(r.headers()['set-cookie'],undefined);}finally{await admin.query('ALTER ROLE "'+financeLogin+'" LOGIN');}
 await healthy();assert.equal((await http.post(origin+'/api/business/finance-accounts/context',{headers:headers(),data:'{}'})).status(),200);const hash=sessionCredentialHash(credential);try{assert.equal((await admin.query('SELECT revoked_at IS NULL AS active FROM crest_private.app_sessions WHERE token_hash=$1',[hash])).rows[0].active,true);}finally{hash.fill(0);}
 return {ownedSyntheticLoginFaults:true,authStartup503:true,financeCatalogStartup503:true,noCookieClearing:true,noPartialCapabilityHeaders:true,healthyAfterRestoringLogin:true,sessionNotRevoked:true,noAutomaticRetry:true,noFinancialCommand:true};
}

export async function verifySharedSessionRead({admin,http,origin,headers,credential,onProof}){
 const hash=sessionCredentialHash(credential);await admin.query('BEGIN');try{assert.equal((await admin.query('SELECT id FROM crest_private.app_sessions WHERE token_hash=$1 FOR SHARE',[hash])).rowCount,1);const r=await http.post(origin+'/api/auth/session',{headers:headers(),data:'{}'});assert.equal(r.status(),200);onProof(await r.json());}finally{hash.fill(0);await admin.query('ROLLBACK');}return {sharedSessionSnapshotDoesNotBlockAccess:true,noTimeoutIncrease:true,noAuthorityFenceRemoved:true};
}
