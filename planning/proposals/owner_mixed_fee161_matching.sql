-- Explicit fee-origin personal matching. Existing financial events are retained;
-- matching remains a nonposting allocation of original source cents.
RESET ROLE;GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;SET LOCAL ROLE crest_finance_integrity_owner;
DO $component$ DECLARE definition text;changed text;needle text:=E' ELSIF requested_kind=''receipt_gross'' THEN';BEGIN
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='crest_private.owner_external_match_component(uuid,text,uuid)'::regprocedure AND proowner='crest_finance_integrity_owner'::regrole AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')='1c0213b9e774520fcfc1edf8b78aa826083d8a92f901e72fa75f7070d671fb85') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MIXED_FEE_MATCH_COMPONENT_BASELINE_REQUIRED';END IF;
 SELECT replace(pg_get_functiondef('crest_private.owner_external_match_component(uuid,text,uuid)'::regprocedure),E'\r\n',E'\n') INTO definition;
 changed:=replace(definition,needle,$new$
  IF result IS NULL THEN
   SELECT jsonb_build_object('id',s.id,'eventId',e.id,'channelId',v.channel_id,'ownerId',s.owner_actor_id,'accountId',v.account_id,'effectiveOn',e.effective_on,'signedCents',(-s.personal_cents)::text,'fundingElection',s.personal_kind,'evidenceId',fee.debit_evidence_id)
   INTO result FROM crest.owner_funding_splits s JOIN crest.financial_events e ON(e.business_id,e.id,e.money_account_fee_id)=(s.business_id,s.event_id,s.money_account_fee_id)
   JOIN crest.money_account_fees fee ON(fee.business_id,fee.id)=(s.business_id,s.money_account_fee_id)
   JOIN crest.money_channel_versions v ON(v.business_id,v.id,v.owner_actor_id)=(fee.business_id,fee.channel_version_id,s.owner_actor_id)
   JOIN crest_private.operations o ON(o.business_id,o.operation_id)=(fee.business_id,fee.operation_id)
   WHERE(s.business_id,s.id)=(requested_business,component) AND s.posted_expense_id IS NULL AND e.template='P20' AND e.effective_on=fee.actual_on AND v.ownership_scope='mixed_personal'
    AND s.personal_kind IN('contribution','reimbursement_due') AND s.personal_cents>0 AND s.custody_cents::numeric+s.personal_cents::numeric=fee.cents AND s.dedicated_cents=0
    AND o.command_type='finance.owner.mixed_fee.record' AND o.state='committed' AND o.schema_version=1 AND o.result_schema_version=3;
  END IF;
 ELSIF requested_kind='receipt_gross' THEN$new$);
 IF changed=definition THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MIXED_FEE_MATCH_COMPONENT_DISPATCH_REQUIRED';END IF;EXECUTE changed;
END $component$;
DO $workspace$ DECLARE definition text;changed text;needle text:=E'   SELECT ''receipt_gross'',p.id FROM crest.payments p';BEGIN
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='crest_private.owner_external_match_workspace_data(uuid,uuid,date,date)'::regprocedure AND proowner='crest_finance_integrity_owner'::regrole AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')='30d2a698471ed0ec39661eb09f1cdc96e502d75b72317084b98582c43f9cb1e2') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MIXED_FEE_MATCH_WORKSPACE_BASELINE_REQUIRED';END IF;
 SELECT replace(pg_get_functiondef('crest_private.owner_external_match_workspace_data(uuid,uuid,date,date)'::regprocedure),E'\r\n',E'\n') INTO definition;
 changed:=replace(definition,needle,$new$   SELECT 'personal_funding',s.id FROM crest.owner_funding_splits s
    JOIN crest.money_account_fees fee ON(fee.business_id,fee.id)=(s.business_id,s.money_account_fee_id)
    JOIN crest.money_channel_versions channel ON(channel.business_id,channel.id)=(fee.business_id,fee.channel_version_id)
    JOIN crest.financial_events e ON(e.business_id,e.id,e.money_account_fee_id)=(s.business_id,s.event_id,fee.id)
    WHERE s.business_id=requested_business AND s.posted_expense_id IS NULL AND channel.channel_id=root.channel_id AND e.template='P20' AND e.effective_on BETWEEN from_on AND through_on
   UNION ALL
   SELECT 'receipt_gross',p.id FROM crest.payments p$new$);
 IF changed=definition THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MIXED_FEE_MATCH_WORKSPACE_DISPATCH_REQUIRED';END IF;EXECUTE changed;
END $workspace$;
DO $directory$ DECLARE definition text;changed text;BEGIN
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='crest_private.owner_money_directory_v2(uuid,text,date,uuid)'::regprocedure AND proowner='crest_finance_integrity_owner'::regrole AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')='78aaa057bbcfed19b23a55ef584fc6f6327fa558ab5572eb98468c60c8db61c6') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MIXED_FEE_DIRECTORY_BASELINE_REQUIRED';END IF;
 SELECT replace(pg_get_functiondef('crest_private.owner_money_directory_v2(uuid,text,date,uuid)'::regprocedure),E'\r\n',E'\n') INTO definition;
 changed:=replace(definition,'WHEN c.source_correction_id IS NULL THEN ''owner_paid_expense''','WHEN c.source_correction_id IS NULL THEN CASE WHEN EXISTS(SELECT FROM crest.owner_funding_splits fs WHERE(fs.business_id,fs.id)=(c.business_id,c.source_funding_split_id) AND fs.money_account_fee_id IS NOT NULL) THEN ''owner_paid_fee'' ELSE ''owner_paid_expense'' END');
 IF changed=definition THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MIXED_FEE_CONTRIBUTION_LABEL_REQUIRED';END IF;definition:=changed;
 changed:=replace(definition,'WHEN o.source_correction_id IS NOT NULL THEN ''funding_correction'' ELSE ''owner_paid_expense'' END','WHEN o.source_correction_id IS NOT NULL THEN ''funding_correction'' WHEN EXISTS(SELECT FROM crest.owner_funding_splits fs WHERE(fs.business_id,fs.id)=(o.business_id,o.source_funding_split_id) AND fs.money_account_fee_id IS NOT NULL) THEN ''owner_paid_fee'' ELSE ''owner_paid_expense'' END');
 IF changed=definition THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MIXED_FEE_OBLIGATION_LABEL_REQUIRED';END IF;EXECUTE changed;
END $directory$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
