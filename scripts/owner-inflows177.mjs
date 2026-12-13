import assert from 'node:assert/strict';
import {assembleUnclassifiedInflowReturnLifecycle} from './assemble-unclassified-inflow-return-lifecycle.mjs';

const prefix = 'bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid';
export const incoming177Commands = [
  'record_fictional_unclassified_inflow('+prefix+',uuid,uuid,jsonb)',
  'lookup_fictional_unclassified_inflow_original('+prefix+',uuid,uuid,uuid,uuid,uuid)',
  'retire_fictional_unclassified_inflow_original('+prefix+',uuid,uuid,uuid,uuid,uuid,text)',
  'read_fictional_unclassified_inflow_return_context('+prefix+',uuid,uuid,uuid,date,text,bigint,uuid)',
  'record_fictional_unclassified_inflow_return('+prefix+',uuid,uuid,jsonb)',
  'lookup_fictional_unclassified_inflow_return('+prefix+',uuid,jsonb)',
  'read_fictional_unclassified_inflow_return_attempt('+prefix+',jsonb)',
  'retire_fictional_unclassified_inflow_return_attempt('+prefix+',uuid,jsonb,text)',
].map(name=>'crest_commands.'+name);

// The outer installation checks all 176 identities and the exact 2,100
// routine/ACL digest. Keep the narrower guards on the inherited trigger
// bodies, role attributes and physical constraints from the held proof.
export async function incoming177Fragment() {
  const {sql,sha256}=await assembleUnclassifiedInflowReturnLifecycle();
  assert.equal(sha256,'35312f9d787a8642ac1d1c1aff146654654c5d75e7a38298ac1855da7ee64a9b');
  const start=sql.indexOf(' IF (SELECT count(*) FROM supabase_migrations');
  const end=sql.indexOf(' FOR pin IN SELECT');
  assert(start>0 && end>start && sql.slice(start,end).includes('observed_count<>2079'));
  const grant='RESET ROLE;\nSET LOCAL ROLE crest_finance_account_owner;\nGRANT EXECUTE ON FUNCTION\n  '+
      incoming177Commands.join(',\n  ')+'\n  TO crest_finance_preview;\nRESET ROLE;\n';
  return sql.slice(0,start)+sql.slice(end)+'\n'+grant;
}
