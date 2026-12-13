-- Disposable capacity data. Each pair of journal lines comes from P12 and a
-- real source revision. Use representative receipt metadata for the pilot.
CREATE OR REPLACE FUNCTION pg_temp.capacity_expenses(
 token bytea, sess uuid, actor uuid, issuer text, subject uuid, provider uuid, deadline timestamptz,
 business uuid, epoch_id uuid, channel uuid, mapping uuid, paid date, first_n integer, stop_n integer,
 image jsonb, attachment_count integer)
RETURNS integer LANGUAGE plpgsql AS $capacity$
DECLARE expense uuid; attachment uuid; r jsonb; location jsonb; total integer:=0; missing text; label text; chosen jsonb;
BEGIN
 FOR i IN first_n..stop_n LOOP
  expense:=gen_random_uuid();attachment:=NULL;missing:='Synthetic statement retained without a paper receipt';
  label:='Sample supplies '||i;
  SET LOCAL ROLE crest_web;
  r:=crest_commands.save_expense(token,sess,actor,issuer,subject,provider,deadline,business,epoch_id,gen_random_uuid(),expense,0,
    jsonb_build_object('paidOn',paid,'amountCents','10000','currency','USD','category','supplies',
     'description',label,'vendor','Sample detailing supplies','paymentMethod','bank','reference',null,
     'notes',null,'voided',false,'changeReason',null));
  IF r->>'state' IS DISTINCT FROM 'committed' THEN RAISE EXCEPTION 'CAPACITY_PURCHASE_%',r->>'state';END IF;
  IF i<=attachment_count OR image ? 'images' THEN
   chosen:=CASE WHEN image ? 'images' THEN image->'images'->(i-first_n) ELSE image END;
   attachment:=gen_random_uuid(); missing:=NULL;
   r:=crest_commands.reserve_expense_receipt(token,sess,actor,issuer,subject,provider,deadline,business,epoch_id,gen_random_uuid(),attachment,expense,1,'image/png',(chosen->'source'->>'byteSize')::integer);
   IF r->>'state' IS DISTINCT FROM 'committed' THEN RAISE EXCEPTION 'CAPACITY_RECEIPT_RESERVE_%',r->>'state';END IF;
   location:=r#>'{receipt,record,reservation}';
   r:=crest_commands.publish_expense_receipt(token,sess,actor,issuer,subject,provider,deadline,business,epoch_id,gen_random_uuid(),attachment,jsonb_set(
     jsonb_set(chosen,'{original,key}',location->'originalKey'),'{preview,key}',location->'previewKey'));
   IF r->>'state' IS DISTINCT FROM 'committed' THEN RAISE EXCEPTION 'CAPACITY_RECEIPT_%',r->>'state';END IF;
  END IF;
  RESET ROLE;
  SET LOCAL ROLE crest_finance_preview;
  r:=crest_commands.post_fictional_same_day_expense(token,sess,actor,issuer,subject,provider,deadline,business,epoch_id,gen_random_uuid(),gen_random_uuid(),expense,1,channel,1,mapping,paid,paid,
    'verified_nonrecoverable',650,attachment,missing,null,
    'Reviewed an ordinary synthetic purchase and its exact bank debit',
    jsonb_build_object('namespace','ledger','id','CAP-'||i,'rawReference',label));
  IF r->>'state' IS DISTINCT FROM 'committed' THEN RAISE EXCEPTION 'CAPACITY_POST_%_%',r->>'state',r->>'reason';END IF;
  RESET ROLE;
  total:=total+1;
 END LOOP;
 RETURN total;
END $capacity$;
