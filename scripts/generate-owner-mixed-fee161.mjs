import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const sha=v=>createHash('sha256').update(v).digest('hex');
const core=(await readFile('planning/proposals/owner_custody_fee161_custody_only.sql','utf8')).replaceAll('\r\n','\n');
if(sha(core)!=='6e630a80b7d02fae5e9ee0c1ef2cefb0497cfaaa558a266509be580727c12789')throw Error('Frozen custody fee core drift');
function routine(name,tag){const start=core.indexOf('FUNCTION '+name+'('),end=core.indexOf('END $'+tag+'$;',start);if(start<0||end<0)throw Error(name);return 'CREATE '+core.slice(start,end+('END $'+tag+'$;').length);}
function replace(text,from,to){if(!text.includes(from))throw Error('Missing mixed fee baseline: '+from.slice(0,80));return text.replace(from,to);}
const renamed=text=>text.replaceAll('owner_custody_fee','owner_mixed_fee').replaceAll('owner_custody_money_account_fee','owner_mixed_money_account_fee').replaceAll('finance.owner.custody_fee','finance.owner.mixed_fee');
let record=renamed(routine('crest_commands.record_fictional_owner_custody_fee','record'));
record=replace(record,'selected_slices jsonb;','selected_slices jsonb;personal_funding jsonb;custody_cents bigint;personal_cents bigint;funding_id uuid;origin_id uuid;owner_mapping crest.account_mapping_versions;');
record=replace(record,'BEGIN\n selected_slices:=',"BEGIN\n personal_funding:=crest_private.owner_mixed_fee_personal(body->'personalFunding');\n personal_cents:=(personal_funding->>'cents')::bigint;\n selected_slices:=");
record=record.replaceAll("'reason','selectedSlices']","'reason','selectedSlices','personalFunding']");
record=replace(record,' IF(SELECT sum((part->>\'cents\')::numeric) FROM jsonb_array_elements(selected_slices) part)<>cents'," SELECT coalesce(sum((part->>'cents')::numeric),0)::bigint INTO custody_cents FROM jsonb_array_elements(selected_slices) part;\n SELECT * INTO owner_mapping FROM crest.account_mapping_versions WHERE business_id=business AND id=crest_private.owner_funding_mapping(business,CASE WHEN personal_funding->>'kind'='contribution' THEN 'owner_contribution' ELSE 'due_owner' END,on_date);\n IF owner_mapping.id IS NULL OR owner_mapping.id IS DISTINCT FROM(personal_funding->>'mappingId')::uuid OR owner_mapping.account_id IN(v.account_id,m.account_id) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_PERSONAL_FUNDING_MAPPING_REQUIRED';END IF;\n IF custody_cents::numeric+personal_cents::numeric<>cents");
record=replace(record,' INSERT INTO crest.owner_custody_movements(',` INSERT INTO crest.owner_funding_splits(business_id,event_id,money_account_fee_id,owner_actor_id,custody_cents,personal_cents,personal_kind,mapping_id,account_id,evidence,reason)
 VALUES(business,event_id,f.id,v.owner_actor_id,custody_cents,personal_cents,personal_funding->>'kind',owner_mapping.id,owner_mapping.account_id,personal_funding->'evidence',personal_funding->>'reason') RETURNING id INTO funding_id;
 IF personal_funding->>'kind'='contribution' THEN
 INSERT INTO crest.owner_contribution_lots(business_id,event_id,owner_actor_id,account_id,cents,source_funding_split_id) VALUES(business,event_id,v.owner_actor_id,owner_mapping.account_id,personal_cents,funding_id) RETURNING id INTO origin_id;
 ELSE
 INSERT INTO crest.owner_obligations(business_id,event_id,owner_actor_id,account_id,cents,source_funding_split_id) VALUES(business,event_id,v.owner_actor_id,owner_mapping.account_id,personal_cents,funding_id) RETURNING id INTO origin_id;
 END IF;
 IF custody_cents>0 THEN
 INSERT INTO crest.owner_custody_movements(`);
