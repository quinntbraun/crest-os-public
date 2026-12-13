import { reviseFunction } from './reviewed-function177.mjs';

// A verified cash voucher has its own physical_cash identity. A check
// held for deposit never qualifies as a way to spend business money.
export function cashSpending182() {
  const eligible=['crest_private.direct_receipt_channel(', 'crest_private.spending_channel182('];
  const normal=['=v.provider_namespace','=crest_private.money_namespace182(v)'];
  const evidence=[',v.provider_namespace',',crest_private.money_namespace182(v)'];
  const account=['channel.provider_namespace','crest_private.money_namespace182(channel)'];
  const fields=['(c.provider_namespace,p.money_account_id','(crest_private.money_namespace182(c),p.money_account_id'];
  const choices=[
    'crest_commands.read_fictional_service_refund_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,date)',
    'crest_commands.read_fictional_excess_return_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date)',
    'crest_commands.read_fictional_tip_return_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date)',
    'crest_commands.read_fictional_supplier_settlement_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date)',
    'crest_commands.read_fictional_opening_excess_return_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date)',
    'crest_commands.read_fictional_refund_transfer_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,date)',
  ];
  const returns=[
    'crest_commands.record_fictional_service_refund(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,bigint,text,text,jsonb)',
    'crest_commands.record_fictional_excess_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,bigint,text,text,jsonb,bigint)',
    'crest_commands.record_fictional_tip_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,text,text,jsonb,bigint)',
    'crest_commands.record_fictional_opening_excess_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,bigint,text,text,jsonb,bigint)',
  ];
  const verified=[
    'crest_private.verify_fictional_service_refund(uuid,uuid)',
    'crest_private.verify_fictional_excess_return(uuid,uuid)',
    'crest_private.verify_fictional_tip_return(uuid,uuid)',
  ];
  return [
    ...choices.map(name=>reviseFunction(name,[eligible])),
    reviseFunction('crest_commands.read_fictional_same_day_expense_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid)', [
      eligible,
      ['event_id uuid; movement_id uuid;', 'event_id uuid; movement_id uuid; saved_receipt jsonb;'],
      ['  SELECT e.id,m.id INTO STRICT event_id,movement_id', `  -- Mixed personal channels have a custody movement or an owner-funding origin,
  -- never a dedicated bank movement. Require the original committed receipt and audit.
  IF EXISTS(SELECT FROM crest.money_channel_versions c
    WHERE (c.business_id,c.id)=(p.business_id,p.channel_version_id) AND c.ownership_scope='mixed_personal') THEN
   PERFORM set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',p.operation_id::text,true);
   SELECT o.result INTO STRICT saved_receipt FROM crest_private.operations o
    JOIN crest.financial_events e ON (e.business_id,e.posted_expense_id)=(p.business_id,p.id)
    JOIN crest_private.audit_events a ON (a.business_id,a.operation_id,a.actor_id)=(o.business_id,o.operation_id,o.actor_id)
    WHERE (o.business_id,o.operation_id,o.actor_id)=(p.business_id,p.operation_id,expected_actor)
     AND o.command_type='finance.expense.post_same_day' AND o.state='committed' AND o.result_schema_version IN (2,3)
     AND (o.result - 'custody' - 'personalFunding') =
      (crest_private.posted_expense_snapshot(p,e.id,NULL) || jsonb_build_object('schemaVersion',o.result_schema_version))
     AND a.entity_kind='posted_expenses' AND a.entity_id=p.id AND a.action='post' AND a.reason=p.review_reason
     AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',o.result);
   RETURN jsonb_build_object('state','posted','receipt',saved_receipt);
  END IF;
  SELECT e.id,m.id INTO STRICT event_id,movement_id`],
    ]),
    ...returns.map(name=>reviseFunction(name,[eligible,normal,evidence])),
    ...verified.map(name=>reviseFunction(name,[eligible,evidence])),
    reviseFunction('crest_commands.settle_fictional_supplier_payable(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,bigint,text,text,text,text)',[eligible,[...account,2]]),
    reviseFunction('crest_private.verify_supplier_payable_settlement(uuid,uuid)',[account]),
    reviseFunction('crest_commands.post_fictional_same_day_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,uuid,bigint,uuid,date,date,text,bigint,uuid,text,text,text,jsonb)',[eligible,[...account,2]]),
    reviseFunction('crest_commands.post_fictional_custody_same_day_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,uuid,bigint,uuid,date,date,text,bigint,uuid,text,text,text,jsonb,jsonb)',[[...account,2]]),
    reviseFunction('crest_commands.post_fictional_mixed_owner_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,uuid,bigint,uuid,date,date,text,bigint,uuid,text,text,text,jsonb,jsonb,jsonb)',[[...account,2]]),
    reviseFunction('crest_private.verify_unmixed_custody_same_day_expense(uuid,uuid)',[fields]),
    reviseFunction('crest_private.verify_mixed_owner_expense(uuid,uuid)',[fields]),
    reviseFunction('crest_private.verify_dedicated_same_day_expense(uuid,uuid)',[eligible,fields]),
    reviseFunction('crest_private.verify_report_expenses179(uuid,date)',[eligible,fields]),
    reviseFunction('crest_commands.record_fictional_refund_transfer_adjustment_with_fee(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text,uuid,bigint,date,bigint,text,text,jsonb,jsonb,jsonb)',[
      eligible,normal,[...evidence,2],
      ['IF NOT FOUND OR v.version<>expected_channel_version THEN',
       "IF NOT FOUND OR v.version<>expected_channel_version OR v.kind='cash' AND requested_fee IS NOT NULL THEN"],
    ]),
    reviseFunction('crest_private.verify_fictional_refund_transfer_adjustment(uuid,uuid)',[
      eligible,[...evidence,2],
      ["IF a.kind<>'recredit' OR fee.net_cents","IF v.kind='cash' OR a.kind<>'recredit' OR fee.net_cents"],
    ]),
  ];
}
