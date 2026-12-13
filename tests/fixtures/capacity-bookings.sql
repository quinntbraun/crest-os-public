-- This function is restricted to the lifetime of one disposable test connection.
-- Every mutation goes through a real public command as the normal role.
CREATE OR REPLACE FUNCTION pg_temp.capacity_receipt(r jsonb, step text) RETURNS jsonb
LANGUAGE plpgsql AS $receipt$
BEGIN
 IF r->>'state' IS DISTINCT FROM 'committed' THEN
  RAISE EXCEPTION 'CAPACITY_%_%_%',step,r->>'state',r->>'reason';
 END IF;
 RETURN r->'receipt';
END $receipt$;

CREATE OR REPLACE FUNCTION pg_temp.capacity_book(
 token bytea, sess uuid, actor uuid, issuer text, subject uuid, provider uuid, deadline timestamptz,
 business uuid, epoch_id uuid, items jsonb) RETURNS integer
LANGUAGE plpgsql AS $seed$
DECLARE v jsonb; i integer:=0; f uuid; q uuid; approval uuid; send uuid; agreement uuid; customer uuid;
 job uuid; r jsonb; confirmed text; allocation jsonb;
BEGIN
 FOR v IN SELECT value FROM jsonb_array_elements(items) LOOP
  f:=gen_random_uuid();q:=gen_random_uuid();approval:=gen_random_uuid();send:=gen_random_uuid();
  agreement:=gen_random_uuid();customer:=(v->>'customer')::uuid;job:=(v->>'jobId')::uuid;
  SET LOCAL ROLE crest_web;
  PERFORM pg_temp.capacity_receipt(crest_commands.save_vehicle(
   token,sess,actor,issuer,subject,provider,deadline,business,epoch_id,gen_random_uuid(),1,(v->>'vehicle')::uuid,0,jsonb_build_object('label',v->>'label','year',null,'make',null,'model',null,
    'color',null,'vin',null,'plate',null,'kind','customer_vehicle','notes',null,'archived',false,'archiveReason',null)),'VEHICLE');
  r:=pg_temp.capacity_receipt(crest_commands.save_quote_draft(
   token,sess,actor,issuer,subject,provider,deadline,business,epoch_id,gen_random_uuid(),2,f,q,0,0,v->'quote'),'QUOTE');
  r:=pg_temp.capacity_receipt(crest_commands.submit_quote_review(
   token,sess,actor,issuer,subject,provider,deadline,business,epoch_id,gen_random_uuid(),1,f,q,(r->>'familyVersion')::bigint,(r->>'revisionVersion')::bigint,(r->>'contentVersion')::bigint,r->>'contentHash'),'SUBMIT');
  r:=pg_temp.capacity_receipt(crest_commands.approve_quote_revision(
   token,sess,actor,issuer,subject,provider,deadline,business,epoch_id,gen_random_uuid(),1,f,q,(r->>'familyVersion')::bigint,(r->>'revisionVersion')::bigint,(r->>'contentVersion')::bigint,r->>'contentHash',approval,false),'APPROVE');
  r:=pg_temp.capacity_receipt(crest_commands.confirm_quote_manual_send(
   token,sess,actor,issuer,subject,provider,deadline,business,epoch_id,gen_random_uuid(),1,f,q,(r->>'familyVersion')::bigint,(r->>'revisionVersion')::bigint,(r->>'contentVersion')::bigint,r->>'contentHash',send,approval,
   jsonb_build_object('channel','in_person','recipientSnapshot',jsonb_build_object('displayName',v->>'displayName','phone',null,'email',null),
   'evidenceNote',null,'confirmedActualSharing',true,'presentationHash',r->>'presentationHash','replacesRevisionId',null)),'SHARE');
  RESET ROLE;
  SELECT to_char(confirmed_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')
   INTO STRICT confirmed FROM crest.quote_sends WHERE business_id=business AND id=send;
  SET LOCAL ROLE crest_web;
  PERFORM pg_temp.capacity_receipt(crest_commands.accept_quote_confirmation(
   token,sess,actor,issuer,subject,provider,deadline,business,epoch_id,gen_random_uuid(),1,f,q,(r->>'familyVersion')::bigint,(r->>'revisionVersion')::bigint,(r->>'contentVersion')::bigint,r->>'contentHash',gen_random_uuid(),agreement,
   jsonb_build_object('sendId',send,'customerId',customer,'conversionId',null,'channel','in_person',
   'counterpartySnapshot',jsonb_build_object('displayName',v->>'displayName','phone',null,'email',null),
   'confirmationEffectiveAt',confirmed,'evidenceNote','Accepted all quoted work for this synthetic visit.','confirmedExactTerms',true)),'ACCEPT');
  RESET ROLE;
  SELECT jsonb_agg(jsonb_build_object('sourceAllocationId',s.id,'expectedSequence','0','reason',null,
    'parts',jsonb_build_array(jsonb_build_object('partitionId',s.stable_partition_id,'jobId',job,'state','assigned',
    'grossInclusiveCents',s.gross_inclusive_cents::text,'discountInclusiveCents',s.discount_inclusive_cents::text,
    'amountCents',s.amount_cents::text,'scopeDescription',s.scope_description))))
  INTO allocation FROM crest.scope_allocations s WHERE s.business_id=business AND s.agreement_id=agreement;
  SET LOCAL ROLE crest_web;
  PERFORM pg_temp.capacity_receipt(crest_commands.book_job(
   token,sess,actor,issuer,subject,provider,deadline,business,epoch_id,gen_random_uuid(),1,job,(v->>'modeSequence')::bigint,jsonb_set(v->'booking','{allocationPlans}',allocation)),'BOOK');
  RESET ROLE;
  i:=i+1;
 END LOOP;
 RETURN i;
END $seed$;
