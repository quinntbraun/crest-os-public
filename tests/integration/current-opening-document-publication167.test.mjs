import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdir,writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {withRegistered166OwnerHttp} from '../support/owner-external-match-http-scenario159.mjs';
test('registered167 owner publishes and privately reopens all four original formats through real mTLS workers',{timeout:300000},async()=>withRegistered166OwnerHttp(async context=>{
 const directory='.local/current-document-publication167-'+randomUUID();await mkdir(directory);let stage='upgrade';
 try{
  const {sandbox,target,admin,owner}=context;assert.equal((await sandbox.apply(target,await sandbox.prefix(167))).history.length,167);
  const ledger=async()=>(await admin.query("SELECT encode(sha256(convert_to(jsonb_build_array((SELECT jsonb_agg(to_jsonb(r) ORDER BY r.id) FROM crest.journal_lines r WHERE r.business_id=$1),(SELECT jsonb_agg(to_jsonb(r) ORDER BY r.id) FROM crest.financial_events r WHERE r.business_id=$1))::text,'UTF8')),'hex') AS digest",[owner.business])).rows[0].digest,before=await ledger();
  stage='publication';const proof=await context.reviewCurrentDocumentPublication({directory,imageId:process.env.CREST_IMAGE_ID});
  stage='conservation';assert.equal(await ledger(),before);const counts=(await admin.query('SELECT (SELECT count(*)::int FROM crest.opening_document_intents WHERE business_id=$1) AS intents,(SELECT count(*)::int FROM crest.opening_document_originals WHERE business_id=$1) AS originals',[owner.business])).rows[0];assert.deepEqual(counts,{intents:5,originals:4});
  const result={...proof,ledgerUnchanged:true,counts,ownerDatabaseApplied:false};await writeFile(directory+'/result.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({directory,passed:true}));return {directory,proof:result};
 }catch{await writeFile(directory+'/failure.json',JSON.stringify({stage,rawOutputRetained:false},null,2)+'\n');throw Error('CURRENT_DOCUMENT_PUBLICATION167_REVIEW_REQUIRED');}
}));
