import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {unclassified173RoutineIdentitySql} from './unclassified173-predecessor.mjs';

const root=new URL('../',import.meta.url),hash=value=>createHash('sha256').update(value).digest('hex');
const literal=value=>"'"+value.replaceAll("'","''")+"'";
function once(source,before,after){assert.equal(source.split(before).length,2,'INFLOW_EXACT_TRANSFORM_REQUIRED');return source.replace(before,after);}
const incoming=source=>source.replaceAll('unclassified_outflow','unclassified_inflow').replaceAll('UNCLASSIFIED_OUTFLOW','UNCLASSIFIED_INFLOW').replaceAll("'outflow'","'inflow'").replaceAll("'P33'","'P35'");

// A held extension only. Existing fragments and registered migrations stay intact.
export async function assembleUnclassifiedInflow(){
 const bytes=await readFile(new URL('planning/proposals/unclassified_outflow_posting.sql',root));
 assert.equal(hash(bytes),'bd3f5adc637b2eb154e8d39b3ca630223b99cfdb5024882a3e9a2d921daf4c96');
 const original=bytes.toString('utf8'),baseline=JSON.parse(await readFile(new URL('planning/UNCLASSIFIED_INFLOW_PREDECESSOR.json',root),'utf8'));
 assert.equal(baseline.profile,'crest.unclassified-inflow-held-predecessor.v1');assert.equal(baseline.historyCount,173);assert.equal(baseline.routineIdentity.routine_count,2079);assert.match(baseline.routineIdentity.sha256,/^[a-f0-9]{64}$/);
 assert.equal(baseline.comparisonSearchPath,'pg_catalog');assert.equal(baseline.comparisonRoutineIdentity.routine_count,2079);assert.match(baseline.comparisonRoutineIdentity.sha256,/^[a-f0-9]{64}$/);
 function definition(name,tag){const start=original.indexOf('CREATE FUNCTION '+name+'(');assert(start>=0);const first=original.indexOf(tag,start),end=original.indexOf(tag+';',first+tag.length);assert(first>start&&end>first);return original.slice(start,end+tag.length+1);}
 let valid=incoming(definition('crest_private.valid_unclassified_outflow_request','$valid$'));
 valid=once(valid,"body->'reference'->'fundingOriginId'='null'::jsonb","crest_private.unclassified_uuid(body->'reference'->'fundingOriginId') AND body->'reference'->>'fundingOriginId' NOT IN(body->'reference'->>'operationId',body->'reference'->>'recoveryEpoch',body->'reference'->>'itemId')");
 valid=once(valid,"body->'externalEvidence'->>'signedCents'='-'||(body->>'cents')","body->'externalEvidence'->>'signedCents'=body->>'cents'");
 let receipt=incoming(definition('crest_private.unclassified_outflow_receipt','$receipt$'));
 receipt=once(receipt,"'itemId',item.id,","'itemId',item.id,'fundingOriginId',item.funding_origin_id,");
 let verify=incoming(definition('crest_private.verify_unclassified_outflow','$proof$'));
 verify=once(verify,"('inflow','USD',NULL::uuid)","('inflow','USD',(body->'reference'->>'fundingOriginId')::uuid)");
 verify=verify.replaceAll('-i.cents','i.cents');
 verify=once(verify,"'unclassified_inflow_clearing'::text,i.cents,0::bigint","'unclassified_inflow_clearing'::text,0::bigint,i.cents");
 verify=once(verify,"'unclassified_inflow_money',0,i.cents","'unclassified_inflow_money',i.cents,0");
 const originProof=`
 IF NOT EXISTS(SELECT FROM crest.funding_origins f WHERE(f.business_id,f.id,f.cents,f.currency)=(business,i.funding_origin_id,i.cents,'USD') AND f.payment_id IS NULL AND f.customer_id IS NULL AND f.opening_root_id IS NULL AND f.opening_cutover_id IS NULL)
 OR(SELECT count(*) FROM crest.funding_partitions p WHERE(p.business_id,p.origin_id)=(business,i.funding_origin_id))<>1
 OR NOT EXISTS(SELECT FROM crest.funding_partitions p WHERE(p.business_id,p.origin_id,p.position,p.first_cent,p.last_cent)=(business,i.funding_origin_id,1,1,i.cents))
 OR EXISTS(SELECT FROM crest.customer_fund_lots l WHERE(l.business_id,l.origin_id)=(business,i.funding_origin_id))
 OR EXISTS(SELECT FROM crest.allocation_events a JOIN crest.funding_partitions p ON(p.business_id,p.id)=(a.business_id,a.partition_id) WHERE(p.business_id,p.origin_id)=(business,i.funding_origin_id))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_ORIGIN_REQUIRED';END IF;
`;
 const identityStart=verify.indexOf(' SELECT coalesce(jsonb_agg('),identityEnd=verify.indexOf('\n fresh:=',identityStart);
 assert(identityStart>0&&identityEnd>identityStart);const priorIdentityExpression=verify.slice(identityStart,identityEnd);
 assert(priorIdentityExpression.includes('prior_evidence')&&priorIdentityExpression.includes('pg.commit_sequence<g.commit_sequence'));
 // Reuse the current collector, including zero-net provider settlements.
 verify=once(verify,priorIdentityExpression,originProof+' identities:=crest_private.unclassified_prior_economic_identities(business,g.commit_sequence);');
 let record=incoming(definition('crest_commands.record_fictional_unclassified_outflow','$record$'));
 record=once(record,"-(body->>'cents')::bigint","(body->>'cents')::bigint");
 record=once(record,'evidence,event,movement,NULL,body',"evidence,event,movement,(body->'reference'->>'fundingOriginId')::uuid,body");
 record=record.replaceAll('-i.cents','i.cents');
 record=once(record,"'unclassified_inflow_clearing',i.cents,0,i.clearing_mapping_id","'unclassified_inflow_clearing',0,i.cents,i.clearing_mapping_id");
 record=once(record,"'unclassified_inflow_money',0,i.cents,movement","'unclassified_inflow_money',i.cents,0,movement");
 record=once(record,' INSERT INTO crest.atomic_finance_groups',` INSERT INTO crest.funding_origins(id,business_id,payment_id,customer_id,cents,currency) VALUES(i.funding_origin_id,business,NULL,NULL,i.cents,'USD');
 INSERT INTO crest.funding_partitions(business_id,origin_id,position,first_cent,last_cent) VALUES(business,i.funding_origin_id,1,1,i.cents);
 INSERT INTO crest.atomic_finance_groups`);
 let lookup=incoming(definition('crest_commands.lookup_fictional_unclassified_outflow_original','$lookup$'));
 lookup=once(lookup,'original_epoch uuid,item uuid)','original_epoch uuid,item uuid,origin uuid)');
 lookup=once(lookup,'OR item IS NULL THEN','OR item IS NULL OR origin IS NULL THEN');
 lookup=once(lookup,"IF i.id IS NULL OR saved.command_type","IF i.id IS NULL OR i.funding_origin_id IS DISTINCT FROM origin OR saved.command_type");
 const missing="IF NOT FOUND THEN RETURN jsonb_build_object('state',CASE WHEN original_epoch=review_epoch THEN 'absent' ELSE 'review_required' END);END IF;";
 lookup=once(lookup,missing,missing+`
 IF saved.command_type='finance.unclassified_inflow.retire' THEN
  IF saved.result IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'state','retired','businessId',business,'operationId',operation,'originalEpoch',original_epoch,'reviewEpoch',saved.recovery_epoch,'itemId',item,'fundingOriginId',origin,'auditEventId',(saved.result->>'auditEventId')::uuid) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
  RETURN jsonb_build_object('state','retired','receipt',saved.result);
 END IF;
`);
 const retireBytes=await readFile(new URL('planning/proposals/unclassified_outflow_retirement.sql',root));
 assert.equal(hash(retireBytes),'49479833429e0295e0ff5d4f8352a7413dddd78a2e2436ecae4a05507fdd63b6');
 let retirement=incoming(retireBytes.toString('utf8'));
 const lookupStart=retirement.indexOf('DO $lookup$'),lookupEnd=retirement.indexOf('END $lookup$;',lookupStart);assert(lookupStart>=0&&lookupEnd>lookupStart);
 retirement=retirement.slice(0,lookupStart)+retirement.slice(lookupEnd+'END $lookup$;'.length);
 retirement=once(retirement,'original_epoch uuid,item uuid,reason text)','original_epoch uuid,item uuid,origin uuid,reason text)');
 retirement=once(retirement,'OR item IS NULL OR operation=original_epoch','OR item IS NULL OR origin IS NULL OR origin IN(operation,original_epoch,item) OR operation=original_epoch');
 retirement=retirement.replaceAll("'itemId',item,'auditEventId'","'itemId',item,'fundingOriginId',origin,'auditEventId'");
 retirement=once(retirement,'$9,$10,$11,$12);','$9,$10,$11,$12,$13);');
 retirement=once(retirement,'uuid,uuid,uuid,uuid,uuid,text) FROM PUBLIC;','uuid,uuid,uuid,uuid,uuid,uuid,text) FROM PUBLIC;');
 retirement=once(retirement,"OR decision->>'originalEpoch' IS NULL","OR decision->>'fundingOriginId' IS NULL OR decision->>'originalEpoch' IS NULL");
 retirement=once(retirement,"'itemId',(decision->>'itemId')::uuid,'auditEventId'","'itemId',(decision->>'itemId')::uuid,'fundingOriginId',(decision->>'fundingOriginId')::uuid,'auditEventId'");
 const guard=`RESET ROLE;
 SET LOCAL search_path=pg_catalog;
 DO $inflow_predecessor$ DECLARE observed_count integer;observed_hash text;pin jsonb;routine_row pg_proc;BEGIN
 IF (SELECT count(*) FROM pg_roles WHERE rolname IN('crest_schema_owner','crest_finance_integrity_owner','crest_finance_account_owner') AND NOT rolsuper AND NOT rolbypassrls AND NOT rolcanlogin AND NOT rolcreatedb AND NOT rolcreaterole AND NOT rolreplication)<>3 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_INFLOW_ROLES_REQUIRED';END IF;
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>173 OR
 (SELECT encode(sha256(convert_to(jsonb_agg(jsonb_build_object('version',version,'name',name) ORDER BY version)::text,'UTF8')),'hex') FROM supabase_migrations.schema_migrations)<>${literal(baseline.historySha256)}
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_INFLOW_HISTORY_REQUIRED';END IF;
 SELECT routine_count,sha256 INTO observed_count,observed_hash FROM (${unclassified173RoutineIdentitySql}) observed;
 IF observed_count<>2079 OR observed_hash<>${literal(baseline.comparisonRoutineIdentity.sha256)} THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_INFLOW_ROUTINES_REQUIRED';END IF;
 FOR pin IN SELECT value FROM jsonb_array_elements(${literal(JSON.stringify(baseline.routines))}::jsonb) LOOP
 SELECT * INTO STRICT routine_row FROM pg_proc WHERE oid=to_regprocedure(pin->>'signature');
 IF routine_row.proowner<>(pin->>'owner')::regrole OR routine_row.prosecdef<>(pin->>'definer')::boolean OR encode(sha256(convert_to(routine_row.prosrc,'UTF8')),'hex')<>pin->>'bodySha256' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_INFLOW_TARGET_REQUIRED';END IF;
 END LOOP;
 FOR pin IN SELECT value FROM jsonb_array_elements(${literal(JSON.stringify(baseline.constraints))}::jsonb) LOOP
 IF (SELECT encode(sha256(convert_to(pg_get_constraintdef(oid,false),'UTF8')),'hex') FROM pg_constraint WHERE conrelid=(pin->>'source')::regclass AND conname=pin->>'name') IS DISTINCT FROM pin->>'definitionSha256' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_INFLOW_CONSTRAINT_REQUIRED';END IF;
 END LOOP;
 END $inflow_predecessor$;
`;
 const support=await readFile(new URL('planning/proposals/unclassified_inflow_support.sql',root),'utf8');
 const privateFunctions=`RESET ROLE;GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;SET LOCAL ROLE crest_finance_account_owner;
${valid}
REVOKE ALL ON FUNCTION crest_private.valid_unclassified_inflow_request(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.valid_unclassified_inflow_request(jsonb) TO crest_finance_integrity_owner;
RESET ROLE;REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;SET LOCAL ROLE crest_finance_integrity_owner;
${receipt}
${verify}
REVOKE ALL ON FUNCTION crest_private.unclassified_inflow_receipt(crest.unclassified_money_items),crest_private.verify_unclassified_inflow(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.unclassified_inflow_receipt(crest.unclassified_money_items) TO crest_finance_account_owner;
RESET ROLE;REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
`;
 const commands=`RESET ROLE;GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;SET LOCAL ROLE crest_finance_account_owner;
${record}
${lookup}
REVOKE ALL ON FUNCTION crest_commands.record_fictional_unclassified_inflow(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb),crest_commands.lookup_fictional_unclassified_inflow_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid) FROM PUBLIC;
RESET ROLE;REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
`;
 const sql=guard+privateFunctions+support+commands+retirement;
 return Object.freeze({sql,sha256:hash(sql),originalPostingSha256:hash(bytes),registered:false,normalRuntimeAdmission:false,productionActivation:false,completeBackup:false});
}
