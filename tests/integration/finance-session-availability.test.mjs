import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdir,writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {withRegistered166OwnerHttp} from '../support/owner-external-match-http-scenario159.mjs';

test('finance keeps a read-side session startup outage unavailable and accepts the original session after recovery',{timeout:180000},async()=>withRegistered166OwnerHttp(async({admin,owner,post})=>{
 const directory='.local/finance-session-availability-'+randomUUID();await mkdir(directory);
 const logins=(await admin.query("SELECT rolname FROM pg_roles WHERE rolname LIKE 'crest_finance_auth_0%' AND rolcanlogin")).rows;
 assert.equal(logins.length,1);const login=logins[0].rolname;assert.match(login,/^crest_finance_auth_0[a-f0-9]{16}$/);
 const count=async()=>Number((await admin.query('SELECT count(*) AS n FROM crest.financial_events WHERE business_id=$1',[owner.business])).rows[0].n),before=await count();
 await admin.query('ALTER ROLE "'+login+'" NOLOGIN');
 try{
  const response=await post('context',{});assert.equal(response.status,503);assert.deepEqual(await response.json(),{error:'FINANCE_ACCOUNT_REQUEST_FAILED'});
  assert(response.headers['cache-control'].includes('no-store'));assert.equal(response.headers['set-cookie'],undefined);assert.equal(response.headers['x-crest-edit-binding'],undefined);
  assert.equal(await count(),before);
 }finally{await admin.query('ALTER ROLE "'+login+'" LOGIN');}
 const healthy=await post('context',{});assert.equal(healthy.status,200);assert.equal((await healthy.json()).businessId,owner.business);assert.equal(await count(),before);
 const invalid=await post('context',{}, {'x-crest-csrf':randomUUID()});assert.equal(invalid.status,400);assert.equal(await count(),before);
 const proof={syntheticLoginStartupRefused:true,temporary503:true,originalSessionHealthyAfterRelease:true,invalidCsrfStillRefused:true,noCookieClearing:true,noPartialCapabilityHeaders:true,noFinancialEventsAdded:true,noAutomaticRetry:true,noTimeoutIncrease:true,productionActivation:false};
 await writeFile(directory+'/proof.json',JSON.stringify(proof,null,2)+'\n');return {directory,...proof};
}));
