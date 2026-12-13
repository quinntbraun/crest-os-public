import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {unclassifiedResolutionCommands,parseUnclassifiedResolutionReference} from '../../src/bookkeeping/unclassified-resolution-reference.ts';
import {retireUnclassifiedResolutionReference} from '../../src/bookkeeping/unclassified-resolution-reference-command.ts';
import {parseCapitalRecognitionReference} from '../../src/bookkeeping/capital-recognition-reference.ts';
import {retireCapitalRecognitionReference} from '../../src/bookkeeping/capital-recognition-reference-command.ts';

export async function populateResolutionReference176Attempts({admin,finance,owner}){
 assert.equal(process.env.CREST_ENV,'test');const retained=[];
 for(const [family,commandType]of Object.entries(unclassifiedResolutionCommands)){
  const row=(await admin.query("SELECT result->'body' AS body FROM crest_private.operations WHERE business_id=$1 AND actor_id=$2 AND command_type=$3 AND state='committed' ORDER BY id LIMIT 1",[owner.business,owner.auth()[2],commandType])).rows[0];assert(row?.body?.itemId);
  const original=parseUnclassifiedResolutionReference({schemaVersion:1,businessId:owner.business,commandType,reference:{operationId:randomUUID(),recoveryEpoch:owner.epoch,itemId:row.body.itemId,resolutionId:randomUUID()}},owner.business);
  await finance.query('BEGIN');try{
   const result=await retireUnclassifiedResolutionReference(async(sql,args)=>(await finance.query(sql,args)).rows[0].result,owner.auth(),owner.business,owner.epoch,original,'Synthetic owner closes a confirmed absent '+family+' attempt before backup');assert.equal(result.state,'retired');await finance.query('COMMIT');retained.push(original);
  }catch(error){await finance.query('ROLLBACK');throw error;}
 }
 assert.equal(retained.length,6);
 const body=(await admin.query("SELECT result->'body' AS body FROM crest_private.operations WHERE business_id=$1 AND actor_id=$2 AND command_type='finance.capital.recognize' AND state='committed' ORDER BY id LIMIT 1",[owner.business,owner.auth()[2]])).rows[0]?.body;assert(body?.originId);
 const original=parseCapitalRecognitionReference({schemaVersion:1,businessId:owner.business,commandType:'finance.capital.recognize',reference:{operationId:randomUUID(),recoveryEpoch:owner.epoch,originId:body.originId,recognitionId:randomUUID()}},owner.business);
 await finance.query('BEGIN');try{
  const result=await retireCapitalRecognitionReference(async(sql,args)=>(await finance.query(sql,args)).rows[0].result,owner.auth(),owner.business,owner.epoch,original,'Synthetic owner closes a confirmed absent recognition attempt before backup');assert.equal(result.state,'retired');await finance.query('COMMIT');retained.push(original);
 }catch(error){await finance.query('ROLLBACK');throw error;}
 assert.equal(retained.length,7);return retained;
}
