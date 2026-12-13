import { readFile } from 'node:fs/promises';
import { cashSpending182 } from './physical-spending182.mjs';
import { reviseFunction } from './reviewed-function177.mjs';

const part = name => readFile(new URL('../planning/proposals/physical_' + name + '182.sql',import.meta.url),'utf8');
const channel = ['crest_private.direct_receipt_channel(', 'crest_private.receipt_channel182('];
const provider = key => [key+'.provider_namespace','crest_private.money_namespace182('+key+')'];

// Preserve all posting rules, including tip tax, held funds and original
// operation recovery. No physical destination can carry a processor fee.
function receipts() {
  const journal = 'SELECT id INTO journal FROM crest.journal_entries';
  const period = 'SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period';
  return [
    reviseFunction('crest_commands.read_direct_fictional_receipt_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date)',[channel]),
    reviseFunction('crest_commands.record_direct_fictional_receipt_with_tip(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,text,text,jsonb,jsonb,uuid,jsonb)',[
      channel,[...provider('channel'),2],
      [period,`PERFORM crest_private.validate_instrument182(requested_business,requested_payment,external_identity,channel.kind,actual_on,distinct_reason);
 ${period}`],
      ['(external_identity IS NULL OR coalesce(m.evidence_id',"(channel.kind='checks' OR external_identity IS NULL OR coalesce(m.evidence_id"],
    ]),
    reviseFunction('crest_private.verify_direct_receipt_without_fee(uuid,uuid)',[
      channel,provider('channel'),
      [journal,`IF channel.kind IN ('cash','checks') THEN
   PERFORM crest_private.validate_instrument182(requested_business,p.id,
     CASE WHEN movement.evidence_id IS NOT NULL THEN jsonb_build_object(
       'namespace',money.id_namespace,'id',money.external_id,'rawReference',money.raw_reference) END,
     channel.kind,p.actual_on,p.distinct_reason,
     (SELECT g.commit_sequence FROM crest.atomic_finance_groups g WHERE (g.business_id,g.id)=(requested_business,e.group_id)));
 END IF;
 ${journal}`],
      ['(movement.evidence_id IS NULL OR coalesce(movement_before.evidence_id',"(channel.kind='checks' OR movement.evidence_id IS NULL OR coalesce(movement_before.evidence_id"],
    ]),
  ];
}

function deposits() {
  const expected='expected_receipt:=crest_private.business_transfer_receipt(l);';
  const receipt='receipt:=crest_private.business_transfer_receipt(retained);';
  const transferChecks=[
    provider('origin'),provider('destination'),
    [expected,`PERFORM crest_private.verify_physical_transfer182(business,l,origin,destination);
 ${expected}`],
  ];
  const priorChannel=side=>'crest_private.transfer_report_channel(business,t.'+side+'_channel_id,l.actual_on,e.time_zone)';
  const historical=side=>[priorChannel(side),
    'coalesce('+priorChannel(side)+',crest_private.physical_channel182(business,t.'+side+'_channel_id,l.actual_on,e.time_zone,true))'];
  const decision="AND l.unclassified_dispatch_resolution_id IS NULL";
  return [
    reviseFunction('crest_commands.read_fictional_business_transfer_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date)',[channel]),
    reviseFunction('crest_private.business_transfer_receipt(crest.business_transfer_legs)',[
      ['FROM crest.business_money_transfers t',
       '||crest_private.deposit_selection182(leg.business_id,leg.id)\n FROM crest.business_money_transfers t'],
    ]),
    reviseFunction('crest_commands.record_fictional_business_transfer(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)',[
      [...channel,2],
      [...provider('origin'),2],provider('destination'),
      ["'settlementEvidence','reason'])<>'{}'", "'settlementEvidence','reason','checkItems'])<>'{}'"],
      [receipt,`PERFORM crest_private.save_deposit_items182(business,leg,body->'checkItems');
 PERFORM crest_private.verify_physical_transfer182(business,retained,origin,destination);
 ${receipt}`],
    ]),
    reviseFunction('crest_private.verify_business_transfer(uuid,uuid)',[[...channel,2],...transferChecks]),
    reviseFunction('crest_private.verify_business_transfer_history(uuid,uuid)',[historical('origin'),historical('destination'),...transferChecks]),
    // A generic arrival cannot silently release unselected paper. Expose
    // this transit only through the item-aware transfer settlement.
    reviseFunction('crest_private.clearing_changes177(uuid,date,text)',[
      [decision,decision+" AND v.kind IS DISTINCT FROM 'checks'"],
    ]),
  ];
}

function dishonor() {
  const check='PERFORM crest_private.verify_check_failure182(requested_business,s);';
  const ownAccount="crest_private.direct_receipt_channel(requested_business,c.channel_id,reviewed_on,zone)";
  return [
    reviseFunction('crest_commands.record_fictional_collection_failure(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text,uuid,bigint,date,bigint,text,text,jsonb,jsonb)',[
      channel,['=v.provider_namespace','=crest_private.money_namespace182(v)'],
      [',v.provider_namespace',',crest_private.money_namespace182(v)'],
      ['receipt:=crest_private.fictional_collection_failure_receipt(s,p,e,m,v);',
        check+'\n receipt:=crest_private.fictional_collection_failure_receipt(s,p,e,m,v);'],
    ]),
    reviseFunction('crest_private.verify_fictional_collection_failure(uuid,uuid)',[
      channel,provider('v'),["IF s.kind='settled_failure' THEN",check+"\n IF s.kind='settled_failure' THEN"],
    ]),
    reviseFunction('crest_commands.read_fictional_collection_failure_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,date)',[
      [ownAccount,`coalesce(${ownAccount},CASE WHEN c.kind='checks' AND c.account_id=payment.account_id
       AND EXISTS(SELECT FROM crest_private.check_positions182(requested_business,ARRAY[payment.id]) p
         WHERE p.status='held' AND p.last_on<=reviewed_on)
       THEN crest_private.physical_channel182(requested_business,c.channel_id,reviewed_on,zone) END)`],
    ]),
  ];
}

export async function physicalMoney182() {
  return [
    await part('sources'),
    await part('channels'),
    await part('register'),
    await part('deposit'),
    ...receipts(),
    ...deposits(),
    ...dishonor(),
    ...cashSpending182(),
    await part('review'),
    await part('retention'),
    reviseFunction('crest_commands.save_fictional_period_close_physical_count_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,bigint,jsonb)',[
      ["AND NOT postdated THEN 'review_ready'",`AND NOT postdated AND
      (kind<>'check_inventory' OR crest_private.check_count_matches182(business,(body->>'accountId')::uuid,
        (inventory->>'asOfOn')::date,items)) THEN 'review_ready'`],
    ]),
    reviseFunction('crest_private.check_period_close_physical_count()',[
      ["AND NOT postdated THEN 'review_ready'",`AND NOT postdated AND
      (saved.kind<>'check_inventory' OR crest_private.check_count_matches182(saved.business_id,saved.account_id,
        saved.as_of_on,items)) THEN 'review_ready'`],
    ]),
  ].join('\n');
}
