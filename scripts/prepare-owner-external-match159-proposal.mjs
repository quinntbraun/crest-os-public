import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const corePath='planning/proposals/owner_external_match159_core.sql',workspacePath='planning/proposals/owner_external_match159_workspace.sql',output='planning/proposals/owner_external_match159.sql';
const core=await readFile(corePath,'utf8'),workspace=await readFile(workspacePath,'utf8'),source=await readFile('planning/proposals/owner_external_match159_source.sql','utf8'),runtime=await readFile('planning/proposals/owner_external_match159_runtime.sql','utf8');
if(createHash('sha256').update(core).digest('hex')!=='cffccba289047e8b4ef2c433912391f639969e4cc423c113b4bc68e597f9092c')throw Error('ACCEPTED_MATCH_CORE_REQUIRED');
const start=core.indexOf('CREATE FUNCTION crest_private.owner_external_match_review('),end=core.indexOf('END $review$;',start)+'END $review$;'.length;
if(start<0||end<start)throw Error('MATCH_REVIEW_SOURCE_REQUIRED');
let review=core.slice(start,end);if(!review.includes(' a_start numeric;'))throw Error('MATCH_REVIEW_DECLARATION_REQUIRED');
review=review.replace('CREATE FUNCTION','CREATE OR REPLACE FUNCTION').replace(' a_start numeric;',' identity_modes jsonb;a_start numeric;');
const identityStart=review.indexOf("  IF item->>'componentKind'='receipt_fee' AND NOT EXISTS("),identityEnd=review.indexOf('  a_start:=',identityStart);if(identityStart<0||identityEnd<identityStart)throw Error('MATCH_IDENTITY_SOURCE_REQUIRED');
review=review.slice(0,identityStart)+`  identity_modes:=crest_private.owner_external_match_identity_modes(requested_business,envelope,revision,component);
  IF item->>'componentKind'='receipt_fee' AND NOT EXISTS(SELECT FROM jsonb_array_elements(body->'slices')selected WHERE selected->>'componentKind'='receipt_gross' AND selected->>'componentId'=component->>'receiptId') THEN
   IF identity_modes->>'feeIdentityCompatible'<>'true' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_IDENTITY_REQUIRED';END IF;
  ELSE
   IF identity_modes->>'receiptIdentityCompatible'<>'true' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_IDENTITY_REQUIRED';END IF;
  END IF;
  IF crest_private.owner_external_match_family_blocked(requested_business,component,claim_sequence)
   OR EXISTS(SELECT FROM jsonb_array_elements(body->'slices')selected
    CROSS JOIN LATERAL(SELECT crest_private.owner_external_match_component(requested_business,selected->>'componentKind',(selected->>'componentId')::uuid) AS source)s
    WHERE s.source->>'receiptId'=component->>'receiptId' AND s.source->>'receiptBasis'<>component->>'receiptBasis')
  THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OWNER_EXTERNAL_MATCH_RECEIPT_BASIS_REQUIRED';END IF;
`+review.slice(identityEnd);
const guard="WHERE a.business_id=requested_business AND a.action_kind='match' AND a.sequence<claim_sequence\n   AND used->>'componentKind'";
if(!review.includes(guard))throw Error('MATCH_CAPACITY_SOURCE_REQUIRED');
review=review.replace(guard,"WHERE a.business_id=requested_business AND a.action_kind='match' AND a.sequence<claim_sequence\n   AND a.body @> jsonb_build_object('slices',jsonb_build_array(jsonb_build_object('componentKind',item->>'componentKind','componentId',item->>'componentId')))\n   AND used->>'componentKind'");
const full=core+'\n-- BEGIN bounded owner matching workspace\n'+workspace+'\n-- Shared read/write identity and receipt-family checks; grants remain unchanged.\nRESET ROLE;\nGRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;\nSET LOCAL ROLE crest_finance_integrity_owner;\n'+review+'\nRESET ROLE;\nREVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;\n';
const fenceStart=core.indexOf('CREATE FUNCTION crest_private.lock_owner_external_match_action()'),fenceEnd=core.indexOf('END $fence$;',fenceStart)+'END $fence$;'.length;
if(fenceStart<0||fenceEnd<fenceStart)throw Error('MATCH_FENCE_SOURCE_REQUIRED');
const fenceGuard=" IF NEW.action_kind='match' AND";let fence=core.slice(fenceStart,fenceEnd);if(!fence.includes(fenceGuard))throw Error('MATCH_FENCE_GUARD_REQUIRED');
fence=fence.replace('CREATE FUNCTION','CREATE OR REPLACE FUNCTION').replace(fenceGuard," IF crest_private.owner_external_match_action_retired(NEW.business_id,NEW.id) THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OWNER_EXTERNAL_MATCH_ACTION_RETIRED';END IF;\n"+fenceGuard);
const combined=full+'\n-- Preserve retired action identities under the shared finance fence.\nRESET ROLE;\nSET LOCAL ROLE crest_schema_owner;\nCREATE INDEX owner_external_match_retired_identity ON crest_private.operations(business_id,(result->>\'actionId\')) WHERE command_type=\'finance.owner.external_match.retire\' AND state=\'committed\';\nRESET ROLE;\nGRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;\nSET LOCAL ROLE crest_finance_account_owner;\n'+fence+'\nRESET ROLE;\nREVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;\n\n-- BEGIN bounded owner matching source export\n'+source;
const complete=combined+'\n-- BEGIN reviewed owner matching runtime permissions\n'+runtime;
await writeFile(output,complete);console.log(JSON.stringify({file:output,sha256:createHash('sha256').update(complete).digest('hex'),registered:false}));