record=replace(record,"'decrease','fee','external',cents,evidence)","'decrease','fee','external',custody_cents,evidence)");
record=replace(record,"'money_account_fee_custody',0,cents,movement,f.id);","'money_account_fee_custody',0,custody_cents,movement,f.id);\n END IF;\n INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,money_account_fee_id) VALUES(business,journal,owner_mapping.account_id,'money_account_fee_personal',0,personal_cents,owner_mapping.id,f.id);");
record=record.replace('result_schema_version=2,result=receipt','result_schema_version=3,result=receipt');
const verifiers=[];
for(const tag of ['verify','history']){
 const old='verify_owner_custody_money_account_fee'+(tag==='history'?'_history':''),name='verify_owner_mixed_money_account_fee'+(tag==='history'?'_history':'');
 let text=renamed(routine('crest_private.'+old,tag));
 text=replace(text,'body jsonb;receipt jsonb;','body jsonb;receipt jsonb;funding crest.owner_funding_splits;');
 text=replace(text,' body:=crest_private.owner_mixed_fee_body(f);'," SELECT * INTO STRICT funding FROM crest.owner_funding_splits WHERE(business_id,event_id,money_account_fee_id)=(business,event,f.id);\n body:=crest_private.owner_mixed_fee_body(f);");
 text=text.replace('o.result_schema_version<>2','o.result_schema_version<>3');
 text=replace(text,' OR movement IS NULL OR(SELECT count(*) FROM crest.owner_custody_movements WHERE(business_id,event_id)=(business,event))<>1'," OR(funding.custody_cents=0 AND movement IS NOT NULL) OR(funding.custody_cents>0 AND movement IS NULL) OR(SELECT count(*) FROM crest.owner_custody_movements WHERE(business_id,event_id)=(business,event))<>CASE WHEN funding.custody_cents>0 THEN 1 ELSE 0 END");
 text=replace(text,' OR NOT EXISTS(SELECT FROM crest.owner_custody_movements cm', ' OR(funding.custody_cents>0 AND NOT EXISTS(SELECT FROM crest.owner_custody_movements cm');
 text=replace(text,"x.id,f.cents,'fee','external','decrease'))","x.id,funding.custody_cents,'fee','external','decrease')))");
 text=replace(text,"WHERE(cs.business_id,cs.movement_id)=(business,movement))<>f.cents","WHERE(cs.business_id,cs.movement_id)=(business,movement))<>funding.custody_cents");
 const mapping=tag==='verify'?"funding.mapping_id IS DISTINCT FROM crest_private.owner_funding_mapping(business,CASE WHEN funding.personal_kind='contribution' THEN 'owner_contribution' ELSE 'due_owner' END,f.actual_on)":`NOT EXISTS(SELECT FROM crest.account_mapping_versions fm JOIN crest.accounts fa ON(fa.business_id,fa.id)=(fm.business_id,fm.account_id)
 WHERE(fm.business_id,fm.id,fm.account_id)=(business,funding.mapping_id,funding.account_id) AND fm.purpose=CASE WHEN funding.personal_kind='contribution' THEN 'owner_contribution' ELSE 'due_owner' END AND fm.effective_from<=f.actual_on
 AND fm.id=(SELECT dated.id FROM crest.account_mapping_versions dated WHERE dated.business_id=business AND dated.purpose=fm.purpose AND dated.effective_from<=f.actual_on ORDER BY dated.effective_from DESC LIMIT 1)
 AND crest_private.fixed_finance_mapping_matches(fm.purpose,fa))`;
 text=replace(text," OR journal IS NULL",` OR funding.posted_expense_id IS NOT NULL OR funding.dedicated_cents<>0 OR funding.custody_cents::numeric+funding.personal_cents::numeric<>f.cents
 OR funding.owner_actor_id IS DISTINCT FROM v.owner_actor_id OR funding.account_id IN(v.account_id,m.account_id) OR ${mapping}
 OR NOT EXISTS(SELECT FROM crest.account_mapping_versions fm WHERE(fm.business_id,fm.id,fm.account_id)=(business,funding.mapping_id,funding.account_id))
 OR(SELECT count(*) FROM crest.owner_contribution_lots WHERE business_id=business AND event_id=event)<>CASE WHEN funding.personal_kind='contribution' THEN 1 ELSE 0 END
 OR(SELECT count(*) FROM crest.owner_obligations WHERE business_id=business AND event_id=event)<>CASE WHEN funding.personal_kind='reimbursement_due' THEN 1 ELSE 0 END
 OR(funding.personal_kind='contribution' AND NOT EXISTS(SELECT FROM crest.owner_contribution_lots l WHERE(l.business_id,l.event_id,l.owner_actor_id,l.account_id,l.cents,l.source_funding_split_id)=(business,event,funding.owner_actor_id,funding.account_id,funding.personal_cents,funding.id)))
 OR(funding.personal_kind='reimbursement_due' AND NOT EXISTS(SELECT FROM crest.owner_obligations l WHERE(l.business_id,l.event_id,l.owner_actor_id,l.account_id,l.cents,l.source_funding_split_id)=(business,event,funding.owner_actor_id,funding.account_id,funding.personal_cents,funding.id)))
 OR journal IS NULL`);
 text=replace(text,"0::bigint,f.cents,NULL::uuid,movement,f.id\n UNION ALL SELECT m.account_id", "0::bigint,funding.custody_cents,NULL::uuid,movement,f.id WHERE funding.custody_cents>0\n UNION ALL SELECT funding.account_id,'money_account_fee_personal',0,funding.personal_cents,funding.mapping_id,NULL,f.id\n UNION ALL SELECT m.account_id");
 // Parenthesize SQL CASE expressions in a PL/pgSQL IF condition so its THEN
 // tokens cannot terminate the enclosing condition during compilation.
 text=text.replaceAll(/<>CASE WHEN ([^\n]*?) THEN 1 ELSE 0 END/g,'<>(CASE WHEN $1 THEN 1 ELSE 0 END)');
 verifiers.push(text+'\nREVOKE ALL ON FUNCTION crest_private.'+name+'(uuid,uuid) FROM PUBLIC;');
}
const ownerSource=(await readFile('supabase/migrations/20270517185000_owner_actual_capital_return.sql','utf8')).replaceAll('\r\n','\n');
const oldRow=/CREATE OR REPLACE FUNCTION crest_private[.]verify_owner_funding_row\(\)[\s\S]*?AS \$function\$([\s\S]*?)\$function\$\s*;/.exec(ownerSource)?.[1];if(!oldRow)throw Error('Missing funding row baseline');
const rowPin=sha(oldRow);
let lookup=renamed(routine('crest_commands.lookup_fictional_owner_custody_fee_original','lookup'));
let retire=renamed(routine('crest_commands.retire_fictional_owner_custody_fee_original','retire'));
let retirement=renamed(routine('crest_private.check_owner_custody_fee_retirement','proof'));
retire=replace(retire,"(f.id=fee OR f.fee_component_id=component)) THEN RETURN", "(f.id=fee OR f.fee_component_id=component)) OR EXISTS(SELECT FROM crest.fee_components c WHERE c.business_id=business AND c.id=component AND c.operation_id<>operation) THEN RETURN");
retirement=replace(retirement,"OR EXISTS(SELECT FROM crest.fee_components c WHERE(c.business_id,c.operation_id)=(saved.business_id,saved.operation_id))", "OR EXISTS(SELECT FROM crest.fee_components c WHERE c.business_id=saved.business_id AND(c.operation_id=saved.operation_id OR c.id=(decision->>'componentId')::uuid))");
const header=await readFile('planning/proposals/owner_mixed_fee161_header.sql','utf8');
const footer=(await readFile('planning/proposals/owner_mixed_fee161_dispatch.sql','utf8')).replace('__FUNDING_ROW_PIN__',rowPin);
const recordSig='(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)',lookupSig='(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid)',retireSig='(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text)';
const payload=renamed(core.slice(0,core.indexOf('-- Unregistered161')))+header+'\n'+verifiers.join('\n\n')+'\n'+retirement+`
REVOKE ALL ON FUNCTION crest_private.check_owner_mixed_fee_retirement() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_owner_mixed_fee_retirement() TO crest_schema_owner;
RESET ROLE;SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER owner_mixed_fee_retirement_verify AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type='finance.owner.mixed_fee.retire' AND NEW.state='committed') EXECUTE FUNCTION crest_private.check_owner_mixed_fee_retirement();
RESET ROLE;GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;SET LOCAL ROLE crest_finance_account_owner;
`+record+'\nREVOKE ALL ON FUNCTION crest_commands.record_fictional_owner_mixed_fee'+recordSig+' FROM PUBLIC;\n'+lookup+'\nREVOKE ALL ON FUNCTION crest_commands.lookup_fictional_owner_mixed_fee_original'+lookupSig+' FROM PUBLIC;\n'+retire+'\nREVOKE ALL ON FUNCTION crest_commands.retire_fictional_owner_mixed_fee_original'+retireSig+' FROM PUBLIC;\nRESET ROLE;REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;\n'+footer;
await writeFile('planning/proposals/owner_mixed_fee161.sql',payload);
await writeFile('planning/OWNER_MIXED_FEE161_BASELINES.json',JSON.stringify({schemaVersion:1,registered:false,baseSourceSchemaVersion:160,custodyOnlyCoreSha256:sha(core),proposalSha256:sha(payload),fundingRowPin:rowPin,sourceAdoption:false,productionActivation:false},null,2)+'\n');
// A separately closed vocabulary19 reader retains the new typed fee reference.
// It is not yet composed into the admitted proposal or granted to export roles.
const previous=(await readFile('supabase/migrations/20270520185000_owner_external_matching_corrections.sql','utf8')).replaceAll('\r\n','\n');
const pageStart=previous.indexOf('CREATE FUNCTION crest_commands.business_source_page_v18('),pageEnd=previous.indexOf('END $source$;',pageStart);
if(pageStart<0||pageEnd<0)throw Error('Missing reviewed source reader');
let page=previous.slice(pageStart,pageEnd+'END $source$;'.length).replaceAll('business_source_page_v18','business_source_page_v19').replaceAll('business_source_dictionary_v18','business_source_dictionary_v19').replaceAll('owner-external-match-correction-sources-v1','owner-mixed-fee-sources-v1');
page=replace(page,"ARRAY['crest.owner_external_match_actions'","ARRAY['crest.owner_funding_splits','crest.owner_external_match_actions'");
const sourceSql=`RESET ROLE;GRANT CREATE ON SCHEMA crest_commands TO crest_business_source_owner;SET LOCAL ROLE crest_schema_owner;
GRANT SELECT(money_account_fee_id) ON crest.owner_funding_splits TO crest_business_source_owner;
CREATE FUNCTION crest_private.business_source_dictionary_v19() RETURNS TABLE(source_name text,fields text[],business_column text)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $dictionary$
 SELECT source_name,CASE WHEN source_name='crest.owner_funding_splits' THEN fields||ARRAY['money_account_fee_id'] ELSE fields END,business_column FROM crest_private.business_source_dictionary_v18()
$dictionary$;
REVOKE ALL ON FUNCTION crest_private.business_source_dictionary_v19() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.business_source_dictionary_v19() TO crest_business_source_owner;
`+page+`
RESET ROLE;ALTER FUNCTION crest_commands.business_source_page_v19(uuid,text,text,text[],integer) OWNER TO crest_business_source_owner;
REVOKE ALL ON FUNCTION crest_commands.business_source_page_v19(uuid,text,text,text[],integer) FROM PUBLIC;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_business_source_owner;
`;
await writeFile('planning/proposals/owner_mixed_fee161_sources.sql',sourceSql);
await writeFile('planning/OWNER_MIXED_FEE161_SOURCE_BASELINES.json',JSON.stringify({schemaVersion:1,registered:false,postingProposalSha256:sha(payload),sourceProposalSha256:sha(sourceSql),vocabularyVersion:19,sourceCount:214,fullOwnerSourceConsistencyPending:true,normalRecoveryAdmission:false,productionActivation:false},null,2)+'\n');
const matching159=(await readFile('supabase/migrations/20270519185000_owner_external_matching.sql','utf8')).replaceAll('\r\n','\n');
function functionBody(source,name,tag){const start=source.indexOf('FUNCTION crest_private.'+name+'('),bodyStart=source.indexOf('AS $'+tag+'$',start),end=source.indexOf('$'+tag+'$;',bodyStart+tag.length+5);if(start<0||bodyStart<0||end<0)throw Error(name+' baseline');return source.slice(bodyStart+('AS $'+tag+'$').length,end);}
const componentBody=functionBody(matching159,'owner_external_match_component','component'),workspaceBody=functionBody(previous,'owner_external_match_workspace_data','workspace');
const directoryBody=functionBody(ownerSource,'owner_money_directory_v2','directory');
const matchingSql=(await readFile('planning/proposals/owner_mixed_fee161_matching_template.sql','utf8')).replace('__COMPONENT_PIN__',sha(componentBody)).replace('__WORKSPACE_PIN__',sha(workspaceBody)).replace('__DIRECTORY_PIN__',sha(directoryBody));
await writeFile('planning/proposals/owner_mixed_fee161_matching.sql',matchingSql);
await writeFile('planning/OWNER_MIXED_FEE161_MATCHING_BASELINES.json',JSON.stringify({schemaVersion:1,registered:false,postingProposalSha256:sha(payload),matchingProposalSha256:sha(matchingSql),pins:{component:sha(componentBody),workspace:sha(workspaceBody),directory:sha(directoryBody)},normalRecoveryAdmission:false,productionActivation:false},null,2)+'\n');
const recoveryParts=[{file:'planning/proposals/owner_custody_fee161_custody_only.sql',sha256:sha(core)},{file:'planning/proposals/owner_mixed_fee161.sql',sha256:sha(payload)},{file:'planning/proposals/owner_mixed_fee161_matching.sql',sha256:sha(matchingSql)},{file:'planning/proposals/owner_mixed_fee161_sources.sql',sha256:sha(sourceSql)}];
await writeFile('planning/OWNER_MIXED_FEE161_RECOVERY_BASELINES.json',JSON.stringify({schemaVersion:1,registered:false,baseSourceSchemaVersion:160,parts:recoveryParts,candidateSha256:sha(JSON.stringify(recoveryParts)),productionActivation:false},null,2)+'\n');
