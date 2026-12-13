import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const hash=value=>createHash('sha256').update(value).digest('hex'),file='20270511185000_owner_money_workspace.sql',registry=JSON.parse(await readFile('supabase/migration-checksums.json','utf8')),bytes=await readFile('supabase/migrations/'+file);
if(registry.migrations.find(row=>row.file===file)?.sha256!==hash(bytes))throw Error('Exact registered owner workspace source required');
const source=bytes.toString(),mapping=/CREATE FUNCTION crest_private\.owner_contribution_original_mapping\([\s\S]*?AS \$mapping\$([\s\S]*?)\$mapping\$;/.exec(source),directory=/CREATE FUNCTION crest_private\.owner_money_directory\([\s\S]*?AS \$directory\$([\s\S]*?)END \$directory\$;/.exec(source),reader=/CREATE FUNCTION crest_commands\.read_fictional_owner_money_directory\([\s\S]*?END \$read\$;/.exec(source);
if(!mapping||!directory||!reader)throw Error('Exact owner mapping and directory definitions required');
const history=/CREATE FUNCTION crest_private\.owner_money_history\([\s\S]*?AS \$history\$([\s\S]*?)END \$history\$;/.exec(source),historyReader=/CREATE FUNCTION crest_commands\.read_fictional_owner_money_history\([\s\S]*?END \$read\$;/.exec(source);if(!history||!historyReader)throw Error('Exact owner history definitions required');
function replace(text,a,b){if(text.split(a).length!==2)throw Error('Exact workspace anchor required: '+a);return text.replace(a,b);}
let mapped=mapping[0].replace('CREATE FUNCTION','CREATE OR REPLACE FUNCTION');
mapped=replace(mapped,'ELSE c.contribution_mapping_id END','WHEN l.source_actual_return_id IS NOT NULL THEN actual.contribution_mapping_id ELSE c.contribution_mapping_id END');
mapped=replace(mapped,' WHERE(l.business_id,l.id)', ' LEFT JOIN crest.owner_actual_capital_returns actual ON(actual.business_id,actual.id)=(l.business_id,l.source_actual_return_id)\n WHERE(l.business_id,l.id)');
mapped=replace(mapped,'l.event_id,c.id)));',"l.event_id,c.id))\n OR(actual.contribution_lot_id,actual.owner_actor_id,actual.contribution_account_id,actual.cents)=(l.id,l.owner_actor_id,l.account_id,l.cents) AND l.source_funding_split_id IS NULL AND l.source_correction_id IS NULL AND EXISTS(SELECT FROM crest.financial_events e WHERE(e.business_id,e.id,e.owner_actual_capital_return_id,e.template,e.template_version)=(l.business_id,l.event_id,actual.id,'P21'::text,5)));" );
let listed=directory[0].replaceAll('owner_money_directory(','owner_money_directory_v2(');
listed=replace(listed,"CASE WHEN c.source_correction_id IS NULL THEN 'owner_paid_expense'", "CASE WHEN c.source_actual_return_id IS NOT NULL THEN 'actual_capital_return' WHEN c.source_correction_id IS NULL THEN 'owner_paid_expense'");
listed=replace(listed,'NULL::uuid AS opening_component_id FROM crest.owner_contribution_lots','NULL::uuid AS opening_component_id,c.source_actual_return_id AS actual_return_id FROM crest.owner_contribution_lots');
listed=replace(listed,'NULL::uuid,o.source_opening_component_id FROM crest.owner_obligations','NULL::uuid,o.source_opening_component_id,NULL::uuid FROM crest.owner_obligations');
listed=replace(listed,"CASE WHEN m.cause='opening' THEN 'approved_opening'", "CASE WHEN m.cause='contribution' THEN 'actual_capital_return' WHEN m.cause='opening' THEN 'approved_opening'");
listed=replace(listed,'m.channel_id,m.opening_component_id FROM crest.owner_custody_lots','m.channel_id,m.opening_component_id,(SELECT actual.id FROM crest.owner_actual_capital_returns actual WHERE(actual.business_id,actual.custody_lot_id)=(l.business_id,l.id)) FROM crest.owner_custody_lots');
listed=replace(listed,"'openingComponentId',row.opening_component_id)","'openingComponentId',row.opening_component_id,'actualReturnId',row.actual_return_id)");
listed=replace(listed,"'schemaVersion',1,'businessId',business","'schemaVersion',2,'businessId',business");
const read=reader[0].replaceAll('read_fictional_owner_money_directory(','read_fictional_owner_money_directory_v2(').replaceAll('crest_private.owner_money_directory(','crest_private.owner_money_directory_v2(');
const oldDirectory=directory[0].replace('CREATE FUNCTION','CREATE OR REPLACE FUNCTION').replace(/\bBEGIN\b/,"BEGIN\n IF EXISTS(SELECT FROM crest.owner_actual_capital_returns actual WHERE actual.business_id=business) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_ACTUAL_RETURN_DIRECTORY_VOCABULARY_REQUIRED';END IF;");
const modified=[{signature:'crest_private.owner_contribution_original_mapping(uuid,uuid)',owner:'crest_finance_integrity_owner',definer:false,sha256:hash(mapping[1].replaceAll('\r\n','\n'))},{signature:'crest_private.owner_money_directory(uuid,text,date,uuid)',owner:'crest_finance_integrity_owner',definer:true,sha256:hash((directory[1]+'END ').replaceAll('\r\n','\n'))}];
modified.push({signature:'crest_private.owner_money_history(uuid,text,uuid,date,bigint,bigint)',owner:'crest_finance_integrity_owner',definer:true,sha256:hash((history[1]+'END ').replaceAll('\r\n','\n'))});
let activity=history[0].replaceAll('owner_money_history(','owner_money_history_v2(');
activity=replace(activity,'  ),events AS(',`   UNION ALL SELECT received.id,'actual_return_received','new_contribution',selected.cents FROM crest_private.owner_actual_return_selections(business,'contribution') selected JOIN crest.owner_contribution_movements returned_part ON(returned_part.business_id,returned_part.id)=(business,selected.original_movement_id) JOIN crest.financial_events received ON(received.business_id,received.owner_actual_capital_return_id)=(business,selected.receipt_id) WHERE root_kind='contribution' AND returned_part.contribution_lot_id=root_id
   UNION ALL SELECT received.id,'actual_return_received','new_contribution',selected.cents FROM crest_private.owner_actual_return_selections(business,'custody') selected JOIN crest.owner_custody_range_movements returned_part ON(returned_part.business_id,returned_part.id)=(business,selected.original_movement_id) JOIN crest.financial_events received ON(received.business_id,received.owner_actual_capital_return_id)=(business,selected.receipt_id) WHERE root_kind='custody' AND returned_part.lot_id=root_id
  ),events AS(`);
activity=replace(activity,'coalesce(s.reason,c.reason,r.reason,f.reason)','coalesce(actual.reason,s.reason,c.reason,r.reason,f.reason)');activity=replace(activity,'coalesce(s.evidence,c.evidence,r.evidence,f.evidence)','coalesce(actual.evidence,s.evidence,c.evidence,r.evidence,f.evidence)');
activity=replace(activity,"CASE WHEN r.id IS NOT NULL THEN 'capital_return_reversal'","CASE WHEN actual.id IS NOT NULL THEN 'actual_capital_return' WHEN r.id IS NOT NULL THEN 'capital_return_reversal'");
activity=replace(activity,'coalesce(r.id,s.id,c.id,e.posted_expense_id,e.id) AS source_id','coalesce(actual.id,r.id,s.id,c.id,e.posted_expense_id,e.id) AS source_id,actual.original_settlement_id,actual.contribution_lot_id,actual.custody_lot_id');
activity=replace(activity,'  LEFT JOIN crest.owner_settlements s','  LEFT JOIN crest.owner_actual_capital_returns actual ON(actual.business_id,actual.id)=(e.business_id,e.owner_actual_capital_return_id)\n  LEFT JOIN crest.owner_settlements s');
activity=replace(activity,"'reason',item.reason,'evidence',item.evidence)","'reason',item.reason,'evidence',item.evidence,'originalSettlementId',item.original_settlement_id,'contributionLotId',item.contribution_lot_id,'custodyLotId',item.custody_lot_id)");
activity=replace(activity,"'schemaVersion',1,'businessId',business","'schemaVersion',2,'businessId',business");
const oldHistory=replace(history[0].replace('CREATE FUNCTION','CREATE OR REPLACE FUNCTION'),' PERFORM crest_private.verify_owner_custody_sources(business);'," IF EXISTS(SELECT FROM crest.owner_actual_capital_returns actual WHERE actual.business_id=business) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_ACTUAL_RETURN_HISTORY_VOCABULARY_REQUIRED';END IF;\n PERFORM crest_private.verify_owner_custody_sources(business);");
const activityReader=historyReader[0].replaceAll('read_fictional_owner_money_history(','read_fictional_owner_money_history_v2(').replaceAll('crest_private.owner_money_history(','crest_private.owner_money_history_v2(');
const sql=`-- Explicit actual-funded origin mapping and held v2 owner directory.
SET LOCAL ROLE crest_schema_owner;
DO $baseline$ DECLARE pin jsonb;BEGIN
 FOR pin IN SELECT value FROM jsonb_array_elements('${JSON.stringify(modified)}'::jsonb) LOOP
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid=to_regprocedure(pin->>'signature') AND proowner=(pin->>'owner')::regrole AND prosecdef=(pin->>'definer')::boolean AND encode(sha256(convert_to(replace(prosrc,E'\\r\\n',E'\\n'),'UTF8')),'hex')=pin->>'sha256') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_ACTUAL_RETURN_WORKSPACE_BASELINE_REQUIRED';END IF;
 END LOOP;
END $baseline$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
${mapped}
${oldDirectory}
${oldHistory}
${listed}
REVOKE ALL ON FUNCTION crest_private.owner_money_directory_v2(uuid,text,date,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_money_directory_v2(uuid,text,date,uuid) TO crest_finance_account_owner;
${activity}
REVOKE ALL ON FUNCTION crest_private.owner_money_history_v2(uuid,text,uuid,date,bigint,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_money_history_v2(uuid,text,uuid,date,bigint,bigint) TO crest_finance_account_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
${read}
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_money_directory_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,text,uuid) FROM PUBLIC;
${activityReader}
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_money_history_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,text,uuid,bigint,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
`;
const functions=[{signature:'crest_private.owner_money_directory_v2(uuid,text,date,uuid)',owner:'crest_finance_integrity_owner'},{signature:'crest_commands.read_fictional_owner_money_directory_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,text,uuid)',owner:'crest_finance_account_owner'}];
functions.push({signature:'crest_private.owner_money_history_v2(uuid,text,uuid,date,bigint,bigint)',owner:'crest_finance_integrity_owner'},{signature:'crest_commands.read_fictional_owner_money_history_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,text,uuid,bigint,bigint)',owner:'crest_finance_account_owner'});
await writeFile('planning/proposals/owner_actual_return157_workspace.sql',sql);await writeFile('planning/OWNER_ACTUAL_RETURN157_WORKSPACE_ROUTINES.json',JSON.stringify({registered:false,productionActivation:false,sha256:hash(sql),modified,functions},null,2)+'\n');console.log(JSON.stringify({sha256:hash(sql)}));
